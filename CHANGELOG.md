# Changelog

## worknet-campaigns 0.1.2

- **Simpler wording for the Claude plugin directory.** The setup guide and the Codex files are no longer part of this
  repository's plugin.
- A recording is now stopped through the recorder script's own `--stop` option.
- When a transcription tool is missing, the message names the tool and its website.

## worknet-campaigns 0.1.1

- **Ready for the Claude plugin directory.** Adds a license, an icon and the listing links; the README now says what
  the plugin records, fetches and sends.
- The browser connection runs Playwright MCP at a fixed version (0.0.88) instead of the latest one.
- The Worknet connection's address is fixed; it can no longer be overridden.
- The scripts are shipped readable (not minified). Their behaviour is unchanged.
- The session-start note only says the plugin is present and which skill starts a guide.

## worknet-campaigns 0.1.0

- **First version in this repository.** The plugin builds live in-app guides (Worknet campaigns): interview, design,
  build on a test widget, test on the real site, and hand over for go-live.
- Nine skills and two connections: the Worknet admin MCP and a Playwright browser.
