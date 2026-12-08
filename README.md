# Product Engineering Starter v2 (PES v2)

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

**Governed, evidence-driven product engineering for human teams and AI coding agents.**

PES is an open-source governance approach for turning an approved **Product Requirements Document (PRD)** and **Technical Requirements Document (TRD)** into a traceable, secure, cost-controlled product. **PES v2** carries that governance model forward and adds native *Ratchet Execution*, persistent product graph memory, task-specific context, graph-aware gates, and exact-commit certification.

> **Current scope:** This repository implements the **PES v2 governance and evaluation engine**. It is **not yet feature-parity with the original [PES v1 starter](https://github.com/ksazid/product-engineering-starter)**. Product intake, deterministic proposal planning and gated slice lifecycle commands are now available in v2. The v2 read-only dashboard is now included; release orchestration, real-product outcome benchmarking, fully integrated app scaffolding and external security tooling are **not yet feature-complete**. See [Feature availability](#feature-availability-pes-v1-vs-v2) and [Migration](#migration-and-adoption). Do not replace v1 in an active project until parity and outcome benchmarks are demonstrated.

**P0 intake, planning and slice commands:** PRD/TRD validation, deterministic proposal generation, one-at-a-time slice activation and gated lifecycle transitions have been implemented. [Get started](docs/P0-PRODUCT-DELIVERY.md). These commands create no approvals, dates or evidence. The v2 read-only dashboard and optional deployment/scaffold/knowledge helpers are also included; full operational parity is not yet demonstrated.

**New parity batch (VS-08 through VS-12):** Deployment advisor, release/rollback evidence checks, deterministic security triage, a minimal optional Next.js/.NET/PostgreSQL starter, and local knowledge export/diagnostics have been added. All are **opt-in** and do not authorize deployment or substitute for production security review. [Feature guide](docs/NEXT-FIVE-SLICES.md).

## At a glance

- **Governance first:** approved scope, typed human decisions, implementation permissions, vertical slices, protected paths, deterministic checks and release boundaries.
- **Evidence, not agent confidence:** each important change links an objective to artifacts, evidence, evaluation and its revision history.
- **Small, recoverable iterations:** evaluate one motivated change; keep verified improvements, otherwise revise or revert; retain failed attempts.
- **Bounded memory:** retrieve a relevant, ranked context neighborhood, not an unbounded chat transcript.
- **Exact-SHA certification:** bind a reviewed candidate, evidence, gate decision, human approval and the precise Git commit.
- **Cost-controlled by default:** Lite mode, versioned JSON storage, one worker, no mandatory graph database and no automatic agent swarm.

**Best for:** engineers building dependable AI-assisted delivery workflows, teams requiring audit trails and human approvals, and maintainers experimenting with quality/cost controls for coding agents.

### Contents

- [How the system works](#how-the-system-works)
- [Feature availability: PES v1 vs v2](#feature-availability-pes-v1-vs-v2)
- [Install and quick start](#install-and-quick-start)
- [Governance, approval and lifecycle](#governance-approval-and-lifecycle)
- [Ratchet, graph memory and context](#ratchet-graph-memory-and-context)
- [Certification and measured multi-agent work](#certification-and-measured-multi-agent-work)
- [Modes, risk and cost](#modes-risk-and-cost)
- [Original PES workflows and integrations](#original-pes-workflows-and-integrations)
- [Architecture and repository layout](#architecture-and-repository-layout)
- [Implementation status and migration](#implementation-status-and-migration)
- [Commands and contributing](#commands-and-contributing)

## How the system works

### Original PES product-delivery lifecycle (v1)

The full product-starter workflow is provided by [PES v1](https://github.com/ksazid/product-engineering-starter):

```text
Approved PRD + TRD + design baseline
  → product / technical / security intake and conflict checks
  → source-linked requirements and traceability
  → roadmap → milestones → epics → bounded vertical slices
  → typed scope / policy decisions and human approvals
  → activate one slice and build a focused context pack
  → Superpowers-assisted planning, TDD, implementation and review
  → deterministic preflight and risk-triggered specialist review
  → exact-SHA certification and human certification approval
  → release contract, rollback readiness and human release approval
  → deploy / verify → observe → validate outcomes
```

This is the **PES methodology**; it is **not** a claim that the v2 repository currently has every v1 planner, UI, command or deployment tool.

### PES v2 engine lifecycle (implemented here)

```text
Objective + approved scope + budgets
  → ranked bounded context from versioned product graph
  → plan and make one motivated change
  → deterministic evaluation
  → keep / revise / revert and record attempts
  → append artifacts, evidence, evaluations and provenance
  → graph-aware lifecycle and approval gates
  → human-approved certification bound to exact Git SHA
  → separately authorised release / production enablement

Optional after measured proof:
  one-worker baseline → isolated multi-worker assessment
  → benchmark and budget gate → explicit human enablement
```

The **five planes** separate responsibilities:

| Plane | Responsibility |
| --- | --- |
| Control | Objectives, authorised scope, approvals, permissions, plans, budgets and stop rules |
| Execution | Tool calls, worktree/repository actions, tests and optional isolated workers |
| Artifact | Versioned plans, diffs, results, metrics, screenshots and other evidence |
| Graph | Durable links between objectives, decisions, claims, sources, tasks, artifacts, runs, evaluations and commits |
| Evaluation | Deterministic checks first; specialist/model or human review only when justified |

PES v2 does not replace Git, product documents, ADRs, tests or release records with graph memory. The graph explains **why** an artifact exists and **what evidence** supports it. [Detailed design](docs/PES-V2-DESIGN.md).

## Feature availability: PES v1 vs v2

The original PES README described an entire product starter. The table maps **all its major capabilities** to the present v2 repository so contributors do not confuse inherited design principles with implemented CLI tools.

| Capability from PES v1 | Original PES v1 | PES v2 in this repository |
| --- | --- | --- |
| PRD/TRD intake, section/conflict checks | Included: `product:intake` | **Design authority retained; v1 intake CLI not ported** |
| Source-linked requirements, roadmap, milestones, epics, slice generation | Included: planning scripts and templates | **Implemented: source-hashed requirements, undated milestone/epic proposals and stable proposed slices** |
| Architecture, design, security baseline and default web stack | Starter files, plugins and conventions | **Optional minimal starter generator; not a production-ready app** |
| Typed scope/policy/implementation/certification/release/production approvals | Governance lifecycle and decisions | **Implemented in gate/certification policies** |
| Vertical slice lifecycle, permission levels and protected paths | Workflow scripts and repository policies | **Implemented: one-slice activation, gated status transitions and policy validation** |
| Risk, owner, release, rollback and post-release contracts | Delivery and release files | **Release/rollback evidence validators added; no deployment orchestration** |
| Loop Engineering, budgets, run history, stop conditions | v1 loop state/config | **Native Ratchet Execution and durable run lineage** |
| Focused active-slice context | v1 generated context packs | **Ranked, versioned, graph-aware context with content hashing** |
| Evidence and exact-SHA controls | v1 certification workflow | **Graph-linked, hash-bound certification bundles implemented** |
| Human-controlled merge, release and production enablement | Required | **Required; agents cannot self-authorise these actions** |
| Read-only delivery dashboard and computed alerts | `dashboard:build` / `dashboard:serve` | **Implemented: static read-only dashboard from v2 state** |
| Lite / Standard / Enterprise operating modes | Progressive delivery modes | **Configuration and risk policy; default Lite** |
| Risk-triggered delivery/specialist graph | Optional v1 orchestrated review paths | **Gate triggers and measured multi-agent assessment; no v1 orchestration CLI** |
| Deployment topology/cost advisor | `deployment:advise` | **Implemented: heuristic non-provisioning advisor** |
| NotebookLM, MemPalace, Caveman integrations | Optional v1 adapters | **Local export/diagnostics only; no remote integrations** |
| Superpowers and UI design skill orchestration | v1 development conventions | **External tools; not included or invoked by v2 automatically** |
| Durable product graph and immutable supersession | Not native in v1 | **New in v2** |
| Measured isolated multi-agent optimisation | Limited optional review topology | **Assessment implemented; execution disabled in default Lite mode** |

**Rule:** A tool listed as **v1 only** must be run from the [v1 repository](https://github.com/ksazid/product-engineering-starter), not copied into a v2 shell session. V2 compatibility and outcome validation are ongoing.

## Install and quick start

For the new approved-document workflow, see [P0 Product Delivery](docs/P0-PRODUCT-DELIVERY.md). Start with the draft templates in `product/PRD.md` and `product/TRD.md`, then run `npm run product:intake`, `npm run planning:generate` and `npm run planning:validate`. These commands do not invent scope or approve proposed slices.


### Prerequisites for this repository

- **Node.js 24+**, npm and Git.
- No graph database, paid LLM subscription, Docker, .NET runtime or sub-agent framework is necessary to run **v2's current engine tests and CLI**.
- For the **full v1 product starter**, the original README additionally recommends Git 2.40+, .NET SDK 10.x, Docker Compose v2 and a supported coding-agent harness for [Superpowers](https://github.com/obra/superpowers).

```bash
git clone https://github.com/ksazid/product-engineering-starter-v2.git
cd product-engineering-starter-v2
npm install
npm run preflight
npm run graph:validate
```

`npm run preflight` validates repository policy/data and runs the Node.js tests. CI runs it on pushes and pull requests.

### Try the v2 engine

**1. Inspect the graph and build bounded context** around the existing example objective `OBJ-007`:

```bash
npm run graph:validate
npm run graph:memory -- current OBJ-006
npm run graph:memory -- lineage OBJ-006
npm run context:build -- OBJ-007
```

The context builder ranks relevant nodes, prefers verified and current information, includes material contradictions and returns a context hash. To compare a later build with a previous hash:

```bash
npm run context:build -- OBJ-007 --prior-hash <previous-context-hash>
```

**2. Evaluate one measurable improvement** (higher is better in this example):

```bash
npm run ratchet:evaluate -- 80 85 higher
```

A rejected change returns a non-success exit code; retention/reversion and durable attempt history are implemented in the Ratchet engine, with their contracts and tests in [VS-02](docs/VS-02-RATCHET-ENGINE.md).

**3. Evaluate a lifecycle gate** with real slice, approvals, evidence and context input:

```bash
npm run gate:evaluate -- certification path/to/gate-input.json
```

This is an **illustrative path**, not a bundled fixture. Because `delivery/current-slice.json` defaults to no active slice, you must supply suitable gate-input JSON or configure an active slice. Missing approval, stale context, insufficient linked evidence, forbidden permissions and applicable delivery-graph triggers can block the transition. See [VS-05](docs/VS-05-PES-GATE-INTEGRATION.md).

**4. Build a human-approved certification candidate** using your own valid input files:

```bash
npm run cert -- candidate certification-input.json
npm run cert -- finalize candidate.json approval.json <exact-commit-sha>
npm run cert -- verify certified.json <exact-commit-sha>
npm run cert -- store certified.json
```

The example filenames are **inputs you must prepare**, not existing repository fixtures. Candidate creation checks the allowed gate, current graph context, required evidence/evaluation and risk policy; finalisation requires a **human** approval matching the candidate hash and exact SHA. See [VS-06](docs/VS-06-CERTIFICATION.md).

### Configuration and source of truth

| File / directory | Purpose |
| --- | --- |
| `.engineering/pes-v2.json` | Mode, budgets, context, Ratchet, graph, gates, certification and multi-agent posture |
| `delivery/governance.json` | Approval types, lifecycle states, permissions and human-only actions |
| `delivery/gates.json` | Lifecycle checks, evidence thresholds, protected paths and delivery-graph triggers |
| `delivery/certification-policy.json` | Exact-SHA candidate and final approval requirements |
| `delivery/multi-agent-policy.json` | Isolation, benchmark thresholds and risk restrictions |
| `delivery/current-slice.json` | Optional current slice (none configured by default) |
| `state/graph.json` | Versioned JSON graph with nodes, edges and provenance |
| `state/ratchet-runs.json` | Ratchet execution history |
| `state/certifications.json` | Verified certification bundles |
| `state/execution-benchmarks.json` | Recorded multi-agent benchmark decisions |

These files are developer-facing policy/state, not an editable web dashboard.

## Governance, approval and lifecycle

PES distinguishes **scope**, **policy**, **implementation**, **certification**, **release**, and **production-enable** approvals. Agents may produce plans and evidence, but must not fabricate approvals or approve their own merge, security-risk acceptance, release or production deployment.

The canonical slice lifecycle inherited from PES is:

```text
proposed → discovery → decision-pending → approved
→ ready-for-implementation → implementing → testing
→ certification → certified → release-pending
→ released → observed → validated
```

Exception states: `blocked`, `rejected`, `deferred`, `superseded`, `rolled-back`.

Implementation permissions are explicit:

```text
specification-only → contracts-only → runtime-disabled
→ runtime-enabled → production-enabled
```

Gate checks include lifecycle order, approval requirements, current bounded context, evidence linked to the active objective, context freshness, risk-sensitive evidence floors, unresolved contradictions, protected paths and delivery-graph readiness. An allowed gate result is **not** permission to certify or deploy automatically.

### Human / coding-agent responsibility boundary

| PES governance | Coding agent or implementation methodology |
| --- | --- |
| Product/technical authority and source-linked requirements | Clarify and implement a scoped feature |
| Slice lifecycle, approved decisions and policy | Plan tasks, use worktrees, write tests and debug |
| Permission levels, protected paths and risk triggers | Produce diffs, tests, metrics and review evidence |
| Gate checks, certification and exact SHA | Supply verifiable artifacts; no certification authority |
| Release, rollback and production approval | No autonomous merge or production-release authority |

The **original PES v1** uses [Superpowers](https://github.com/obra/superpowers) as its default implementation methodology. V2 does not bundle or install Superpowers.

## Ratchet, graph memory and context

### Ratchet Execution (native Loop Engineering)

```text
inspect → propose a bounded change → apply → evaluate
  → keep if measured improvement / revise or revert otherwise
  → publish artifacts, failed attempts and lineage
  → stop at evidence, approval or budget limits
```

The evaluator must be meaningful and documented; an LLM's assertion that an output is better is not sufficient. Run history is recoverable, prior failures remain accessible, and graph publication records why a result was accepted. [Ratchet documentation](docs/VS-02-RATCHET-ENGINE.md).

### Durable graph memory

Graph records typed objects such as objectives, tasks, decisions, claims, sources, artifacts, evidence, evaluations, agent runs, versions, commits and metrics. It is **append-oriented**, provenance-bearing and rejects conflicting in-place rewrites. Corrections use **supersession** so historical decisions remain auditable.

```bash
npm run graph:memory -- current OBJ-006
npm run graph:memory -- lineage OBJ-006
npm run graph:memory -- provenance OBJ-006
```

Product graph memory is **not** the same as a delivery graph:

- **Product graph:** persistent facts, relationships, decisions, evidence and lineage.
- **Delivery graph:** optional orchestration of specialist workers/reviewers during execution, historically provided by PES v1.

### Bounded context

Instead of sending every prior conversation to an agent, v2 retrieves the relevant graph neighborhood, ranks verified/recent material, follows supersession, retains important contradictions and caps hops, nodes and tokens. A context hash supports detecting unchanged inputs. [Context Builder](docs/VS-04-CONTEXT-BUILDER.md).

## Certification and measured multi-agent work

### Exact-SHA certification

```text
objective → eligible slice and gate
→ bounded context + hash
→ linked artifacts + evidence + evaluations
→ candidate bound to exact commit SHA + candidate hash
→ human certification approval matching both hashes
→ verify → immutable certificate → append-only store
```

Default linked-evidence minimum: **low risk: 1; medium: 2; high: 3**. Certification also requires a linked artifact and evaluation, accepted graph state and no blocking unresolved risk. A later unrelated graph revision does not silently rewrite past certification. [Certification design](docs/VS-06-CERTIFICATION.md).

### Measured multi-agent assessment (off by default)

This repository implements dependency-wave planning, isolated-worker and reducer requirements, concurrent-write conflict checks, resource estimates, quality/failure/cost guardrails and append-only benchmark decisions. It **does not automatically start multiple coding agents**.

```bash
npm run multi-agent -- assess plan.json benchmark.json
npm run multi-agent -- record plan.json benchmark.json BENCH-001
```

Supply your own plan/benchmark JSON. Assessment requires repeatable single-worker vs multi-worker evidence and can report **eligible**, **activation-ready** and **authorised** separately. A benchmark-ready plan is **not** permission to run it: Lite mode has `multiAgent.enabled = false`, `maxSubAgents = 0` and `maxConcurrentWorkers = 1`.

Current policy requires isolated tasks, a reducer and no unsafe concurrent writes; blocks high-risk work by default; and rejects quality or failure-rate regressions even when parallel runs are faster. See [VS-07](docs/VS-07-MEASURED-MULTI-AGENT.md).

## Modes, risk and cost

PES keeps the original progressive operating model, with the cheapest safe architecture by default:

| Mode | Best for | Execution / review posture |
| --- | --- | --- |
| **Lite (default)** | Solo developers, MVPs, low-risk changes | One worker; deterministic gates; Ratchet when measurable; no sub-agents |
| **Standard** | Growing products and cross-module work | May justify a specialist or independent review with approval and budget |
| **Enterprise** | High-risk, regulated or multi-team delivery | Richer evidence and optional specialist orchestration only when available, justified and approved |

In **PES v1**, Standard offered a bounded router → implementer → reviewer graph; Enterprise offered a router → selected specialists → integrator → independent reviewer flow. Those were **optional, risk-triggered v1 delivery graphs**, not the same thing as v2's graph memory or its multi-agent assessment CLI.

Common risk signals: authentication/authorisation, payments, sensitive data, uploads/webhooks, migrations, public APIs, major architecture or cross-module changes, repeated failures and production release candidates. V2 gates also inspect policy-protected paths.

### Cost controls and stop conditions

- Versioned JSON storage before adding a graph database.
- One worker before parallel workers; deterministic checks before model-backed review.
- Focused context; avoid replaying full histories and repeating unchanged work.
- Explicit caps for model/tool calls, tokens, cost, retries, runtime, graph writes and concurrency.
- Stop for missing human approvals, insufficient evidence, contradictions, protected-surface violations, exhausted budgets or repeated failures without new information.
- Compare accepted-output quality, rework, regressions, recovery, cost, latency, evidence coverage and post-release defects—not agent activity.

More agents are justified only by measured outcomes that do not introduce unacceptable regressions. [Cost and quality guardrails](docs/COST-QUALITY-GUARDRAILS.md).

## Original PES workflows and integrations

These capabilities originated in the original [PES v1 starter](https://github.com/ksazid/product-engineering-starter). Some are now ported into v2 as described below; others remain v1-only. Use the actual v2 `package.json` command inventory rather than assuming v1 parity.

### Product intake and large-requirements planning (v1 methodology, partially ported to v2)

V1 starts with `product/PRD.md`, `product/TRD.md`, `product/DESIGN.md` and `product/GLOSSARY.md`. It validates source authority, flags unresolved conflicts and then creates source-linked requirements and manageable delivery slices:

```text
Product → Release → Milestone → Epic → Vertical Slice
→ Focused Context → Implementation Plan → Task
```

Plan broadly, detail the next milestone and execute **only** the approved active slice. The v1 commands are `product:intake`, `planning:generate`, `planning:validate`, `engineering:advise` and `slice:activate` / `slice:transition` / `slice:validate`.

### Read-only delivery dashboard (v2 implemented)

The original PES generates a static dashboard showing slice lifecycle, approvals, pending decisions, blockers, gate progress, certification, release/rollback and computed action notifications. Its dashboard is **read-only**, has no separate editing authority, and uses repository delivery files as the source of truth.

PES v2 now provides `npm run dashboard:check`, `npm run dashboard:build` and `npm run dashboard:serve`. Open `http://127.0.0.1:4173`. The v2 CI publishes a static `pes-v2-dashboard` artifact. [Dashboard guide](dashboard/README.md).

### Default product stack and security (optional v2 example starter)

- **Web:** Next.js + TypeScript.
- **API:** ASP.NET Core.
- **Data:** PostgreSQL + EF Core; OpenAPI contracts.
- **Testing:** xUnit and Playwright.
- **Local delivery:** Docker Compose and GitHub Actions.

V1 guidance includes secret/dependency scanning, authorization tests, security headers, protected paths and optionally risk-triggered Codex Security for authentication, payments, uploads, webhooks, persistence and release candidates. V2 supplies **governance controls**, an opt-in example scaffold and narrow security triage, not a production-configured application or comprehensive security audit.

### Deployment and release planning (v2 advisory and evidence validation)

V1's `deployment:advise` compares a single provider, split deployment or an advisor-recommended topology based on runtime, cost, traffic, regions, recovery and operational complexity. It does **not** provision infrastructure. The governed release sequence is:

```text
certified SHA → database readiness/migrations → API health
→ frontend deployment → end-to-end smoke tests
→ human production approval → observation
```

PES v2 supplies a non-provisioning deployment advisor and release/rollback contract validators. They are **not autonomous deployment commands**. See [five-slice guide](docs/NEXT-FIVE-SLICES.md).

### Optional knowledge, memory, brevity and UI tooling (local v2 helpers available)

| Integration | Purpose in PES v1 |
| --- | --- |
| **NotebookLM** (`knowledge:export`) | Curated onboarding / Q&A export; Git remains authoritative |
| **MemPalace** (`memory:doctor`) | Optional local-first historical memory verified against current Git sources |
| **Caveman Lite** (`optimize:context`) | Guarded brevity for routine summaries, not PRDs, security findings or release evidence |
| **Superpowers** | Implementation planning, TDD, debugging, review and branch completion |
| **Taste Skill, UI UX Pro Max, Impeccable, Emil Design Engineering, Ponytail** | Design baseline, accessible flows, bounded visual polish, purposeful motion and maintainable frontend work |

V1 also has architecture/security reviews, local skills and a risk-triggered delivery-graph check (`delivery-graph:check`). V2 adds local knowledge export, optional MemPalace detection and safe compression preview. It does not embed or contact the external providers.

The original project's deliberate exclusions still guide both versions: no default Kubernetes, microservice generation, event-sourcing mandate, generic repositories, uncontrolled swarms, mandatory hosting provider, automatic merges or production deployments.

## Architecture and repository layout

```text
product-engineering-starter-v2/
├── .engineering/pes-v2.json       # mode, budgets, permissions, engine configuration
├── product/                       # PRD/TRD templates; status Draft by default
├── planning/                      # unapproved generated plan and roadmap
├── dashboard/                     # read-only HTML, CSS, JS and generated JSON
├── delivery/                      # governance, gate and certification policies
├── state/                         # versioned graph, attempts, certifications, benchmarks
├── src/                           # Ratchet, context, graph, gate, certification, multi-agent engines
├── scripts/                       # Node.js CLIs for the implemented engine
├── test/                          # Node.js tests
├── docs/                          # design, slice specifications, migration and guardrails
├── .github/workflows/ci.yml       # preflight on push and PR
├── AGENTS.md                      # explicit human/agent authority boundaries
├── CONTRIBUTING.md
└── LICENSE                        # Apache License 2.0
```

This repository is a **Node.js governance engine**. PES v2 now includes `product/`, `planning/`, `dashboard/`, `deployment/`, `security/` and optional generators. The original PES v1 also contains larger `apps/`, `plugins/` and additional scaffolds/integrations that have **not all been migrated into v2**.

## Implementation status and migration

| Slice | Status | What is present |
| --- | --- | --- |
| VS-01 Foundation | Implemented | Core model, budgets, invariants, validation and CI |
| VS-02 Ratchet Engine | Implemented | Bounded attempts, evaluator contracts, reversibility and recovery |
| VS-03 Graph Memory | Implemented | Append-oriented provenance, supersession, persistence and lineage |
| VS-04 Context Builder | Implemented | Ranking, verification/recency, contradiction handling and hashing |
| VS-05 PES Gates | Implemented | Lifecycle, human approvals, risk, protected paths and evidence checks |
| VS-06 Certification | Implemented | Hash-bound exact-SHA candidates, human approval and immutable records |
| VS-07 Measured Multi-Agent | Assessment implemented; **off by default** | Isolation/dependency analysis, benchmark decisions and budget vetoes |

**Core-engine implementation is not the same as product-starter feature parity or production-readiness proof.** Next: evaluate real projects against the v1 single-worker baseline using accepted-output quality, rework, regressions, latency and total cost. [Implementation plan](docs/IMPLEMENTATION-PLAN.md).

### Migration and adoption

1. **Keep PES v1** as the operational product-starter baseline while essential v1 workflows remain unported.
2. Review [Migration from PES v1](docs/MIGRATION-FROM-V1.md) and list which intake/planning/dashboard/release features your project actually uses.
3. Validate v2 in an isolated project/worktree; run `npm run preflight` and compare equivalent governed tasks against v1.
4. Introduce Ratchet, bounded context and graph lineage only where their outcomes are demonstrably better.
5. Preserve source authority, typed human approvals, audit history, release/rollback controls and exact-SHA certification throughout.
6. Treat multi-agent optimisation as a separate benchmarked, explicitly authorised decision—not a migration prerequisite.

## Commands and contributing

These are the **implemented v2 scripts** from this repository's `package.json`:

| Command | Purpose |
| --- | --- |
| `npm test` | Node.js test suite |
| `npm run dashboard:check` | Validate snapshot rendering without writing |
| `npm run dashboard:build` | Generate static read-only dashboard data |
| `npm run dashboard:serve` | Serve local dashboard at 127.0.0.1:4173 |
| `npm run deployment:advise` | Non-provisioning frontend/API/Postgres provider-fit advisor |
| `npm run release:check -- <contract.json>` | Validate evidence for certified human-approved release |
| `npm run rollback:check -- <contract.json>` | Validate recorded recovery evidence |
| `npm run security:classify -- <paths...>` | Risk-triggered path classification |
| `npm run security:scan -- <paths...>` | Limited local secret-pattern scanner |
| `npm run starter:generate -- --output <dir> [--dry-run]` | Minimal optional Next.js/.NET/Postgres example |
| `npm run knowledge:preview` / `npm run knowledge:export` | Curated local documentation manifest/export |
| `npm run memory:doctor` / `npm run optimize:context` | Optional tool status and safe preview |

| `npm run preflight` | Configuration/governance validation plus tests |
| `npm run pes:validate` | Validate v2 policies, data and invariants |
| `npm run graph:validate` | Validate graph-memory data/provenance |
| `npm run context:build -- OBJ-007` | Build a ranked task context |
| `npm run ratchet:evaluate -- 80 85 higher` | Evaluate a measurable keep/revert decision |
| `npm run ratchet:fixture` | Exercise the Ratchet fixture |
| `npm run graph:memory -- current OBJ-006` | Resolve a node's current version |
| `npm run graph:memory -- lineage OBJ-006` | Inspect provenance and history |
| `npm run gate:evaluate -- certification path/to/gate-input.json` | Evaluate a guarded lifecycle transition |
| `npm run cert -- candidate certification-input.json` | Build a certification candidate |
| `npm run cert -- finalize candidate.json approval.json <exact-commit-sha>` | Finalize with matching human approval |
| `npm run cert -- verify certified.json [exact-commit-sha]` | Verify a certification bundle |
| `npm run cert -- store certified.json` | Store a verified bundle |
| `npm run multi-agent -- assess plan.json benchmark.json` | Assess, but do not activate, parallel execution |

For fuller options see the CLI source under [`scripts/`](scripts/), the numbered [design documentation](docs/PES-V2-DESIGN.md), and [`AGENTS.md`](AGENTS.md).

### Contributions and security

Issues, documentation, tests, reproducible bugs and focused improvements are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md). Propose governed changes in small reviewable slices, include evidence, and do not commit secrets or expose sensitive security details in public issues. Contributions do **not** confer approval, certification, merge or release authority.

### Licensing

**PES v2:** [Apache License 2.0](LICENSE), with its patent and attribution terms. **PES v1:** separately licensed under [MIT](https://github.com/ksazid/product-engineering-starter/blob/main/LICENSE). Do not conflate the two licences, or assume all v1 assets and third-party integrations are bundled here.

---
Inspired by the original [Product Engineering Starter](https://github.com/ksazid/product-engineering-starter). The v1 README is a reference for its existing product-starter workflows; the current repository and its tests define what PES v2 actually implements.
