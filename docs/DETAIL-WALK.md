# Free walking in detailed settlements

[Survey model](SETTLEMENT-ENGINE.md) · [Walking implementation](../engine/settlements/detail-walk.mjs) · [Shared room layout](../engine/settlements/detail-walk-layout.mjs) · [Door meshes](../engine/settlements/detail-walk-doors.mjs) · [Tests](../tests/detail-walk.test.mjs)

## Try a door and an upper room

Approach a door head on. A closed door stops you. Within two metres, use the door control, cross the threshold, then close the door from a step inside. Try closing it while standing in the opening. It should stay open.

In a furnished two-storey room entered from the south, turn right just inside the door. Find the foot of the stair along the right wall. Line up with its centre before climbing. Walk past the last step and turn left on the landing. To return, approach the same top step from the landing. The rail prevents walking sideways off the stair.

## Integration

Call `freeWalk(world, options)` with a validated settlement survey. Supply optional `start` in world metres with y measured at the feet, `obstacles` as solid footprints with x, z, w, d and optional angle in degrees, `closed` as blocked edge IDs and `open` as door node IDs. The default start is the survey's start node. Doors start closed. Refuse a blocked spawn and keep the last usable view.

- `read()` returns a fresh pose with x, y, z, site ID or null, level, nearest door ID or null, open door IDs and a blocked flag. Level 1 denotes the upper floor. The tread height itself is carried by y.
- `move(dx,dz)` takes a world displacement of at most 256 metres. Scale keyboard motion by elapsed time and rotate by the camera heading before calling. Each sample advances at most eight centimetres. A collision can stop movement early or allow sliding along a free world axis. Use the returned pose even when blocked.
- `toggle()` changes the nearest door within reach on the ground floor. It refuses to close a leaf on the visitor. The renderer calls `detailDoors(scene,world)` once for the detailed model, then passes the returned function the open ID array on change. An omitted array leaves passages open for guided views.
- Keep controls, visitors and camera state outside saved geometry. Rebuild the visit after a survey edit. Discard the preview and reopen the retained survey to undo the experiment. A GM must review inferred movement and sight lines before play.

## Scope and checks

The standing visitor uses a 0.29 m horizontal radius and 0.26 m maximum change of support height per sample. The simplified model checks rotated walls, marked openings, shared furniture footprints, supplied props, terrain, water, road strips and bridge and stair rails. A second floor requires a door, at least two storeys, width at least seven metres, depth at least eight metres and no door on the local east wall. A straight 18-tread stair rises 3.35 m. Higher storeys are visual only.

Use this as a preview. It assumes a single outdoor support surface with clear headroom. It does not simulate crouching, jumping, falling, stacked outdoor routes, overhead collision, individual trim pieces or decorative planting outside the obstacle list. Water checks approximate the illustrated shoreline. A survey can validate while still having a path too narrow for a standing visitor. Preserve guided access when free walking encounters an obstruction.

Run `node --test tests/detail-walk.test.mjs`. Cases cover the port stair and bridge, branching valley, dry town, door state, rotated rooms, ascending and descending two layouts, blocked obstacles, water and invalid input. Also inspect the door, stairwell, landing and return trip in the rendered viewer before publication.
