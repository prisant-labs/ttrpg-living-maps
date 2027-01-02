import {rng} from '../generation/random.mjs'
import {validate} from './model.mjs'
import {roomLayout} from './detail-walk-layout.mjs'

// Rainward's south facade, measured in metres from the centre of the sill.
// Dress the plaster face only. No new wall, collision or support geometry.
const beds=[.02,.37,.67,.95,1.29,1.59,1.91,2.24,2.55,2.88,3.235]
const mortar=.018
const sandstone=[0x937760,0xbe9872,0xaa8665,0xbf9d7f,0x9d7d62,0xcba986]
const limestone=[0x83908c,0xaaa99c,0xa3aba5,0xbeb8a9,0x9ba098,0xc6c0ae]

export function stoneCourses(world,doorId,seed){
  validate(world)
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Expected a uint32 masonry seed')
  const site=world.sites.find(s=>s.doors.includes(doorId))
  if(!site||site.w<11||site.w>32||site.d<12||site.floors!==2)
    throw new RangeError('Unsupported facade dimensions')
  const south=roomLayout(site,world.nodes).doors.filter(d=>d.side===0)
  if(south.length!==1||south[0].id!==doorId||Math.abs(south[0].x)>1e-6||
      Math.abs(south[0].z-site.d/2)>1e-6)throw new RangeError('Expected one centred south entrance')

  const stone=site.w>=16?sandstone:limestone
  const courses=[]
  function span(row,side,left,right){
    const r=rng([world.id,site.id,seed,side,row,left].join(':'))
    const length=right-left,n=Math.max(1,Math.round(length/.74)),pitch=length/n
    // Alternate full starts and half starts. Keep jitter within a tenth
    // of the pitch so the vertical joints never stack on the next row.
    const half=row%2===1&&n>1
    let from=left
    const bottom=beds[row],top=beds[row+1]
    for(let i=1;i<=n+Number(half);i++){
      const to=i===n+Number(half)?right:left+pitch*(i-(half?.5:0)+r.range(-.1,.1))
      // Sink the rear slightly into plaster (z=.12 or .125). Leave the
      // raised corners shy of the beam and outermost timber post faces.
      const d=r.range(.044,.085)
      courses.push({x:side*(from+to)/2,y:(bottom+top)/2,z:.115+d/2,
        w:to-from-mortar,h:top-bottom-mortar,d,color:r.pick(stone),row})
      from=to
    }
  }
  for(let row=0;row<beds.length-1;row++)for(const side of [-1,1]){
    // The 2 m doorway has 27 cm jambs. The barred windows at ±2.64
    // have a projecting 1.54 m sill, with full-height posts at ±3.58.
    const window=beds[row]>=.95&&beds[row+1]<=2.55
    span(row,side,1.29,window?1.86:3.405)
    span(row,side,3.755,site.w/2-.025)
  }
  return courses
}
