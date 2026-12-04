<div align="center">

<img src="media/icon.png" alt="Renderfacet logo" width="96" height="96">

# Renderfacet

**Design in the runtime. Build in the source.**

</div>

A source-first visual development layer for VS Code. Renderfacet aims to connect a running frontend with its source code, without replacing the editor or locking projects into a proprietary page format.

> Development preview — v0.10.0. Distribution pipeline for a verified VSIX, checksum and packaged extension-host smoke test; existing HTML editing features remain development-grade.

## Install a development release

Open [GitHub Releases](https://github.com/ZJY-HSBL/Renderfacet/releases) and choose a version with a VSIX asset. Download the VSIX and SHA256SUMS.txt, verify its SHA-256 (e.g. `sha256sum -c SHA256SUMS.txt` on Linux), then in VS Code run **Extensions: Install from VSIX...** or `code --install-extension renderfacet-0.10.0.vsix` (substitute the downloaded filename). Earlier releases are source-only. A release candidate appears only after CI succeeds. This is not a Marketplace listing.

## Run from source

Requirements: desktop VS Code 1.90 or newer, Node.js 22 or newer for development and packaging.

```sh
git clone https://github.com/ZJY-HSBL/Renderfacet.git
cd Renderfacet
npm install
npm run check
npm test
npm run demo
```

Open the repository in VS Code and press F5 to launch the Extension Development Host. Open the command palette and run **Renderfacet: Open Live Preview**. Enter `http://127.0.0.1:5173` and click Open.

For your own project, start its development server in the terminal, then enter its local URL. Drag the preview tab to another editor group and resize it using native VS Code split handles. Use Fluid, Tablet or Phone to change the viewport. HMR is provided by the target development server; the bound HTML file triggers preview reload when saved.

## Current scope

- Native VS Code editor tab, initially opened beside the active editor.
- Loopback HTTP(S) preview with explicit navigation and reload.
- Responsive viewport presets (390px and 768px), theme-aware controls.
- Trusted workspace only; scripts run inside an iframe, not the extension host.
- Small extension with parse5 for standards-based HTML parsing.
- Opt-in runtime inspector: element hover, selection, hierarchy, bounds and computed styles.
- Preview/Inspect modes and session-scoped MessageChannel handshake.

Some applications refuse framing via CSP or X-Frame-Options. Remote development, browser-only VS Code, authenticated external URLs, native mini-program runtime and inspection of non-instrumented pages are not supported in this version. A frame load event is not proof of successful rendering. No Marketplace release or runtime compatibility certification yet.

## Runtime Lens

Start the bundled demo using `npm run demo`, open it in Renderfacet, and select **Inspect** when Lens reports connected. Hover or click an element to examine its bounds, ancestor path and computed styles. Switch to **Preview** to interact with the app normally.

For other local projects, serve `media/protocol.js` and `runtime/lens.js` as development-only assets and load them in that order in the page, after the document element exists. Remove them from production builds. This is explicit opt-in instrumentation, not automatic framework integration. It does not read cross-origin iframe DOM directly. Source changes are performed by the extension host after validation and user confirmation. Uninstrumented nodes cannot be mapped. The preview URL must match the instrumented page origin. See [protocol details](docs/runtime-lens.md).

## Source Graph — HTML

In the bundled demo, click **Bind source** and select `examples/index.html` in the open workspace. Enter Inspect mode, select a marked element (for example the headline), then click **Go to source**. Renderfacet verifies the running document revision, the unique source marker and the HTML tag before navigating to the opening tag in the editor. Save and reload after source edits; stale mappings are refused.

Custom projects need explicit markers and a development adapter that supplies the SHA-256 revision of the exact source text. See [Source Graph](docs/source-graph.md). React/TSX and CSS-rule mapping are not supported yet.

## Patch Engine — static text

With the demo running, bind `examples/index.html`, select the headline or a card in Inspect mode and click **Edit text**. Enter replacement text, review the native confirmation dialog and apply. The extension makes a narrow WorkspaceEdit without saving automatically. Save the document to reload the preview. Native VS Code Undo is intended to revert the edit; verify this in the Extension Development Host.

Only single-line literal text in explicitly marked supported HTML elements is editable. Nested markup, dynamic content, stale revisions and ambiguous anchors are refused. See [Patch Engine](docs/patch-engine.md).

## Style Engine — inline CSS

Select a marked HTML element, expand **Edit inline style**, choose a property and enter a literal value (e.g. `#2563eb`, `24px`, `80%`). **Try** temporarily changes the rendered element; **Reset** restores the baseline if the app has not independently changed the inline style. **Apply to source** requires a bound source file and native confirmation. Save the file to refresh.

Supported properties include foreground/background color, width/height, font size/weight, corner radius, gap and individual margin/padding sides. Existing complex declarations, shorthand conflicts and runtime/source mismatch are rejected. Inline overrides may differ from stylesheet cascade; inspect the resulting computed style. No external stylesheet or Tailwind class editing yet. See [Style Engine](docs/style-engine.md).

## Layout Intelligence — directional adjustment

Select an instrumented element in Inspect mode. Square handles at the right/bottom adjust width/height; circular handles at the left/top move an explicitly relative element along one axis. Drag a handle or use the buttons under **Layout adjustments**. Hold Shift during a drag to snap the delta to 8 px. Each gesture produces one temporary CSS proposal; review it in Edit inline style and choose Apply to source, then save. Reset or change selection to discard the temporary effect. Each new gesture replaces the previous uncommitted proposal rather than accumulating multiple properties.

Try the demo's Explore button (explicit relative positioning), or the headline for resize. Flex/Grid children, transformed ancestry and other ambiguous contexts are intentionally excluded. This is a constrained single-axis layout editor, not general drag-and-drop or framework-aware reordering. See [Layout Intelligence](docs/layout-intelligence.md).

## Semantic reordering

In the demo, select a card in the Grid container and expand **Sibling order**. Choose Move earlier/later to inspect the proposed source order, then Apply reorder and confirm. Save to refresh. This swaps the exact adjacent HTML subtrees without changing CSS or positioning. The container must opt in via `data-renderfacet-reorder="true"`; all direct children need unique anchors. No temporary DOM reparenting or live drag sorting yet. See [Semantic Reordering](docs/semantic-reordering.md).

## Component Atlas

In the demo, enter Inspect mode, bind `examples/index.html`, and select the blank area of the **Component Atlas playground** section (not its heading). Expand Component Atlas, choose one of ten built-in templates and click Insert into source. Review the native confirmation, then save to refresh. New nodes receive unique source anchors. Containers opt in with `data-renderfacet-insert="true"`; direct children must be uniquely anchored static nodes with matching source order. The host constructs fixed templates and appends the selected component; it does not accept arbitrary markup. See [Component Atlas](docs/component-atlas.md).

## Releases

[GitHub Releases](https://github.com/ZJY-HSBL/Renderfacet/releases) is the primary version distribution and milestone history. Completed development versions use immutable `v0.x.y` tags and prereleases. The release workflow runs syntax checks, Node tests, archive checks and a packaged extension-host smoke test before publishing source archives, release notes, VSIX and SHA-256 checksum. Full browser interaction and cross-platform compatibility are not certified. See [release policy](docs/releases.md).

## Browser interaction verification

Run `npx playwright install chromium` and `npm run test:browser`. The Chromium harness loads the exact extension webview HTML, real scripts and demo page using a loopback server. It simulates the native host confirmation/save boundary but executes the actual source patch engines. Coverage includes selection, viewport presets, temporary style edits, source patch/reload, pointer drag, sibling reorder, component insertion and preview-only fallback. Passing release runs attach four real browser screenshots in `browser-screenshots.zip` on [Releases](https://github.com/ZJY-HSBL/Renderfacet/releases). These show the browser test fixture, not VS Code's native workbench. Full in-host webview interaction remains unverified. See [browser tests](docs/browser-tests.md).

## Development history

Every development iteration records its scope, implementation, verification, limitations and next steps in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md). See [AGENTS.md](AGENTS.md) for contributor and coding-agent rules.

## Roadmap

See [architecture and acceptance criteria](docs/architecture.md). Planned capabilities include runtime inspection, source mapping, semantic layout editing, minimal source patches, component discovery, MCP tools and framework adapters.

## License

MIT.
