# Iron hardware and photographic sky light

[Renderer](../../engine/settlements/study-light.mjs) · [Control surfaces and credits](../../docs/DETAIL-LIGHT.md) · [Asset credits](NOTICE.txt) · [Source URLs and hashes](sources.json) · [CPU checks](../../tests/study-light.test.mjs)

The optional study layer adds a weathered iron finish and two reflection environments. The plate photograph is worn steel, an iron alloy used here as an artistic stand-in for forged hardware. It is not a material analysis of a historical fitting. The low sun is a sunrise used for its direction and colour at dusk. Neither photograph supplies a visible background.

## Reproduce the offline data

The [Poly Haven asset licence](https://polyhaven.com/license) identifies the three assets in [the notice](NOTICE.txt) as [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The source manifest records the permitted uses, artist, asset page, download prefix and exact original files. Keep both the control credits and this notice with copies of the viewer.

1. Use Node 22 and the pinned dependencies from `npm ci`. Only regeneration needs FFmpeg. The reference build used Node 22.23.5, Three.js 0.188.0 and FFmpeg 8.0.
2. For each of the three asset entries in [sources.json](sources.json), download each file named in its SHA-256 table from its base URL plus that filename. Keep the six unmodified originals in `_local/sources/`. Use the actual 1K JPEG image maps and Radiance HDR files. The site previews and logos are outside this pack.
3. From the repository root run `node assets/study-optics/pack.mjs _local/sources`. This overwrites [packed.mjs](packed.mjs) after checking all inputs. Investigate a changed original before updating any hash. Run `node --test tests/study-light.test.mjs tests/detail-light.test.mjs`. Different FFmpeg or codec builds can change rounding. The CPU test pins the LF-normalized module bytes.
4. Bundle the module by importing the renderer. No source images, loader, network access, FFmpeg or separate HTTP server are required at runtime. A missing module is a build error. Incomplete individual channels use the renderer fallbacks below.

The iron repeat is two metres per side. Lanczos resizing and a vertical flip put the JPEG channels in texture coordinates. Colour stays sRGB at 256 square. The 128-square normal uses the positive-Y OpenGL convention. Roughness and metalness share the green and blue channels of a linear data texture after decoding. The other finishes reuse the original control samples. The existing authored dye remains visible through neutral sRGB brightness. The control stores its normal and roughness together, so damage to that field removes both.

For each sky, the packer decodes 1024 × 512 linear radiance, averages 4 × 4 blocks, divides by the upper hemisphere's solid-angle-weighted mean luminance and limits the brightest channel to 12 while preserving hue. It blends the horizon into a constant earth colour over six rows and stores bottom-up RGB plus a shared exponent. The runtime decodes one 256 × 128 linear half-float panorama at a time. Three.js filters it for material roughness on first render. The brightest source direction supplies the azimuth. Low sun also follows the directional light's elevation. The overcast horizon stays level. The initial intensity is 0.24 by day and 0.115 at dusk, multiplied by 0.70 in rain or 0.85 in mist. Check these artistic values at the matched camera before adoption.

## Use on a separate study

After the scene and its control lighting exist, install once. After moving the camera and updating control lighting, call the new layer before drawing.

```js
import { thresholdLight } from './study-light.mjs' // from engine/settlements
const photo = thresholdLight(scene, { materials: true, environment: 'auto', lite: config.lite })
photo.update({ dusk, weather, sheltered })
// On removal, before disposing control lighting and the scene
photo.dispose()
```

Both options default off. Set `environment` to `off`, `overcast`, `low-sun` or `auto` at installation or on update. Auto uses low sun only at clear dusk. Passing `night: true` or `sheltered: true` suspends the photograph for the view. The existing sun, hemisphere, hearth, sky, windows and fog remain under their original controls. Lite leaves the entire scene alone. Rebuild for a different material or lite choice. Check `photo.status()` for active surfaces, effective sky, counts and omissions. Reverting to the previous viewer and survey requires no data conversion.

| Finish | Recognized name | Metres per repeat | Roughness without map |
| --- | --- | ---: | ---: |
| Stone | stone, masonry | 3.5 | 0.84 |
| Wood | timber | 1.16 | 0.73 |
| Iron | metal, iron | 2 | 0.46 |
| Lime plaster | plaster | 1.55 | 0.89 |
| Slate | roof, slate | 3 | 0.67 |
| Paving | road | 2.35 | 0.86 |

- Use one standard material per mesh. Set `mesh.userData.surface` or supply a matching material or mesh name. Use metres and local Y up with applied scale. The projector uses face tangents for masonry and roof slopes. The forge supplies independent corners for per-face timber grain. Other meshes default to the longest local bounding-box axis. For a diagonal beam set `mesh.userData.grainAxis` to its local direction as three numbers. Split conflicting grain directions into separate meshes. Avoid shear and changing scale after attachment.
- Mark dedicated exterior groups with `userData.exterior = true`. Road, slate and the forge's vertex-coloured grass, trees, terrain and water receive the photograph by default. Outdoor paving, stone and slate darken and become smoother in rain. A parent or mesh with `userData.interior = true` stays dry and receives no photograph. Untagged mixed building batches also stay dry and unlit by the photograph. This layer does not infer indoor boundaries or block the base sun. Split mixed geometry before assigning an exterior tag.
- Use `userData.skipThresholdLight = true` on baked or custom roots to preserve their materials and UVs. Do not reproject a light map, normal atlas or skinned asset. Add a late root to the scene, call `photo.attach(root)` before the next update and `photo.detach(root)` before removing and disposing that root. The layer restores source materials and geometry. Projected geometry owns its UVs and attribute handles. Simple forge batches share the original static arrays. Other geometry uses a temporary clone. Textures are shared by finish. Material variants are shared by source, finish and exposure.
- Missing colour or normal falls back to dye or geometric normals. Missing metalness falls back to 0.72 for iron and zero elsewhere. A missing surface or unusable projection retains the previous finish. An unavailable sky retains the base lighting. Keep the plan available if the device cannot render the study.

For review, use the same door and camera with the control, surfaces alone, each sky alone and both together. Compare a neutral grey card, rough stone and polished metal. Check the landing, window brightness, metal glare, mirrored normals, roof seams and dry room from both sides of a closed door. Repeat after ten switches and after graphics recovery. CPU checks cannot measure these visual or device outcomes.
