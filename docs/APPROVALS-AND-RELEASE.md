# Independent approvals, certification and release

## Authority model

PES core functions validate the structure, scope and evidence of approvals; that does not authenticate a human. The isolated NoorPath scenario deliberately uses synthetic approvals. The mutable product-delivery CLI, strict certification and release-approval gates add verification against a short-lived, independently managed, Ed25519-signed approval ledger.

An authority (human-controlled approval system) must authenticate the approver, capture the decision and sign a fresh ledger snapshot **outside the agent workspace**. PES does not issue approvals, generate private keys in the repository or implement an identity provider. The operator must supply the independently obtained latest snapshot and trusted public key. Configure protected GitHub environments with required reviewers, trusted deployment branches and restricted variable/secret management; the workflow file alone does not establish these controls.

## Configure the verifier

Set these in your trusted operator session or protected environment:

- `PES_APPROVAL_PROJECT`: unique project identity.
- `PES_APPROVAL_PUBLIC_KEY_FILE`: absolute path to the independently administered Ed25519 public key (PEM), or inject `PES_APPROVAL_PUBLIC_KEY`.
- `PES_APPROVAL_LEDGER_FILE`: absolute path to the latest signed ledger envelope, or inject `PES_APPROVAL_LEDGER_JSON`.

File paths must resolve outside the repository. Never give the coding agent the signer's private key, the ability to rewrite the trust root, or access to the authority's signing process. A caller who controls environment and trust key can defeat the trust boundary; do not treat a user-provided key as trusted.

```bash
npm run approval:ledger -- verify
npm run approval:ledger -- hash approval.json
npm run approval:ledger -- transition-hash approved gate-input.json
npm run approval:ledger -- release-plan-hash release-contract.json
```

An approval object must include `type`, `scopeId`, `status: "approved"`, `actorType: "human"` and stable `actorId`; include exact SHA, candidate hash, time and evidence as the relevant contract requires. The SHA-256 hash binds the entire approval object. Each signed record must include an ID, approval type, slice/scope ID, exact lowercase Git SHA, subject hash, approval hash, human actor ID, actor type and current decision status.

The envelope is JSON with `payload` and a base64 `signature`. The payload has `schemaVersion: 1`, `project`, UTC `issuedAt`, UTC `expiresAt`, and `records`. Sign UTF-8 bytes of the payload serialized as compact JSON with recursively sorted object keys using Ed25519 (see `canonicalJson` in the verifier). Ledger validity cannot exceed 24 hours; future/expired, wrong-project, mismatched key, duplicate IDs and ambiguous subject decisions fail closed. Revoked/rejected records cannot authorize. Use the current authoritative snapshot: a still-valid older signed snapshot can be replayed until expiry, so the protected source must prevent stale snapshot selection. Rotate/revoke keys and shorten freshness windows as appropriate. Do not persist private keys or live ledger contents in Git.

## Scope and implementation transition

The signed subject for lifecycle transitions binds the complete current source-derived proposal, active slice ID, objective, risk, previous state, permission, target state and gate input (with approval objects excluded). The same input file may then include the signed human approval objects. Each required type needs approval scoped to this transition and actual checked-out Git HEAD. Changing implementation permission requires a signed policy decision; production-enabled is only allowed on the released transition. A ready delivery-graph assertion also requires a signed delivery-graph decision. Read-only gate evaluation remains a structural preview.

```bash
npm run slice:transition -- approved --input gate-input.json
npm run slice:transition -- ready-for-implementation --input reviewed-gate-input.json
```

The latter may include `implementationPermission: "contracts-only"` and evidence/context required by policy. Advance to runtime-disabled and runtime-enabled only when the reviewed transition allows. A transition denial does not modify the active slice.

## Exact-SHA certification

```bash
npm run cert -- candidate certification-input.json
npm run cert -- finalize candidate.json approval.json <exact-commit-sha>
npm run certify -- certified.json
npm run cert -- store certified.json
```

Capture candidate JSON from stdout (prefer invoking the Node CLI directly or using npm --silent). The certification subject is `candidateHash`. Finalization binds exact current Git HEAD, the signed human approval, candidate hash, context, evidence, and gate. Strict verification also checks independent approval and HEAD. `cert -- verify` without strict mode is a structural/historical examination only; it reports `independentApprovalVerified: false`. Stored historical certificates remain addressable, not automatically authorized for the current HEAD.

Supply the externally verified certificate to `slice:transition certified` and `release-pending` using `--certificate <file>`; both also require their respective transition approvals. A certificate file may be outside the repository, avoiding a self-referential commit hash.

## Release and recovery

1. Obtain a verified certificate for the exact release commit.
2. Fill the [release contract](../delivery/templates/release-contract.json): ordered stages, component SHAs, rollback instructions, migrations and recovery strategy.
3. Obtain signed `release` and `production-enable` approvals over the exact release-plan hash; it includes release ID, slice ID, SHA, certificate ID, ordered stage names, component recovery plans and migrations, but excludes later stage status/evidence.
4. Run `npm run release:verify-approvals -- contract.json certified.json`. This gate verifies the plan and signature, not deployment completion.
5. A separately authorized operator executes migrations/database, API health, frontend deployment, smoke checks, and operational verification. Record the evidence. No PES workflow deploys.
6. Obtain a separate signed `release-evidence` decision over the completed contract hash (use `approval:ledger -- hash`). Run `npm run release:record -- contract.json certified.json evidence-approval.json` while the slice is release-pending. This requires complete recorded evidence, independently verified plan approvals, and independent approval of the actual completed evidence; it appends the release registry without performing deployment. `release:check` remains a structural checker for a stored certificate.
7. Perform the signed `released` transition with `--certificate` and `--release-contract`; the signed transition is separate from signed approval of the deployment intent. Include the completed release contract hash as `releaseContractHash` in the gate input; a matching independently reviewed release evidence record is required. Review observation and outcomes.

Recovery uses the [rollback contract](../delivery/templates/rollback-contract.json) and `npm run rollback:check -- rollback.json` to check evidence against the recorded release. Only an authorized operator performs recovery. Run `npm run rollback:record -- rollback.json approval.json` with a signed rollback approval over the full contract hash, original release SHA and matching initiating actor ID. The signed `rolled-back` transition requires `--rollback-contract`, a matching `rollbackContractHash` in gate input (use `approval:ledger -- hash`), and the original release must belong to the current slice. Structural evidence is not an independent audit of runtime health. Preserve recovery evidence in your authoritative store.

## GitHub setup

`certify.yml` and `release.yml` are manually dispatched main-only gates. Each checks expected SHA against current main, runs preflight, and loads external evidence from protected environment configuration. Set the project variable and public key / signed ledger secrets described above; configure `PES_CERTIFICATE_JSON` and, for production release, `PES_RELEASE_CONTRACT_JSON` via the trusted operator workflow. Certificates may exceed environment secret storage limits; in that case use a secure independently controlled artifact retrieval adapter instead. No personal credentials, live ledger or private key belongs in repository files.

Protect workflow paths, configure human reviewers and require CI/security checks in branch rules. No default provider or autonomous merge/deploy. GitHub environment and branch protection are administered per project and not provisioned by this starter.
