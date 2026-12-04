# Development log

Chronological record. Earlier entries are reconstructed from repository commits and prior development reports, not contemporaneous test evidence.

## 2026-12-04 — 001 | v0.1.0 | Bootstrap
- Commit: [193bcf2](https://github.com/ZJY-HSBL/Renderfacet/commit/193bcf243d64580a7ababdf79ed1f7420758e2b4)
- Goal: non-invasive VS Code preview panel.
- Work: extension entry, local URL validation, iframe preview, viewport presets, sample server, URL tests, architecture docs.
- Verification: remote commit confirmed; unit tests and extension host not executed.
- Decision/limit: local trusted workspace, no visual edits, HMR delegated to target server.
- Next: runtime inspection.

## 2026-12-04 — 002 | Brand identity
- Commit: [06bb034](https://github.com/ZJY-HSBL/Renderfacet/commit/06bb03408c9782529606769d15d0ecd187a5f2d0)
- Work: original monochrome cube SVG, PNG icon, README, manifest and panel branding.
- Verification: remote commit and PNG signature checked; visual rendering not verified.
- Next: Runtime Lens.

## 2026-12-04 — 003 | v0.2.0 | Runtime Lens
- Commit: [25fa207](https://github.com/ZJY-HSBL/Renderfacet/commit/25fa207085a0248fee5ba0a785b343c5107950b9)
- Work: opt-in probe, versioned MessageChannel, hover/selection overlays, bounds, computed styles, Preview/Inspect modes and protocol tests.
- Verification: remote files confirmed; browser/extension-host execution not verified.
- Decision/limit: explicit dev instrumentation instead of cross-origin DOM reads.
- Next: source mapping.

## 2026-12-04 — 004 | v0.3.0 | Source Graph
- Commit: [78b8c96](https://github.com/ZJY-HSBL/Renderfacet/commit/78b8c964f121c62ea09cf42d5a1b4f3254984fb9)
- Work: parse5 mapping, unique HTML anchors, SHA-256 revision, workspace containment, source navigation and tests.
- Verification: eight JavaScript files passed syntax parsing; dependency-based tests and host not executed.
- Limit: explicit HTML source binding, no automatic framework adapter.
- Next: safe source patch.

## 2026-12-04 — 005 | v0.4.0 | Patch Engine — static text
- Goal: first source-writing visual workflow and permanent iteration log.
- Work: src/patch-engine.js, source-controller, runtime snapshot, preview Edit text action, save-triggered reload, five patch test cases, contributor rules and docs.
- Decision: require exact static runtime/source text match, explicit confirmation, escaped text and parser round-trip; keep edits unsaved for review, use native VS Code undo. No arbitrary HTML injection or whole-file rewrite.
- Verification: syntax checked before commit using JavaScript parser; npm dependency tests and graphical extension host not run in this iteration. No runtime success claim.
- Limits: marked static HTML only, non-atomic external-editor conflict window, no CSS or drag/resize yet.
- Next: execute test suite in dependency-enabled environment; verify host workflow; implement safe style patches, then semantic drag/resize.

## 2026-12-04 — 006 | v0.5.0 | Style Engine
- Goal: temporary visual style preview and guarded inline CSS source editing.
- Work: shared literal CSS policy, bounded runtime snapshot, Try/Reset/Apply controls, conservative declaration scanner, minimal inline patches, source controller and docs; two policy tests and six parser-dependent style tests added.
- Decision: support a restricted set of literal values and simple inline declarations; preserve external CSS and existing formatting. Refuse ambiguous, stale, complex or conflicting declarations. Temporary runtime edits are restored only if the application has not independently changed the attribute.
- Verification: 8 changed/new JavaScript files parsed successfully; 2 independent style-policy test cases executed in a JavaScript harness using the actual test file and shared policy. Full npm suite not run (GitHub DNS unavailable and parse5 not installed locally); VS Code host and browser execution unverified.
- Limits: inline CSS only; no external CSS/Tailwind mutation, general CSS parsing, drag/resize or React adapter; runtime preview restoration is best effort.
- Next: execute full tests and verify extension-host flow, then implement semantic directional adjustment and resize using validated style operations.

## 2026-12-04 — 007 | v0.6.0 | Layout Intelligence — constrained gestures
- Goal: real pointer-driven directional adjustment and single-axis resize using existing source transactions.
- Work: shared axis/delta/snap policy; runtime overlay handles, pointer capture and temporary preview; one-step controls; layout proposal messaging; source-side relative-position and inset conflict checks; demo target; three layout policy tests and two source integration tests; updated documentation.
- Decision: no automatic absolute positioning. Support width/height only in simple block contexts and left/top only with existing explicit relative positioning. One temporary property per gesture; Shift-drag snaps to 8 px.
- Verification: 7 changed/new JavaScript files parsed successfully. 5 independent test cases (three new layout-policy plus two prior style-policy) executed using the actual test files and shared protocol in a JavaScript harness. Local Node v22.16.0 available, GitHub DNS lookup failed and parse5 was not installed; full dependency-based suite and VS Code host/browser tests not run.
- Limits: no semantic Flex/Grid reorder, multi-axis commits, responsive unit preservation or general component drag/drop. Runtime preview and pointer capture need manual verification.
- Next: test the host and dependency suite; develop semantic sibling reorder and then component insertion, retaining revision checks.

## 2026-12-04 — 008 | v0.7.0 | Semantic Reordering
- Goal: safe adjacent source-order edits for static Flex/Grid sibling groups.
- Work: shared group validation and adjacent target policy, runtime layout eligibility and proposals, Sibling order controls, parse5-backed subtree swap engine, guarded host transaction, opt-in Grid fixture, two policy tests, five parser-dependent tests and documentation.
- Decision: explicit opt-in, same parent only, unique anchored children, natural source order, exact subtree ranges and whitespace-only separators; no DOM reparenting or CSS order override. Refuse mismatched/ambiguous groups. Buttons generate a textual order proposal before native confirmation and source save.
- Verification: 8 changed/new JavaScript files parsed successfully; 7 independent policy cases (two new reorder, three layout, two style) executed in a JavaScript harness using actual test files. Parser-dependent suite and VS Code graphical host/browser tests not executed in this iteration.
- Limits: adjacent earlier/later only, not pointer-based reorder or arbitrary Flex/Grid geometry, no cross-parent moves. Application-specific semantics cannot be inferred from CSS alone.
- Next: verify dependency and host tests; build Component Atlas with safe insertion templates and then drag target selection.

## 2026-12-04 — 009 | v0.7.0 | Release management migration
- Goal: use GitHub Releases for completed development versions, retaining commit history and permanent development logs.
- Work: Development release workflow, version/notes validator, release policy and contributor rules; no product behavior change.
- Decision: immutable v0.x.y prereleases, tests required before publishing, separate read-only verification and contents-write publishing jobs; no automatic stable label or VSIX.
- Verification: notes generator syntax parsed and version/log validation logic checked against repository data; GitHub Actions execution and release creation not yet verified.
- Limits: connected GitHub tools cannot directly create/list releases; publication depends on Actions permissions and successful dependency-based tests. Historical versions remain in the log.
- Next: check workflow status and address any failing tests before the next feature release.

## 2026-12-04 — 010 | v0.7.1 | Correct reorder test fixture
- Goal: restore the release verification gate without weakening validation.
- Evidence: first CI run [47356145003](https://github.com/ZJY-HSBL/Renderfacet/actions/runs/47356145003) installed dependencies and passed syntax checks; 35/36 Node tests passed. The source-mismatch fixture placed the selected sibling first and requested an earlier move, so the engine correctly returned invalid-reorder before checking source order.
- Work: use a valid later move in the mismatch test and explicitly assert the invalid boundary case. No production engine change or skipped assertions. Bump patch version.
- Verification: corrected test syntax checked; new CI run required. The earlier v0.7.0 candidate did not pass the release gate.
- Limits: graphical host/browser acceptance remains pending.
- Next: confirm the prerelease job and implement Component Atlas.

## 2026-12-04 — 011 | v0.8.0 | Component Atlas
- Prior release verification: v0.7.1 CI [47357599782](https://github.com/ZJY-HSBL/Renderfacet/actions/runs/47357599782) passed 36/36 Node tests and successfully published [v0.7.1](https://github.com/ZJY-HSBL/Renderfacet/releases/tag/v0.7.1).
- Goal: add a source-first component catalog and safe append-only insertion.
- Work: ten built-in template descriptors and host-owned templates, runtime insertion eligibility, catalog UI, deterministic collision-free IDs, parser-backed insertion/round-trip verification, confirmed WorkspaceEdit, demo playground, two policy cases and seven parser-dependent tests, docs.
- Decision: explicit opt-in static containers only, compare all direct children, preserve original bytes, no arbitrary runtime markup or live DOM insertion. Insertions append; nested anchors are generated by the host.
- Verification before CI: 8 changed/new JavaScript files parsed successfully; 9 independent policy test cases executed using actual test files in a JavaScript harness. Full Node suite and release creation depend on the new CI run; graphical host/browser verification remains pending.
- Limits: append-only fixed HTML templates; no drag target selection, third-party components, project discovery or framework adapters yet.
- Next: verify CI and release, add installable VSIX packaging and extension-host/browser tests, then drag-based insertion and React/Vite adapters.

## 2026-12-04 — 012 | v0.8.1 | Distinguish insertion mismatch and duplicate markers
- Evidence: v0.8.0 CI [47358126569](https://github.com/ZJY-HSBL/Renderfacet/actions/runs/47358126569) installed dependencies, passed syntax checks, and passed 44/45 Node tests. A missing child ID incorrectly produced ambiguous-anchor before direct-child comparison; publishing was skipped.
- Work: validate direct-child identity and range order before checking global uniqueness; retain the duplicate guard; add a regression test for wrong IDs, wrong tags and duplicates outside the insertion group. Bump patch version.
- Verification: changed JavaScript files parsed successfully; complete 46-test suite and publication must be verified by CI.
- Limits: no changes to graphical host test status or insertion scope.
- Next: confirm CI and release; package VSIX and implement extension-host/browser acceptance tests before broader framework support.

## 2026-12-04 — 013 | v0.9.0 | Distribution and host quality gate
- Prior release verification: v0.8.1 CI [47358258613](https://github.com/ZJY-HSBL/Renderfacet/actions/runs/47358258613) passed 46/46 tests and published [v0.8.1](https://github.com/ZJY-HSBL/Renderfacet/releases/tag/v0.8.1).
- Goal: produce a usable downloadable VSIX rather than source-only releases and verify activation in a real extension host.
- Work: VSCE packaging, archive validation, SHA-256, artifact handoff to separate publishing job, packaged host smoke test (activation, command registration, singleton panel, close/reopen), isolated workspace, docs and install instructions. Original SVG retained; README uses existing PNG mark to avoid SVG restrictions in VSIX packaging.
- Decision: VS Code 1.90.2 baseline, Ubuntu 22.04 with Xvfb, dev-only tool dependencies, exact tested archive passed to publishing job. No stable or Marketplace label.
- Verification: changed JS/CJS syntax parsed before commit; complete CI, package and real host test pending at commit time.
- Limits: full webview/browser interaction, cross-platform matrix, screenshots, lockfile and React/Vite integration remain pending. Smoke is not complete E2E.
- Next: verify packaging and release, fix failures if any, build automated browser interaction tests and framework instrumentation.

## 2026-12-05 — 014 | v0.10.0 | Browser interaction quality gate
- Prior release verification: v0.9.0 CI [47360174067](https://github.com/ZJY-HSBL/Renderfacet/actions/runs/47360174067) passed Node, archive and real VS Code 1.90.2 host smoke checks, and published [v0.9.0](https://github.com/ZJY-HSBL/Renderfacet/releases/tag/v0.9.0) with 294030-byte VSIX and SHA256SUMS.txt.
- Goal: verify real runtime interaction rather than relying solely on unit tests and panel lifecycle.
- Work: shared production webview HTML renderer, Playwright Chromium fixture, simulated host boundary using real patch engines, five browser scenarios, four actual browser screenshots, failure diagnostics, mandatory CI gate and release screenshot archive.
- Decision: loopback same-origin fixture with explicit test-only host shim; no claim of native VS Code webview end-to-end coverage. Preserve original logo and existing source editing behavior.
- Verification: changed JS/CJS parsed before commit; browser and full release CI pending at commit time.
- Limits: native host confirmations/WorkspaceEdit and production cross-origin interaction are not exercised in browser harness. Screenshot captures require a passing run; cross-platform and lockfile remain pending.
- Next: verify CI and address failures; then Vite opt-in automatic runtime instrumentation and source mapping.
