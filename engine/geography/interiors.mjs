import { rng } from '../generation/random.mjs'
import { skylineWalls } from './skyline.mjs'

// Coordinates in the landmark's own frame. Placing fixtures in side bays
// preserves the center passage, entrance cross-aisle and both stair landings.
// A door edit or a rear extension leaves the existing rooms unchanged.
export function interiors(b, seed) {
  const random = rng(seed + '/' + b.id + '/rooms')
  const side = b.side ?? rng(seed + '/' + b.id + '/stairs').pick([-1, 1])
  if (side !== 1 && side !== -1) throw new RangeError('Choose the left or right stair')
  const half = b.w / 2
  const stair = { x: side * (half - 4), width: 5, foot: 7, head: -9, rise: 10, count: 16 }
  const furniture = []
  function place(kind, level, x, z, w, d) {
    furniture.push({ kind, level, x: side * x, z, w, d })
  }

  const dining = random.pick([-4, -3, -2])
  const service = random.pick([-5.5, -4.5, -3.5])
  place('hearth', 0, -half + 1.7, dining, 3.4, 7)
  place('table', 0, -half / 2, dining, 5, 7)
  place('counter', 0, 5 + (half - 16) / 2, service, 5.5, 3)

  place('bed', 1, -half + 5, random.pick([-4, -3, -2]), 6, 8)
  place('desk', 1, -half + 5, b.d / 2 - 5, 6, 3)
  place('chest', 1, 5 + (half - 16) / 2, random.pick([-6, -5, -4]), 4, 2.5)
  if (b.wing) place('chest', 0, -5, -b.d / 2 - 6, 4, 2)
  return { stair, furniture }
}

// Axis-aligned wall centerlines in plan coordinates. Windows are solid for
// movement. Each segment is ordered [minU, minV, maxU, maxV].
export function floorWalls(b, level) {
  const a = b.w / 2, c = b.d / 2
  const walls = [[-a, -c, -a, c], [a, -c, a, c]]
  if (level === 1) return [...walls, [-a, c, a, c], [-a, -c, a, -c]]
  walls.push([-a, c, b.bay - 3, c], [b.bay + 3, c, a, c])
  if (b.wing) {
    const back = -c - 12
    walls.push([-a, -c, -3, -c], [3, -c, a, -c],
      [-8, back, -8, -c], [8, back, 8, -c],
      [-8, back, -3, back], [3, back, 8, back])
  } else {
    walls.push([-a, -c, a, -c])
  }
  return skylineWalls(b, level, walls)
}
