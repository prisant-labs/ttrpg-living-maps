# Map engine

[Shared settlements](../docs/SETTLEMENT-ENGINE.md) use one validated survey, route solver, plan and 3D scene across port, valley and dry terrain. See [the visitor exercise](../docs/SETTLEMENTS.md).

[Riverlands](../docs/RIVERLANDS.md) passes an edition number as the fourth argument to `generate`. Use [openMap and saveMap](geography/storm.mjs) at the file boundary to include storm state. [Transit](geography/transit.mjs) tracks the moving platform separately from the saved survey.

[Three Crossings](../docs/THREE-CROSSINGS.md) uses all five parts of the engine. The [generator](generation/world.mjs) creates plain data and the [studio](../studio/) controls the views. Walking and survey editing can run without a browser.

| Directory | Responsibility |
| --- | --- |
| [geography](geography/) | Coordinates, terrain, features and connections |
| [generation](generation/) | Site profiles, seeded lots, protected edits and survey replay |
| [rendering-2d](rendering-2d/) | Illustrated plans, symbols and labels |
| [rendering-3d](rendering-3d/) | Terrain, buildings, lighting and cameras |
| [animation](animation/) | Time-based presentation and visual effects |

See the [architecture](../docs/ARCHITECTURE.md) for how views share a map.
