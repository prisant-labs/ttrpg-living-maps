# Living Maps

Keep shared instructions here. Claude Code imports this file through `CLAUDE.md`.

## Working agreements

- Read [the overview](README.md) and [architecture](docs/ARCHITECTURE.md) before changing a boundary.
- Keep one editable map. Both renderers and the studio consume the same accepted geography.
- Keep map logic in the engine. Claude Code and Codex adapters translate requests and show results. Either host must work independently.
- Give 2D and 3D equal attention. When changing a view, inspect the artwork as well as running the tests.
- Use original, redistributable examples. Keep private research, campaign material and working files under `_local/`. Put generated editions under `_output/`.

## Checks

Use Node.js 22. Run `npm ci` on a fresh checkout and `npm run check` before committing. The checks cover the repository and example data. Document any additional manual or visual verification with the change.

Three Crossings includes experimental 2D and 3D renderers. No installable plugin is available yet. Describe proposed features as plans until they work.
