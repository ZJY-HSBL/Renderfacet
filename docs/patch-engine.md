# Patch Engine v0.4

The first edit transaction supports literal static text in marked HTML elements only.

1. Runtime Lens sends a bounded leaf-text snapshot and versioned anchor.
2. The user clicks Edit text. The host verifies the bound file, parser-derived opening and closing tags, exact revision, unique marker, allowed element/ancestor and matching runtime text.
3. A native input dialog accepts a non-empty single-line replacement of at most 1000 UTF-16 code units. HTML metacharacters are escaped; malformed surrogate pairs and control characters are rejected.
4. Reparse the proposed document and confirm exact text round-trip. Present before/after confirmation.
5. Recheck path, document version, revision and old range before dispatching WorkspaceEdit. Never automatically save or rewrite the whole file.
6. The bound document's save event requests preview reload. New runtime revision permits further edits. Use native Undo and save again to restore.

Scope and limitations: no style editing, dragging, arbitrary nested content, JSX or general dynamic DOM support. Version checks reduce stale-write risk but are not an atomic lock against external editors. WorkspaceEdit undo behavior and actual webview reload need Extension Development Host verification. The runtime is trusted development instrumentation, not an authoritative proof of source identity.

Manual acceptance: change demo heading, confirm only literal text changes, save, verify preview, undo and save; reject stale or duplicated anchors, nested markup and edited runtime text. Cancel either dialog and confirm no change.
