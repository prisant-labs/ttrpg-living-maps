import { rng } from '../generation/random.mjs'

const tau = 2*Math.PI
const point = ([x,y,z], a, r, h) => [x+Math.sin(a)*r, y+h, z+Math.cos(a)*r]
const foliage = [
  [0x274c32,0x416734,0x739644,0xa9b555],
  [0x244831,0x3c6638,0x628640,0x8ba756],
  [0x3f552a,0x747b2c,0xabb13f,0xe4ba53],
  [0x324c28,0x50632d,0x909438,0xc39442],
  [0x274636,0x365d3c,0x557d46,0x8f9a51]
]

// Taper the limbs at each fork. A shared horizontal cut at the elbow lets
// adjoining segments close on the same ring even as the branch changes course.
function limb(g, a, b, r, end, sides, tone) {
  g.use('timber')
  for (let j=0; j<sides; j++) {
    const t=tau*j/sides, u=tau*(j+1)/sides
    g.face(g.tint(tone, .84+.24*Math.sin(j*4)),
      point(a,t,r,0),point(a,u,r,0),point(b,u,end,0),point(b,t,end,0))
  }
}

// A fold catches light on one side of a spray while its underside stays dark.
function spray(g, at, angle, size, lift, color) {
  const tip=point(at, angle, size, lift)
  const left=point(at,angle-.51,size*.63,lift*.41+.11*size)
  const right=point(at,angle+.48,size*.58,lift*.49+.25*size)
  g.face(color,at,left,tip)
  g.face(g.tint(color,.77),at,tip,right)
}

function crown(g, at, radius, colors, light, random, lite) {
  g.use('trees')
  const theta=random()*tau
  const rim=Array.from({length:5}, (_,j)=>point(at,theta+tau*j/5,
    radius*random.range(.68,1.08),radius*random.range(-.23,.25)))
  const top=point(at,theta,radius*.2,radius*random.range(.55,.95))
  const base=point(at,theta+2.3,radius*.1,-radius*.43)
  for(let j=0;j<5;j++){
    const a=rim[j], b=rim[(j+1)%5], t=theta+tau*j/5
    g.face(g.tint(colors[0],random.range(.7,1.05)),base,b,a)
    g.face(g.tint(colors[1],light*random.range(.94,1.42)),top,a,b)
    if (lite) {
      if(j!==4)spray(g,a,t,radius*.55,radius*random.range(-.18,.39),colors[2])
    } else {
      for(const side of [-1,1]){
        const v=t+side*random.range(.24,.82)
        const start=point(a,v+Math.PI,radius*.16,0)
        const color=random()<.15 ? colors[3] : colors[random()<.7?2:1]
        spray(g,start,v,radius*random.range(.46,.91),radius*random.range(-.55,.42),
          g.tint(color,light*random.range(.75,1.26)))
      }
      if(j!==4)spray(g,top,t,radius*random.range(.45,.87),radius*random.range(-.25,.39),
        g.tint(colors[random()<.22?3:2],light))
    }
  }
}

// Short, flexible ground cover has no collision surface. Leave the existing
// tree obstacle and the elevation of the surrounding ground unchanged.
function verge(g, random) {
  const colour=random.pick([0xf5dfa6,0xce8d6c,0xdea638,0xb49ac3])
  for(let k=0;k<8;k++){
    const angle=k*2.4
    const root=point([0,0,0],angle,random.range(.23,.74),-.115)
    for(let j=0;j<9;j++){
      const t=angle+tau*j/9
      const h=random.range(.17,.48)
      const width=random.range(.029,.079)
      g.face(g.tint(random.pick([0x446235,0x7e8837,0x71894b]),random.range(.72,1.27)),
        point(root,t-1.57,width,0),point(root,t+1.57,width,0),
        point(root,t,random.range(.09,.41),h))
    }
    if(k%2)continue
    const flower=point(root,angle,.09,.5)
    g.face(0x566d39,root,point(root,angle+1,.023,0),flower)
    for(let j=0;j<5;j++){
      const a=tau*j/5
      g.face(colour,flower,point(flower,a,.071,.029),point(flower,a+.91,.064,.067))
    }
  }
}

// Called inside the tree's existing frame. Separate streams keep the frame,
// primary branches and silhouette anchors stable across the two cost tiers.
export function plant(g,{x,z},lite=false) {
  const random=rng(['oak',x,z])
  const colors=random.pick(foliage), bias=random()*tau
  const height=random.range(5.05,7.4), spread=random.range(1.67,2.36)
  const root=[0,-.13,0], fork=[0,2.42,0]
  if(lite)limb(g,root,fork,.265,.135,5,0x684832)
  else {
    const foot=point([0,.59,0],bias,.03,0)
    const bend=point([0,1.62,0],bias+2,.05,0)
    limb(g,root,foot,.27,.206,7,0x533624)
    limb(g,foot,bend,.206,.159,7,0x61422d)
    limb(g,bend,fork,.159,.135,7,0x674832)
  }
  for(let j=0;j<(lite?5:6);j++){
    const t=bias+j*2.4+random.range(-.26,.26)
    const u=j ? spread*random.range(.58,1.04) : spread*.13
    const tip=point(fork,t,u,height-2.42-u*.55+random.range(-.31,.31))
    const elbow=point(fork,t+.24,u*.47,(tip[1]-fork[1])*.35)
    const twigs=rng(['twig',x,z,j])
    if(lite){
      limb(g,fork,tip,.099,.045,3,0x62402c)
      crown(g,tip,1.41,colors,1,twigs,true)
      continue
    }
    limb(g,fork,elbow,.112,.073,4,0x674432)
    limb(g,elbow,tip,.073,.029,4,0x77563b)
    crown(g,tip,twigs.range(.89,1.37),colors,1.07,twigs,false)
    for(const side of [-1,1]){
      const a=t+side*twigs.range(.55,1.22)
      const end=point(elbow,a,twigs.range(.69,1.23),twigs.range(.66,1.33))
      limb(g,elbow,end,.051,.019,3,0x795237)
      crown(g,end,twigs.range(.63,.99),colors,twigs.range(.72,.96),twigs,false)
    }
  }
  if(!lite)verge(g,rng(['bank',x,z]))
}
