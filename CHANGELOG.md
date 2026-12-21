# Changelog

## Unreleased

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
