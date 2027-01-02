import { Box3, BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'

// Forge batches are static. Share immutable CPU arrays but give each
// geometry its own attribute handles for independent GPU disposal. Keep
// the general clone path for imported, interleaved or specialized meshes.
export function projectedGeometry(source, uv) {
  const { position, normal, color } = source.attributes
  const simple = source.constructor === BufferGeometry && source.index && color &&
    !source.groups.length && !Object.keys(source.morphAttributes).length &&
    Object.keys(source.attributes).every(key => ['position','normal','color','uv'].includes(key)) &&
    [position, normal, color].every(a => a.array instanceof Float32Array && !a.isInterleavedBufferAttribute)
  let geometry
  if (simple) {
    const wrap = a => new BufferAttribute(a.array, a.itemSize, a.normalized)
    geometry = new BufferGeometry()
    geometry.name = source.name
    geometry.setIndex(wrap(source.index))
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, wrap(source.attributes[name]))
    geometry.setDrawRange(source.drawRange.start, source.drawRange.count)
    geometry.boundingBox = source.boundingBox?.clone() ?? null
    geometry.boundingSphere = source.boundingSphere?.clone() ?? null
    geometry.userData = source.userData
  } else {
    geometry = source.clone()
    // Authored tangents describe the previous UVs. Let the standard
    // shader derive new tangents from position and UV derivatives.
    geometry.deleteAttribute('tangent')
  }
  return geometry.setAttribute('uv', uv)
}

// Coordinates are built in the rigid local frame, including the scale of
// parent nodes. Moving or turning a door must not slide its grain.
export function thresholdUV(mesh, metres, timber = false) {
  const { geometry } = mesh
  const { position, normal } = geometry.attributes
  if (!position || normal?.count !== position.count || !(metres > 0)) return null
  mesh.updateWorldMatrix(true, false)
  const scale = new Vector3().setFromMatrixScale(mesh.matrixWorld)
  if (!(Math.min(scale.x, scale.y, scale.z) > 0)) return null
  const uv = new Float32Array(2 * position.count)
  const n = new Vector3(), u = new Vector3(), v = new Vector3(), point = new Vector3()
  const up = new Vector3(0, 1, 0), horizontal = new Vector3(1, 0, 0)
  const read = (out, i) => out.fromBufferAttribute(position, i).multiply(scale)
  const basis = (i, grain) => {
    n.fromBufferAttribute(normal, i).divide(scale).normalize()
    if (grain) u.crossVectors(grain, n)
    if (!grain || u.lengthSq() < 1e-10) {
      // Horizontal courses on walls. V ascends a pitched roof even when
      // the double-sided forge emits its facet with a downward normal.
      if (Math.abs(n.y) > .9998) u.copy(horizontal).addScaledVector(n, -n.x)
      else u.crossVectors(up, n)
    }
    u.normalize()
    v.crossVectors(n, u)
  }
  const write = i => {
    read(point, i)
    uv[2*i] = point.dot(u) / metres
    uv[2*i+1] = point.dot(v) / metres
  }
  const axis = mesh.userData.grainAxis
  const custom = timber && Array.isArray(axis) && axis.length === 3 && axis.every(Number.isFinite)
    ? new Vector3(...axis).multiply(scale).normalize() : null
  // Forge uses private corners per triangle or quad. Only apply a per-face
  // grain if the entire index follows that contract. General indexed meshes
  // can share corners and should supply a single grainAxis in local space.
  const ix = geometry.index?.array
  function facets(paint) {
    if (!ix) return false
    let i = 0, j = 0
    const a = new Vector3(), b = new Vector3(), d = new Vector3()
    while (j < ix.length) {
      if (ix[j] !== i || ix[j+1] !== i+1 || ix[j+2] !== i+2) return false
      const quad = ix[j+3] === i && ix[j+4] === i+2 && ix[j+5] === i+3
      const count = quad ? 4 : 3
      if (paint) {
        read(a, i)
        read(b, i+1).sub(a)
        read(d, i+count-1).sub(a)
        basis(i, b.lengthSq() > d.lengthSq() ? b : d)
        for (let k = 0; k < count; ++k) write(i+k)
      }
      j += quad ? 6 : 3
      i += count
    }
    return i === position.count
  }
  if (timber && !custom && facets(false)) facets(true)
  else {
    let grain = custom
    if (timber && !grain) {
      const size = new Box3().setFromBufferAttribute(position).getSize(point).multiply(scale)
      grain = new Vector3()
      grain.setComponent(size.x > size.y && size.x > size.z ? 0 : size.z > size.y ? 2 : 1, 1)
    }
    for (let i = 0; i < position.count; ++i) {
      basis(i, grain)
      write(i)
    }
  }
  return uv.every(Number.isFinite) ? new Float32BufferAttribute(uv, 2) : null
}
