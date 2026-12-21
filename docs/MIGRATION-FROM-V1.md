# Migration from PES v1

PES v2 evolves PES v1 rather than replacing source authority. It absorbs Loop Engineering into Ratchet execution and adds provenance-aware graph memory, ranked context, gate checks and hash-bound certification.

| Capability | PES v2 |
| --- | --- |
| PRD/TRD intake, source-linked requirements and proposals | Implemented; deterministic plan freshness; approved source required |
| One active slice and governance | Implemented; signed transitions at approval boundaries; no automatic scope/permission grants |
| DESIGN, GLOSSARY, security and ADR/PR/slice templates | Restored |
| Specialist skills and Superpowers guidance | Restored local routing; external tools separately installed |
| Advisory profile, delivery status and risk-triggered delivery-graph check | Restored; no autonomous orchestration |
| Read-only dashboard and CI artifact | Implemented |
| GitHub intake, preflight, secret scanning and exact-SHA certification/release gates | Implemented workflows; configure branch and environment protections independently |
| Release / recovery evidence and approval verification | Implemented validators and release records; operational recovery/deployment not automated |
| Deployment recommendation, minimal app example, optional local knowledge/memory/brevity tools | Implemented, opt-in and advisory |
| Actual product outcome benchmark | Initial Kairo source-path comparison and NoorPath synthetic integration test; full controlled trial pending |
| External security tools, full production application integration, provider rollout, real agent execution | Not bundled or automatically performed |

## Adoption steps
1. Keep the existing authoritative PRD/TRD, design baseline, glossary, typed decisions, approvals, gate history and exact release evidence. Do not silently convert old approval claims to independently verified decisions.
2. Copy product sources into a separate v2 workspace. Review generated proposals and map accepted objectives/IDs; do not overwrite governed v1 state with a proposed plan.
3. Configure independent approval signing outside the agent workspace and protected GitHub environments. Older v2 certificates can be structurally reviewed but need independently verified, current approval for strict certification/release. There is intentionally no implicit migration of trust.
4. Run preflight, [approval setup](APPROVALS-AND-RELEASE.md) and an isolated product trial. Use [engineering workflow](ENGINEERING-WORKFLOW.md) and [benchmark plan](PARITY-BENCHMARK.md).
5. Introduce Ratchet, graph lineage and focused context where evidence shows improved outcomes. Keep autonomous merge/deploy disabled and multi-agent work off unless benchmarked and approved.

Unlike PES1's `certify` preflight alias, v2's `certify -- <bundle.json>` verifies a signed exact-HEAD certificate. `preflight` remains the general verification command. General feature parity does not establish production readiness; keep PES1 as the operational fallback until the controlled adoption trial passes.
