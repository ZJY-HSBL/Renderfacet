# Runtime Lens v1

The preview owns a MessageChannel, random 128-bit session token, and the expected local origin. Each frame load creates a new session. The probe accepts a connection only from its parent with an allowed VS Code webview origin (or the same loopback origin for local fixture testing). Subsequent requests use the transferred port, with channel/version/token/type checks.

| Direction | Message | Purpose |
| --- | --- | --- |
| Editor → page | connect | Transfer port and session token |
| Page → editor | ready | Announce capabilities |
| Editor → page | setMode | Preview or Inspect |
| Page → editor | mode | Confirm mode |
| Page → editor | selection | Bounded read-only DOM snapshot |
| Editor → page | clear / refresh / disconnect | Selection and lifecycle control |
| Page → editor | cleared | Drop selected element |

Snapshots contain a diagnostic selector, bounded ancestor labels, viewport-relative bounds, and a fixed set of computed styles. Selectors are not stable source identifiers. Optional source anchors are separate, version-checked metadata; see [Source Graph](source-graph.md). The probe never accesses cookies, storage, form values or the filesystem. Host-side selection text is rendered via textContent.

Limits: opt-in trusted development pages only; no nested-frame traversal, shadow-tree source mapping, source modifications, automatic Vite injection, or browser-host verification yet. Inspect mode suppresses common pointer events on a best-effort basis; it is not a security sandbox. The allowed parent origin and exact target origin are intentional restrictions. A disconnected or blocked frame falls back to Preview only. Untrusted applications can lie about their own DOM.

Manual verification: run demo, open preview, inspect a card, check dimensions and computed styles, resize, scroll, press Escape, switch back to Preview, click Explore, reload and re-inspect. Try a page without the probe and confirm Inspect is disabled.
