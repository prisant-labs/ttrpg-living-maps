# Living Maps

Living Maps is a tabletop mapmaking project. The goal is to turn a written brief or a drawing into an illustrated 2D map and a 3D scene you can explore. Move a bridge once and both views should follow.

**Early development.** This repository contains the project layout, an original [crossing example](examples/ford.json) and a small test suite. The editor, renderers and plugins are planned. There is no plugin to install yet.

## Get started

**[Open the Labs experiment history](https://projects.prisantlabs.com/ttrpg-living-maps/labs/#archive)** to follow one place through successive studies. Try Sallow Hythe as a [2D map](https://projects.prisantlabs.com/ttrpg-living-maps/labs/sallow-hythe/lantern/hythe.html), a [3D bird’s-eye view](https://projects.prisantlabs.com/ttrpg-living-maps/labs/sallow-hythe/lantern/hythe.html#scene&roof) or a [walk at dusk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/sallow-hythe/lantern/hythe.html#scene&look=dusk). The [experiment guide](experiments/) explains what to compare.

**[Explore The last star of Saltwake](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/)**. Fly under a brass sun, lift the gate and bring a light back to the pier. Switch between an illustrated chart and a 3D view of the same place. The [Nightfall experiment](experiments/nightfall/) includes twelve camera positions and an optional comparison tool.

**[Try Heron & Hook in Living Maps Labs](https://projects.prisantlabs.com/ttrpg-living-maps/labs/heron-hook/)**. Walk to an inn at dusk, change its upstairs room and try a different exit the next evening. The [experiment](experiments/heron-hook/) includes the rules for carrying the encounter between visits and a sample room. The hosted viewer is a separate prototype.

Use Node.js 22 and npm. From the repository root, run

```sh
npm ci
npm run check
```

The checks use Node's built-in test runner. They validate the example and check that private working directories stay out of Git.

## What's here

| Path | Purpose |
| --- | --- |
| [engine](engine/) | Shared geography, generation, 2D and 3D rendering, and animation |
| [studio](studio/) | Visual editing and preview |
| [plugins](plugins/) | Separate Claude Code and Codex integrations |
| [assets](assets/) and [examples](examples/) | Reusable art and small public examples |
| [experiments](experiments/) and [benchmarks](benchmarks/) | Visual studies and repeatable measurements |
| [tests](tests/) | Automated checks |
| [docs](docs/ARCHITECTURE.md) | Architecture and boundaries |

## First milestone

Use a compact settlement to test whether a reader can follow the same route across a labeled print and a movable 3D scene. Then try the same buildings, terrain and materials in a different place.

The map is the foundation. Later, a changing world could add seasons, events and activity to the same places while preserving their geography.
