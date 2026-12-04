# Renderfacet development rules

- Preserve the VS Code extension approach and existing geometric brand identity.
- Source is canonical; prefer parser-derived narrow patches over whole-file rewriting.
- Never mutate ambiguous, stale or unbound source. Treat runtime data as untrusted hints.
- Keep AI optional. Do not add proprietary model dependencies to the core.
- For **every development iteration**, append a dated entry to DEVELOPMENT_LOG.md in the same commit or associated PR. Include version, goals, implementation/files, decisions, actual tests/results (explicitly mark tests not run), known limitations and next steps. Do not fabricate results or silently rewrite previous entries; append corrections.
- Update README and architecture docs when user-facing behavior changes.
- Run npm run check and npm test when dependencies are available. Record actual command output/status; do not equate syntax validation with runtime verification.
- Do not publish releases or claim stable compatibility without actual verification.
