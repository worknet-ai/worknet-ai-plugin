---
name: go-live
description: Show a validated Worknet campaign to the customer on their real site, get their explicit approval, record who approved it, and give them the steps to take it live themselves in the Worknet admin app. Use when a campaign has passed validate-campaign and the user wants the customer to review it, approve it or publish it.
---

# Approve and go live

Your own validation is internal. The customer's approval is the gate: nothing reaches real visitors before it, and
the approval is recorded every time.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## 1. Show the customer

- The campaign has a passing run in `campaigns/<name>/test-results.md` with nothing open that changes what visitors
  see, "Still to check" is none, and nothing is left under "Later, for the full guide" in the design: a quick
  version is for trying, never for approval. Otherwise finish it with `validate-campaign` first.
- Show it on their site with `inject-widget`, in the harness browser, and walk them through it. A customer without a
  harness previews it with the Worknet Assistant Chrome extension and the test widget's key.
- Collect what they want changed as a batch. Changes go back through `gather-requirements`, `design-campaign` or
  `build-campaign`, then `validate-campaign`, then here again.

## 2. Record the approval

The user is usually the customer's admin, who can approve it themselves: ask them directly, "Do you approve this
campaign, as shown, to go live?" Do not send them to get approval from their team. Only when they say they are
building for someone else (for example Worknet's CS for a customer) does the approval come from that customer. Only
an explicit yes from someone who can decide for the customer counts. Silence, "looks good so far" or your own
judgment do not.

Add a row to the Approvals table in `requirements.md`: the campaign, who approved it (name and role), the date, the
test run it was shown from, and how it will go live. Mark each requirement the campaign covers as live there once it
is live.

## 3. Go live

Only the customer goes live, in the Worknet admin app. You never mark anything production, never create a key
alias, and never change a widget that is already live, even when asked. Write them the exact steps for their case:

- **Their site does not embed a Worknet widget yet:** a key alias for the chat app, marking the chat app
  production, and the embed snippet with the alias's key and the widget script address `inject-widget` uses (`build-api/agents-and-widgets`, "Loading a widget on a
  test page") for their developer to add to the site.
- **Their site already embeds a live widget:** attaching this campaign to that widget, in the order they choose.

When they say it is done, check it through the connection (the chat app is production, or the live widget lists the
campaign) and record how it went live in the Approvals row.

If `inject-widget` had to turn off the site's Content Security Policy to show the widget, tell the customer before
going live: their real visitors will not see the widget until the site allows the widget script.

After it is live, the chat app and everything it uses are read-only for the builder. Later changes are made on a test
copy and go through this skill again.
