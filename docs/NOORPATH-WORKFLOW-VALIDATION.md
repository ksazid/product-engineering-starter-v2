# NoorPath source-grounded end-to-end validation (CI simulation)

This acceptance scenario tests **PES v2 workflow integration**, not NoorPath's deployed software or real-world Umrah booking. Domain scope is based on the public [NoorPath README](https://github.com/ksazid/NoorPath/blob/main/README.md): package inclusions, exclusions, operator identity, provisional travel information and instalment clarity.

The source repository also describes unresolved pre-pilot operator verification, legal, payment, document-security and operational prerequisites. **NoorPath's actual PRD/TRD, real-world approvals, credentials, payment transactions, API, database or production users are used here.**

## What CI runs

`npm run workflow:validate` executes the same in-process PES v2 engines, using isolated sample data:

1. Build **fictional CI-only PRD/TRD documents** with `Status: Approved` solely to exercise the parser.
2. Run deterministic intake and proposal planning for two source-linked requirements and undated slices.
3. Activate a single read-only package-disclosure slice; check that a lifecycle jump is denied.
4. Execute seven deterministic assertions against an isolated package formatter; Ratchet records an unsuccessful attempt and a kept improvement.
5. Append objective-linked test evidence to temporary graph memory and derive bounded hashed context.
6. Traverse lifecycle gates with **simulated approvals**; verify that absent approvals and stale context block advancement.
7. Construct and verify an exact-SHA certification using **only synthetic actorType fields**, reject a fake agent final approval and an incorrect SHA, and store the result in a temporary location.
8. Build the read-only dashboard snapshot and validate recorded statuses.
9. Validate a **structurally complete but deliberately non-authorized** release contract, then reject a contract lacking release approvals.
10. Stop at `release-pending`. Never merge, deploy, promote release, accept a payment or create real certification records.

Output is a JSON summary that explicitly reports:
`simulatedApprovalsOnly: true`, `realNoorPathPipelineValidated: false` and `releaseAuthorized: false`.

## What this does not prove

- NoorPath production APIs, PostgreSQL, actual user journeys, source builds or infrastructure work correctly.
- Any real project owner granted product, policy, certification or release approval.
- Test evidence represents independently audited results or a legal/compliant Umrah pilot.
- The release validator's structurally complete sample contract is independently authorized to deploy.

## Reproducibility

`npm run workflow:validate` is deterministic apart from transient in-memory test timestamps, creates no real external objects and writes certification only to a deleted temporary directory. `npm run preflight` runs it along with the full unit suite; GitHub CI uploads an ordinary log and dashboard artifact.

**Next, for a genuine cross-repository trial:** obtain explicitly approved NoorPath PRD/TRD, use a separate sandbox/branch and representative operator-free test data, run real source builds and domain integration tests, capture verifiable human approvals through an external ledger, and compare defect/rework/latency/cost outcomes against PES v1. Do not start a financial or customer data pilot from this simulation.
