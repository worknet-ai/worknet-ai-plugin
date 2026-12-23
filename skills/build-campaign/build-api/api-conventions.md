# API conventions

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

Every request in the other build pages follows the rules on this page. Read it once before making
any call. Paths below are relative to `{API_BASE}/v2/admin`.

## Base path, auth and tenant

In this plugin every call goes through the Worknet connection's `api_request` tool. It takes a `method`, a
`path` under `/v2/admin/`, and an optional `query` and `body`, and returns `{ status, body }`. The connection
is signed in as the user, and the tenant comes from that sign-in. One sign-in reaches exactly one tenant.

`GET /me` returns `{ data: { tenantId, userId } }`. Use `userId` to filter the audit log.

## Response envelopes

| Shape | Body |
|---|---|
| List | `{ data: T[], pagination: { page, limit, total, totalPages } }` |
| Item (GET, POST, PUT) | `{ data: T }`. POST answers `201`, and PUT and GET answer `200`. |
| Delete | `{ success: true }` |
| Error | `{ message, code?, requestId, details?, ...extra }` |

`code` is the server error class name, for example `CampaignNameExistsError`. Branch on `code`,
not on `message`. Some errors add fields (`resource`/`id` on a 404, `dependents` on a 409 delete
block). Errors that do not come from Worknet's own error classes have no `code`. The main one is
body validation. `details` (a stack trace) appears only on local development stages.

## Lists

| Parameter | Rule |
|---|---|
| `page` | Positive integer. Default `1`. |
| `limit` | Positive integer, maximum `200`. **Default `200`.** A value above 200 is rejected with `400` and is not clamped. |
| Other parameters | Only those a route declares. An undeclared query parameter is silently dropped, not rejected. Generic lists cannot filter by name. |
| Sort | Fixed per route, and there is no generic `sort` parameter. Campaigns, for example, sort by `updatedAt` descending. The audit log sorts by `createdAt` descending. |

`totalPages = ceil(total / limit)`. To read everything, loop `page` until `page > totalPages`.

Route-specific filters:

| Route | Extra query parameters |
|---|---|
| `GET /bulletin-entries` | `campaignId`, `includeArchived` (`true`/`false`) |
| `GET /campaign-visitors` | `type` (`identified`/`anonymous`), `segmentIds`, `search`, `sort` |
| `GET /data-bags` | `includeDeleted` |
| `GET /media-assets` | `mediaType`, `name` (case-insensitive regular-expression match) |
| `GET /audit-log` | `resourceType`, `userId` |

### Finding records by name: `GET /search`

`GET /search?q=<text>&type=<kind>[,<kind>…]` runs a case-insensitive substring match.

- `q` must be at least 2 characters. A shorter value gets `400`.
- It matches `name` and `description` for most kinds. Campaign flows match `name` and
  `llmDescription`, LLM models match `name`, and tags match `value` and `category`.
- It returns at most 30 rows per kind: `{ data: [{ _id, name, description, type, _type }] }`.
  `_type` is the kind.
- Kinds: `agent`, `skill`, `prompt`, `tool`, `mcpServer`, `knowledgeSource`, `dataBag`,
  `authenticator`, `chatApp`, `workflow`, `playbook`, `campaign`, `campaignSegment`,
  `campaignLayout`, `theme`, `role`, `campaignFlow`, `llmModel`, `tag`. Key aliases, media assets
  and bulletin entries are not searchable.
- It is a substring match. To confirm an exact name, compare `name` yourself.

### Archived and soft-deleted records

| Entity | Mechanism | Default list behaviour |
|---|---|---|
| Bulletin entry | `archivedAt` timestamp on the record | Hidden. Pass `includeArchived=true` to see archived entries. |
| Data bag | `DELETE /data-bags/{id}` is a soft delete. `DELETE /data-bags/{id}/hard` removes it. | Soft-deleted bags are hidden. Pass `includeDeleted=true` to see them. |
| API key | `DELETE /api-keys/{id}` revokes it by setting `revokedAt`. | Revoked keys are hidden. |
| Everything else | `DELETE` removes the record permanently. | Not applicable. |

## Validation errors (400)

Request bodies, query strings and path parameters are checked against the route's schema before
the handler runs. A failure answers:

```json
{ "message": "body/name Invalid input: expected string, received undefined", "requestId": "…" }
```

- The message is a comma-separated list of `<part>/<field path> <reason>`. `<part>` is `body`,
  `querystring` or `params`.
- The body has **no `code`**.
- Unknown body keys are **dropped silently**, not rejected, unless that schema is strict. A typo in
  a field name does not fail. On a PUT, the field you meant to send is then treated as omitted and
  cleared. See [PUT](#put-replaces-the-whole-record).
- A call with `Content-Type: application/json` and an empty body answers 400
  `Body cannot be empty when content-type is set to 'application/json'`, also with no `code`. A
  call with no body has its own rule: see [Requests without a body](#requests-without-a-body-415).

Other 400s carry a `code`:

| `code` | Meaning |
|---|---|
| `DbValidationFailedError` | The assembled document failed the collection schema on insert. The `message` starts `Validation failed:` and names the field. |
| `SearchQueryTooShortError` | `GET /search` with a trimmed `q` shorter than 2 characters. |
| Route-specific asserts | Reference and shape checks that the schema cannot express. Each entity page lists them. |

## Requests without a body (415)

For a call that takes no body, such as a `DELETE` or a `POST /knowledge-sources/{id}/sync`, the
recommended form is **no body and no `Content-Type` header**. Leaving out
`Content-Type: application/json` covers the 400 above, but a client handed an empty payload may
still add a content type of its own. A body sent as `application/x-www-form-urlencoded`, the type
such clients add, answers 415 before the route runs, with no `code`:

```json
{ "message": "Unsupported Media Type", "requestId": "…" }
```

Through the Worknet connection, send a `DELETE` with no body.

Read the answer before you assume the record is gone. `200 {"success": true}` means it was
deleted. `404` with `EntityNotFoundError` means the call reached the route and no record has that
id: nothing was deleted (see [Not found](#not-found-404)). A `415` means the route never ran.

`{}` sent with `Content-Type: application/json` is also accepted by
`POST /knowledge-sources/{id}/user-uploads/index` and by `DELETE` on `/chat-apps/{id}`,
`/campaign-visitors/{id}`, `/campaigns/{id}`, `/campaign-segments/{id}`, `/campaign-flows/{id}`,
`/agents/{id}` and `/knowledge-sources/{id}`: none of these routes declares a body in its schema,
and none of their handlers reads one. That holds for these eight routes only; for any other route,
check its documented body before relying on it. A route that declares a JSON body, such as
`DELETE /knowledge-sources/{id}/user-uploads`, still takes its documented payload as JSON.

## Not found (404)

```json
{ "message": "campaigns not found", "code": "EntityNotFoundError", "resource": "campaigns", "id": "…", "requestId": "…" }
```

`resource` is the collection name. A few routes throw their own 404 class with the message
`Entity not found`, for example `TaggedEntityNotFoundError` from `/entity-tags`.

## Conflicts (409)

### Unique names

Some entities have a unique index. A collision on create or rename answers `409` with a named
code. No field beyond `message` says which record holds the name. Find it with `/search` or the
list.

| Entity | Unique on | 409 `code` |
|---|---|---|
| Campaign | `name` (exact) | `CampaignNameExistsError` |
| Campaign flow | `name` | `CampaignFlowNameExistsError` |
| Campaign layout | `name` | `CampaignLayoutNameExistsError` |
| Campaign segment | `name`. Trimmed and **case-insensitive**. | `CampaignSegmentNameExistsError` |
| Theme | `name` | `ThemeNameTakenError` |
| Role | `_id` | `RoleExistsError` |
| Tag | `value` | `TagValueExistsError` |
| Key alias | `name` | `KeyAliasNameExistsError` |
| LLM model | `name` | `LlmModelNameExistsError` |
| JWT public key | `name` | `JwtPublicKeyNameExistsError` |
| Data bag | `name`, and `_id` when you supply one | `BagNameTakenError`, `BagIdTakenError` |
| Secret | key | `SecretKeyExistsError` |
| Bulletin entry | `source` + `externalId` | `BulletinEntrySourceKeyExistsError` |
| Campaign visitor | `externalUserId`, and `deviceId` | `CampaignVisitorExistsError` |

**Names are not unique** for agents, skills, prompts, tools, MCP servers, knowledge sources, chat
apps, workflows, playbooks, authenticators and media assets. Creating the same one twice gives two
records. Other 409s exist for specific shapes: an authenticator subdomain, a Slack workspace, a
Slack channel or a Zendesk/Salesforce entity already used by another chat app.

### Delete blocked by a reference (`EntityInUseError`)

```json
{
  "message": "Cannot delete: referenced by 1 resource(s) — chatApp 'Docs widget'",
  "code": "EntityInUseError",
  "dependents": [{ "type": "chatApp", "id": "docs-widget-x1y2z3-1767225600", "name": "Docs widget" }],
  "dependentsTotal": 1,
  "requestId": "…"
}
```

- `dependents` lists up to 50 referrers, ordered by type.
- When a type has more than 50 referrers, `dependentsTotal` becomes a floor, and the body adds
  `dependentsPerTypeCap: 50`.
- The OpenAPI document does not declare `409` on DELETE routes, but they return it.

## Reference integrity and deletion order

The server blocks a delete while another record points at the target. It does **not** check every
reference on create or update. Each entity page lists the reference checks its create and update
run.

| Deleting | Blocked while referenced by | Also removed or changed by the delete |
|---|---|---|
| Campaign | Chat apps listing it in `campaigns.campaignIds` | Its id is pulled from every bulletin entry's `campaignIds`, and its visitor show progress is deleted. |
| Campaign segment | Campaigns (`segmentIds`). Chat apps (`campaigns.identifiedVisitors` / `anonymousVisitors` `.autoAttachSegmentIds`). | Visitors' memberships in it are removed. |
| Campaign flow | Campaigns whose opening names it (checklist rows, actions) | Its flow progress for every visitor is deleted. |
| Campaign layout | Campaigns and flows that name it | For a built-in layout id, the delete reverts to the default layout and may refuse or clear dependent content. See [/build-api/campaigns](campaigns.md). |
| Theme | Chat apps (`themeConfig.themeId`), campaigns, flows | Nothing. |
| Chat app | Key aliases targeting it | Its own key is unregistered. |
| Agent | Skills of type `agent`, chat apps (`authVariants.agentId`), playbooks (`agentId`), workflows (`callAgent` nodes) | Nothing. |
| Skill | Agents (`abVariants.skillIds`) | Nothing. |
| Prompt | Agents that use it | Nothing. |
| Tool | Agents (`abVariants.toolRefs`), open chats in a live handoff on it | Nothing. |
| MCP server | Agents (`abVariants.toolRefs`) | Nothing. |
| Knowledge source | Agents (`abVariants.knowledgeSourceRefs`) | Nothing. |
| LLM model | Agents (`abVariants.modelId`) | Nothing. |
| Data bag | Agents (`abVariants.dataBagRefs`), on both soft and hard delete | Nothing. |
| Authenticator | Tools, knowledge sources, MCP servers, chat apps | The chat attachments (served files) fetched through it are deleted. |
| Secret | Authenticators, LLM models, tracing settings, playbook and workflow webhooks, knowledge sources, MCP server request headers | Nothing. |
| Media asset | Tools whose slides or videos use it | Nothing. |
| Role | Chat apps whose `authVariants.auth.roles` contain the role's `_id` (its name) | Nothing. |
| Campaign visitor | Nothing | Their campaign and flow progress and their bulletin "seen" rows are deleted. |
| Tag, bulletin entry, key alias, workflow, playbook | No reference check | Deleting a tag does **not** remove its value from records that carry it. |

**Build order:** secrets → authenticators → LLM models, knowledge sources, tools, MCP servers, data
bags, prompts, media assets → skills → agents → segments, layouts, themes, flows → campaigns →
bulletin entries → chat apps → key aliases.

**Teardown order:** the reverse.

## PUT replaces the whole record

`PUT /<prefix>/{id}` is a full-snapshot replace, not a patch. The server walks the top-level keys
of that route's update schema.

| Key in the PUT body | Result |
|---|---|
| Present, with a non-null value | Set to that value. Nested objects and arrays are replaced whole and are not merged. |
| Missing or `null`, and the field has a default | Reset to the default. |
| Missing or `null`, and the field is optional | **Removed from the record.** |
| Not in the update schema (a server-managed field) | Left untouched. |

`updatedAt` is always refreshed. The update body never contains `_id`, `createdAt`, `updatedAt` or
`tags`.

Example, with segment `seg-1` stored as `{ "name": "Trial", "description": "Trial plan" }`:

```http
PUT /campaign-segments/seg-1
{ "name": "Trial users" }
```

The server sets `name` to "Trial users" and removes `description`, so the description is
**gone**. Send `{ "name": "Trial users", "description": "Trial plan" }` to keep it.
(Schema-validated, and the write diff was computed with the server's own diff function.)

**On a snapshot PUT route:** GET the record, change the fields you mean to change, and PUT the
whole `data` object back. Leave out `_id`, `createdAt`, `updatedAt`, `tags` and server-computed
extras such as `usedByChatAppsCount`. Unknown keys are dropped, so leaving those in does no harm.
This rule is for snapshot PUT routes only. The table under
[Update method per entity](#update-method-per-entity) says which routes those are.

Required fields:

- Some update schemas require their core fields, so omitting one answers `400`. For campaigns these
  are `name`, `type`, `opening`, `behavior`, plus `triggers` on a reactive campaign. Flows, layouts,
  bulletin entries, chat apps, knowledge sources, playbooks, key aliases, media assets, MCP servers,
  themes and visitors also use dedicated update schemas.
- **Agents, skills, tools, campaign segments, roles and tags use a fully optional update body.**
  Omitting a field that is required on create is accepted, and that field is then **removed** from
  the stored record. `PUT /campaign-segments/{id}` with `{}` removes `name`. Always send the
  complete record to these routes. See [Open issues](#open-issues).

### Update method per entity

Use the method each route actually has. "Snapshot" means the PUT rules above. "Merge" means only
the keys you send are written, and keys you leave out stay as stored, except where the table says
otherwise. Statuses: code = read in the route and the write helper; script = the route's body
schema was parsed with a minimal body to see what the server fills in.

| Entity | Update call | Semantics | Watch out |
|---|---|---|---|
| Campaigns | `PUT /campaigns/{id}` | Snapshot | `name`, `type`, `opening` and `behavior` are required, plus `triggers` for a reactive campaign. Omitted `segmentIds` resets to `[]` (everyone), omitted `enabled` to `true` (code) |
| Campaign flows, layouts, bulletin entries, themes, MCP servers, key aliases, playbooks, media assets | `PUT /<prefix>/{id}` | Snapshot | A bulletin entry PUT without `archivedAt` un-archives the entry (code). A layout PUT can strip content from dependent campaigns (code) |
| Chat apps | `PUT /chat-apps/{id}` | Snapshot | An omitted `campaigns` resets the block, which detaches every campaign. An omitted `allowedSiteGlobs` becomes `[]`, which allows every origin (script) |
| Knowledge sources | `PUT /knowledge-sources/{id}` | Snapshot | Resend `visibilityVariants` with their existing ids (code) |
| Campaign visitors | `PUT /campaign-visitors/{id}` | Snapshot | `segmentIds` is required and is the complete desired set. Omitted `email` and `fullName` are removed (code) |
| Agents, skills, tools, campaign segments, roles, tags | `PUT /<prefix>/{id}` | Snapshot, with **no required fields** | A partial body passes validation, and the fields it omits are removed (script). Send the complete record |
| Authenticators | `PATCH /authenticators/{id}` | Merge | A `connection` you send replaces the stored one whole (code) |
| Workflows | `PATCH /workflows/{id}` | Merge, **except for defaulted fields** | The route strips `tags` before applying defaults. But an omitted `version`, `env`, `maxDuration` or `concurrency` is filled in with its default (`1`, `{}`, `300`, `1`) and written, which resets the stored value (script + code). Resend those fields. Workflows are not needed for campaigns |
| LLM models (tenant rows) | `PATCH /llm-models/{id}` | Merge | `PUT /llm-models/{id}` exists only for the predetermined ids (code) |
| Secrets | `PATCH /secrets/{id}` | Merge of `description` and `value` | `description: ""` clears it. A person enters `value` |
| Prompts | `PATCH /prompts/{id}` | Merge of `name`, `description` and `tags`. A changed `content` appends a version | **An omitted `usages` is cleared to `[]`**: the body schema fills it in and the route writes it (script and code). Always resend `usages` |
| Data bags | `PATCH /data-bags/{id}` | Merge | **An omitted `usageVariants` is replaced with a newly minted default variant**: the body schema fills it in and the route writes it (script and code). Agents referencing the old variant id then lose the bag. Always resend `usageVariants` with their ids. `clearTtl: true` removes `ttlDays` |
| Entity tags | `PUT /entity-tags` | Replaces the tag list of one record | See [Tags](#tags) |
| Production flag | `PUT /production` | Sets one boolean | See [Agents and widgets](agents-and-widgets.md#production-marking-production-production-usage) |

On a merge route, sending a partial body is the intended use. Do not turn it into a full snapshot,
which would only widen what you overwrite.

## Create

| Item | Rule |
|---|---|
| `_id` | Minted by the server. A client `_id` in the body is dropped, except on data bags (see the next row) and secrets, whose `_id` is the key you choose (409 `SecretKeyExistsError` if it is taken). Most ids are a slug of `name` (or of `value` for tags), then 6 random characters, then a Unix-seconds timestamp, for example `welcome-tour-a1b2c3-1767225600`. Never derive an id yourself. Read it from the response. |
| Data bags | `_id` may be supplied, matching the bag-id pattern. Otherwise it is derived from `name`. |
| Response | `201 { data: <full stored record> }`, including `_id`, `createdAt` and `updatedAt`. |
| Timestamps | `createdAt` and `updatedAt` are set by the server and cannot be written. |

### Tags

`tags` is an array of tag **values** (strings) on most entities. You can set it in a create body.
Updates never change it, and it is not in any update body. To change it, call:

```http
PUT /entity-tags
{ "kind": "campaign", "id": "welcome-tour-a1b2c3-1767225600", "tags": ["onboarding", "q3"] }
```

- `tags` replaces the record's whole tag list. Values must be unique.
- `kind` is one of `agent`, `authenticator`, `bulletinEntry`, `campaign`, `campaignFlow`,
  `campaignLayout`, `campaignSegment`, `chatApp`, `keyAlias`, `knowledgeSource`, `mcpServer`,
  `mediaAsset`, `playbook`, `prompt`, `skill`, `tool`, `workflow`.
- It returns `{ data: { kind, id, tags } }`, or `404 TaggedEntityNotFoundError`. It does not
  change `updatedAt`.
- The value list is not checked against `/tags`. `POST /tags` (`{ "value": "onboarding",
  "category": "lifecycle" }`) only maintains the tenant's tag vocabulary.

(Both bodies schema-validated.)

## Audit log

Creates, updates and deletes of configuration records write audit rows. Cascades write one
summary row each, such as a segment-delete sweep.

| Call | Notes |
|---|---|
| `GET /audit-log?resourceType=<collection>&userId=<sub>&page=&limit=` | Newest first. `resourceType` is the collection name (`campaigns`, `campaign_flows`, `campaign_segments`, `chat_apps`, `agents`, …). Get `userId` from `GET /me`. |
| `GET /audit-log/{id}` | One row. |

- Row shape: `{ _id, userId, action, resource: { type, id?, name? }, ip?, counts?, createdAt, expiresAt }`.
- `action` is `create`, `update` or `delete`, or a sweep name such as `campaign-delete-sweep`.
- A row records **that** a change happened. It carries no before or after values.
- You cannot filter by record id. Filter on `resource.id` yourself.
- Rows expire after 30 days.
- An audit write failure does not fail your request, so a missing row does not prove nothing
  changed.

## No transactions, no idempotency

- Each call commits on its own. A build that takes ten calls and fails on call seven leaves the
  first six records in place.
- Some single calls write to several collections in sequence. A campaign delete, for example,
  removes the campaign from bulletin entries, then deletes the campaign, then purges its show
  progress. If such a call fails partway, part of it may already have happened.
- No route accepts an idempotency key, and the API makes no general promise that repeating a call
  is harmless.

**After an uncertain outcome** (a timeout, a dropped connection, a 5xx, or a response you could
not read), do not replay the call straight away:

1. **Read the current state.** GET the record by the id you recorded. If you have no id yet, list
   or `GET /search?q=<name>` and compare whole records, not just names. For cascading calls, also
   check the records it touches, such as the campaign's bulletin entries. `GET /audit-log?userId=<you>`
   shows which writes landed. A missing audit row does not prove nothing happened (audit writes are
   best effort).
2. **Reconcile.** Decide what is still missing or still different from what you intended.
3. **Only then send the call that closes that gap**, which may be a different call from the one
   that failed.

What a repeated call can do:

| Call | Effect of repeating it |
|---|---|
| `POST` on a type without unique names | Creates a second record |
| `POST` on a type with unique names | Answers `409 …NameExistsError`. That proves only that **a record with that name exists**. It does not prove the record is yours, or that it holds the configuration you sent. Someone else may own it, or your first attempt may have landed with other content. Read it before using it |
| `PUT` (snapshot) | Writes your body again. If anyone changed the record in between (the admin UI, another agent, the customer), **a replay overwrites their change**. There is no version check. Read the record first, and merge any intervening change before you PUT |
| `PATCH` | Writes the keys you send again, with the same risk of overwriting intervening edits. It also repeats the side effects in the table above: a prompt PATCH with changed `content` appends another version, and a data bag PATCH without `usageVariants` mints yet another default variant |
| `DELETE` | Answers `404` if the first attempt succeeded. A 404 means the record is gone, not that the delete's sweeps completed |
| Calls with side effects (`/sync`, `/discover`, `/run`, `/rotate`, key-alias re-point or unassign) | Each repetition repeats the side effect: another sync job, another discovery, another run, another new key. Check that route's behaviour on its entity page before you repeat it |

Keep each created `_id` as you go, so that recovery is a matter of comparing your list against
what exists.

## OpenAPI document

`GET {API_BASE}/v2/admin/docs/openapi.json` (interactive UI at `{API_BASE}/v2/admin/docs`) is generated from
the same schemas the server validates with. It needs no token.

- It covers about 213 tenant operations. 78 of the 87 POST/PUT/PATCH operations declare their
  request body.
- These declare none, and need no body or have one only the handler checks:
  `POST /authenticators/{id}/test`, `POST /knowledge-sources/{id}/sync`,
  `POST /knowledge-sources/{id}/user-uploads/index`, `POST /mcp-servers/{id}/discover`,
  `POST /key-aliases/{id}/unassign`, `POST /workflows/{id}/run`,
  `POST /data-bags/{id}/indexes/apply`, `POST /api-keys/{id}/rotate`, `POST /ai/improve-text`.
- Create and update bodies are the exact accepted shapes. Use them for large schemas such as
  campaigns and agents instead of copying from prose.
- It does not tell you about reference asserts, PUT clearing rules, delete blockers (`409` is
  missing on DELETE), or what a field means at runtime. Those are on these pages.
- A few GET responses (workflow runs) have no response schema.

## Rate limits

- Over a limit, the API answers `429` with a `Retry-After` header in seconds:
  `{ "message": "Too many requests", "details": "Retry after <n>s", "requestId": "…" }`.
  This body has no `code`.
- The compiled defaults are 6,000 calls per minute per credential, 12,000 per minute per tenant,
  and 6,000 per minute per user within a tenant. A deployment may override them, so treat these
  numbers as **Unverified** for any specific environment.
- On `429`, wait `Retry-After` seconds and retry the same request.

## Other discovery calls

| Call | Returns |
|---|---|
| `GET /stats` | Counts per entity kind (chat apps, campaigns, agents, skills, prompts, tools, MCP servers, authenticators, knowledge sources, data bags, themes, media assets, workflows, playbooks), plus a `health` block. Use it as a quick "is this tenant empty?" check. |
| `GET /me` | Covered above. |
| `GET /public/meta` (full URL `{API_BASE}/v2/admin/public/meta`) | `{ stage, version }` of the server. It needs no token. Quote it in bug reports. |

## Open issues

These are product defects found in code. Work around them as described.

- **Fully optional PUT bodies.** Agents, skills, tools, campaign segments, roles and tags accept a
  PUT body that omits required fields, and then remove those fields from the stored record. A
  later GET of that record can then fail with `422` `Response doesn't match the schema` on some
  environments. Workaround: always PUT the full record.
- **`/api-keys` keys.** Their keys are not bound to a chat app, so the chat API cannot use them.
  Use `POST /key-aliases` with `type: "api"` for chat API access.
- **`POST /ai/improve-text` when disabled.** It answers `500` with code `ForbiddenError` instead
  of a 4xx.
