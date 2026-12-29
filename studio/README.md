# Studio

Run `npm ci` and `npm run check` from the repository root with Node.js 22. Open `_output/crossings/index.html`. After edits, use `npm run build` to rebuild the standalone page and its third-party notices.

[Three Crossings](../docs/THREE-CROSSINGS.md) binds the [controls](crossings.html) to the [shared engine](../engine/) through [crossings.mjs](crossings.mjs). The browser owns the camera, current selection, weather, one undo step and file downloads. The engine owns site generation, geometry, editing, rendering and movement.
