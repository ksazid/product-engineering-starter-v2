# Security review baseline

PES v2 uses deterministic path classification as a **triage input**, not a substitute for threat modeling, dependency scanning or an independent security audit.

Run `npm run security:classify -- src/auth/login.cs migrations/001.sql` to see whether a targeted security review is indicated. Run `npm run security:scan -- path/to/file` to detect a small set of high-confidence embedded credential patterns. The scanner refuses traversal and out-of-repository symlinks, never prints secret values, and does not upload data.

CI should also run ecosystem-native dependency audit and secret scanning tools when configured by maintainers. Codex Security or another external reviewer is **optional**, never launched automatically by these scripts. Any security-risk acceptance remains human-only.
