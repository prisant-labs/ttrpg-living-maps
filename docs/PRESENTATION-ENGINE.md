# Adopt shared presentation

[Table guide](PRESENTATION.md) · [Entry point](../engine/presentation/index.mjs) · [Acceptance criteria](acceptance/presentation.json)

The build compiles one standalone script into `_output/presentation`. Each participating edition loads one pinned copy before its native controllers. Preserve previous editions. A new engine commit cannot update downloaded files or infer arbitrary scene geometry.

## Host responsibilities

Call `LivingMaps.start()` before wiring native camera handlers. Use `LivingMaps.mount` once per document with validated map metadata, approved data URLs keyed by sheet ID, the active surface callback, and optional availability, current sheet, tick and finish callbacks. Return null from the surface callback on a paper plan. Supply a sheet rendered in an empty session with private layers excluded. Never capture the operator display for the audience. Reset pressed keys on blur and modal opening. Never place save data or private text in an image URL, the popup document or the export.

The [contract](../engine/presentation/contract.mjs) declares the adapter version and mandatory features. The engine digest separately identifies the exact build. Capture the active scene, renderer and camera after a native draw. The clock restores light intensities after every pass. The host is responsible for choosing valid movement segments. Exclude wall crossings and discontinuous jumps. The shared sampler uses horizontal coordinates x and z with height y. Drawing positions are independent of visits.

## Upgrade a compatible edition

Run from a clean Node 22 checkout. Use the existing release folder as input and a new directory for the candidate.

```sh
npm ci
npm run check
python scripts/presentation-smoke.py
node scripts/presentation.mjs --upgrade ../published ../review-copy
node scripts/presentation.mjs --verify ../review-copy
```

The command verifies the existing inventory, required capabilities, source order, map digests, player illustrations and declared scripts before copying. It substitutes the compiled engine and updates the digest on the copy. Only compatible engine changes can propagate this way. A changed contract needs an explicit adapter migration. Keep source data out of the generic engine and never run the upgrader on untrusted inputs. This check detects drift relative to the manifest. It cannot attest to a drawing's contents.

Before release, compare the inventory to the previous edition. Exercise every scene in the built copy, including blocked arrivals, ink, disclosure, player blackout, pause, motion and reload. Test narrow layouts, offline storage and missing scripts. Validate the live tree separately after publication. An update to one adapter requires rebuilding its hashes and repeating the affected tests.
