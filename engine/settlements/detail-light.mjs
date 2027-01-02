import * as T from 'three'
import textures from '../../assets/detail-textures.mjs'
import { rng } from '../generation/random.mjs'
import { footprint } from './scene-ground.mjs'

// Metres per repeat, relief strength, and a multiplier in linear light.
// The original surface colour still distinguishes different architectural traditions.
const finishes = {
  masonry: ['masonry', 3.5, .95, 1.05], stone: ['masonry', 3.5, .74, 1.04],
  roof: ['roof', 3, .93, 1.12], timber: ['timber', 1.16, .58, 1.07],
  road: ['road', 2.35, 1.05, .95], grass: ['grass', 8, .73, .88],
  terrain: ['masonry', 4.7, 1, 1], plaster: ['plaster', 1.55, .53, 1.02],
  trees: ['grass', 3, .44, 1.05]
}

function texture(bytes, size) {
  const t = new T.DataTexture(bytes, size, size)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

function surfaces(key, lite) {
  const [size, diffuse, relief] = textures[key]
  const pixels = atob(diffuse)
  // Center the neutral detail around the authored vertex dye. A lookup table
  // decodes the JPEG brightness response once per value, not per texel.
  let sum = 0
  for (let i = 0; i < pixels.length; i++) sum += pixels.charCodeAt(i)
  const mean = sum / pixels.length
  const lut = Uint8ClampedArray.from({ length: 256 }, (_, i) => 154 * (i / mean) ** 1.85)
  const colors = new Uint8Array(pixels.length * 4)
  for (let i = 0; i < pixels.length; i++) {
    colors[i*4] = colors[i*4+1] = colors[i*4+2] = lut[pixels.charCodeAt(i)]
    colors[i*4+3] = 255
  }
  const map = texture(colors, size)
  if (lite) return { map }

  const data = atob(relief)
  const normals = new Uint8ClampedArray(data.length * 2)
  const rough = new Uint8Array(normals.length)
  for (let i = 0; i < data.length; i += 2) {
    const a = data.charCodeAt(i), b = data.charCodeAt(i+1)
    const x = (a & 252) + 1.5, y = (b & 252) + 1.5
    const z = Math.sqrt(Math.max(0, 127.5**2 - (x-127.5)**2 - (y-127.5)**2))
    normals[2*i] = x
    normals[2*i+1] = y
    normals[2*i+2] = z + 127.5
    normals[2*i+3] = rough[2*i+3] = 255
    rough[2*i+1] = Math.max(84, ((a & 3) * 4 + (b & 3)) * 17)
  }
  return { map, normalMap: texture(new Uint8Array(normals.buffer), size/2),
    roughnessMap: texture(rough, size/2) }
}

// The forge duplicates corners per facet. Project vertical walls onto their
// own horizontal tangent so rotated facades keep mortar courses level.
function project(geometry, metres, roof = false) {
  const { position: p, normal: n } = geometry.attributes
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i)
    const f = Math.sqrt(nx*nx + nz*nz)
    if (f < (roof ? .02 : .48)) {
      uv[2*i] = x / metres
      uv[2*i+1] = -z / metres
    } else {
      uv[2*i] = (x*nz - z*nx) / (f*metres)
      uv[2*i+1] = (y*f - ny*(x*nx + z*nz)/f) / metres
    }
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
}

function ripples() {
  const n = 64, data = new Uint8ClampedArray(n*n*4)
  for (let j=0; j<n; ++j) for (let i=0; i<n; ++i) {
    const x = i*Math.PI*2/n, z = j*Math.PI*2/n, k = (j*n+i)*4
    data[k] = 127.5 + Math.sin(3*x + 2*z)*7 + Math.sin(4*x + z)*3
    data[k+1] = 127.5 + Math.cos(2*x + 6*z)*12 + Math.cos(13*z - 3*x)*7
    data[k+2] = data[k+3] = 255
  }
  return texture(new Uint8Array(data.buffer), n)
}

// Two decorative silhouettes beyond the surveyed bounds. At tabletop height
// hide both layers so their slopes cannot be mistaken for playable terrain.
function hills(scene, box) {
  const random = rng('distant ridges')
  return [0, 1].map(layer => {
    const verts = [], indices = []
    const radius = box.span * (1.9 - .64*layer)
    const count = 160
    for (let i=0; i<count; i++) {
      const t = i * Math.PI*2/count
      const h = .105 + .04*Math.sin(6*t+layer) + .039*Math.cos(11*t) + .017*Math.sin(25*t) + random()*.018
      const x = radius*Math.cos(t), z = radius*Math.sin(t)
      verts.push(x, -box.span*.6, z, x, radius*(h - layer*.067), z)
      const a = 2*i, b = 2*((i+1)%count)
      indices.push(a,a+1,b,b,a+1,b+1)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(verts,3))
    geo.setIndex(indices)
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ side:T.DoubleSide, fog:false }))
    mesh.name = 'Distant ridge ' + layer
    mesh.position.set(box.cx, box.low, box.cz)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })
}

export function detailLight(scene, world, { materials = false, environment = false, lite = false } = {}) {
  const maps = new Map(), windows = [], exposed = []
  let sun, fill, sky
  scene.traverse(mesh => {
    if (mesh.isDirectionalLight) sun = mesh
    if (mesh.isHemisphereLight) fill = mesh
    if (mesh.name === 'Wind and sky') sky = mesh.material.uniforms
    if (!mesh.isMesh) return
    if (mesh.name === 'glass') windows.push(mesh.material)
    const mat = mesh.material
    if (!mat.isMeshStandardMaterial) return
    if (materials && Object.hasOwn(finishes, mesh.name)) {
      const [key, size, strength, tint] = finishes[mesh.name]
      if (!maps.has(key)) maps.set(key, surfaces(key, lite))
      project(mesh.geometry, size, key === 'roof')
      Object.assign(mat, maps.get(key))
      mat.color.setScalar(tint * 1.52)
      mat.normalScale.setScalar(strength)
      mat.roughness = lite ? .88 : 1
      mat.needsUpdate = true
    }
    if (materials && (mesh.name === 'metal'||mesh.name==='hardware')) {
      mat.metalness = .52
      mat.roughness = .34
    }
    if (environment && ['road','terrain','grass','roof'].includes(mesh.name)) {
      exposed.push({ mat, color: mat.color.clone(), roughness: mat.roughness })
    }
    if (environment && mesh.name === 'water') {
      mat.roughness = .24
      mat.color.setRGB(.72,.86,.98)
      if (!lite) {
        project(mesh.geometry, 3.8)
        if (!maps.has('water')) maps.set('water', { normalMap: ripples() })
        mat.normalMap = maps.get('water').normalMap
        mat.needsUpdate = true
      }
    }
  })

  const box = footprint(world)
  const backdrop = environment && !lite ? hills(scene, box) : []
  if (environment && sun) {
    sun.shadow.mapSize.setScalar(lite ? 1024 : 2048)
    sun.shadow.radius = lite ? 1 : 1.6
    sun.shadow.normalBias = .045
  }
  if (sky && lite) sky.lite.value = true

  function update(dusk, camera, weather = 'clear') {
    if (!environment || !sun || !fill || !sky) return
    const walking = camera.near < .1
    const rain = weather === 'rain', mist = weather === 'mist'
    sky.keyDir.value.set(-.72, dusk ? .2 : .62, .54).normalize()
    sky.day.value = dusk ? .24 : 1
    sky.noon.value = dusk ? .03 : .59
    sky.storm.value = rain ? .88 : mist ? .58 : dusk ? .11 : .04
    const distance = sun.position.distanceTo(sun.target.position)
    sun.position.copy(sky.keyDir.value).multiplyScalar(distance).add(sun.target.position)
    sun.color.setHex(dusk ? 0xff9256 : 0xffdfa8)
    sun.intensity = (dusk ? 1.68 : 3.34) * (rain ? .24 : mist ? .49 : 1)
    fill.color.setHex(dusk ? 0x8ca5f7 : rain ? 0xb3c9db : 0xc3dcff)
    fill.groundColor.setHex(dusk ? 0xbe7c64 : 0xffd1a3)
    fill.intensity = (dusk ? 1.04 : 1.36) * (mist ? 1.21 : 1)
    for (const mat of windows) mat.color.setScalar(dusk ? 3.15 : rain ? 1.45 : .79)
    for (const { mat, color, roughness } of exposed) {
      mat.roughness = roughness * (rain ? .42 : 1)
      mat.color.copy(color).multiplyScalar(rain ? .75 : 1)
    }
    if (scene.fog) {
      scene.fog.color.setHex(rain ? (dusk ? 0x616783 : 0x95a8b6)
        : mist ? (dusk ? 0x937d96 : 0xd2d9d0) : dusk ? 0xba8492 : 0xfbe5ca)
      sky.haze.value.copy(scene.fog.color)
      if (walking) {
        scene.fog.near = Math.min(mist ? 3 : 13, box.span*.16)
        scene.fog.far = scene.fog.near + (mist ? Math.min(55,box.span*.48)
          : rain ? Math.min(98,box.span*.67) : box.span*(dusk ? .74 : .93))
      }
    }
    for (const [i,m] of backdrop.entries()) {
      m.visible = walking
      m.material.color.setHex(dusk ? [0x875f79,0x584b69][i] : [0xb6bcc6,0x889eab][i])
      if (scene.fog) m.material.color.lerp(scene.fog.color, mist ? .95 : rain ? .72 : 0)
    }
  }

  function dispose() {
    for (const set of maps.values()) for (const t of Object.values(set)) t.dispose()
    maps.clear()
    for (const m of backdrop.splice(0)) {
      m.removeFromParent()
      m.geometry.dispose()
      m.material.dispose()
    }
  }
  return { update, dispose }
}
