# Street trees at walking height

[Market geometry](../engine/settlements/detail-market.mjs) · [Planting](../engine/settlements/detail-planting.mjs) · [Materials and daylight](DETAIL-LIGHT.md) · [Tests](../tests/detail-planting.test.mjs)

From a street with a recorded tree, compare the miniature and detailed environment at the same camera position. Check the trunk, look up through the fork into the canopy and look down for grass and flowers at its base. Look for gaps in the silhouette as you walk past. Then compare the crown from above. The tree symbols on the plan retain their surveyed centers.

The effect applies to explicit tree props in the environmental profiles. An old survey with no planted positions keeps the existing landscape generator. No terrain, tree, measurement, path or obstacle is added to the map. Switch back to the miniature or reopen the previous edition to undo the preview.

## How it works

The market sets the frame to each recorded tree’s center, ground elevation and angle. Call `plant(g, { x, z }, lite)` inside that frame, before the forge finishes. The coordinates seed the trunk, branch fork, foliage and short ground cover. Inserting a nearby tree does not move the original branches. Two existing mesh batches carry the geometry, timber for limbs and trees for foliage. All shapes are generated locally.

| Tier | Shape | Triangles per tree | Triangles for 70 trees |
| --- | --- | ---: | ---: |
| Full environment | Tapered trunk, six forks, 18 clusters with folded sprays, eight grass tufts and four small flowers | 990 | 69,300 |
| Lightweight | Single trunk, five stems, five simplified clusters and no ground cover | 130 | 9,100 |

The trunk stays inside its 0.55-metre obstacle through walking height. Decorative foliage extends beyond the trunk above head height. Low flowers and grass can cross the edge of the obstacle and have no collision response. Branches can overlap nearby buildings or other trees. The scene does not simulate growth or prune around upper windows. Inspect sight lines before adopting the preview for play.

Run `node --test tests/detail-planting.test.mjs` to verify both geometry budgets, clear eye height, unchanged placement inputs and deterministic placement across 70 sample positions. Those checks only count generated triangles and check placement. Use the browser exercise to inspect the result on screen.
