# PES v2 architecture

PES v2 is a governance layer for AI-assisted product engineering. It decides
what is approved and safe to build; coding agents implement only the approved
slice. Humans keep scope, policy, certification, release and production
authority.

![PES v2 architecture](assets/pes2-architecture.svg)

```mermaid
flowchart TB
  Human["Human owner<br/>scope · policy · certification · release"]
  Sources["Authoritative sources<br/>PRD · TRD · DESIGN · GLOSSARY"]
  Jerry["Jerry Product router<br/>Lite default · one worker"]
  Slice["Approved vertical slice<br/>acceptance · risk · budget · stop rule"]
  Context["Bounded context<br/>graph neighborhood · context hash"]
  Trigger{"Risk / complexity / truth trigger?"}
  Worker["Single worker<br/>deterministic checks first"]
  Elite["Architect → Senior Engineer → Independent QA<br/>builder never signs own QA"]
  Ratchet["Ratchet execution<br/>inspect → one change → evaluate → keep/revise/revert"]
  Gates["PES gates<br/>lifecycle · permissions · evidence floor"]
  Cert["Exact-SHA certification<br/>candidate + context + gate hashes"]
  Release["Human-approved release<br/>health/version verify · rollback ready"]
  Observe["Observe + post-release review<br/>validated or rolled back"]
  Graph["Product graph memory<br/>objective · decision · artifact · evidence · evaluation · lineage"]
  Dashboard["Read-only dashboard<br/>status · blockers · approvals · certificates"]
  Verdict["Structured verdict + consumption ledger<br/>missing/partial explicit · spend labelled"]

  Human --> Sources --> Jerry --> Slice --> Context --> Trigger
  Trigger -->|routine| Worker
  Trigger -->|triggered| Elite
  Worker --> Ratchet
  Elite --> Ratchet
  Ratchet --> Gates --> Cert --> Release --> Observe
  Human -. typed approvals .-> Gates
  Human -. certification/release approval .-> Cert
  Slice <--> Graph
  Context <--> Graph
  Ratchet --> Graph
  Cert --> Graph
  Observe --> Graph
  Graph --> Dashboard
  Gates --> Verdict
  Cert --> Verdict
```

## Five planes

| Plane | Responsibility |
| --- | --- |
| Control | Objectives, scope, permissions, plans, budgets, stop rules, human approvals |
| Execution | Tools, code changes, tests, optional isolated workers |
| Artifact | Versioned plans, diffs, screenshots, reports, metrics, evaluations |
| Graph | Typed provenance across objectives, decisions, artifacts, evidence, runs, commits |
| Evaluation | Deterministic checks first; model/human evaluation only when risk justifies it |

## Easy local flow

Under an approved scope, local/shadow slices are batched without asking for
approval on every slice. Checkpoint with counts and verdict, then ask once per
round. Human approval remains required for scope/policy change,
certification/release, push/merge/deploy/publish/send/spend/price, real data,
schema/CI/provider changes, or exceeding attempts/budget.

## Definition of done

```text
Objective → Plan/Task → Artifact/Commit → Evidence → Evaluation → Decision → Version/Lineage
```

Done requires traceability plus all required PES gates. Shadow, fixture,
manual or known-case success never counts as fresh production proof.
