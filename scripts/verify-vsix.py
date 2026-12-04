"""Check the actual archive, not the source directory."""
import json
import pathlib
import sys
import zipfile

archive = pathlib.Path(sys.argv[1])
version = sys.argv[2]
with zipfile.ZipFile(archive) as z:
    names = set(z.namelist())
    required = {
        "[Content_Types].xml", "extension.vsixmanifest",
        "extension/package.json", "extension/src/extension.js", "extension/src/webview-html.js",
        "extension/src/source-controller.js", "extension/src/source-graph.js",
        "extension/src/patch-engine.js", "extension/src/style-engine.js",
        "extension/src/reorder-engine.js", "extension/src/component-atlas.js",
        "extension/media/preview.js", "extension/media/preview.css",
        "extension/media/protocol.js", "extension/media/logo.svg",
        "extension/media/icon.png", "extension/runtime/lens.js",
        "extension/node_modules/parse5/package.json",
    }
    missing = required - names
    if missing:
        raise SystemExit("Missing package entries: " + ", ".join(sorted(missing)))
    forbidden = ("extension/test/", "extension/host-tests/", "extension/.github/",
                 "extension/.vscode-test/", "extension/dist/", "extension/node_modules/@vscode/vsce/",
                 "extension/node_modules/@vscode/test-electron/")
    if any(name.startswith(forbidden) for name in names):
        raise SystemExit("Development files leaked into VSIX")
    manifest = json.loads(z.read("extension/package.json"))
    assert manifest["version"] == version
    assert manifest["publisher"] == "zjy-hsbl" and manifest["name"] == "renderfacet"
    assert "extension/" + manifest["main"].removeprefix("./") in names
    assert z.read("extension/media/icon.png").startswith(b"\x89PNG\r\n\x1a\n")
    assert z.testzip() is None, "Corrupt zip entry"
    print(f"Verified VSIX: {archive.name}; {len(names)} entries, {archive.stat().st_size} bytes")
