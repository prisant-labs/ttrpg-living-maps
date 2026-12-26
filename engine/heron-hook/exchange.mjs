// Heron & Hook, Labs sample only. The only binding in scope is this measured survey.
// All operations return new JSON snapshots. Commit an arrival only after DM review.
const scope = {
  format: 'heron-hook/1', placeId: 'larkweir-study', buildingId: 'heron-and-hook',
  placeRevision: 1,
  placeSha256: 'b10dad32d19c5503165aa822241934a3066c254e0b2ef046fb22e343896c11c0',
  mapId: 'labs_heron',
  mapSha256: '4daf8f094a1baaebabb0c3da072b5df2bbfa10c54275a1d98ef0d65b58212ed1'
}
const front = 'inn-front', kitchen = 'inn-kitchen'
const binding = {
  ...scope, kind: 'link', units: 'feet', gridFeet: 5,
  building: { center: [546,344], length: 50, depth: 26, clockwiseDegrees: 12 },
  ground: { levelId: 'labs_floor_0', bounds: [2,4,12,9] },
  portals: [
    { id: front, name: 'Main door', wall: 'n', edge: [7,4,'n'], inside: [7,4], outside: [7,3], status: 'confirmed' },
    { id: kitchen, name: 'Kitchen exit', wall: 's', edge: [2,9,'n'], inside: [2,8], outside: [2,9], status: 'proposed' }
  ],
  neighbor: { id: 'heron-stable', wall: 'n' }
}
const encode = text => new TextEncoder().encode(text)
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (s, max=256) => typeof s === 'string' && s.length <= max
const id = s => text(s, 96) && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(s)
const integer = (n, min, max) => Number.isInteger(n) && min <= n && n <= max
const digest = s => text(s,64) && /^[0-9a-f]{64}$/.test(s)
const mapLimit = 1024 * 1024

function check(condition, message) {
  if (!condition) throw new Error(message)
}
function fields(obj, names, label) {
  const keys = names.split(' ')
  check(object(obj) && Object.keys(obj).length === keys.length &&
    keys.every(k => Object.hasOwn(obj,k)), 'Unexpected or missing fields in ' + label + '.')
}
// Object key order and whitespace do not matter. Array order and types do.
function matches(value, expected) {
  if (Array.isArray(expected)) return Array.isArray(value) && value.length === expected.length &&
    expected.every((v,i) => matches(value[i],v))
  if (!object(expected)) return value === expected
  return object(value) && Object.keys(value).length === Object.keys(expected).length &&
    Object.entries(expected).every(([k,v]) => Object.hasOwn(value,k) && matches(value[k],v))
}

export async function sha256(bytes) {
  const result = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2,'0')).join('')
}
function decode(bytes, label, limit=16384) {
  check(bytes instanceof Uint8Array && bytes.length && bytes.length <= limit, 'Missing or oversized ' + label + '.')
  // Keep a byte-exact round trip, including any UTF-8 BOM and original line endings.
  let raw, data, count = 0
  try {
    raw = new TextDecoder('utf-8', { fatal:true, ignoreBOM:true }).decode(bytes)
    data = JSON.parse(raw.replace(/^\uFEFF/, ''), (_,v) => {
      if (object(v)) count += Object.keys(v).length
      return v
    })
  } catch {
    throw new Error('Cannot read ' + label + ' as UTF-8 JSON.')
  }
  // Count syntactic key tokens too. JSON.parse alone would silently accept a
  // conflicting second place, trip or edge key by dropping the first.
  for (const token of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*(:)?/g)) if (token[1]) count--
  check(count === 0, 'Duplicate fields in ' + label + '.')
  return { raw, data }
}

const exterior = 'Exterior doors or walls changed. Reconcile the link before returning.'
const blocked = 'A doorway or approach is blocked on the encounter map.'
function checkEdges(edges, floor) {
  check(Array.isArray(edges) && edges.length <= 350, 'Invalid encounter edge list.')
  const seen = new Set()
  const [l,t,r,b] = binding.ground.bounds
  let perimeter = 0
  for (const edge of edges) {
    fields(edge, 'x y side type state variant', 'encounter edge')
    const { x,y,side,type,state,variant } = edge
    const north = side === 'n'
    const key = [x,y,side].join(',')
    check((north || side === 'w') && integer(x,0,north ? 13 : 14) &&
      integer(y,0,north ? 11 : 10) && !seen.has(key), 'Invalid or duplicate encounter edge.')
    seen.add(key)
    const onWall = north ? (y === t || y === b) && l <= x && x < r :
      (x === l || x === r) && t <= y && y < b
    if (onWall) {
      perimeter++
      const portal = floor === 0 && binding.portals.find(p => p.edge.join(',') === key)
      if (portal) {
        check(type === 'door' && state === 'closed' && variant === (portal.id === front ? 'double' : 'wood'), exterior)
      } else check(type === 'wall' || type === 'window', exterior)
    }
    if (type === 'door') {
      check(['open','closed','locked'].includes(state) && ['wood','double','iron','secret'].includes(variant),
        'Invalid encounter door.')
      check(l <= x && x < r && t <= y && y < b || onWall, exterior)
    } else {
      check(['wall','window'].includes(type) && state === null && variant === null, 'Unknown encounter edge.')
    }
    if (!floor && north && x === 7 && (y === 2 || y === 3)) throw new Error(blocked)
  }
  check(perimeter === 2 * (r-l+b-t), exterior)
}

function checkEncounter(map) {
  fields(map,'schemaVersion id name settingId gridFeetPerCell seed levels','battle map')
  check(map.id === scope.mapId && map.schemaVersion === 2 && map.gridFeetPerCell === 5 &&
    map.settingId === 'town' && map.seed === null && text(map.name) &&
    Array.isArray(map.levels) && map.levels.length === 2, 'Wrong encounter, scale or floor count.')
  const ids = new Set(), stairs = []
  let starts = 0
  const approach = [[7,1],[7,2], ...binding.portals.flatMap(p => [p.inside,p.outside])]
  for (const [floor, level] of map.levels.entries()) {
    fields(level,'id name elevation width height cells edges objects lighting','encounter floor')
    check(level.id === 'labs_floor_' + floor && level.elevation === floor && text(level.name) &&
      level.width === 14 && level.height === 11 && Array.isArray(level.cells) && level.cells.length === 11,
      'Floor identity or dimensions changed.')
    check(matches(level.lighting,{ ambient:null,fogColor:null,fogDensity:null,openSky:!floor }), 'Unsupported floor lighting.')
    level.cells.forEach((row,y) => {
      check(Array.isArray(row) && row.length === 14,'Invalid row of encounter squares.')
      row.forEach((cell,x) => {
        if (floor && (x < 2 || x >= 12 || y < 4 || y >= 9)) return check(cell === null, exterior)
        fields(cell,'terrainId passable difficult note','encounter square')
        check(id(cell.terrainId) && typeof cell.passable === 'boolean' &&
          typeof cell.difficult === 'boolean' && text(cell.note,8192), 'Invalid encounter square.')
      })
    })
    if (!floor) for (const [x,y] of approach) check(level.cells[y][x].passable, blocked)
    checkEdges(level.edges,floor)
    check(Array.isArray(level.objects) && level.objects.length <= 512,'Invalid encounter object list.')
    for (const item of level.objects) {
      fields(item,'id typeId x y rotation w h props','encounter object')
      const { typeId,x,y,w,h,rotation,props } = item
      check(id(item.id) && !ids.has(item.id) && id(typeId) && [0,90,180,270].includes(rotation) &&
        integer(w,1,14) && integer(h,1,14), 'Invalid encounter object or duplicate identifier.')
      ids.add(item.id)
      fields(props,'locked trapDC label linkedLevelId linkedObjectId','object properties')
      check(typeof props.locked === 'boolean' && (props.trapDC === null || integer(props.trapDC,0,100)) &&
        text(props.label,2048), 'Invalid object properties.')
      const [dx,dy] = rotation % 180 ? [h,w] : [w,h]
      check(integer(x,0,14-dx) && integer(y,0,11-dy),'Object outside encounter bounds.')
      if (typeId === 'player_start') {
        check(!floor && x === 7 && y === 1 && w === 1 && h === 1, 'The original player start moved.')
        starts++
      } else if (!floor) {
        check(!approach.some(([a,b]) => x <= a && a < x+dx && y <= b && b < y+dy),blocked)
      }
      if (typeId === 'stairs_up' || typeId === 'stairs_down') {
        check(typeId === (floor ? 'stairs_down' : 'stairs_up') && !stairs[floor], 'Unexpected staircase.')
        stairs[floor] = item
      } else check(props.linkedLevelId === null && props.linkedObjectId === null,'Unknown floor link.')
    }
  }
  check(starts === 1,'Missing or duplicate player start.')
  for (const i of [0,1]) check(stairs[i] && stairs[1-i] && stairs[i].props.linkedLevelId === map.levels[1-i].id &&
    stairs[i].props.linkedObjectId === stairs[1-i].id, 'Missing or mismatched staircase.')
}

function readMap(bytes) {
  const { raw, data } = decode(bytes,'battle map',mapLimit)
  checkEncounter(data)
  return raw
}
// A host may pin the one reviewed move using its own survey bytes. Never
// source this override from link.json or the save being restored.
function checkBinding(link, override) {
  if (override !== undefined) {
    fields(override, 'placeRevision placeSha256 building', 'reviewed survey')
    check(override.placeRevision === 2 && digest(override.placeSha256) &&
      override.placeSha256 !== scope.placeSha256 &&
      matches(override.building,{ ...binding.building, center:[541,344] }),
      'Unsupported town revision.')
  }
  check(matches(link,{ ...binding,...override }), 'Link differs from the reviewed Larkweir survey, doors or original encounter.')
}
export async function createSession(streetBytes,linkBytes,mapBytes,override) {
  const link = decode(linkBytes,'link').data
  checkBinding(link,override)
  const map = readMap(mapBytes)
  check(streetBytes instanceof Uint8Array && streetBytes.length <= mapLimit &&
    await sha256(streetBytes) === link.placeSha256, 'The street survey has changed. Review a fresh link.')
  check(await sha256(encode(map)) === scope.mapSha256, 'Choose the original battle map, including its line endings.')
  return { link, map, mapSha256:scope.mapSha256, pending:null, approval:'proposed',
    day:1, locked:false, consumed:[], lastPortal:null }
}

function entry(state,tripId) {
  check(id(tripId) && !state.consumed.includes(tripId), 'Invalid or previously used trip.')
  const { placeRevision, placeSha256 } = state.link
  return { ...scope, placeRevision, placeSha256, mapSha256:state.mapSha256, kind:'enter', tripId,
    levelId:binding.ground.levelId, portalId:front, sessionDay:state.day, minuteOfDay:1140 }
}
function checkState(state) {
  fields(state,'link map mapSha256 pending approval day locked consumed lastPortal','saved session')
  const { placeRevision, placeSha256, building } = state.link ?? {}
  checkBinding(state.link,placeRevision === 2 ? { placeRevision, placeSha256, building } : undefined)
  check(text(state.map,mapLimit) && digest(state.mapSha256) &&
    ['proposed','approved','declined'].includes(state.approval) &&
    [1,2].includes(state.day) && typeof state.locked === 'boolean' &&
    Array.isArray(state.consumed) && state.consumed.length <= 10000 && state.consumed.every(id) &&
    new Set(state.consumed).size === state.consumed.length &&
    [null,front,kitchen].includes(state.lastPortal), 'Invalid saved evening or trip history.')
  if (!state.consumed.length) check(state.mapSha256 === scope.mapSha256 && state.lastPortal === null,
    'Missing saved trip history.')
  if (state.pending !== null) check(object(state.pending) && matches(state.pending,entry(state,state.pending.tripId)),
    'Stored departure differs from the accepted itinerary.')
}
export async function restoreSession(state,override) {
  checkBinding(state?.link,override)
  checkState(state)
  const bytes = encode(state.map)
  check(readMap(bytes) === state.map && await sha256(bytes) === state.mapSha256, 'Accepted map bytes do not match the save.')
  return structuredClone(state)
}

function available(state) {
  checkState(state)
  check(!state.pending, 'Return from the pending trip first.')
}
export function review(state,approval) {
  available(state)
  const next = { ...state, approval }
  checkState(next)
  return next
}
export function evening(state,day,locked=false) {
  available(state)
  const next = { ...state, day, locked, lastPortal:null }
  checkState(next)
  return next
}
export function depart(state,tripId=crypto.randomUUID()) {
  available(state)
  check(state.consumed.length < 10000, 'Trip history full.')
  return { ...state, pending:entry(state,tripId) }
}

export async function arrive(state,returnBytes,savedBytes,isClear) {
  checkState(state)
  const receipt = decode(returnBytes,'return').data
  check(object(receipt) && !state.consumed.includes(receipt.tripId),'Invalid return or trip already consumed.')
  check(state.pending,'No pending trip for this return.')
  const { portalId, savedMapSha256 } = receipt
  check(portalId === front || portalId === kitchen, 'Unknown exit. Use a linked ground floor door.')
  check(digest(savedMapSha256) && matches(receipt,{ ...state.pending, kind:'return', portalId, savedMapSha256 }),
    'Return does not match the pending trip, place, floor, time or accepted map.')
  if (portalId === kitchen) {
    check(state.approval === 'approved','The kitchen exit was not approved. Return through the main door.')
    check(!state.locked,'Kitchen locked tonight. Return through the main door.')
  }
  const map = readMap(savedBytes)
  check(await sha256(encode(map)) === savedMapSha256,'Choose the matching saved battle map. File bytes differ.')
  check(typeof isClear === 'function' && isClear(portalId) === true,'Outside landing blocked. Choose another exit.')
  return { ...state, pending:null, map, mapSha256:savedMapSha256, lastPortal:portalId,
    consumed:[...state.consumed,receipt.tripId] }
}
