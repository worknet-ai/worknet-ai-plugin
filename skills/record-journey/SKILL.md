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
- Node 22 or later. The scripts in `scripts/` are prebuilt.

## Steps

1. Ask which page to start on, unless the user already said. Open it in the browser before you record. If it
   needs a login, the person logs in themselves in that window and tells you when they are on the start page:
   recording starts only then, so the sign-in is not part of it. Before you record, tell the person what is kept
   as it is: their voice, and pictures of the page, mostly after clicks and page loads. Nothing in the voice or the
   pictures is hidden: what they say and what is on the page is in them. Masking covers only some of the recorded
   page data: passwords are hidden, and email addresses and phone numbers show as `[email]` and `[phone]` in typed
   values and page text. The names of clicked elements and the page addresses are not masked. Suggest test data, or
   that they look through the ZIP before they share it.
2. Start the collector in the background, from this skill's base directory (shown when the skill loads):

   ```
   node <skill base directory>/scripts/collector.mjs --url <start page> [--out <folder>]
   ```

   It prints `Attach script: <path>`, a file it writes next to the ZIP. The ZIP goes to `--out`, by default `~/Downloads/worknet-recordings/`, where
   `transcribe-recording` looks first. In a campaign session (see `start`), pass `--out worknet-campaigns/recordings`. If it says the port is busy, a recording is already running: ask the user,
   then stop that one with `node <skill base directory>/scripts/collector.mjs --stop`.
3. Read the attach script file and pass its whole content, unchanged, as the `code` of `browser_run_code`. It opens a
   microphone tab and then the start page.
   - `RECORDING. …` — go on.
   - `NOT RECORDING. Microphone failed: …` — the browser could not use the microphone. `Permission denied by system`
     on macOS means the app that started the browser is not allowed to. macOS checks the app the agent runs in
     (Terminal, iTerm, VS Code, Cursor, the Claude app), not the browser: System Settings › Privacy & Security ›
     Microphone, turn that app on, restart it if macOS asks, then run the same attach script again (the collector keeps
     waiting). `NotFoundError` means there is no microphone. Tell the user what it said.
   - `NOT RECORDING. The microphone did not start within 20 s…` — the browser is probably waiting for the person to
     allow the microphone in the Worknet recorder tab. Ask them to allow it, then run the same attach script again;
     what was recorded so far is kept.
   - `The collector refused to start: Already recording…` — the microphone is already on and nothing was changed. Go
     on.
4. Tell the person, in a few lines: the window is open on the start page; a second tab records their microphone and
   must stay open; do the flow the way visitors should, and say out loud what visitors should get and why; press
   **Stop** on the red badge at the top of the page when done, or tell you they are done.
5. Wait. When the person says they are done, run `node <skill base directory>/scripts/collector.mjs --stop`; it
   prints `Saved <path>` with the ZIP path. If they pressed Stop, the collector exits on its own and its output ends with `Saved <path>`.
   `Recording failed: No microphone audio was recorded` means the microphone tab was closed or never started:
   record again.
6. Continue with the `transcribe-recording` skill on that ZIP, then `gather-requirements` to add what it shows to
   the requirements file.

## What is recorded

The same files as the extension (see the ZIP's own `README.md`): `audio.webm`, `timeline.json` with a selector for
every clicked or typed-in element, `rrweb-events.json`, and `screenshots/`. Screenshots are taken mostly after clicks
and page loads, but not every click or page load has one. There is no screen video. Every tab the person opens in
that window is recorded; pages inside other sites' iframes are not.
