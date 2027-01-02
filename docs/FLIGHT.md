# Flight over the green

On a map that offers this effect, select daylight and look across the roofline. Watch a bird turn. Its bill follows the path, the body banks and the outer feathers follow the inner wing. The wings rest between beats. Pause scene motion to hold the whole flock. Dusk hides it once night reaches one half.

The effect belongs to the outdoor 3D view. The drawing, player illustration, journal and permissions are unchanged. Existing viewers keep their previous sky until an author builds and checks a new copy.

## Host integration

Use [the flight reader and mesh](../engine/animation/flight.mjs) with the same Three.js constructors as the host. Supply local coordinates in feet, positive Y up. Survey the highest roof under the full ellipse with a margin for wings. Allow 1.73 times the radius along X and 1.23 times along Z plus 3 feet on all sides. The reader checks the declared ceiling. It cannot inspect local buildings, trees or mountains.

```js
import * as T from 'three'
import { createFlight } from './engine/animation/flight.mjs'

const flight = createFlight(T, {
  version: 'flight/1', space: 'outdoor', units: 'ft', clock: 'scene',
  x: 90, z: -80, radius: 68, altitude: 72, highestRoof: 40, count: 8
})
scene.add(flight.mesh)
// Use the same elapsed seconds on every paused or reduced-motion frame.
flight.update(seconds, nightFraction, skyColour)
// When unloading the viewer
flight.dispose()
```

The host owns clock, rendering and view lifetime. Supply a finite elapsed time, a night fraction from zero to one and an optional Three.js Color. Each flock uses a single instanced mesh. The dynamic geometry fits a moving envelope, so frustum culling is disabled. Do not include this mesh in collision, sight, print, party or disclosure calculations.

## Review and recovery

Run the read-only `articulated-flight` [policy](../scripts/eligibility/flight.mjs) on a copy. A qualifying result permits a preview. A room, unknown unit, unsupported version or insufficient vertical clearance keeps the original. Compare both examples in [the tests](../tests/flight.test.mjs). Inspect the roofline, the walk and a close view, including a banking turn, still interval, pause, narrow viewport and hidden night state. Check the old drawing and saved visit. To undo, remove and dispose of the effect and open the retained viewer.

For maintainers and agents, keep the mesh, eligibility examples, tests and [acceptance record](acceptance/flight.json) together. A moving silhouette alone is insufficient. Verify the bill, tail and wing sections at a matched size. A scene without an explicit flight volume retains its own wildlife.
