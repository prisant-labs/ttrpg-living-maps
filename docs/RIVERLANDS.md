# Riverlands · Five playable experiments

[Watch the water rise in Tidevault](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=10&world=port&view=quay) or [start above the delta](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=6&world=port&view=high). The illustrated map, floor plans, bird’s-eye camera and walk share one editable town. The scenes run locally in the browser and require no model calls.

## Try each change

| Experiment | What to try |
| --- | --- |
| [Wave 6 · Contours](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=6&world=port&view=top) | Follow Reedmouth’s channels. Choose Basalt Rise for switchbacks or Windbough for ring roads. Turn on **Gray model** to compare the land and streets without the usual palette. Drag to orbit and scroll to zoom. |
| [Wave 7 · After rain](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=7&world=canopy&view=door&weather=rain) | Pause at the door. Toggle **Show original** to compare the stones and timber from the same spot. Move the entrance and watch where the roof keeps the approach dry. Switch to **Clearing**. |
| [Wave 8 · Skylines](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=8&world=canopy&view=door&bank=east&weather=clearing) | Change the workshop to an elven hall, dwarven forge or human warehouse. Compare its outline, courtyard and side gate in the floor plan and from the street. Resize the lot and move the stair. |
| [Wave 9 · High roads](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=9&world=forge&view=lift) | Ride the lift and walk the span. Look for the level marker on the map. Try the [canopy crossing](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=9&world=canopy&view=lift&level=1) and [Reedmouth quay](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=9&world=port&view=quay) for two more routes. |
| [Wave 10 · Storm tide](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=10&world=port&view=high&weather=rain&tide=high) | Select **Low tide**, visit the quay, then choose **Storm tide**. A traveler caught on a flooded pier returns to the bridge. Open the [flooded map](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=10&world=port&view=plan&tide=high) and trace the dry route. Lower the water to reopen the piers. |

Use **WASD** or the on-screen arrows to walk. Drag to look around. Use **M** for the map and **F** for the floor plan. **Save view** captures an image. **Save town** stores an editable survey. Save before switching experiments. A launch link selects a starting view and does not contain your edits.

## Reproduce a town

Build with Node.js 22, `npm ci` and `npm run check`. Open `_output/crossings/index.html` in a WebGL 2 browser. Choose **Reopen** and select any of the five generated JSON files beside it. Each history entry also offers a sample town. The [recipes](../examples/riverlands.json) specify the seed, site, edition, protected edits and optional flood state. The [build script](../examples/riverlands.mjs) checks each save before writing it.

```js
import { generate } from './engine/generation/world.mjs'
import { openMap, saveMap, tide } from './engine/geography/storm.mjs'

const port = generate('port', 'harbor-bells', { east: { style: 'human', wing: true } }, 10)
const file = JSON.stringify(saveMap(tide(port, true)))
const restored = openMap(JSON.parse(file))
const dry = tide(restored, false)
```

The [original Three Crossings viewer](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/) stays available. Calling the generator without an edition still produces its survey format. The new viewer opens those surveys. Use the new viewer for Riverlands saves.

## Scope and checks

- Street patterns, reserved lots, harbor beacons and lift sites follow authored rules. The seed varies the town within those constraints. Tidevault was used during development. It is a fourth site, with no claim of a blind test.
- Each site has two editable, enterable landmarks. Roof and courtyard forms vary across traditions. They share stair and loft logic. The other houses, boats, clockwork and beacons serve as scenery.
- Two synchronized lifts carry the traveler. A save preserves the town and tide. It leaves the camera, animation time and lift position to the next visit.
- The storm switches between two water elevations six feet apart. It changes the shoreline, walkable surface and route together. The weather selector independently controls the light and rain.
- Checks include [terrain](../tests/terrain.test.mjs), [surface response](../tests/materials.test.mjs), [architecture](../tests/skyline.test.mjs), [travel and tide](../tests/transit.test.mjs) and [recipe round trips](../tests/riverlands.test.mjs). Rendered review in Chromium covered matched views, camera controls, upper crossings, flooded piers, edits, older saves and narrow layouts. Physical-device performance and unaided wayfinding remain open.
