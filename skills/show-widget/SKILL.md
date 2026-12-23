---
name: show-widget
description: "Get a built Worknet campaign's test widget showing on the customer's real site, with no change to the site, so the campaign can be seen and tested there. Use to see a built campaign on the target site, before validating it, before showing it to the customer, or when the user asks how to see the guide on their page."
---

# Show the widget on the real site

A campaign is built on a test widget, and a test widget shows nowhere until something puts it on a page. This
edition does not put it there by itself. The user does, in their own browser, in one of the two ways below. Nothing
on the customer's site changes, and only the user's browser sees the widget.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## What you need

- **The widget key:** `widgetKey` in `campaigns/<name>/records.json` (the test widget `build-campaign` created).
  Never give out a key you did not build unless the user names it.
- **The target site allowed** on the test widget: its origin matches the chat app's `allowedSiteGlobs`. Otherwise
  the widget is refused on that site. Check it through the Worknet connection before you ask the user to do anything.

## Two ways

1. **The Worknet Assistant browser extension (the usual way).** With the extension and the test widget's key, the
   widget shows on the pages of the user's site in their own browser. Give them the key, and ask them to tell you
   when they see the widget. A user who does not have the extension gets it from Worknet's team.
   - The extension carries its own copy of the widget. If a card looks different from the design, or does not show
     at all, note the extension's version from its own page and treat it as a **Worknet** finding
     (`validate-campaign`, "Sort every finding").
   - If the site already has a Worknet widget of its own, ask the user what they see: one widget, or two. Do not
     run `validate-campaign` while two widgets are on the page.
2. **A test page.** When the user cannot use the extension, the widget is shown on a test copy of the page that
   their developer prepares with the test widget's key (`build-api/agents-and-widgets`, "Loading a widget on a
   test page"). Write down for them what the developer needs. The test page must also be allowed on the test widget.

Never try to get the widget onto the site by changing the site's security settings from a browser tool, and never
ask the user to turn a browser's protections off.

## Check it

When the user says the widget is there, look at the page with the browser tool you have, if it works in the browser
where the widget shows. Otherwise ask the user what they see. Then:

- Record in `campaigns/<name>/test-results.md` how the widget was shown (the extension and its version, or the
  test page's address) and the key.
- Tell the user what to expect: the campaign shows only if the visitor is eligible (`build-api/procedures`, "Test
  with an eligible visitor"). A page that was already open does not pick up a newly attached campaign: reload.

## Turning it off

The user removes the key in the extension, or turns the extension off. Their site then shows what it showed before.
Say so when the testing is over.

## Before going live

The extension shows the widget even where the site's own rules would refuse the widget script. The customer's real
visitors still need the site to allow it: when the site has a Content Security Policy, tell the user before going
live (`go-live`).
