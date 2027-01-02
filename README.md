# Living Maps

[Phandelver Field 1.3.0](docs/FIELD-1.3.md) · Follow the stream under the bridge and operate two independent flood reserves.

[Rainward workshop](docs/RAINWARD.md) · Step through a stone doorway, look out both windows, trace the current and divert roof runoff in two original settlements.

[Phandelver Field 1.2.0](docs/FIELD-1.2.md) · Walk through the west door and send a living map to the table.

**Doorway workshop** · [Walk the turned guild hall](docs/DOORWAY.md) · [Print the final room and test a flood](docs/DOORWAY.md#a-five-minute-walk) · [Recover a copy](docs/RECOVERY.md). Build locally with Node 22. Older editions keep their own maps and visits.

**Engine 0.5.0 preview** · [Visual release notes](https://projects.prisantlabs.com/ttrpg-living-maps/releases/0.5.0/) · [Offline kit](https://github.com/prisant-labs/ttrpg-living-maps/releases/tag/engine-v0.5.0) · [Use three styles](docs/STREET-STUDIES.md) · [Compatibility and release procedure](docs/ENGINE-RELEASES.md)

Living Maps is a tabletop mapmaking project. The goal is to turn a written brief or a drawing into an illustrated 2D map and a 3D scene you can explore. Move a bridge once and both views should follow.

**Early development.** [Three Crossings](docs/THREE-CROSSINGS.md) is the first playable editor built from this repository’s shared engine. It generates three kinds of settlement from a seed, renders the map and the walk, and lets you edit two landmarks in each town. Input from sketches or written briefs and installable plugins are future work.

## Run a game

Participating viewers can use the [two-screen DM guide](docs/PRESENTATION.md). [Engine integration and compatible edition updates](docs/PRESENTATION-ENGINE.md) describe opt-in behavior and the release checks.

## Explore an upgraded settlement

[Visit the street study](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/phandalin/) · [Try six treatments, doors and stairs](docs/STREET-STUDIES.md) · [Assess a library](docs/STUDY-AUDIT.md)

## Get started

**[What does Living Maps add to Three.js?](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/three-comparison.html)** Compare matched views, reroute a walk and inspect the engine boundaries. The [self-contained comparison](docs/three-comparison.html) also works offline.

**[Open Settlement studio](https://projects.prisantlabs.com/ttrpg-living-maps/settlements/)**. Follow the same survey in plan, from above and at eye level. Start in Vesperreach, close the low bridge in Ashbell Vale or try a dry hillside in Hearth Tor. [Try the edit and restore exercise](docs/SETTLEMENTS.md). The offline build is `_output/settlements/index.html`.

**[Explore Quench Cut](https://projects.prisantlabs.com/ttrpg-living-maps/quench-cut/)**. Trace the ramp on the illustrated map, enter the copper shop and climb to the upper lane. [Try the awning at the bench](https://projects.prisantlabs.com/ttrpg-living-maps/quench-cut/?wave=13&view=bench&lock=1) and watch the shadow cross the copper sample. The [Quench Cut guide](docs/QUENCH-CUT.md) covers all three studies, local editing and reopening older towns.

**[Explore Riverlands](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/riverlands/?wave=10&world=port&view=high&tide=high&weather=rain)**. Lower the river at Tidevault, walk the quay and raise the water again. Compare the flooded route on the illustrated map. The [five experiments](docs/RIVERLANDS.md) add terrain-shaped streets, weathered surfaces, four architectural traditions, working lifts and a changing harbor. Each comes with an editable sample town.

**[Play Three Crossings](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/)**. Start in [Aureleaf](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/?world=canopy&view=plan), see [Cinderdeep at dusk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/?world=forge&view=high&weather=dusk) or look out over [Brinewick harbor](https://projects.prisantlabs.com/ttrpg-living-maps/labs/waves/crossings/?world=port&view=harbor). Move a door, climb the stairs and press **F** to see your position on the floor plan. Regenerate to redraw the streets around both landmarks.

**[Open the Labs experiment history](https://projects.prisantlabs.com/ttrpg-living-maps/labs/#archive)** to follow one place through successive studies. Try Sallow Hythe as a [2D map](https://projects.prisantlabs.com/ttrpg-living-maps/labs/sallow-hythe/lantern/hythe.html), a [3D bird’s-eye view](https://projects.prisantlabs.com/ttrpg-living-maps/labs/sallow-hythe/lantern/hythe.html#scene&roof) or a [walk at dusk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/sallow-hythe/lantern/hythe.html#scene&look=dusk). The [experiment guide](experiments/) explains what to compare.

**[Explore The last star of Saltwake](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/)**. Fly under a brass sun, lift the gate and bring a light back to the pier. Switch between an illustrated chart and a 3D view of the same place. The [Nightfall experiment](experiments/nightfall/) includes twelve camera positions and an optional comparison tool.

**[Try Heron & Hook in Living Maps Labs](https://projects.prisantlabs.com/ttrpg-living-maps/labs/heron-hook/)**. Walk to an inn at dusk, change its upstairs room and try a different exit the next evening. The [experiment](experiments/heron-hook/) includes the rules for carrying the encounter between visits and a sample room. The hosted viewer is a separate prototype.

Use Node.js 22 and npm. From the repository root, run

```sh
npm ci
npm run check
```

The checks exercise the map, geometry, movement, animation and saved towns, then build the editors. Open `_output/ravine/index.html` for Quench Cut or `_output/crossings/index.html` for Three Crossings and Riverlands. Use a browser with WebGL 2 for 3D. Quench Cut also supports the illustrated plan without WebGL. Keep each viewer’s `notices.txt` and sample files beside it when sharing a build.

See the [Definition of done](docs/DEFINITION-OF-DONE.md) for how we review experiments, track evidence and decide when a capability is ready for reuse.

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

## What to compare

Trace a route on the illustrated map, find the same door in the bird’s-eye view and walk from the bridge into the building. Compare the grade, roofline and water across the three towns. The [crossing example](examples/ford.json) is a separate early data study.

The map is the foundation. Later, a changing world could add seasons, events and activity to the same places while preserving their geography.
