---
name: record-journey
description: Record a person walking through a web app while they narrate, from the harness — the agent opens a browser through Playwright MCP, records the microphone, every click, typed value, page change and screenshots, and saves the same ZIP the Recorder Chrome extension saves. Use when building a Worknet campaign needs to see a journey, or the user wants to record a flow, a walkthrough or a demo. Recording is optional: requirements can also come from the interview, docs and a look at the app.
---

# Record a journey

The person does the flow and talks; you only run the recording. You open a browser window, hook the recorder into
it, and save one ZIP that the `transcribe-recording` skill reads, exactly like a recording made with the Recorder
Chrome extension, which customers without a harness use instead. Do not click, type or navigate in that browser yourself while it records: everything
that happens there is recorded as the person's action.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## What you need

- **A Playwright MCP with `browser_run_code`**, running with a visible window (not `--headless`), because the person
  uses that window. It comes with the plugin; if it is missing, follow `start` ("Setting up, when it is needed"), or
  the user records with the Chrome extension instead. Other ways to drive Chrome are not supported yet.
- **The recorder connection** (`recording_start`, `recording_stop`, `recording_status`,
  `recording_retry_microphone`, `recording_transcribe`, `recording_transcribe_status`). It comes with the plugin.
- **Google Chrome**, which on a Mac also records the voice in a window of its own.
- Node 22 or later on the person's computer. Nothing is installed; the scripts in `scripts/` are prebuilt.

## Steps

1. Ask which page to start on, unless the user already said. Open it in the browser before you record. If it
   needs a login, the person logs in themselves in that window and tells you when they are on the start page:
   recording starts only then, so the sign-in is not part of it. Before you record, tell the person what is kept
   as it is: their voice, and pictures of the page, mostly after clicks and page loads. Nothing in the voice or the
   pictures is hidden: what they say and what is on the page is in them. Masking covers only some of the recorded
   page data: passwords are hidden, and email addresses and phone numbers show as `[email]` and `[phone]` in typed
   values and page text. The names of clicked elements and the page addresses are not masked. Suggest test data, or
   that they look through the ZIP before they share it.
2. Start the collector with the recorder connection's `recording_start` tool: `url` is the start page. Leave `out`
   empty: the ZIP then goes to `~/Downloads/worknet-recordings/` on the person's computer, where `transcribe-recording`
   looks first. The recorder connection comes with the plugin and runs next to the browser, also when your own
   commands run somewhere else (a sandbox or a virtual machine), so never start the collector with a command of
   your own when the tool is there. If the tool says the collector is already running or the port is busy, a
   recording is already running: ask the user, then stop that one with `recording_stop`.
   Only when there is no `recording_start` tool at all: run
   `node <skill base directory>/scripts/collector.mjs --url <start page>` in the background, and use
   `curl -s -X POST http://127.0.0.1:47613/stop` where the steps below say `recording_stop`. It prints
   `Attach script: <path>`; read that file for step 3.
3. `recording_start` answers with the attach script. Pass it, whole and unchanged, as the `code` of
   `browser_run_code`.
   - `CAPTURE ATTACHED, voice not checked yet. …` (on a Mac) — the page is being recorded and the voice is recorded
     in a small separate Chrome window, "Worknet recorder - your voice", that opens by itself. Call `recording_status`:
     - `MICROPHONE ON` — go on.
     - `WAITING FOR THE MICROPHONE` — ask the person to look for that small window. If macOS asks whether Google
       Chrome may use the microphone, they click Allow. Check again after a few seconds. If it stays waiting, or the
       window is not there, call `recording_retry_microphone` and check again.
     - `MICROPHONE FAILED` — tell the person what it says. `Permission denied by system` means Google Chrome is off
       under System Settings › Privacy & Security › Microphone: they turn Google Chrome on there (not Claude, not the
       terminal), then you call `recording_retry_microphone`. `NotFoundError` means there is no microphone.
     Do not tell the person to start the flow before the microphone is on.
   - `RECORDING. …` (other systems) — the voice is recorded in a second tab of the same window. Go on.
   - `NOT RECORDING. …` (other systems) — tell the user what it said; when they have allowed the microphone in the
     Worknet recorder tab, run the same attach script again.
   - `The collector refused to start: Already recording…` — the microphone is already on and nothing was changed. Go
     on.
4. Tell the person, in a few lines: the window is open on the start page; the small recorder window (or tab) records
   their microphone and must stay open; do the flow the way visitors should, and say out loud what visitors should get and why; press
   **Stop** on the red badge at the top of the page when done, or tell you they are done.
5. Wait. When the person says they are done, call `recording_stop`; it answers with the ZIP path. If they pressed
   Stop, the collector stops on its own: `recording_status` then ends with `Saved <path>`.
   `Recording failed: No microphone audio was recorded` means the microphone tab was closed or never started:
   record again. The ZIP is on the person's computer. If you cannot read that folder from where you run, the next
   skill transcribes it there with `recording_transcribe`; no access to the folder is needed.
6. Continue with the `transcribe-recording` skill on that ZIP, then `gather-requirements` to add what it shows to
   the requirements file.

## What is recorded

The same files as the extension (see the ZIP's own `README.md`): `audio.webm`, `timeline.json` with a selector for
every clicked or typed-in element, `rrweb-events.json`, and `screenshots/`. Screenshots are taken mostly after clicks
and page loads, but not every click or page load has one. There is no screen video. Every tab the person opens in
that window is recorded; pages inside other sites' iframes are not.
