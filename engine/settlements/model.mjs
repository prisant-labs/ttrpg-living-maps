// A settlement is a survey in metres. A visit (destination, closures, camera)
// stays outside the file. Loading, editing and routing never change the input.
const roofs = ['slate', 'clay', 'verdigris']
const cultures = ['elven', 'dwarven', 'gnomish']
const maxSize = 1_000_000
const id = v => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(v)
const name = v => typeof v === 'string' && v.trim() && v.length <= 120 && !/[\x00-\x1f<>]/.test(v)
const finite = n => Number.isFinite(n) && Math.abs(n) <= 5000
const span = n => finite(n) && n >= .1 && n <= 1000
const list = (a, max) => Array.isArray(a) && a.length <= max

function requireThat(condition, message) {
  if (!condition) throw new TypeError(message)
}

function record(value, fields, optional = []) {
  requireThat(value && Object.getPrototypeOf(value) === Object.prototype &&
    fields.every(k => Object.hasOwn(value, k)) &&
    Object.keys(value).every(k => fields.includes(k) || optional.includes(k)), 'Unexpected settlement fields')
}

function index(rows) {
  const byId = new Map()
  for (const item of rows) {
    requireThat(id(item?.id) && !byId.has(item.id), 'Missing or duplicate feature ID')
    byId.set(item.id, item)
  }
  return byId
}

function doorway(site, node) {
  if (!node || node.y !== site.y) return false
  const a = (site.angle ?? 0) * Math.PI / 180
  const dx = node.x - site.x, dz = node.z - site.z
  const x = Math.abs(dx * Math.cos(a) + dz * Math.sin(a))
  const z = Math.abs(dz * Math.cos(a) - dx * Math.sin(a))
  return (Math.abs(x - site.w / 2) < 1e-6 && z < 1e-6) ||
    (Math.abs(z - site.d / 2) < 1e-6 && x < 1e-6)
}

// A valid graph alone can still guide a walker through a solid wall. Clip a
// straight centerline to the building footprint in the building's own frame.
function hitsWall(site, a, b) {
  const angle = (site.angle ?? 0) * Math.PI / 180
  const c = Math.cos(angle), s = Math.sin(angle)
  const ax = a.x-site.x, az = a.z-site.z, dx = b.x-a.x, dz = b.z-a.z
  let lo = 0, hi = 1
  for (const [start,step,r] of [
    [ax*c+az*s,dx*c+dz*s,site.w/2],
    [az*c-ax*s,dz*c-dx*s,site.d/2]
  ]) {
    if (Math.abs(step) < 1e-9) {
      if (Math.abs(start) > r) return false
    } else {
      const u = (-r-start)/step, v = (r-start)/step
      lo = Math.max(lo,Math.min(u,v))
      hi = Math.min(hi,Math.max(u,v))
      if (hi < lo) return false
    }
  }
  return true
}

function outside(site, door, approach) {
  const x = door.x-site.x, z = door.z-site.z
  const dx = approach.x-door.x, dz = approach.z-door.z
  // Require a clear outward component. Tangential approaches scrape the wall.
  return x*dx + z*dz > Math.abs(z*dx - x*dz)
}

// Check both rectangles' axes. Touching along an edge is legal, but no
// elevated solid terrace may intersect an enterable floor, even at a corner.
function intrudes(tile, site) {
  if (tile.y <= site.y) return false
  const dx = site.x-tile.x, dz = site.z-tile.z
  const angle = (site.angle ?? 0) * Math.PI / 180
  const c = Math.cos(angle), s = Math.sin(angle)
  const C = Math.abs(c), S = Math.abs(s)
  return Math.abs(dx)*2 < tile.w + site.w*C + site.d*S - 1e-6 &&
    Math.abs(dz)*2 < tile.d + site.w*S + site.d*C - 1e-6 &&
    Math.abs(dx*c+dz*s)*2 < site.w + tile.w*C + tile.d*S - 1e-6 &&
    Math.abs(dz*c-dx*s)*2 < site.d + tile.w*S + tile.d*C - 1e-6
}

export function validate(world) {
  record(world, ['version','id','name','bounds','land','water','sites','nodes','edges','start','targets'])
  requireThat(world.version === 1 && id(world.id) && name(world.name), 'Invalid settlement or version')
  record(world.bounds, ['west','east','north','south'])
  const {west, east, north, south} = world.bounds
  requireThat([west,east,north,south].every(finite) && east-west >= .1 && south-north >= .1, 'Invalid bounds')
  const position = ({x,y,z}) => [x,y,z].every(finite) && x >= west && x <= east && z >= north && z <= south
  const box = v => position(v) && span(v.w) && span(v.d)
  requireThat(list(world.land, 2048) && world.land.length && list(world.water, 512) && world.water.length !== 1 &&
    list(world.nodes, 1024) && list(world.edges, 2048) && list(world.sites, 512) && world.sites.length &&
    list(world.targets, world.nodes.length), 'Invalid or oversized survey')
  for (const tile of world.land) {
    record(tile, ['x','z','y','w','d'])
    requireThat(box(tile), 'Invalid terrain tile')
  }
  let last
  for (const point of world.water) {
    record(point, ['x','z','y','width'])
    requireThat(position(point) && span(point.width) &&
      (!last || Math.hypot(point.x-last.x,point.z-last.z) >= .01), 'Invalid watercourse')
    last = point
  }

  const nodes = index(world.nodes)
  for (const node of world.nodes) {
    record(node, ['id','name','x','z','y'])
    requireThat(position(node) && name(node.name), 'Invalid route point')
  }
  requireThat((nodes.size ? nodes.has(world.start) : world.start === null) &&
    new Set(world.targets).size === world.targets.length && world.targets.every(t => nodes.has(t)), 'Unknown start or destination')

  index(world.sites)
  const doors = new Map()
  for (const site of world.sites) {
    record(site, ['id','name','x','z','y','w','d','floors','roof','culture','doors'], ['angle','locked'])
    requireThat(box(site) && (site.name === null || name(site.name)) &&
      Number.isInteger(site.floors) && site.floors >= 1 && site.floors <= 10 &&
      roofs.includes(site.roof) && cultures.includes(site.culture) && list(site.doors, 4) &&
      (!Object.hasOwn(site,'angle') || (finite(site.angle) && Math.abs(site.angle) <= 360)) &&
      (!Object.hasOwn(site,'locked') || typeof site.locked === 'boolean'), 'Invalid building')
    if (site.doors.length) {
      requireThat(!world.land.some(t=>intrudes(t,site)), 'Terrain intrudes into an enterable room')
    }
    for (const key of site.doors) {
      requireThat(!doors.has(key) && doorway(site, nodes.get(key)), 'Door must match one wall midpoint')
      doors.set(key, site)
    }
  }

  index(world.edges)
  const links = new Set()
  const interiors = new Set()
  for (const edge of world.edges) {
    record(edge, ['id','a','b','width','kind'])
    const a = nodes.get(edge.a), b = nodes.get(edge.b)
    const pair = a && b && [a.id, b.id].sort().join(':')
    requireThat(a && b && Math.hypot(a.x-b.x,a.z-b.z) >= .01 && !links.has(pair) &&
      span(edge.width) && ['street','bridge','room','stair'].includes(edge.kind), 'Invalid or duplicate route link')
    links.add(pair)
    const [door,other] = doors.has(a.id) ? [a,b] : [b,a]
    const owner = doors.get(door.id)
    if (edge.kind === 'room') {
      requireThat(owner && owner.x === other.x && owner.y === other.y && owner.z === other.z,
        'Room links run from a doorway to its room center')
      interiors.add(door.id)
    }
    for (const site of world.sites) {
      if (site === owner && edge.kind === 'room') continue
      if (site === doors.get(a.id)) requireThat(outside(site,a,b), 'Approach the doorway from outside')
      else if (site === doors.get(b.id)) requireThat(outside(site,b,a), 'Approach the doorway from outside')
      else requireThat(!hitsWall(site,a,b), 'Route passes through a building wall')
    }
  }
  requireThat(interiors.size === doors.size, 'Door without a room link')
  return world
}

// Three-dimensional walking length. Equal-cost alternatives break ties by
// stable node ID so a file with reordered collections gives the same path.
export function route(world, targetID, closedEdgeIDs = []) {
  validate(world)
  const nodes = index(world.nodes)
  const edges = index(world.edges)
  requireThat(nodes.has(targetID), 'Unknown destination')
  requireThat(list(closedEdgeIDs, edges.size) && closedEdgeIDs.every(key => edges.has(key)), 'Unknown closure')
  const closed = new Set(closedEdgeIDs)
  const adjacent = new Map([...nodes.keys()].map(key => [key, []]))
  for (const {id,a,b} of world.edges) {
    if (closed.has(id)) continue
    adjacent.get(a).push(b)
    adjacent.get(b).push(a)
  }
  const pending = new Set([...nodes.keys()].sort())
  const cost = new Map([[world.start, 0]]), prior = new Map()
  while (pending.size) {
    let best = Infinity, key
    for (const candidate of pending) {
      if (cost.get(candidate) < best) {
        key = candidate
        best = cost.get(candidate)
      }
    }
    if (!key) return []
    if (key === targetID) {
      const path = []
      for (; key; key = prior.get(key)) path.push(nodes.get(key))
      return path.reverse()
    }
    pending.delete(key)
    const a = nodes.get(key)
    for (const neighbor of adjacent.get(key)) {
      if (!pending.has(neighbor)) continue
      const b = nodes.get(neighbor)
      const distance = best + Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z)
      if (distance < (cost.get(neighbor) ?? Infinity)) {
        cost.set(neighbor, distance)
        prior.set(neighbor, key)
      }
    }
  }
  return []
}

export function edit(world, siteID, change) {
  validate(world)
  record(change, [], ['roof','culture'])
  const next = structuredClone(world)
  const site = next.sites.find(s => s.id === siteID)
  requireThat(site && !site.locked, 'Unknown or locked building')
  Object.assign(site, change)
  return validate(next)
}

export function save(world) {
  const text = JSON.stringify(validate(world))
  requireThat(text.length <= maxSize, 'Settlement file too large')
  return text
}

export function open(text) {
  requireThat(typeof text === 'string' && text.length <= maxSize, 'Expected a settlement file of at most one million characters')
  return validate(JSON.parse(text))
}
