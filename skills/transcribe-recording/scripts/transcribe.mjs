import { execFileSync } from "node:child_process";
import { existsSync, statSync, readdirSync, createReadStream, mkdtempSync, renameSync, rmSync, readFileSync, writeFileSync, mkdirSync, createWriteStream } from "node:fs";
import { homedir } from "node:os";
import { resolve, join, dirname, basename } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { createHash } from "node:crypto";
const SUPPORTED_SCHEMA_VERSION = 1;
const ARCHIVE_ID_LENGTH = 16;
const AUDIO_FILE = "audio.webm";
const MAX_LISTED_PROBLEMS = 10;
class RecordingError extends Error {
}
function findNewestZip(folder) {
  const zips = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".zip")).map((name) => join(folder, name)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs) : [];
  const [newest] = zips;
  if (!newest) {
    throw new RecordingError(`No recording ZIP in ${folder}. Pass the ZIP path or its folder.`);
  }
  return newest;
}
async function hashFile(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
function extractZip(zip, folder) {
  const partial = mkdtempSync(`${folder}.partial-`);
  try {
    execFileSync("unzip", ["-q", zip, "-d", partial], { stdio: ["ignore", "ignore", "pipe"] });
    renameSync(partial, folder);
  } catch (error) {
    rmSync(partial, { recursive: true, force: true });
    throw new RecordingError(`Could not unzip ${zip} into ${folder}.`, { cause: error });
  }
}
async function openRecording(input) {
  const path = resolve(input);
  if (!existsSync(path)) {
    throw new RecordingError(`No recording at ${path}. Pass the ZIP path or its folder.`);
  }
  if (statSync(path).isDirectory()) {
    return existsSync(join(path, "manifest.json")) ? path : openRecording(findNewestZip(path));
  }
  const archiveId = (await hashFile(path)).slice(0, ARCHIVE_ID_LENGTH);
  const folder = join(dirname(path), `${basename(path, ".zip")}-${archiveId}`);
  if (!existsSync(folder)) extractZip(path, folder);
  return folder;
}
function readJson$1(folder, file) {
  const path = join(folder, file);
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new RecordingError(`Not a recording: ${path} is missing or is not JSON.`, {
      cause: error
    });
  }
}
function assertSupportedVersion(file, json) {
  const version = json?.schemaVersion;
  if (version !== SUPPORTED_SCHEMA_VERSION) {
    throw new RecordingError(
      `Unsupported recording: ${file} has schemaVersion ${JSON.stringify(version)}, and this script reads version ${SUPPORTED_SCHEMA_VERSION}.`
    );
  }
}
function isNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function isString(value) {
  return typeof value === "string";
}
function isOptionalString(value) {
  return value === void 0 || isString(value);
}
function isMediaItem(value) {
  const item = value;
  return isString(item?.file) && isNumber(item?.offsetMs);
}
function checkManifest(json) {
  const manifest = json;
  const { screen } = manifest;
  const screenshots = screen?.screenshots;
  return [
    ["manifest.json durationMs is not a number", isNumber(manifest.durationMs)],
    ["manifest.json audio.offsetMs is not a number", isNumber(manifest.audio?.offsetMs)],
    ["manifest.json screen is not an object", typeof (screen ?? void 0) === "object"],
    [
      "manifest.json screen.video needs a file and a numeric offsetMs",
      screen?.video === void 0 || isMediaItem(screen.video)
    ],
    [
      "manifest.json screen.screenshots.items is not a list of { file, offsetMs }",
      screenshots === void 0 || Array.isArray(screenshots.items) && screenshots.items.every(isMediaItem)
    ]
  ];
}
function isTarget(value) {
  const target = value;
  return isString(target?.tag) && isString(target?.selector) && ["type", "name", "id", "fieldName"].every((key) => isOptionalString(target?.[key]));
}
function isTimelineEntry(value) {
  const entry = value;
  return isNumber(entry?.tMs) && isString(entry?.kind) && (entry?.target === void 0 || isTarget(entry.target)) && (entry?.checked === void 0 || typeof entry.checked === "boolean") && ["url", "value", "navigation", "action", "detail"].every(
    (key) => isOptionalString(entry?.[key])
  );
}
function checkTimeline(json) {
  const { entries } = json;
  if (!Array.isArray(entries)) return [["timeline.json entries is not a list", false]];
  return entries.map((entry, index) => [
    `timeline.json entries[${index}] is not a recorded action`,
    isTimelineEntry(entry)
  ]);
}
function readRecording(folder) {
  const manifest = readJson$1(folder, "manifest.json");
  const timeline = readJson$1(folder, "timeline.json");
  assertSupportedVersion("manifest.json", manifest);
  assertSupportedVersion("timeline.json", timeline);
  const problems = [
    ...checkManifest(manifest),
    ...checkTimeline(timeline),
    [`${AUDIO_FILE} is missing`, existsSync(join(folder, AUDIO_FILE))]
  ].filter(([, ok]) => !ok).map(([problem]) => problem);
  if (problems.length > 0) {
    const listed = problems.slice(0, MAX_LISTED_PROBLEMS).join("; ");
    const more = problems.length - MAX_LISTED_PROBLEMS;
    throw new RecordingError(
      `Not a usable recording in ${folder}: ${listed}${more > 0 ? `; and ${more} more` : ""}.`
    );
  }
  return {
    manifest,
    entries: timeline.entries
  };
}
const NON_SPEECH = /^[[(][^\])]*[\])]$/;
const PAGE_ROOT_TAGS = /* @__PURE__ */ new Set(["html", "body"]);
const HINT_MAX_TERMS = 30;
const HINT_MAX_CHARS = 400;
const HINT_TERM_LENGTH = { min: 2, max: 40 };
function isPageRootClick(entry) {
  return entry.kind === "click" && PAGE_ROOT_TAGS.has(entry.target?.tag ?? "");
}
function buildVocabularyHint(entries) {
  const counts = entries.filter((entry) => !isPageRootClick(entry)).map((entry) => entry.target?.name?.split(/\s+/).filter(Boolean).join(" ") ?? "").filter((name) => name.length >= HINT_TERM_LENGTH.min && name.length <= HINT_TERM_LENGTH.max).reduce((map, name) => map.set(name, (map.get(name) ?? 0) + 1), /* @__PURE__ */ new Map());
  const terms = [...counts].sort((a, b) => b[1] - a[1]).slice(0, HINT_MAX_TERMS).map(([name]) => name).reduce(
    (kept, name) => [...kept, name].join(", ").length > HINT_MAX_CHARS ? kept : [...kept, name],
    []
  );
  return terms.length > 0 ? `Names on screen: ${terms.join(", ")}.` : void 0;
}
function buildSpeech(audioOffsetMs, segments) {
  return segments.map((segment) => ({
    startMs: audioOffsetMs + segment.offsets.from,
    endMs: audioOffsetMs + segment.offsets.to,
    text: segment.text.trim()
  })).filter((speech) => speech.text !== "" && !NON_SPEECH.test(speech.text));
}
function formatTime(ms) {
  const totalSeconds = Math.max(0, ms) / 1e3;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = (totalSeconds % 60).toFixed(1).padStart(4, "0");
  return `${String(minutes).padStart(2, "0")}:${seconds}`;
}
function describeElement(element) {
  const kind = element.type ? `${element.tag}[${element.type}]` : element.tag;
  const label = element.name ?? element.fieldName ?? element.id;
  return `${kind}${label ? ` "${label}"` : ""} \`${element.selector}\``;
}
function describeEntry(entry) {
  const target = entry.target ? describeElement(entry.target) : "";
  switch (entry.kind) {
    case "click":
      return `CLICK ${target}`;
    case "submit":
      return `SUBMIT ${target}`;
    case "input":
      return entry.checked === void 0 ? `TYPE "${entry.value ?? ""}" into ${target}` : `${entry.checked ? "CHECK" : "UNCHECK"} ${target}`;
    case "navigate":
      return `PAGE ${entry.url ?? "(unknown url)"} (${entry.navigation ?? "navigation"})`;
    case "tab":
      return `TAB ${entry.action ?? ""} ${entry.url ?? ""}`.trimEnd();
    case "recording":
      if (entry.action === "started") return entry.url ? `START on ${entry.url}` : void 0;
      return entry.action === "stopped" ? void 0 : `NOTE ${entry.action ?? ""}${entry.detail ? `: ${entry.detail}` : ""}`;
    default:
      return `${entry.kind.toUpperCase()} ${target}`.trimEnd();
  }
}
function buildActionLines(entries) {
  return entries.flatMap((entry, index) => {
    const text = describeEntry(entry);
    if (text === void 0) return [];
    const previousUrl = entries.slice(0, index).findLast((earlier) => earlier.url)?.url;
    const showUrl = entry.target && entry.url && entry.url !== previousUrl;
    return [{ atMs: entry.tMs, text: showUrl ? `${text} on ${entry.url}` : text }];
  });
}
function buildElementRows(entries) {
  const byPageAndSelector = /* @__PURE__ */ new Map();
  entries.forEach((entry) => {
    if (!entry.target) return;
    const key = JSON.stringify([entry.url, entry.target.selector]);
    const known = byPageAndSelector.get(key);
    byPageAndSelector.set(key, {
      element: known?.element ?? entry.target,
      page: entry.url,
      firstMs: known?.firstMs ?? entry.tMs,
      count: (known?.count ?? 0) + 1
    });
  });
  return [...byPageAndSelector.values()].map(
    ({ element, page, firstMs, count }) => `| \`${element.selector}\` | ${describeElement(element).replace(/ `.*`$/, "")} | ${page?.replaceAll("|", "\\|") ?? "(page not recorded)"} | ${formatTime(firstMs)} | ${count} |`
  );
}
function buildWalkthrough(input) {
  const { manifest, speech } = input;
  const entries = input.entries.filter((entry) => !isPageRootClick(entry));
  const lines = [
    ...speech.map((said) => ({
      atMs: said.startMs,
      text: `SAID "${said.text}" (until ${formatTime(said.endMs)})`
    })),
    ...buildActionLines(entries),
    ...(manifest.screen.screenshots?.items ?? []).map((shot) => ({
      atMs: shot.offsetMs,
      text: `SCREENSHOT ${shot.file}`
    }))
  ].sort((a, b) => a.atMs - b.atMs);
  const video = manifest.screen.video;
  const elementRows = buildElementRows(entries);
  return [
    "# Recording walkthrough",
    "",
    `Length ${formatTime(manifest.durationMs)}. Times are from the start of the recording.`,
    video ? `Screen video: \`${video.file}\`; its time 0 is ${formatTime(video.offsetMs)} here.` : "No screen video; see the screenshots listed below.",
    "",
    "SAID is the narration (speech to text, may contain mistakes). START is the page the recording began on.",
    "CLICK, TYPE, SUBMIT, CHECK and PAGE are what the person did, with the element and the selector the",
    'recorder captured; "on <url>" is the page the action happened on.',
    '"Elements used" has one row per selector per page address, so the same selector on another address,',
    "query and hash included, is another row. A selector inside a web component (shadow root) is relative",
    "to that component, and the recording does not say which one: two such elements on one page address",
    "with the same selector share a row.",
    "",
    "## Timeline",
    "",
    ...lines.length > 0 ? lines.map((line) => `- ${formatTime(line.atMs)} ${line.text}`) : ["- (empty)"],
    "",
    "## Elements used",
    "",
    ...elementRows.length > 0 ? [
      "| Selector | Element | Page | First at | Times |",
      "| --- | --- | --- | --- | --- |",
      ...elementRows
    ] : ["None."],
    ""
  ].join("\n");
}
const DEFAULT_FOLDER = join(homedir(), "Downloads", "worknet-recordings");
const MODEL_DIR = join(homedir(), ".cache", "worknet-recorder", "whisper");
const MODEL_URL = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main";
const VAD_URL = "https://huggingface.co/ggml-org/whisper-vad/resolve/main";
const VAD_FILE = "ggml-silero-v5.1.2.bin";
const DEFAULT_MODEL = "large-v3-turbo-q5_0";
const SEGMENT_MAX_CHARS = "60";
const WHISPER_COMMANDS = ["whisper-cli", "whisper-cpp"];
class TranscribeError extends Error {
}
function hasCommand(command) {
  try {
    execFileSync(command, ["--help"], { stdio: "ignore" });
    return true;
  } catch (error) {
    return error.code !== "ENOENT";
  }
}
function findWhisper() {
  const command = WHISPER_COMMANDS.find(hasCommand);
  if (!command) {
    throw new TranscribeError(
      "whisper.cpp is not installed. macOS: `brew install whisper-cpp`. Linux/Windows: build it from https://github.com/ggml-org/whisper.cpp and put whisper-cli on PATH."
    );
  }
  return command;
}
function assertFfmpeg() {
  if (!hasCommand("ffmpeg")) {
    throw new TranscribeError(
      "ffmpeg is not installed. macOS: `brew install ffmpeg`. Linux: `sudo apt install ffmpeg`. Windows: `winget install ffmpeg`."
    );
  }
}
async function ensureCachedFile(file, baseUrl) {
  const target = join(MODEL_DIR, file);
  if (existsSync(target)) return target;
  mkdirSync(MODEL_DIR, { recursive: true });
  const url = `${baseUrl}/${file}`;
  console.error(`Downloading ${file} once to ${MODEL_DIR} ...`);
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new TranscribeError(
      `Could not download ${url} (HTTP ${response.status}). Check the model name.`
    );
  }
  const partial = `${target}.part`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
  renameSync(partial, target);
  return target;
}
function ensureModel(model) {
  return existsSync(model) ? Promise.resolve(resolve(model)) : ensureCachedFile(`ggml-${model}.bin`, MODEL_URL);
}
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
function transcribeAudio(input) {
  const { folder, whisper, model, vadModel, language, hint } = input;
  const wav = join(folder, "audio-16k.wav");
  const outputBase = join(folder, "whisper");
  try {
    execFileSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-i",
      join(folder, "audio.webm"),
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      wav
    ]);
    execFileSync(
      whisper,
      [
        ...["-m", model, "-f", wav, "-l", language, "-bs", "5"],
        ...["-ml", SEGMENT_MAX_CHARS, "-sow", "--vad", "-vm", vadModel],
        ...hint ? ["--prompt", hint] : [],
        ...["-oj", "-of", outputBase, "-np"]
      ],
      { stdio: ["ignore", "ignore", "pipe"] }
    );
    return readJson(`${outputBase}.json`).transcription;
  } finally {
    rmSync(wav, { force: true });
    rmSync(`${outputBase}.json`, { force: true });
  }
}
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      model: { type: "string", default: DEFAULT_MODEL },
      language: { type: "string", default: "auto" }
    }
  });
  const folder = await openRecording(positionals[0] ?? DEFAULT_FOLDER);
  const { manifest, entries } = readRecording(folder);
  const whisper = findWhisper();
  assertFfmpeg();
  const model = await ensureModel(values.model);
  const vadModel = await ensureCachedFile(VAD_FILE, VAD_URL);
  const hint = buildVocabularyHint(entries);
  const segments = transcribeAudio({
    folder,
    whisper,
    model,
    vadModel,
    language: values.language,
    hint
  });
  const speech = buildSpeech(manifest.audio.offsetMs, segments);
  writeFileSync(
    join(folder, "transcript.json"),
    JSON.stringify(
      { schemaVersion: 1, model: values.model, language: values.language, hint, speech },
      void 0,
      2
    )
  );
  writeFileSync(join(folder, "walkthrough.md"), buildWalkthrough({ manifest, speech, entries }));
  console.log(`Recording folder: ${folder}`);
  console.log(
    `Wrote walkthrough.md and transcript.json (${speech.length} sentences, ${entries.length} actions).`
  );
}
main().catch((error) => {
  console.error(
    error instanceof TranscribeError || error instanceof RecordingError ? error.message : error
  );
  process.exit(1);
});
