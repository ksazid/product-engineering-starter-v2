# PES v2 engineering workflow and reference

Start from PRD, TRD, DESIGN and GLOSSARY; link user requirements to reviewed milestones, epics, vertical slices and accepted Objective nodes. Detail only the next milestone; execute one approved slice at a time. Review risk, owner, dependencies, acceptance criteria, allowed/protected paths and required evidence using the templates. Product and technical sources stay authoritative even when context is retrieved from memory.

## Lifecycle
```text
proposed → discovery → decision-pending → approved → ready-for-implementation
→ implementing → testing → certification → certified → release-pending
→ released → observed → validated
```
Exception states include blocked, rejected, deferred, superseded and rolled-back. Implementation permissions: specification-only, contracts-only, runtime-disabled, runtime-enabled, production-enabled. Scope, policy, implementation, certification, release and production-enable are distinct approvals. See [independent verification](APPROVALS-AND-RELEASE.md).

## Jerry Product default

Jerry Product routes every slice in Lite mode by default. Only the Product
department is included; Marketing, Sales, Customer Success, Finance and
Operations are excluded from this profile. Risk, cross-module impact,
complexity, truth-sensitivity or repeated failure triggers Architect, Senior
Engineer and Independent QA. Trigger modules and reporting rules are defined
in [Jerry Product](JERRY-PRODUCT.md).

## Risk, review and delivery graph
Lite is default. Standard permits a single specialist and one review cycle; Enterprise may select up to three from researcher, architect, security, data, builder, with at most two review cycles; actual configured budgets may be lower. `engineering:advise` recommends upgrades based on scale, failure and risk. `delivery-graph:check` produces an advisory topology for the active slice, never starts agents. Optionally supply JSON with `paths`, `specialists`, `reviewCycles`. Review signals such as auth, payments, sensitive data, migrations, public APIs, cross-module changes, failures and release candidates. Add specialists only when approved and budgets permit. Parallel execution requires the separate multi-agent assessment and approval.

Graph memory records durable provenance; a delivery graph is worker routing, not memory. Deterministic checks first, one bounded context pack, isolate parallel writes, reuse unchanged nodes, cap model/tool calls, tokens, cost, retries, runtime, graph writes and concurrency. Stop on contradictions, missing approvals/evidence, protected-path violations, exhausted budget or repeated failures without new information. See [cost guardrails](COST-QUALITY-GUARDRAILS.md), [Ratchet](VS-02-RATCHET-ENGINE.md), [graph](VS-03-GRAPH-MEMORY.md), [context](VS-04-CONTEXT-BUILDER.md) and [multi-agent](VS-07-MEASURED-MULTI-AGENT.md).

## Skill routing and integrations
Local `.agents/skills/` routes intake, planning, architecture/security review, implementation, test/CI triage, UI, evidence and release verification. Install only relevant external skills in a supported harness.
- Superpowers: planning, worktrees, TDD, debugging, implementation and code review; no scope, approval, release or production authority.
- Taste: marketing/editorial and explicitly approved redesigns. UI UX Pro Max: workflow accessibility/responsive states. Impeccable: bounded polish. Emil: purposeful motion. Ponytail: maintainable frontend implementation. Approved design always wins.
- NotebookLM: review curated local knowledge exports prior to any upload. MemPalace: optional local-memory health check; verify retrieval against Git. Caveman-style optimization: safe compression preview for routine summaries, never loss of approval/evidence. No external service is contacted by these helpers.
- Codex Security or another independent security reviewer: triggered when risk justifies; not automatically invoked. Local patterns are narrow triage; GitHub secret scanning is a baseline, not complete dependency, vulnerability, authorization or SAST coverage.

## Deployment and application starter
Advisor recommends an appropriate single/split deployment based on runtime fit, Postgres, budget, previews, background work and provider requirements. Results are heuristics, not live pricing or validated compatibility; review region, networking, data residency, backup/restore and cost. No mandatory provider. The optional generator emits a minimal Next.js / .NET / Postgres Compose example; production authorization, migration, API health, frontend and smoke testing are product-specific. See [five-slice guide](NEXT-FIVE-SLICES.md) and [release guide](APPROVALS-AND-RELEASE.md).

## Repository layout
- `product/`, `planning/`, `templates/`: source docs and generated proposals.
- `delivery/`, `.engineering/`: lifecycle, gate/certification policies and budgets.
- `state/`, `src/`: persistent versioned graph, attempts, certifications, benchmark records and engine.
- `scripts/`, `test/`: Node CLI and regression tests.
- `dashboard/`, `deployment/`, `security/`, `.agents/`, `.github/`: read-only UI, advisory helpers, security docs, local skills and workflows.

## Main commands

| Command | Purpose |
| --- | --- |
| `npm run test` | Deterministic unit/integration suite |
| `npm run pes:validate` | Validate configuration, policies and persistent state |
| `npm run preflight` | Combined validation and tests |
| `npm run context:build` | Build ranked bounded context for objective ID |
| `npm run ratchet:evaluate` | Evaluate measurable keep/revert |
| `npm run ratchet:fixture` | Run isolated Ratchet fixture |
| `npm run graph:memory` | Query or update graph lineage |
| `npm run graph:validate` | Validate graph provenance |
| `npm run gate:evaluate` | Structural gate preview |
| `npm run cert` | Build / finalize / verify / store certification |
| `npm run multi-agent` | Assess/record comparative benchmark; does not execute |
| `npm run product:intake` | Check approved PRD/TRD |
| `npm run planning:generate` | Generate proposed plan |
| `npm run planning:validate` | Verify proposal matches source |
| `npm run slice:activate` | Activate one proposed slice with accepted objective |
| `npm run slice:transition` | Advance one state after gates and signed approvals |
| `npm run slice:status` | Read active slice |
| `npm run slice:validate` | Validate active slice |
| `npm run dashboard:build` | Build static dashboard |
| `npm run dashboard:check` | Validate read-only dashboard |
| `npm run dashboard:serve` | Serve dashboard locally |
| `npm run deployment:advise` | Review deployment fit |
| `npm run release:check` | Structural release evidence check |
| `npm run rollback:check` | Structural rollback evidence check |
| `npm run security:classify` | Identify risky paths |
| `npm run security:scan` | Narrow secret pattern scan |
| `npm run starter:generate` | Generate optional application example |
| `npm run knowledge:preview` | Preview curated sources |
| `npm run knowledge:export` | Export local source manifest |
| `npm run memory:doctor` | Check optional memory tool |
| `npm run optimize:context` | Preview safe context compression |
| `npm run workflow:validate` | NoorPath CI-only integration simulation |
| `npm run governance:validate` | Compatibility alias for PES validation |
| `npm run delivery:status` | Summarize delivery state |
| `npm run engineering:advise` | Evidence-based engineering advice |
| `npm run profile:show` | Show active policy and budget |
| `npm run delivery-graph:check` | Advisory bounded specialist topology |
| `npm run jerry:route` | Jerry Product Lite/elite routing, no execution or approval |
| `npm run jerry:verdict` | Validate structured verdict and consumption ledger |
| `npm run approval:ledger` | Verify externally signed ledger or calculate subject hash |
| `npm run release:verify-approvals` | Verify exact-SHA release plan and signed approvals |
| `npm run certify` | Strict verified exact-SHA certificate gate |
| `npm run release:record` | Record verified completed release evidence |
| `npm run rollback:record` | Record independently approved recovery evidence |
| `npm run benchmark:parity` | Offline PES1 vs PES2 path-triage comparison |

Use `npm test` as shorthand. CLI arguments and examples are in the linked guides.

## Deliberate exclusions
No default Kubernetes, microservice generation, event sourcing, generic repositories, mandatory graph DB, uncontrolled agent swarms, mandatory hosting provider or automatic merge/release/deployment. PES can govern a product without prescribing its implementation framework.

See also [optional operating-evidence packets](OPERATING-EVIDENCE.md) for recording recurrent defects, bounded shadow work and proposed department takeover evidence without changing the existing gates.
