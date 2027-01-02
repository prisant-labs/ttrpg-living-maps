# A scanned stone beside the door

Use the hand-shaped prop as the control. The scan has a lower, irregular outline with a shallow depression across its top. It is decoration only. A failed check leaves the authored stone in place. A missing or unsafe side space means no new prop. No change to a survey, route, collision surface, visit or player copy is needed.

## Source and rights

[Moon Rock 01](https://polyhaven.com/a/moon_rock_01) by Poly Haven is a **terrestrial rock** coated for a simulated lunar environment. Greg Zaal and Rico Cilliers photographed it. Jenelle van Heerden and Dario Barresi processed it. [The capture account](https://blog.polyhaven.com/moon/) describes the seven stones and links the individual photogrammetry datasets. The [Poly Haven asset license](https://polyhaven.com/license) and [CC0 dedication](https://creativecommons.org/publicdomain/zero/1.0/) support adaptation and redistribution for the uses recorded in [rights.json](rights.json). Keep these credits in offline notices. No website images, original photographs, project capture, external textures or embedded links are included in the model.

The project used the published reconstruction. The camera setup and physical scale were not independently verified. The supplied mesh is 0.21212 m wide. Uniform scaling and a small correction after reduction match the 0.463674 m authored comparison width. Never use this adjustment to infer an actual stone measurement.

## Reproduce on CPU

From the asset page select the 1K glTF. Keep these two files under the worktree's ignored `_local/` folder. The [recipe](reduce.py) checks their full SHA-256 values against the pins before decoding. The linked maps and other levels of detail are unnecessary.

- [moon_rock_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/moon_rock_01/moon_rock_01_1k.gltf)
- [moon_rock_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/moon_rock_01/moon_rock_01.bin)

Run from a working copy with Blender 5.1.2 and Node 22. Regeneration overwrites the GLB, PNG, entry and report. Compare digests before accepting any change.

```sh
blender --background --factory-startup --disable-autoexec -t 3 --python-exit-code 1 --python assets/porch-rock/reduce.py
node --test tests/porch-scan.test.mjs
```

The recipe reads only the highest-detail positions and triangle indices. Exact seam duplicates are welded. Both meshes must have one connected component, consistent winding, positive signed volume, closed manifold edges, Euler characteristic two and no detected intersections between triangles without shared vertices. Simplification uses edge collapse followed by a fresh UV unwrap. A neutral matte material matches the authored control. Discarding source color avoids carrying captured illumination. No static shadows or AO are baked.

The [measurements](report.json) describe distances from vertices and triangle centres to the opposite surface. They are sample statistics. The largest observed source-to-reduced error was 9.54 mm, with 95% within 3.19 mm. The [self-contained GLB](stone.glb) has 320 triangles in one primitive and weighs 13,116 bytes. The [entry](entry.json) gives glTF bounds in metres, +Y up and +Z exterior. The ground pivot sits at the centre of the horizontal bounds.

## Preview and recovery

Use [the scan reader](../../engine/settlements/porch/threshold-scan.mjs) with a trusted local manifest, reviewed rights, a revision 1 socket and the existing GLB validator. The local position of either stone is (-1.48, 0, 0.63) m relative to the doorway centre. Rotate it with the doorway. Supply a measured, level, unobstructed `freeBox` as lower and upper XYZ corners, outside swing and travel. The synthetic fixture spans (-1.73, 0, 0.43) to (-1.23, 0.21, 0.84) m. A 2 m opening leaves 248.16 mm lateral separation between the scan and the opening edge. [Sweep checks](../../tests/porch-integration.test.mjs) include the ironwork over the full outward turn. This calculation cannot establish support or body clearance. Keep the original visible until loading succeeds. Restore it on cancellation or error.

Leave the separate [256-square normal](stone-normal.png) off in the lightweight path. It costs another 79,753 bytes and about 341 KiB with RGBA8 mipmaps. The optional Cycles bake uses eight samples, an 18 mm cage, 36 mm ray limit, four pixels of dilation and Blender tangent +Y. UV0 has V inverted at export. Sample as linear data without vertical image flipping. In a tangent basis computed from the exported UV derivatives, negate the green component once. Verify the renderer's tangent convention against matched close and turned views before adoption. Reuse one texture per digest for copies and release it with the last copy. Never reuse the bake across different geometry.
