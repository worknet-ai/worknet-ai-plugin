---
name: transcribe-recording
description: Turn a Worknet campaign recorder ZIP into a timed walkthrough — the narration as text, interleaved with every click, typed value, submit and page change and the selector of each element. Use when the user has made a recording with the Worknet campaign recorder Chrome extension or the record-journey skill, or mentions a recording ZIP in Downloads/worknet-recordings, before designing a campaign from it.
---

# Transcribe a recording

The Worknet campaign recorder (the Chrome extension, or the `record-journey` skill) saves one ZIP per recording, by default in `~/Downloads/worknet-recordings/`. It holds
the narration (`audio.webm`), the screen (`screen.webm`, or `screenshots/` when no screen was shared), what the person
did (`timeline.json`, with a CSS selector per element) and the page changes (`rrweb-events.json`). Its own `README.md`
explains every file and the clock.

This skill writes two files into the recording's folder:

- `walkthrough.md`: one time-ordered list. `START` is the page the recording began on; `SAID` lines are the
  narration; `CLICK`, `TYPE`, `SUBMIT`, `CHECK`, `PAGE` and `TAB` lines are what the person did, each element with
  its recorded selector and, when it changed, the page it happened on. It ends with a table of every element used,
  one row per selector per page.
- `transcript.json`: the narration alone, `{ speech: [{ startMs, endMs, text }] }`, on the same clock.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## Steps

1. Find the recording. Use the ZIP or folder the user named. Without one, the script takes the newest ZIP in
   `~/Downloads/worknet-recordings/`. If the user saves to another folder (the extension lets them pick one inside
   Downloads), ask for it or pass that folder.
2. Run the script in this skill's base directory (shown when the skill loads):

   ```
   node <skill base directory>/scripts/transcribe.mjs [<recording.zip | folder>] [--language en] [--model <name>]
   ```

   - It unzips next to the ZIP (`<name>.zip` → `<name>-<id>/`, where the id comes from the ZIP's content) and prints
     that folder. Unzipping never overwrites a folder that is already there, so a ZIP that was replaced gets a new
     folder. A run on the same ZIP uses its folder again and writes `transcript.json` and `walkthrough.md` in it anew.
   - After it unzips, it checks the recording, before it looks for the tools, fetches a model or transcribes. If it
     says the recording is unsupported or not usable, show the user that message and stop.
   - `--language` defaults to `auto`. Pass the spoken language when it is known; detection on a short clip can pick
     the wrong one.
   - `--model` is a Whisper model name or a path to a `ggml-*.bin` file. The default, `large-v3-turbo-q5_0`, is the
     accurate one; `small` or `base` are faster and get more words wrong. Do not switch to a smaller model to save
     time.
   - The first run fetches the model (about 550 MB) and a small voice-detection model once to
     `~/.cache/worknet-recorder/whisper/`. Tell the user. Transcribing takes about twice the recording's length on a
     laptop, so give the command a long timeout or run it in the background.
   - To spell on-screen words right, it hands Whisper the names of the elements the person touched, from
     `timeline.json`. `transcript.json` keeps that hint.
3. If it stops because a tool is missing, tell the user which one and where the message says to get it, and
   wait. It needs Node 22 or later,
   `ffmpeg` and whisper.cpp (`whisper-cli`). Nothing leaves the machine: transcription runs locally.
4. Read `walkthrough.md` and give the user a short summary: how long, which pages, the main steps. Speech to text makes
   mistakes on product names — check a doubtful word against the element names in the walkthrough and the page text
   in `rrweb-events.json`, and say so when one looks wrong rather than silently fixing it. If whole sentences make no
   sense, ask the user what they said there; never fill the gap with a guess.

## Reading the walkthrough

- Times are `mm:ss.s` from the start of the recording. Narration is usually a little ahead of or behind the action it
  describes; match them by meaning, not only by time.
- `TYPE` is logged when the field is left, so it can appear after the next sentence starts.
- The recorder masks passwords and shows email addresses and phone numbers as `[email]` and `[phone]`. The screen
  video is not masked.
- To see the screen at a moment, take a frame from the video. The walkthrough says where the video's time 0 is;
  subtract it: `ffmpeg -loglevel error -ss <seconds> -i screen.webm -frames:v 1 frame.jpg`, then read the image.
- Lines for the recorder's own popup page or `about:blank` come from opening the extension and can be ignored.

Next, add what the recording shows to the requirements file with the `gather-requirements` skill. Its steps and
elements are then used by `design-campaign`.
