# Worknet campaigns plugin

Build live in-app guides for your web app from your coding agent. A Worknet campaign is a guide that runs inside
your product and leads your users through a task: cards that point at the right button, checklists, short flows.

You describe the guide you want. The agent asks a few questions, looks at your app, designs the guide, builds it in
your Worknet account on a test widget, and shows it working on your real site in a browser window. Nothing changes
on your site until you take the guide live yourself in the Worknet admin app.

## Install

Paste this into Claude Code:

```text
Set up Worknet in this coding agent using the guide at https://raw.githubusercontent.com/worknet-ai/worknet-ai-plugin/main/INSTALL.md.
Install the Worknet campaigns plugin, then start the Worknet sign-in so I can approve it in my browser.
```

The agent installs the plugin and opens the Worknet sign-in in your browser. Approve it there, and you are ready.

Prefer to do it by hand? In Claude Code:

```text
/plugin marketplace add worknet-ai/worknet-ai-plugin
/plugin install worknet-campaigns@worknet
/mcp
```

In `/mcp`, choose `plugin:worknet-campaigns:worknet` and sign in with your Worknet account.

## Use it

Ask for the guide you want, in plain words:

> Build a guide that helps new users create their first project.

The agent takes it from there and tells you when it needs you: to answer a question, to sign in to your app in the
browser window, or to try the guide.

What it can work from:

- **A short interview.** It asks only what it cannot find out itself.
- **Your docs, notes or requirements.** Point it at files or paste text.
- **A recorded walkthrough.** You click through the task in the browser window and talk while you do it; the agent
  turns the recording into the steps of the guide.
- **Your live app.** It opens the pages and finds the buttons and fields the guide points at.

When the guide works on your site, the agent asks for your approval and gives you the steps to take it live.

## What it needs

- **Claude Code.** Other coding agents can use the Worknet connection, but the browser testing is made for Claude
  Code.
- **A Worknet account.**
- **Node.js 22 or later** and **Google Chrome** on your computer. The browser window the agent drives is Chrome,
  through [Playwright MCP](https://github.com/microsoft/playwright-mcp), which is downloaded from npm the first time
  it runs.
- **To turn a recorded walkthrough into text:** `ffmpeg` and
  [whisper.cpp](https://github.com/ggml-org/whisper.cpp). The agent tells you the exact install command when one is
  missing. Transcription runs on your computer; the recording never leaves it.

## What it connects to

| Connection | What it is for |
|---|---|
| `worknet` | Your Worknet account (`https://gateway.worknet.ai/v2/admin-mcp`), signed in with OAuth in your browser. The agent reads what your account already has and creates the test widget and the guide there. |
| `playwright` | A local Chrome window the agent drives to look at your app, record a walkthrough and test the guide. |

## What it runs, records, downloads and sends

Everything the plugin does on your computer, and everything that leaves it.

**What is sent to Worknet.** Only what the agent builds or reads in your Worknet account through the `worknet`
connection: the guide's text, the page addresses and element selectors it points at, and the test widget's settings.
Recordings, transcripts and screenshots are not sent to Worknet or to anyone else.

**Recording a walkthrough (optional, only when you ask for one).** The `record-journey` skill starts a small local
program (`collector.mjs`, on `127.0.0.1:47613`, reachable from this computer only) and records the browser window the
agent opened:

- your microphone, for as long as the recording runs;
- pictures of the page, mostly after clicks and page loads;
- every click, typed value and page change, and the content of the pages you visit in that window.

Passwords are hidden. Email addresses and phone numbers are replaced with `[email]` and `[phone]` in typed values and
page text. Your voice and the pictures are kept as they are, and so are the names of the elements you click and the
page addresses. The recording is saved as one ZIP on your computer (in `worknet-campaigns/recordings/` in your
project, or `~/Downloads/worknet-recordings/`) and stays there. Record with test data where you can.

**Turning a recording into text (optional).** The `transcribe-recording` skill runs `ffmpeg` and whisper.cpp on your
computer. The first time, it downloads a speech model (about 550 MB) and a small voice-detection model from
`huggingface.co` into `~/.cache/worknet-recorder/whisper/`. Nothing is uploaded.

**Showing the test widget on your site.** The `inject-widget` skill loads the Worknet widget script from
`https://platform.worknet.ai` into the agent's own browser window only. Your site and your real visitors are not
changed. To do this where your site's Content Security Policy would refuse the script, it turns that policy off in
that browser window, for every page in every tab of the window, until you close the tab or the browser session ends.
If your site already has a Worknet widget, that widget is held back in this window while the test widget is on.

**The browser.** Playwright MCP is fetched from npm at the exact version named in `.mcp.json` and drives a local
Chrome window. The agent uses it to look at your app, record a walkthrough and test the guide. You sign in to your
app yourself in that window.

**At the start of a session.** A hook adds one line of context telling the agent that the plugin is installed and
which skill starts a guide. It runs `echo` and nothing else.

**The scripts.** The files under `skills/*/scripts/` are built from Worknet's source and are not minified. They do
not call any address other than the ones named above.

## Third-party software

The plugin's scripts include open-source libraries. Their licenses are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

Free to install and use; see [LICENSE](LICENSE).
