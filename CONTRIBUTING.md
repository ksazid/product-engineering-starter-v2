# Contributing to PES v2

Thanks for helping improve Product Engineering Starter v2 (PES v2).

## Before starting

- Review [README.md](README.md), [AGENTS.md](AGENTS.md) and the relevant design and governance documentation in `docs/` and `delivery/`.
- Open an issue describing the problem, proposed scope and expected benefit before making substantial changes.
- Keep changes small, reversible and aligned with approved vertical slices. Do not silently change governance, security, certification or release policy.
- Never commit secrets, credentials, private data or confidential artifacts.

## Development

PES v2 requires Node.js 24 or newer. From the repository root, run:

```bash
npm test
npm run preflight
npm run graph:validate
```

Include relevant tests and documentation for changed behaviour. Explain affected requirements, evidence, validation results and limitations in your pull request.

## Pull requests

1. Fork the repository and create a feature branch.
2. Keep the pull request focused on one objective, with a clear rationale and expected outcome.
3. Include tests and sufficient reproduction or verification steps.
4. Submit a pull request describing the impact, risks, approvals needed and any unresolved issues.
5. Maintainers review changes; opening a pull request does not authorise merging, certification or production release.

Security-sensitive findings should not include exploit details, credentials or sensitive data in a public issue. Contact the maintainers privately before public disclosure.

## Licensing

This project is distributed under the [Apache License, Version 2.0](LICENSE). Unless explicitly stated otherwise, intentionally submitted contributions are governed by Section 5 of that license. Do not submit code, assets or documentation that you lack the right to contribute under those terms.

Third-party material must preserve any required copyright and licence notices.
