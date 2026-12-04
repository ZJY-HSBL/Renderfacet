# Renderfacet development rules

- Preserve the VS Code extension approach and existing geometric brand identity.
- Source is canonical; prefer parser-derived narrow patches over whole-file rewriting.
- Never mutate ambiguous, stale or unbound source. Treat runtime data as untrusted hints.
- Keep AI optional. Do not add proprietary model dependencies to the core.
- For **every development iteration**, append a dated entry to DEVELOPMENT_LOG.md in the same commit or associated PR. Include version, goals, implementation/files, decisions, actual tests/results (explicitly mark tests not run), known limitations and next steps. Do not fabricate results or silently rewrite previous entries; append corrections.
- Update README and architecture docs when user-facing behavior changes.
- Run npm run check and npm test when dependencies are available. Record actual command output/status; do not equate syntax validation with runtime verification.
- Manage completed development versions through GitHub Releases. Every completed feature iteration must bump package.json (minor for features, patch for fixes), append a matching dated log entry, and commit them together. The development release workflow tests the exact main commit before creating an immutable v0.x.y prerelease. Do not overwrite published tags or releases; fixes require a new version.
- Never claim a release was created until it is verified. Do not claim stable compatibility or publish stable releases without actual extension-host, browser and packaging verification. Do not bypass failed CI.

- For v0.9.0 onward, distribution requires a verified VSIX, SHA-256, and packaged-extension host smoke test. Do not claim full browser or cross-platform coverage based on the smoke test alone.

- From v0.10.0, run Chromium browser interaction tests as an additional release gate. Label screenshots as browser harness captures, not native VS Code screenshots; do not claim in-host end-to-end verification from this fixture.
