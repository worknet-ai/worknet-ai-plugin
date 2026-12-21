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
  through [Playwright MCP](https://github.com/microsoft/playwright-mcp), which is downloaded the first time it runs.
- **To turn a recorded walkthrough into text:** `ffmpeg` and
  [whisper.cpp](https://github.com/ggml-org/whisper.cpp). The agent tells you the exact install command when one is
  missing. Transcription runs on your computer; the recording never leaves it.

## What it connects to

| Connection | What it is for |
|---|---|
| `worknet` | Your Worknet account (`https://gateway.worknet.ai/v2/admin-mcp`), signed in with OAuth in your browser. The agent reads what your account already has and creates the test widget and the guide there. |
| `playwright` | A local Chrome window the agent drives to look at your app, record a walkthrough and test the guide. |

## Third-party software

The plugin's scripts include open-source libraries. Their licenses are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
