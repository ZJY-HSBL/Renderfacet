<div align="center">

<img src="media/logo.svg" alt="Renderfacet logo" width="96" height="96">

# Renderfacet

**Design in the runtime. Build in the source.**

</div>

A source-first visual development layer for VS Code. Renderfacet aims to connect a running frontend with its source code, without replacing the editor or locking projects into a proprietary page format.

> Development preview — v0.2.0. Live preview and opt-in read-only Runtime Lens. Visual editing, source mapping and agent tools are not implemented yet.

## Run from source

Requirements: desktop VS Code 1.90 or newer, Node.js 20 or newer.

```sh
git clone https://github.com/ZJY-HSBL/Renderfacet.git
cd Renderfacet
npm run check
npm test
npm run demo
```

Open the repository in VS Code and press F5 to launch the Extension Development Host. Open the command palette and run **Renderfacet: Open Live Preview**. Enter `http://127.0.0.1:5173` and click Open.

For your own project, start its development server in the terminal, then enter its local URL. Drag the preview tab to another editor group and resize it using native VS Code split handles. Use Fluid, Tablet or Phone to change the viewport. HMR is provided by the target development server; the bundled static demo requires manual reload after edits.

## Current scope

- Native VS Code editor tab, initially opened beside the active editor.
- Loopback HTTP(S) preview with explicit navigation and reload.
- Responsive viewport presets (390px and 768px), theme-aware controls.
- Trusted workspace only; scripts run inside an iframe, not the extension host.
- Dependency-free extension and sample app.
- Opt-in runtime inspector: element hover, selection, hierarchy, bounds and computed styles.
- Preview/Inspect modes and session-scoped MessageChannel handshake.

Some applications refuse framing via CSP or X-Frame-Options. Remote development, browser-only VS Code, authenticated external URLs, native mini-program runtime and inspection of non-instrumented pages are not supported in this version. A frame load event is not proof of successful rendering. No Marketplace release or runtime compatibility certification yet.

## Runtime Lens

Start the bundled demo using `npm run demo`, open it in Renderfacet, and select **Inspect** when Lens reports connected. Hover or click an element to examine its bounds, ancestor path and computed styles. Switch to **Preview** to interact with the app normally.

For other local projects, serve `media/protocol.js` and `runtime/lens.js` as development-only assets and load them in that order in the page, after the document element exists. Remove them from production builds. This is explicit opt-in instrumentation, not automatic framework integration. It does not read cross-origin iframe DOM directly, map source files, or edit source. The preview URL must match the instrumented page origin. See [protocol details](docs/runtime-lens.md).

## Roadmap

See [architecture and acceptance criteria](docs/architecture.md). Planned capabilities include runtime inspection, source mapping, semantic layout editing, minimal source patches, component discovery, MCP tools and framework adapters.

## License

MIT.
