# Changelog

## Unreleased

- **Codex can install the plugin.** A Codex manifest and marketplace file sit beside the Claude ones, so one copy of
  this repository installs in both.
- **Worknet sign-in works from Codex.** Codex signs in on its own local port (33419), so it no longer collides with
  Claude Code on 33418.

## worknet-campaigns 0.1.1

- **Ready for the Claude plugin directory.** Adds a license, an icon and the listing links; the README now says what
  the plugin records, downloads and sends.
- The browser connection runs Playwright MCP at a fixed version (0.0.88) instead of the latest one.
- The Worknet connection's address is fixed in `.mcp.json`; the `WORKNET_MCP_URL` override is gone.
- The scripts are shipped readable (not minified). Their behaviour is unchanged.
- The session-start note only says the plugin is installed and which skill starts a guide.

## worknet-campaigns 0.1.0

- **First version in this repository.** The plugin builds live in-app guides (Worknet campaigns): interview, design,
  build on a test widget, test on the real site, and hand over for go-live.
- Nine skills and two connections: the Worknet admin MCP and a Playwright browser.
