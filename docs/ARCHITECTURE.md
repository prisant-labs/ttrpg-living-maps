# One map, two views

The first milestone is a reusable map of a settlement and its surroundings. A shared map document should preserve identity, location, scale and the creator's corrections across edits.

```text
     Written brief or drawing
                |
   Claude Code / Codex / Studio
                |
       Proposed changes
                |
      Shared map document
          /           \
   Illustrated plan    Spatial scene
```

## First working implementation

[Three Crossings](THREE-CROSSINGS.md) starts with a site profile, a seed and protected landmark edits. Its [survey](../engine/generation/world.mjs) contains plain data. The map, cutaway floor plans, scene, weather and [movement rules](../engine/geography/travel.mjs) use the same survey. An edit generates a new revision. A saved file includes the revision and the inputs needed to check it on import.

Town coordinates are feet east and south. Buildings have a local origin, rotation in radians and a base elevation. [Coordinate transforms](../engine/geography/coordinates.mjs) connect façades, doors and travel to the plan. A [shared roof description](../engine/geography/roofs.mjs) places the plan symbols, 3D spires and rising sparks. Weather and camera state remain separate. The brief, drawing and host entry points in the diagram are future work.

## Boundaries

- **Geography** owns stable feature identities, shapes and relationships. A renderer can exaggerate height without changing the recorded terrain.
- **Generation** proposes new features. An edit should preserve locked features and clearly identify any affected neighbors.
- **Rendering** derives the print and the scene from the same accepted revision. Each view owns its composition, materials, symbols and labels.
- **Animation** adds visual motion. A moving ferry can follow a river without rewriting its banks.
- **Studio and plugins** present changes and previews. Either plugin should be able to reopen work saved through the other. All shared rules belong in the engine.

## What changes during a visit

[Riverlands](RIVERLANDS.md) adds a site profile, terrain-dependent streets, roof and courtyard descriptions and transit geometry to the shared survey. The two renderers and movement checks read the same locations. [Surface response](../engine/animation/materials.mjs) uses exposure and shelter to vary the appearance of materials.

[Storm tide](../engine/geography/storm.mjs) pairs a validated dry survey with a flood flag. Reopening reconstructs the water elevation. The [quay and lift rules](../engine/geography/transit.mjs) choose the active walking surface at a position. The studio keeps the rider on the same landing across an edit. A new visit starts clear of a moving lift.

## Room for a living world

Keep long-lived world state separate from map geometry. A future event could refer to a bridge by its stable identifier and mark it closed for a season. A view could show a barricade or a detour without deleting the crossing. Maps should remain useful with that layer turned off.

## First example

[Willow Ford](../examples/ford.json) uses local, relative coordinates. Its footpath, crossing and waterway share a point. The data is a test example, and the production file format is still open.
