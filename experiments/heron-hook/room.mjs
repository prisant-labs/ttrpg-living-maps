// A two-floor sample for the Living Maps walkthrough. No editor or saved trip required.
import { sha256 } from '../../engine/heron-hook/exchange.mjs'

const object = (id, typeId, x, y, w = 1, h = 1, props = {}) => ({
  id, typeId, x, y, rotation: 0, w, h,
  props: { locked: false, trapDC: null, label: '', linkedLevelId: null, linkedObjectId: null, ...props }
})

function floor(index) {
  const width = 14, height = 11
  const cells = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const indoors = x >= 2 && x < 12 && y >= 4 && y < 9
      if (index && !indoors) return null
      return { terrainId: indoors ? 'wood_planks' : 'cobblestone', passable: true, difficult: false, note: '' }
    }))
  const edges = []
  function edge(x, y, side, variant = null) {
    edges.push({ x, y, side, type: variant ? 'door' : 'wall', state: variant ? 'closed' : null, variant })
  }
  for (let x = 2; x < 12; x++) {
    edge(x, 4, 'n', !index && x === 7 ? 'double' : null)
    edge(x, 9, 'n', !index && x === 2 ? 'wood' : null)
  }
  for (let y = 4; y < 9; y++) {
    edge(2, y, 'w')
    edge(12, y, 'w')
  }
  const objects = index ? [
    object('down', 'stairs_down', 11, 4, 1, 2, { linkedLevelId: 'labs_floor_0', linkedObjectId: 'up' }),
    object('west', 'bed', 3, 4, 1, 2),
    object('east', 'bed', 9, 7, 1, 2)
  ] : [
    object('up', 'stairs_up', 11, 4, 1, 2, { linkedLevelId: 'labs_floor_1', linkedObjectId: 'down' }),
    object('start', 'player_start', 7, 1)
  ]
  return {
    id: 'labs_floor_' + index, name: index ? 'Second floor' : 'Ground floor', elevation: index,
    width, height, cells, edges, objects,
    lighting: { ambient: null, fogColor: null, fogDensity: null, openSky: !index }
  }
}

export function sampleRoom() {
  return {
    schemaVersion: 2, id: 'labs_heron', name: 'Heron & Hook · Labs',
    settingId: 'town', gridFeetPerCell: 5, seed: null, levels: [floor(0), floor(1)]
  }
}

export function furnish(room) {
  const copy = structuredClone(room)
  const furniture = copy.levels[1].objects
  furniture.find(o => o.id === 'east').props.label = 'Blue canopy'
  if (!furniture.some(o => o.id === 'rug')) furniture.push(object('rug', 'round_rug', 6, 6, 2, 2))
  return copy
}

// Simulate only the other side of the file handoff. The viewer still validates
// the candidate, checks the actual landing and commits only on success.
export async function sampleReturn(pending, room, portalId) {
  const bytes = value => new TextEncoder().encode(JSON.stringify(value))
  const map = bytes(room)
  const receipt = bytes({ ...pending, kind: 'return', portalId, savedMapSha256: await sha256(map) })
  return { receipt, map }
}
