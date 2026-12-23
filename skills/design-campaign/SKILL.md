---
name: design-campaign
description: Turn confirmed requirements (with any recording walkthrough, docs or notes behind them) into a Worknet campaign design — the pages, the elements with their selectors, the steps with card text, what wakes the guide on each step, what proves the step done, what happens on other paths and what the visitor sees — with every point marked heard, seen or guessed. Use after gather-requirements, when the user wants to build a Worknet campaign (onboarding, checklist, tour, tips).
---

# Design a campaign

The design is the hand-off to whoever builds the campaign: an agent using the Worknet build docs and the Worknet connection, or a
person. It says **what** to build and **where on the page**, in plain words. It does not contain API bodies; the
builder turns it into records and checks every selector, trigger and check on the real app.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## Inputs

- `worknet-campaigns/requirements.md`: the confirmed requirements this campaign covers. Design only from
  `confirmed` ones; a `proposed` one goes back to `gather-requirements` first. Without a session folder, run `start`.
- `worknet-campaigns/app-map.md`, if it exists: the pages and selectors already checked on the live app.
- `walkthrough.md` of any recording the requirements cite. A recording is optional: a campaign can be designed from
  docs and a look at the app alone. If a cited recording has no walkthrough, ask the user for its steps in words: this edition does not transcribe recordings.
- The screen video or screenshots, for moments the words and clicks do not explain.
- Anything else the user gives: docs, SOPs, requirement text, answers in this chat. They count as **heard**.

## Mark every requirement

| Mark | Means | Example |
|---|---|---|
| **heard** | Someone said or wrote it: the narration, a doc, the user in chat. Quote it, with the time for narration. | "People always miss the plan cards" (00:12) |
| **seen** | The person did it in the recording, or it is on screen. Give the line or the frame. | `CLICK #plan-team` (00:19) |
| **guessed** | Your inference. Say why. Every guess that changes the campaign is shown to the user before the build: an open question, or a line under "Assumed". | Checklist rather than a tour: three separate tasks |

Do not upgrade a mark. Every selector you write must appear, character for character, in the walkthrough or in
`worknet-campaigns/app-map.md` (selectors checked on the live app). Cite where it came from: the walkthrough time,
or "app-map". Never make one up or take it from the page's code, not even from a naming pattern (`#plan-starter` recorded does not give you
`#plan-team`): when neither has it, leave the Selector cell as `—`, describe the element in words, and write
"builder finds it on the live page" in Notes.

## What each step must answer

A recording shows one happy path. The campaign agent at run time also meets visitors who skip ahead, get refused,
cancel or walk away. Each step in the design answers five questions:

| Field | Answers | Write |
|---|---|---|
| Visitor does | What the visitor does in the app | The action and the element |
| Check when | What wakes the guide to look at the page | Events: a visitor action on an element (an app button such as Save, a field change), a page change, a button on the guide's card, a wait running out. Include actions from a later step that a visitor can do early |
| Done when | What proves the requirement is met | What the app itself shows: the saved record, a success message, a field value |
| If that does not happen | What the guide does on the other paths | Only the paths that can happen on this step |
| The visitor learns the result from | What the visitor sees for done and for each path above | Card or page text, in a place the visitor can see |

Rules for these fields:

- **A trigger is not proof.** A click, a button on the guide's card or a URL change can wake the guide. It does not prove that the
  task succeeded. "Done when" names the app's own result. A URL alone does not prove a save, for example. When
  "Done when" asks for more than the trigger, write "the guide checks the page" in the step, so the builder makes
  it a step the campaign agent judges and not one the trigger finishes on its own.
- **Check every event in the build docs.** The build docs are the reference: `build-api/…` names a page of the build reference that comes with the `build-campaign` skill, in its `build-api` folder. Before you hand the design on, look up each "Check when" event in the
  build docs (`build-api/campaigns`, "Card content and actions": what a step can
  watch on an element or a URL, and which buttons a card can have). Mark it `available` with the page and section
  that show Worknet offers it, or `proposed` with what the docs lack. Do not leave an event unchecked. A recording
  or the customer asking for it does not show that a trigger exists.
- **A button on the guide's card is optional, and only what the docs list.** Use only the card buttons the build
  docs list; do not invent one (there is no "Continue" or "Next" button). To let the visitor say they are done,
  pick a listed button that reaches the campaign agent, which then checks the page, and cite it. If the visitor
  can do the app action first (Save before pressing the guide's button), the step says how the guide notices that
  and what it does.
- **Unreadable is not empty.** Some values reach the guide hidden or redacted (Worknet redacts email addresses, for
  example). For each, name the fact the customer needs: the value is present, valid, an exact value, or equal to
  another. A bare `<redacted>` shows none of these. A field's own filled state can show presence, and a value's shape
  (an email, a date) only if the guide receives it. When the evidence does not show the fact, the guide says which
  value it could not read, and never reports it as empty, wrong, matching or done. Do not swap the customer's fact
  for one the evidence shows: make it an open question.
- **The idle policy is the customer's, counted in waits.** For a visitor who does nothing on a step, write the
  customer's policy in waits (for example one reminder, then a pause), never in seconds or minutes. A card waits a
  fixed time that the campaign author cannot set, so never promise a time in card text, in the design or to the
  user; a customer who needs one gets an open question. If the customer said nothing, assume one reminder, then a pause, mark it
  guessed and list it under "Assumed". When a wait runs out, Worknet hands the step back to the campaign agent, which decides on any
  reminder or pause (the build docs do not describe this yet; the builder tests it). So write the policy where the
  agent reads it.
- **Use the answers you have.** Before you write an open question, look for the answer in every input. If an input
  answers it, use that answer, mark it heard and cite the input.
- **Ask the customer about the business, the builder about the app.** An open question is a business decision: what
  counts as done, what the guide does when the visitor gets something wrong or leaves something out, what the visitor
  is told, who sees the campaign and when it comes back. If a path matters and nobody decided it, write your guess
  and mark it guessed. With a default that has a source, list it under "Assumed"; without one, add an open question. Do not present it as a requirement, and do not settle it inside a step
  ("the guide asks them to go back") without asking. What the app itself does
  is for the builder to find: a selector, what Cancel or Edit does, what a refused save shows. List those under "For
  the builder", not under Open questions.
- **Design the journey before the forms.** With more than one flow, write what each flow creates, what it needs and
  which later flow uses its result ("The journey" in `design.md`). A field that takes an earlier flow's result gets
  its own step, even when the form marks it optional. A result that nothing uses is a finding: a step is missing,
  or the flow does not belong.
- **A form's requirements are seen only at a save.** What a form needs before it saves, and what it shows after,
  are **guessed** until a save was seen, whatever the form marks as required. Mark them so, and list each such form
  under "For the builder". A recording that includes the save shows it: take the page the app lands on after the
  save from the recording, not from what such apps usually do. What a document or the user says happens after a
  save is heard, not seen.
- **Defaults you may assume,** each listed under "Assumed": flows listed in the order they depend on each other,
  and not locked in that order (lock the list only when every flow needs the one before it); a flow
  ends at its save; a flow that creates something an account normally has once and reuses (a connection, an
  integration, an account-wide setting) opens with a question card with two buttons: one uses what they have,
  which records the flow done and goes to the hand-off, the other creates a new one and runs the steps (name each
  such flow under "Assumed", and do not make the guide read the answer off the page); a flow that creates an
  ordinary record, one of many a visitor can have, gets no question card unless the user asks for one; a save the
  app refuses because the thing already exists counts as done; a visitor who goes quiet gets one reminder, then a
  pause; any other refused save is explained with what the app shows; a visitor who lacks something a step needs
  (a connection, a record to choose) is told on a card what is missing and where to create it, and the flow
  pauses.
- **Say it once.** A rule that holds for every step (for example how to treat unreadable values) goes in "Across all
  steps", not in each step.
- **Stay proportionate.** A step that only opens a page needs one line per field. Spend the detail on the steps where
  the visitor enters data or saves.

## The two paths

The requirements record the path the customer chose (Decisions, "Path").

- **Quick:** a first version the customer can try soon. Design what every visitor does on the way to the result,
  and nothing more: the welcome card, each flow's field steps, one save check and its hand-off, with every guide
  standard below. Write the card text yourself and keep it fixed: a card the campaign agent writes takes seconds
  longer to show, so it is only for a step where the guide must check the page. Every step sits on a screen you
  have opened and seen with its elements: a task whose screens you could not see goes under "Later", never into
  agent-written cards. A task starts on the page that holds its first element; when the previous task ends on
  another page, its hand-off button takes the visitor there. The visitor profile stays, as every guide has one:
  the cards the campaign agent runs anyway (question, hand-off, finish) say what it knows, as "The guide never asks
  what it already knows" below describes, and every other card keeps its fixed text. Leave out the "If that does
  not happen" paths, answers from documentation, the visitor journey, and any other extra: list each under
  "Later, for the full guide" in `design.md`, with what the customer already decided about it. Tell the customer
  what the quick version leaves out when you show the design.
- **Full:** design everything this skill describes, tested in full before the customer sees it.

After the customer has tried the quick version, the full guide is the same design with "Later, for the full guide"
added: revise it, never start over.

## Guide standards

Worknet's rules for a guide: how it is paced and where things sit. Apply every one. They are fixed: the user does
not drop one and no input overrides one, so every guide built here behaves the same way. Where a rule names an
exception, use only that exception and write it under "Guide standards" in `design.md`. An input that asks for
something else is told to the user as a limit, not followed. They are not business decisions, so they are not open
questions.

- **Worknet draws a step by itself unless the guide must judge.** A step without "the guide checks the page" shows
  the moment the step before it is done, with no wait for the campaign agent (the build docs do not describe this
  yet; the builder tests it). Keep the check for what needs one, usually the save, so the rest of a flow is instant.
- **One step per required input.** Walk a form field by field, not one card for the whole form. A field step is done
  when the visitor edits the field. Worknet sees the edit, not the value, so the card also carries the listed button
  that completes a step without the agent (`close`), for a field that is already filled. A dropdown, a switch or a
  dialog gives no edit to watch: that button is how its step completes. Optional fields get one line on
  the save step's card, unless they take an earlier flow's result.
- **The card sits by its element** and never covers it, the field being filled, a dropdown's open options or the
  button the visitor presses next. In a form whose fields are stacked, the card goes beside its field, not below
  it: below covers the next field. Choose the side that covers no label and no other field, and check it on the
  live page at the user's window size. A place on the screen is only for a step with no element.
- **Spotlight what the visitor acts on.** The spotlight dims the rest of the page. A plain highlight is for an
  element the visitor only needs to notice.
- **The task list and the launcher sit at the bottom right,** in one place for the whole guide. Pick another corner
  only when they cover something the visitor needs there, such as a Save button, and say why.
- **A checklist guide opens with a welcome card:** who it is for, what they will get done, and two buttons: one
  starts the first flow, one opens the list of all tasks. It shows before the campaign agent runs, so its text is
  fixed. It can ask who the visitor is; it cannot greet them with what the guide remembers.
- **Every flow ends with a hand-off.** Once the last check passes, the flow is recorded done, so its row ticks.
  Then a card says what was done and offers two buttons: one starts a flow that is still open, one stops for now.
  When no flow is left open, the finish card shows in place of this card.
- **The guide ends with a finish card.** When a visitor completes the last flow still open, whichever flow that
  is, the campaign agent shows one card about the whole guide in place of that flow's hand-off: what the visitor
  now has, and one button that closes it. Write its text in `design.md` under "Finish".
- **A tick means the result exists.** A flow is recorded done only when what it creates is there: its save check
  passed, or one of the defaults the user kept says so (the visitor answered that they already have it, the app
  refused the save because it already exists). No button that only skips a flow ticks its row.
- **A closed card pauses the flow and asks why,** in every flow. When the visitor closes a step's card, the
  campaign agent shows one card that asks what is in the way, with three buttons: one goes back to the same step,
  one opens the task list, one stops for now. Closing that card, or stopping for now, shows nothing more. The
  visitor can always resume at the same step from the task list.
- **Fixed text is true for every visitor who can reach it.** A card Worknet draws by itself cannot know what the
  visitor did. What depends on that is settled by the guide's order or said by the campaign agent, never written on
  a fixed card. So a card that says "this needs X first", with a button that starts X, is only for a flow a visitor
  can reach before X. In a guide with a fixed order, leave it out.
- **A question is answered on a card,** by the same element, with the step left open, and from the documentation
  when the requirements name one. The chat window opens only when the visitor asks for it.
- **Every guide has a visitor profile:** a small memory of facts about each visitor. The campaign agent reads it
  and adds what the visitor states, and the customer can add facts from outside at any time, with no rebuild. It
  is kept per user when the product signs its visitors in and the widget passes who they are, and per browser when
  visitors are anonymous. Write which one under "Guide standards" in `design.md`.
- **The guide never asks what it already knows.** On the cards the campaign agent runs (question, hand-off, in the
  way, finish) the text in `design.md` is the default. The agent shows it as written when it knows nothing about
  the visitor, and says what it knows on the card when it does: their name, what they already have. A question
  card is skipped only when what the agent knows leaves a single possible answer, for example the visitor has
  nothing to reuse; when in doubt it is shown, and no other card is skipped. The agent never records a flow done
  from what it knows alone. A step Worknet draws by itself keeps its fixed
  text.

Every flow has the same shape: its field steps, one save check, one hand-off, with a question card first where
the design gives the flow one. Every card is one of seven:

| Card | Holds | Buttons |
|---|---|---|
| Welcome | Who the guide is for and what they will get done | Start the first flow; open the list |
| Question | Whether the visitor already has what the flow creates, in one line | Use what I have; create a new one |
| Field step | One required input, by its element, with the spotlight | The listed button that completes the step |
| Save check | The save button; optional fields in one line | None: the guide checks the page |
| Hand-off | What was done | Start a flow still open; stop for now |
| In the way | The question, after a step's card was closed | Keep going; show me the task list; I'm done for now |
| Finish | What the visitor now has, once every flow is done | Close |

A step that only brings the visitor to a page skips when they are already there. Do not add a button for that.

## Steps

1. Read the requirements this campaign covers, then each cited `walkthrough.md` end to end. Drop false starts the narrator corrects ("no, wait"), the recorder's own popup
   page and `about:blank`. The `START` line is the page the recording began on.
2. Find the steps: each is something the visitor must do, usually a narration sentence plus the actions that follow.
   Keep the person's order.
3. When a moment is unclear, look: open the screenshot for that time,
   and read it.
4. Pick the campaign type. The build docs' types are `announcement`, `reactive`, `checklist`, `bulletin` and
   `hotspots`; a step-by-step task list is a `checklist` with one flow per row. Mark the choice heard if the person
   named it, otherwise guessed.
5. For each step, answer the five questions above. Look at what else the visitor can press on that page (Cancel,
   Save, a link away). Look at what the app shows for a refused action.
6. Write `worknet-campaigns/campaigns/<name>/design.md`, in the shape below, and add the campaign's name to the
   `Campaigns` line of each requirement it covers.
7. Check the design before you hand it on:
   - Every selector that is in neither the walkthrough nor `app-map.md` is `—`, not `none` and not blank. Every
     element `app-map.md` has a selector for carries that selector, not `—`.
   - Every "Check when" event is marked `available` with a build-docs page and section, or `proposed` with what
     the docs lack. Every button on a guide's card is one the build docs list.
   - Every heard or seen mark matches the quote, document section or walkthrough line that it cites. If the cited
     input does not say it, the mark is guessed. If the input says only part of it, mark the added part guessed.
     For example, "show the missing field" is heard, and "name the field in the card" is guessed.
   - Go through every **guessed** mark and sort it: card wording (the user sees it in step 8), app behavior (it
     goes under "For the builder"), or a business decision. Every business decision is an open question, a line under
     "Assumed", or cites the user's answer and is no longer guessed. A business decision that is still guessed and
     in neither list is wrong.
   - Every line that points at an open question ("see open question 1") points at one that is listed. When a
     question is answered, update every line that cites it.
   - With more than one flow, every result in "The journey" is used by a later flow or is the goal, and every
     fixed card is true for every visitor who can reach it.
   - While an open question can change what gets built, the Status line says draft.
8. Show the user the summary, the card texts as drafts they can change, the guide standards as what every guide
   does (not a choice), what you assumed, and the open questions, asked as `start` describes ("How to talk to the
   user"). Ask for one approval, and say that it starts the build in their Worknet account, on a test widget, with
   nothing live. Do not ask again about a choice they already made (for example draft texts they chose to use).
   Put their answers into the design (now **heard**) before handing it on. An answer that changes a requirement goes into `requirements.md` too. Once no open
   question can change what gets built and the user has seen what you assumed, continue with `build-campaign`. Do not build anything in this skill.

## design.md

```markdown
# <Campaign name> — campaign design

Requirements: <R1, R3>. Inputs: <I3 recording `<zip name>` (<length>), I2 doc>. <date>.

Status: draft. <N> open questions can change what gets built. (Write "ready for the builder" only when none can.)

Path: <quick | full>, from `requirements.md`.

## The app

- Start page: <the walkthrough's START URL, or the page on the target site where the campaign starts>. Other pages: <URLs, in order>.
- Before the first step: <login, test account, data that must exist> (mark).

## Elements

| Element | Selector | Page | Mark | Notes |
|---|---|---|---|---|
| Name field | `#name` | /signup | seen 00:11 | |
| Save button | `#save` | /signup | seen 00:40 | |
| Saved message | `#saved` | /signup | seen, app-map | Not in the recording; checked on the live page |
| Cancel button | — | /signup | seen 00:38 | On screen, never clicked; builder finds it on the live page |

## The requirement

<Two or three sentences in the person's words: who it is for and what they should achieve.> (mark)

- Type: <checklist | announcement | ...> (mark, why)
- Audience: <who sees it; anonymous or signed-in visitors, a segment> (mark)

## The journey

<Only with more than one flow.>

| Flow | Creates | Needs | Used later by |
|---|---|---|---|
| <flow> | <what it saves> | <an earlier flow's result, or —> | <the flow and field, or "the goal"> |

## Steps

1. **<Step title>**
   - Visitor does: <action> on <element> (`selector`)
   - Card text: "<draft, short, in the product's voice>"
   - Check when: <events that wake the guide, each proposed or available> (mark)
   - Done when: <what the app shows once the task is really done> (mark)
   - If that does not happen: <each relevant path and what the guide does> (mark)
   - The visitor learns the result from: <text the visitor sees for done and for each path> (mark)
   - Source: heard "<quote>" 00:07; seen `CLICK #name` 00:11

## Across all steps

<Rules the campaign agent follows on every step: unreadable values, an idle visitor, where messages show.> (mark)

## Guide standards

<Each standard: applied, or its named exception with the page and why.>

## Finish

- The finish card: "<draft text: what the visitor now has, about the whole guide and not the last flow>" (mark)

## Facts the campaign agent should know

<Prices, rules, definitions the narrator or docs gave, for answering visitor questions.> (heard, with quote or doc)

## For the builder

- Selectors are as recorded or as in `app-map.md`. A `—` selector is for you to find on the live page.
- Find on the live app: <each app behavior the design needs that no input shows, for example what Cancel does or
  what a refused save shows>

## Assumed

- <Each business decision you took a default for: the default, its source, and where it shows in the guide.>

## Open questions

1. <Each guess that changes what gets built and has no default, as a question the user can answer in one line.>

## Later, for the full guide

<Quick path only: each part left out of the quick version, with what the customer already decided about it.>
```

Keep card text short and concrete; it is a draft the user approves. Write no web address in card text: it shows as
a link. Keep selectors exactly as recorded or mapped, even when
they look fragile — the builder decides whether to replace them after looking at the live page, and notes like
"text-based, may change" help it.
