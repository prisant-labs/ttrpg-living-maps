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

## Boundaries

- **Geography** owns stable feature identities, shapes and relationships. A renderer can exaggerate height without changing the recorded terrain.
- **Generation** proposes new features. An edit should preserve locked features and clearly identify any affected neighbors.
- **Rendering** derives the print and the scene from the same accepted revision. Each view owns its composition, materials, symbols and labels.
- **Animation** adds visual motion. A moving ferry can follow a river without rewriting its banks.
- **Studio and plugins** present changes and previews. Either plugin should be able to reopen work saved through the other. All shared rules belong in the engine.

## Room for a living world

Keep long-lived world state separate from map geometry. A future event could refer to a bridge by its stable identifier and mark it closed for a season. A view could show a barricade or a detour without deleting the crossing. Maps should remain useful with that layer turned off.

## First example

[Willow Ford](../examples/ford.json) uses local, relative coordinates. Its footpath, crossing and waterway share a point. The data is a test example, and the production file format is still open.
