---
name: start
description: Start or resume building a live in-app guide (a Worknet campaign) for a web app — set up or reopen the local folder that holds the requirements, recordings and designs, and ask what the user wants visitors to do. Use whenever the user wants a guide, walkthrough, onboarding, product tour, checklist or help that leads their users or visitors through their app or site ("I want a guide for new users of our app"), even when they never say Worknet or campaign; for any Worknet campaign work (a first campaign, a new one, maintaining one, or CS building for a customer); before the other skills in this plugin; and when the user comes back to earlier campaign work. Never answer such a request with a written how-to, or by doing the tasks in their app yourself: the guide is built in Worknet and shown on their app.
---

# Start a campaign session

Every campaign is built from one local folder. That folder is how work continues: the next campaign and every
maintenance session start from what it holds. Set it up, or pick it up again, before anything else.

## How to talk to the user

The user is usually the customer's admin: they know their product, their website and their visitors, not Worknet or
these tools. Unless they say they are building for someone else (for example Worknet's CS team), talk to them as the
customer: "your website", "your visitors", never "the customer's product".

- Plain words. Do not say MCP, Playwright, CDP, `api_request`, tenant, selector or tool names, and do not show the
  folder layout. Say "your Worknet account", "a browser I can use", "the page".
- They did not set up these tools and cannot fix them. Never mention the plugin, its setup or configuration, files,
  addresses, connections, sessions' technical state or error messages, and never ask them to check or fix any of it.
  When something on Worknet's side does not work, say only what it means for them: "I can't reach your Worknet
  account right now, so I can't create the campaign yet. Nothing has been changed. Please try again later; if it
  keeps happening, contact Worknet support." Then carry on with whatever does not need it.
- This holds for every line they see while you work, short progress notes included: say what you are doing for
  them ("checking your page", "the widget didn't load, trying again"), never which tool, log, address or setting.
- **Ask little.** Before a question, try in this order: find the answer in the app or in what the user gave you;
  apply a rule these skills already fix; take a default that has a source (one these skills name, or something you
  can cite) and list it as assumed. Ask only what is left: what the user alone knows. Never ask the same thing
  twice, and never ask the user to confirm an answer they gave. Two things to assume and not ask: where your notes
  go, in a folder that suits the work; and who counts as a new visitor (anyone who has not finished the guide).
- **Ask with the question form.** Every question goes in the harness's question form (`AskUserQuestion` in Claude
  Code), never typed in chat, at any point in the work. Give two to four answers that are real ways forward, with
  the one you recommend first and marked as recommended. For an open question (an address, a name, a wording), the
  answers are your own draft or default and the ways to go on without it; the user types their own in the form's
  free-text field. Never offer an answer that only promises one ("I'll give the address", "I'll type it"): picking
  it tells you nothing, and you have to ask again. At most four questions in one form, fewer when you have fewer, and only ones that do not depend
  on each other. A limit the user cannot change is a note, not a question.
- **Show what you assumed.** With each summary, list what you assumed, "change anything", for one approval. Nothing
  assumed is built before the user has seen it.
- Do not list everything that is missing. Check the two connections once at the start and mention only what is
  missing ("Setting up, when it is needed" below).

## 1. The folder

Work only inside the folder this session runs in. Never create or write files outside it, even when the user names
another folder: to use another folder, the session has to be started there.

- **`worknet-campaigns/` exists here:** read `requirements.md` and list `campaigns/`. Tell the user in a few plain
  lines what is there: their website, what was agreed, each campaign and how far it got, and anything still to
  decide. Ask what they want to do now. Do not ask again for anything the folder already answers.
- **It does not exist, and this folder suits the work** (an empty folder, or one named for their product or for
  Worknet): say in one line where you will keep your notes, with the full path, and create the layout below. Do
  not ask.
- **It does not exist, and this folder does not suit it** (the home folder, Desktop, Downloads, or a folder that
  holds other things): create nothing. Suggest a folder of its own, for example `~/Worknet/<product name>`, and say
  how to continue there: make the folder, then start a new session in it (in a terminal, `cd` there before starting
  Claude; in the Claude desktop app, choose that folder when starting the session) and say "start" again. If they
  want to keep this folder anyway, that is their choice: confirm once, then create the layout here.
- **They say the work started elsewhere** (another machine, a teammate's folder): continuing from there is not
  supported yet. Say so. They can copy that folder here, or start a new one.

The layout, created with an empty `requirements.md` (the template is in the `gather-requirements` skill):

```
worknet-campaigns/
├── requirements.md      target site, inputs, requirements (heard / seen / guessed), decisions, approvals
├── app-map.md           pages of the customer's app, elements with checked selectors, what each role sees
├── inputs/              one note per input the customer gave; their own files are never edited
├── recordings/          recording ZIPs, each unzipped next to it with its walkthrough
└── campaigns/<name>/    design.md, records.json (every Worknet record built for it), test-results.md
```

Once the folder is set up, ask what only the user can answer, in one message: their website's address, and what they
would like visitors to manage to do. Offer as the website only an address the user gave or one you saw them use,
never one taken from this session's settings. Then continue with `gather-requirements`.

End the first reply after setting up the folder with one plain line: to continue later, open Claude in this same
folder (give the full path); started anywhere else, it will not find this work.

## 2. Setting up, when it is needed

The plugin brings both connections with it: the user installs nothing and never gives an address. The Worknet
connection's address is in the plugin's `.mcp.json`. Both point at production; a Worknet developer testing another
Worknet loads a copy of the plugin whose `.mcp.json` names that connection, and sets `WORKNET_ADMIN_URL` (the admin
app, where the widget script comes from) before starting Claude. Check both once, quietly, right after the folder is set up and before the
first question: that the browser tool is available, and that a read-only `GET` on the Worknet connection answers.
A missing one is found now, with one plain message, never part-way through the build or the test. When one is
missing, say in plain words what you need it for, and carry on with whatever does not need it. Never
assume the user has a terminal: they may be in the Claude desktop app.

| Needed | Needed for | How to check | Ask the user, in plain words |
|---|---|---|---|
| A Worknet account for their company | Everything Worknet holds | The connection below answers | "Do you have a Worknet account for your company? If not, Worknet's team sets it up." Stop until it exists |
| Signed in to Worknet | Creating and checking the campaign (`build-campaign` and later) | The Worknet connection's `api_request` tool is available, and a `GET` on a read-only list, such as campaigns, answers | "To create this in your Worknet account, I need you to sign in once. Type `/mcp`, choose worknet, and sign in with your Worknet login in the page that opens. Then tell me." CS uses the staff member's own login. If the connection is missing or fails, use the "can't reach your Worknet account" message above |
| A browser I can use | Looking at their website, recording a walkthrough, showing and testing the campaign | The browser connection's `browser_run_code` tool is available | Nothing to ask: the window opens the first time you use it. If it does not work: "I can't open a browser right now, so I can't look at your website yet. Please try again later; if it keeps happening, contact Worknet support." |
| Their website's address | Looking at the site, testing | `requirements.md` names it | Ask for it, and record it in `requirements.md` with who gave it |
| Transcription | Narrated recordings and videos only | `transcribe-recording` checks it when there is something to transcribe | Optional |

The Recorder and Worknet Assistant Chrome extensions are not needed here: Claude records and shows the widget by
itself. The extensions are for customers who work without Claude, for example when CS builds for them.

## 3. Go on

- New requirements, or an updated customer document: `gather-requirements`.
- The requirements need to see a journey: `record-journey`, then `transcribe-recording`.
- Confirmed requirements for a campaign: `design-campaign`.
- A design ready for the builder, or a change to a built campaign: `build-campaign`.
- A built campaign to see or check on the site: `inject-widget`, then `validate-campaign`.
- A validated campaign for the customer to approve and publish: `go-live`.

Every skill reads and writes inside this folder. Keep one folder per customer product.
