# Five parity slices — PES v2 integration batch

> Historical slice design. For current CLI authority, verification and deployment boundaries, use [engineering workflow](ENGINEERING-WORKFLOW.md) and [independent approvals](APPROVALS-AND-RELEASE.md).

All five implemented in one integration branch and tested together. These are **bounded functional increments**, not a guarantee of enterprise readiness or complete parity with PES v1.

## VS-08 Deployment advisor

`npm run deployment:advise` reads `deployment/PROFILE.json` and returns ranked split/single-provider candidates for frontend, API and PostgreSQL. Fit scores are **heuristics**, not live pricing, verified provider compatibility or deployment permission. Review current official prices, regions, backups, networking, data residency and legal terms. No provider is authenticated or provisioned.

## VS-09 Release and rollback evidence validation

`npm run release:check -- delivery/templates/release-contract.json` validates a stored exact-SHA certification, human release/production-enable approvals, component SHA binding, ordered database/API/frontend/smoke checks, migrations, rollback instructions and production verification. The supplied template deliberately **fails** until real evidence has been entered.

`npm run rollback:check -- delivery/templates/rollback-contract.json` validates a rollback referencing a recorded released contract in `delivery/releases.json` and evidence for each component's recovery. The validators neither deploy nor update release state. A contract containing claimed human approvals is **not independent proof of identity or authorization**: even an internally complete contract has `authorized: false` until approvals are externally verified against an authoritative human-approved ledger. Records must be maintained through an authorised auditable workflow. Full v1 release orchestration remains separate.

## VS-10 Deterministic security triage

`npm run security:classify -- src/auth/login.cs migrations/001.sql` signals targeted review. `npm run security:scan -- path/to/file` detects a small set of embedded-key patterns without printing secrets. This **is not comprehensive dependency, SAST or vulnerability scanning**. It does not invoke or grant authority to external security services. The same PES gates govern protected file changes.

## VS-11 Optional application starter scaffold

`npm run starter:generate -- --output examples/my-product --dry-run` previews a scaffold; omit `--dry-run` to generate it. This includes a minimal Next.js 15/React 19 frontend, ASP.NET Core/.NET 10 API, PostgreSQL Docker Compose wiring with required environment secrets, sample liveness endpoint and README. It is an **example**, not product-specific implementation, working end-to-end integration, approved architecture or production readiness. Generator rejects existing targets and output traversal. Verify dependency/security updates before adopting.

## VS-12 Local-first optional knowledge tools

`npm run knowledge:preview` enumerates a curated documentation allowlist and SHA-256 hashes. `npm run knowledge:export` creates a local bundle and source manifest, refusing to overwrite an existing export. `npm run memory:doctor` checks optional MemPalace availability. `npm run optimize:context` previews compression policy and **never modifies governance files**. No third-party data upload is performed. Review exported contents before sharing.

## Combined acceptance

Run `npm run preflight`: PES invariants, planning, dashboard, deployment profile, knowledge manifest, then full Node test suite. CI also builds the dashboard artifact and compiles the optional starter Next.js/.NET projects in a separate smoke-test job.

The planned next phase remains verified end-to-end outcomes on real product workflows, stable approval storage, security and deployment integrations, plus parity benchmarking against PES v1. Human scope, certification, release and production enablement authority remain unchanged.
