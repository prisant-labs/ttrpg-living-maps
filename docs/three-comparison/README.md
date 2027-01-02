# Reproduce the Three.js comparison

Open the [interactive comparison](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/three-comparison.html) or the [offline HTML](../three-comparison.html). Keep this evaluation tied to the [shared settlements revision](https://github.com/prisant-labs/ttrpg-living-maps/commit/cd5707ee19458df96d8b6c09a9d6bd622f049c47). For a future update, change the source links, check the bundled Three.js version and recapture every pair together.

## What the control measures

[Plain scene](plain.mjs) imports only Three.js. It deliberately accepts a ready-made survey. It uses terrain boxes, road ribbons, bridge decks and rails, facades, windows and a standard roof per footprint. This represents one small implementation. It makes no claim about what a different team can achieve with the library. Door panels are decorative. The control contains no room mesh, editor or navigation system.

[Capture runner](capture.mjs) passes both scenes through the same Three.js renderer and the same camera object. It copies the release light rig and fog into the control to avoid differences in framing or light settings. The shared rig is a test fixture. The two building and environment implementations differ. The main comparison has no extra glow pass. The separate dusk pair isolates the finish on a single scene. The guild hall triptych switches the culture field on copies of the same survey.

[Interactive module](interactive.mjs) bundles the actual map, model, seeded example and route routines. The comparison plates are browser captures. Three.js itself is used at capture time. No external scripts or images are loaded by the final HTML.

## Build and inspect

From the repository root, use Node 22, npm and Python with Playwright Chromium installed. Use the repository graphics queue if other renders are running.

```sh
npm ci
node docs/three-comparison/build.mjs prepare
python docs/three-comparison/capture.py
node docs/three-comparison/build.mjs
python docs/three-comparison/verify.py
npm run check
```

The capture step writes frames, a contact sheet and camera evidence to `_output/comparison/`. Verify divider alignment on the bridge, hill town and port. Confirm pitched, stepped and rounded roof profiles, two distinct lamp treatments, and the same door position. Captures depend on the browser and graphics stack. Rebuild only for a reviewed update. The public HTML can also be checked by passing its URL to the verification script.

The interaction checks cover three matched pairs, keyboard adjustment, four viewport widths and sixteen combinations of bridge availability and destination. Reopening the lower crossing returns the mill route from 437.2 m to 366.2 m. Two closed bridges isolate the mill, while the forge remains accessible. The test does not measure GPU throughput or establish first-time visitor acceptance.
