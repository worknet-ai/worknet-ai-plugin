---
name: gather-requirements
description: Turn any mix of inputs — an interview with the user, the customer's docs, SOPs, requirement text, journey videos, recordings, and a look at the live app — into the requirements file of a Worknet campaign session, each requirement marked heard, seen or guessed and confirmed with the user. Use when the user describes what a campaign should do, hands over documents or videos, after a recording is transcribed, or brings an updated version of a document that requirements came from.
---

# Gather requirements

Every input ends up in one file: `worknet-campaigns/requirements.md`. Designs, builds and later maintenance all read
it. If the session folder does not exist yet, run the `start` skill first.

This skill decides what the customer needs, not what to build. Campaign types, cards and selectors belong to
`design-campaign`.

Talk to the user in plain words, as `start` describes ("How to talk to the user"): no tool names, field names or selectors unless they ask.

## Inputs

Use whatever the user has. None is required, but there must be enough to know each requirement's audience, trigger
and success.

| Input | How to use it | Mark |
|---|---|---|
| The interview | Ask the user (see below). Always used: it fills what the other inputs leave out | heard |
| Docs, SOPs, requirement text | Read them. Write a short note per document in `inputs/`: what it is, where the original is, which requirements came from it. Never edit the customer's files | heard, citing the section |
| A recording | Run `transcribe-recording` first, then read `walkthrough.md`. The narration is heard; what the person did is seen | heard with the time, or seen with the line |
| A journey video | Take frames with `ffmpeg` to see what happens (seen). Transcribing a video that is not a recording ZIP is not supported yet: ask the user what was said, or for a written version (heard) | seen with the time |
| A look at the live app | Open the target site in the harness browser: page titles, navigation, the main actions. What is on screen is seen. What the customer wants from it is not. Look only in the browser, never at the page's code. If the browser does not work, say so in plain words and follow `start` ("Setting up, when it is needed") | seen with the URL |

If transcription is not available for a narrated recording, say so, then use what is seen and ask in the interview
what was said. Do not guess the narration.

When a recording has no speech, do not ask the user for each text it would have given. Draft what the cards should
say from what is seen, mark the drafts guessed, and ask once: use the drafts (your first option), or record again
with narration.

A recording shows steps. Its narration, a document or an earlier answer can also state the audience, trigger or
success. If no input states one of them, ask for it. If two inputs disagree on it, quote both with their sources and
ask which one holds.

## The interview

Look at the app first, then ask as `start` describes ("How to talk to the user"): only what the user alone knows,
in the question form. Never ask what an input or the user already answered, including what they told `start` (the
website and the goal). Look for a feature the user names in the app's menus before you take something similar for
it; when you cannot find it, ask where it is.

| Ask | Gives the requirement its |
|---|---|
| Who is this for? (new sign-ups, users of a new feature, a role) | Audience |
| What should they achieve, and what does the app show once they have? | Success, one requirement per outcome |
| Where in the product, and when, should it start? | Trigger |
| Anything to avoid: pages, users, moments? | Notes on each requirement |
| Do you want a quick first version to try soon, then the rest? Or the full guide, tested in full before you see it, which takes longer? | Path, under Decisions: quick (your first option) or full |
| Is there a help site or documentation the guide should answer visitors' questions from? | Knowledge, under Decisions: the address, or none |
| The guide keeps a short profile of each visitor. Should it also remember what they have done so far? | Memory, under Decisions: the profile and a visitor journey (your first option), or the profile only |
| While I build and test it, may I save real test items in your app (named so you can spot them, and removed at the end)? | Test data, under Decisions: yes (your first option) or no |

Ask the path for every guide, once, and never assume it: what each path gives is in `design-campaign` ("The two
paths"). Ask the test data in the same form: `build-campaign` and `validate-campaign` use that answer and never ask
again. Ask the knowledge and memory questions for every guide too. Both add something to the customer's Worknet
account (a documentation crawl, a record of what each visitor did), so they are the customer's choice and never a
default. The visitor profile is not a question: every guide has one (`design-campaign`, "Guide standards"). Each is
closed only by the user's answer to that question: a word about how to work ("no docs", meaning no documents to read) is not a decision
about the guide. For the help site, look before you ask: when the Worknet connection is available, a knowledge
source the account already has for this site is your first option; otherwise an address you saw on their site.

Do not ask about colours, card wording or layout here. Do not ask about Worknet widgets, keys or accounts either:
`build-campaign` creates its own test widget, and a Worknet notice or widget already on the page is not the customer's question.

## Marks

| Mark | Means |
|---|---|
| **heard** | Someone said or wrote it: the user in the interview, a document, the narration. Quote it and cite where |
| **seen** | It happens in a recording or video, or it is on the live app. Cite the line, the time or the URL |
| **guessed** | Your inference. Say why. Every guess the user has not confirmed stays proposed |

Do not upgrade a mark. A guess becomes heard only when the user confirms it in their own words; cite the interview.

## Confirm with the user

When the inputs are read, show the requirements as a short list: title, audience, trigger, success, mark. Ask the
user, in the question form, to confirm them all (your first option) or to change or drop one. Name every guess in
the question itself ("I assumed it starts on the Apps page, and that the list shows the new record after Save"),
so the user confirms the guesses knowingly and not only the title. Write their answers into the file:

- confirmed → status `confirmed`, with who confirmed it and the date;
- changed → the new wording, marked heard, then `confirmed`;
- dropped → status `dropped`, kept in the file with the reason.

A requirement that is still `proposed` must not reach a build.

## An updated input

When the customer gives a new version of a document or video:

1. Compare it with the requirements that cite the old version.
2. List the requirements it changes, adds or contradicts, and the campaigns under `campaigns/` that use them.
3. Propose the updates and confirm them with the user, as above. Update the note in `inputs/`.

Never rewrite a confirmed requirement without the user's confirmation.

## requirements.md

Keep requirement ids stable: a new requirement gets the next number, and a dropped id is never reused. Designs and
campaigns cite these ids.

```markdown
# Requirements: <customer product>

- Target site: <URL the campaign is checked on> (given by <name>, <date>)
- Worked by: <customer admin | CS for the customer>, <name>

## Inputs

| Id | Input | Kind | Note | Read on |
|---|---|---|---|---|
| I1 | Interview with <name> | interview | — | <date> |
| I2 | <Onboarding SOP v3> | doc | inputs/<onboarding-sop>.md | <date> |
| I3 | <recording name> | recording | recordings/<name>-<id>/walkthrough.md | <date> |

## Requirements

### R1 <short title>

- Status: proposed | confirmed (<name>, <date>) | dropped (<reason>)
- Audience: <who> (mark, source)
- Trigger: <when and where it starts> (mark, source)
- Success: <what the app shows when it is done> (mark, source)
- Source: heard "<quote>" (I1); seen `CLICK #save` (I3 00:40); guessed: <why>
- Notes: <things to avoid, limits>
- Campaigns: <names under campaigns/, once designed>

## Decisions

- <date>: <what was decided, by whom, which requirements it affects>

## Open questions

1. <Each guess the user has not confirmed, as a question they can answer in one line>

## Approvals

| Campaign | Approved by | Date | How it went live |
|---|---|---|---|
```
