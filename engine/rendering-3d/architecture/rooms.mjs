import { rng } from '../../generation/random.mjs'

const { cos, sin, PI } = Math

export function lamp(tool, p, x, y, z, r) {
  const { box, vase, face } = tool
  const { metal, frame, elf, dark } = p
  const n = elf ? 6 : 4
  const pt = (i,d,h) => [x+cos((i+.5)*PI*2/n)*r*d,y+r*h,z+sin((i+.5)*PI*2/n)*r*d]
  for (let i = 0; i<n; i++) face([pt(i,.55,-.72),pt(i,.68,.52),pt(i+1,.68,.52),pt(i+1,.55,-.72)],'#ffdb82',3.3)
  vase(x,y+.52*r,z,.86*r,.25*r,.43*r,metal,n)
  vase(x,y-.87*r,z,.55*r,.73*r,.15*r,frame,n)
  vase(x,y-1.12*r,z,.12*r,.48*r,.25*r,metal,n)
  for (const d of [-1,1]) box(x+d*.49*r,y-.73*r,z,.075*r,1.32*r,.16*r,dark)
}

function rug(tool, p, x, z, h, w, d) {
  const { face } = tool
  const { metal, cloth, dark, light, accent, elf } = p
  const sheet = (u,v,w,d,y,c) => face([[x+u-w,h+y,z+v+d],[x+u+w,h+y,z+v+d],[x+u+w,h+y,z+v-d],[x+u-w,h+y,z+v-d]],c)
  const diamond = (u,v,w,d,y,c) => face([[x+u-w,h+y,z+v],[x+u,h+y,z+v+d],[x+u+w,h+y,z+v],[x+u,h+y,z+v-d]],c)
  sheet(0,0,w/2,d/2,.008,dark)
  sheet(0,0,w/2-.09,d/2-.09,.014,cloth)
  sheet(0,0,w/2-.32,d/2-.32,.021,metal)
  sheet(0,0,w/2-.42,d/2-.42,.029,cloth)
  for (let i = -1; i <= 1; i++) {
    diamond(0,i*d*.26,w*.35,d*.126,.036,light)
    diamond(0,i*d*.26,w*.29,d*.096,.042,accent)
    diamond(0,i*d*.26,w*.106,d*.067,.049,metal)
    for (const s of [-1,1]) diamond(w*s*.305,i*d*.26,w*.05,d*.036,.055,light)
  }
  for (const s of [-1,1]) for (let i = -4; i <= 4; i++) sheet(i*w/10,s*(d/2+.09),w/60,.13,.013,elf ? light : metal)
}

export function floors(tool, b, p) {
  const { face, box, line } = tool
  const { frame, dark, metal, floor, accent } = p
  const random = rng(b.id+'/boards')
  const { x, width, head, foot, rise } = b.stair
  const leftEdge = x-width/2, rightEdge = x+width/2
  const W = b.w/2, D = b.d/2
  function deck(x1, x2, z1, z2, y) {
    box((x1+x2)/2,y-.53,(z1+z2)/2,x2-x1,.51,z2-z1,dark)
    for (let z = z1; z<z2; z++) {
      const back = Math.min(z2,z+1)
      for (let a = x1; a<x2;) {
        const v = Math.min(x2,a+(a === x1 ? random.range(3,9) : random.range(8,14)))
        if (v-a>.06) face([[a,y,back-.021],[v-.024,y,back-.021],[v-.024,y,z],[a,y,z]],floor,random.range(.78,1.36))
        a = v
      }
    }
  }
  // Leave a genuine hole through the upper slab from foot to landing.
  deck(-W,W,-D,D,.133)
  if (b.wing) {
    deck(-8,8,-D-12,-D,.133)
    rug(tool,p,0,-D-6,.133,4.75,10)
    lamp(tool,p,0,8.86,-D-6,.65)
    box(0,9.24,-D-6,.09,.52,.09,dark)
  }
  deck(-W,leftEdge,-D,D,rise)
  deck(rightEdge,W,-D,D,rise)
  deck(leftEdge,rightEdge,-D,head,rise)
  deck(leftEdge,rightEdge,foot,D,rise)

  const side = Math.sign(x)
  // Trim the ceiling joists against the opening, regardless of stair handedness.
  for (let z = -D+2; z<D; z += 5) {
    const crossesStair = z > head-.25 && z < foot+.25
    const [left,right] = !crossesStair ? [-W,W] : side > 0 ? [-W,leftEdge] : [rightEdge,W]
    const center = (left+right)/2
    box(center,rise-.97,z,right-left,.51,.42,frame)
    box(center,rise-1.04,z,right-left,.083,.47,accent)
    box(center,rise-1.1,z,right-left,.069,.22,metal)
  }
  box(0,19.61,0,b.w,.36,.52,frame)
  for (const s of [-1,1]) line([s*(W-.3),17.67,0],[s*(W-6.3),19.76,0],.43,frame)
  staircase(tool,b.stair,p)
  rug(tool,p,b.bay,D-4.08,.133,4.6,7.11)
  rug(tool,p,0,D-8.28,rise,7.32,12.5)
  directions(tool,b.stair,D,p)
}

// A pair of rails protects the upper opening. The walking surface climbs
// toward the rear and the landing remains open at the head of the stair.
function staircase(tool, stair, p) {
  const { box, vase, line } = tool
  const { metal, frame, floor, cloth, dark, light } = p
  const { x, width, head, foot, rise, count } = stair
  const leftEdge = x-width/2, rightEdge = x+width/2
  const step = (foot-head)/count, H = rise/count
  for (let i = 0; i<count; i++) {
    const z = foot-(i+.5)*step, y = rise*(i+1)/count
    box(x,0,z,width,y-.16,step,dark)
    box(x,y-.17,z,width,.17,step+.035,floor)
    box(x,y-.12,z+step/2,width,.12,.061,metal)
    box(x,y-.12,z,2.9,.13,step-.035,cloth)
    box(x,y-H,z+step/2,2.9,H-.08,.021,cloth)
    for (const s of [-1,1]) box(x+s*1.3,y+.01,z,.063,.014,step-.03,light)
  }
  // Join rails at the top and guard the exposed loft edge on three sides.
  for (const X of [leftEdge,rightEdge]) {
    line([X,3.18,foot],[X,rise+3.18,head],.22,frame)
    line([X,3.3,foot],[X,rise+3.3,head],.058,metal)
    for (let i = 0; i <= count; i += 2) {
      const y = i*H, z = foot-i*step
      if (i<count) box(X,y,z,.16,3.19,.16,frame)
      box(X,rise,z,.17,3.07,.17,frame)
      if (i%4 === 0) box(X,rise+2.44,z,.26,.26,.26,metal)
    }
    box(X,rise+2.97,(head+foot)/2,.28,.24,foot-head+.14,frame)
    box(X,rise+3.21,(head+foot)/2,.23,.069,foot-head+.14,metal)
    box(X,.1,foot,.37,3.32,.37,frame)
    vase(X,3.35,foot,.31,.02,.55,metal,6)
    for (const z of [head,foot]) {
      box(X,rise,z,.35,3.33,.35,frame)
      vase(X,rise+3.33,z,.31,.02,.56,metal,6)
    }
  }
  box(x,rise+2.97,foot,width,.26,.31,frame)
  box(x,rise+3.23,foot,width,.075,.27,metal)
  for (let i = 1; i <= 4; i++) box(leftEdge+i*width/5,rise,foot,.17,3,.17,frame)
}

function directions(tool, stair, D, p) {
  const { face, box } = tool
  const { light, metal, accent } = p
  const { x, width, rise } = stair
  const side = Math.sign(x)
  // The landing's woven arrow turns toward the lookout.
  const flat = (points,y,c) => face(points.map(([u,v]) => [u,y,v]),c)

  const end = x+side*width/2
  flat([[-2*side,-9.48],[end,-9.48],[end,-13],[-2*side,-13]],rise+.03,accent)
  for (const z of [-9.77,-12.71]) box((end-2*side)/2,rise+.03,z,Math.abs(end)+1.8,.02,.093,metal)
  for (let j = 0; j<Math.abs(x); j += 2.66) {
    for (const s of [-1,1]) flat([[j*side,-11.24],[(j+.97)*side,-11.24+s*.87],[(j+1.38)*side,-11.24+s*.87],[(j+.41)*side,-11.24]],rise+.063,light)
  }
  // Flush directional inlay along the free cross-aisle to the stair.
  for (let j = 0; j<3; j++) {
    const z = D-3.72+j*.78
    flat([[x-.9,z],[x,z-.63],[x+.9,z]],.22,metal)
  }
}

// The open face and the candles point inwards on either wall.
function hearth(tool, p, q, h) {
  const { box, vase, face } = tool
  const { frame, dark, metal, light } = p
  const { x, z, w, d } = q, inward = -Math.sign(x)
  box(x,h,z,w,.49,d,frame)
  box(x-inward*(w/2-.52),h+.49,z,1.04,9,d,dark)
  for (const s of [-1,1]) for (let j = 0; j<5; j++) {
    box(x,h+.5+j*.76,z+s*(d/2-.56),w-.09,.72,1.06,j%2 ? '#794438' : '#a06245')
  }
  box(x,h+4.26,z,w,.7,d,frame)
  box(x,h+4.96,z,w,.21,d,metal)
  box(x-.43*inward,h+5.17,z,w-.9,4.23,d-.72,'#9d5235')
  for (let j = 0; j<9; j++) {
    const X = x+.35*inward+cos(j*2)*.6, Z = z+(j-4)*.466, high = 1.46+.81*sin(j*4.19)
    box(X,h+.52,Z,.92,.18,.44,'#ff7025',2.3)
    for (const s of [-1,1]) {
      face([[X-.28,h+.66,Z],[X+.49,h+.66,Z+.35*s],[X+.1,h+.75+high,Z+.05]],s === -1 ? '#ff5922' : '#ffb225',2.9)
    }
  }
  for (const s of [-1,1]) {
    vase(x+inward,h+5.17,z+s*2,.37,.23,1.31,light,7)
    vase(x+inward,h+6.48,z+s*2,.26,0,.48,metal,6)
  }
}

export function furnish(tool, b, p) {
  const { vase, line, box } = tool
  const { dark, frame, metal, light, accent, cloth } = p
  const random = rng(b.id+'/cellar')
  function cup(x, y, z) {
    vase(x,y,z,.19,.31,.58,metal,8)
    vase(x,y+.58,z,.26,.26,.017,dark,8)
  }
  function flask(x, y, z) {
    const c = random.pick(['#2b7254','#1a535f','#a83835','#de8637'])
    const h = random.range(.43,.89)
    vase(x,y,z,.26,.29,h,c,7)
    vase(x,y+h,z,.29,.11,.19,c,7)
    vase(x,y+h+.19,z,.11,.11,.36,metal,7)
  }
  for (const q of b.furniture) {
    const { x, z, w, d, kind, level } = q
    const y = level*b.stair.rise+(level ? 0 : .133)

    if (kind === 'hearth') hearth(tool,p,q,y)

    if (kind === 'table' || kind === 'desk') {
      const desk = kind === 'desk'
      for (const sign of [-1,1]) for (const side of [-1,1]) {
        const u = x+sign*(w/2-.47),v = z+side*(d/2-.45)
        box(u,y,v,.49,2.8,.47,frame)
        box(u,y+.29,v,.6,.22,.61,metal)
      }
      box(x,y+2.58,z,w,.37,d,frame)
      box(x,y+2.93,z,w,.12,d,'#c67638')
      box(x,y+2.74,z,w+.01,.05,d+.01,metal)
      if (desk) {
        // A little river chart, folded sheets and an inkpot by the front window.
        box(x,y+3.05,z,3.33,.044,2.28,light)
        for (let j = 0; j<11; j++) {
          const pt = i => [x-1.43+i*.26,y+3.12,z+.48*sin(i*.71)]
          line(pt(j),pt(j+1),.061,'#13666d')
        }
        for (const s of [-1,1]) box(x+s*.7,y+3.1,z+s*.31,.27,.04,.33,cloth)
        vase(x+2.1,y+3.05,z,.34,.26,.48,dark,8)
        line([x+2.1,y+3.49,z],[x+2.61,y+4.76,z+.43],.083,light)
        for (let j = 0; j<4; j++) box(x-2.19,y+3.06+j*.245,z+.1*sin(j),1.13,.24,1.73,j%2 ? cloth : accent)
      } else {
        box(x,y+3.05,z,1.26,.04,d,cloth)
        for (const s of [-1,1]) {
          box(x+s*.52,y+3.09,z,.061,.009,d,metal)
          for (const m of [-1,1]) {
            const X = x+1.49*s, Z = z+m*1.69
            vase(X,y+3.05,Z,.53,.68,.1,light,10)
            cup(X,y+3.05,Z+m*.94)
            vase(X,y+3.15,Z,.29,.13,.22,'#cc7429',7)
          }
          flask(x,y+3.1,z+s*1.39)
        }
        vase(x,y+3.1,z,.26,.54,.65,metal,9)
        for (let j = -1; j <= 1; j++) {
          const top = [x+j*.32,y+4.94-Math.abs(j)*.46,z+j*.37]
          line([x,y+3.71,z],top,.056,accent)
          vase(top[0],top[1],top[2],.07,.34,.37,cloth,6)
        }
      }
    }

    if (kind === 'counter') {
      box(x,y,z,w-.31,3.4,d-.41,frame)
      box(x,y+3.38,z,w,.33,d,'#bc713c')
      for (let j = -2; j <= 2; j++) {
        const u = x+j*(w-.6)/5
        box(u,y+.32,z,(w-.82)/5,2.6,d-.33,accent)
        box(u,y+1.61,z,.25,.23,d-.27,metal)
        flask(u,y+3.71,z-.78)
        if (j !== 1) cup(u,y+3.71,z+.86)
      }
      box(x,y+3.11,z,w-.22,.18,d-.19,metal)
      box(x,y+3.71,z,1.74,.13,.76,dark)
      box(x,y+3.84,z,1.56,.025,.69,light)
    }

    if (kind === 'bed') {
      box(x,y,z,w,1.16,d,frame)
      box(x,y+1.16,z+.16,w-.17,.68,d-.37,light)
      box(x,y+1.84,z+1.03,w-.09,.25,d-2.23,cloth)
      for (const s of [-1,1]) {
        box(x+s*1.39,y+1.84,z-2.56,2.39,.37,1.45,'#fff0d2')
        for (const m of [-1,1]) {
          const X = x+s*(w/2-.24),Z = z+m*(d/2-.24)
          box(X,y,Z,.39,7.37,.39,frame)
          box(X,y+6.74,Z,.46,.26,.46,metal)
        }
        box(x+s*(w/2-.27),y+3.73,z-d/2+.54,.36,3.62,.88,accent)
      }
      box(x,y+7.31,z,w,.21,d,accent)
      box(x,y+1.1,z-d/2+.16,w-.44,2.78,.26,accent)
      for (const a of [1.94,2.28,3.36]) box(x,y+2.09,z+a,w-.56,.03,.14,metal)
    }

    if (kind === 'chest') {
      box(x,y,z,w,2.48,d,frame)
      box(x,y+2.48,z,w-.1,.43,d-.2,accent)
      for (const s of [-1,1]) box(x+s*(w*.32),y+.11,z,.22,2.81,d+.04,metal)
      box(x,y+1.83,z,.65,.62,d+.07,metal)
      box(x,y+1.94,z,.16,.35,d+.11,dark)
    }
  }
  for (const [height,ceiling] of [[7.7,9.6],[18,19.87]]) {
    box(0,height,-3,.079,ceiling-height,.079,dark)
    line([0,ceiling,-3],[0,ceiling,0],.22,frame)
    lamp(tool,p,0,height,-3,.85)
  }
  // Mark the stair with the same paired lights at ground and loft.
  for (const s of [-1,1]) {
    const a = b.stair.x+s*b.stair.width/2
    lamp(tool,p,a,4.36,b.stair.foot,.43)
    lamp(tool,p,a,b.stair.rise+4.31,b.stair.head,.43)
  }
}
