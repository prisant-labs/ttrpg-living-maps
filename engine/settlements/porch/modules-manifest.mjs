import {roomLayout} from '../detail-walk-layout.mjs'

// A rendering manifest is separate from the survey. Only the caller supplies
// existing sockets, permitted volumes, sweep and output rights.
export function requireModule(ok, reason) {
  if (!ok) throw new Error('Module: ' + reason)
}

export function fields(value, allowed, label) {
  requireModule(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).every(key => allowed.includes(key)), 'unsupported ' + label)
}

export function vector(value, n = 3, limit = 100) {
  return Array.isArray(value) && value.length === n &&
    Array.from(value).every(x => Number.isFinite(x) && Math.abs(x) <= limit)
}

function name(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(value)
}

function bounds(box) {
  fields(box, ['min','max'], 'bounds')
  requireModule(vector(box.min) && vector(box.max) &&
    box.min.every((x,i) => x < box.max[i]), 'invalid bounds')
}

function positive(x) {
  return Number.isFinite(x) && x > 0 && x <= 100
}

function opening(value) {
  fields(value, ['width','height'], 'opening')
  requireModule(positive(value.width) && positive(value.height), 'invalid opening')
}

const same = (a,b) => a.every((x,i) => x === b[i])
const outputs = ['web','offline','source','redistribute']
export function permit(entry, output) {
  requireModule(['web','offline'].includes(output) && entry.permissions[output] &&
    entry.permissions.redistribute, 'output not permitted')
}

function anchors(value) {
  requireModule(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length <= 32 &&
    Object.entries(value).every(([key,v]) => name(key) && vector(v)), 'invalid anchors')
}

function door(entry) {
  const {kind,opening:size,sweep,anchors:points} = entry
  if (kind === 'frame' || kind === 'leaf') opening(size)
  else requireModule(size === undefined, 'unexpected opening')
  if (kind === 'leaf') {
    fields(sweep, ['hinge','radians'], 'sweep')
    const side = sweep.hinge === 'left' ? -1 : sweep.hinge === 'right' ? 1 : 0
    requireModule(side && points.hinge && side * points.hinge[0] >= size.width/2 &&
      points.hinge[1] === 0 && side * sweep.radians === Math.PI/2 &&
      Number.isFinite(sweep.radians), 'unsupported hinge or sweep')
    const {min,max} = entry.bounds
    // At the quarter turn, local Z becomes outward distance from the jamb.
    requireModule(side * points.hinge[0] + min[2] >= size.width/2 - .0001 &&
      min[1] >= -.0001 && max[1] <= size.height + .0001 &&
      (side < 0 ? max[0] : -min[0]) > 0, 'leaf does not clear opening')
  } else requireModule(sweep === undefined, 'unexpected sweep')
  if (kind === 'frame') {
    requireModule(points.left && same(points.left,[-size.width/2,0,0]) &&
      points.right && same(points.right,[size.width/2,0,0]), 'frame anchors')
  }
}

export function checkEntry(e) {
  fields(e, ['id','kind','revision','file','sha256','units','up','front','pivot',
    'bounds','anchors','opening','sweep','slots','uvMetres','lightMapUV','low',
    'fallback','creator','rights','permissions','bytes','triangles'], 'entry')
  for (const key of ['bytes','triangles']) {
    if (key in e) requireModule(Number.isSafeInteger(e[key]) && e[key] > 0, 'invalid declared count')
  }
  requireModule(name(e.id) && Number.isSafeInteger(e.revision) && e.revision > 0 &&
    ['frame','leaf','stone','eave'].includes(e.kind), 'invalid identity')
  requireModule(typeof e.file === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}\.glb$/.test(e.file) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(e.file), 'expected local GLB basename')
  requireModule(typeof e.sha256 === 'string' && /^[a-f0-9]{64}$/.test(e.sha256), 'invalid SHA-256')
  requireModule(e.units === 'm' && e.up === '+Y' && e.front === '+Z' &&
    vector(e.pivot) && same(e.pivot,[0,0,0]), 'units, orientation or pivot')
  bounds(e.bounds)
  anchors(e.anchors)
  door(e)
  requireModule(Array.isArray(e.slots) && e.slots.length && e.slots.length <= 32 &&
    new Set(e.slots).size === e.slots.length &&
    Array.from(e.slots).every(s => ['stone','slate','timber','iron','plaster'].includes(s)), 'invalid slots')
  requireModule(positive(e.uvMetres) && [null,1].includes(e.lightMapUV), 'UV metadata')
  requireModule((e.low === null || name(e.low)) && e.fallback === 'procedural', 'invalid fallback')
  fields(e.permissions, outputs, 'permissions')
  requireModule(outputs.every(k => typeof e.permissions[k] === 'boolean') &&
    [e.creator,e.rights].every(s => typeof s === 'string' && s.trim() && s.length <= 512),
  'missing rights evidence or output permissions')
  return e
}

function checked(manifest) {
  fields(manifest, ['version','entries'], 'manifest')
  const {entries,version} = manifest
  requireModule(version === 1 && Array.isArray(entries) && entries.length > 0 &&
    entries.length <= 64, 'manifest version or count')
  const ids = new Map(), files = new Set()
  for (const e of entries) {
    checkEntry(e)
    requireModule(!ids.has(e.id) && !files.has(e.file.toLowerCase()), 'duplicate id or file')
    ids.set(e.id,e)
    files.add(e.file.toLowerCase())
  }
  for (const e of entries) if (e.low !== null) {
    const low = ids.get(e.low)
    requireModule(low && low.low === null && low.kind === e.kind &&
      low.opening?.width === e.opening?.width && low.opening?.height === e.opening?.height &&
      low.sweep?.hinge === e.sweep?.hinge &&
      Object.keys(e.anchors).every(k => Object.hasOwn(low.anchors,k) && same(e.anchors[k],low.anchors[k])),
    'incompatible low detail alternative')
  }
  return manifest
}

export function moduleManifest(entries) {
  requireModule(Array.isArray(entries), 'expected entries')
  return checked({version:1, entries:structuredClone(entries).map(e => ({
    units:'m',up:'+Y',front:'+Z',pivot:[0,0,0],anchors:{},lightMapUV:null,
    low:null,fallback:'procedural',...e
  }))})
}

export function readModuleManifest(manifest) {
  return checked(structuredClone(manifest))
}

// Call on a validated survey. Sizes come from the approved shell, never
// inferred from the model being fitted. Native sliding leaves remain intact.
export function studyFrameSocket(world, id, size) {
  opening(size)
  const site = world.sites.find(s => s.doors.includes(id))
  const node = world.nodes.find(n => n.id === id)
  requireModule(site && node, 'unknown survey door')
  const {side} = roomLayout(site,world.nodes).doors.find(d => d.id === id)
  const yaw = -(site.angle ?? 0)*Math.PI/180 + side*Math.PI/2
  return {id,kind:'frame',position:[node.x,node.y,node.z],yaw:yaw%(2*Math.PI),opening:{...size}}
}

export function fitModule(entry, socket) {
  checkEntry(entry)
  fields(socket, ['id','kind','position','yaw','opening','sweep','anchors','bounds'], 'socket')
  const {id,kind,position,yaw} = socket
  requireModule(name(id) && kind === entry.kind && vector(position,3,1e6) &&
    Number.isFinite(yaw) && Math.abs(yaw) <= 2*Math.PI, 'invalid socket pose or kind')
  if (entry.opening) {
    opening(socket.opening)
    requireModule(socket.opening.width === entry.opening.width &&
      socket.opening.height === entry.opening.height, 'opening mismatch')
  } else requireModule(socket.opening === undefined && socket.bounds, 'missing prop volume')
  if (kind === 'leaf') {
    fields(socket.sweep, ['hinge','radians'], 'socket sweep')
    requireModule(socket.anchors?.hinge && socket.sweep.hinge === entry.sweep.hinge &&
      socket.sweep.radians === entry.sweep.radians, 'sweep mismatch')
  } else requireModule(socket.sweep === undefined, 'unexpected socket sweep')
  if (socket.anchors !== undefined) {
    anchors(socket.anchors)
    for (const [key,p] of Object.entries(socket.anchors)) {
      requireModule(Object.hasOwn(entry.anchors,key) && same(p,entry.anchors[key]), 'anchor mismatch')
    }
  }
  if (socket.bounds !== undefined) {
    bounds(socket.bounds)
    requireModule(entry.bounds.min.every((x,i) => x >= socket.bounds.min[i] &&
      entry.bounds.max[i] <= socket.bounds.max[i]), 'outside socket volume')
  }
  return {id,kind,position:[...position],yaw}
}
