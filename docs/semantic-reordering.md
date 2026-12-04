# Semantic Reordering v0.7

Runtime Lens checks an explicitly opted-in parent with Flex/Grid display, all children uniquely anchored, natural order, no significant text or comments, no hidden/out-of-flow children and no explicit grid placement. The editor shows adjacent earlier/later proposals in DOM/source order, not necessarily geometric screen directions. No live DOM reparenting: runtime components may have state or event dependencies.

The host checks the bound HTML revision, unique parent and child anchors, actual source order, exact AST ranges, whitespace-only separators, explicit closing tags and static supported subtrees. It refuses comments, dynamic/mismatched children, template contents, unsafe elements, and duplicate IDs across the document. A narrow source patch swaps the two adjacent subtree byte sequences while preserving their intervening whitespace and unrelated code. Reparse and verify the complete group against the new order, then require native confirmation, realpath and revision checks before WorkspaceEdit. Save reloads the preview.

Opt-in means the user accepts the application's semantic reorderability. The checks do not prove absence of script, CSS nth-child, accessibility or business-logic dependencies. No framework component reordering, drag target insertion, multi-item transactions, cross-parent moves or live DOM reorder in this version. Browser and VS Code host acceptance pending.

Manual acceptance: run demo, bind examples/index.html, select middle card, choose earlier/later, verify proposal, confirm, save, inspect new order, undo/save. Try a container without opt-in or explicit grid placement, and stale or duplicate anchors.
