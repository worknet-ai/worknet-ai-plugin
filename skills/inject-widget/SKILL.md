---
name: inject-widget
description: Show a Worknet widget on the customer's real site in the harness browser, with no change to the site — every page load of that site in that browser window gets the widget, even where the site's security policy would block it. Use to see a built campaign on the target site, before validating it, before showing it to the customer, or when the user asks to load or remove the widget on a page.
---

# Show the widget on the real site

The harness loads the widget into its own browser window over CDP (Playwright MCP). Nothing on the customer's site
changes, and only that browser window sees the widget. Without a harness, the customer uses the Worknet Assistant
Chrome extension for the same job.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## What you need

- **A Playwright MCP with `browser_run_code`**, with a visible window. It comes with the plugin; if it is missing, follow `start` ("Setting up, when it is needed").
- **The widget key:** `widgetKey` in `campaigns/<name>/records.json` (the test widget `build-campaign` created).
  Never load a key you did not build unless the user names it.
- **The widget script URL:** `<Worknet admin address>/chat-widget/embed.js` (`build-api/agents-and-widgets`,
  "Loading a widget on a test page"). The admin address is `https://platform.worknet.ai`, unless `printenv
  WORKNET_ADMIN_URL` gives another one (a Worknet developer testing another Worknet sets it). Never guess it from
  the Worknet connection's address: a key built on another Worknet answers 401.
- **The target site allowed** on the test widget: its origin matches the chat app's `allowedSiteGlobs`. Otherwise
  the widget answers 403.

## Steps

1. Open the target site page in the harness browser (`browser_navigate`). If it needs a login, the user signs in
   themselves in that window.
2. Read `scripts/inject.js` in this skill's base directory. Replace `WIDGET_SCRIPT_URL` and `WIDGET_KEY` with the
   values above, change nothing else, and pass the whole text as the `code` of `browser_run_code`.
3. Read the answer:
   - `WIDGET READY on <url>: test key <key> from <script URL>`: the test widget started, from the test widget's own
     deployment, and it is the only widget on the page. It now loads again after every page load of that site, in
     every tab of that window. Another site in the same window keeps its own widget. Record the key and the script
     URL in the test results.
   - If the site already embeds a widget, `READY` has two notes: `held back the site's own widget script` and `the
     site set its own widget configuration (key …), the test widget ignored it`. That site's own widget does not
     load in this window while the test widget is on. Tell the user, in plain words.
   - `the test widget runs without the site's jwt, customContext`: the site gives its own widget a signed-in identity
     or context that the test widget does not get. The test visitor is anonymous to the test widget. A campaign for
     signed-in visitors cannot be checked this way: say so, and do not report its steps as passed.
   - `WIDGET NOT READY … another widget script started before the test widget`: the site loads its widget from an
     address that does not end in `/chat-widget/embed.js`, so the injector cannot hold it back. The widget on the
     page is not the test widget. Do not run `validate-campaign` on this site in this window. Ask the user for a page
     of the site without their widget, or a test copy of the page.
   - `WIDGET NOT READY … the widget script did not load`: the script URL is wrong or unreachable from this machine.
   - `WIDGET NOT READY … no answer within 20 s`: the script loaded but the widget did not start. Check the key, the
     deployment and `allowedSiteGlobs`; the browser console (`browser_console_messages`) shows the widget's error.
   - `WIDGET NOT READY … <n> widget elements on the page`: more than one widget is on the page. Do not run
     `validate-campaign`.
   - `WIDGET NOT READY … this browser session already holds test key …`: the test widget is set up for another
     site, or with another key or script URL, in this browser session. The script changed nothing: the first site
     keeps its test widget and this page is as it was. To test this site or this widget, start a new browser session.
   - `WIDGET NOT READY … open a page of the target site first`: the window shows no site page yet.
4. Tell the user what to expect: the campaign shows only if the visitor is eligible (`build-api/procedures`, "Test
   with an eligible visitor"). A page that was already open does not pick up a newly attached campaign: reload.

## Turning it off

Pass this as the `code` of `browser_run_code`:

```js
async (page) => {
  const preview = page.context().__worknetPreview;
  return preview ? preview.turnOff(page) : 'TEST WIDGET OFF: it was not turned on in this browser session';
}
```

Read the answer:

- `TEST WIDGET OFF on <site>`: the site stops getting the test widget in this window and its own widget loads
  again. The script reloaded the open pages of that site. It works from any page of the window, and nothing the
  site does afterward, such as clearing its storage, brings the test widget back. If a tab was still opening, the
  script waits for it first, so the answer comes only after every tab is clean.
- Any other answer, such as an error: the test widget is not fully off. Run the same code again.
- The Content Security Policy does not come back with it. It stays off in each tab that was open while the test
  widget was on, until that tab is closed or the browser session ends. A tab opened after the answer has the
  policy. To see the site with its policy, open it in a new tab and close the old one.

Running `scripts/inject.js` again on the same site, with the same key and script URL, turns the test widget back on.
Running it again while it is on only reloads the page and checks the widget again.

The script holds one test widget for one site per browser session. On another site, or with another key or script
URL, it answers `WIDGET NOT READY … this browser session already holds test key …` and changes nothing. To switch,
start a new browser session.

## What it does

The site is the origin (scheme, host and port) of the page that was open when the script first ran.

- Holds `window.__WorknetWidget` at the test key on every page load of that site, in the top page only, not inside
  the site's own frames. The site's own assignment is recorded and ignored. Pages of other sites are not touched.
- Loads the test widget script. On pages of that site only, it blocks every other `…/chat-widget/embed.js`, so the
  site's own embed cannot start a widget first. A widget reads its configuration once, and the first widget script
  on a page wins. Another site in the same window loads its own widget script as usual.
- Turns off the Content Security Policy over CDP (`Page.setBypassCSP`), so a site that would refuse the widget
  script still shows the widget here. The browser has one switch per tab for this, not one per site: while the test
  widget is on, the policy is off for every page in every tab of that window, on any site. Any tool can set that
  switch and nothing can read it, so the script never turns it back: that could undo another tool's setting. The
  policy returns for a tab when that tab is closed, and for the window when the browser session ends. The
  customer's real visitors still need the site to allow the widget script: when that is the case, tell the user
  before going live.
- Removes only what it added: its page script and its request rule. Other request rules in the window stay in place.
