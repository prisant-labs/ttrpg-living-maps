# Settlement studio

[Open the studio](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/) · [Illustrated examples](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/atlas.html) · [Technical description](SETTLEMENT-ENGINE.md) · [Acceptance record](acceptance/settlements.json)

For detailed materials, free exploration, doors and stairs, open [Street studies](STREET-STUDIES.md) and import a saved survey on a copy.

## Take a three-minute tour

1. **Vesperreach** · Follow the gold marker from Upper Ward to The Last Glass. The route drops nine metres. Switch from Plan to Bird’s-eye to Walk without losing your position. Use the distance slider or ▶. At 83 m press ↶ to look back through the door. Try Dusk, then switch Glow off and on. Glow filters the image. It does not move the sun.
2. **Ashbell Vale** · Choose the mill. Close the low crossing and watch the highlighted route take the high bridge. Close the second crossing to cut off the mill. Choose the forge on the near bank. A closure changes a journey and leaves the stored roads intact.
3. **Hearth Tor** · Follow the road to the hill tower. This settlement has a street loop, no channel and no bridge. The same route and drawing tools still work.

### Try a fourth place

Download [Trindle Chalk](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/trindle-chalk.json) and choose Open file. A separate author made this 19-lot town after the viewer was built. Follow the rotated loop to the Skyloom and look back through its front door. Compare the 102.1 m stair route with the 70.9 m walk to Madder Exchange. The [data](../examples/trindle-chalk.json) is separate from the three bundled examples.

## Edit and keep a copy

In the plan, select a roof or choose a building from the list. Try the guild hall in Ashbell Vale. Choose Frame building in Bird’s-eye, then switch among elven, dwarven and gnomish traditions. Look at the roof profile, window rhythm and doorway. Return to the plan and check that the lot and route stayed in place.

Drag to pan the plan or turn the scene. Use + and − to zoom and ⌖ to reset the camera. The small map returns you to the plan. The studio records up to 20 undo steps in this open copy. Save PNG exports the current drawing or 3D view without controls.

**Save map before changing settlements or reloading.** Open file reads a version 1 settlement JSON document. Built-in examples always start fresh. An opened file becomes a separate choice. Only the most recent import is retained. Locked buildings stay read-only. A save keeps the buildings, map and surveyed routes. It leaves the current camera, light, bridge closures, animation and undo history behind. A refused file should leave the current map in place.

## Local use and limits

On Node 22, run `npm ci` and `npm run check`, then open `_output/settlements/index.html`. Take the notices and examples alongside the page when redistributing. All three built-in surveys work offline. WebGL 2 is required for spatial views. The plan remains available if WebGL or the scene budget prevents a 3D preview.

These miniature settlements have authored streets and generated building details. Heights, distances and room furnishings illustrate the design. Movement follows surveyed lines. A visible building need not have an entrance, and storey counts do not imply navigable upper floors. This release does not promise free movement, tactical clearance, weather simulation, or visual parity with every research edition.

### Older maps

Use [Quench Cut](QUENCH-CUT.md) for earlier workshop and river saves. Keep each campaign edition with its own viewer and save files. The settlement studio cannot open or overwrite a campaign journal. Developers can make a one-way projection of supported district drawings as described in the [adapter notes](SETTLEMENT-ENGINE.md). Keep the original as the authority.
