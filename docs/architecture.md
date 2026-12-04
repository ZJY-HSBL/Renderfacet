# Architecture and acceptance criteria

## Product constraints

A VS Code extension, not an IDE fork. The native editor controls placement and resizing. Source files remain canonical. No AI account is required for core editing. Never silently rewrite ambiguous source.

## Phase 0 — preview surface (initial implementation)

Extension host validates local URLs and owns the panel lifecycle. The webview controls the viewport and frames a running development server. HMR belongs to the application. Keep remote hosts out of scope initially.

Acceptance: launch extension, open a local app, interact with the page, change viewport, move the tab and reload. Validate URL tests and manual runtime checks. Pending actual Extension Development Host verification.

## Phase 1 — Runtime Lens

A development-only instrumentation adapter or isolated browser bridge provides DOM identity, computed style and bounding rectangles. Do not assume that a cross-origin iframe can be inspected from the webview. Use a typed, versioned message protocol, origin validation and per-session capability tokens. Prove the bridge with a local fixture before visual edits.

## Phase 2 — Source Graph and Patch Engine

Map instrumented JSX/HTML nodes to versioned source ranges. Initially support static JSX and HTML, literal text and explicit style declarations. Dynamic or ambiguous nodes are read-only. Apply narrow WorkspaceEdit changes, reject stale document versions, preserve untouched code and test undo. Do not rely on undocumented framework internals.

## Phase 3 — Layout Intelligence and Component Atlas

Support semantic reorder and insertion in flex/grid containers; absolute positioning only when selected explicitly. Build a registry from known component manifests and static exports. Preview proposed modifications before committing them.

## Phase 4 — Agent Protocol

Expose narrowly scoped read/inspect tools first through MCP. Mutating tools use the same validated transaction pipeline and explicit authorization. Codex, Claude Code, OpenCode and other clients remain independent; compatibility is verified individually.

## Phase 5 — broader coverage

Vue, Next.js, Taro, uni-app and WXML/WXSS adapters. Native WeChat verification remains with official developer tools. Add screenshot regression tests, accessibility checks and packaging.

## Quality gates

Track fixture-based source mapping precision, patch correctness, stale-edit rejection, refresh latency and visual regression outcomes. Publish actual measured results, never inferred metrics. Add automated extension-host tests and CI before claiming production readiness.
