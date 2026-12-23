# Rules and pitfalls

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

The API schemas describe one record at a time. This page covers the behaviour that comes from how records combine. Each statement here was verified against the current code unless it is marked **Unverified** or **Gap**. Entity detail lives on the linked pages.

## Safety boundaries

These rules are yours to follow. **The API does not enforce them today.** A tenant-admin token can change or delete any record in the tenant.

- **Change only records you created in this session, or records the user names explicitly.** Keep a list of the ids you created and treat everything else as read-only. Nothing in a record shows who created it: names, prefixes and tags are not ownership.
- **Never modify a widget that may be live.** A chat app with `production: true`, or one that any key alias points at, may be embedded on a customer site. A save to it, a campaign attached to it, or a reset of its `allowedSiteGlobs` takes effect for real visitors on their next page load. `production` is only a label. It does not lock anything ([production marking](agents-and-widgets.md#production-marking-production-production-usage)).
- **Reference shared records, don't edit them.** Layouts, themes, segments, models, tools and knowledge sources that something else already uses can be referenced without changing them. Their owner can still change them later, and that change reaches your campaign too. To change one yourself, create a copy. `GET /production-usage` lists everything reachable from production records.
- **Build and test on a new, dedicated `widget` chat app.** Embed it only on a test page. There is no separate test or draft mode. A save applies to every page that embeds the widget, from that page's next load, or from the agent's next turn for agent changes.
- **Never handle secret values.** A person enters them. You refer to a secret by its id.

## Targeting and eligibility

- A campaign reaches a visitor only through a `widget` chat app that lists it in `campaigns.campaignIds` and supports the visitor's kind. The two kinds are `anonymousVisitors.supported` for a device and `identifiedVisitors.supported` for a signed-in user. **Both are off by default**, so a new widget delivers no campaigns to anyone.
- Identified visitors get a record automatically only when `identifiedVisitors.autoAdd` is true. Otherwise the visitor must already exist (`POST /campaign-visitors`).
- `segmentIds` on a campaign: **omitted or `[]` means everyone.** With ids, membership in **any one** of the segments qualifies. Segments are fixed lists of visitors with no rule language. Membership lives on the visitor (`PUT /campaign-visitors/{id}`, or the bulk endpoint) or comes from the chat app's `autoAttachSegmentIds` when a visitor is created.
- Page globs: omitted means every page. Exclude beats include. **Sending `[]` is a 400**: omit the key instead. The same goes for an empty `limits` object.
- Dates: a date-only `endAt` means the end of that day in **UTC**. `null` is rejected.
- Order in `campaignIds` is priority, and only the first 50 are considered on a page load.
- Only `completed` retires a campaign for a visitor. A dismiss is soft: the campaign can come back within its `limits` and the chat app's throttle.

Details: [eligibility at runtime](campaigns.md#eligibility-at-runtime).

## Widget configuration versus campaign configuration

| Decided on the chat app (`/chat-apps`) | Decided on the campaign (`/campaigns`) |
|---|---|
| Which campaigns run, and their priority (`campaigns.campaignIds`) | What is shown (`opening`), who sees it (`segmentIds`), where (page globs), when (`startAt`/`endAt`), how often (`limits`) |
| Which visitor kinds get campaigns, and auto-attached segments | Type-specific behaviour (`behavior`, `triggers`, rules) |
| Cross-campaign throttle (`campaigns.delivery`), unless a campaign sets `ignoreThrottle` | Flows used by checklist rows and `flow` actions |
| **Which agent runs everything** (`authVariants[].agentId`) | — a campaign has **no agent field** |
| Allowed origins, window, launcher, theme (`themeConfig.themeId`) | Layout and theme per card (`layoutId`, `themeId`) |

A campaign's page globs limit **the campaign**, not the widget. The chat launcher appears on every page that embeds the widget, for every visitor its auth variants match. To keep the assistant itself off some pages, leave the embed off those pages, or use a separate widget.

**Unverified:** how a chat app's `themeConfig.themeId` combines with a campaign's or flow's own `themeId` when both are set. Set the theme on the campaign card if the look matters.

## Agent behaviour versus server enforcement

| The server enforces | Only the agent decides, guided by text |
|---|---|
| Eligibility gates, page globs, limits, throttle, cooldown (widget side) | Which flow to start, when, and which step comes next |
| `finishOn` conditions on a card (evaluated in the browser) | Whether a step is done when it has no `finishOn` |
| Recording `stepsDone` for the previous step when the agent draws a step by name (forward only) | Every flow status change: `completed`, `paused`, `abandoned`, resumed |
| Restricted page tools (no click, type or script) on campaign turns | `completeWhen` and `onAbandon`. These are passed to the agent and never enforced by the server |
| Step selectors checked against the page snapshot before a card is drawn | Answering the visitor's own questions, which take precedence over the campaign |

So when a flow misbehaves, fix what the agent is told: the flow and step `llmDescription`, the card, and `finishOn`. Do not expect a server setting to force it. Platform-written campaign instructions are added to the agent on every campaign turn. Your agent's instructions should not repeat or contradict them ([writing instructions](procedures.md#write-the-campaign-agent-s-instructions)).

## Update semantics

- **A snapshot PUT is a full replacement.** This covers every `PUT /<prefix>/{id}` route that uses the snapshot rules. The list is in [Update method per entity](api-conventions.md#update-method-per-entity). Present keys are set. Missing optional keys are removed. Missing keys that have a default are reset to that default. Unknown keys are silently dropped, so a misspelled field name clears the real field. On these routes, GET, edit, then PUT the complete record.
- Some PUT bodies make every field optional (agents, skills, tools, campaign segments, roles, tags). On these, a small body passes validation and removes the required fields from the stored record ([known issues](#known-product-issues)).
- PATCH (authenticators, secrets, prompts, data bags, LLM models, workflows) merges the keys you send, with exceptions where the body schema fills in a default the route then writes. A prompt PATCH without `usages` clears them. A data bag PATCH without `usageVariants` replaces them. A workflow PATCH resets an omitted `version`, `env`, `maxDuration` or `concurrency`. A prompt PATCH that changes `content` adds a new version. Neither PUT nor PATCH checks for intervening edits: the last write wins.
- `type` cannot be changed on a campaign. A chat app PUT does not check it, so always send the stored `type`. `tags` never go in update bodies. Use `/entity-tags`.

## References and deletion

- Creates and updates check most references: a campaign's flows, segments, layouts and themes; a chat app's agents and auto-attach segments; an agent's tools, MCP servers, knowledge sources, skills, prompts, model and data bags. **They do not check:** a chat app's `campaignIds`, an agent's data bag `variant`, or the authenticator and secret ids referenced inside tools and MCP servers. A missing secret id is sent as the literal credential at call time.
- A delete that something still references answers **409 `EntityInUseError`**, with `dependents` (up to 50 per type) and `dependentsTotal`. Some deletes sweep instead of blocking. A campaign delete removes the campaign from bulletin entries and purges its show progress. A segment delete removes the membership from visitors. A visitor delete removes all of that visitor's progress.
- A `flow` action inside another **flow's** step does not block deleting the target flow. The dangling id is skipped at runtime.
- Delete in reverse build order. Full matrix: [reference integrity and deletion order](api-conventions.md#reference-integrity-and-deletion-order).

## Propagation and timing

| Change | When it takes effect |
|---|---|
| Campaign, flow, layout, theme | Widget: on the visitor's **next page load**. Agent: on its next turn, for campaigns already delivered to the page. Admin writes to these types clear the 600 s cache. If clearing fails, the old record can be served until the TTL runs out |
| Chat app `campaignIds` | Next page load. The campaign set is fixed for the life of a page (code-verified) |
| Other chat app fields | Next page load. An already-open page keeps the window, launcher and agent it loaded, and an open chat keeps working after its origin leaves `allowedSiteGlobs` (observed once on a local test stage, within 30 s); the next load enforces the change |
| Agent and its direct capabilities (tools, MCP servers, skills, prompts, knowledge sources) | Next chat turn. Cache clearing is best effort; if it fails, the old config can last up to 10 minutes |
| Remote MCP server tool discovery (`POST /mcp-servers/{id}/discover`) | Does **not** clear the agent cache. PUT the MCP server afterwards to apply the new tools at once |
| Data bag definition | Within about 60 s |
| Knowledge source content | Only after you call `POST /knowledge-sources/{id}/sync` **and** the job finishes. A new source does not sync on its own. Poll `GET /knowledge-sources/{id}` → `latestExecution` |
| Segment membership, visitor progress, bulletin entries | Read fresh on every page load |

## Visitor progress and repeat tests

- Show counts, cooldowns, completion and the 10-minute default focus gap all persist for each visitor. A second test with the same browser often shows nothing. That is correct behaviour, not a bug.
- Reset by deleting the visitor (`DELETE /campaign-visitors/{id}`, which removes all of their campaign and flow progress) or by using a new browser profile. There is no reset endpoint.
- Campaign progress can be read (`GET /campaign-visitors/{id}/progress`). **Gap:** flow and step progress cannot be read through the admin API. Use the chat transcript to see what the agent recorded.

## Known product issues

These are confirmed from the code and not fixed. They are listed here because they change the recommended procedure.

| Issue | Effect | Workaround |
|---|---|---|
| Agent PUT accepts a body without `abVariants` | The agent's variants are removed; `usages` and `version` reset | Always PUT the full agent record |
| Campaign segment PUT does not require `name` | `{}` removes the segment's name | Always send `name` |
| Tool PUT does not require `name` | The name is removed | Always PUT the full record |
| Data bag PATCH without `usageVariants` | Variants are replaced by a new default variant, and agents pointing at the old variant lose the bag | Always send the existing `usageVariants` with their ids |
| Workflow PATCH without `version`, `env`, `maxDuration` or `concurrency` | Each omitted field is reset to its default | Resend them from a fresh GET |
| Prompt PATCH without `usages` | The body schema fills in `usages: []` and the route writes it, so the prompt's usages are cleared | Always resend `usages` from a fresh GET |
| Knowledge source PUT with new `visibilityVariants` ids | Agents referencing the old variant ids break | Resend the existing variant ids |
| Bulletin entry PUT without `archivedAt` | An archived entry is un-archived | Resend `archivedAt` |
| Chat app `campaignIds` not checked on save | A wrong id is stored and silently skipped at page load | GET each campaign id before you attach it |
| Agent `dataBagRefs[].variant` not checked | The bag is skipped at runtime, with only a server-side warning | Copy the variant id from `GET /data-bags/{id}` |
| Some client errors answer 500 or 401 instead of 400 or 404 (key alias with a missing target, key alias type mismatch, a non-authorable tool type, a missing MCP authenticator, a disabled AI-improve endpoint) | Error status misleads | Read `code` and `message`, not only the status |
| Built-in campaign instructions say the agent cannot click or type, even when the agent has its own page-control server | A "do it for me" step may be refused | Do not design steps that need the agent to fill forms |
| `/api-keys` keys do not authenticate any chat app | Unusable for the chat API | Use a `type: "api"` key alias |
| Chat app PUT does not refuse a different `type` | A body of another type is validated against that type and replaces the record as that type (read from code, not run live) | Always send the stored `type` |

## Historical guidance that no longer applies

If you have seen earlier builder instructions for Worknet, these points have changed:

- **Access:** only through the Worknet connection, signed in by the user.
- **Ownership:** do not use name prefixes, teardown scripts or "edit anything in the tenant". Track the ids you created and delete only those.
- **Step limits:** the old "about 30 cards, keep flows to about 12 steps" rule is gone. The 40-step guard counts the model's steps since the visitor last acted, and each real answer from the visitor resets it. A flow holds at most 50 steps.
- **Step pages:** flow steps have a real `page: { url, globs? }` field. Use it instead of describing the page in prose.
- **Card drawing:** the server builds a by-name card from the stored step and drops invented selectors. Instructions no longer need rules about `from.aid` or selectors.
- **`campaign_client_update`** takes `campaignId`, `state` (`in_progress` or `completed`) and `reload`. There is no `rowOrder`.
