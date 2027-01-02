# Shared settlement engine

## Doorway integration

The [study workshop](DOORWAY.md) derives door sockets from the surveyed wall normals. The [asset gate](../engine/settlements/modules.mjs) checks a trusted digest and a deliberately narrow, static GLB layout before the [loader](../engine/settlements/threshold.mjs) parses it. Only 2 × 2.45 m openings on faces at least 4.25 m wide use this hood. Preserve the original sliding leaves, gable, room layout and collision model. Other widths are authoring fixtures. The shared mesh belongs to a single installed kit. Retired views detach instances and release their GPU allocations. A later completion cannot install into a superseding selection.

The [lens](../engine/settlements/threshold-finish.mjs) draws linear scene colour and depth into one optional target. Its four controls precede tone mapping and display conversion. It operates on the Realistic scene only. No plan, player sheet or user interface enters the pass. A missing float target leaves the base treatment. Environment maps light opaque surfaces outdoors without replacing the sky. The [artist recipe](../assets/threshold/README.md) keeps metric UVs separate from the low model's bake atlas.

[Seasonal visits](../engine/settlements/landscape.mjs) compute a separate proposal from the accepted survey. Use its closed edges for the plan, walk and routing and its grade for footing. A flood stage is illustrative. Neither ice nor an elevated water channel is a walking surface. [Floor sheets](../engine/settlements/floor-atlas.mjs) resolve the final room link and use the same rotated local frame as the walker.

[Portal records](../engine/settlements/passage.mjs) carry two explicit destination frames. Only a validated frozen pair may issue a ticket. The host owns storage, nonce consumption, retained editions and blackout on discontinuity. No automatic alignment, gameplay events or save conversion. [Recovery](RECOVERY.md) runs only in Node on explicitly chosen files.

[Visitor exercise](SETTLEMENTS.md) · [Agent handoff](../AGENTS.md) · [Acceptance](acceptance/settlements.json) · [Architecture](ARCHITECTURE.md)

[Compare with plain Three.js](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/three-comparison.html) · [How to reproduce the comparison](three-comparison/README.md)

## Opt-in street studies

[Street studies](STREET-STUDIES.md) extend this base with a separate versioned viewer, [door and stair geometry](DETAIL-WALK.md), [modular buildings](DETAIL-CITY.md), [environment](DETAIL-LIGHT.md), [planting](DETAIL-PLANTING.md) and [compatibility tooling](STUDY-AUDIT.md). The standard editor retains the original guided behavior. Constraints below describe that editor unless indicated.

## What is shared

| Responsibility | Implementation and boundary |
| --- | --- |
| Geography | [Model](../engine/settlements/model.mjs) validates one plain object. Heights are ground metres, x east, z south and y up. IDs are scoped to a survey. Rectangles use centres, width and depth. |
| Port import | [fromPort](../examples/settlements.mjs) projects a revision 1 three-terrace survey. It splits the crossing into approach and deck segments, retaining walking length. Only the adapter assumes that geometry. The [frozen example](../examples/port-settlement.json) carries projected data, including illustrative cultures. |
| Inland generation | [ashbell and dry](../examples/settlements.mjs) use the existing [seeded generator utilities](../engine/generation/random.mjs) for frontage. The terrain tiles, lot slots and street choices are authored or generated from distinct height functions. A frontage seed does not redraw the road network. |
| Routes | The model finds a shortest path by three-dimensional segment length. Ties resolve by stable ID. The temporary closed edge list is supplied per query. An unreachable destination gives an empty path. [Walk sampling](../engine/settlements/walk.mjs) preserves the port study’s convention of facing the outgoing leg at each junction. |
| Plan | [Canvas chart](../engine/settlements/chart.mjs) projects the same centres, rotated footprints, door anchors and waypoints. Ink, stippling and tree marks are decorative. The 2D and 3D vegetation are not surveyed trees. |
| Spatial views | [Scene](../engine/settlements/scene.mjs) assembles [terrain and links](../engine/settlements/scene-ground.mjs), [facades and interiors](../engine/settlements/scene-city.mjs), [batched geometry](../engine/settlements/scene-mesh.mjs) and [sky](../engine/settlements/scene-sky.mjs). A camera samples the same route at 1.65 m eye height. No shared module selects behavior by place name. |
| Light | The [finish pass](../engine/settlements/finish.mjs) extracts bright samples, softens highlights and grades the image. Narrow canvases use fewer samples. The room-specific bounce from the port experiment is excluded. Turning off Glow bypasses the pass. |
| Editor | [Studio](../studio/settlements.mjs) owns transient closures, camera, undo stack and selected lot. Edits create a validated copy. [Build](../studio/settlements-build.mjs) bundles the libraries, local fonts and three validated examples into one viewer. |

## File and adapter contract

The current format requires `version: 1`, an id, name, bounds, ground rectangles, water samples, sites, nodes, edges, start and targets. See the frozen example for exact fields. Doors reference route nodes at wall midpoints. Room links end at room centres. A survey with no journey has no nodes, a null start and no targets. Call `open(text)` for settlement files. Call `edit(world, siteID, {roof, culture})` for new copies and `save(world)` for validated output. These are local data checks, not signatures or permission controls.

[District projection](../engine/settlements/district.mjs) reads an earlier relative-coordinate drawing into a new settlement and a report. It preserves supported centres, footprint rotations and edit locks. One input unit maps to 0.25 illustrative metres. The projection is flat, with approximate materials and a single building family. It invents no entrances, connections or playable distances. Keep the omissions and material substitutions in the report with the original. Never route a saved visit through this adapter. Legacy district drawing, port geography and settlement files have different readers.

The older workshop and crossing editors retain their native readers. No migration runs on first open. The campaign field edition separately embedded a route sampler and adapted its own lighting and recovery controls. A new settlement build does not update that published edition automatically.

## Verification and promotion

Run `node --test tests/settlement*.test.mjs` for a focused check. The route oracle uses all ordered pairs including self pairs in each supplied crossing state. The [geometry tests](../tests/settlement-scene.test.mjs) raycast the actual model at walking eye level and deliberately insert an obstruction. That does not certify a body-sized corridor. Optional PORT_CONTROL points to an authorized source survey and checks projection equality. It is unnecessary for the public tests.

Run `npm run check` and both Python smoke scripts with Playwright Chromium. Inspect the files in `_output/settlement-check`. Compare the plan to the roofs and entrance locations, alternate bridge routes, a changed silhouette and a room looking out. Verify invalid-file recovery, original-example isolation and the WebGL fallback. A browser comparison cannot establish first-visit comprehension or frame times on a real phone.

[Trindle Chalk](../examples/trindle-chalk.json) was authored separately after freezing the viewer. The same offline file loaded it through Open file and reached three declared destinations. The geometry suite retains it as a fourth control. For the next promotion, repeat this with a new unfamiliar survey. Improve clearance, terrain blending, roof detail, water and stairs independently. Keep testable capabilities separate from an entire historical study. Body clearance, procedural layout synthesis, an accessible loft and cross-edition campaign import remain open.
