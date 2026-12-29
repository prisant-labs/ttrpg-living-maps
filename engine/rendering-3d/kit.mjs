// Small building parts. Everything is measured in feet inside a local frame: u along, h up, v out.
import * as T from 'three'

const memo = new Map()
export function tone(hex, k = 1) {
  if (!memo.has(hex)) memo.set(hex, new T.Color(hex).toArray())
  return memo.get(hex).map((c) => c * k)
}
export class Frame {
  constructor(x, y, z, angle = 0) {
    Object.assign(this, { x, y, z, angle, c: Math.cos(angle), s: Math.sin(angle) })
  }
  P(u, h, v) { return [this.x + u * this.c - v * this.s, this.y + h, this.z + u * this.s + v * this.c] }
  // A frame that starts at (u, v) and is turned by the given angle.
  at(u, v, turn = 0, h = 0) { const [x, y, z] = this.P(u, h, v); return new Frame(x, y, z, this.angle + turn) }

}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

export class Kit {
  constructor() {
    this.batches = {}
  }
  batch(name) { return (this.batches[name] ??= { p: [], n: [], t: [], c: [] }) }
  // A flat polygon, listed anticlockwise from outside. Shade darkens single corners.
  poly(mat, pts, color, { shade, uv, origin = pts[0] } = {}) {
    const b = this.batch(mat), U = unit(sub(pts[1], pts[0])), N = unit(cross(U, sub(pts.at(-1), pts[0]))), V = cross(N, U)
    const put = (i) => {
      const q = sub(pts[i], origin), k = shade ? shade[i] : 1
      b.p.push(...pts[i])
      b.n.push(...N)
      b.t.push(...(uv ? uv[i] : [dot(q, U), dot(q, V)]))
      b.c.push(color[0] * k, color[1] * k, color[2] * k)
    }
    for (let i = 1; i < pts.length - 1; i++) { put(0); put(i); put(i + 1) }
  }
  box(mat, F, [u, h, v], [a, b, c], color, { taper = 0, base = false } = {}) {
    const x = a / 2, z = c / 2, X = x - taper, Z = z - taper, q = (i, j, k) => F.P(u + i, h + j, v + k)
    const wall = { shade: [0.78, 0.78, 1, 1] }
    this.poly(mat, [q(-x, 0, z), q(x, 0, z), q(X, b, Z), q(-X, b, Z)], color, wall)
    this.poly(mat, [q(x, 0, -z), q(-x, 0, -z), q(-X, b, -Z), q(X, b, -Z)], color, wall)
    this.poly(mat, [q(x, 0, z), q(x, 0, -z), q(X, b, -Z), q(X, b, Z)], color, wall)
    this.poly(mat, [q(-x, 0, -z), q(-x, 0, z), q(-X, b, Z), q(-X, b, -Z)], color, wall)
    this.poly(mat, [q(-X, b, Z), q(X, b, Z), q(X, b, -Z), q(-X, b, -Z)], color)
    if (base) this.poly(mat, [q(-x, 0, -z), q(x, 0, -z), q(x, 0, z), q(-x, 0, z)], color.map(c => c * 0.6))
  }
  // A squared timber between two local points.
  beam(mat, F, a, b, width, thick, color, up = [0, 0, 1]) {
    const A = F.P(...a), B = F.P(...b), d = unit(sub(B, A)), o = unit(sub(F.P(...up), F.P(0, 0, 0)))
    const s = unit(cross(d, o)), n = cross(s, d), w = width / 2, t = thick / 2
    const q = (E, i, j) => [0, 1, 2].map((k) => E[k] + s[k] * i * w + n[k] * j * t)
    const face = (i1, j1, i2, j2) => this.poly(mat, [q(A, i1, j1), q(B, i1, j1), q(B, i2, j2), q(A, i2, j2)], color)
    face(1, 1, -1, 1); face(-1, -1, 1, -1); face(1, -1, 1, 1); face(-1, 1, -1, -1)
    this.poly(mat, [q(B, -1, -1), q(B, -1, 1), q(B, 1, 1), q(B, 1, -1)], color)
    this.poly(mat, [q(A, -1, 1), q(A, -1, -1), q(A, 1, -1), q(A, 1, 1)], color)
  }
  drum(mat, F, [u, h, v], r0, r1, height, n, color, cap = true) {
    const q = (i, r, y) => F.P(u + Math.cos((i / n) * 6.2832) * r, h + y, v - Math.sin((i / n) * 6.2832) * r), top = []
    for (let i = 0; i < n; i++) {
      if (r1 > 0.01) this.poly(mat, [q(i, r0, 0), q(i + 1, r0, 0), q(i + 1, r1, height), q(i, r1, height)], color, { shade: [0.75, 0.75, 1, 1] })
      else this.poly(mat, [q(i, r0, 0), q(i + 1, r0, 0), q(i, 0, height)], color)
      top.push(q(i, r1, height))
    }
    if (cap && r1 > 0.01) this.poly(mat, top, color)
  }
  meshes(materials) {
    return Object.entries(this.batches).map(([name, b]) => {
      const g = new T.BufferGeometry()
      for (const [key, list, n] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.t, 2], ['color', b.c, 3]]) g.setAttribute(key, new T.Float32BufferAttribute(list, n))
      const mesh = new T.Mesh(g, materials[name])
      mesh.castShadow = mesh.receiveShadow = true
      mesh.name = name
      return mesh
    })
  }
}

const {hypot,sin,cos,abs,PI}=Math
const lemon="#ffe991"
export function pen(k,F){
 function line(a,b,r,col,m=1){
  if(hypot(...a.map((x,i)=>x-b[i]))<.001)return
  k.beam('wood',F,a,b,r,r,tone(col,m),abs(b[2]-a[2])>abs(b[1]-a[1])?[0,1,0]:[0,0,1])
 }
 const face=(ps,col,m=1,tag='wood',shade)=>k.poly(tag,ps.map(p=>F.P(...p)),tone(col,m),{shade})
 const box=(x,h,z,w,y,d,c,m=1)=>k.box('wood',F,[x,h,z],[w,y,d],tone(c,m),{base:true})
 const vase=(x,h,z,r,s,y,c,n=12)=>k.drum('wood',F,[x,h,z],r,s,y,n,tone(c))
 function chain(ps,d,c){for(let i=1;i<ps.length;i++)line(ps[i-1],ps[i],d,c)}
 function wheel(x,h,z,r,n,base,rim,spoke){
  const P=(a,t=1,o=0)=>[x+sin(a)*t*r,h+cos(a)*t*r,z+o]
  for(let i=0;i<n*2;i++){
    let a=i*PI/n,b=(i+1)*PI/n
    if(base)face([P(a),P(b),P(a,0)],base,i%2?.73:1)
    line(P(a,1,.03),P(b,1,.03),r*.098,rim)
    if(!(i%2)){
     face([P(a-.38,.17,.06),P(a,.9,.06),P(a+.38,.17,.06),P(a,0,.06)],spoke)
     line(P(a,.1,.07),P(a,.92,.07),.035,lemon)
    }
  }
 }
 return {line,face,box,vase,chain,wheel}
}
