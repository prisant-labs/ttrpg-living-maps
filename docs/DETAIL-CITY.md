# Detailed settlement buildings

[Settlement model](SETTLEMENT-ENGINE.md) · [Shell geometry](../engine/settlements/detail-city.mjs) · [Interiors](../engine/settlements/detail-props.mjs) · [Room layout](../engine/settlements/detail-walk-layout.mjs) · [Checks](../tests/detail-city.test.mjs)

## What changes on a map

Switch from the miniature to the detailed buildings and look at the same doorway from the street. The gable, eaves, shutters and lanterns change. The doorway stays on the surveyed wall midpoint. Walk to the centre, turn towards the hearth and look for a staircase on the right of the building in its local frame. Switch back to the miniature to return to the earlier appearance. The original survey and any existing edition stay intact.

Buildings receive additional geometry based on the same survey. The roof uses the shorter dimension as its span. A stone stepped gable identifies a dwarven building. An elven roof curves upward to a decorated edge. A gnomish building has a straight pitch and exposed timber. Slate, verdigris and clay select the roof color independently. A building's ID seeds the variation in its walls and tiles.

## Where the detail comes from

The study builds meshes procedurally. Each static material family shares a geometry batch. No external building models or downloaded building designs are required. The full profile adds individual window surrounds, tiled rows, varied stone courses and tracery to enterable buildings. The lightweight profile reduces those details and preserves the same door and stair clearance.

| Survey condition | Result |
| --- | --- |
| No door | Closed exterior. No interior access inferred. |
| Door with either building dimension under 2.6 m | Refuse the detailed architecture. Keep the old edition and check the footprint. |
| Supported door | A 2 m wide, 2.45 m high opening, floorboards and a clear line towards the centre. |
| Enterable, at least 7 m wide and 8 m deep | Table and hearth share their footprints with traversal. |
| Furnished, at least two floors and no door on the local east wall | A staircase reaches the first upper floor at 3.35 m. A bed occupies a corner. The stair opening is cut out of the upper deck. |

In the full profile, look for a hanging brass sunrise above twin peaks on the left of a two-bay entrance. The panel needs at least 6.55 m of frontage. Seeded flower boxes, lantern cages and carved jambs frame the approach. Inside, repeated diamonds connect a woven rug to a wall hanging between paired windows. A small cooking pot and candlesticks dress the hearth. These details stay outside the walking line and add no interaction requirements.

The interior is an illustrative proposal. It carries no campaign notes or hidden room data. Additional exterior storeys do not automatically provide more traversable floors. Decorative glazing is opaque. The kit does not infer an adjacent building connection, a tactical measurement or the history of a place. Inspect neighbouring wings for overlaps before adopting a preview.

## Verify a change

Run `node --test tests/detail-city.test.mjs` from the repository root. Four different layouts check unobstructed eye-height sight lines along each survey link. A rotated test building checks both profiles at multiple heights, every stair tread, a solid jamb and the landing. A smaller building must reject the detail upgrade. These geometry checks complement a visual inspection of the plan, roofline, entrance and room.
