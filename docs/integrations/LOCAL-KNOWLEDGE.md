# PES v2 integrations — opt-in, local-first

PES v2 operates without NotebookLM, MemPalace, a hosted knowledge database or context-compression tools.

- `npm run knowledge:preview` enumerates a **fixed allowlist** of project documentation and SHA-256 hashes; it does not write or upload.
- `npm run knowledge:export` builds `dist/knowledge` locally, preserving source files and writing a source manifest. The command refuses to overwrite an existing export. **Review the bundle before manually uploading anything to third parties.**
- `npm run memory:doctor` reports whether optional MemPalace is installed. It does not initialize or index any files.
- `npm run optimize:context` only previews permissible/protected categories; it **does not modify governance instructions**.

Source-of-truth order remains approved PRD/TRD, security decisions, ADRs, typed approvals, Git repository data, then optional retrieved memory. Do not export credentials, customer documents, private data, restricted findings or production logs.

The integration scripts never make external network requests or trigger an external LLM. They do not claim full NotebookLM/MemPalace API integration. Use them as safe preparatory capabilities.
