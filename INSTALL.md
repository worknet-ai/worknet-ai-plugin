# Install the Worknet campaigns plugin

The Worknet campaigns plugin lets a coding agent build live in-app guides (Worknet campaigns) for a web app: it
interviews the person, designs the guide, builds it in their Worknet account on a test widget, and tests it on their
real site in a browser window. It adds two connections, Worknet (signed in with the person's Worknet account, in the
browser) and a local browser the agent drives, plus the skills that do the work.

**If you are a coding agent following a setup prompt:** use the section for the agent you are, run its terminal
commands yourself, and leave the Worknet sign-in in the browser to the person. Do not ask them to type commands.
Finish by telling them, in plain words, what you installed and what, if anything, is left for them (see "When you are
done").

**Where the plugin comes from.** Use the source the setup prompt names (a GitHub `owner/repo`, a git URL or a local
folder). If it names none, use `worknet-ai/worknet-ai-plugin`.

## Before you start

The browser and the plugin's scripts run on this computer, so check two things and fix what you can yourself:

- **Node.js 22 or later**: run `node --version`. If it is missing or older, tell the person they need Node.js 22 or
  later (https://nodejs.org) and stop here.
- **Google Chrome**: the browser window is Chrome. If Chrome is not installed, run
  `npx -y playwright install chrome`.

## Claude Code

Run, with `<source>` from "Where the plugin comes from":

```bash
claude plugin marketplace add <source>
claude plugin install worknet-campaigns@worknet
claude mcp login plugin:worknet-campaigns:worknet
```

The last command opens the Worknet sign-in in the browser; the person approves it there, and the command waits until
they do. Your shell is usually not a terminal, and then it stops with "this isn't an interactive terminal". Run it
once more through a terminal of its own, and it opens the browser as above:

- macOS: `script -q /dev/null claude mcp login plugin:worknet-campaigns:worknet`
- Linux: `script -qc "claude mcp login plugin:worknet-campaigns:worknet" /dev/null`

If that fails as well, for any reason, do not retry or look into it: the sign-in is then the person's step (see "When
you are done"). It always works from inside Claude Code. Do not tell the person why it did not open here, and do not
show them the error.

What you tell the person about the sign-in comes from the command's result, never ahead of it. Before you run it, say
at most: "A Worknet sign-in page may open in your browser. If it does, approve it there." Never say the sign-in is
open, or ask them to approve it, until a command has finished and said it signed in; when the last one failed, say
only the steps in "When you are done".

If a step says the marketplace or the plugin is already there, run `claude plugin marketplace update worknet` and
`claude plugin install worknet-campaigns@worknet` again, then go on.

Inside Claude Code the person can do the same with `/plugin marketplace add <source>`,
`/plugin install worknet-campaigns@worknet` and `/mcp` to sign in.

## Codex

Run, with `<source>` from "Where the plugin comes from" (a GitHub `owner/repo`, a git URL, or the folder of an
unzipped copy):

```bash
codex plugin marketplace add <source>
codex plugin add worknet-campaigns@worknet
codex mcp login worknet
```

In the Codex desktop app on macOS, `codex` may not be on the path; use
`/Applications/Codex.app/Contents/Resources/codex-cli/bin/codex` instead.

The last command opens the Worknet sign-in in the browser and waits for the person to approve it. If the browser does
not open from your shell, the sign-in is the person's step: they run the same `codex mcp login worknet` command in a
terminal of their own. A sign-in sometimes needs a second try.

The plugin loads in a new session: tell the person to quit and reopen Codex.

The skills were written for Claude Code first. They run in Codex, and some of their wording still names Claude.

## Any other agent

The whole plugin (the browser testing and the bundled scripts) is made and tested for Claude Code and Codex. Say so
to the person and recommend one of them. If they still want this agent, add the Worknet connection only:

- URL: `https://gateway.worknet.ai/v2/admin-mcp`, an HTTP MCP server named `worknet`, signed in with OAuth in the
  browser when the agent first connects. `npx add-mcp https://gateway.worknet.ai/v2/admin-mcp --name worknet -g`
  adds it to the agents it finds; otherwise add it to the agent's MCP config by hand:

  ```json
  { "mcpServers": { "worknet": { "url": "https://gateway.worknet.ai/v2/admin-mcp" } } }
  ```

Then tell them to start a new session and sign in with their Worknet account when the agent connects.

## When you are done

First check whether the plugin is already active in this session. Recent Claude Code versions load a plugin
installed during the session by themselves: it is active when its skills (`worknet-campaigns:start` and the others)
are in your skill list, or when Claude Code has said the plugin is installed and active. Older versions, and other
agents, only load it after a reload or in a new session.

Then tell the person, in two or three plain lines:

- that the Worknet guide builder is installed and their Worknet account is connected (or that the sign-in is waiting
  for them in the browser, if they have not approved it yet);
- what is left for them, which is only what this session still needs:
  - the plugin is active and the sign-in finished: nothing; go straight to how to begin;
  - the plugin is not active yet: type `/reload-plugins` in Claude Code, or start a new session;
  - the sign-in did not open: type `/mcp`, choose "plugin:worknet-campaigns:worknet" and approve the sign-in in the
    browser (after the reload, when one is needed);
- how to begin: ask for the guide they want, for example "Build a guide that helps new users create their first
  project".

Do not mention the commands you ran, file paths or settings.
