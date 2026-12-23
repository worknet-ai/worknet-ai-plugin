# Agents and widgets

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

A campaign never runs on its own. A **chat app** of type `widget` (the widget configuration) lists the campaigns it delivers, and for each visitor it picks one **agent** through its auth variants. When a widget turn has a campaign in scope, the platform folds its own campaign instructions and campaign tools onto that agent. This page covers the agent, the chat app, the model an agent runs on, key aliases and production marking. Tools, MCP servers, knowledge sources, data bags, skills and prompts as records are on [/build-api/agent-capabilities](agent-capabilities.md); campaigns, flows and visitors are on [/build-api/campaigns](campaigns.md); auth, envelopes and errors are on [/build-api/api-conventions](api-conventions.md).

All paths below are relative to `{API_BASE}/v2/admin`.

## How the pieces join

| Join | Field | Validated on write |
|---|---|---|
| Chat app → campaigns | `campaigns.campaignIds: string[]` (widget only) | **No.** A missing id is stored, then reported as not found at widget load. **Gap** |
| Chat app → segments (auto-attached to new visitors) | `campaigns.identifiedVisitors.autoAttachSegmentIds`, `campaigns.anonymousVisitors.autoAttachSegmentIds` | Yes, each id must exist. Capped per list (server-side) |
| Chat app → agent | `authVariants[].agentId` (one agent per auth variant) | Yes, 404 `AgentNotFoundError` |
| Agent → tool / MCP server | `abVariants[].toolRefs[]` `{ type: "tool" \| "mcpServer", _id }` | Yes, 400 `AgentRefNotFoundError` |
| Agent → knowledge source | `abVariants[].knowledgeSourceRefs[]` `{ _id, variant }` | Yes (id only), 400 |
| Agent → data bag | `abVariants[].dataBagRefs[]` `{ _id, variant }`; `_id` matches `^[a-z][a-zA-Z0-9]{0,49}$` | Yes, must exist and not be deleted, 400 |
| Agent → skill | `abVariants[].skillIds: string[]` | Yes, 400; PUT also refuses an agent ↔ skill cycle |
| Agent → prompt | `abVariants[].instructions` or `beforeTurn` given as `[{ _id, version }]` | Yes, 400 |
| Agent → model | `abVariants[].modelId` | Yes, must resolve, 400 |

A campaign record has no chat-app or agent field. The **only** link from a campaign to a live page is `chatApp.campaigns.campaignIds`. No agent field names a campaign.

## Agents: `/agents`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/agents` | — | list; each item also carries `usedByChatAppsCount`, `usedBySkillsCount`, `usedByPlaybooksCount`, `usedByWorkflowsCount` |
| GET | `/agents/:id` | — | `{ data }` |
| POST | `/agents` | agent create body | 201 `{ data }` |
| PUT | `/agents/:id` | full snapshot (see the PUT warning below) | `{ data }` |
| DELETE | `/agents/:id` | — | `{ success: true }` or 409 |
| GET | `/agents/:id/validate` | — | `{ valid: true }` when the agent exists. It does not check references |

`_id` is minted by the server from `name` (`<slug>-<6 chars>-<unix seconds>`). Read it from the 201 response. Do not send one.

### Agent fields

| Field | Type | Default | Notes |
|---|---|---|---|
| `name` | string 1–200 | required | |
| `description` | string ≤2000 | — | |
| `version` | positive int | `1` | |
| `usages` | `("chat" \| "nudge" \| "workflow" \| "playbook")[]`, unique | `[]` | Metadata only. Nothing on the server checks it at runtime, and no usage is needed to run a campaign. The admin UI's agent picker for chat apps lists agents whose usages include `chat` or are empty, so set `["chat"]` or leave it empty |
| `abVariants` | array, at least 1 | required | A/B variants (see below) |
| `tags` | — | — | Create only; managed through `/entity-tags` |

Each `abVariants[]` item:

| Field | Type | Default | Notes |
|---|---|---|---|
| `id` | string | required | Your own stable id for the variant |
| `name` | string | required | |
| `weight` | int ≥0 | `1` | Traffic share |
| `instructions` | string, or `[{ _id, version: "latest" \| n }]` prompt refs | required | Whitespace-only string or empty array is rejected |
| `beforeTurn` | same shape | — | Added just before each reply in chat |
| `toolRefs` | `{ type, _id }[]` | `[]` | |
| `knowledgeSourceRefs` | `{ _id, variant }[]` | `[]` | |
| `dataBagRefs` | `{ _id, variant }[]` | `[]` | `variant` names one of the bag's usage variants |
| `skillIds` | string[] | `[]` | |
| `modelId` | string | — | Omitted means the tenant's chat default model (see [Models](#models)) |
| `outputFormat` | `{ kind: "json" }` or `{ kind: "jsonSchema", schema: "<JSON object as a string>" }` | — (text) | A `jsonSchema` is test-called against a fixed platform model on save; refusal is 422 `AgentOutputSchemaInvalidError` |

**A/B variants.** With one variant it always answers. With several, one is picked by weight, seeded by the signed-in user id, else the device id, else the chat id, so the same visitor keeps getting the same variant while weights and the list stay unchanged. If every weight is `0`, the first variant answers. The tenant **Experience** setting that hides A/B variants in the admin UI does not restrict the API.

**Root agent and other agents.** The agent named by the chat app's matched auth variant is the root agent of the turn. Other agents join it only through skills of `type: "agent"` (`mode: "merged"` folds the skill agent's instructions and tools into the root agent; `mode: "isolated"` runs it as a separate call). See [/build-api/agent-capabilities](agent-capabilities.md).

### Agent create: minimal, for a campaign test widget (schema-validated)

```json
POST /agents
{
  "name": "Campaign test agent",
  "usages": ["chat"],
  "abVariants": [
    {
      "id": "default",
      "name": "Default",
      "instructions": "You are the onboarding assistant for Example App. Answer briefly. When a campaign is running, follow its steps and keep replies on the card."
    }
  ]
}
```

The server fills `weight: 1`, empty `toolRefs`, `knowledgeSourceRefs`, `dataBagRefs`, `skillIds`, `version: 1`, `tags: []`.

### Agent with capabilities attached (schema-validated)

The ids are placeholders. The route rejects any id that does not exist.

```json
{
  "name": "Agent with capabilities",
  "abVariants": [
    {
      "id": "a", "name": "A", "weight": 1,
      "instructions": [{ "_id": "<promptId>", "version": "latest" }],
      "toolRefs": [{ "type": "tool", "_id": "<toolId>" }, { "type": "mcpServer", "_id": "<mcpServerId>" }],
      "knowledgeSourceRefs": [{ "_id": "<knowledgeSourceId>", "variant": "default" }],
      "dataBagRefs": [{ "_id": "customerProfile", "variant": "<bag usage variant id>" }],
      "skillIds": ["<skillId>"],
      "modelId": "llm-model-chat-default",
      "outputFormat": { "kind": "json" }
    },
    { "id": "b", "name": "B", "weight": 0, "instructions": "Variant B instructions." }
  ]
}
```

### Agent PUT: send the whole record

The PUT body schema makes **every** field optional, then replaces the record. A field you leave out is removed, or reset to its default when it has one. `PUT /agents/:id` with `{ "name": "x" }` passes validation and would remove `abVariants` and `description`, and reset `usages` to `[]` and `version` to `1`. No check on the stored document stops it. Always GET, edit, and PUT the full record including every `abVariants[]` item. **Gap**: the server does not require `name` or `abVariants` on PUT. (Schema behaviour verified; the stored result was not run live, so the end-to-end effect is **Unverified**.)

Inside a variant, leaving out `modelId`, `beforeTurn` or `outputFormat` clears it, and leaving out a ref array empties it.

### Agent errors

| Status | `code` | When |
|---|---|---|
| 400 | `AgentRefNotFoundError` | A referenced skill, prompt, tool, MCP server, knowledge source, data bag or model is missing. `details`/context names the missing ids (`missingToolIds`, `missingDataBagIds`, `missingModelIds`, …) |
| 400 | (zod) | Body validation |
| 422 | `AgentOutputSchemaInvalidError` | `outputFormat.jsonSchema` refused by the test call |
| 409 | `EntityInUseError` | Delete blocked (see below) |
| 404 | not found | Unknown `:id` |

**Delete blockers.** An agent cannot be deleted while any of these reference it: a skill with `type: "agent"` and that `agentId`; a chat app whose `authVariants[].agentId` is it; a playbook with that `agentId`; a workflow with a `callAgent` node on it. The 409 body lists the dependents (`dependents`, `dependentsTotal`).

## Models

| Method | Path | Use |
|---|---|---|
| GET | `/llm-models/resolved` | **Use this to pick a model.** Merged list of the tenant's models, platform models and built-in defaults, each with `_id`, `name`, `settings`, and `_source` (`tenant` / `platform` / `default`) |
| GET | `/llm-models/resolved/:id` | One resolved model |
| GET | `/llm-models` | The tenant's own model records only |
| POST / PUT / DELETE | `/llm-models[/:id]` | Manage tenant model records (create body `{ name, settings }`; name conflict 409 `LlmModelNameExistsError`). Built-in default ids cannot be deleted |

Set `abVariants[].modelId` to an `_id` from `/llm-models/resolved`. Built-in default ids have the form `llm-model-<type>-default`; the chat default is `llm-model-chat-default` ("Chat Default"). With no `modelId`, a chat turn runs on the chat default. A model a variant names cannot be deleted while an agent references it.

## Chat apps: `/chat-apps`

`type` is the discriminator: `widget`, `api`, `slack`, `zendesk`, `salesforce`. Only `widget` carries `campaigns`, `allowedSiteGlobs`, `window`, `fab` and `preChat`, and only a `widget` chat app runs campaigns. There is no separate "simplified" or "test" widget type. A test widget is an ordinary `widget` chat app.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/chat-apps` | — | list (the list item omits `fab`) |
| GET | `/chat-apps/:id` | — | `{ data }` including `key` and `production` |
| POST | `/chat-apps` | create body | 201 `{ data }`; `key` is minted for `widget` (`wk_…`) and `api` (`ak_…`) |
| PUT | `/chat-apps/:id` | full snapshot; send the stored `type` — the route does not refuse another one and would store the record as that type | `{ data }` |
| DELETE | `/chat-apps/:id` | — | `{ success: true }` or 409 |

`key` and `production` are server-managed. Neither can be sent: the create and update schemas drop them.

### Widget fields an agent must decide

| Field | Default | Rule |
|---|---|---|
| `name` | required | 1–200 |
| `authVariants` | required, ≥1 | `[{ auth, agentId, ...ui }]`. Widget `auth.type` is `anon`, `clientTrust` or `auth0Trust` |
| `window` | required | `{ default, modes[], side: "left" \| "right", moveable?, resizable? }`. `default` must be in `modes`. `moveable` is required when `modes` has `popup`, `minimalCenter` or `minimalSide`, and must be absent otherwise. `resizable` is required for every mode except `cover`, and absent when `cover` is the only mode |
| `fab` | required | `{ icon, label?, showOnMinimize? }`; `icon` is from a fixed list (`chat` works) |
| `allowedSiteGlobs` | `[]` | Globs matched against the page origin's `host[:port]`, case-insensitive; a scheme or path in the glob is ignored and `*` matches any characters. The port is part of the match: `localhost` does **not** match `http://localhost:6308`; use `localhost:6308` or `localhost:*`. Other examples: `example.com`, `*.example.com`. **Empty allows every origin.** `*`, `*.com` and entries with `@` are rejected |
| `campaigns` | all off, no campaigns | See below |
| `preChat` | `{ type: "fab" }` | `fab`, `none`, `fabTooltip`, `miniChatCenter`, `miniChatSide` (the last three need `content.message`) |
| `themeConfig` | `{}` | `{ themeId?, cssVars? }`. `cssVars` is a JSON object string. The widget applies only keys matching `--wnt-*` or `--wnc-*`; it drops other keys silently, although the widget load answer still carries them. These `cssVars` are laid **over** every theme the widget uses, including a campaign's or flow's own theme |
| `showToolSteps` | `true` | |
| `title`, `footer`, `extensions` | — | Optional |

`campaigns` block:

| Field | Default | Meaning |
|---|---|---|
| `campaignIds` | `[]` | Campaigns this widget delivers, in priority order. One page load fans out over at most 50 |
| `anonymousVisitors.supported` | `false` | **Must be `true` for an anonymous test visitor to get campaigns.** When true, an anonymous visitor record is created for the device on widget load |
| `anonymousVisitors.autoAttachSegmentIds` | `[]` | Segments given to each new anonymous visitor |
| `identifiedVisitors.supported` | `false` | Visitors with a verified JWT `userId` can get campaigns |
| `identifiedVisitors.autoAdd` | `false` | Create the identified visitor on load (only counts while `supported` is true). Off means the visitor must already exist |
| `identifiedVisitors.autoAttachSegmentIds` | `[]` | |
| `delivery` | `{ focusPerSession: 3, focusPerDay: 5, minGapBetweenFocusMs: 600000 }` | Focus-show throttle (max 50 / 50 / 7 days) |

Without a visitor record there are no campaigns on the load and no campaign tools on the turn. Visitors and segments are covered on [/build-api/campaigns](campaigns.md).

### Auth variants and who gets which agent

| `auth.type` | Who matches | Roles from |
|---|---|---|
| `anon` | A visitor with no identity token | none; roles on an `anon` variant are ignored |
| `clientTrust` | A visitor whose embed passes a `jwt` signed with a key registered under JWT public keys | the JWT `roles` claim |
| `auth0Trust` | A visitor with a Worknet Auth0 token | Auth0 permissions |

The first variant whose type matches and whose `roles` (if any) intersect the caller's roles wins. Variants must be disjoint: one `anon` variant at most, and within a type a variant with no `roles` covers everyone and cannot sit beside another variant of that type (400 on create or update). A caller who matches no variant is refused (403 `AuthVariantMismatchError`); a signed-in visitor does not fall back to the `anon` variant. For a campaign test page, use a single `anon` variant.

### Theme records: `/themes` (schema-validated)

A theme record holds presentation tokens. A chat app (`themeConfig.themeId`), a campaign opening or a flow step references it by `_id`. Only `name` is required (1–100) and it is unique in the tenant: a second theme with the same name answers 409 `ThemeNameTakenError`. `cssVars` is a **string that holds a JSON object**, not an object; an object answers 400. Only `--wnt-*` and `--wnc-*` keys from it are rendered.

```json
POST /themes
{
  "name": "Campaign test theme",
  "cssVars": "{\"--wnt-brand\":\"#cc0000\"}"
}
```

The answer is 201 `{ data }` with the minted `_id`. `PUT /themes/:id` takes the same fields and removes any field it leaves out, so send the whole record, `name` included.

### Chat app create: campaign test widget (schema-validated)

```json
POST /chat-apps
{
  "type": "widget",
  "name": "Campaign test widget",
  "allowedSiteGlobs": ["localhost:*"],
  "window": { "default": "drawer", "modes": ["drawer"], "side": "right", "resizable": true },
  "fab": { "icon": "chat" },
  "authVariants": [{ "auth": { "type": "anon" }, "agentId": "<agentId>" }],
  "campaigns": {
    "anonymousVisitors": { "supported": true },
    "campaignIds": ["<campaignId>"]
  }
}
```

Read `data._id` and `data.key` from the response. Replace `localhost:*` with the test page's host and port (for example `localhost:6308`), or leave the list empty to allow any origin.

A JWT-plus-anonymous variant set that passes the disjointness check (schema-validated):

```json
"authVariants": [
  { "auth": { "type": "clientTrust", "roles": ["beta"] }, "agentId": "<betaAgentId>" },
  { "auth": { "type": "anon" }, "agentId": "<agentId>" }
]
```

A signed-in visitor without the `beta` role matches neither variant and is refused.

### Chat app PUT: send the whole record

The PUT body must carry `type`, `window`, `authVariants` and `fab`. Every other key is replaced as sent, and the defaulted ones are **reset** when left out:

- leaving out `campaigns` writes the default block: no campaigns, anonymous and identified visitors off. This detaches every campaign;
- leaving out `allowedSiteGlobs` writes `[]`, which allows every origin;
- leaving out `preChat`, `themeConfig` or `showToolSteps` resets them.

Attach or detach a campaign by GET, edit `campaigns.campaignIds`, then PUT the full record (schema-validated):

```json
PUT /chat-apps/<chatAppId>
{
  "type": "widget",
  "name": "Campaign test widget",
  "allowedSiteGlobs": ["localhost:*"],
  "window": { "default": "drawer", "modes": ["drawer"], "side": "right", "resizable": true },
  "fab": { "icon": "chat" },
  "preChat": { "type": "fab" },
  "authVariants": [{ "auth": { "type": "anon" }, "agentId": "<agentId>" }],
  "campaigns": {
    "identifiedVisitors": { "supported": false, "autoAdd": false, "autoAttachSegmentIds": [] },
    "anonymousVisitors": { "supported": true, "autoAttachSegmentIds": [] },
    "campaignIds": ["<campaignId>"],
    "delivery": { "focusPerSession": 3, "focusPerDay": 5, "minGapBetweenFocusMs": 600000 }
  }
}
```

### Chat app errors

| Status | `code` | When |
|---|---|---|
| 400 | (zod) | Body validation: window rules, disjoint auth variants, bad glob, auto-attach list too long |
| 404 | `AgentNotFoundError` | An `authVariants[].agentId` does not exist |
| 400 | `UnknownCampaignSegmentsError` | An `autoAttachSegmentIds` id does not exist (see [/build-api/campaigns#segments](campaigns.md#segments)) |
| 409 | `EntityInUseError` | Delete blocked by a key alias |

**Delete blockers.** A chat app cannot be deleted while a key alias targets it. Unassign or delete the alias first. Delete also unregisters the chat app's key, so embeds using it stop at once. Deleting a campaign is blocked while a chat app lists it in `campaigns.campaignIds`, and deleting a segment is blocked while a chat app auto-attaches it.

## Loading a widget on a test page

A page shows the widget when it carries Worknet's embed code with a widget key. The Worknet admin app shows
that code on the chat app's page, and the user or their developer copies it from there.

- `widgetKey` is the chat app's `key` (`wk_…`) or a widget key alias's `key`. Without `widgetKey` the widget does not start.
- `{WIDGET_SCRIPT_URL}` is `<admin origin>/chat-widget/embed.js`: the origin you open the Worknet admin app on, not the API origin (on the deployments tested, the API origin answered 404 for this path). The admin app builds its own preview snippet from the same address. None of the admin API routes documented here returns it, so ask for the admin app URL together with `{API_BASE}`. The widget derives its API address from the script's own URL, so load the script from the deployment that owns the key; a key from another deployment answers 401.
- The page's origin must match `allowedSiteGlobs` (empty matches all). A mismatch answers 403 `WidgetAppOriginBlockedError`; an unknown key answers 401.
- `window.__WorknetWidget` is read once at start. Change `jwt` or `widgetKey` by reloading the page.

## Key aliases: `/key-aliases`

A key alias is a second, stable embed key that points at a chat app and can be re-pointed without changing the page's snippet.

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/key-aliases` | `{ name, type: "widget" \| "api", targetChatAppId, description? }` | Mints `key` (`wk_` / `ak_`). `type` must equal the target chat app's type |
| PUT | `/key-aliases/:id` | `{ name?, description?, targetChatAppId }` (`targetChatAppId` required) | A new `targetChatAppId` re-points the key |
| POST | `/key-aliases/:id/unassign` | — | Parks the alias: the key stays registered but resolves to nothing |
| DELETE | `/key-aliases/:id` | — | Unregisters the key |

Example (schema-validated): `{ "name": "Test site embed", "type": "widget", "targetChatAppId": "<chatAppId>" }`.

Errors: 409 `KeyAliasNameExistsError` (names are unique); 409 `KeyAliasRepointConflictError` (concurrent re-point). A missing target answers `ChatAppNotFoundError` with status **401**, and a type mismatch answers `KeyAliasTypeMismatchError` with status **500**. Both are client errors with the wrong status (**Gap**). Re-pointing, unassigning or deleting the last alias of a production chat app clears its production flag.

## Production marking: `/production`, `/production-usage`

`production` is a boolean on a chat app, playbook or workflow. It is set only here:

```json
PUT /production
{ "kind": "chatApp", "id": "<chatAppId>", "production": true }
```

- Response: `{ data: { kind, id, production } }`. 404 `ProductionEntityNotFoundError` for an unknown id.
- A `widget` or `api` chat app can be marked `true` only while at least one key alias targets it, else 400 `ProductionRequiresAliasError`.
- The flag is cleared automatically when the chat app's last alias is moved, unassigned or deleted. Setting it does not change `updatedAt`.
- `GET /production-usage` returns `{ data: { roots, nodes, edges, truncated } }`: the production-marked chat apps, playbooks and workflows, and every entity they reach through references (capped at 500 nodes).

What it means today: a label plus that closure. Nothing at runtime reads it, and no admin write is refused or warned because an entity is production or is reached from one. The chat app's own `key` keeps working whether or not it is production. Do not assume an edit lock or a builder restriction exists.

## When a change reaches a live widget

| You change | New page loads | An already-open page |
|---|---|---|
| Chat app fields other than `campaigns` (window, launcher, auth variants, allowed sites) | Next load: the key and alias caches are cleared on every write | Not picked up in one observation on a local test stage, watching each change for 30 s (socket reconnects and new chats on the same page were not observed): the launcher stayed on its old `window.side`, an open chat kept answering with the agent it started with after `authVariants[].agentId` changed, and an open chat kept answering after its origin was removed from `allowedSiteGlobs`. The next load applied each change; the removed origin then got 403 `WidgetAppOriginBlockedError` and no launcher. Reload the test page |
| `campaigns.campaignIds` | Next load | Not picked up. The widget receives the campaign set and their openings once, from its load call. The agent is scoped to the campaign ids delivered at that load. Reload (code-verified; in one local-stage observation, a campaign added to an open page appeared only after reload) |
| Content of a delivered campaign, flow or step | Next load | The widget keeps the openings it loaded. The agent re-reads the delivered campaigns, flows and steps on every turn, so its next turn sees the edit (code-verified, subject to the 600 s cache if invalidation fails) |
| Agent, or a tool, MCP server, skill, prompt or knowledge source an agent references directly | Next turn: the cached agent config is cleared on write | Next turn. Clearing is best effort; if it fails, the cached config lives up to 10 minutes |
| Agent's `modelId` | Next turn (part of the agent) | Next turn |

## What a campaign agent receives at runtime

On a widget turn, the platform works out a campaign scope. It needs all of these: the chat app lists at least one campaign, the turn has a device id or user id, a visitor record exists for it (see `anonymousVisitors.supported` / `identifiedVisitors`), and at least one listed campaign is still live for that visitor. When the scope resolves, the root agent gets, on top of its own configuration:

- **Campaign instructions** written by the platform, appended through a built-in merged skill named `campaigns`. They tell the agent how to pick a flow, read visitor progress, draw step cards, record progress and finish a campaign.
- **A campaigns block** before the chat history: each delivered campaign (`id`, `name`, `completeWhen`, `onAbandon`), its flows with their `llmDescription`, every step (resolved `onStepDismiss`, look, `target`, `finishOn`, and an exact `call` for steps drawn by name), checklist rows and behaviour, unseen bulletin entries, the `done` card, and for each layout which parts it needs. A **visitorProgress** block with the visitor's progress. A `campaign` fence on the visitor's message with `runsOnPage`.
- **Tools**: `campaign_show_card`, `set_chat_visibility`, `campaign_progress_read`, `campaign_client_update`, `campaign_flow_progress_write` (only when a flow is in scope), and a page MCP server limited to `point`, `highlight`, `banner`, `spotlight`, `confetti`, `screenshot`, `scroll`, `hover`, `wait`, `navigate` (navigate only to a step's `page.url`), plus `snapshot` and `page_info`. The agent cannot click, type or run script on the page.

The agent's own tools, knowledge sources and other skills stay attached. Without a scope, the agent is built exactly as configured, with none of the above.

### Writing a campaign agent's instructions

The platform already explains the campaign mechanics, so the agent's own `instructions` should not restate or contradict them.

- Write who the assistant is, what the product is, and how to answer questions. The platform tells the agent that the visitor's own request wins over the campaign, and that it should keep what it says on the card while a step runs.
- Put the plan in the campaign, not in the agent. The agent is told the campaign blocks are the whole authored plan, and it picks a flow by matching the flow's `llmDescription` to what the visitor wants. Step wording, targets and finish conditions belong on flows and steps ([/build-api/campaigns](campaigns.md)).
- Keep tool and selector rules out of the instructions. Selector choice, `finishOn`, progress recording and card drawing are governed by the platform text; a conflicting tenant rule only adds noise.
- Keep answers short. On a `runsOnPage: true` turn the answer goes on a small card, and the chat window opens only for answers that do not fit.
- Do not tell the agent to drive the page (click, fill, submit). It cannot.
- If the agent carries its own DOM MCP server, that server keeps its own allowed actions; the restriction above applies only to the campaign's page server.

## Prompts and skills, as far as agents use them

- **Prompts** (`/prompts`): `POST` `{ name, description?, usages?, content }` creates version 1. Updates go through `PATCH /prompts/:id`, which appends a version when `content` changes. An agent references a prompt as `instructions: [{ "_id": "<promptId>", "version": "latest" }]` or a fixed version number. A prompt an agent references cannot be deleted.
- **Skills** (`/skills`): `type: "agent"` (`agentId`, `mode: "merged" | "isolated"`) or `type: "prompt"` (`prompt` text), plus `name`, `llmName` (`^[a-z][a-z0-9_]*$`), `llmDescription`. Attach by id in `abVariants[].skillIds`. A skill an agent references cannot be deleted.

Full shapes: [/build-api/agent-capabilities](agent-capabilities.md).

## Checklist: a campaign test widget from nothing

1. `GET /llm-models/resolved` if you want a non-default model; note its `_id`.
2. `POST /agents` (minimal example above). Keep `data._id`.
3. Create the campaign and its flows ([/build-api/campaigns](campaigns.md)). Keep the campaign `_id`.
4. `POST /chat-apps` with `type: "widget"`, one `anon` variant on the agent, `campaigns.anonymousVisitors.supported: true` and `campaigns.campaignIds: [<campaignId>]`. Keep `data.key`.
5. Embed `window.__WorknetWidget = { widgetKey }` plus the widget script on a page whose host matches `allowedSiteGlobs`.
6. After any chat app or campaign change, reload the page. After an agent change, the next message uses it.
