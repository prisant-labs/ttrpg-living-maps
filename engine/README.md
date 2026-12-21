# Map engine

The shared engine is planned around five responsibilities.

| Directory | Responsibility |
| --- | --- |
| [geography](geography/) | Coordinates, terrain, features and connections |
| [generation](generation/) | Layout proposals from briefs and drawings |
| [rendering-2d](rendering-2d/) | Illustrated plans, symbols and labels |
| [rendering-3d](rendering-3d/) | Terrain, buildings, lighting and cameras |
| [animation](animation/) | Time-based presentation and visual effects |

See the [architecture](../docs/ARCHITECTURE.md) for how views share a map.
