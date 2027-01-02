# The five-chevron doorway

A timber surround with a pegged lintel, interrupted mouldings around recessed straps, faceted ring pulls, a slate drip edge and an open rain channel. The stone sill ends at floor height. The loose stone is an optional comparison prop.

## Origin and use

Created for Living Maps with Codex using the original dimensions, primitive geometry and surface definitions in [threshold.py](threshold.py). Blender generates the meshes and maps from this recipe alone. No model library, borrowed texture, scan, reference photograph, campaign data or held art was used. The Living Maps project may include the recipe, meshes, maps and [catalog](catalog.json) in its source tree, web previews, offline kits and redistributed examples. No additional third-party art attribution is needed. This record makes no repository licensing change.

## Reproduce

Use Blender 5.1.2 in background mode with factory settings and Node 22. The Blender command rewrites this folder's generated assets. Run on a working copy and compare the catalog before adopting any differences. Blender includes the required Python modules.

```sh
blender --background --factory-startup -t 3 --python-exit-code 1 --python assets/porch/threshold.py
node --test tests/porch-art.test.mjs
```

Each GLB contains a single identity node with uncompressed indexed triangles grouped by material. The exporter reads applied Blender loop triangles, converts Blender +Z up and -Y outside to glTF +Y up and +Z outside, and writes metric UV0. Coordinates and bounds are metres. Materials are opaque scalar defaults for timber, stone, slate and iron. The catalog pins exact bytes and SHA-256 per module and map. Trust only a reviewed catalog bundled by the maintainer.

## Place on a copy

| Opening in metres | Frame stem | Leaf arrangement for hinged fixtures | Hinge offset from centre in metres |
| --- | --- | --- | --- |
| 0.90 × 2.20 | frame-090 | Left | 0.505 |
| 1.20 × 2.20 | frame-120 | Left | 0.655 |
| 1.80 × 2.20 | frame-180 | Left and right | 0.955 |
| 2.00 × 2.45 | frame-200 | Left and right | 1.055 |

Place a frame at the approved floor centre of the door. Rotate local +Z to the outward normal. Append `-low` before the file extension for a lighter frame. Both frames extend 0.28 m past either jamb at the lintel, 0.24 m above the opening and 0.09 m below the floor. The sill occupies local Z from −0.18 to 0.28 m. Check for coincident floor faces. The plan can draw the two `postsXZ` polygons and `sillXZ` from the matching opening under the same transform. These are decorative outlines. Never infer collision or a passage from them.

- Require matching width, height, adjacent space and a validated existing door. Never stretch the mesh. Keep the existing sliding leaves on [sliding study doors](../../engine/settlements/detail-walk-doors.mjs). The hinged modules are independent of those doors.
- Each listed leaf pivots at its own origin. Translate by its signed `hinge` vector in the frame's coordinates, then set its local Y rotation to the listed `radians` times the approved open fraction. The hinges sit 0.16 m outward. Check both full sweeps against the site before showing them. Fully open leaves leave at least 9 mm beside the clear opening on each hinged side.
- Place the independent eave at the opening's `eave` vector. Allow at least 2.771 m total width, 0.988 m outward, 0.076 m behind and 0.717 m above the clear opening. Check upper windows and neighbouring bays. Omit it when space is insufficient. Keep the optional stone on its own base beside the walking line and outside the swing.
- Keep the procedural frame and original door whenever the required assembly fails. No map, access, visit or save changes follow from a visual trial. Disable the trial and return to the retained edition to undo it.

## Bake and cost

Only low frames have a second UV set. Select TEXCOORD_1 for both linear data textures with vertical flipping disabled. The normal map uses tangent +Y. Cavity stores visibility in red, with white for unoccluded points. Use a modest strength and disable it with live ambient occlusion. Preserve metric TEXCOORD_0 for repeatable surface materials. Without both a verified texture and the expected coordinates, omit the channel. Keep plain low as the distance option.

Cycles CPU projects each static member separately with perpendicular split cage faces, 34 mm extrusion and 65 mm ray limit. A 45 mm ambient occlusion node with eight samples feeds an emission bake. The scene uses 12 samples and seed zero. Moving leaves, exterior props, lights and weather are absent. Each atlas has 36 islands, six pixels of allocated padding per side and five pixels of dilation. A 1024-square bake resolves to 512 × 512 at approximately 100 texels per metre. The recipe renormalizes filtered normals and keeps unused cavity space white.

| Frame width | Detailed ZIP bytes | Plain low ZIP bytes | Low and both maps ZIP bytes |
| --- | ---: | ---: | ---: |
| 0.90 m | 88,517 | 2,009 | 26,047 |
| 1.20 m | 87,504 | 2,018 | 26,680 |
| 1.80 m | 88,378 | 2,011 | 25,966 |
| 2.00 m | 86,838 | 2,004 | 28,771 |

Each detailed frame has 3,836 triangles and three material groups. Low has 72 triangles and two groups. ZIP sizes use deflate level 9 with the basenames only. They exclude the viewer, leaves and eave. Two 512-square RGBA8 textures cost 2 MiB per width before mipmaps or approximately 2.67 MiB with a full chain. The low mesh loses the metal response of fixed fittings and the silhouette of the mouldings. Review close, oblique and distant views in the target renderer before choosing a default.
