# Three Crossings

[Open the editor](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/) · [Compare all three places in Labs](https://projects.prisantlabs.com/ttrpg-living-maps/labs/?series=Wave+5#archive) · [Architecture](ARCHITECTURE.md)

One browser build contains three original settlements. Each has a river, a bridge, a street network and a furnished two-story landmark on each bank.

| Place | Where to look |
| --- | --- |
| [Aureleaf](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/?world=canopy&view=high) | Follow the suspended walk between trees above the falls with your eye. Find Starling House by its three spires. |
| [Cinderdeep](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/?world=forge&weather=dusk&view=high) | Look for the sparks above the stone foundries. Compare the steep approach to the Brazen Anvil with the banks at Brinewick. |
| [Brinewick](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/?world=port&view=harbor) | Look downstream at the moored boats. Find the blue-green roof and signal masts of Mariner House on the east bank. |

## Take a route

1. Choose **Map**. Select a named roof or switch banks with the double arrow beside the landmark name. **Trace route** draws the approach from the bridge.
2. Choose **Bird’s-eye** to compare the street and entrance. Try **Rain** and **Dusk**. The play button controls the animation independently of walking.
3. Choose **At the door**. Walk forward with **W**, back with **S**, or sideways with **A** and **D**. Drag or use the left and right arrows to turn. Hold **Shift** to hurry. The on-screen arrows also move and turn.
4. Enter and turn toward the stair, or choose **Stair foot** and hold **W**. Press **F** to see your floor and **F** again to keep walking. At the top, cross the landing to the middle and turn toward the front window. Press **M** to check the map.
5. Move the entrance, reverse the stair or change the room dimensions. A rear wing adds a second exit. Try walking through the old entrance and then the new one.
6. Choose **Regenerate** with a different seed. The secondary streets, cottages and plantings change around the two reserved lots. Leaving the seed unchanged advances to a new seed. **Undo** restores one prior revision.

**Save town** downloads the current settlement as JSON. **Reopen** checks the survey against its recipe before replacing the open town. Keep the downloaded file for another visit. Switching tabs in the editor retains the three surveys in memory until the page reloads. **Save view** exports the current canvas as a PNG.

## Build and reuse

Use Node.js 22. From the root, run `npm ci` followed by `npm run check`. Open `_output/crossings/index.html`. The [build](../studio/build.mjs) bundles the engine, Three.js, fonts and studio into the page. Distribute the accompanying `notices.txt` with it. The illustrated maps can run without WebGL. The spatial views require WebGL 2.

The [generator](../engine/generation/world.mjs) runs in Node.js and the browser. No model call, account or generation service is required.

```js
import { generate, edit, reseed, reopen } from './engine/generation/world.mjs'

const town = generate('forge', 'ore-12')
const altered = edit(town, 'east', { w: 40, d: 28, bay: -7, side: 1, wing: true })
const second = reseed(altered, 'ore-13')
const restored = reopen(JSON.parse(JSON.stringify(second)))
```

The three profile keys are `canopy`, `forge` and `port`. A site fixes the river shape, terrain, crossing and two landmark lots. The generator exports `dimensions` for the supported combinations. The seed accepts 1–40 ASCII letters, digits, underscores, dots and hyphens, starting with a letter or digit. Survey version 1 stores computed geometry and inputs. Import expects the exported structure and field order, with numeric comparisons rounded to six decimal places. This is an experimental interchange format.

[Terrain](../engine/geography/terrain.mjs) and [travel](../engine/geography/travel.mjs) determine where a visitor can stand. The [atlas](../engine/rendering-2d/atlas.mjs), [floor drawings](../engine/rendering-2d/floor-plan.mjs) and [scene](../engine/rendering-3d/scene.mjs) use the same survey. [Light and weather](../engine/animation/light.mjs) add visual motion and shelter effects. Three.js handles scene rendering. Site layouts, local geometry, entrances, furnishings and navigation come from this repository.

## Scope and verification

Both named landmarks are editable and enterable. Cottages, elevated walks, watchtowers, boats and wharves are scenery. The main bridge and surrounding streets are walkable. Water, mist, illumination and rain use visual approximations. The bird’s-eye view has a fixed camera. Free navigation is available at street level. There is no sketch importer or installable plugin.

The [tests](../tests/) cover seeded replay, protected lots, geometry, wall openings, stairs, furniture, movement and weather placement. Browser verification for this edition included switching sites, selecting roofs, checking the illustrated and spatial views, climbing both stairs in each settlement, using rear exits, editing and regenerating, downloading a PNG and reopening a survey. Chromium layout checks covered 320–1360 CSS pixels. Physical phone performance remains unmeasured.
