# Surface detail and daylight

[Survey and camera model](SETTLEMENT-ENGINE.md) · [Reviewing an older map](ORCHESTRATION.md#automatic-eligibility) · [Implementation](../engine/settlements/detail-light.mjs) · [Repeatable checks](../tests/detail-light.test.mjs)

## What to compare

Keep the camera beside the same doorway. Switch on materials and look for grain on the beams, mortar courses in the foundation and changes in the paving as it catches the light. Switch on the environment and compare the shadow direction, window brightness and haze at midday and dusk. Check the roof silhouette against the plan. A visual change that affects what players can see needs GM review before play.

Each effect is optional. Try an existing map on a copy. Return to the original viewer and retained save to undo the trial. This layer does not change survey positions, collision boundaries, doors, visits or player copies. The terrain outside the map is scenery.

| Control | What changes | What stays fixed |
| --- | --- | --- |
| Materials | Photographic surface detail, shading normals, roughness and metal response | Existing colors, dimensions, roof placement and paths |
| Environment | Warm directional sun, cool sky fill, window brightness, shadow softness, fog and wave highlights | The surveyed river and terrain heights |
| Mist and rain | Mist lowers walking visibility. Rain reduces the direct sun, darkens the ground and roofs and tightens their reflected highlights. Return to Clear to restore dry surfaces. | The route graph and GM decisions about visibility |
| Lightweight | Keeps the photographic brightness detail. Skips surface normal and roughness maps, wave texture and distant ridges. Uses a 1024-pixel shadow map with the environment. | Original map data and surface families |

The eye-level scene can show two distant ridges beyond the survey. They disappear above the map. The horizon is illustrative. The water highlights come from a repeating ripple normal field. They do not mirror neighboring structures. The surfaces use measured images over the existing model. They do not recreate the relief as physical geometry or supply the geometry for a new building.

## Integration

Pass a validated settlement and a freshly assembled scene to `detailLight(scene, world, { materials, environment, lite })`. Call `update(dusk, camera, weather)` immediately after the camera and sky are aimed, before drawing. Weather accepts `clear` by default, `mist` or `rain`. When the time changes, refresh the renderer’s cached shadow. Build a new scene to change a profile. Call `dispose()` on the detail layer before releasing the scene so all shared texture handles are released once. The layer never edits the survey.

Each named mesh batch receives texture coordinates in metres. The projector follows the face tangent on rotated facades and projects flat paving from above. Surface families share maps within a scene. The previous renderer combines several building parts in one stone batch, so the materials-only comparison treats that whole batch as masonry. The detailed architecture separates timber, plaster, masonry, metal and slate. The same vegetation image supplies grass and tree variation. No new plants or terrain measurements are inferred.

The [offline data](../assets/detail-textures.mjs) contains six sets of brightness, tangent normal and roughness samples. It uses one intensity byte per diffuse sample to preserve the builder’s color choices, plus two bytes per half-resolution detail sample for normal X and Y and roughness. The loader reconstructs positive Z, normalizes brightness, generates mipmaps and shares handles. The lightweight mode avoids decoding the detail channels. The packed images still travel in the offline bundle.

## Source images and reproduction

All six textures are by **Rob Tuytel** on [Poly Haven](https://polyhaven.com/license). Their [CC0 dedication](https://creativecommons.org/publicdomain/zero/1.0/) permits reuse, adaptation and redistribution without required attribution. Keep the names and links below with the project for provenance.

| Source | Brightness samples per side | Repeat in scene metres |
| --- | ---: | ---: |
| [Medieval Wall 02](https://polyhaven.com/a/medieval_wall_02) | 384 | 3.5 for masonry, 4.7 for cut banks |
| [Rough Wood](https://polyhaven.com/a/rough_wood) | 256 | 1.16 |
| [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08) | 384 | 2.35 |
| [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) | 384 | 8 for grass, 3 for trees |
| [Roof Slates 02](https://polyhaven.com/a/roof_slates_02) | 384 | 3 |
| [White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01) | 256 | 1.55 |

For a fresh pack only, download the 1K JPEG diffuse, OpenGL normal and roughness files from each linked source. Keep their original names, such as `rough_wood_diff_1k.jpg`, `rough_wood_nor_gl_1k.jpg` and `rough_wood_rough_1k.jpg`. Place all 18 files together in `_output/surfaces`. Run `node scripts/detail-textures.mjs _output/surfaces` from the repository root with FFmpeg available. The checked-in data used FFmpeg 8.0. Regeneration overwrites the packed module. Normal builds and offline use require neither FFmpeg nor a network connection.

## Verification

Run `node --test tests/detail-light.test.mjs`. The tests cover all six materials, texture scale on a rotated wall, resource release, baseline isolation, map identity and camera stability on four different surveys. On a browser, compare daylight, dusk and the lightweight profile from the same location. Inspect a sloping sight line, a water crossing, the door from inside and the matching overhead view. Check devices separately before making performance claims.
