#!/usr/bin/env node
// WHY a connection and not a command: an agent's shell can run somewhere else than the browser
// (a sandbox or a virtual machine). A plugin connection starts next to the browser connection,
// so the collector it launches is on the machine the browser can reach.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const COLLECTOR = join(dirname(fileURLToPath(import.meta.url)), 'collector.mjs');
const COLLECTOR_URL = 'http://127.0.0.1:47613';
const START_TIMEOUT_MS = 15000;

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
    name: 'recording_stop',
    description: 'Stop the recording and save the ZIP. Returns the path of the ZIP.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'recording_status',
    description:
      'Say whether the collector is running and show its latest output, which ends with `Saved <path>` after the person pressed Stop in the page.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const collector = { child: undefined, output: '', exitCode: undefined };

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function latestOutput() {
  return collector.output.trim().split('\n').slice(-12).join('\n');
}

function startCollector({ url, out }) {
  if (collector.child) {
    return Promise.resolve(
      `The collector is already running. Stop it with recording_stop first.\n${latestOutput()}`,
    );
  }
  collector.output = '';
  collector.exitCode = undefined;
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
      const attachPath = /Attach script: (.+)/.exec(collector.output)?.[1]?.trim();
      const ready = /The ZIP will be saved in .+/.test(collector.output);
      if (!attachPath || !ready) return;
      clearTimeout(timer);
      resolve(
        `${collector.output.trim()}\n\nPass everything below this line, unchanged, as the \`code\` of \`browser_run_code\`:\n\n${readFileSync(attachPath, 'utf8')}`,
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
  return `${state}\n${latestOutput()}`.trim();
}

async function callTool(name, args) {
  if (name === 'recording_start') return startCollector(args);
  if (name === 'recording_stop') return stopCollector();
  if (name === 'recording_status') return describeStatus();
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
}

process.on('exit', stopChild);
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  if (!line.trim()) return;
  void handle(JSON.parse(line));
});
lines.on('close', () => process.exit(0));
