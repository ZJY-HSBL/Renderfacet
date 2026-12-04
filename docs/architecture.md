# Architecture and acceptance criteria

## Product constraints

A VS Code extension, not an IDE fork. The native editor controls placement and resizing. Source files remain canonical. No AI account is required for core editing. Never silently rewrite ambiguous source.

## Phase 0 — preview surface (initial implementation)

Extension host validates local URLs and owns the panel lifecycle. The webview controls the viewport and frames a running development server. HMR belongs to the application. Keep remote hosts out of scope initially.

Acceptance: launch extension, open a local app, interact with the page, change viewport, move the tab and reload. Validate URL tests and manual runtime checks. Pending actual Extension Development Host verification.

## Phase 1 — Runtime Lens

Initial implementation: explicit development-only instrumentation provides element labels, diagnostic selectors, computed styles and bounding rectangles through a versioned MessageChannel protocol. See [Runtime Lens](runtime-lens.md). The sample app loads the probe; manual Extension Development Host verification remains pending. No visual source edits yet.

## Phase 2 — Source Graph and Patch Engine

Initial HTML implementation: explicit unique runtime anchors, user-bound HTML source, SHA-256 revision checks and parser-derived opening-tag ranges. See [Source Graph](source-graph.md). React/TSX remains planned. Static HTML text patches now use a validated minimal range, explicit confirmation, WorkspaceEdit and save-triggered preview reload; see [Patch Engine](patch-engine.md). Inline CSS edits now have a shared literal-value policy, reversible temporary runtime preview and guarded source patches; see [Style Engine](style-engine.md). Map instrumented JSX/HTML nodes to versioned source ranges. Initially support static JSX and HTML, literal text and explicit style declarations. Dynamic or ambiguous nodes are read-only. Apply narrow WorkspaceEdit changes, reject stale document versions, preserve untouched code and test undo. Do not rely on undocumented framework internals.

## Phase 3 — Layout Intelligence and Component Atlas

Initial constrained layout editing: one-axis position/size handles and nudge controls produce reversible CSS previews and proposals. Relative positioning must already exist for offset patches. See [Layout Intelligence](layout-intelligence.md). Adjacent sibling source swaps for explicitly opted-in static Flex/Grid groups are implemented; see [Semantic Reordering](semantic-reordering.md). Component Atlas now provides ten fixed HTML templates with version-checked append-only insertion and deterministic unique IDs. See [Component Atlas](component-atlas.md). Arbitrary drag sorting, insertion targets and framework component discovery remain planned; absolute positioning only when selected explicitly. Build a registry from known component manifests and static exports. Preview proposed modifications before committing them.

## Phase 4 — Agent Protocol

Expose narrowly scoped read/inspect tools first through MCP. Mutating tools use the same validated transaction pipeline and explicit authorization. Codex, Claude Code, OpenCode and other clients remain independent; compatibility is verified individually.

## Phase 5 — broader coverage

Vue, Next.js, Taro, uni-app and WXML/WXSS adapters. Native WeChat verification remains with official developer tools. Add screenshot regression tests, accessibility checks and packaging.

## Quality gates

Track fixture-based source mapping precision, patch correctness, stale-edit rejection, refresh latency and visual regression outcomes. Publish actual measured results, never inferred metrics. Add automated extension-host tests and CI before claiming production readiness.
