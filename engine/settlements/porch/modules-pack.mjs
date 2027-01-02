// Node-only build boundary. The browser consumes a data literal with no paths
// to resolve. Never derive creator, licensing or publication rights from a GLB.
import {lstat, readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {inspectModule, moduleLimits} from './modules-glb.mjs'
import {moduleManifest, readModuleManifest, permit, requireModule as check} from './modules-manifest.mjs'

export async function packModules(directory, manifest, output) {
  const snapshot = readModuleManifest(manifest)
  const files = {}, reports = []
  let total = 0
  for (const entry of snapshot.entries) {
    permit(entry,output)
    const path = join(directory,entry.file)
    const stat = await lstat(path)
    total += stat.size
    check(stat.isFile() && stat.size <= moduleLimits.bytes &&
      total <= moduleLimits.pack, 'invalid local file or pack budget')
    const bytes = await readFile(path)
    check(bytes.length === stat.size, 'file changed during packing')
    reports.push(await inspectModule(entry,bytes))
    files[entry.file] = bytes.toString('base64')
  }
  return {manifest:snapshot,files,reports}
}

// Adapter for the threshold exporter. The same generic manifest constructor
// also accepts other reviewed stone, eave, door and frame suppliers.
export function thresholdManifest(catalog, {creator,rights,permissions,revision}) {
  const {units,up,front,openings,modules} = catalog
  check(catalog.revision === 1 && units === 'm' && up === '+Y' && front === '+Z' &&
    Array.isArray(modules), 'threshold catalog version or axes')
  const ids = new Set(modules.map(m => m.id))
  return moduleManifest(modules.map(({id,file,sha256,min,max,materials,bytes,triangles}) => {
    const match = /^(frame|leaf)-(\d{3})(-low|-right)?$|^(stone|eave)$/.exec(id)
    check(match && file === id+'.glb', 'threshold part')
    const [,part,code,suffix] = match
    const kind = part || id
    const entry = {id,kind,revision,file,sha256,bytes,triangles,bounds:{min,max},slots:materials,
      uvMetres:1,creator,rights,permissions}
    if (!part) return entry
    const size = openings[code]
    check(size && size.width === Number(code)/100, 'threshold width')
    entry.opening = {width:size.width,height:size.height}
    if (kind === 'frame') {
      check(suffix !== '-right', 'unexpected frame side')
      entry.anchors = {left:size.left,right:size.right,eave:size.eave}
      if (suffix === '-low') entry.lightMapUV = 1
      else if (ids.has(id+'-low')) entry.low = id+'-low'
    } else {
      const leaf = size.leaves.find(item => item.id === id)
      check(leaf && suffix !== '-low', 'missing leaf')
      entry.anchors = {hinge:leaf.hinge}
      entry.sweep = {hinge:suffix === '-right' ? 'right' : 'left', radians:leaf.radians}
    }
    return entry
  }))
}
