# PES1 → PES2 benchmark and rollout

## Reproducible first comparison
The fixture in [benchmarks/kairo-security-paths.json](../benchmarks/kairo-security-paths.json) contains 12 paths verified against the actual Kairo2 source tree at commit `fde4b13940fd9272652b5291b1713b36cdc25b99`. The rubric labels eight auth/OAuth/schema/security/release paths targeted and four routine UI/domain paths baseline; it is an explicit filename-level rubric, not an audit of code contents.

Against PES1 commit `9a8c5f55d156c7a88fed8980c5a0ce9071002653`, ten repeated offline CLI executions per version produced:

| Metric | PES1 | PES2 |
| --- | ---: | ---: |
| Correct classifications | 7/12 | 12/12 |
| Targeted paths identified | 3/8 | 8/8 |
| False positives | 0 | 0 |
| Median CLI wall-clock (this local environment) | 95.38 ms | 82.08 ms |
| Model calls | 0 | 0 |

Latency is environment-dependent; the sample is small. This primarily confirms the newer classifier catches the actual Kairo auth/OAuth paths that the older rule missed. It does NOT prove product security, agent delivery speed, output quality or overall production readiness. No Kairo assets, production data, deployment or AI provider was changed or contacted.

```bash
npm run benchmark:parity -- /path/to/checked-out-pes1
```

The existing [NoorPath workflow test](NOORPATH-WORKFLOW-VALIDATION.md) is a source-grounded synthetic workflow integration test, not the live system.

## Required next trial for adoption
Choose a real approved Kairo or Atlas slice and a source SHA, and isolate both versions with identical data and agents. Hold evaluator/rubric, requirements, baseline, model, tools and budget constant. Run at least three comparable single-worker trials per version. Measure accepted-output quality, defect/rework count, recovery, regressions, evidence coverage, wall-clock time, tokens, model/tool cost, and post-release defects. Record actual artifacts, reviewer decisions and failure lineage. Do not fabricate differing model results or imply independent human approval from synthetic fixtures.

Only promote PES2 to the default when functional and security outcomes meet or beat PES1 without unacceptable rework or cost. Multi-agent execution is a different benchmark and must remain opt-in.
