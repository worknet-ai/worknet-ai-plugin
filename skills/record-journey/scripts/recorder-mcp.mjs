#!/usr/bin/env node
// WHY a connection and not a command: an agent's shell can run somewhere else than the browser
// (a sandbox or a virtual machine). A plugin connection starts next to the browser connection,
// so the collector it launches is on the machine the browser can reach.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const COLLECTOR = join(dirname(fileURLToPath(import.meta.url)), 'collector.mjs');
const COLLECTOR_URL = 'http://127.0.0.1:47613';
const TRANSCRIBER = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'transcribe-recording', 'scripts', 'transcribe.mjs');
const START_TIMEOUT_MS = 15000;
// WHY a browser of its own for the voice, on macOS: the system gives the microphone to the app it
// holds responsible. A browser started by an agent's connection can end up with no responsible app
// that is able to ask, and then the request never answers. Chrome opened through the system is its own.
const VOICE_WINDOW = process.platform === 'darwin';
const VOICE_PROFILE = join(homedir(), '.worknet', 'recorder-voice-profile');
const MIC_BLOCK_START = "  await context.grantPermissions(['microphone']";
const MIC_BLOCK_END = '  await page.bringToFront();';
const ATTACHED_NOTE =
  "'CAPTURE ATTACHED, voice not checked yet. The start page is ' + config.startUrl + '. The voice is recorded in a small separate Chrome window. Call recording_status now and go on only when it says the microphone is on.'";

const TOOLS = [
  {
    name: 'recording_start',
    description:
      'Start the Worknet recording collector on the machine the browser runs on. Returns the attach script: pass that text, unchanged, as the `code` of the browser connection\'s `browser_run_code`.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'The page the recording starts on.' },
        out: {
          type: 'string',
          description:
            'Absolute folder on that machine for the ZIP. Leave out for the default, Downloads/worknet-recordings in the home folder.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'recording_retry_microphone',
    description:
      'Open the voice window again after recording_status said the microphone failed or is still waiting and the person fixed it. What was recorded so far is kept.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'recording_stop',
    description: 'Stop the recording and save the ZIP. Returns the path of the ZIP.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'recording_transcribe',
    description:
      'Turn a recording ZIP into a walkthrough on the machine that holds the recording, in the background. Use this when your own commands run somewhere else than that machine. Then call recording_transcribe_status until it is finished.',
    inputSchema: {
      type: 'object',
      properties: {
        recording: {
          type: 'string',
          description: 'The ZIP or its folder. Leave out for the newest ZIP in Downloads/worknet-recordings.',
        },
        language: { type: 'string', description: 'The spoken language, for example en. Leave out to detect it.' },
        model: { type: 'string', description: 'A Whisper model name. Leave out for the default.' },
      },
    },
  },
  {
    name: 'recording_transcribe_status',
    description:
      'Say whether the transcription is still running. When it has finished, the answer holds the whole walkthrough.md.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'recording_status',
    description:
      'Say whether the collector is running and whether the microphone is on, and show the collector\'s latest output, which ends with `Saved <path>` after the person pressed Stop in the page.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const collector = { child: undefined, output: '', exitCode: undefined, voiceOpened: false };

const transcription = { child: undefined, output: '', exitCode: undefined };

function startTranscription({ recording, language, model }) {
  if (transcription.child) return 'A transcription is already running. Call recording_transcribe_status.';
  transcription.output = '';
  transcription.exitCode = undefined;
  const args = [
    TRANSCRIBER,
    ...(recording ? [recording] : []),
    ...(language ? ['--language', language] : []),
    ...(model ? ['--model', model] : []),
  ];
  const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  transcription.child = child;
  function onOutput(chunk) {
    transcription.output += chunk.toString();
  }
  child.stdout.on('data', onOutput);
  child.stderr.on('data', onOutput);
  child.on('error', (error) => {
    transcription.output += `\n${error.message}`;
  });
  child.on('exit', (code) => {
    transcription.child = undefined;
    transcription.exitCode = code;
  });
  return 'Transcription started. It takes about twice the length of the recording; the first run also downloads a model of about 550 MB. Call recording_transcribe_status to follow it.';
}

function describeTranscription() {
  const output = transcription.output.trim();
  if (transcription.child) return `STILL RUNNING.\n${output.split('\n').slice(-8).join('\n')}`;
  if (transcription.exitCode === undefined) return 'No transcription was started.';
  if (transcription.exitCode !== 0) return `FAILED (exit code ${transcription.exitCode}). Show the person this message:\n${output}`;
  const walkthrough = output
    .split(/\s+/)
    .flatMap((word) => [word, join(word, 'walkthrough.md')])
    .find((path) => path.endsWith('walkthrough.md') && existsSync(path));
  if (!walkthrough) return `FINISHED, but the walkthrough file was not found in the output:\n${output}`;
  return `FINISHED.\n${output}\n\n===== ${walkthrough} =====\n${readFileSync(walkthrough, 'utf8')}`;
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function latestOutput() {
  return collector.output.trim().split('\n').slice(-12).join('\n');
}

function useVoiceWindow(script) {
  const start = script.indexOf(MIC_BLOCK_START);
  const end = script.indexOf(MIC_BLOCK_END);
  const lastReturn = script.lastIndexOf('return withCleanupNote(');
  if (!VOICE_WINDOW || start === -1 || end < start || lastReturn < end) return undefined;
  const tail = script.slice(end, lastReturn);
  return `${script.slice(0, start)}${tail}return withCleanupNote(${ATTACHED_NOTE});\n}\n`;
}

function closeVoiceWindow() {
  if (!collector.voiceOpened) return;
  collector.voiceOpened = false;
  spawnSync('pkill', ['-f', '--', `--user-data-dir=${VOICE_PROFILE}`]);
}

async function openVoiceWindow() {
  const begin = await fetch(`${COLLECTOR_URL}/begin`, { method: 'POST' });
  if (!begin.ok) return `The collector refused: ${await begin.text()}`;
  const { t0 } = await begin.json();
  closeVoiceWindow();
  mkdirSync(VOICE_PROFILE, { recursive: true });
  collector.voiceOpened = true;
  spawn(
    'open',
    [
      '-n',
      '-a',
      'Google Chrome',
      '--args',
      `--user-data-dir=${VOICE_PROFILE}`,
      `--app=${COLLECTOR_URL}/mic?t0=${t0}`,
      '--use-fake-ui-for-media-stream',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=560,320',
    ],
    { stdio: 'ignore' },
  ).on('error', (error) => {
    collector.output += `\nCould not open the voice window: ${error.message}`;
  });
  return 'The voice window is opening.';
}

function describeMicrophone() {
  if (!collector.voiceWindowMode || !collector.child) return '';
  const on = collector.output.lastIndexOf('Microphone on.');
  const failed = collector.output.lastIndexOf('Microphone failed:');
  if (on > failed) return 'MICROPHONE ON. The person can do the flow now.';
  if (failed > on) {
    return 'MICROPHONE FAILED (see the output below). When the person has fixed it, call recording_retry_microphone.';
  }
  if (!collector.voiceOpened) return 'The microphone is not asked for yet: run the attach script first.';
  return 'WAITING FOR THE MICROPHONE. A small Chrome window, "Worknet recorder - your voice", is open. If macOS asks whether Google Chrome may use the microphone, the person clicks Allow. Check again in a few seconds; if it stays like this, call recording_retry_microphone.';
}

function startCollector({ url, out }) {
  if (collector.child) {
    return Promise.resolve(
      `The collector is already running. Stop it with recording_stop first.\n${latestOutput()}`,
    );
  }
  collector.output = '';
  collector.exitCode = undefined;
  collector.voiceOpened = false;
  collector.voiceWindowMode = false;
  const child = spawn(process.execPath, [COLLECTOR, '--url', url, ...(out ? ['--out', out] : [])], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  collector.child = child;

  return new Promise((resolve) => {
    const timer = setTimeout(
      () => resolve(`The collector did not get ready in ${START_TIMEOUT_MS / 1000} s.\n${latestOutput()}`),
      START_TIMEOUT_MS,
    );
    function onOutput(chunk) {
      collector.output += chunk.toString();
      // WHY only after the attach script began: a microphone that is on before it makes the collector refuse the script
      if (collector.voiceWindowMode && !collector.voiceOpened && collector.output.includes('Waiting for the microphone tab')) {
        collector.voiceOpened = true;
        void openVoiceWindow().catch((error) => {
          collector.output += `\nCould not open the voice window: ${error.message}`;
        });
      }
      const attachPath = /Attach script: (.+)/.exec(collector.output)?.[1]?.trim();
      const ready = /The ZIP will be saved in .+/.test(collector.output);
      if (!attachPath || !ready) return;
      clearTimeout(timer);
      const script = readFileSync(attachPath, 'utf8');
      const voiceScript = useVoiceWindow(script);
      collector.voiceWindowMode = voiceScript !== undefined;
      resolve(
        `${collector.output.trim()}\n\nPass everything below this line, unchanged, as the \`code\` of \`browser_run_code\`:\n\n${voiceScript ?? script}`,
      );
    }
    child.stdout.on('data', onOutput);
    child.stderr.on('data', onOutput);
    child.on('error', (error) => {
      collector.output += `\n${error.message}`;
    });
    child.on('exit', (code) => {
      collector.child = undefined;
      collector.exitCode = code;
      closeVoiceWindow();
      clearTimeout(timer);
      resolve(`The collector stopped (exit code ${code}).\n${latestOutput()}`);
    });
  });
}

async function stopCollector() {
  try {
    const response = await fetch(`${COLLECTOR_URL}/stop`, { method: 'POST' });
    return `${await response.text()}\n${latestOutput()}`.trim();
  } catch (error) {
    return `No collector answered on ${COLLECTOR_URL} (${error.message}).\n${latestOutput()}`.trim();
  }
}

function describeStatus() {
  const state = collector.child
    ? 'The collector is running.'
    : `The collector is not running${collector.exitCode === undefined ? '' : ` (last exit code ${collector.exitCode})`}.`;
  return `${describeMicrophone()}\n${state}\n${latestOutput()}`.trim();
}

async function callTool(name, args) {
  if (name === 'recording_start') return startCollector(args);
  if (name === 'recording_retry_microphone') return openVoiceWindow();
  if (name === 'recording_stop') return stopCollector();
  if (name === 'recording_status') return describeStatus();
  if (name === 'recording_transcribe') return startTranscription(args);
  if (name === 'recording_transcribe_status') return describeTranscription();
  throw new Error(`Unknown tool ${name}`);
}

async function handle(message) {
  const { id, method, params } = message;
  if (id === undefined) return;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion ?? '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'worknet-recorder', version: '0.1.0' },
      },
    });
  } else if (method === 'ping') {
    send({ jsonrpc: '2.0', id, result: {} });
  } else if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  } else if (method === 'tools/call') {
    try {
      const text = await callTool(params.name, params.arguments ?? {});
      send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }] } });
    } catch (error) {
      send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: error.message }], isError: true },
      });
    }
  } else {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

function stopChild() {
  collector.child?.kill();
  transcription.child?.kill();
  closeVoiceWindow();
}

process.stdout.on('error', () => process.exit(0));
process.on('exit', stopChild);
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  if (!line.trim()) return;
  void handle(JSON.parse(line));
});
lines.on('close', () => process.exit(0));
