import {Group, LoadingManager} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fitModule, permit, readModuleManifest, requireModule as check} from './modules-manifest.mjs'
import {moduleLimits, verifiedModule} from './modules-glb.mjs'

export {fitModule, moduleManifest, readModuleManifest, studyFrameSocket} from './modules-manifest.mjs'
export {inspectModule, moduleLimits} from './modules-glb.mjs'

function decode(text) {
  check(typeof text === 'string' && text.length && text.length%4 === 0 &&
    text.length <= Math.ceil(moduleLimits.bytes/3)*4, 'missing or oversized packed file')
  const raw = atob(text)
  check(btoa(raw) === text, 'invalid base64')
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function parse(entry, text, active) {
  const {buffer} = await verifiedModule(entry,decode(text))
  if (!active()) return null
  const manager = new LoadingManager()
  manager.setURLModifier(() => { throw new Error('Module: external resource forbidden') })
  const {scene} = await new GLTFLoader(manager).parseAsync(buffer,'')
  return scene
}

function release(root) {
  // The validated subset has no maps, skeletons or multi-material meshes.
  const resources = new Set()
  root.traverse(o => {
    if (o.isMesh) {
      resources.add(o.geometry)
      resources.add(o.material)
    }
  })
  for (const resource of resources) resource.dispose()
}

// Cache lifetime is a viewer/profile choice. Each handle owns exactly one
// attachment. A retired load may finish parsing but cannot publish its tree.
export function moduleCache(pack, output) {
  const {entries} = readModuleManifest(pack.manifest)
  const files = new Map(), loads = new Map(), handles = new Set()
  let closed = false, bytes = 0
  for (const e of entries) {
    permit(e,output)
    const text = pack.files && Object.hasOwn(pack.files,e.file) ? pack.files[e.file] : undefined
    if (typeof text === 'string') {
      bytes += Math.floor(text.length*3/4) - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0)
      check(bytes <= moduleLimits.pack, 'pack budget')
      files.set(e.file,text)
    }
  }

  function acquire(entry) {
    const {id,file} = entry
    let load = loads.get(id)
    if (!load) {
      load = {users:0,root:null}
      loads.set(id,load)
      load.ready = parse(entry,files.get(file),() => load.users > 0).then(root => {
        if (root && !load.users) release(root)
        else load.root = root
      })
    }
    load.users++
    return load
  }

  function mount(parent, id, socket) {
    check(!closed && parent?.isObject3D, 'closed cache or invalid parent')
    const entry = entries.find(e => e.id === id)
    check(entry, 'unknown module')
    const pose = fitModule(entry,socket)
    const load = acquire(entry)
    const root = new Group()
    root.name = 'Module ' + pose.id
    root.position.fromArray(pose.position)
    root.rotation.y = pose.yaw
    const pivot = new Group()
    if (entry.sweep) pivot.position.fromArray(entry.anchors.hinge)
    root.add(pivot)

    function dispose() {
      if (!handles.delete(dispose)) return
      root.removeFromParent()
      pivot.clear()
      if (--load.users === 0) {
        loads.delete(id)
        if (load.root) release(load.root)
        load.root = null
      }
    }
    handles.add(dispose)
    const ready = load.ready.then(() => {
      if (!handles.has(dispose)) return null
      // Object transforms are private. Geometry and materials remain shared.
      pivot.add(load.root.clone(true))
      parent.add(root)
      return handles.has(dispose) ? root : null
    }).catch(error => {
      if (!handles.has(dispose)) return null
      dispose()
      throw error
    })
    function setFraction(value) {
      check(handles.has(dispose) && entry.sweep && Number.isFinite(value) &&
        value>=0 && value<=1, 'invalid leaf fraction')
      pivot.rotation.y = value * entry.sweep.radians
    }
    return {ready, dispose, setFraction, setOpen(open) {
      check(handles.has(dispose) && entry.sweep && typeof open === 'boolean', 'invalid leaf update')
      setFraction(open ? 1 : 0)
    }}
  }

  return {mount, dispose() {
    closed = true
    for (const dispose of handles) dispose()
    files.clear()
  }}
}
