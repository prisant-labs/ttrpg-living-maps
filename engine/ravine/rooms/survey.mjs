// Feet, X east and Z south. All bounds and elevations below are finished faces.
const pi=Math.PI
export const rect=(x0,z0,x1,z1)=>({x0,z0,x1,z1})
const center=(x,z,w,d)=>rect(x-w/2,z-d/2,x+w/2,z+d/2)
const styles=['gnomish','dwarven','elven','human']
const requireFit=(value,reason)=>{if(!value)throw new RangeError(reason)}

// Straight, turning and return stairs share one surface and edge description.
// Only the two open ends connect to the storeys. The head and foot can face
// the same direction, and an upstairs guard must never seal the top step.
function stair(style){
  const cells=[],guards=[]
  function run(x,z,u,v,bottom,top){
    const w=Math.abs(x-u)||6, d=Math.abs(z-v)||6
    cells.push({...center((x+u)/2,(z+v)/2,w,d),x,z,u,v,bottom,top,count:(top-bottom)*1.6})
  }
  function turn(x,z,w,d){
    cells.push({...center(x,z,w,d),x,z,u:x,v:z,bottom:5,top:5,count:0})
  }
  let path,arrive,depart
  if(style==='gnomish'){
    run(7,-3,7,5,0,5)
    turn(10,8,12,6)
    run(13,5,13,-3,5,10)
    path=[[0,-7],[7,-7],[7,-3],[7,8],[13,8],[13,-3],[13,-12],[0,-12]]
    arrive=1;depart=6
  }else if(style==='dwarven'){
    run(12,7,12,-1,0,5)
    turn(12,-4,6,6)
    run(9,-4,1,-4,5,10)
    path=[[-4,11],[12,11],[12,7],[12,-4],[1,-4],[-3,-4],[-3,-12],[0,-12]]
    arrive=1;depart=5
  }else if(style==='elven'){
    run(11,-6,-5,-6,0,10)
    path=[[0,0],[14.5,0],[14.5,-6],[11,-6],[-5,-6],[-9,-6],[-9,-12],[0,-12]]
    arrive=2;depart=5
  }else{
    run(12,8,12,-8,0,10)
    path=[[0,12],[12,12],[12,8],[12,-8],[12,-12],[0,-12]]
    arrive=1;depart=4
  }
  // Break edges wherever cells meet. Opposite sides of a landing cancel.
  const edges=new Map()
  for(const c of cells){
    for(const across of [true,false]){
      const [a,b]=across?[c.x0,c.x1]:[c.z0,c.z1]
      for(const k of across?[c.z0,c.z1]:[c.x0,c.x1])for(let i=a;i<b;i+=6){
        const j=Math.min(i+6,b)
        const [x,z,u,v]=across?[i,k,j,k]:[k,i,k,j]
        const key=[x,z,u,v].join('/')
        const height=(a,b)=>rise(c,a,b)
        const y=height(x,z), h=height(u,v)
        const opening=(x+u===2*c.x&&z+v===2*c.z&&c.bottom===0)?'foot':
          (x+u===2*c.u&&z+v===2*c.v&&c.top===10)?'head':null
        const edge={x,z,u,v,y,h,opening}
        if(edges.has(key)){
          const prior=edges.get(key)
          edges.delete(key)
          if(prior.y!==y||prior.h!==h)guards.push({...edge,divider:true})
        }else edges.set(key,edge)
      }
    }
  }
  guards.push(...edges.values())
  return {cells,guards,path,arrive,depart}
}
export function rise(c,x,z){
  if(c.count===0)return c.bottom
  const t=c.u===c.x?(z-c.z)/(c.v-c.z):(x-c.x)/(c.u-c.x)
  return c.bottom+(c.top-c.bottom)*t
}

function furnish(d){
  const objects=[]
  function add(lot,kind,x,z,w,b,y=0){
    objects.push({lot,kind,x,z,w,d:b,y,...center(x,z,w,b)})
  }
  const shop=(...args)=>add('shop',...args)
  shop('gauge',-8,0,4,8)
  shop('finish',d.sample.x,16.5,5,2)
  shop('stock',-14.8,-8,3,8)
  shop('packing',-12,13,8,3,10)
  shop('orders',d.style==='dwarven'?-14:-10,d.style==='dwarven'?-6:-15,7,3,10)
  shop('bundles',7,14,8,3,10)
  shop('press',-15,0,3,5)
  if(d.style==='gnomish'){
    shop('dies',2.45,5.5,2.6,6)
    shop('spools',-9,-10,6,2.5)
    shop('pulleys',-14,-7,3,6,10)
  }else if(d.style==='dwarven'){
    shop('hearth',-7,-15,7,5)
    shop('trough',5,4,3,6)
    for(const x of [-12,2])for(const z of [-9,6])shop('pier',x,z,2,2)
    shop('stack',-7,-15,4,5,10)
  }else if(d.style==='elven'){
    for(const x of [-12,4])for(const z of [-1.8,8])shop('fork',x,z,1,1)
    shop('form',-9,-13,7,2)
  }else{
    shop('crate',3,5,3,4)
    shop('trestle',-7,-9,9,3)
    for(const z of [-8,1,8])shop('post',7,z,1,1)
    shop('chest',4,8,5,3,10)
  }
  add('weigh','scale',-43,4,7,4)
  add('weigh','ledger',-34,3,3,9)
  add('weigh','crate',-50,12,4,6)
  add('weigh','stock',-50,1,5,4)
  add('pattern','drawing',42,-4,9,4,10)
  add('pattern','scrolls',50,-6,3,10,10)
  add('pattern','reading',35,1,6,3,10)
  for(const x of [35,48])add('pattern','fork',x,-4,1.25,1.25,10)
  return objects
}

function lot(d,id,name,b,y){
  const {x0,z0,x1,z1}=b
  const doors=[],lights=[],walls=[]
  const shop=id==='shop', pattern=id==='pattern'
  // Openings refer to an axis-aligned edge and the along-edge world coordinate.
  function add(side,k,base,width,sill,head,kind,to){
    const vertical=side==='east'||side==='west'
    const at={south:z1,north:z0,east:x1,west:x0}[side]
    const q={side,k,base,width,sill,head,kind,to,vertical,
      x:vertical?at:k,z:vertical?k:at}
    if(kind==='door'||kind==='closed')doors.push(q)
    else lights.push(q)
  }
  const door=(side,k,base,to)=>add(side,k,base,6,0,8,d.open?'door':'closed',to)
  const light=(s,k,base,width=4,sill=3,head=8,kind='pane')=>add(s,k,base,width,sill,head,kind,null)
  if(shop){
    door('south',d.door,0,'Low street')
    door('north',0,10,'High lane')
    if(d.low)door('west',11,0,'Weigh House')
    if(d.high)door('east',-11,10,'Pattern Hall')
    light('south',d.sash,0,6,3,8,'sash')
    for(const s of [-1,1]){
      if(s>0||d.style!=='dwarven')light('north',s*10,10,5)
      light('south',s*11,10,6,2,8)
    }
    light('south',0,10,6,2,8)
    for(const side of ['west','east']){
      const narrow=d.style==='dwarven'
      light(side,-6,0,narrow?2:5,narrow?4:3,8)
      light(side,6,10,6,2,8)
    }
  }else{
    const dir=pattern?-1:1, k=42*(pattern?1:-1)
    const front=pattern?'north':'south', back=pattern?'south':'north'
    door(front,k,y,pattern?'High lane':'Low street')
    if(pattern?d.high:d.low)door(pattern?'west':'east',11*dir,y,pattern?'Packing landing':'Copper shop')
    for(const s of [-1,1]){
      light(front,k+s*7,y,3.5,3,9)
      light(back,k+s*6,y,6,2,11)
    }
    light(pattern?'east':'west',7*dir,y,7,3,10)
  }
  for(const side of ['south','north','west','east']){
    const vertical=side==='east'||side==='west'
    const at={south:z1,north:z0,east:x1,west:x0}[side]
    for(const base of shop?[0,10]:[y]){
      let cursor=vertical?z0:x0
      const end=vertical?z1:x1
      const wall=(a,b)=>{
        const box=vertical?rect(at-.25,a,at+.25,b):rect(a,at-.25,b,at+.25)
        walls.push({...box,y:base})
      }
      const holes=doors.concat(lights).filter(q=>q.side===side&&q.base===base).sort((a,b)=>a.k-b.k)
      let prior=cursor
      for(const q of holes){
        const a=q.k-q.width/2, b=q.k+q.width/2
        requireFit(a>=prior&&b<=end,'Overlapping openings on '+name)
        prior=b
        if(q.kind==='door'){wall(cursor,a);cursor=b}
      }
      wall(cursor,end)
    }
  }
  return {id,name,...b,y,doors,lights,walls}
}

function visits(d){
  const spots={},routes={},starts={}
  const spot=(id,label,x,y,z,yaw=0,pitch=0)=>{spots[id]={label,x,y,z,yaw,pitch}}
  const route=(id,y,points)=>{routes[id]=points;starts[id]=y}
  spot('entrance','Copper shop',d.door,0,28.3,0,.19)
  spot('lane','High lane',0,10,-25,pi,0)
  spot('alley',d.high?'Under the gallery':'Side alley',24,0,8,0,.25)
  route('alley',0,[[24,24],[24,-12],[24,24]])
  if(d.open){
    const {path,arrive,depart}=d.stair
    const facing=(i,j)=>Math.atan2(path[j][0]-path[i][0],path[i][1]-path[j][1])
    spot('bench','Finishing bench',d.sample.x+2,0,12.6,-pi+.47,-.38)
    spot('gauge','Gauge bench',-3.6,0,4.6,-.82,-.24)
    spot('stair','Stair foot',path[arrive][0],0,path[arrive][1],facing(arrive,arrive+1),.29)
    const [lx,lz]=path[depart]
    spot('loft','Packing landing',lx,10,lz,Math.atan2(-lx,18+lz),-.12)
    spot('weigh','Weigh House',-42,0,12,-.1,-.05)
    spot('pattern','Pattern Hall',42,10,-12,pi,-.1)
    const entry=[[d.door,24],[d.door,14],[-4,14],[-4,11],[-4,0]]
    const top=[[0,-12],[0,-24]]
    const scales=[[-42,24],[-42,11],[-42,8]]
    const hall=[[42,-24],[42,-11],[42,-8]]
    const low=[...scales,[-42,11],[-4,11],[-4,0]]
    const high=[[0,-12],[0,-11],[42,-11],[42,-8],[42,-24]]
    const crossing=[...entry,...path,...top.slice(1)]
    route('shop',0,crossing)
    route('weigh',0,[...scales,...scales.toReversed()])
    route('pattern',10,[...hall,...hall.toReversed()])
    if(d.low)route('low',0,low)
    if(d.high)route('high',10,high)
    if(d.low&&d.high){
      const trio=[...low,...path,...high.slice(1)]
      route('trio',0,trio)
      route('loop',0,[...trio,...crossing.toReversed(),[-42,24]])
    }
  }
  return {spots,routes,starts}
}

export function generate(cfg){
  const {wave=12,door=0,sash=-8,links='both',style='gnomish',shutter=false,awning=false}=cfg
  requireFit([11,12,13].includes(wave)&&styles.includes(style),'Unknown room edition or frame')
  requireFit([0,6,-6].includes(door)&&[-8,8].includes(sash)&&Math.abs(door-sash)>=6,
    'The door needs a clear bay opposite the sash.')
  requireFit(['both','none','low','high'].includes(links),'Unknown room connection')
  requireFit(typeof shutter==='boolean'&&typeof awning==='boolean','Unknown window setting')
  const open=wave>11
  const d={version:1,bounds:rect(-54,-18,54,24),open,style,door,sash,shutter,
    low:open&&['both','low'].includes(links),high:open&&['both','high'].includes(links),
    sample:{x:door===-6?-13:-9,y:3,z:16.5},
    aperture:{x:sash,z:18,y:3,width:6,height:5},
    awning:{deployed:awning,...rect(sash-3,18,sash+3,awning?24:18.4),y:8},
    stair:stair(style),
    voids:style==='elven'?[rect(-11,-2,3,7)]:style==='dwarven'?[rect(-9,-17.5,-5,-12.5)]:[]}
  d.lots=[lot(d,'shop','Copper shop',rect(-18,-18,18,18),0),
    lot(d,'weigh','Weigh House',rect(-54,-4,-30,18),0),
    lot(d,'pattern','Pattern Hall',rect(30,-18,54,4),10)]
  d.labels=d.lots.map(({id,name,x0,z0,x1,z1,y})=>({id,label:name,x:(x0+x1)/2,z:(z0+z1)/2,y}))
  d.objects=open?furnish(d):[]
  d.links=[]
  if(d.low)d.links.push({id:'low',...rect(-30,8,-18,14),y:0,label:'Covered passage'})
  if(d.high)d.links.push({id:'high',...rect(18,-14,30,-8),y:10,label:'Pattern gallery'})
  return Object.assign(d,visits(d))
}
