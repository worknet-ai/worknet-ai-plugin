# Build procedures

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

Each procedure lists its goal, prerequisites, the calls in order, and how IDs from one response feed the next call. It also covers how to check the result and how to recover when only part of the work landed. Paths are relative to `{API_BASE}/v2/admin`. Every call goes through the Worknet connection (see [API conventions](api-conventions.md#base-path-auth-and-tenant)).

The request bodies are the schema-validated examples on the entity pages; this page links to them rather than repeating them. **None of these procedures has been run end to end against a live deployment.** Each step is grounded in the code. Where the code leaves an outcome open, the step says what to observe.

Rules that hold for every procedure:

- **Record every `_id` you create**, in creation order. The server mints most ids from the name plus a random part, so you cannot choose or predict them. Two exceptions: a secret's `_id` is the key you choose, and a data bag accepts your own `_id` (without one it is derived from the name). No record carries an owner, so your list of ids is how you know what you created.
- **There are no transactions and no idempotency keys.** A failed step leaves the earlier steps in place. After an uncertain outcome, read the current state and reconcile before you send anything again. A replayed PUT can overwrite someone else's intervening edit, and a `409` name conflict proves only that the name is taken. See [No transactions, no idempotency](api-conventions.md#no-transactions-no-idempotency).
- **Update with each route's own method.** Snapshot PUT routes replace the whole record, so on those, GET, edit and PUT back the complete record. PATCH routes merge, but some reset fields you leave out (prompts' `usages`, data bags' `usageVariants`, workflows' defaulted fields). See [Update method per entity](api-conventions.md#update-method-per-entity).
- **Change only records you created**, or records the user names explicitly. Nothing in the API stops you editing anything else in the tenant, including widgets embedded on live sites. See [Rules and pitfalls](rules-and-pitfalls.md#safety-boundaries).

## Inspect what already exists

**Goal:** learn what the tenant already has, so you can reuse it or avoid name clashes.

| Call | What you learn |
|---|---|
| `GET /me` | Your `userId`, used to filter the audit log for your own writes |
| `GET /chat-apps` | Existing widgets. `production: true`, or any key alias pointing at the app, means it may be live on a customer site. **Do not modify it.** |
| `GET /campaigns`, `/campaign-flows`, `/campaign-layouts`, `/campaign-segments` | Existing campaign records. Names are unique per type for these, so a create with a taken name answers 409 |
| `GET /themes` | Presentation themes that layouts, campaigns and chat apps can reference. To create one, see [theme records](agents-and-widgets.md#theme-records-themes-schema-validated) |
| `GET /agents`, `/tools`, `/mcp-servers`, `/knowledge-sources`, `/data-bags`, `/skills`, `/prompts` | Agents and the capabilities they can reuse |
| `GET /llm-models/resolved` | Models you can put in `modelId` |
| `GET /production-usage` | Everything reachable from production-marked chat apps, playbooks and workflows. Treat all of it as read-only |
| `GET /search?q=<text>` | Find records by name across types (minimum 2 characters) |

Lists return at most 200 items per page (`?page=&limit=`). Read `pagination.totalPages` and page through until you have them all.

**Reuse or create.** You can reference a shared layout, theme, segment, model, tool, MCP server or knowledge source without changing it. When you need a different version, create your own copy rather than editing the shared one. A layout change, for example, can strip content from every campaign that uses that layout.

## Choose the campaign type

| The requirement says | Type | Needs flows? | Needs the agent? |
|---|---|---|---|
| "Show a message when they arrive" | `announcement` | No | Only if a card action starts a flow or opens chat |
| "Show a tip when they hover, click or hesitate on X" | `reactive` | No | Same as announcement |
| "Guide them through setting up A, B and C" | `checklist` | Yes, one flow per row | **Yes.** The agent runs every flow |
| "Show our latest updates or release notes" | `bulletin` | No | Only for "ask AI" |
| "Mark these buttons with a beacon or badge" | `hotspots` | No (an action may start a flow) | Only if an action starts a flow |

Every type is delivered by a `widget` chat app. A flow is **guidance for the agent**, not a script the server runs. The agent picks the step, decides when a step is done and decides when the flow ends. Of a flow's content, only a card's `finishOn` conditions are evaluated in the browser, and their outcome goes back to the agent. Delivery gates such as page globs, triggers and the throttle are also evaluated in the browser, but they decide whether a campaign shows, not how a flow proceeds. Details: [Campaigns](campaigns.md#campaign-types).

## Build a checklist campaign with a flow, an agent and a widget

**Goal:** a checklist campaign that an anonymous visitor sees on a test page and works through with the agent.

**Prerequisites:** the Worknet connection, signed in. A test page you control whose host you can put in `allowedSiteGlobs`, or `localhost`. A browser, either your own automation or a person, to load that page.

| # | Call | Body | Keep from the response |
|---|---|---|---|
| 1 | `GET /llm-models/resolved` (optional) | — | a model `_id`, only if you don't want the tenant default |
| 2 | `POST /agents` | [minimal agent](agents-and-widgets.md#agent-create-minimal-for-a-campaign-test-widget-schema-validated). Write the instructions using [the instructions section](#write-the-campaign-agent-s-instructions) | `AGENT_ID = data._id` |
| 3 | `POST /campaign-segments` (optional, for targeting) | `{ "name": "…" }` | `SEGMENT_ID` |
| 4 | `POST /campaign-flows` | [flow example](campaigns.md#minimal-end-to-end-example-checklist-campaign-flow) | `FLOW_ID = data._id` |
| 5 | `POST /campaigns` | [checklist example](campaigns.md#minimal-end-to-end-example-checklist-campaign-flow) with `opening.checklistCard.rows[0].flowId = FLOW_ID` | `CAMPAIGN_ID` |
| 6 | `POST /chat-apps` | [test widget](agents-and-widgets.md#chat-app-create-campaign-test-widget-schema-validated) with `authVariants[0].agentId = AGENT_ID`, `campaigns.campaignIds = [CAMPAIGN_ID]`, `campaigns.anonymousVisitors.supported = true`. For testing, also set `campaigns.delivery.minGapBetweenFocusMs = 0` | `CHAT_APP_ID`, `WIDGET_KEY = data.key` |
| 7 | — | Embed `WIDGET_KEY` on the test page ([embed contract](agents-and-widgets.md#loading-a-widget-on-a-test-page)) | — |

Why this order: the flow must exist before the campaign that names it, and the campaign create checks that it does. The agent must exist before the chat app that names it, and the chat app create checks that too. The chat app create does **not** check `campaignIds`. You can therefore create the chat app first and add the campaign later, but adding it later means a full-record PUT of the chat app.

**Expected results.** Each POST answers 201 with `{ data }`. The campaign response includes `usedByChatAppsCount: 0`. A later `GET /campaigns/{CAMPAIGN_ID}` shows `usedByChatAppsCount: 1`.

**Failure modes:**

| Response | Meaning | Fix |
|---|---|---|
| 400 with no `code`, message `body/<path> …` | Schema rejection | Fix the field the message names. Unknown keys are silently dropped, so check spelling |
| 400 `CampaignEmptyContainerError` | You sent `[]` or `{}` for an optional container (page globs, `limits`) | Omit the key instead |
| 400 `CampaignOpeningContentUndrawableError`, `CampaignOpeningLayoutKindError`, `CampaignOpeningTargetRequiredError` | The content does not fit the layout. For example, the default callout layout takes no title and needs a `target` | Pick another layout or change the content ([layout fit](campaigns.md#layout-fit-checks-create-and-update)) |
| 400 `UnknownCampaignFlowsError`, `UnknownCampaignSegmentsError`, `UnknownThemesError`, `UnknownCampaignLayoutsError`; 404 `AgentNotFoundError` (chat app); 400 `AgentRefNotFoundError` (agent) | A referenced id doesn't exist | Create the dependency first and check the id you recorded |
| 409 `…NameExistsError` | A record with that name exists. It may not be yours, and it may not match what you sent | Find it (`GET /search?q=`) and read it. Use it only if its id is in your list of created records **and** its content is what you intended. Otherwise pick another name |

**Recovery after a partial build.** Check each recorded id with `GET /<type>/{id}`. Continue from the first step that has no record. For a step whose outcome was uncertain and that has no recorded id, search for it and compare the whole record before you create it again. Do not re-POST a step whose record exists.

## Write the campaign agent's instructions

When a widget turn has a campaign in scope, the platform adds its own campaign instructions, the campaign and visitor-progress context, and the campaign tools to the chat app's agent ([what the agent receives](agents-and-widgets.md#what-a-campaign-agent-receives-at-runtime)). Write instructions that add only what the platform cannot know:

- Who the assistant is, the product, the audience and the tone.
- Domain facts and answers to likely questions. Prefer a knowledge source for anything long.
- What to do outside the campaign: a hand-off, or what to say when a question is out of scope.

Put the plan in the campaign, not in the agent:

- **Flow `llmDescription`:** when to start the flow and what it achieves. The agent picks a flow by matching this text to what the visitor wants.
- **Step `llmDescription`** (maximum 2000 characters): what the visitor must do, what "done" looks like, and what to do if the target is missing. Use the step's `page.url` field for the page, not prose.
- **Step `card` and `finishOn`:** the exact card and the browser condition that completes it.

Do not tell the agent to click, type or submit on the page. Its page tools are limited to pointing, highlighting, banners, spotlight, scrolling, hover, wait, confetti, screenshots and navigating to a step's `page.url`. Do not restate selector rules, progress recording or card-drawing rules either: the platform's own instructions govern those, and a conflicting rule only confuses the model.

## Test with an eligible visitor

An API call alone cannot make a campaign appear. Delivery happens when the widget loads in a browser on a page that embeds it. The API lets you prepare the visitor and read the results.

1. **Make the visitor eligible.** The chat app lists the campaign and supports the visitor kind (`anonymousVisitors.supported: true` for a plain browser). The campaign is `enabled`, inside its `startAt`/`endAt` window, and the visitor is in one of its `segmentIds`, if there are any. The page path matches `includePagesGlobs`, and the type-specific condition holds ([eligibility](campaigns.md#eligibility-at-runtime)).
2. **Optional, to target a segment before the first visit:** pick a UUID as the device id. `POST /campaign-visitors` with `{ "type": "anonymous", "deviceId": "<uuid>" }`, then add the segment ([visitors](campaigns.md#visitors-and-progress)). In the test browser, set the UUID as the `__worknet_cid` cookie (host-only, `Path=/`) on the test page's host before the widget script runs; setting the same value in the page origin's localStorage under `__worknet_cid` as well is harmless. The widget reads the cookie first and localStorage second: either one alone selects the planted visitor, and the widget copies it into the other store. If the two disagree, the cookie wins and the other id is left in place, never reconciled. Cookies ignore the port, so a `localhost` cookie also reaches every other `localhost` page in that browser; localStorage is per origin. Exercised end to end once on a local test stage: a planted visitor in a segment saw that segment's campaign; a device with no visitor record got a new anonymous visitor with no segments.
3. **Load the page** in a fresh browser profile. The widget gets its campaign set and their openings once, when it loads on the page. In-page navigation only re-checks that set locally. So a page that is already open does not pick up a newly attached campaign or a changed opening: reload it. The agent's view is different. It re-reads the delivered campaigns' content, flows and steps on every chat turn, so a flow or step edit reaches the agent's next turn even on an open page. In one local-stage observation, an already-open page did not pick up other chat-app settings either, such as the window or the auth variants. Reload after any chat-app change.
4. **Observe** through the API:

| What | Call |
|---|---|
| The visitor record | `GET /campaign-visitors?search=<deviceId or user id>` |
| Shows, dismisses and completion per campaign | `GET /campaign-visitors/{visitorId}/progress` (campaign rows only; **Gap:** flow progress has no read route) |
| What the agent said and which tools it called | `GET /analytics/chat-apps/conversations?preset=today` → find the row with your `deviceId`, then `GET /analytics/chat-apps/conversations/{chatId}/messages` |
| Your own configuration writes | `GET /audit-log?userId=<me.userId>` (no before/after values; kept for 30 days) |

**Gap:** no admin route exposes campaign delivery events, server logs or the reason a campaign was not delivered. Note the `x-request-id` of a failing admin call so Worknet staff can find it.

## Diagnose a campaign that does not appear or misbehaves

Work through this in order and stop at the first item that fails:

1. **No visitor row** after the page load. The chat app does not support that visitor kind, the widget did not load (the page origin is not in `allowedSiteGlobs`, the key is wrong, or the script came from another deployment), or the device id was not UUID-shaped.
2. **The chat app does not list the campaign.** Check `GET /chat-apps/{id}` → `campaigns.campaignIds`. A chat app PUT that left out `campaigns` resets the list to empty.
3. **The campaign is not live for this visitor.** Look for `enabled: false`, a window that is closed (`endAt` as a date-only value ends at the end of that day in **UTC**), a visitor outside every listed segment, or a progress row with `state: "completed"`, which retires the campaign for that visitor.
4. **Type condition not met:** a reactive campaign with no trigger that fires on the page, a bulletin with no unseen published entry, hotspots with no rules, or a checklist with every row done.
5. **Throttled.** `limits.maxShows` is reached, the cooldown is running, or the chat app's `delivery` focus limits apply (by default, 10 minutes between focus shows). For repeat tests set `minGapBetweenFocusMs: 0` on the test chat app, or [reset the visitor](#reset-for-a-repeat-test). A dismissed campaign still waits its dismiss wait (10 minutes when Min gap is 0): to re-test after a dismiss, reset the visitor or set a short campaign cooldown.
6. **The wrong page.** Check `includePagesGlobs` / `excludePagesGlobs` against the path. For a flow step, check `page.url` and its `excludePagesGlobs`. The agent answers `wrongPage` when the visitor is elsewhere, and `stepSkipped` when the step skips on this page.
7. **It shows, but the agent behaves wrongly.** Read the transcript (see Test with an eligible visitor). Fix the wording in the flow and step `llmDescription`, the card, or `finishOn` before you change the agent's instructions.
8. **An old version still shows.** Reload the page. Admin writes clear the cache, which otherwise holds records for up to 600 s.
9. **A row does not tick after the visitor did the task.** With the default `rowDoneWhen: "flowCompleted"`, a row ticks only when its flow's progress is `completed`, which the agent records on a turn of its own; with `"flowStarted"`, it ticks once the flow has any progress record that is not `paused`. Doing the task on the page writes no progress by itself, so without the agent's next turn nothing changes. A full page load while the agent is answering can cut that turn short (observed: the transcript shows the turn `aborted` and the row stayed unticked). Prefer same-page actions for a step's `finishOn`, or let the visitor continue the chat on the new page; the next turn can then record the flow.

## Revise without losing configuration

First find the route's update method in [Update method per entity](api-conventions.md#update-method-per-entity). Then:

- **Snapshot PUT routes** (campaigns, flows, layouts, segments, visitors, bulletin entries, chat apps, agents, skills, tools, knowledge sources, MCP servers, themes, key aliases): `GET /<type>/{id}`, change the fields you need in `data`, then PUT the **whole** object back. Unknown keys such as `usedByChatAppsCount` are dropped, so you may leave them in. Do this soon after the GET: there is no version check, so an edit someone makes between your GET and your PUT is overwritten.
- **PATCH routes** (authenticators, secrets, prompts, data bags, LLM models, workflows): send only the keys you are changing, plus the fields these routes otherwise reset: `usages` on a prompt, `usageVariants` on a data bag, and `version`, `env`, `maxDuration` and `concurrency` on a workflow, all copied from a fresh GET.
- Then confirm with another GET.

Fields that a snapshot PUT resets or removes when you leave them out:

| Record | Leaving it out of the PUT body… |
|---|---|
| Campaign | resets `segmentIds` to `[]` (everyone) and `enabled` to `true`, and removes `limits`, page globs and dates |
| Chat app | resets `campaigns` (every campaign detached, visitors unsupported) and `allowedSiteGlobs` to `[]` (every origin allowed) |
| Agent | removes `abVariants` and resets `usages` and `version`. The server does not require them (see [known issues](rules-and-pitfalls.md#known-product-issues)) |
| Campaign segment | removes `name` |
| Campaign visitor | `segmentIds` must be the complete set you want; omitted `email` and `fullName` are removed |

Changing `type` on a campaign is refused (`CampaignTypeImmutableError`). A chat app PUT does not check `type`: a body of another type replaces the record as that type, so always send the stored `type`. To change type, create a new record and move the references over.

## Reset for a repeat test

There is no progress-reset endpoint. Choose one:

- `DELETE /campaign-visitors/{visitorId}`. This deletes the visitor and all of its campaign progress, flow progress and bulletin "seen" rows. The next page load with the same device id creates a fresh visitor, if that kind is supported. Segment memberships you added by hand are lost, so add them again.
- Use a new device id: a fresh browser profile, or clear the `__worknet_cid` cookie and localStorage. The old visitor row stays behind.

## Remove test configuration

Delete in reverse dependency order, using the ids you recorded:

1. `DELETE /key-aliases/{id}` for any aliases you created
2. `DELETE /chat-apps/{CHAT_APP_ID}`. This unregisters the widget key at once.
3. `DELETE /campaign-visitors/{id}` for test visitors (optional)
4. `DELETE /campaigns/{CAMPAIGN_ID}`. This also purges the campaign's show progress for every visitor and removes the campaign from bulletin entries.
5. `DELETE /campaign-segments/{id}`, `/campaign-flows/{id}`, `/campaign-layouts/{id}`, `/themes/{id}` (yours only)
6. `DELETE /agents/{AGENT_ID}`
7. Capabilities you created: skills, prompts, tools, MCP servers, knowledge sources, data bags, authenticators, secrets

A 409 `EntityInUseError` names the records that still reference the target in `dependents`. If a dependent is yours, delete it first. If it is not yours, stop: something else now uses your record, and the user must decide. The full blocker matrix is in [reference integrity and deletion order](api-conventions.md#reference-integrity-and-deletion-order).

Cleanup does not remove history. Deleting a chat app deletes its record, unregisters its key and clears its caches; it does not touch the conversations it served, so `GET /analytics/chat-apps/conversations` keeps listing them under the deleted chat app's id, and a later test sees them. Every admin write also leaves a tenant audit row, kept for 30 days. Tell those apart from your current test by chat app id and time.

## The other campaign types

All of these follow [the checklist build](#build-a-checklist-campaign-with-a-flow-an-agent-and-a-widget) without its flow step (row 4), unless an action starts a flow. Bodies: [Campaigns → other type examples](campaigns.md#other-type-examples-schema-validated).

| Type | Differences from the checklist procedure |
|---|---|
| `announcement` | `opening.content` plus the layout. Layout fit applies: a dialog or box takes a title and body. To make the X retire the card, set `behavior.xMeans: "complete"` |
| `reactive` | Same as announcement, plus non-empty `triggers`. Every PUT must carry `triggers`. The default layout is a callout, which needs a selector `target` and **no title** |
| `bulletin` | Create the campaign, then `POST /bulletin-entries` with `campaignIds: [CAMPAIGN_ID]` and publish dates. It shows only when the visitor has an unseen, published, unarchived entry. A bulletin entry PUT that leaves out `archivedAt` un-archives the entry |
| `hotspots` | `opening.rules[]` (at most 50), each with `style`, `target` and `action`. A `flow` action needs the flow to exist first |

## Attach capabilities to the campaign agent

When the requirement needs data, APIs or knowledge, build these **before** the agent, then reference them in `abVariants[]`. Order: secrets → authenticators → MCP servers and tools (call discovery for remote MCP servers) → knowledge sources (wait for the sync) → data bags → skills and prompts → agent. Shapes and waiting rules: [Agent capabilities](agent-capabilities.md#build-order-for-a-campaign-agent-s-capabilities). A secret's **value** is entered by a person. Refer to secrets by id, and do not write a secret value into any request, file or log of your own.
