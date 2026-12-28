# Product Engineering Starter (PES v2)

Build products with AI coding agents without losing control of requirements, quality, cost or releases.

PES is an open-source **governance starter**, not another application framework or autonomous coding agent. Start with an approved product and technical specification, work on one slice at a time, prove the result, and let humans decide what ships.

## How it works

```text
PRD + TRD → plan → approved slice → build & test
          → evidence & certification → human-approved release → observe
```

| PES does | Your coding agent does |
| --- | --- |
| Validates scope, dependencies, risk and approvals | Plans and implements the approved slice |
| Supplies focused context and tracks evidence | Writes tests, debugs and improves code |
| Checks quality, budgets and exact commit SHA | Uses relevant tools and skills |
| Enforces release boundaries | Stops for human decisions |

## Architecture

![PES v2 architecture](docs/assets/pes2-architecture.svg)

See [architecture diagram and five planes](docs/ARCHITECTURE.md).

## Why v2?

- **Ratchet:** make a small, reversible change; keep it only if evidence shows improvement.
- **Graph memory:** link requirements, decisions, code, tests and failed attempts across sessions.
- **Focused context:** retrieve relevant, verified information instead of replaying entire histories.
- **Governed delivery:** typed approvals, protected paths, deterministic checks and exact-SHA certification.
- **Cost control:** one worker by default; specialists and multi-agent work only when justified, benchmarked and approved.
- **Jerry Product by default:** Product-department router in Lite mode; one worker for routine slices, Architect → Senior Engineer → Independent QA only when risk, complexity, truth-sensitivity or repeated failure triggers them. Builder never signs own QA. Other Jerry departments are not added.
- **Trigger-only modules:** grill/spec for ambiguous scope, blast-radius for high-risk changes, optional Superpowers TDD/debug, browser QA for user-facing flows, and wiki lint for stale/provenance gaps. Maximum one added module per stage; no external repo code is bundled.
- **Structured verdict + consumption ledger:** every slice reports verdict first, implemented scope, flow, changed files, independent QA, missing/partial items, next human decision, elapsed/tool calls/estimated tokens/spend. Estimates are labelled when exact provider usage is unavailable.
- **Easy local flow:** under an approved scope, local/shadow slices do not need human approval for every slice. Batch locally, checkpoint with counts/verdict, and ask once per round. Human approval remains required for scope/policy change, certification/release, push/merge/deploy/publish/send/spend/price, real data, schema/CI/provider changes, or exceeding attempts/budget.
- **Read-only dashboard:** see active work, gates, blockers, approvals, certification and release/recovery history in one place.

## Get started

Requires **Git** and **Node.js 24+**. No API key, graph database or cloud account is required for the local governance engine.

```bash
git clone https://github.com/ksazid/product-engineering-starter-v2.git
cd product-engineering-starter-v2
npm run preflight
```

1. Describe your product in [PRD](product/PRD.md) and its technical design in [TRD](product/TRD.md). Complete the optional [design baseline](product/DESIGN.md) and [glossary](product/GLOSSARY.md).
2. Resolve open decisions and have the responsible humans approve the source documents.
3. Generate an unapproved roadmap and vertical slices:

```bash
npm run product:intake
npm run planning:generate
npm run planning:validate
```

4. Review the plan, link an accepted objective, activate a slice and proceed through the governed lifecycle. Follow the [product delivery guide](docs/P0-PRODUCT-DELIVERY.md) for the exact commands and approval requirements.
5. Check progress whenever you need:

```bash
npm run engineering:advise
npm run jerry:route -- signals.json
npm run jerry:verdict -- report.json
npm run delivery:status
npm run dashboard:build
npm run dashboard:serve
```

Dashboard: http://127.0.0.1:4173. Repository state is authoritative.

## Pick the right level

| Mode | Best for |
| --- | --- |
| **Lite (default)** | Solo developers, MVPs and routine work: one worker, deterministic checks |
| **Standard** | Cross-module work: bounded specialist review when risk justifies it |
| **Enterprise** | Higher-risk work: independent review and measured optional orchestration |

Use the [engineering advisor and delivery graph](docs/ENGINEERING-WORKFLOW.md). PES never activates extra agents or changes budgets automatically.

## Optional application starter and integrations

Generate a minimal **Next.js / TypeScript + ASP.NET Core (.NET 10) + PostgreSQL** example:

```bash
npm run starter:generate -- --output examples/my-product --dry-run
```

Remove `--dry-run` to create the example. It is not production-ready or a fully integrated application. Confirm dependency versions, secrets, EF Core/OpenAPI, authorization, xUnit/Playwright tests and Docker/hosting readiness for your product.

PES works with separately installed [Superpowers](https://github.com/obra/superpowers), UI and security skills, and optional NotebookLM, MemPalace and Caveman-style context tools. These are not bundled, mandatory, or automatically invoked. See [integration routing](docs/ENGINEERING-WORKFLOW.md).

## Human control and release

Agents cannot approve scope, accept security risk, certify changes, merge or deploy. Production requires verified human approvals, an exact Git SHA, a recovery plan, completed release evidence and operational verification. Deployment is one exact approval after QA PASS + deploy summary, then fresh proof; local slice work is batched to avoid approval fatigue.

Use [signed approval setup](docs/APPROVALS-AND-RELEASE.md) to configure an independently managed trust key and ledger. Without it, approval-sensitive mutable commands and certification/release gates fail closed. Local simulation and structural checks do not prove real human authorization.

GitHub workflows provide intake, preflight, security, certification and release checks. PES does **not** provision infrastructure or push production releases automatically. Configure protected environments and your own deployment adapter.

## Where to go next

- [Architecture diagram](docs/ARCHITECTURE.md)
- [Jerry Product department](docs/JERRY-PRODUCT.md)
- [Workflow and command reference](docs/ENGINEERING-WORKFLOW.md)
- [Approval, certification and release setup](docs/APPROVALS-AND-RELEASE.md)
- [Architecture and design rationale](docs/PES-V2-DESIGN.md)
- [Migration from PES v1 and feature parity](docs/MIGRATION-FROM-V1.md)
- [Benchmarks and real-product validation limits](docs/PARITY-BENCHMARK.md)
- [Agent rules](AGENTS.md) · [Contributing](CONTRIBUTING.md)

PES v2 is a stronger governance engine with restored starter workflows, not a proof of production readiness. Use a sandbox and compare real product outcomes before replacing PES v1 in an active project.

**License:** [Apache 2.0](LICENSE). Original PES v1 [MIT templates](third-party/NOTICE.md) retain their attribution.
