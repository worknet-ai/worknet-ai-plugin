---
name: validate-campaign
description: Run a built Worknet campaign yourself on the customer's real site in the harness browser, check each step against the design and the requirements, sort what went wrong, fix what is yours to fix, and write the test results. Use after build-campaign, before showing a campaign to the customer, after the customer's app changes, or when a live campaign is reported broken (maintenance).
---

# Validate a campaign

Before the customer sees a campaign, you run it yourself on the site the customer gave, the way a visitor would. Your
validation is internal; the customer's approval is the gate (`go-live`).

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## What you need

- `campaigns/<name>/design.md`, its requirements in `requirements.md`, `records.json` and `app-map.md`.
- The widget on the target site: `show-widget` first.
- A browser tool this session already has, on the browser where the widget shows. With none, you cannot run the
  guide yourself: ask the user to walk through it and tell you what they see at each step, read what happened
  through the connection, and report the run as checked by the user, not by you.
- The Worknet connection (`api_request`), to read what happened.
- `build-api/…` names a page of the build reference that comes with the `build-campaign` skill, in its `build-api` folder.

## Run it

1. **A fresh visitor.** The campaign shows only to an eligible visitor (`build-api/procedures`, "Test with an
   eligible visitor"). Start from a visitor with no progress: a new browser session, or delete the test visitor you
   created before, through the connection, never a visitor you did not create unless the user agrees
   ("A fresh start for the user" below). Add each test visitor's id to `records.json`. In the browser, remove only
   the widget's own saved data for the site. Never clear its cookies or all its storage: that signs the user out of
   their app, and the test stops until they sign in again.

   **The window is yours while you test.** Before the first run, tell the user in one line that you are checking
   the guide in the browser window, about how long it takes, and that they should not click there until you say
   it is their turn. If you still see something you did not do (a click, a typed value, a saved record), say what
   you saw, wait until they are done, and run again from a fresh visitor. A disturbed run is never reported as
   passed or as partly checked.
2. **Follow the campaign as a visitor.** Start it the way a visitor would (the page, the checklist row), at the
   window size the user has: a larger test window hides the overlaps they will see, so leave the window as you
   found it. For every card: take a screenshot, read the card, and do what it asks in the browser. No card may
   cover its element, the field being filled or the button the visitor presses next. Before anything that leaves a mark
   outside the test (a send, a publish, an invite, a payment), stop and hand that click to the user.
3. **First, the happy path.** One run, as one visitor, does both of these:
   - the whole guide once, in order, from the welcome card to the finish card: only that run shows what happens
     between flows;
   - each step done in order, in every flow, through a real save on test data when the user allows it: only a
     save shows the check, the tick and the hand-off. Without one, report the flow as unverified, not as passed.

   Fix what this run finds and run it again, until it passes. A run in which you could not see a card or its result
   is run again, not reported as partly checked. Fixing the records you built is your job: do it
   without asking, and tell the user in one progress line. Stop to ask only for what the user alone can answer (a
   requirement finding, a click that leaves a mark outside the test). After three runs that still fail, stop: tell
   the user what works, what does not and what you would change, and let them choose. On the quick path
   (`design-campaign`, "The two paths"), stop there and show the user ("Show it early" below). On the full path, go straight on.
4. **Then, every other path.** In the runs together, cover at least:
   - one step done before its card asks (the guide must notice, not repeat the step);
   - every card that ends on its own button: without pressing it, do what a visitor does next (type, press Enter
     or Tab, click the next field). The card must still be there. Your own press of the button proves nothing
     about a visitor who never saw it;
   - one card closed and, in a separate run, one card ignored (the visitor goes on using the page), each time
     with the flow resumed after (it must come back at the same step). The closed card must be followed by the
     card that asks what is in the way, and its "Keep going" must draw the same step. Before the closed run, read the effective
     `onStepDismiss` from the step, flow and campaign you built: the step's value, else the flow's, else the
     checklist's, else the agent decides (`build-api/campaigns`, "Flows" and "Type-specific `behavior`"). What
     each value does after a close is not in the build docs: check it on the first run and record what happened;
   - each `close` and `link` button the design gives a card. A button's outcome is what the visitor pressed, not
     proof that the task is done: the step passes on the design's "Done when" evidence. What follows a `link`
     press is not in the build docs: check it on the first run and record what happened;
   - the page state where the thing a step creates already exists;
   - each "If that does not happen" path the design lists;
   - a visitor who goes quiet on a step: the design's idle policy, and what the visitor sees.

   After fixes from these runs, run only the flows they touched, then the whole guide once more in order.
5. **Read what happened,** after every run. Through the connection: the visitor's progress,
   and the conversation with the tools the agent called (`build-api/procedures`, "Test with an eligible visitor").
   Compare with the design step by step: did each card show on the right page and element, did each step finish on
   what the design calls done, and did the visitor see the result. Between two steps Worknet draws by itself the
   conversation gains no agent turn: where it did, find the step that fell back to the agent (a target with no
   selector, a watch with no `outcome`) and fix it as a build finding. After the last card of each run, the
   agent's final reply must be empty: any text there is an agent finding, because it leaves a chat bubble over
   the page.

## Show it early

On the quick path, when the happy path passes, write the run in `test-results.md` (with "Still to check: every
other path"), then **end your turn** with a message that says:

- the quick version works from start to finish on the test widget, in a sentence or two on what the visitor sees;
- nothing is live;
- it is their turn now: they can try it in the browser window, and tell you when they are done. You do not touch
  the window until they answer;
- next comes the full guide: what the quick version left out (the design's "Later, for the full guide"), then
  the less common moments (a closed card, a visitor who goes quiet, a step done early). That takes longer, and you
  start when they say so.

This is a stop, not a progress line: never start the full guide in the same turn. When the user answers, offer
them a fresh start if they tried it ("A fresh start for the user"). Then add what the design left for later
to the design, build it (`build-campaign`, "Revising"), run the happy path again, and go on to every other path.

A guide whose other paths are not checked yet is not ready for the customer's approval (`go-live`). If the user
wants to stop there, record every path not checked under "Open" in `test-results.md`.

## Keep it quick

- **Wait for what you expect, never a fixed time.** The guide's cards are drawn where page locators cannot see
  them, so wait for the screen to change and settle: in the same browser script as the action, take a screenshot
  every second and stop once it differs from the one before the action and the next one is the same. Set a limit:
  about 10 seconds for a card Worknet draws by itself, up to 60 seconds for one the campaign agent writes. A page
  change you expect in the app itself can be waited for with a locator. Reaching the limit is a finding to look
  at, not a reason to wait longer. A fixed pause is never longer than 2 seconds and never stands
  in for a card: a run full of fixed pauses spends minutes the customer waits through.
- **One screenshot per card,** once it is there, and one at the end of the run. Do several actions with no card
  expected between them in one browser script.
- **An app bug is reported, not worked around.** When the customer's app does something wrong (an error on a save
  that still worked, a page that breaks), write it as an **app** finding with what you saw, change the step for it
  at most once, and tell the user. Do not keep rewording the step and running the guide again.
  A watch that does not fire (typing in a field the guide does not notice) is handled the same way: switch the step
  to its own button once, report it as a **Worknet** finding, and go on.
- **Test data once.** Create what the runs need once and reuse it, and remove it once, at the end. Before a step on
  one of the app's own dialogs (a delete confirmation), minimize the guide's window so it does not cover it.

## Sort every finding

| Kind | Means | Do |
|---|---|---|
| **build** | A selector, page, `finishOn`, card or description in a record is wrong, or a guide standard is not met, even when the campaign works | Fix it with `build-campaign` ("Revising"), on records in `records.json` only |
| **agent** | The campaign agent acted against what its flow or step told it | Make the instruction a short, exact rule in the step or flow description; do not add more prose to the agent |
| **app** | The customer's app behaves in a way the design did not expect | Add it to `app-map.md`, and to the design if it changes a step |
| **requirement** | The campaign does what was designed, but that is not what the customer needs | Back to `gather-requirements`; do not decide it yourself |
| **Worknet** | The widget or server did something wrong on its own | Write the symptom, the time, the visitor id and the page. Do not work around it |

Collect a run's findings first, then fix them together. After a fix, reload the page and start the flow again: an
open conversation keeps the old configuration. Run again until a run passes with nothing new.

**A fresh start for the user.** After a fix or an improvement, if the user has already tried the campaign in the
test browser, offer to clear their progress so they can test from the start. Say what it does: it clears their
progress in every campaign for that browser, and removes nothing they saved in their own app. Always ask, and never
clear it before they answer.

## Several flows at once

A campaign with several flows is validated flow by flow, and the flows can run at the same time: give each flow
to its own sub-agent, then fix all findings together and re-run until every flow passes. Each sub-agent needs its
own browser (its own window and visitor), with the widget shown as `show-widget` describes, so their visitors' progress and
cards do not mix. With one shared browser window, run the flows one after another. These runs come on top of the
one run of the whole guide in order, which no split run replaces.

## test-results.md

Write `campaigns/<name>/test-results.md`, newest run first:

```markdown
## Run <n>, <date and time>

- Site: <URL>. Widget: <widgetKey>, script <widget script URL>, as `show-widget` recorded them. Visitor: <id>.
- Worknet: <admin app address>, deployment <its `stage` and `version`, read through the connection>.
- Plugin: worknet-campaigns <plugin version>, <where the plugin came from, if known>.
- Records as tested: <for each record in records.json: kind, _id, updatedAt from the GET just before the run>.
- Covered: <happy path / done early / closed / ignored / each button / already exists / each other path>
- Still to check: <the paths not covered yet, or none>

| Step | Requirement | Checked | Card result (kind, outcome) | What followed | App evidence | Result | Finding |
|---|---|---|---|---|---|---|---|
| <stepId> | R1 | card on `#save` at /signup | `element`, `complete` | next step drawn | "Saved" shown | pass | |
| <stepId> | R2 | resumed after closing | `dismissed` | resumed at step 1 | none | fail | build: fixed `llmDescription` |

Open: <findings not fixed yet, with their kind>
```

Then tell the user: what passed, what is still open, and whether the campaign is ready to show to the customer: it
is ready only when "Still to check" is none.

## Maintenance

When the customer's app changes or a campaign is reported broken, run this skill again on the current site. Update
`app-map.md` first with what changed, fix the selectors and steps with `build-campaign`, and run again. A campaign
that is live is read-only here: fix it on its test copy and let the customer go live again (`go-live`).
