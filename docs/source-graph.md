# Source Graph v0.3

## Contract

A runtime anchor comprises an element's explicit `data-renderfacet-id`, HTML tag and SHA-256 source revision from a single `meta[name="renderfacet-revision"]` element. The demo server computes the revision from its exact UTF-8 HTML source before adding the meta tag. DOM duplicates are refused. No source path from a page is accepted: a user explicitly binds a local HTML file using the VS Code file picker.

The extension checks trusted workspace, local file URI, realpath containment, file type and size. It uses parse5's HTML parser with source locations, not a regex or an approximate DOM ordinal. A unique marker, matching namespace and tag, and exact revision are required. The result is a UTF-16 opening-tag range. A document-version check prevents applying a stale range after an asynchronous editor operation.

This is explicit annotation-based navigation, not general reverse source mapping. A malicious or dynamically generated page may misrepresent provenance; anchors are hints validated against the bound document, not proof of runtime identity. Only the user can initiate navigation. No source write, arbitrary filesystem reads from the page, or source contents returned to the iframe.

## Adapter contract for other HTML projects

1. Assign unique stable IDs to supported static elements, e.g. `<h1 data-renderfacet-id="hero">Title</h1>`.
2. In development only, compute SHA-256 of the exact source text (UTF-8), then inject the revision meta tag into the served page without changing the original source document.
3. Serve/load the Runtime Lens protocol and probe, bind the HTML file explicitly, and reload when the source changes.

Multiple source files per rendered page, nested frames, shadow DOM, generated elements and JSX/Vue adapters are outside the initial contract. Keep source annotations and probe out of production output where practical.

## Acceptance

Run `npm install`, `npm run check`, `npm test`, then `npm run demo`. Open Extension Development Host, bind the fixture, inspect a headline/card and navigate. Change source without reloading and verify stale-source rejection. Reload and repeat. Test duplicate IDs, cancellation, out-of-workspace files and moving the preview to a different editor group. Manual host validation remains pending.
