# Changelog

## Unreleased

- **A recording can be transcribed on the computer that holds it**, through the recorder connection, when the
  agent's own commands run in a sandbox or a cloud workspace.
- **On a Mac the voice is recorded in a small Chrome window of its own.** macOS then asks about the microphone for
  Google Chrome, which it can do from any agent app; before, the request could hang with nothing to allow.
- **Recording works when the agent's commands run somewhere else than the browser**, as in ordinary Claude desktop
  sessions. A new recorder connection starts the collector next to the browser; `record-journey` uses its
  `recording_start` and `recording_stop` tools instead of commands.
- **Codex can install the plugin.** A Codex manifest and marketplace file sit beside the Claude ones, so one copy of
  this repository installs in both.
- **Worknet sign-in works from Codex.** Codex signs in on its own local port (33419), so it no longer collides with
  Claude Code on 33418.
- The Worknet address is now written plainly in `.mcp.json`; the `WORKNET_MCP_URL` override is gone, because Codex
  does not read that form.

## worknet-campaigns 0.1.0

- **First version in this repository.** The plugin builds live in-app guides (Worknet campaigns): interview, design,
  build on a test widget, test on the real site, and hand over for go-live.
- Nine skills and two connections: the Worknet admin MCP and a Playwright browser.
