# Jerry Product department (default)

Jerry Product is the default product-delivery router inside PES v2. Only the
Product department is added by default. Marketing, Sales, Customer Success,
Finance and Operations are not added, enabled or routed by this profile.

## Flow

```text
PRD + TRD
  -> Jerry Product router (Lite, one worker)
  -> approved vertical slice
  -> trigger check
       -> routine: single worker + deterministic checks
       -> risky/complex/truth-sensitive: Architect -> Senior Engineer -> Independent QA
  -> PES gates, evidence and exact-SHA certification
  -> human approval, release and fresh proof
  -> structured verdict + consumption ledger
```

The builder never signs independent QA. Repair attempts stop at two, then the
slice checkpoints with unresolved issues explicit. PES lifecycle, approvals,
certification, release and rollback rules are unchanged. Agents cannot approve
scope, policy, certification, release or production enablement. Multi-agent
execution remains off by default and still requires benchmark evidence plus
explicit human approval.

## Trigger modules

At most one module is added per stage, and only when its trigger is present. Router output assigns each module to intake, architecture, implementation, independent-QA or memory stage:

| Module | Trigger |
| --- | --- |
| Grill/spec | Ambiguous scope or truth-sensitive decisions |
| Blast-radius | High-risk or cross-module change |
| Superpowers TDD/debug | Complex implementation or debugging plus explicit opt-in; optional, separately installed |
| Browser QA | User-facing flow: happy, empty, wrong and mobile paths |
| Wiki lint | Stale or contradictory knowledge, provenance gaps |

No external repository code is bundled by this profile. Module output is
evidence for PES gates; it never grants approval.

## Structured verdict and consumption

Every Jerry Product slice report records verdict first, implemented scope,
flow, changed files, independent QA, missing/partial items and the next human
decision. The consumption ledger records elapsed time, tool calls, estimated
input/output size and spend. Estimates must be labelled as estimates when exact
provider usage is unavailable.

## Executed routing and verdict checks

```bash
npm run jerry:route -- signals.json
npm run jerry:verdict -- report.json
```

`jerry:route` validates the closed Product-only config and returns Lite or
elite-triggered routing without starting execution or granting approval.
`jerry:verdict` validates verdict enum, field types and the numeric consumption
ledger. `pes:validate` also validates the Jerry Product config on every run.
