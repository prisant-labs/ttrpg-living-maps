# Street studies

[Open the 0.1.0 visitor study](https://projects.prisantlabs.com/ttrpg-living-maps/releases/0.1.0/phandalin/) · [Compare six views](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/phandalin/compare.html) · [Audit existing maps](STUDY-AUDIT.md) · [Edit a settlement](SETTLEMENTS.md)

## Choose a style

In the [offline kit](https://github.com/prisant-labs/ttrpg-living-maps/releases/tag/engine-v0.1.0), unzip the folder and open `index.html` in a WebGL 2 browser. Start at the default village or select another of four sample surveys. The [online visitor edition](https://projects.prisantlabs.com/ttrpg-living-maps/releases/0.1.0/phandalin/) adds a fifth, separately published fan study.

- **Illustrated** draws contours, tinted paper and shaded hatching over the detailed buildings. Use it to read the roofline or doorway.
- **Miniature** gives the same buildings painted colors and a narrow band of focus. Try it from above.
- **Realistic** combines detailed geometry, scanned surfaces and environmental lighting. This is a stylized study. Try the door frame at dusk.

The overhead drawing keeps one legible treatment. Switch between the three styles during Explore without restarting your walk. Diagnostic views without doors are unavailable while exploring. If WebGL is unavailable the plan stays usable.

The [quest map companion](https://projects.prisantlabs.com/ttrpg-living-maps/quest-styles/styles.html) is a separate opt-in edition. Use the Style button in Aerial or Walk. The three marked exceptions change the rendered image only. Choose Field to return to the starting treatment. A new visit opens in Field unless a style link selects another view. Saves stay separate. Keep the previous kit to resume older visits. The GM presents the reviewed player sheet separately.

## A two-minute walk

1. Follow the red line on **Plan**. In **Bird’s-eye**, drag to orbit the marked building. The triangle on the drawing and marker in the model use the same position.
2. In **Walk**, move the slider to just outside a door. Leave it there. Switch the treatment at top left. First try Original model, then Materials, Architecture and Atmosphere one at a time. The original settlement renderer provides the baseline on the same survey. The comparison does not reproduce an older campaign renderer.
3. Choose **Realistic** to combine the changes. Try **Dusk**, **Rain** and **Animate**. Try **Lightweight** to trade texture relief, geometry and drawing resolution for lower rendering cost. Neither mode is a photographic reconstruction.
4. **Explore** puts you at the current point with collision checks. Move with WASD or the arrows on screen. Drag to look around. E opens a nearby door. Step clear before you close it. Use **Stairs** to jump to the foot of a supported staircase, walk forward, then look back and descend. These are model previews. A shortcut into a building never grants access in a game.
5. Check your position from above and return to Explore. Choose Walk to resume the original guided route. A new destination resets exploration. Field notes shows special assumptions for this survey.

## Older maps

Start with [the compatibility report](STUDY-AUDIT.md). The **Open JSON** button in Field notes reads a v1 settlement, an earlier unversioned relative drawing or a pinned study. A drawing can produce approximate footprints only. A missing path disables walking. With WebGL unavailable use the plan. **Save study** writes a separate file with its survey, supplemental objects and study format. Keep the original source, visit, downloaded viewer and notices together. Study files omit camera, temporary doors and player knowledge. Returning to an earlier viewer requires the earlier survey. This viewer never updates a distributed campaign.

## How it fits together

Build with Node 22 using `npm ci` and `npm run check`. Open `_output/study/index.html` from disk. The default build includes the valley, dry hills, independent chalk town and port. A maintainer can supply a reviewed visitor copy as the first example with `node studio/study-build.mjs PATH_TO_SURVEY.json`. The optional second argument is a trusted, maintainer-owned JSON dictionary of link titles and URLs. Preview files can contain private notes. Review inputs before publishing any bundle.

| Layer | Responsibility and evidence |
| --- | --- |
| [Edition](../engine/settlements/detail-edition.mjs) | A versioned envelope around one validated settlement. Optional plot outlines, market props and ground markings add art. Only graph edges authorize guided routes. Runtime changes require a new identifier when compatibility changes. Keep exact viewer bytes with an offline copy. |
| [Composition](../engine/settlements/detail-scene.mjs) | The existing scene accepts an optional kit. Its standard path stays independent of the photographic assets. The study assembles fixed combinations of materials, geometry, environment and budget against the same view. |
| [Light and texture provenance](DETAIL-LIGHT.md) | Six CC0 surface sets, derived color variation, surface normals and roughness, wet response and distance haze. Rain is a camera effect suppressed in occupied rooms. Ripples animate on supplied channels. No hydrologic simulation. |
| [Buildings](DETAIL-CITY.md) and [planting](DETAIL-PLANTING.md) | Repeated parts, materials, props and seed-driven botanical detail. Authored styles remain illustrative. No external model loader is required. |
| [Travel](DETAIL-WALK.md) | Shared local wall, furniture, door and stair dimensions. A standing walker has horizontal clearance and bounded elevation steps. This does not certify all overhead clearances or yield unrestricted collision across all maps. |
| [Acceptance](acceptance/settlements.json) | Run `python scripts/study-smoke.py` in the [browser environment](ORCHESTRATION.md#verification). Compare the images in `_output/study-check/` and test the actual distribution separately. A valid start is only the beginning of a traversal test. |

The [table presentation engine](PRESENTATION-ENGINE.md) has a different job. It checks staged display, motion and disclosure contracts. A verified display adapter does not supply building dimensions, street topology or an enterable interior. The study viewer remains separate from the game table. The agent-facing interface is the read-only inventory and explicitly requested copy generation. There is no installable agent plug-in here.
