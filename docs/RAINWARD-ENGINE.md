# Rainward integration

[Build](../studio/crossing/build.mjs) reads the angled Ashbell example and Trindle survey. The street view projects the selected wall and opening into a local frame. The valley and paper views use world metres from that same source. Procedural room scenery, relief vegetation symbols and door study fixtures are display geometry. They never create a surveyed destination. The scene is isolated from current viewers and uses no persistence. See the [acceptance record](acceptance/rainward.json).

## Doors and visibility

The [studio adapter](../engine/settlements/study-crossing.mjs) checks both legs against fixed local end poses and the immutable study descriptors. It stages a fresh trip and commits the receipt only after the second observation and crossing agree. It holds no live campaign authority. Its level 4.8 m approach and 4 m return-side segment describe this sill illustration only. The regional approach follows the original grades, widths and destination nodes.

[Opening](../engine/settlements/opening.mjs) drives the leaf angle, coverage and crossing ticket. Cancel restores the previous safe pose. The [passage reader](../engine/settlements/route-passage.mjs) separately admits reciprocal measured portals. Use guardedPassage with two current endpoint observations tied to the action party, revision and matching body. The host authorizes the request and serializes compare-and-write. The pure reducer alone grants no access. Neither protocol turns a generic travel link into a measured arrival.

[Player output](../engine/presentation/masked-player.mjs) uses detached approved art plus an explicit mask. Every animated frame ends with the mask and opaque black outside. Never forward the viewer, camera, raw receipts, visibility decisions or GM sheets. Losing focus, switching worlds, interruption and renderer failure retire the send. [Cavern](../engine/settlements/cavern.mjs) is a separate geometric query experiment. Its answer cannot grant disclosure.

## Rendering and travel

The [storm front](../engine/settlements/weather-front.mjs) takes normalized progress and the verified landscape. Its display state leaves the clearance survey unchanged. The [short hall example](../examples/shallow-hall.mjs) supplies measured openings, treads and furniture to the atlas without enlarging a site or adding a route node. In Riverlands, [lift motion](../engine/geography/transit.mjs) uses the opt-in vertical path sampler. A cage retains a heading along the shaft and refuses a blocked landing. Ordinary routes keep their slope checks. See [both cage examples](../examples/lift-rides.mjs).

The measured pair must use one unit. Retain the generic reader for proposals, unscaled travel and reference arrivals. The cavern experiment accepts one projected channel column per feed. The optional combine setting selects maximum or sum, with cap applied after combination. A positive stage can select an explicit activeWidth. It does not interpolate a new bank shape. Surveyed grades are world-axis rise per horizontal metre. Unsupported level-specific feeds fail. Geometric sight requires surveyed support and a standing eye no higher than 2.1 m. See [synthetic quarry tests](../tests/cavern.test.mjs).

[Porch](../engine/settlements/porch/index.mjs) checks source dimensions and approved free volumes, validates modules and disposes stale loads. A frame fit alone does not approve a canopy or stone. The inward moving door stays procedural. The optional outward pair is independently tested. [Study optics](../engine/settlements/study-optics.mjs) owns the reversible maps and lens passes. No pass processes a player frame. Textures, reconstructed props and notices ship locally. No capture software or photograph collection is required to run this example.

[Valley](../studio/crossing/valley.mjs) calculates seasonal cover and closures, then [checks the centreline](../engine/settlements/clearance-route.mjs) for two standing bodies in both directions. A larger body can fail a route that looks connected. Avoidance changes the proposed itinerary. A closure changes movement. Unseen leaves on other links are assumed open. The route marker is a survey tool. The older street study keeps its own guided journey semantics. The [print reader](../engine/settlements/route-atlas.mjs) accepts explicit hold and avoid inputs so an unsafe route contributes no marks.

## Riverwalk readers

| Reader | Input to the eligibility command | Boundary |
| --- | --- | --- |
| [Current](../engine/settlements/current.mjs) | A wet survey | Draw the same sampled position in both views. Stop is a fraction of channel distance. Travel is a fraction of simulated time. The head can slow or stop without changing navigation. |
| [Cistern](../engine/settlements/cistern.mjs) | World, site id and optional alternate boolean | Recompute from a matching landscape. Litres in equal additional stored litres plus outflow. A basin retains the discharge. A channel receives it. No cumulative weather or saved inventory. |
| [Stone courses](../engine/settlements/masonry.mjs) | World, doorId and unsigned 32-bit seed | Course geometry fits the centred study sill. Keep the original wall and disable the ten base blocks while showing a bond. |
| [Window sight](../engine/settlements/window-sight.mjs) | World and doorId | Use the observed study leaf and sill coordinates. Signed turns range from −1 to 1. The marker models the local wall, bars and door. It cannot certify distant visibility. |
| [Roof forms](../engine/settlements/roof-form.mjs) | World and unsigned 32-bit seed | The same tiles inform the plan and relief. Unsupported lots fall back. Caps are cartographic and do not redefine shelter, drainage or lot sizes. |

See [eligibility examples](../tests/eligibility.test.mjs) for exact JSON keys. A compatible input permits a separate review. Return to the unchanged survey by closing the workshop. No new visit format or release migration is needed.

## Recovery and editing

### Read each recommendation independently

The [Rainward policies](../scripts/eligibility/rainward.mjs) use separate inputs. See [qualifying and rejected examples](../tests/eligibility.test.mjs) for each capability.

| Input | What a positive check means |
| --- | --- |
| Survey | A contour, exposed winter path or moving front can be drawn on a preview copy. Each has its own test. |
| World and site | The landing guide accepts this stair. Add a proposed `after` roof material to check edit and undo separately. |
| World and aperture | A centred standing body can occupy this measured sill. Check both approaches and the rendered frame before use. |
| Rail in feet with yaw | The sampler handles vertical travel. The GM still verifies the landings and rider. |
| Layout, sluices and point | The cave reader can sample the named floor. Crossing and disclosure remain separate. |
| Legacy port | The first revision can be converted on a copy and reversed. Keep the untouched input. |
| Map, reviewed sheet and host confirmations | The sheet belongs to the descriptor. Confirmations are supplied by the host. Observe the final mask and blackout independently before any live use. |

An input may qualify for several checks or none. A positive result never launches the viewer or changes a stored visit.

Run `node scripts/check-map.mjs FILE` on a detached copy before opting in. The measured floor check takes a JSON object with `world` and `measured` as returned by [shallowHall](../examples/shallow-hall.mjs). It sends the named room through the atlas reader, including opening offsets, flight and furnishings. Author review is required. Discard a failed sheet and open the original atlas without the measured option. An inferred sheet alone carries no measured approval.

The [contour reader](../engine/settlements/contours.mjs) uses the original terrain triangles. [Winter strokes](../engine/settlements/snow-tracks.mjs) hold the complete survey privately. Replay up to 16 strokes totalling 4,096 metres on the matching winter survey. The viewer stamps verified trips only. Terrain and overlays never change door permissions. Discard the overlay by changing season.

The [copy rehearsal](../examples/port-rehearsal.mjs) accepts two built-in examples. Inspect the preview before applying either command. The adapter reopens a detached copy, checks the bridge and restores the original. Approval binds to the example and revision. It cannot authenticate a person.

For a detached clearance exercise pass `apertures` to standingWalk or inspectRoute. Each entry specifies site, door id, width, height and units set to m. These measurements affect the sill, jambs, lintel, closed leaf and support together. They cannot infer wall offsets or move the rendered frame. Only supply them for a separately verified matching wall. The workshop uses its existing 2 m fixture. Road widths remain independent.

[Detached edits](../engine/settlements/edition-changes.mjs) bind a receipt to the complete input and revision. Use edition, proposeRoof, applyRoof and undoRoof. The separate port adapter requires the existing first-revision reader, a deliberate migration preview and an unchanged copy for rollback. Retain exact original files. A receipt is a consistency check, contains private data and cannot authenticate a user.

Use `node scripts/guided-recovery.mjs ROOT diff` only with a dedicated local synthetic directory containing recovery.json with `{"format":"synthetic-recovery/1"}`, source.json and an optional matching guided-visit/1 visit.json. The [tests](../tests/guided-recovery-files.test.mjs) construct complete examples. Use the returned approval with copy, then replay to obtain the separate activate approval. Read status before restore. Each action applies only to this isolated rehearsal. Preserve checkpoints and orphan staging directories for inspection. Do not use network shares, concurrent writers or live campaign paths. The two host adapters call the same engine and never return visit contents.

Run `npm run check` and `node scripts/acceptance.mjs HEAD` before committing. Exercise the [walkthrough](RAINWARD.md) with and without graphics and inspect the GM sheet and masked output separately.
