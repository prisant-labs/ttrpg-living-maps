# Quench Cut

An illustrated map, a model, a walk and two floor plans share a single editable district. [Open Quench Cut](https://projects.prisantlabs.com/ttrpg-living-maps/quench-cut/) or [download the offline kit](https://projects.prisantlabs.com/ttrpg-living-maps/quench-cut/Quench-Cut.zip) and extract it before opening `index.html`.

To build locally, run `npm ci` and `npm run check` under Node 22. Open `_output/ravine/index.html`. Keep `notices.txt` and the three example JSON files with it. The local viewer matches the offline edition. The website adds a link to the kit and downloads the samples directly. Playing and editing require no service, account or agent.

**One minute at the bench.** [Start with fixed exposure](https://projects.prisantlabs.com/ttrpg-living-maps/quench-cut/?wave=13&view=bench&lock=1). Choose **Extend** and look at the copper disc in the workshop. Choose **Keep change**, then **Save map**. Try **Undo** and the sunlight should return. Choose **Reopen** and select the downloaded JSON. Return to **Bench** to see the shade again.

## Start with three changes

1. **Wave 11 · Ravine streets.** Open Map. Find the copper shop between two bridges. Under **Routes & levels**, trace the Cliff circuit, then try the Step-free return. Choose **Walk from start** to take control. From Kiln Court, change the bend, discard the change and pin a parcel before regenerating the street. Compare the two banks in Bird’s-eye.
2. **Wave 12 · Workshops.** Select **Door**. Enter on the low street, follow the floor marks past the gauge and climb to the exit ten feet above. Press F at the landing. Compare Lower with Upper, turn sideways and find Pattern Hall. Try closing the side passages. The Weigh House, copper shop and Pattern Hall each keep their own public entrance. The exterior ramp route still connects both streets.
3. **Wave 13 · Light & rain.** Keep the original left window. Choose **Bench**, lock exposure, and try **Extend**. A new shadow should cover the copper sample. Scroll to the section diagram. Discard, close the shutters and look again. Compare the outside street on **Show light on the plan**. The dots show direct sun where sampled. A blank zone can also be outside the sampled region. Open the lighting controls and remove the sun to test the explanation. Use the slider to step from rain to clearing without moving the camera.

## Reopen a saved town

**Save map** downloads an editable JSON survey. **Save image** exports a picture. Reopening a Quench Cut survey restores its geometry and resets the camera, weather, route selection and undo history. Save changes before opening another town.

| File beside the viewer | What to look for after choosing **Reopen** |
| --- | --- |
| `wave-11.json` | A six-foot uphill bend at Kiln Court |
| `wave-12.json` | An elven workshop on the opposite shelf with the entrance on the right |
| `wave-13.json` | The extended awning above the copper sample |

An earlier Three Crossings or Riverlands town opens in a separate panel. Use **Return to Quench Cut** to close it. This keeps the older survey in its original format. A file with altered geometry or an unsupported version is refused. If that happens, keep your original and reopen it in the edition that created it.

For maintainers, run `node --test tests/ravine-compatibility.test.mjs` after installation. Its [frozen saves](../tests/fixtures/ravine/) come from the [December 30 public edition](https://github.com/prisant-labs/ttrpg-living-maps/tree/c8efa332370ea10649a00f0ee71211d341413b63). They preserve the Riverlands high tide example (`labs/waves/riverlands/wave-10.json`) and the workshop awning (`quench-cut/wave-13.json`). Keep these files unchanged when revising the generator. A new format needs an explicit compatibility decision and its own example.

## Movement and editing

Drag on a drawing to pan. Drag the model to orbit. Use the wheel or plus and minus to zoom. On foot, drag to look, use WASD or arrows to walk and turn, and hold Shift for a faster walk. On touch, hold the four on-screen arrows. Press M for Map, B for Bird’s-eye, V for Walk and F for Floor. The floor follows the visitor’s elevation on entry, changing at the halfway point. The triangle on the map becomes an outline when the walker occupies the other level. Select Both to see complete routes. A route shows the path and provides a start. The user steers the walk.

Landmark jumps deliberately move the visitor. Map or model selection inspects a building. A selected parcel can be pinned on the Streets tab. Proposed edits update the views together before acceptance. Choose Keep change or Discard. Escape discards a pending edit. Undo remembers the last accepted edit. Removing an occupied link requires a known entry side. Preview shows the return. An impossible fit leaves the previous survey intact.

Each study starts with the same workshop reservation. Set the sash on the other side before moving a door into its bay. Changing construction changes more than the finish. Inspect the gnomish return stair, dwarven piers, elven open void and human straight flight in Floor. Only the three reserved buildings open. The streets, bridges, ramps and alley remain public.

## What drives the views

- [Survey transactions](../engine/ravine/survey.mjs) validate settings, regenerate both parts, keep the walker on a supported surface and compare imports with a fresh deterministic survey. The saved format is `living-maps/ravine` version 1. Trial builds with changed geography may require the original inputs instead of importing a development file.
- [District survey](../engine/ravine/district/survey.mjs) fits infill to a street and retains parcel provenance for pins. The profile and seed alter the ledges, road and frontage around fixed main connections. The two development profiles share their main stair, bridge and landmark locations. Neither was independently withheld.
- [Buildings](../engine/ravine/rooms/survey.mjs) describe walls, openings, equipment, linked rooms, stair cells and routes. [Walking](../engine/ravine/rooms/travel.mjs) checks room and link surfaces first, with street fallback only outside their jurisdiction. A previous elevation distinguishes the underpass from its gallery. Visible steps use a continuous walking slope.
- [The chart](../engine/ravine/chart.mjs) composites the two Canvas drawings, traveler, route and section. [The model](../engine/ravine/stage.mjs) builds Three.js batches and a camera from the same survey. [Lighting](../engine/ravine/light/index.mjs) derives occlusion from the uncut geometry, even when the illustration hides a roof. All studies share this drawing and lighting code. Study numbers introduce controls and geometry.
- [The light field](../engine/ravine/light/field.mjs) projects solid triangles for rain and sunlight. The plan can use the same meshes on the CPU without a WebGL context. It samples the street, upper lane, lower shop floor and bench according to level. An exact ray tests the copper at the finishing bench. At the original window the sunlight rises two feet for every foot south, crossing the window and then the deployed awning. The section shows that path, independent of weather intensity. The central gauge is a different work surface.
- [Studio](../studio/ravine.mjs) handles view, visit, animation and edit history. [Examples](../examples/ravine.json) list reproducible starting edits. The [build](../studio/ravine-build.mjs) embeds the existing edition for compatibility and leaves it separately usable.

## Limits of the experiment

This is a fixed workshop block in a family of stepped ravines. Arbitrary parcels, rotated building fits, free object placement and a general terrain planner remain open. Cutaway removes layers and roofs. The elevation diagram is schematic. Only the light section traces an actual ray. The route overlay is suppressed on single levels to avoid misleading crossings. Weather and light are illustrative. Saved files preserve the town, not a recording of the visit.

For slower devices try Economy lighting, pause animation, or use the drawings. Reduced motion starts paused and switches the clearing demonstration between endpoints. The plan can stay usable without WebGL. Rendering speed on one desktop says little about phones or sustained laptop performance. Independent wayfinding and accessibility studies remain open.
