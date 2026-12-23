# Build with the Worknet API

> Reference that comes with the Worknet Campaigns plugin. In this plugin every call goes through the Worknet
> connection, signed in as the user: never ask for, read or send a token or a key yourself.

These pages are for an **AI agent** (or a developer) who builds Worknet campaigns and their supporting configuration through the existing admin HTTP API. They need no access to Worknet's source code or admin app screens. They describe the API as it works today. Proposed features are not described as existing.

## What you can build

- **Campaigns** shown inside a customer's web app through the Worknet widget. There are five types: an `announcement` card, a `reactive` tip triggered by visitor behaviour, a `checklist` of guided tasks, a `bulletin` of dated updates, and `hotspots` pinned to page elements.
- **Flows**: step-by-step guidance that the widget's AI agent walks a visitor through, with a card per step and conditions that finish a step.
- **Layouts**, **themes** and **segments** (named visitor lists) that shape and target campaigns.
- The **widget chat app** that delivers campaigns, and the **agent** that runs them, with its **model**, **instructions**, **tools**, **MCP servers**, **knowledge sources**, **data bags**, **skills** and **prompts**.

## How the records fit together

```
widget chat app ──authVariants[].agentId──▶ agent ──abVariants[]──▶ model, prompts, skills,
      │                                                            tools, MCP servers (─▶ authenticator ─▶ secret),
      │                                                            knowledge sources, data bags
      └──campaigns.campaignIds[]──▶ campaign ──segmentIds[]──▶ segment ◀── visitor
                                       ├──opening.*.layoutId / themeId──▶ layout / theme
                                       ├──checklist rows / flow actions──▶ flow ──steps[]──▶ step cards
                                       └──(bulletin) ◀──campaignIds[]── bulletin entry
```

The one fact to hold onto: **a campaign has no agent.** The chat app picks one agent per visitor, through the auth variant the visitor matches. That agent runs the campaigns the chat app delivers to that visitor. On campaign turns, the platform adds its own campaign instructions and tools to it.

## Read only what you need

| Your task | Read |
|---|---|
| Any request: auth, envelopes, errors, PUT semantics, pagination, deletion order | [API conventions](api-conventions.md) — always |
| Build, test, fix or remove a campaign end to end | [Build procedures](procedures.md) |
| Campaign, flow, layout, segment, visitor and bulletin fields | [Campaigns](campaigns.md) |
| The agent, the model, the widget chat app, key aliases, embedding the widget | [Agents and widgets](agents-and-widgets.md) |
| Tools, MCP servers, authenticators, secrets, knowledge sources, data bags, skills, prompts | [Agent capabilities](agent-capabilities.md) — only when the agent needs them |
| Behaviour across records, safety rules, known product issues | [Rules and pitfalls](rules-and-pitfalls.md) — before you change anything you did not create |

The OpenAPI document at `{API_BASE}/v2/admin/docs/openapi.json` carries most request and response schemas, and is the place to read large shapes such as campaigns and agents. It is not complete. Some write routes declare no body, DELETE routes do not declare their `409`, and a few responses have no schema. The list is in [API conventions → OpenAPI document](api-conventions.md#openapi-document). These pages add what the schemas cannot express: defaults, cross-record checks, runtime behaviour and order.

## Access prerequisites

- **Base URL:** `{API_BASE}/v2/admin`. Worknet provides `{API_BASE}` for your deployment, together with `{WIDGET_SCRIPT_URL}`, the widget script that test and customer pages load. These pages do not list deployment addresses.
- **Sign-in:** the user signs in to the Worknet connection once. The tenant is taken from that sign-in.
- **A test page and a browser** to see a campaign render. The admin API configures the records described here and exposes some results: visitor campaign progress, chat transcripts and the audit log. Delivery itself happens only when the widget loads in a browser, and some results are not exposed (see the next section).

## Current limitations

These are **gaps today**, not planned features you can use:

- No dedicated machine-to-machine sign-in for builders. Every path acts as a signed-in user with their Auth0 token, including the [admin MCP endpoint](api-conventions.md#admin-mcp-endpoint), which is in the code but not yet served on every deployment.
- No draft, publish, rollback, validate-all or all-or-nothing save. A save takes effect without any publish step. Campaign and chat-app changes reach the next page load. Agent changes reach the next chat turn. Knowledge-source content changes only after a sync. See [propagation](rules-and-pitfalls.md#propagation-and-timing). A failed multi-step build leaves the earlier records in place.
- No server-side ownership or production write protection. The [safety boundaries](rules-and-pitfalls.md#safety-boundaries) are rules you follow yourself.
- No admin route for server logs, campaign delivery events, the reason a campaign did not show, or flow progress. You observe through visitor progress, chat transcripts and the audit log ([testing](procedures.md#test-with-an-eligible-visitor)).
- No dedicated "simplified widget" type. A test widget is an ordinary `widget` chat app.

## How these pages were verified

Three levels of evidence are used, and they are not interchangeable:

- **Code inspection:** the statement was read in the route, schema or runtime code. This is the default for unlabelled statements.
- **Schema-validated:** an example body was parsed by the same schema its route uses. Passing proves only that the body has the right shape. A route can still refuse it, for example on a missing reference or a layout that doesn't fit.
- **Live verification:** none. **No call on these pages has been executed against a deployment.**

Statements that could not be settled from code are marked **Unverified**. Missing capabilities are marked **Gap**.
