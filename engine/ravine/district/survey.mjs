import {rng,clamp,mix} from '../../generation/random.mjs'
import {toWorld,toLocal} from '../../geography/coordinates.mjs'

const seedOK = s=>typeof s==='string' && /^[A-Za-z0-9][\w.-]{0,39}$/.test(s)
const requireFit=(ok,message)=>{if(!ok)throw new Error(message)}
const profiles={
  cut:{split:-5, back:80, court:80, rise:0, depths:[16,12,10,13,18,16,12]},
  shelf:{split:3,back:84,court:83,rise:2,depths:[10,20,19,16,14,11,14]}
}
export function along(points,x){
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1], [c,d]=points[i]
    if(x<=c)return mix(b,d,clamp((x-a)/(c-a)))
  }
  return points.at(-1)[1]
}
function street(profile,route,seed){
  const {split:j,back,court,rise}=profiles[profile]
  const arc=seed?rng(seed+'/bend').range(-1.7,1.7):0
  return [[-92,back+3-arc],[-60,back+arc], [j-10,78+rise],[j+10,78+rise],
    [40,court+route],[70,84-rise-arc*.5],[92,88-rise]]
}

// A pin carries the recipe for a single reservation, never unchecked geometry.
export function pin(d,id){
  const lot=d.lots.find(l=>l.id===id)
  requireFit(lot,'Select a workshop on this bank')
  return [lot.id,d.profile,lot.seed,lot.route,...lot.divisions].join(':')
}
function reservations(pins,profile){
  requireFit(Array.isArray(pins)&&pins.length<=24,'Choose distinct district lots')
  const fixed=new Map()
  for(const token of pins){
    requireFit(typeof token==='string','Invalid lot pin')
    const [id,site,seed,bend,left,right,...more]=token.split(':')
    requireFit(site===profile,'Release pinned workshops before moving to another ravine')
    const route=Number(bend)
    requireFit(!fixed.has(id)&&!more.length&&seedOK(seed)&&seedOK(left)&&seedOK(right)&&Number.isInteger(route)&&String(route)===bend&&
      Math.abs(route)<=6,'Invalid or repeated lot pin')
    fixed.set(id,{seed,route,left,right})
  }
  return fixed
}

const rectangle=(a,b,c,e)=>[[a,b],[c,b],[c,e],[a,e]]
const mark=(x,z,y,yaw,pitch,label)=>({x,y,z,yaw,pitch,label})
const pi=Math.PI
function lotsFor(d,fixed){
  // Runs end at a stair, an open view, or a loading cut. Each cell
  // contains its own overhangs, so a pinned facade never moves a neighbour.
  const {profile,seed,route,split:j}=d,lots=[]
  function frontage(side,stations,ids,uses){
    // A party line belongs to both lots. Preserve its exact position
    // when either lot is pinned, otherwise split within the viable range.
    const divisions=stations.map((_,i)=>{
      const a=fixed.get(ids[i-1]),b=fixed.get(ids[i])
      requireFit(!(a&&b)||a.right===b.left,'Pinned parcels disagree about their shared wall')
      return a?.right??b?.left??seed
    })
    const breaks=stations.map((station,i)=>{
      if(!i||i===ids.length)return station
      const width=Math.min(station-stations[i-1],stations[i+1]-station)
      const wiggle=clamp((width-14)*.31,0,2.5)
      const split=s=>station+rng(s+'/line/'+ids[i]).range(-wiggle,wiggle)
      return split(divisions[i])
    })
    for(const [i,id] of ids.entries()){
      const a=breaks[i], b=breaks[i+1], n=side==='north'
      const input=fixed.get(id)??{seed,route:n?0:route}
      const r=rng(input.seed+'/'+id), center=(a+b)/2
      const kind=uses[i]??r.pick(['gable','saltbox','saw'])
      const line=street(profile,input.route,input.seed)
      const front=x=>n?-32:along(line,x)
      const angle=n?r.range(-.14,.14):Math.atan2(front(b)-front(a),b-a)
      const y=n||a>=j?10:0
      let depth=r.pick([12,14,16,17]),w
      const gap=r.range(0,1.1),x=center+r.range(-.55,.55)
      // A deep work yard interrupts the north row. Face the cart track
      // along the chord of this lot, even on the curved opposite bank.
      const setback=n?(id==='hoist'?5:r.range(.8,3.7)):r.range(8.4,9.5)
      const back=n?55:113.8
      const maxFront=n?32:Math.max(front(a),front(b),front(center))
      let z
      for(;depth>=9;depth--){
        w=Math.floor(b-a-3-Math.abs(Math.sin(angle))*depth-gap)
        const extent=Math.abs(Math.sin(angle))*w/2+Math.cos(angle)*depth/2
        z=(n?-1:1)*(maxFront+setback+extent)
        if(w>=8&&Math.abs(z)+extent<back)break
      }
      requireFit(depth>=9,'Cliff leaves too little room for '+id)
      const turn=n?angle:pi+angle
      const o={id,kind,side,divisions:divisions.slice(i,i+2),seed:input.seed,route:input.route,x,z,y,origin:[x,z],w,depth,turn,
        h:(kind==='kiln'?16:kind==='hoist'?19:r.pick([10,12,15,18]))+(n&&i<2?4:0),
        palette:r.pick([0,1,2,3]),projection:kind==='saltbox'?2.5:1.1}
      o.footprint=rectangle(-w/2,-depth/2,w/2,depth/2).map(p=>toWorld(o,...p))
      o.door=toWorld(o,0,depth/2)
      o.apron=toWorld(o,0,depth/2+2)
      o.parcel=n?rectangle(a,-55,b,-30):[[a,along(line,a)+6],[b,along(line,b)+6],[b,114],[a,114]]
      for(const [u,v] of o.footprint){
        requireFit(u>a&&u<b&&v<114&&v> -55,'Recede the bend to fit '+id)
        if(!n)requireFit(v>=along(d.track,u)+6.1,'The new bend cuts through pinned '+id)
      }
      lots.push(o)
    }
  }
  frontage('north',[-66,-44,-28,-6,12,34,53,80],
    ['foundry','tin','hoist','stamps','bell','wire','wheels'],
    ['saw','gable','hoist','saltbox','gable','saw','saltbox'])
  frontage('south',[-92,-69],['charcoal'],['saltbox'])
  const start=-52,end=j-12
  const cuts=profile==='cut'?[start,-33,end]:[start,-37,-23,end]
  frontage('south',cuts,['clay','flux','slip'].slice(0,cuts.length-1),['gable','saw','saltbox'])
  frontage('south',[j+11,32,56],['glaze','kiln'],['saltbox','kiln'])
  frontage('south',[76,92],['drier'],['gable'])
  for(const id of fixed.keys())requireFit(lots.some(l=>l.id===id),'Unknown parcel '+id)
  return lots
}

export function generate({seed='cut-01',profile='cut',route=0,pins=[],door=0}={}){
  requireFit(seedOK(seed),'Choose a seed of 1 to 40 letters, digits, dots, hyphens or underscores')
  requireFit(typeof profile==='string'&&Object.hasOwn(profiles,profile),'Choose Cut or Shelf')
  requireFit(typeof route==='number'&&Number.isInteger(route)&&Math.abs(route)<=6,'Move the bend by at most six feet')
  requireFit([-6,0,6].includes(door),'Choose a free door bay')
  const fixed=reservations(pins,profile)
  const {split:j,depths}=profiles[profile],track=street(profile,route,seed)
  const bank=street(profile,0).map(([x,z],i)=>[x,z-depths[i]])
  const d={seed,profile,route,split:j,track,bank,water:-23,handle:{x:40,z:track[4][1]},
    bounds:{minX:-140,maxX:118,minZ:-76,maxZ:140},
    lots:[],pads:[],edges:[],flights:[],roads:[],spots:{},routes:{},labels:[]}
  d.lots=lotsFor(d,fixed)
  const pad=(id,x,z,u,v,y,kind='stone',end=y,axis='x')=>{
    const p={id,x,z,u,v,y,kind,end,axis}
    d.pads.push(p)
    if(kind==='steps'||kind==='ramp')d.flights.push({...p})
  }
  const edge=(x,z,u,v,y,style='rail',end=y,layer='both')=>d.edges.push({x,z,u,v,y,end,style,layer})
  const road=(id,width,points,y)=>d.roads.push({id,width,points,y})
  // Do not fill the ground storey of the workshop or the upper door.
  pad('high',-66,-55,82,-18,10)
  pad('lip-west',-66,-18,-18,-14,10)
  pad('lip-east',18,-18,82,-14,10)
  pad('lane',-66,18,82,30,0)
  pad('west-yard',-66,-14,-18,18,0)
  pad('east-yard',18,-14,82,18,0)
  pad('pattern-base',30,-18,54,4,10,'foundation')
  pad('stairs',-64,-14,-56,6,10,'steps',0,'z')
  // North landing at the long span projects over the lower street.
  pad('bridge',-66,30,-54,Math.max(...[-66,-60,-54].map(x=>along(bank,x))),0,'bridge')
  pad('span',65,-14,75,Math.max(...[65,70,75].map(x=>along(bank,x))),10,'span')
  for(const x of [-66,-54])edge(x,30,x,along(bank,x),0)
  for(const x of [65,75])edge(x,-14,x,along(bank,x),10,'rail',10,'upper')
  edge(-54,30,82,30,0,'rail',0,'lower')
  edge(81.5,30,81.5,-55,0,'wall')
  edge(-66,-55,82,-55,10,'wall')
  edge(-66,-55,-66,-28,10,'wall')
  edge(-66,-20,-66,20,0,'wall')
  edge(-66,28,-66,30,0)
  edge(-66,-14,-64,-14,10)
  edge(-56,-14,-18,-14,10)
  edge(18,-14,30,-14,10)
  edge(65,-14,75,-14,0,'wall',0,'lower')
  edge(54,-14,65,-14,10)
  edge(75,-14,82,-14,10)
  for(const x of [-64,-56])edge(x,-14,x,6,10,'rail',0)
  edge(30,-14,30,4,0,'wall')
  edge(30,4,54,4,0,'wall')
  edge(54,4,54,-14,0,'wall')

  // The west ramp rises 5 feet in each of two 60 foot runs.
  pad('west-low',-126,20,-66,28,5,'ramp',0)
  pad('turn',-134,-28,-126,28,5)
  pad('west-high',-126,-28,-66,-20,5,'ramp',10)
  for(const z of [20,28,-28,-20])edge(-126,z,-66,z,5,'rail',z>0?0:10)
  edge(-134,-28,-134,28,5)
  edge(-126,-20,-126,20,5)
  for(const z of [-28,28])edge(-134,z,-126,z,5)

  const stairZ=track[2][1]
  pad('quay',-92,54,j,114,0,'quay')
  pad('court',j,54,92,114,10,'quay')
  pad('kiln-stair',j-10,stairZ-5,j+10,stairZ+5,0,'steps',10)
  for(const z of [stairZ-5,stairZ+5])edge(j-10,z,j+10,z,0,'rail',10)
  edge(j,along(bank,j),j,stairZ-5,10,'split')
  edge(j,stairZ+5,j,114,10)
  pad('south-low',-92,114,-40,128,0)
  pad('south-return',-40,118,40,128,0,'ramp',10)
  pad('south-high',40,114,92,128,10)
  edge(-40,118,40,118,0,'rail',10)
  edge(-40,128,40,128,0,'rail',10)
  edge(-40,114,40,114,0,'wall')
  for(const x of [-40,40])edge(x,114,x,118,x<0?0:10,'wall')
  for(const s of [-1,1]){
    edge(s*40,128,s*92,128,s<0?0:10)
    edge(s*92,bank.at(s<0?0:-1)[1],s*92,128,s<0?0:10,'wall')
  }
  // Split quay guard at the exact bridge sockets and terrace seam.
  const cuts=[...new Set([...bank.map(p=>p[0]),-66,-54,j,65,75])].sort((a,b)=>a-b)
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],x=(a+b)/2
    if((x> -66&&x< -54)||(x>65&&x<75))continue
    edge(a,along(bank,a),b,along(bank,b),x<j?0:10)
  }
  const [,,left,right,mid]=track, zLow=track[1][1], zHigh=track[5][1]
  road('cart',12,[[-66,24],[82,24]],0)
  road('high',9,[[-66,-24],[82,-24]],10)
  road('kiln',10,track,0)
  road('stairs',7,[[-60,24],[-60,6]],0)
  road('alley',6,[[24,24],[24,-12]],0)
  road('return-low',8,[[-60,bank[1][1]],[-60,123],[-40,123]],0)
  road('return-high',8,[[70,bank[5][1]],[70,123],[40,123]],10)
  road('east',7,[[70,-24],[70,-14]],10)
  road('north',7,[[-60,-24],[-60,-14]],10)
  const bridge=[-60,46],top=[70,-24],up=[-60,-24],kiln=[70,zHigh]
  d.routes.shop=[bridge,[-60,24],[door,24],[door,21]]
  d.routes.return=[[-66,24],[-130,24],[-130,-24],[-66,-24]]
  d.routes.alley=[[24,24],[24,-11],[24,24]]
  d.routes.loop=[bridge,[-60,24],[door,24],[door,21],[-60,21],up,top,kiln,mid,right,left,[-60,zLow],bridge]
  d.routes.stepFree=[bridge,[-60,24],...d.routes.return,top,
    [70,123],[-60,123],bridge]
  d.starts=Object.fromEntries(Object.keys(d.routes).map(id=>[id,0]))
  d.spots={
    bridge:mark(-60,46,0,1.05,.16,'Low bridge'),
    street:mark(door-10,28,0,.88,.34,'Copperworker’s sign'),
    kiln:mark(63,along(track,63)-6,10,-2.46,.56,'Kiln Court'),
    high:mark(70,-24,10,-pi/2,.04,'Upper lane'),
    under:mark(70,24,0,-pi/2,.05,'Under the span'),
    stairs:mark(-60,12,0,0,.32,'West stair'),
    span:mark(70,48,10,-1.07,.02,'High crossing'),
    wheel:mark(-60,59,0,.73,-.39,'Hammer mill'),
    alley:mark(24,12,0,0,.12,'Gallery passage')
  }
  d.labels=['bridge','kiln','high','span'].map(id=>({id,...d.spots[id]}))
  return d
}
export function grade(p,x,z){
  return mix(p.y,p.end,p.axis==='x'?(x-p.x)/(p.u-p.x):(z-p.z)/(p.v-p.z))
}
export const contains=(p,x,z)=>x>=p.x&&x<=p.u&&z>=p.z&&z<=p.v
function close(e,x,z){
  const dx=e.u-e.x,dz=e.v-e.z
  const t=clamp(((x-e.x)*dx+(z-e.z)*dz)/(dx*dx+dz*dz))
  return (x-e.x-t*dx)**2+(z-e.z-t*dz)**2<1.01
}
export function height(d,x,z,previousY){
  if(![x,z,previousY].every(Number.isFinite))return null
  const high=previousY>=5
  for(const e of d.edges){
    if(e.layer==='upper'&&!high||e.layer==='lower'&&high)continue
    if(close(e,x,z))return null
  }
  if(!high && [65.6,74.4].some(a=>[-10,11].some(b=>Math.hypot(a-x,b-z)<2)))return null
  if(x>=30&&x<=54&&z>=-18&&z<=4)return null
  if(x>=-54&&x<=-30&&z>=-4&&z<=18)return null
  if(Math.abs(x)<=18&&Math.abs(z)<=18)return null
  for(const l of d.lots){
    if(Math.abs(x-l.x)>18||Math.abs(z-l.z)>19)continue
    const [u,v]=toLocal(l,x,z)
    if(Math.abs(u)<l.w/2+1.18&&Math.abs(v)<l.depth/2+1.18)return null
    if(l.kind==='kiln'&&Math.abs(u)<l.w/2+.9&&v>0&&v<l.depth/2+2.14&&Math.abs(u)>2.1)return null
  }
  for(let i=d.pads.length-1;i>=0;i--){
    const p=d.pads[i]
    if(!contains(p,x,z))continue
    if(p.kind==='foundation')return null
    if(p.kind==='span'&&!high&&z<=30)continue
    if(p.kind==='quay'&&z<along(d.bank,x))continue
    const y=grade(p,x,z)
    return Math.abs(y-previousY)>.8?null:y
  }
  return undefined
}
