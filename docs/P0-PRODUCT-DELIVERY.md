# P0 product intake, planning and slice lifecycle

> Historical slice design. For current CLI authority, verification and deployment boundaries, use [engineering workflow](ENGINEERING-WORKFLOW.md) and [independent approvals](APPROVALS-AND-RELEASE.md).

This capability migrates the useful PES v1 PRD/TRD contract into PES v2's existing policy and graph-gated engine. **It does not invent requirements, approve scope or bypass the gate/certification system.**

## Workflow

1. Edit `product/PRD.md` and `product/TRD.md`. Both must explicitly contain `Status: Approved`, substantive required sections and `Open decisions: None` when resolved. In the PRD Functional requirements section, one line per requirement must follow `- REQ-DOMAIN-001: Description`.
2. Run `npm run product:intake`. Missing headings, draft status, placeholders, unresolved decisions, duplicate IDs and TRD references to unknown requirement IDs block intake. Missing explicit TRD references to otherwise valid requirements produce **warnings** for technical traceability review.
3. Run `npm run planning:generate` to generate `planning/plan.json` and `planning/ROADMAP.md`. Both are **unapproved proposals**, grouped by requirement domain into undated proposed milestones/epics and split into one slice per requirement, with stable IDs based on requirement identifiers. No dates, owners, acceptance criteria, risk or approval are fabricated. If the output differs from an existing plan, review it and add `--force` to explicitly regenerate.
4. Run `npm run planning:validate` to verify that the generated proposal still matches the approved documents. Editing PRD/TRD after generation invalidates the plan until regenerated.
5. Link a reviewed slice to a **pre-existing accepted Objective node in graph memory**, then activate it:

   `npm run slice:activate -- VS-ACC-001 --objective OBJ-001 --risk low`

   Activation starts at `proposed` / `specification-only`; it does not mark the slice approved. The current slice lives in `delivery/current-slice.json`. Only one active slice is supported.
6. Move through the canonical lifecycle one state at a time using `npm run slice:transition -- discovery` or `npm run slice:transition -- approved --input input.json`. The optional JSON is the same input shape accepted by `npm run gate:evaluate`: `approvals`, `context`, `evidenceIds`, `changedPaths` and `deliveryGraph`. The slice will only change when the existing PES v2 gate allows the transition. A **human scope approval** is additionally required at the `approved` boundary.
7. For `ready-for-implementation` and later, provide appropriately authorized approvals, current hashed bounded context, linked evidence and permitted implementation level as enforced by `delivery/gates.json`. The CLI intentionally offers no self-approval command or production deploy action.

## Guarantees and limits

- Document validation is deterministic; it does **not** make an LLM judgment of requirements quality, infer functional requirements from prose, or check real-world business feasibility.
- Planned epic IDs and slice IDs are deterministic proposals; grouping and feasibility must be reviewed.
- Existing approved plans are not silently rewritten; the `--force` flag only replaces **proposals**, never typed approvals.
- Generated plans must also exactly match the canonical proposal rebuilt from the approved PRD and TRD. Source-hash and canonical-content checks block stale or manually expanded scope.
- The active slice's Objective node must exist in graph memory with accepted status; the CLI does not invent graph nodes or evidence. To use a completely new product objective, add it through PES's governed graph-memory mechanism first.
- This P0 bridge does not add the PES v1 dashboard, web/API scaffold, deployment advisor or optional integrations.
- Production authorization, merge, certification and release remain human-governed.

## Quick commands

```bash
npm run product:intake
npm run planning:generate
npm run planning:validate
npm run slice:status
npm run slice:activate -- VS-ACC-001 --objective OBJ-001 --risk low
npm run slice:validate
npm run slice:transition -- discovery
npm run slice:transition -- approved --input path/to/gate-input.json
npm run preflight
```

See also [Migration](MIGRATION-FROM-V1.md), [Gates](VS-05-PES-GATE-INTEGRATION.md), and [Certification](VS-06-CERTIFICATION.md).
