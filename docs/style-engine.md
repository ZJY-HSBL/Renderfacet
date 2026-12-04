# Style Engine v0.5

The shared protocol validates a bounded allowlist of literal CSS values in both browser and host. Runtime Try changes only the selected, anchored HTML element's inline style; Reset restores the exact original attribute when the app has not independently modified it. Selection changes, leaving Inspect, disconnection or page navigation clear the temporary preview (best effort). No source file is touched by Try.

Apply uses a separate host transaction: validate the runtime anchor and exact inline attribute snapshot against the bound HTML source and revision, parse source locations with parse5, accept only simple quoted declaration lists, refuse duplicate or overlapping properties, compute a narrow edit (insert style attribute, append declaration, or replace one value), reparse and verify the resulting declaration. Native confirmation, document version and realpath checks precede WorkspaceEdit. Save triggers preview reload.

The conservative scanner refuses functions, comments, CSS escapes, entities, custom properties, !important and complex attribute syntax. This is not a general-purpose CSS parser. Existing stylesheet rules are not rewritten; external CSS, Tailwind, responsive rules and component props are outside scope. Cascade and app mutations can affect visual results. Version checks are not an atomic external-editor lock. Runtime/host execution needs verification.

Manual acceptance: bind examples/index.html, inspect a card, Try a color or padding, Reset, Apply to source, confirm, save and inspect the result; undo and save. Reject unsafe values, duplicates, shorthand conflicts, stale revisions and dynamic inline mutations.
