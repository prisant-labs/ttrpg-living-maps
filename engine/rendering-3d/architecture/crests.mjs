// A paired branch rises from the eaves at each lantern. Leaf-shaped panels
// enclose the forks while leaving open space between the branch and ridge.
export function branch(t,p,{x,y,z}) {
  const s = Math.sign(x)
  const { line, face, chain } = t
  for (const v of [z-1.85,z+1.85]) {
    const root = [s*5.7,23.7,v]
    const elbow = [x-s*5.5,25,v]
    const tip = [x,y+.16,v]
    chain([root,elbow,tip],.69,p.frame)
    chain([[x+s*1.26,20,v],[x+s*3.6,22.5,v],tip],.57,p.frame)
    line([x,20,v],[x,y+.4,v],.34,p.metal)
    const sprout = [x+s*6.6,y+3,v]
    line([x+s*1.73,y,v],sprout,.19,p.metal)
    face([[x+s*1.73,y,v],[x+s*4.24,y+2.52,v],sprout],p.accent)
    face([[x+s*1.73,y,v],[x+s*5.21,y+.55,v],sprout],'#76aa60')
  }
}

export function kiln({box,line},p,{x,y,z}) {
  box(x,23,z,5.3,y-23,5.3,p.dark)
  for (let h=y-1.2; h>25; h-=2.1) {
    box(x,h,z,5.54,1.87,5.54,p.frame)
    box(x,h-.23,z,5.36,.2,5.36,'#ff6630',2.74)
  }
  for (const s of [-1,1]) {
    for (const u of [-1,1]) {
      const a=x+s*2.67, c=z+u*2.67
      box(a,24,c,.79,y-23,.79,'#7a6260')
      box(a,y-.68,c,1.32,2.63,1.32,p.frame)
      box(a,y+1.86,c,1.38,.44,1.38,p.metal)
    }
  }
  for (const h of [y-1.02,y-3.11,y-8.87]) box(x,h,z,6.57,.41,6.57,p.metal)
  box(x,y,z,4.7,.09,4.7,'#ff642e',3.22)
  for (const s of [-1,0,1]) line([x+1.4*s,y+.16,z-2.5],[x+1.4*s,y+.16,z+2.5],.5,p.dark)
}

export function hoist(t,p,{x,y,z}) {
  const { box,line,wheel } = t
  const tip = z+7.41
  box(x,y,z+1.37,.88,.84,13.8,p.frame)
  for (const s of [-1,1]) {
    line([x+2*s,y-4.92,z],[x,y,tip-.8],.53,p.frame)
    line([x+s*.33,y+.79,tip],[x+s*.33,y-4.41,tip],.104,p.dark)
    line([x+s*.33,y-4.41,tip],[x+s*1.16,y-5.61,tip],.098,p.metal)
    box(x+s*1.24,y-7.42,tip,.23,2.25,2.93,p.frame)
  }
  wheel(x,y+.12,tip+.84,.99,6,p.dark,p.metal,p.light)
  box(x,y-7.2,tip,3.72,2.01,2.66,'#c58445')
  for (const u of [-1,1]) {
    for (const h of [y-7.12,y-5.57]) box(x,h,tip+u*1.39,3.84,.27,.21,p.frame)
    line([x-1.72,y-7.12,tip+u*1.39],[x+1.72,y-5.57,tip+u*1.39],.18,p.metal)
  }
}

export function crest(t,p,b,z) {
  const { box,line,face,wheel } = t
  const a = b.w/2
  const high = Math.max(...b.skyline.profile.map(v => v[1]))
  if (p.elf) {
    for (const s of [-1,1]) {
      t.chain([[0,20,z],[s*2.62,25,z],[0,high-2,z]],.37,p.frame)
      t.chain([[s*9,20,z],[s*3.26,23.2,z],[0,31,z]],.24,p.metal)
      face([[s*1.89,26,z+.13],[0,31,z+.13],[0,24,z+.13]],p.accent)
      line([s*2.56,25,z],[s*6.54,20,z],.29,p.frame)
    }
    wheel(0,23.6,z+.29,2.65,8,p.accent,p.metal,p.light)
  } else if (p.dwarf) {
    for (const s of [-1,1]) {
      for (const [i,w] of [[1,.31],[3,.52],[5,.77]]) {
        const y = b.skyline.profile[i][1]
        const x = s*(a*w-1)
        box(x,20,z,1.59,y-18,1.53,p.frame)
        box(x,y+1.71,z,1.92,.58,1.96,p.metal)
        box(x,21,z+.81,.53,y-20.41,.18,p.metal)
      }
      t.chain([[0,20,z+1],[s*3.52,25,z+1],[0,high,z+1]],.58,p.frame)
      t.chain([[0,22,z+1],[s*2.21,25,z+1],[0,high-2,z+1]],.32,p.metal)
    }
    box(0,23.14,z+.67,.66,4.08,.44,'#ff8f33',3)
  } else if (p.port) {
    for (const s of [-1,1]) {
      const x = s*.53*a
      box(x,20,z,.51,high-20,.53,p.frame)
      for (const u of [-1,1]) {
        line([x+u*.32*a,20,z],[x,high-1,z],.48,p.frame)
        box(x+u*2.1,20,z,.48,7.82,.62,p.frame)
        box(x+u*1.04,21,z+.31,1.74,5.62,.51,p.accent)
        line([x+u*1.79,21.32,z+.66],[x,26.47,z+.66],.19,p.metal)
      }
      for (const y of [20.67,26.84]) box(x,y,z+.52,5.52,.36,.61,p.frame)
    }
  }
}
