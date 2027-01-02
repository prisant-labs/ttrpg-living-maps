# The diamond porch

An original Living Maps timber surround, rain hood, hinge trial and loose stone. The paired diamond inlays lead the eye up both posts to the pegged lintel. A shallow slate roof drains into a clipped iron channel. The base course stays clear of the walking line.

## Origin and allowed use

Created for the Living Maps project with Codex, entirely from the primitives, dimensions and materials in [build.py](build.py). All shapes and surface bakes in this folder are original. There are no library models, reference photographs, scans, borrowed textures or third-party source meshes. The project may include the models, generated textures and editable recipe in its web previews, offline kits, source tree and redistributed examples. There is no separate third-party art credit required. This asset record makes no change to repository licensing.

## Build and inspect

Use Blender 5.1.2 in background mode from the repository root. Run on a working copy as this rewrites the generated assets and [manifest](manifest.json). The editable scene goes to the ignored local workspace. The script has no Python dependencies outside Blender.

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 --python assets/threshold/build.py
node --test tests/threshold-art.test.mjs tests/threshold-modules.test.mjs
```

The exporter groups indexed triangles by slot, applies transforms and writes static GLB 2.0 with one identity node. The [admission gate](../../engine/settlements/modules.mjs) requires the exact trusted entry, hash, approved local filename, material slots and coordinates. Recompute and review the manifest with the assets after any change. Never trust a self-supplied manifest to establish provenance.

## Installation

- All dimensions are in metres. X runs across the entrance, Y up, Z toward the street. Place the frame and optional hood at the same ground centre with the same heading and no scaling. The sill top is flush. Use the two plan rectangles in each entry as symbol footprints in local centre X, centre Z, width and depth order.
- The 200 cm assembly has 245 cm of clear height, matching the existing [detailed doorway](../../docs/DETAIL-CITY.md). Retain its authored sliding leaves, lights, route and collision. Avoid doubling the original surround or roof. The hood spans 2.97 m and projects 0.8975 m. Check the full bounds against adjacent bays and upper windows. If incompatible or missing, keep the procedural design.
- The 90, 120 and 180 cm test frames are 220 cm high. Each has its own jamb spacing and slate pitch. The separate hinged leaf is for the 180 cm fixture only. Pivot a pair at opposite jambs, mirror the right leaf across local X and rotate outward through 90 degrees. Keep the full sweep clear. The prop does not define access or collision.
- The freestanding stone is optional and belongs beside the route. No geometry assigns a door, stair, route or clearance to a map. Disable the kit to restore the prior procedural drawing and scene.

## Bake

High geometry uses metric planar UVs. The low surround has a dedicated atlas on UV0 with 36 padded islands and metric UVs on UV1. Only the 200 cm frame has baked maps. Use the two PNGs as linear data with vertical flipping disabled. The tangent normal uses +Y. Cavity is optional and should be disabled where live ambient occlusion already supplies the same contrast.

Cycles CPU transfers the static surround alone with a 58 mm extruded cage, maximum ray 125 mm, 16 samples, four pixels of margin and 512 × 512 output. The cavity shader traces eight ambient samples within 81 mm, independent of sun and sky. Excluding lights, doors, the hood and moving props prevents stale cast shadows. Inspect grazing angles in the final renderer before selecting a default.

| 200 cm surround | Triangles | ZIP bytes, deflate level 9 |
| --- | ---: | ---: |
| Modeled | 2,908 | 59,165 |
| Low | 72 | 2,301 |
| Low with both maps | 72 | 73,481 |

Two RGBA8 maps add 2 MiB before mipmaps. Baked relief trades geometry for texture memory and a larger download here. Plain low geometry remains the smallest option. These figures describe isolated assets and exclude viewer code, eave, fonts and rendering cost.
