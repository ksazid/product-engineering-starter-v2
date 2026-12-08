# PES v2 read-only delivery dashboard

The dashboard renders **an immutable-in-browser snapshot** of existing repository delivery state. It is not a planning engine, approvals system, source of record, or production control panel.

## Run locally

```bash
npm run dashboard:check
npm run dashboard:build
npm run dashboard:serve
```

Open **http://127.0.0.1:4173**. The server binds to 127.0.0.1 only, supports GET/HEAD for a fixed set of static files, and rejects mutation requests. No database, identity provider, external fonts or JavaScript frameworks are needed. Output §dashboard/data.json§ is generated and gitignored.

GitHub Actions runs preflight and builds an artifact called §pes-v2-dashboard§. This artifact is a **static snapshot**, not an always-on hosted website.

## What appears

- Metrics for recorded milestones, epics, tracked slices, active work, approval records and stored certificates.
- Proposed milestone/epic groupings from §planning/plan.json§, when present.
- The active vertical slice's **actual** state, risk level, permitted execution level and source requirement IDs.
- The canonical lifecycle states and the current position.
- Approval statuses only when explicitly stored with the active slice; unrecorded required types are flagged as **not recorded**, not assumed denied.
- Stored exact-SHA certification summaries, without raw approval records or secret payloads.
- Action signals derived from current state: unreviewed planning proposals, missing recorded approvals, blocked/rejected lifecycle, missing matching certification and failed attempts.
- Source/graph revision and Ratchet failure counts.

**Important:** No percent-complete figure is invented. A proposed plan is not displayed as an approved execution plan; a stored lifecycle state is not treated as proof of a certificate. An empty plan and zero stored approvals are shown as such.

## Data ownership and privacy

§scripts/dashboard.mjs§ reads:
- §planning/plan.json§ (optional, must be valid and match approved PRD/TRD),
- §delivery/current-slice.json§, §delivery/governance.json§ and §delivery/gates.json§,
- §state/graph.json§, §state/certifications.json§ and §state/ratchet-runs.json§,
- §.engineering/pes-v2.json§.

The renderer **projects only a restricted allowlist** (IDs, titles, states, SHA metadata, counts). Raw graphs, provenance event payloads, actor identities, PRD/TRD text, untrusted links and approval evidence are not exported. Because plan titles and statuses may themselves contain commercially sensitive information, **do not publish dashboard artifacts or screenshots from private projects without reviewing them**. The local server cannot provide access control if you redistribute the generated files.

§dashboard:check§ validates without writing a snapshot. §dashboard:build§ writes the static JSON. The CLI fails closed on malformed governance state, stale planning data, or missing dashboard assets. GitHub CI checks the dashboard, then generates and uploads the static output for review.

## Limitations

This milestone deliberately does **not** implement editing, acknowledgements, push notifications, remote deployment, authentication, user-specific access control, real-time streaming, production release actions, or a full historical timeline. Some required approvals may be recorded only in external evidence and are displayed as **not recorded here** until PES v2 has a canonical persisted approval registry.

Governance, certification and release remain bound to the existing PES engine and explicit human authority.
