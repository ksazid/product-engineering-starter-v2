# Optional operating-evidence packet: development, QA and departments

Use this reusable, **shadow/read-only** helper to prepare one evidence packet for a corrective batch. It is not a second approval or test runner. The existing Ratchet, graph, signed ledger, lifecycle and exact-SHA certification remain authoritative. No default capability, profile, workflow, provider or budget changes.

## 1. Capture live failures once

Start with the approved objective and slice. Capture every known live defect in the batch as an immutable evidence reference, exact observed release SHA, actual outcome and expected behavior. Declare the inventory in `liveFailureIds`; create one regression record per ID. If none were observed, use an empty live inventory; genuine fixture cases can still be recorded. An empty regression inventory alone does not satisfy the configured evidence floor. For work without regression evidence, use the existing PES evaluation route instead. Make a deterministic, sanitized offline fixture for the reproduced failure, note the repo-relative test and fixture paths and replay command, and record the fixture's SHA-256 digest. If several files are required, use a fixture manifest that binds their hashes and have the actual test verify them.

On the same fixture and rubric, capture a baseline failure and candidate pass at their exact commits, each with its own evidence ID. Record a nonempty `rubricId` on the regression and on both results; all three IDs must match. A new fixture is useful evidence but does not replace a still-failing live result; record `sourceKind: fixture` when the source was simulated. Retain the immutable historical failure and failed attempts using existing PES graph and Ratchet. Keep unfixable or unrepeatable failures visible and the packet incomplete; do not silently erase them. The checker verifies the declared IDs/paths and fixture bytes, not whether the declared failure inventory includes every real failure.

## 2. Bound the work

Copy [the template](../delivery/templates/operating-evidence.json) into the product's local evidence area (do not put private customer data or credentials in Git). Declare the existing PES-shaped budget, no larger than the project's configured ceiling, before work. The shadow helper accepts only a zero-dollar financial budget; it cannot grant spending. Record **actual** usage for all dimensions, not estimates or default zero values. Record a stop condition and IDs of reused unchanged evidence; use existing context hashing, Ratchet and append-only graph state to deduplicate. Review the projected next action against remaining budget before executing it; stop on exhausted relevant limits, missing approvals, no new information or repeated failure. The helper is after-the-fact evidence validation, not a runtime spending meter or enforcement gate. Its structural evidence-floor count includes only distinct nonempty source, baseline and candidate evidence references from complete regression rows (not reuse hints or takeover artifacts). Duplicate references count once; an unsatisfied declared floor blocks review readiness. These are claimed references, not verified evidence; the helper explicitly reports `independentEvidenceVerified: false`, and the existing PES graph and independent QA must authenticate the evidence and its objective links.

## 3. Department takeover stays pending

Define one workflow with measurable outcome, acceptance criteria and expected evidence. Run in shadow under an approved scope first. The independent reviewer records Pass/Fail/Partial, reviewer identity, evidence ID and exact candidate SHA; a builder may not review their own packet. A recorded pass is not authentication of that reviewer. A separate human approval using the existing appropriate signed scope/policy decision is required before enabling any new departmental autonomy. Do not mark the department taken over merely because this helper passes. Development and QA first; repeat per department rather than activating every agent at once.

## 4. Review the packet

From the repository root:

```bash
npm run operating-evidence:check -- path/to/filled-packet.json
```

The deliberately incomplete template will report blockers until filled. Exit 0 means the supplied packet is structurally complete for independent review, 1 means missing/contradictory/over-budget data, and 2 means invalid invocation or JSON. The checker reads the project budget and verifies referenced local test/fixture paths and fixture bytes. It does not execute commands, verify test logs, attest that evidence IDs exist or are graph-linked, check release health, authenticate reviewers, certify a candidate, unlock a department or approve deployment. Submit evidence through existing PES graph/gates and the independent review path; keep all existing approval and release boundaries unchanged. Compare the candidate against the same offline regression set before requesting one release. Keep fresh live proof and its own acceptance criteria separate.
