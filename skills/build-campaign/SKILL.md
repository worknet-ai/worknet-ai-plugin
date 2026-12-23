---
name: build-campaign
description: Build a designed Worknet campaign in the user's tenant through the Worknet MCP connection — look at the live app for pages and stable selectors, reuse what the tenant already has, create the agent, flows, campaign and a dedicated test widget, record every id, and check the records back. Use when a campaign design in worknet-campaigns/campaigns/NAME/design.md is ready for the builder, or when an existing campaign built this way needs changes (fixed selectors, reworded steps, new targeting).
---

# Build a campaign

You turn a campaign design into Worknet records. This skill is the method. What Worknet can build, every field, the
order of calls and every error are in the build reference that comes with this skill, in its `build-api` folder. It
is the source of truth, and you read it, not your memory:

| Page | Read |
|---|---|
| `build-api/index` | First: what can be built and how the records fit |
| `build-api/api-conventions` | Before the first call: envelopes, errors, PUT replaces the whole record, tags |
| `build-api/procedures` | The build order, testing, revising and removing |
| `build-api/campaigns` | Campaign, flow, step, layout and segment fields |
| `build-api/agents-and-widgets` | The agent, the widget chat app, loading a widget on a page |
| `build-api/rules-and-pitfalls` | Before you change anything; the safety rules |
| `build-api/agent-capabilities` | Only when the agent needs knowledge or data |

Each page is a file in that folder (for example `build-api/procedures.md`). If the reference and anything in this
skill disagree, the reference wins. Read nothing about how to build from anywhere else. Giving the campaign agent
its own tools is not part of this edition: when a design needs one, say so and leave that part to Worknet's team.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## Before you start

- **The design is ready.** `campaigns/<name>/design.md` says "ready for the builder", and every requirement it covers
  is `confirmed` in `requirements.md`. Otherwise go back to `design-campaign` or `gather-requirements`.
- **The decisions are there.** `requirements.md` records the user's own answer on knowledge and on memory
  (`gather-requirements`). If one is missing, ask before you build.
- **The Worknet connection works.** An `api_request` tool is available, and a read of your own user through it answers. Without it,
  stop. If it only needs a sign-in, ask for it as `start` describes ("Setting up, when it is needed"); if it fails, tell the user only what `start`'s "How to talk to the user" gives for that.
- **A browser the harness drives**, on the target site from `requirements.md`. The user signs in to their app
  themselves; never ask for or type their password.

## Rules you never break

- **Change only records this skill created**, listed in `campaigns/<name>/records.json`, or records the user names
  explicitly. Everything else in the tenant is read-only. Names, prefixes and tags do not prove who created a record.
- **Never touch a widget that may be live:** `production: true`, or any key alias pointing at it. Do not attach
  campaigns to it.
- **Reference shared records, never edit them.** To change a shared layout, theme or segment, create a copy.
- **Build on a new, dedicated widget chat app**, embedded only where you test.
- **Never mark anything production and never create a key alias.** Going live is the customer's step after they
  approve.
- **Never read, write or log a secret value.** A person enters secrets; you refer to them by id. That includes the
  sign-in the browser keeps for the user's app: never read its storage or cookies for a token.

## Steps

1. **Read.** The design, the requirements it covers, and the reference pages above.
2. **See what exists.** Follow "Inspect what already exists" in `procedures`: your user, the chat apps, campaigns,
   flows, layouts, segments, agents, models and production usage. Read `campaigns/<name>/records.json` if it
   exists: this is a revision, so reuse those records and do not create them again. Reuse a shared layout, theme,
   segment or model when it fits.
3. **Look at the app.** In the harness browser, for every step of the design:
   - The page path, and whether it is a full page load or in-app navigation.
   - The selector of each element. It must match exactly one element across the page and its same-origin frames,
     including hidden ones, and still match after a second full load and after reaching the page by in-app
     navigation. Prefer `data-testid`, `aria-label`, `name` and stable ids over generated ones. Replace a recorded
     selector that fails, and note why.
   - What proves the step done (the design's "Done when"), as the page shows it: a URL, a click, a field's change, a
     message.
   - Dialogs, iframes, rich-text editors the page snapshot cannot read, and the product's own tours or popups.
   - For each value the design calls unreadable, what the guide receives: a bare `<redacted>`, a filled state, or
     the value's shape. Build no check on evidence the guide does not receive.
   - For a step that creates something, the page in both states: before anything exists and after. Walk screens
     that create records only with the user's permission, on test data, and never finish a send or publish. The
     permission is the "Test data" decision in `requirements.md`: ask only when it is missing, and say what a no
     costs: what each form needs before it saves, and what it shows after,
     stay guesses, so its save check is built unverified. A form you did not save stays unverified even when the
     user tells you what it needs; say so in step 4 and under "Built".

   Write what you found to `worknet-campaigns/app-map.md`: one section per page, its elements with selectors and
   what each role can see. Later campaigns and maintenance reuse it. A step you could not check is listed as
   unchecked, and its card must not rely on a selector.

   On the quick path (`design-campaign`, "The two paths"), a page `app-map.md` already lists as checked, with its
   save seen, is not walked or saved again: load it once and confirm its selectors still match.

   Work in parallel where the pieces do not depend on each other: while you look at the app, sub-agents can read the
   docs pages and list what the tenant has. Looking at several pages at once needs one browser per sub-agent; with
   one shared browser window, look at the pages one after another, because sub-agents in the same window take each
   other's tabs.
4. **Propose (user).** In a few plain lines: what you will create (the assistant, each flow with its number of
   steps, the campaign, the test widget), what you will reuse, every page element that differs from the design,
   anything you cannot build as designed, and every limit visitors will notice (for example a row that also shows
   to people it does not fit), each with the choice the user has, asked as `start` describes ("How to talk to the
   user"). The user's approval of the design is the approval to build what it describes: when nothing differs
   from it and no choice came up, say in a few lines what you will create and build it. Ask again only about what
   differs or needs a choice, and build nothing that depends on the answer before you have it. Never build a
   weaker check than the design asks for; report it and let the user choose. Keep the plan you stated: step 6
   compares the build with it.
5. **Build**, in the order of "Build a checklist campaign" in `procedures` (or its variant for other types). After
   every create, add the record to `records.json` at once, before the next call. For steps and flows:
   - Mint each `stepId` once and keep it across edits: progress and drawing a step by name use it.
   - Use the step's `page.url` for the page, the card's target for the element, and `finishOn` for what the page
     shows when it is done.
   - A step the design marks "the guide checks the page" gets an `llmDescription` that says what to check. It must
     not finish on its trigger alone.
   - A flow the design opens with a question card gets that card as its first step, and the step is the agent's:
     its `llmDescription` says that the card's text is the default (never "draw it as written": the agent's
     instructions decide), that "use what I have" records the flow `completed` in a call of its own and then
     draws the hand-off step, and that "create a new one" goes on to the next step. Where the design counts a save
     the app refuses as a duplicate as done, say so in the save check's `llmDescription`, with the words the app
     shows.
   - Leave the checklist's `inOrder` at `false` unless the design locks the order.
   - Every other step gets no `llmDescription`: a card with its text, a selector on every target and watch, and an
     `outcome` on every watch and `close` button. Worknet then draws it by itself, with no turn of the agent (the
     build docs do not describe this yet). A target given only in words leaves the step to the agent. Give every
     flow `onStepDismiss: pauseFlow`, so a closed card means the same in every guide.
   - A step that only brings the visitor to a page skips when they are already there (the step's
     `excludePagesGlobs`), with no extra button. Check it on the live page.
   - Whatever card follows the save check comes after the agent records the flow `completed`, so the row ticks
     first: the hand-off, or a step the design puts between the save and the hand-off. The agent does this only
     when told, so write it in the flow's `llmDescription` in these words: "After the save check passes, record
     the flow completed in a call of its own, wait for its result, and only then draw the next step."
     Where the app lands after a save (often a list, not the saved record's page), say so there too, and that
     landing there is not the visitor leaving the task. Its `flow`
     buttons start the next flows: at once for a flow the visitor has not started, through the agent for one they
     have.
   - Knowledge and memory, when `requirements.md` decides them: build them as `procedures` says ("Attach
     capabilities to the campaign agent"), and reuse a knowledge source the tenant already has for that address.
     The visitor profile is built for every guide, as memory the agent reads each turn and writes to: reuse a
     profile the tenant already has for this product, and key it as the design says (per user or per browser,
     `build-api/agent-capabilities`). A test widget whose visitors are anonymous needs the per-browser key to
     have any memory: say under "Built" which key the live guide needs.
   - Write the flow's `llmDescription` with when it starts and when it is complete. A one-step flow is completed only
     by the agent.
   - The agent's instructions hold only what the platform cannot know: the product, the audience, the tone, the facts
     from the design, where it answers and what it remembers (the design's "Guide standards"), that it pauses
     without a chat message when the visitor leaves the page, and what to do outside the
     campaign. Write what follows a closed card in these words: "When the visitor closes a step's card, the flow
     is paused. Then draw one card that asks what is in the way, with the buttons 'Keep going', 'Show me the task
     list' and 'I'm done for now'. 'Keep going' draws the same step again. If that card is closed, or the visitor
     is done for now, draw nothing more." (That the agent gets a turn after a close is not in the build docs:
     check it on the first run.) Write the finish in these words, with the design's finish text: "After you
     record a flow completed, if every flow of the guide is now completed, draw the finish card in place of that
     flow's hand-off step: <text>, with one button that closes it." Write how it uses what it knows in these
     words: "Before you show a card of your own (a question, a hand-off, the card that asks what is in the way,
     the finish card), check what you already know about the visitor from your memory, the page and what they
     said. If it helps, say it on the card in one line, with the same title and the same buttons. Skip a question
     card only when what you know leaves a single possible answer, for example the visitor has nothing to reuse.
     Then go on to the step that answer leads to. When in doubt, show the card. Never record a flow completed
     from what you know alone: only the visitor's press on a button, or a passed save check, completes it." Do not restate card, selector or progress rules (`procedures`, "Write the campaign
     agent's instructions"). Write where it speaks in these words: "Everything you say goes on a card. The final
     reply text of every turn is empty: zero characters. Never 'Done.', never 'OK', never a summary. The only
     exception is when the visitor's last message was typed in the chat window itself."
   - The test widget lists the campaign, supports the visitor kind you test with, and its `allowedSiteGlobs` covers
     the target site. For repeat tests set the focus gap to 0, as `procedures` describes.
6. **Check it back.** GET every record you created and compare it with what you sent. Check that the chat app, the
   campaign and its flows name each other, and check every selector again on the live page. Then compare what you
   built with the plan you stated in step 4: every record, every flow and its number of steps. Name each
   difference and why in your report (for example "the plan had 4 steps in this flow; I built 3, because …"). A
   difference the user did not agree to is either fixed before you report or put to them as a choice.
   Then check the records against the design's "Guide standards". A miss is fixed before you report; it is never
   put to the user as a choice:
   - every step that is neither a save check nor a question card has no `llmDescription`, a selector on every target and watch, and an
     `outcome` on every watch and `close` button;
   - every flow has `onStepDismiss: pauseFlow`, one step per required input, one save check and one hand-off, and
     whatever follows the save check comes after the flow is recorded `completed`;
   - every flow the design opens with a question card has it as its first step, and the checklist's `inOrder` is
     `true` only when the design locks the order;
   - every result in the design's "The journey" has its step, and no fixed card says what only some visitors did;
   - a checklist campaign has its welcome card, with its two buttons;
   - the agent's instructions carry the closed-card sentence, the finish sentence and the sentences on using what
     it knows, word for word, with the design's finish text;
   - the agent has the visitor profile attached as memory, keyed as the design says, and no step tells it to draw
     a card "as written";
   - no field card sits below its field in a stacked form;
   - the task list and the launcher sit at the bottom right, and every step the visitor acts on has the spotlight.
7. **Cover the requirements.** Write a table in `campaigns/<name>/design.md` under "Built": each requirement it
   covers, and whether it is covered, partial or not covered, with the reason. Show it to the user. Never call the
   work done with an unexplained row.

Next, show the campaign on the target site with `show-widget` and check it there with `validate-campaign`. Go
straight on in the same turn, with a one-line progress note: the test widget and the test data were agreed in the
interview, so the only thing to ask between the build and the test is what `show-widget` needs from the user.

## Revising

For a change after testing or a request from the customer: read the record, change only what is needed, and send the
whole record back (`procedures`, "Revise without losing configuration"). Only records in `records.json` are yours to
change. Reload the test page after the change; an open page keeps the old campaign set.

## Removing

When the user asks to remove a test build, delete what `records.json` lists, in the reverse order `procedures` gives.
If a delete is refused because something else uses the record, stop and ask the user. Delete nothing that is not in
`records.json`.

## records.json

```json
{
  "tenantId": "<from GET /me>",
  "builtBy": "<userId from GET /me>",
  "widgetKey": "<the test chat app's key>",
  "created": [
    { "kind": "agent", "_id": "<id>", "name": "<name>", "at": "<ISO time>" },
    { "kind": "campaignFlow", "_id": "<id>", "name": "<name>", "requirements": ["R1"], "at": "<ISO time>" }
  ],
  "reused": [{ "kind": "campaignLayout", "_id": "<id>", "name": "<name>" }]
}
```

Use the `kind` names of the `tags` call in `api-conventions` (`agent`, `campaign`, `campaignFlow`, `campaignLayout`,
`campaignSegment`, `chatApp`, …).
