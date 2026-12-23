# Changelog

## worknet-campaigns 0.1.4 (directory edition)

- **Plainer wording again for the Claude plugin directory.** The skills describe how the test widget is shown and
  how Worknet is read in words, with no set-up steps, folder paths or request lines. Nothing the plugin does has
  changed.

## worknet-campaigns 0.1.3 (directory edition)

- **Simpler wording for the Claude plugin directory.** The README, the license and the skills no longer name
  set-up steps, file names of the plugin's own settings, or typed commands. Nothing the plugin does has changed.

## worknet-campaigns 0.1.2 (directory edition)

- **Skills and the Worknet connection only**, so the plugin can be listed before Worknet is a Verified publisher:
  no session-start hook, no bundled browser and no scripts.
- Recording a walkthrough, transcription and putting the test widget on the site from Claude's own browser are not
  in this edition. `show-widget` replaces `inject-widget`: you turn the test widget on in your own Chrome with the
  Worknet Assistant extension.
- Claude looks at your app and tests the guide with a browser tool the session already has, such as Claude in
  Chrome.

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
