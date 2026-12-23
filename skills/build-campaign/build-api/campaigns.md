# Campaigns, flows, layouts and segments

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

A **campaign** decides what a visitor is shown on a customer's site, who sees it, on which pages and when. A **chat app** delivers it: the chat app lists the campaign ids it runs, and the widget on the page draws them. The chat app's own **agent** runs the campaign's **flows**. A flow is a set of instructions handed to the agent, not a program the server executes. **Layouts** decide the shape of a card. **Segments** are named lists of visitors that a campaign can target. **Bulletin entries** are dated notices that a bulletin campaign pages through. **Visitor progress** records what each visitor has seen and done.

Every path on this page is relative to `{API_BASE}/v2/admin`. Auth, the error body, list and item envelopes, and PUT-as-snapshot semantics are covered in [API conventions](api-conventions.md). The full request and response schemas are in the OpenAPI document at `{API_BASE}/v2/admin/docs/openapi.json`. This page covers the fields you have to decide on, plus the rules the routes enforce beyond the schema.

"Schema-validated" on an example means it was parsed by the body schema the route uses. No example was executed against a live server. A schema-valid body can still be refused by the route's own checks, such as reference existence or layout fit. Those checks are listed for each entity.

## How the pieces connect

| From | Field | To | Delete of the target |
|---|---|---|---|
| chat app | `campaigns.campaignIds[]` (array order = priority) | campaign | **409** `EntityInUseError` while any chat app lists it |
| chat app | `campaigns.identifiedVisitors.autoAttachSegmentIds[]`, `campaigns.anonymousVisitors.autoAttachSegmentIds[]` | segment | **409** |
| campaign | `segmentIds[]` | segment | **409** |
| campaign | `opening.checklistCard.rows[].flowId`, any `flow` action's `flowId` (`opening.actions`, `opening.announcement.actions`, `opening.rules[].action`) | flow | **409** |
| campaign | `opening.layoutId`, `opening.announcement.layoutId`, `opening.checklistCard.layoutId`, `opening.done.layoutId` | layout | custom layout: **409**. A predetermined default: deletable (see [Layouts](#layouts)) |
| campaign | the matching `themeId` beside each layout id | theme | **409** |
| flow | `defaultLayoutId`, `steps[].card.layoutId` | layout | as above |
| flow | `defaultThemeId`, `steps[].card.themeId` | theme | **409** |
| flow | `flow` actions inside `steps[].card.actions` | another flow | **not blocked** (only campaigns are checked), see [Pitfalls](#pitfalls) |
| bulletin entry | `campaignIds[]` (bulletin campaigns only) | campaign | not blocking: the campaign delete **removes** the id from every entry |
| visitor | `segments[].segmentId` (server-managed) | segment | not blocking: the segment delete **removes** the membership from every visitor |

`409` responses carry `code: "EntityInUseError"` and name the dependents in the message and in `dependents`.

The chat app side (`campaigns` block: `campaignIds`, `identifiedVisitors.supported` / `autoAdd`, `anonymousVisitors.supported`, `delivery` throttle) is documented in [Agents and widgets](agents-and-widgets.md). A campaign reaches nobody until a chat app lists it and supports the visitor's kind: identified for a signed-in user, anonymous for a device.

## Campaign types

`type` is the discriminator. It is fixed at creation: a PUT with another `type` answers **400** `CampaignTypeImmutableError`.

| `type` | What it is | Opening (what the visitor sees first) | Delivered only when |
|---|---|---|---|
| `announcement` | One card: a dialog, banner or callout | `opening.{layoutId, themeId?, target?, content, actions, cues, finishOn}`. Default layout `campaign-layout-box-default` | always (subject to the gates below) |
| `reactive` | An announcement that opens on a visitor behaviour instead of on arrival | Same fields as announcement. Default layout `campaign-layout-callout-default` | `triggers` is non-empty **and** a trigger fires on the page |
| `checklist` | A list of rows, one flow per row, worked through with the agent | `opening.checklistCard` (required, `rows` min 1), optional `opening.announcement` welcome card, optional `opening.done` finish card | at least one row is not done |
| `bulletin` | A paged list of dated notices ([bulletin entries](#bulletin-entries)) | `opening.{layoutId, themeId?, content:{title?, askAiPlaceholder?, askAiButtonLabel?}, actions}`. Default `campaign-layout-box-default` | the visitor has at least one unseen, published, unarchived entry |
| `hotspots` | Markers pinned to page elements | `opening.rules[]` (max 50): `{style: beacon\|badge\|anchored, target, tooltip?, badgeText?, action}` | `rules` is non-empty |

### Type-specific `behavior` (all fields defaulted)

| Type | Field | Default | Meaning |
|---|---|---|---|
| announcement, reactive, checklist, bulletin | `xMeans` | `dismiss` | What the close X records. `dismiss` lets the campaign return under limits and throttle. `complete` retires it for this visitor |
| checklist | `firstShow` | `open` | `open` or `behindLauncher`. Read only when the layout has a launcher |
| checklist | `onReturn` | `asLeft` | `open`, `behindLauncher` or `asLeft` |
| checklist | `rowDoneWhen` | `flowCompleted` | `flowCompleted` or `flowStarted`: when a row ticks |
| checklist | `inOrder` | `false` | |
| checklist | `onStepDismiss` | absent (agent decides) | `nextStep`, `endFlow` or `pauseFlow`. A flow's or step's own value wins |
| checklist | `hideDone` | `false` | |
| checklist | `reopenOnProgress` | `true` | |
| bulletin | `backlog` | `{kind:"latest", count:5}` | `{kind:"all"}`, `{kind:"sinceFirstVisit"}` or `{kind:"latest", count:1..100}` |
| bulletin | `dismissMarksSeen` | absent | **Unverified**: the read side decides |
| hotspots | none | `{}` | |

### Reactive `triggers`

At most one entry per `signal`. Each signal carries its own defaults:

| `signal` | Parameters (default) |
|---|---|
| `exit_intent` | `minDwellMs` (5000, max 600000) |
| `rage_click` | `clicks` (3, 2..20), `radiusPx` (50, max 500), `windowMs` (3000, max 60000) |
| `form_abandonment` | `minDwellMs` (10000), `fields` (1, max 20) |
| `idle_field_timeout` | `idleMs` (15000) |
| `time_on_page` | `afterMs` (30000) |
| `scroll_depth` | `percent` (50, 1..100) |

A reactive campaign saved with `triggers: []` passes validation but is never delivered.

### Fields shared by every type

| Field | Type / default | Notes |
|---|---|---|
| `name` | string 1..200, **required** | Unique per tenant. A duplicate answers **409** `CampaignNameExistsError` |
| `description` | string ≤2000, optional | Admin-facing |
| `tags` | create only | Managed through `/entity-tags` after creation |
| `enabled` | boolean, default `true` | |
| `startAt` | ISO string or date, optional | Absent means no lower bound |
| `endAt` | ISO string or date, optional | Absent means the campaign runs until disabled. A date-only `yyyy-mm-dd` is stored as `T23:59:59.999Z` of that day **in UTC**, and the window is half-open `[startAt, endAt)`. A date-only `startAt` is UTC midnight. `null` is rejected (400). Omit the field to clear it |
| `segmentIds` | id[], default `[]`, no duplicates | `[]` (or omitted) means **every visitor the chat app delivers to**. Non-empty means the visitor must belong to **any one** of the segments |
| `includePagesGlobs` / `excludePagesGlobs` | rooted globs (`/…`), ≤100 × ≤500 chars, optional | Omitted means all pages. Exclude wins over include. Matched against the URL path with any trailing `/` removed, case-sensitively. `*` spans one path segment and `**` spans any depth. `/settings/**` matches `/settings` itself and everything below it. A URL with a hash is also matched as `path#hash`. Globs are re-checked on every in-page navigation, so single-page-app routes work. **Never send `[]`**: the route answers 400 `CampaignEmptyContainerError` |
| `limits` | `{maxShows?: 1..10000, cooldown?: {value: 1..10000, unit: minutes\|hours\|days}}` | Omitted means no limit. **Never send `{}`**: 400 `CampaignEmptyContainerError`. A day is a fixed 24 h |
| `completeWhen` | `anyFlow` \| `allFlows`, optional | Policy the agent reads. The server enforces nothing |
| `onAbandon` | `retry` \| `consume`, optional | Policy the agent reads. The server enforces nothing |
| `ignoreThrottle` | boolean, default `false` | Exempts the campaign from the chat app's focus throttle (`delivery.focusPerSession` / `focusPerDay` / `minGapBetweenFocusMs`) |

Status is never stored. The admin derives it in this order: `ended` once `now > endAt`; otherwise `paused` when `enabled: false`; otherwise `scheduled` before `startAt`; otherwise `active`.

### Card content and actions (announcement, reactive, checklist cards, bulletin)

`content`: `title` ≤120, `eyebrow` ≤40, `body` ≤20000 (default `""`), `hero` (`{source:"url", url:"https://…"}` https only, or a media-library asset), `askAiPlaceholder` ≤120, `askAiButtonLabel` ≤40. Omit any part you do not want. An empty string is not "unset" for the two Ask AI fields (min length 1).

`actions` (max 4), discriminated by `kind`:

| `kind` | Fields | Notes |
|---|---|---|
| `link` | `displayText`, `url` (absolute http(s) or a rooted `/path`, not `//`), `frame?`, `outcome?` (`dismiss`\|`complete`), `look?` | `frame` only with a rooted `url` |
| `close` | `displayText`, `outcome` (**required**), `look?` | |
| `quickAction` | the chat app quick-action shape, `look?` | Sends text to the agent |
| `flow` | `displayText`, `flowId`, `look?` | The flow must exist |
| `showList` | `displayText`, `look?` | Only on a checklist's `opening.announcement` |

Hotspot `action` takes `link`, `quickAction` or `flow` with no `look`.

`look` is `primary`, `secondary` or `tertiary`. Left unset, an action draws as primary, and a dismissing close or link draws as tertiary.

Element targets (`target`, cue targets, watches): `{by:"selector", selectors:[…1..10]}`, `{by:"describe", describe}` or `{by:"both", selectors, describe}`. The first selector that matches exactly one element wins. On a campaign **opening** (the opening target, hotspot rule targets, opening cues and watches), a `describe`-only target answers **400** `DescribeOnlyTargetError`, because nothing renders it locally. Flow steps may use `describe`: the agent resolves it.

`cues` (max 4, announcement/reactive openings and flow steps): `{effect: spotlight|highlight|point, target, events?:[{on, outcome?}]}`. `finishOn`: `{elements:[{target, events:[{on: click|change|input|submit|focus, outcome?}]}] (max 4), urls:[{on:"url", globs:[…1..4], outcome?}] (max 4)}`. On an **opening** and on a **flow step**, every watch must state `outcome` (schema error otherwise). Only a card the agent composes may leave it to the agent. A checklist's own cards take no cues or `finishOn`.

### Layout fit checks (create and update)

Every layout id in the opening is resolved: a tenant row, else a system default at a predetermined id.

| Check | Error (400) |
|---|---|
| Custom id does not exist | `UnknownCampaignLayoutsError` |
| Id resolves to nothing | `CampaignLayoutUnresolvableError` |
| Wrong kind for the role: announcement / checklist welcome → `banner`\|`box`\|`callout`; reactive → `box`\|`callout`; checklist card → `checklist`; done card → `box`; bulletin → `box` | `CampaignOpeningLayoutKindError` |
| Callout layout on an opening with no `target` | `CampaignOpeningTargetRequiredError` |
| Bulletin layout forbids the pager, or the layout requires a part the role cannot produce | `CampaignOpeningPagerRequiredError` |
| Content fills a part the layout forbids, or leaves a part it requires empty (`title`, `eyebrow`, `hero`, `actions`) | `CampaignOpeningContentUndrawableError` |

The default callout **forbids** `title`, `eyebrow` and `hero`. A reactive campaign on the default layout therefore takes `content.body` only, plus a selector `target`.

Other create/update checks, in route order: empty containers, window (`endAt` before `startAt` → 400 `CampaignWindowInvalidError`), segment ids exist (400 `UnknownCampaignSegmentsError`), type unchanged (PUT), flow ids exist (400 `UnknownCampaignFlowsError`), layouts as above, theme ids exist (400 `UnknownThemesError`), targets resolvable.

### Entity guidance: campaign

- **Purpose:** decide what is shown, to whom, where and when. A campaign holds no step logic: that lives in flows.
- **When needed:** any time the widget should draw something on its own initiative.
- **Reuse vs create:** one campaign per audience × surface. Reuse flows across campaigns rather than copying steps.
- **Relationships:** a chat app lists it. It points at segments, flows, layouts and themes. Bulletin entries point at it.
- **Defaults:** enabled, everyone, all pages, no limits, the type's default layout.
- **Runtime:** see [Eligibility at runtime](#eligibility-at-runtime).
- **Common mistakes:** sending `[]`/`{}` for globs or limits; a PUT that omits `opening`/`behavior` (rejected) or omits `segmentIds`/`enabled` (silently reset, see below); `title` on a default-callout reactive campaign; a callout with no `target`; expecting `completeWhen` to be enforced.

### Endpoints

| Method + path | Body | Success | Notes |
|---|---|---|---|
| `GET /campaigns?page&limit` | | `{data, pagination}` sorted by `updatedAt` desc | Each item adds `usedByChatAppsCount` and `usedByBulletinEntriesCount` (unarchived only) |
| `GET /campaigns/:id` | | `{data}` with the two counts | 404 unknown id |
| `POST /campaigns` | the type's arm, minus `_id`/timestamps | **201** `{data}` | Runs every check above. 409 on duplicate name |
| `PUT /campaigns/:id` | `campaignUpdateSchema` | 200 `{data}` | Snapshot replace, see below |
| `DELETE /campaigns/:id` | | `{success:true}` | 409 while a chat app lists it. Removes the id from bulletin entries, then deletes this campaign's show-progress rows (`kind:"campaign"`). Flow progress is kept |

**PUT semantics.** `name`, `type`, `opening` and `behavior` are required, and `reactive` also requires `triggers`. Everything else is optional and behaves like this when omitted:

| Omitted field | Result |
|---|---|
| `description`, `startAt`, `endAt`, `limits`, `includePagesGlobs`, `excludePagesGlobs`, `completeWhen`, `onAbandon` | **removed** |
| `enabled` | reset to `true` |
| `segmentIds` | reset to `[]` (everyone) |
| `ignoreThrottle` | reset to `false` |
| any defaulted key inside `opening`/`behavior` | reset to its default (the whole object is replaced) |
| `tags` | untouched (not accepted on PUT) |

Always GET, modify, and PUT the full record minus `_id`, `createdAt`, `updatedAt`, `tags`, `usedByChatAppsCount` and `usedByBulletinEntriesCount`.

## Flows

A flow is agent-facing configuration: a purpose (`llmDescription`) and an optional ordered list of steps. The agent decides when to start a flow, which step is current, when to switch flows and when to stop. The step count is not a script. A flow is a top-level record, so one flow can serve many campaigns. A flow is **not** a workflow: `/workflows` is a separate node-graph automation entity unrelated to campaigns.

A campaign reaches a flow through a checklist row or a `flow` action. The agent's flow roster also follows `flow` actions inside reached flows' step cards, transitively.

### Shape

| Field | Notes |
|---|---|
| `name` | 1..200, **required**, unique (409 `CampaignFlowNameExistsError`) |
| `llmDescription` | 1..2000, **required**. What the agent reads to choose and run the flow |
| `defaultLayoutId` | optional, `banner`\|`box`. Used for steps with no card and for every card of a step-less flow. Absent means the agent picks |
| `defaultThemeId` | optional. A step card uses its own `card.themeId`, else this, else the chat app's theme. Themes do not stack: the one chosen theme is used, and the chat app's own `themeConfig.cssVars` are laid over it (they win on any key both set). Observed once on a local test stage for a campaign opening: the card rendered the opening theme's `--wnt-brand` and the chat app's `--wnt-radius` over the theme's own, while the chat kept the chat app's theme |
| `onStepDismiss` | optional `nextStep`\|`endFlow`\|`pauseFlow`. Absent falls back to the checklist's value, else the agent decides |
| `steps[]` | max 50, default `[]`. With no steps, the agent runs the flow on `llmDescription` alone |

Step:

| Field | Notes |
|---|---|
| `stepId` | **required**, lowercase `[a-z0-9-]`, no leading or trailing dash, ≤100. You mint it. Keep it stable across edits and reorders: progress and the agent's draw-by-name call use it. Duplicates in one flow answer 400 (`Duplicate step id`) |
| `llmDescription` | optional prose instruction |
| `card` | optional `{layoutId, themeId?, target?, content?, actions[]}`. Pins a view. Step layouts may be `banner`, `box` or `callout`. A callout target may be left for the agent to find |
| `cues`, `finishOn` | as in [Card content](#card-content-and-actions-announcement-reactive-checklist-cards-bulletin). `outcome` required on every cue event and every `finishOn` watch |
| `page` | optional `{url, globs?}`. `url` is one same-origin path with no `*`, `?` or trailing `/`, written the way the browser shows it, and it must match its own `globs`. Absent means any page. The agent may `navigate` only to an authored `page.url` |
| `onStepDismiss` | optional, overrides the flow's value |

A step must carry `llmDescription` or `card` (schema error otherwise). A step whose card has a `body` and whose watches all have selectors can be drawn **by name**: the agent sends `{from:{by:"step", flowId, stepId}}`.

### Checks and endpoints

POST and PUT also check: layout kind and content fit (`CampaignFlowLayoutKindError`, `CampaignFlowPagerRequiredError`, `CampaignFlowContentUndrawableError`, `UnknownCampaignLayoutsError`), theme ids (`UnknownThemesError`), and on PUT, that no step action starts the flow itself (400 `CampaignFlowRunsItselfError`). A flow card only fails content fit for a part its layout **forbids**: missing required parts are left for the agent to fill.

| Method + path | Notes |
|---|---|
| `GET /campaign-flows`, `GET /campaign-flows/:id` | |
| `POST /campaign-flows` | 201 |
| `PUT /campaign-flows/:id` | `name`, `llmDescription`, `steps` required. Omitted `defaultLayoutId`, `defaultThemeId` or `onStepDismiss` is **removed** |
| `DELETE /campaign-flows/:id` | 409 while a campaign names it. Deletes all visitor progress for this flow |

### How the agent drives flows (runtime)

When a widget chat turn resolves a campaign scope (the chat app lists campaigns, the caller has a user id or device id, a visitor record exists, and at least one campaign is live for them), the platform folds a built-in campaign skill into the chat app's own agent. That skill adds its instructions and these tools:

| Tool | What it does |
|---|---|
| `campaign_show_card` | Draws one card and waits for the visitor's result. `from.by`: `layout` (a layout id), `flat` (an inline layout) or `step` (an authored step by `flowId` + `stepId`) |
| `campaign_flow_progress_write` | Records `stepsDone` / `status` (`started`, `paused`, `completed`, `abandoned`) for one listed flow |
| `campaign_client_update` | Sets a campaign's state to `in_progress` or `completed`. `completed` retires it for the visitor |
| `campaign_progress_read` | Re-reads stored progress after a write |
| `set_chat_visibility` | Opens or hides the chat window |
| DOM actions | `point`, `highlight`, `spotlight`, `banner`, `confetti`, `screenshot`, `scroll`, `hover`, `wait`, `navigate`, plus `snapshot` and `page_info`. No clicking or typing |

The one server-side write the agent does not make itself: when the agent draws an authored step **by name**, the server records `stepsDone` for the step before it. That write only moves forward, only applies to a `started` flow (or starts a new row as `started`), and never writes the last step. Every status change (`completed`, `paused`, `abandoned`, a resume) belongs to the agent.

**What `finishOn` does and does not do.** When a card's `finishOn` condition fires, the card closes with that outcome, and the outcome is returned to the agent as the card's result. It does not complete the flow by itself. A checklist row with `rowDoneWhen: "flowCompleted"` ticks only after the agent records the flow as `completed`. In a one-step flow, the server's forward write never fires, because it never writes the last step. Completion then rests entirely on the agent, so say in the flow's `llmDescription` that the flow is done when that step finishes. Write instructions (`llmDescription`, step prose) with these tools in mind. Agent configuration itself is covered in [Agent capabilities](agent-capabilities.md).

## Layouts

A layout is the reusable shape of a card: `kind` (`banner`, `box`, `callout` or `checklist`), `placement`, `size`, and per-part presence (`header`, `title`, `eyebrow`, `hero`, `pager`, `progress` and `actions`, each `forbidden`/`allowed`/`required`). It also sets `close` (`icon`/`button`), `askAi`, `backdrop`, `dismissOnEscapeAndBackdrop`, `animation` and `launcher`.

Four system defaults always exist, with no tenant row: `campaign-layout-banner-default`, `campaign-layout-box-default`, `campaign-layout-callout-default` and `campaign-layout-checklist-default`. Use these ids directly. Read the effective catalogue from `GET /campaign-layouts/resolved`, which returns every default merged with tenant rows and carries `_source: "system"|"tenant"`.

| Method + path | Notes |
|---|---|
| `GET /campaign-layouts` | Tenant rows only |
| `GET /campaign-layouts/resolved`, `GET /campaign-layouts/resolved/:id` | Defaults plus overrides, unpaginated |
| `POST /campaign-layouts` | 201. The name must not be a default's name (400 `CampaignLayoutReservedNameError`), unique (409 `CampaignLayoutNameExistsError`) |
| `PUT /campaign-layouts/:id` | Full body (create shape plus optional `clientShownDocs`/`clientPartial`). On a predetermined id with no row this **creates the override** (201). The kind must match the default (`CampaignLayoutKindMismatchError`), and the name is forced to the default's. On an existing row the kind cannot change (`CampaignLayoutKindImmutableError`) |
| `DELETE /campaign-layouts/:id` | Custom id: 409 while referenced. Predetermined id: removes the override, and dependents revert to the system default |

Coherence rules (400 schema errors): the geometry must fit the kind. A banner is top or bottom, `fill` × `line`. A callout is `to:"element"`, `fit` × `fit`. A box or checklist sits on a screen cell its size allows. A non-banner layout with `header` forbidden cannot turn on `title` or `eyebrow`. `dismissOnEscapeAndBackdrop` needs `backdrop:"dim"`.

**Impact on dependents.** A PUT (or an override delete) that would leave any campaign or flow undrawable answers **400** `CampaignLayoutBreaksDependentsError`. A change that only orphans content, such as a part that becomes forbidden, is accepted, and the server **strips that content** from dependent campaigns and flows (audited). Read dependents before you narrow a layout.

**Guidance:** use the defaults unless you need different geometry or parts. Create a layout once and reuse it across campaigns and flows. The layout id must match the role's kind (table above). A layout carries no element target: the target belongs to the opening or step.

## Segments

A segment is a **static named list**. There is no rule language: membership lives on visitor records and is added explicitly (visitor PUT, bulk endpoint, CSV import, chat app auto-attach on first sight, or an agent tool). A campaign targets segments through `segmentIds`, using OR semantics. An empty or omitted `segmentIds` means unrestricted.

| Method + path | Notes |
|---|---|
| `GET /campaign-segments` | Each item adds `visitorCount` |
| `GET /campaign-segments/:id` | |
| `POST /campaign-segments` | `{name, description?, tags?}`. Name trimmed, unique, case-insensitive (409 `CampaignSegmentNameExistsError`) |
| `PUT /campaign-segments/:id` | **Always send `name`**: the update body does not require it, and an omitted `name` is removed from the record. An omitted `description` is removed |
| `DELETE /campaign-segments/:id` | 409 while a campaign or a chat app auto-attach list names it. Removes the membership from every visitor first |

**Guidance:** create one segment per audience you will target, named for the audience rather than the campaign. Several campaigns can share one segment. A test visitor must be a member before a segment-targeted campaign reaches it.

**Targeting a real audience, such as "trial users".** The host page cannot put a visitor into a segment. Neither the embed, the visitor's JWT claims nor `customContext` assigns membership (**Gap**). The supported paths are:

| Audience | How membership gets there |
|---|---|
| Signed-in users (recommended) | The widget passes a `jwt` and the chat app supports `identifiedVisitors`. The visitor is keyed by the JWT user id (`externalUserId`). Someone with admin access keeps membership current: `POST /campaign-visitors` `{ type: "identified", externalUserId }` plus `POST /campaign-visitors/bulk/segments`, or the CSV import. Doing this continuously means a sync process on the customer's side calling the admin API |
| Every anonymous visitor of one widget | `campaigns.anonymousVisitors.autoAttachSegmentIds` on the chat app. Every new anonymous visitor of that widget is attached, which is the same as no targeting at all |
| Known test devices | Pre-create anonymous visitors with chosen `deviceId`s (see [testing](procedures.md#test-with-an-eligible-visitor)) |

So for "only trial users", choose identified visitors and agree with the customer who maintains the segment. Alternatively, dedicate a widget to the pages only that audience reaches. `customContext` does reach the agent, but it cannot stop the campaign from being delivered.

## Visitors and progress

A visitor record (`/campaign-visitors`) is the per-person anchor for segment membership and progress. It is either `identified` (keyed by `externalUserId` = the widget user id) or `anonymous` (keyed by `deviceId`). The widget load creates visitors when the chat app enables auto-add. A chat turn never creates one.

| Method + path | Body / notes |
|---|---|
| `GET /campaign-visitors?type&segmentIds=a,b&search&sort=lastSeenAt\|createdAt\|email` | |
| `POST /campaign-visitors` | `{type:"identified", externalUserId, email?, fullName?, deviceId?}` or `{type:"anonymous", deviceId}`. 409 `CampaignVisitorExistsError` on identity clash |
| `PUT /campaign-visitors/:id` | `{email?, fullName?, segmentIds}`. `segmentIds` is the **complete desired** membership set and is **required**. At most 50 additions per save. Unknown ids are rejected. `email`/`fullName` on an anonymous visitor: 400 `VisitorIdentityNotEditableError` |
| `POST /campaign-visitors/bulk/segments` | `{visitorIds[1..500], segmentIds[1..50], op:"add"\|"remove"}` → `{matchedVisitors, modifiedVisitors}` |
| `POST /campaign-visitors/bulk/delete` | `{visitorIds[1..500]}` |
| `DELETE /campaign-visitors/:id` | Also deletes the visitor's campaign and flow progress and bulletin "seen" rows |
| `GET /campaign-visitors/:id/progress` | The visitor's **campaign** show records (`kind:"campaign"`): `shows`, `state` (`new`, `seen`, `engaged`, `in_progress`, `completed` or `dismissed`), `dismissedAt`, `completedAt`, `dismisses`, `lastSeenAt`, `focusShows`. Flow records are not returned here |
| `POST /campaign-visitors/import-preview`, `/import-commit` | CSV import. See OpenAPI |

**Resetting progress for repeat testing.** There is no progress-reset endpoint (**Gap**). To start a test person fresh, `DELETE /campaign-visitors/:id`. That removes their campaign progress, flow progress and seen bulletin entries. On the next widget load the visitor is recreated (if auto-add is on) with the chat app's auto-attach segments only, so re-add any other test segments. Deleting and re-creating the **campaign** also resets show counts and completion for every visitor, but not flow progress. Use a fresh `deviceId` or test user for an untouched anonymous run.

## Bulletin entries

An entry is one dated notice, delivered by the bulletin campaigns it names.

| Field | Notes |
|---|---|
| `title` | 1..200, required |
| `body` | 1..20000, required |
| `publishedAt` | required. An entry with a future date is not delivered until then |
| `url` | optional link (absolute http(s) or rooted path) |
| `campaignIds` | ≤100 distinct ids, default `[]`. **Every id must be an existing `bulletin` campaign** (400 `UnknownCampaignsError` / `BulletinEntryCampaignTypeError`) |
| `source` + `externalId` | both or neither (400 `BulletinEntrySourceKeyPairError`). The pair is unique (409 `BulletinEntrySourceKeyExistsError`). Use it for idempotent imports |
| `archivedAt` | any value hides the entry from delivery and from default lists |

| Method + path | Notes |
|---|---|
| `GET /bulletin-entries?campaignId&includeArchived=true` | Sorted by `publishedAt` desc. Archived entries are excluded by default |
| `POST /bulletin-entries` | 201 |
| `PUT /bulletin-entries/:id` | `title`, `body`, `publishedAt` and `campaignIds` required. Omitted `url`, `source`, `externalId` or `archivedAt` is removed (omitting `archivedAt` **un-archives**) |
| `DELETE /bulletin-entries/:id` | Also deletes the entry's "seen" rows |

Delivery per visitor: entries assigned to the campaign, `publishedAt ≤ now`, not archived and not yet seen, newest first, limited by `behavior.backlog`. `sinceFirstVisit` only shows entries published after the visitor's first sighting. The response is capped at 60 000 characters (title + body) across all bulletins on a load. A bulletin with nothing to show is not delivered.

## Eligibility at runtime

On each widget page load the server resolves the candidate set once for that page view:

1. The chat app's `campaigns.campaignIds`, first 50 in array order (the order is priority).
2. Resolve the visitor (identified by user id, else anonymous by device id, if that kind is supported). No visitor means no campaigns.
3. Per campaign, all gates are reported: `not-found`, `disabled`, `outside-window`, `segment`, `retired` (progress `state: "completed"`).
4. Per type: unresolvable layout, `no-triggers`, `no-entries`, `no-hotspot-rules`, `checklist-complete` (every row done).
5. `budget-exhausted`: `maxShows` reached.

The widget then decides on every navigation, with no network call, using: dismissed this session, window, page globs, the reactive trigger fired, remaining shows, cooldown and dismiss wait (`eligibleAfter`: the later of `lastSeenAt` + cooldown and the latest `dismissedAt` + the dismiss wait — the cooldown, else the chat app's Min gap, else 10 minutes), and the chat app's focus throttle (unless `ignoreThrottle`). A dismiss is soft. Only `completed` retires a campaign.

**When a saved change becomes visible.** Campaign, flow, layout and theme documents are served from a Redis cache with a **600 s TTL**. Every admin write to that entity invalidates the tenant's cache (a layout write that strips content also invalidates campaigns and flows). A change therefore reaches a visitor on their **next page load**. A page already open keeps the candidates it loaded. If invalidation fails, the stale entry lives until the TTL. Segment membership, progress and bulletin entries are read uncached on every load.

## Minimal end-to-end example: checklist campaign + flow

Order matters, because references must exist first: segment (optional) → flow → campaign → add the campaign id to the chat app's `campaigns.campaignIds` → test with a member visitor.

`POST /campaign-segments` (schema-validated)

```json
{ "name": "Beta users" }
```

`POST /campaign-flows` (schema-validated). Step 1 is a brief for the agent. Step 2 pins the default box and finishes on the Save click.

```json
{
  "name": "Set up your profile",
  "llmDescription": "Walk the visitor through filling in their profile. Start it when they ask about their profile or pick the checklist row.",
  "onStepDismiss": "pauseFlow",
  "steps": [
    {
      "stepId": "open-settings",
      "llmDescription": "Point at the Settings link in the top bar and ask them to open it.",
      "finishOn": { "urls": [{ "on": "url", "globs": ["/settings/**"], "outcome": "complete" }] }
    },
    {
      "stepId": "save-profile",
      "page": { "url": "/settings/profile" },
      "card": {
        "layoutId": "campaign-layout-box-default",
        "content": { "title": "Add your name", "body": "Fill in your name and press Save." }
      },
      "finishOn": {
        "elements": [
          {
            "target": { "by": "selector", "selectors": ["button[type=\"submit\"]"] },
            "events": [{ "on": "click", "outcome": "complete" }]
          }
        ]
      }
    }
  ]
}
```

`POST /campaigns` (schema-validated). Replace the `flowId` with the `_id` returned above.

```json
{
  "type": "checklist",
  "name": "Getting started",
  "opening": {
    "checklistCard": {
      "content": { "title": "Get started" },
      "rows": [{ "flowId": "set-up-your-profile-a1b2c3-1731500000", "displayText": "Set up your profile" }]
    },
    "done": { "content": { "title": "All done", "body": "You are set up." }, "confetti": true }
  },
  "behavior": { "rowDoneWhen": "flowCompleted" },
  "completeWhen": "allFlows",
  "onAbandon": "retry"
}
```

Defaults the server fills: `enabled: true`, `segmentIds: []`, `ignoreThrottle: false`, checklist card layout `campaign-layout-checklist-default`, done layout `campaign-layout-box-default`, and the full checklist `behavior`.

Later `PUT /campaigns/:id` to target the segment and limit showings (schema-validated). Note the complete body:

```json
{
  "type": "checklist",
  "name": "Getting started",
  "enabled": true,
  "segmentIds": ["beta-users-d4e5f6-1731500000"],
  "includePagesGlobs": ["/app/**"],
  "limits": { "maxShows": 5, "cooldown": { "value": 1, "unit": "days" } },
  "opening": {
    "checklistCard": {
      "content": { "title": "Get started" },
      "rows": [{ "flowId": "set-up-your-profile-a1b2c3-1731500000", "displayText": "Set up your profile" }]
    },
    "done": { "content": { "title": "All done", "body": "You are set up." }, "confetti": true }
  },
  "behavior": {
    "xMeans": "dismiss", "firstShow": "open", "onReturn": "asLeft", "rowDoneWhen": "flowCompleted",
    "inOrder": false, "hideDone": false, "reopenOnProgress": true
  },
  "completeWhen": "allFlows",
  "onAbandon": "retry",
  "ignoreThrottle": false
}
```

Make a test visitor a member: `PUT /campaign-visitors/:id` with `{ "segmentIds": ["beta-users-d4e5f6-1731500000"] }` (schema-validated; include `email`/`fullName` if set, because omitted ones are removed). You can also use `POST /campaign-visitors/bulk/segments` with `{ "visitorIds": ["…"], "segmentIds": ["…"], "op": "add" }`.

## Other type examples (schema-validated)

Announcement, valid through 31 Dec 2026 UTC:

```json
{
  "type": "announcement",
  "name": "New reports page",
  "startAt": "2026-12-01",
  "endAt": "2026-12-31",
  "opening": {
    "content": { "title": "Reports moved", "body": "Reports now live under Insights." },
    "actions": [
      { "kind": "link", "displayText": "Take me there", "url": "/insights", "outcome": "complete" },
      { "kind": "close", "displayText": "Later", "outcome": "dismiss" }
    ]
  }
}
```

Reactive, on the default callout (body only, selector target required):

```json
{
  "type": "reactive",
  "name": "Checkout help",
  "includePagesGlobs": ["/checkout"],
  "opening": {
    "target": { "by": "selector", "selectors": ["#checkout-submit"] },
    "content": { "body": "Stuck? I can help you finish." },
    "actions": [{ "kind": "close", "displayText": "No thanks", "outcome": "dismiss" }]
  },
  "triggers": [{ "signal": "exit_intent" }, { "signal": "idle_field_timeout", "idleMs": 20000 }]
}
```

Hotspots:

```json
{
  "type": "hotspots",
  "name": "Export button tip",
  "opening": {
    "rules": [
      {
        "style": "beacon",
        "target": { "by": "selector", "selectors": ["#export"] },
        "tooltip": "Export your data here",
        "action": { "kind": "flow", "displayText": "Show me", "flowId": "set-up-your-profile-a1b2c3-1731500000" }
      }
    ]
  }
}
```

Bulletin campaign, then an entry (`POST /bulletin-entries`):

```json
{ "type": "bulletin", "name": "Product news", "opening": { "content": { "title": "What's new" } }, "behavior": { "backlog": { "kind": "latest", "count": 3 } } }
```

```json
{
  "title": "Dark mode",
  "body": "You can now switch to dark mode in Settings.",
  "publishedAt": "2026-11-01T09:00:00Z",
  "url": "/settings/appearance",
  "campaignIds": ["product-news-g7h8i9-1731500000"]
}
```

Custom banner layout (`POST /campaign-layouts`):

```json
{
  "name": "Bottom strip",
  "kind": "banner",
  "placement": { "to": "screen", "vertical": "bottom", "horizontal": "center" },
  "size": { "width": "fill", "height": "line" },
  "title": { "presence": "allowed" },
  "actions": { "presence": "allowed", "alignment": "text" }
}
```

## Pitfalls

- PUT is a snapshot. On campaigns, an omitted `segmentIds` widens targeting to everyone and an omitted `enabled` re-enables the campaign. On segments, an omitted `name` is removed.
- `[]` and `{}` for `includePagesGlobs`, `excludePagesGlobs` and `limits` are rejected. Omit them instead.
- `endAt: "2026-12-31"` means the end of that day **UTC**, not the visitor's local day. Send a full ISO instant for any other time zone.
- A campaign is invisible until a chat app lists it and supports the visitor's kind. An identified visitor is keyed by user id only and never falls back to the device row.
- A flow named only by another flow's step action is not protected from deletion. Deleting it leaves a dangling `flowId`, which the agent's roster then skips.
- Narrowing a layout can strip authored content from every campaign and flow that uses it.
- `completeWhen` and `onAbandon` are instructions to the agent. Nothing on the server counts flows or forces `abandoned`.
- Saved changes take effect on the next page load (cache TTL up to 600 s if an invalidation is lost), not on pages already open.
