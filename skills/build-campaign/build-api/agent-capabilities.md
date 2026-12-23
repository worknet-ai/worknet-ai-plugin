# Agent capabilities

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

This edition covers knowledge sources and data bags only. Tools, MCP servers, authenticators, secrets,
skills and prompts are not part of it: when a design needs one, say so and leave it to Worknet's team.

## Rules for the records on this page

- **Ids.** `_id` is minted by the server from `name` (`<slug>-<random>-<unix seconds>`) for tools, MCP servers, authenticators, knowledge sources, skills and prompts. Read it from the 201 response; do not send one. Two exceptions: a **secret**'s `_id` is the key you choose, and a **data bag** takes an optional `_id` you choose (derived from `name` when omitted).
- **On the PUT routes (tools, MCP servers, knowledge sources, skills), PUT is a snapshot replace.** An omitted optional field is removed and an omitted defaulted field is reset to its default. The update schemas are partial, so the server **accepts a PUT body that leaves out `name` or a type's settings object and removes them from the stored record** (verified for tools: a PUT without `name` answers 200 and unsets `name`). On these routes, `GET` the record, change it, and send the whole thing back minus `_id`, `createdAt`, `updatedAt`, `tags` and the read-only enrichment fields (`usedByAgentsCount`, `liveChatsCount`, `latestExecution`, `documentCount`, `usedBy*Count`, `canVerify`, `canTest`).
- **Four records are not PUT; they use `PATCH`.** Authenticator and secret PATCHes merge: only the keys you send change. A data bag PATCH merges too, **except** that an omitted `usageVariants` is replaced by a newly minted default variant. A prompt PATCH merges `name`, `description` and `tags` and appends a version when `content` changes, **except** that an omitted `usages` is cleared to `[]`. In both cases the body schema fills in a default, and the route writes it (checked by parsing the body schema and reading the route). Resend those two fields from a fresh GET.
- **No reference check on write.** Creating or updating a tool, MCP server or knowledge source does not check that the `authenticatorId` (or secret id) it names exists. A dangling id fails later — at discovery, at sync or at the agent's tool call. Create the secret, then the authenticator, then the record that uses it.
- **Delete is blocked while referenced.** A blocked delete answers 409 `EntityInUseError` with `dependents: [{ type, id, name? }]`, `dependentsTotal` and, when a per-type read hit its cap of 50, `dependentsPerTypeCap`. Remove the reference first.
- **Names are not unique** for tools, MCP servers, knowledge sources, skills and prompts. The API accepts duplicates. Keep MCP server names unique yourself: tool ids are built from the server name, and two servers with the same name attached to one agent produce colliding tool ids, of which only the last survives.

## Knowledge sources: `/knowledge-sources`

A knowledge source is content the agent can search. Attaching one gives the agent a knowledge search tool it may call; nothing forces a search or a citation.

### Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/knowledge-sources` | list; items add `usedByAgentsCount`, `latestExecution`, `documentCount` |
| GET | `/knowledge-sources/:id` | same enrichment — **this is the sync status read** |
| POST | `/knowledge-sources` | create; does **not** start a sync |
| PUT | `/knowledge-sources/:id` | full snapshot; `sourceType` and `visibilityVariants` required |
| DELETE | `/knowledge-sources/:id` | 409 while an agent references it; also deletes its vectors, its data collection and (uploads) its files |
| POST | `/knowledge-sources/:id/sync` | start a sync: `{ data: { status: "started" \| "already_running" } }` |
| GET | `/knowledge-sources/:id/sync-history` | paginated job executions, newest first |
| GET | `/knowledge-sources/:id/pages` | website-crawl, confluence, generic: indexed pages (`search`, `page`, `limit`) |
| GET | `/knowledge-sources/:id/pages/:pageId` | one page's text |
| GET | `/knowledge-sources/:id/articles`, `/articles/:articleId` | slack, hubspot |
| GET | `/knowledge-sources/:id/user-uploads` | uploads: `[{ filename, size, lastModified, status: "indexed" \| "uploaded" }]` |
| GET | `/knowledge-sources/:id/user-uploads/:filename` | uploads: one file's extracted text (404 until indexed) |
| DELETE | `/knowledge-sources/:id/user-uploads` | uploads: `{ filenames: [...] }` removes files and their vectors |
| POST | `/knowledge-sources/:id/user-uploads/index` | uploads: start indexing |
| POST | `/knowledge-sources/:id/synthesize` | test a search: `{ query, topK?, minScore?, expansionPercent?, compressionMode?, maxChars?, model? }` → `{ data: { query, bestScore?, config, matches, trace } }`. The synthesized answer is at `data.trace.synthesize.answer`; with no matches, `trace.synthesize.ran` is `false`, `answer` is `""` and `bestScore` is absent (still 200) |
| GET | `/knowledge-sources/:id/rag-studio-config` | the effective retrieval settings for this source |
| GET | `/knowledge-sources/providers` | generic providers enabled for the tenant |
| GET | `/knowledge-sources/confluence/spaces?authenticatorId=` | Confluence spaces an authenticator can read |
| GET | `/knowledge-sources/:id/config` | generic only: reveals the decrypted provider config and writes an audit row |

### Fields

| Field | Type | Default | Notes |
|---|---|---|---|
| `name` | 1–200 | required | For people |
| `description` | ≤2000 | — | For people |
| `llmDescription` | 1–2000 | — | What the agent reads. Once any attached source has one, the agent sees every attached source's name and description and may narrow a search to some of them. Write one |
| `sourceType` | see below | required | Discriminator |
| `active` | boolean | `true` | **Gap:** no runtime effect found; an inactive source is still searched |
| `visibilityVariants` | `[{ id, name (1–100), knowledgeSourceDisplay: { citationBullets = true, sourceList = true } }]`, ≥1 | one variant `Default` with a generated `id` | An agent attaches a source as `{ _id, variant: <variant id> }`. Read the generated id from the 201 response |
| `ragConfig` | `{ sliceSize?, overlapPercent? (0–50), expansionPercent?, compressionMode? ("none" \| "filter" \| "compress"), compressionPrompt?, compressionPromptMode?, maxChars?, minScore? (0–1) }` | each unset field inherits tenant, then platform, then the built-in default | Not on `custom` or `model-builtin` |
| `schedule` | `{ type: "cron", expression, timezone }` | — | Synced types only |
| `webhook` | webhook trigger | — | Synced types only |
| `sourceSettings` | per type | — | See below |

Built-in retrieval defaults: `sliceSize` 1000, `overlapPercent` 20, `expansionPercent` 800, `compressionMode` `filter`, `maxChars` 240000, `minScore` 0.3, `topK` 10. `topK` is query-wide and set only in the tenant RAG defaults, not on a source. Changing `sliceSize` or `overlapPercent` takes effect only after the content is indexed again; the other settings apply to the next search.

### `sourceType`

| `sourceType` | `sourceSettings` | How it fills |
|---|---|---|
| `website-crawl` | `startUrl` (required), `authMode: "none" \| "header" \| "browserSession"` (default `none`), `authenticatorId` (required for `header`), `browserSession: { loginUrl?, loginPrompt?, loginUsername, loginPasswordSecretId, sessionPolicy = "reuseProfile" }` (required for `browserSession`), `limit?` and `maxDepth?` (integers ≥ 1), `includePathsGlobs?`, `excludePathsGlobs?` (each a path like `/docs/**`, no trailing `/`), `includeTags?`, `excludeTags?`, `allowSubdomains = false` (not with `browserSession`), `crawlEntireDomain = false`, `onlyMainContent?`, `parsers?` | `POST /:id/sync` or `schedule` |
| `uploads` | none | upload files, then `POST /:id/user-uploads/index`. `POST /:id/sync` also starts the same `uploads-indexing` job; with no files uploaded it ends `completed` with `documentCount` 0 |
| `confluence` | `authenticatorId`, `spaces` (≥1) | sync |
| `slack` | `authenticatorId`, `channelIds` (≥1) | sync |
| `hubspot` | `authenticatorId`, `mode: "ticket-as-article" \| "raw-transcript"` | sync |
| `generic` | `providerKey` (from `/providers`), `config` (JSON object, stored encrypted; reads return `hasConfig`) | sync |
| `model-builtin` | `provider: "openai" \| "gemini" \| "anthropic"`, `fileIds` (≥1) | none — the model provider retrieves. RAG and visibility settings are ignored |
| `custom` | none | none. Creating one needs the `worknet-admin` permission (403 otherwise) |

On a `generic` PUT, `sourceSettings` is required (400 otherwise). Omit `config` to keep the stored one; changing `providerKey` without a new `config` is 400.

### Website knowledge source (schema-validated)

```json
{
  "name": "Product docs",
  "llmDescription": "Product documentation: setup, billing and troubleshooting.",
  "sourceType": "website-crawl",
  "sourceSettings": {
    "startUrl": "https://www.example.com/docs",
    "limit": 200,
    "includePathsGlobs": ["/docs/**"]
  }
}
```

The 201 response carries the generated `visibilityVariants[0].id`. Then `POST /knowledge-sources/<id>/sync`.

**PUT for a source:** send `sourceType`, `name`, `sourceSettings`, `visibilityVariants` (with the existing ids — new ids break every agent that references the old one) and every optional field you want to keep. A PUT that omits `sourceSettings` passes validation and removes the settings.

### Sync and waiting for completion

- A sync is an asynchronous job. `POST /:id/sync` returns at once with `started`, or `already_running` when a job for the source is already active. It does not return a job id. `sync` on `custom` or `model-builtin` is 400.
- Read progress from `GET /knowledge-sources/:id` → `latestExecution`: `status` is `queued`, `pending` or `running` while active, then `completed`, `partial` or `failed`. `result` holds `summary`, `itemsProcessed`, `expectedItems`, `failedItems`, `itemErrors` (≤50 `{ itemId, message }`); `error` holds `{ message, code? }` on failure. There is no `lastSync` field.
- **To wait:** note the time, call sync, then poll `GET /knowledge-sources/:id` every few seconds until `latestExecution` was created at or after that time and its `status` is terminal. Right after the call, `latestExecution` may still be the previous run.
- `documentCount` is what is indexed now. It moves while a sync runs. A `completed` status alone does not prove content arrived: check `documentCount` > 0, or `result.itemsProcessed`.
- **Before a sync completes**, the agent's knowledge search returns nothing from the source (or only the previous run's content). The agent is not told the source is still being indexed: its search tool succeeds with an empty document list, so the agent answers as if the content did not exist (observed with an empty `uploads` source). Content indexed later reaches an already-open chat on its next search, without a reload (observed). Do not test answers that depend on a source until `status` is `completed` (or `partial` with acceptable `failedItems`), and use `POST /:id/synthesize` to check a real query returns matches.

### Delete blockers

An agent variant whose `knowledgeSourceRefs` names the source. Delete removes vectors, the data collection and uploaded files; those clean-ups are best effort and a failure is only logged.

## Data bags: `/data-bags`

A data bag is a typed record store an agent can read and write during a conversation. Records outlive the conversation until their TTL ends.

### Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/data-bags` | list without soft-deleted bags (`?includeDeleted=true` adds them); items add `usedByAgentsCount` |
| GET | `/data-bags/:id` | `{ data }` |
| POST | `/data-bags` | 201 `{ data, indexes }` — indexes are built on create |
| PATCH | `/data-bags/:id` | merge of `name`, `description`, `valueSchema`, `ttlDays`, `usageVariants`, `clearTtl: true`. **Omitting `usageVariants` replaces them with a new default variant**: always resend them with their ids. `?dryRun=true` simulates. A schema change that existing records violate is 400 `{ ok: false, code, violations }` |
| DELETE | `/data-bags/:id` | soft delete; 409 while an agent references it |
| DELETE | `/data-bags/:id/hard` | only after a soft delete and 7 days |
| GET / POST | `/data-bags/:id/indexes`, `/indexes/apply` | read / re-apply indexes |
| GET | `/data-bags/:id/records` | paginated `{ recordId, value, system }`; partition filters `partitionUser`, `partitionDevice`, `partitionThread`, `partitionAgent`, `partitionInvokerType` + `partitionInvokerId` |
| GET | `/data-bags/:id/records/export` | all records |
| POST | `/data-bags/:id/records` | `{ value, partition? }` upsert; 201 inserted, 200 replaced. On a partitioned bag `partition` is required (400 `BagPartitionRequiredError`) |
| POST | `/data-bags/:id/records/delete-by-id` | `{ recordId }` |
| POST | `/data-bags/:id/records/import-preview`, `/import-commit` | bulk import; commit is 409 when the schema changed since the preview |

### Bag fields

| Field | Type | Notes |
|---|---|---|
| `_id` | `^[a-z][a-zA-Z0-9]{0,49}$`, optional on create | Derived from `name` when omitted. A taken id or name is 409 |
| `name` | 1–100 | Unique per tenant |
| `description` | ≤2000 | Used in the tool description when the variant has no `llmDescription` |
| `valueSchema.properties[]` | `{ name (^[a-z][a-zA-Z0-9]{0,49}$), description?, type, required, indexed, unique, primary }`, ≥1, unique names | `type` is `{ kind: "text" \| "integer" \| "decimal" \| "boolean" \| "date" \| "blob" }` or `{ kind: "list", itemType }`. `unique` needs `indexed`; `primary` needs `required`. Every flag is required in the body |
| `ttlDays` | positive int | Records expire this many days after their last write |
| `usageVariants[]` | ≥1, unique `id` | Default: one variant with a generated id, read as tool, write off |
| `schemaVersion`, `createdBy`, `lastWriteAt`, `deletedAt` | server-written | |

`primary` properties are the write-time dedup key: a write with the same primary values (within the variant's partition) replaces that record, and a bag with no primary property only ever inserts. A record's handle is its `recordId`.

### Usage variants: how an agent uses the bag

| Field | Values | Effect |
|---|---|---|
| `id`, `name` | your own | An agent attaches `{ _id: <bag id>, variant: <variant id> }` |
| `read` | `{ enabled = false, mode: "memory" \| "tool" }` | `memory`: up to 50 latest records in scope are loaded into the context every turn. `tool`: a read tool `bag__read__<bag id>` the agent calls on demand, returning up to 50 latest matching records |
| `write` | `{ enabled = false, mode: "asyncMemory" \| "syncMemory" \| "tool" }` | `tool` and `syncMemory`: a write tool `bag__write__<bag id>` taking `{ records: [...] }` (`syncMemory` also tells the agent to update the bag during the turn). `asyncMemory`: no tool; a writer updates the bag after the turn |
| `partitionKey` | subset of `user`, `device`, `thread`, `agent`, `invoker` | Scopes this variant's reads and writes. When a checked axis has no value in the conversation (`user` in an anonymous chat), the variant is skipped for that run |
| `llmDescription` | ≤2000 | Added to the tool and memory descriptions |
| `llmName` | `^[a-z][a-z0-9_]*$` | **Not used for tool naming** — tool ids are always `bag__read__<id>` / `bag__write__<id>` |

A variant id that does not exist on the bag, or a deleted bag, silently gives the agent no bag tools for that ref.

### Data bag (schema-validated)

```json
{
  "name": "Visitor Preferences",
  "description": "What each signed-in visitor told us they care about.",
  "valueSchema": {
    "properties": [
      { "name": "topic", "description": "Product area the visitor cares about", "type": { "kind": "text" }, "required": true, "indexed": true, "unique": false, "primary": true },
      { "name": "level", "description": "Self-reported experience, 1 to 5", "type": { "kind": "integer" }, "required": false, "indexed": false, "unique": false, "primary": false }
    ]
  },
  "ttlDays": 90,
  "usageVariants": [
    {
      "id": "default",
      "name": "default",
      "read": { "enabled": true, "mode": "memory" },
      "write": { "enabled": true, "mode": "tool" },
      "partitionKey": ["user"],
      "llmDescription": "Topics this visitor said they care about."
    }
  ]
}
```

Attach it as `dataBagRefs: [{ "_id": "visitorPreferences", "variant": "default" }]` (the id derived from the name; read it from the 201 response).

## When a change reaches a running agent

| You change | Takes effect |
|---|---|
| Tool, MCP server (PUT), knowledge source, skill, prompt (new version) | Next turn of every agent that references it **directly**. The server clears those agents' cached configuration after the write; clearing is best effort, and a missed clear lives up to 10 minutes |
| `POST /mcp-servers/:id/discover` | **Not cleared.** Newly discovered tools reach agents when their cached configuration expires, up to 10 minutes. To apply them now, PUT the server (unchanged is enough) after discovering |
| Authenticator, secret value | Next tool call, crawl or handoff that resolves it (read at call time) |
| Data bag definition or usage variant | Within about 60 seconds: each server process caches a bag's definition for 60 s, and the admin write clears only its own process's copy. Records are read live |
| Knowledge source content | When its sync or indexing job completes |
| `ragConfig` retrieval fields | Next search; `sliceSize` / `overlapPercent` only after re-indexing |

## Build order for a campaign agent's capabilities

1. A human creates any **secret** (`/secrets`) and any **OAuth authenticator**; you create token, basic, client-credentials or JWT **authenticators** that reference the secret keys.
2. Create **tools**, **MCP servers** and **knowledge sources** that reference those authenticators. Run `discover` on remote MCP servers, `sync` or upload-and-index on knowledge sources, and wait for a terminal `latestExecution`.
3. Create **data bags**, **skills** and **prompts**.
4. Read back each id you need (tool and MCP server `_id`, knowledge-source visibility variant `id`, data-bag usage variant `id`) and put them on the agent's `abVariants[]` ([/build-api/agents-and-widgets](agents-and-widgets.md)).
5. Test with a real widget turn; for knowledge sources, check `POST /knowledge-sources/:id/synthesize` first.
