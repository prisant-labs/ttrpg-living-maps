import { lamp } from './rooms.mjs'

// The roofs stop at the edge of an open court. Both street arches follow the
// same surveyed gap. The long wall at the outer edge encloses the passage.
export function courtyard(t, p, b) {
  const { box, line, vase } = t
  const { courts, covers } = b.skyline
  for (const [i, court] of courts.entries()) {
    const { x, w, d, side, width } = court
    const outer = x + side*w/2
    const end = d/2
    const block = (w-width)/2
    box(x,-2,0,w,2.09,d,p.frame)
    for (let j = 0; j < d/2; j++) {
      const color = j%2 ? '#af8a69' : '#c29e70'
      box(x,.09,1-end+2*j,w-.05,.05,1.94,color)
    }
    vase(x,.15,0,2.13,2.13,.036,p.accent,12)
    vase(x,.19,0,1.71,1.71,.023,p.metal,12)
    vase(x,.22,0,1.41,1.41,.018,b.roof,8)
    vase(x,.24,0,.64,.64,.01,p.light,8)
    box(outer,0,0,.53,3,d,p.wall)
    box(outer,3,0,.76,.31,d,p.metal)
    box(outer,9.42,0,.78,.63,d+.42,p.frame)
    const n = p.dwarf ? 4 : 5
    for (let j=0; j<n; j++) {
      const z = (j/n-.5)*d
      const mid = z+d/(2*n)
      box(outer,0,z,.72,9.7,.63,p.frame)
      line([outer,7,z],[outer,9.41,mid],.29,p.frame)
      line([outer,7,z+d/n],[outer,9.41,mid],.29,p.frame)
      if (p.dwarf) box(outer,10.04,mid,1.07,1.28,2.23,p.frame)
      if (p.elf || p.gnome) lamp(t,p,outer,8.74,mid,.54)
    }
    for (const s of [-1,1]) {
      const z = s*end
      for (const u of [-1,1]) {
        const post = x+u*(w-block)/2
        box(post,0,z,block,10,.69,p.frame)
        for (const y of [.31,1.14,7.02,7.69]) box(post,y,z,block+.08,.23,.93,p.metal)
        const edge = x+u*width/2
        line([edge,7.29,z],[edge-u*1.79,9.21,z],.32,p.metal)
        if (p.elf) {
          line([post,9,z],[x,13,z],.26,p.frame)
          vase(post,9.72,z,.44,.02,3.03,p.metal,6)
        } else if (p.dwarf) {
          box(post,9.9,z,block+.14,1.32,1.29,p.frame)
        }
      }
      box(x,9,z,w+.5,1.06,.81,p.frame)
      box(x,9.52,z,w+.79,.19,.94,p.metal)
      lamp(t,p,x,8.72,z,.7)
    }
    pavilion(t,p,b,covers[i])
  }
}

function pavilion(t,p,b,{x,z,w,d,h}) {
  const { box, face, line, vase } = t
  const a = w/2+.8, c = d/2+.8
  const point = (s,u,r,y) => [x+s*a*r,y,z+u*c*r]
  box(x,9.73,z,w,.43,d,p.frame)
  if (p.dwarf) {
    for (let i=0; i<3; i++) {
      const span = 1-i*.25
      box(x,10+i*1.6,z,2*a*span,1.59,2*c*span,b.roof)
      box(x,11.37+i*1.6,z,2*a*span+.18,.19,2*c*span+.18,p.metal)
    }
    return
  }
  if (p.gnome) {
    vase(x,10,z,a,a-.5,1.8,b.roof)
    vase(x,11.8,z,a-.5,1,h-11.8,b.roof)
    vase(x,h-.31,z,1.2,1.01,.42,p.metal)
    vase(x,h,z,.72,.72,.06,p.dark)
    return
  }
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]]
  const steps = p.elf ? [[1,10.3],[.59,11.5],[.32,13.3],[.03,h]] : [[1,10.3],[.09,h]]
  for (let j=0; j<4; j++) {
    const here = corners[j], next = corners[(j+1)%4]
    line(point(...here,1,10.3),point(...next,1,10.3),.33,p.metal)
    for (let i=1; i<steps.length; i++) {
      const low = steps[i-1], high = steps[i]
      face([point(...here,...low),point(...next,...low),point(...next,...high),point(...here,...high)],b.roof,j%2 ? .81 : 1.09)
      line(point(...here,...low),point(...here,...high),.17,p.metal)
    }
  }
  vase(x,h-.19,z,.43,.02,1.61,p.metal,6)
}
