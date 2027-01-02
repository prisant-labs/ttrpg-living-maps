import {frame,roomLayout} from './detail-walk-layout.mjs'

// All dimensions in metres. Rectangles are local to their owning site or
// road. Support is measured at the feet. Solids are expanded by the walker
// in both local axes, including the corners (conservative shoulder test).
export function geometry(world,nodes,obstacles,closed,radius,land,apertures=[]){
  const shapes=[],doors=[]
  // Optional measured clear spans for a detached survey rehearsal. A road
  // width never certifies a wall cut. Bind each to an exact site and anchor.
  if(!Array.isArray(apertures))throw new RangeError('Use measured openings')
  const sizes=new Map()
  for(const entry of apertures){
    const {id,site,width,height,units}=entry
    const owner=world.sites.find(s=>s.id===site&&s.doors.includes(id))
    if(!owner||sizes.has(id)||units!=='m'||!Number.isFinite(width)||width<=0||
       !Number.isFinite(height)||height<=0||height>3.35)
      throw new RangeError('Invalid opening survey')
    const cuts=roomLayout(owner,world.nodes).doors
    const d=cuts.find(o=>o.id===id)
    if(cuts.filter(o=>o.side===d.side).length!==1)
      throw new RangeError('Ambiguous measured wall')
    if(width>(d.side%2?owner.d:owner.w)-.34||Math.abs(d.side%2?d.z:d.x)>1e-6)
      throw new RangeError('Unsupported wall cut')
    sizes.set(id,{width,height})
  }
  function group(local){
    const box=(x,z,w,d,properties,pad)=>{
      if(w>0&&d>0)shapes.push({local,x,z,rx:w/2+pad,rz:d/2+pad,...properties})
    }
    return {
      floor:(x,z,w,d,y,options)=>box(x,z,w,d,{floor:true,y,...options},0),
      solid:(x,z,w,d,low=-Infinity,high=Infinity,options)=>
        box(x,z,w,d,{low,high,...options},radius)
    }
  }

  const outside=group(frame({x:0,z:0}))
  if(!land)for(const {x,z,y,w,d} of world.land){
    outside.floor(x,z,w,d,y)
    // The visible terrace face ends .103 m below the walking surface.
    outside.solid(x,z,w,d,-Infinity,y-.103,{ledge:true})
  }
  for(const o of obstacles){
    const {x,z,w,d,angle=0,y,h}=o
    // A legacy study prop has y but no height. Keep its full-height footprint.
    if(![x,z,w,d,angle].every(Number.isFinite)||w<=0||d<=0||
      (h!==undefined&&(![y,h,y+h].every(Number.isFinite)||h<=0)))
      throw new RangeError('Invalid obstacle')
    group(frame(o)).solid(0,0,w,d,h===undefined?undefined:y,h===undefined?undefined:y+h)
  }

  const sealed=new Set(world.edges.filter(e=>closed.has(e.id)).flatMap(e=>[e.a,e.b]))
  for(const site of world.sites){
    const layout=roomLayout(site,world.nodes)
    doors.push(...layout.doors.map(d=>nodes.get(d.id)))
    const boxes=group(frame(site))
    building(boxes,site,layout,sizes)
    // A short sill supports the outside half of an oblique landing without
    // claiming it as a second room. A closed approach seals both flanks.
    for(const d of layout.doors){
      const cross=d.side%2
      const {width,height}=sizes.get(d.id)??{width:2,height:2.45}
      const dims=[d.x,d.z,cross?.4:width,cross?width:.4]
      boxes.floor(...dims,site.y)
      if(sealed.has(d.id))boxes.solid(...dims,site.y-.12,site.y+height)
    }
  }
  for(const edge of world.edges){
    if(edge.kind==='room')continue
    const a=nodes.get(edge.a),b=nodes.get(edge.b)
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
    const local=frame({...a,angle:Math.atan2(-dx,dz)*180/Math.PI})
    road(group(local),edge,a.y,b.y-a.y,len,closed.has(edge.id),radius)
  }
  return {shapes,doors}
}

// Match detail-city's entrance, detail-props' decks and the shared layout.
// The eave box deliberately bounds every roof silhouette from below.
function building({floor,solid},site,{doors,stair,furniture},sizes){
  const {w,d,y,id}=site
  solid(0,0,w+1.2,d+1.2,y+site.floors*3.35-.2)
  if(!doors.length){
    solid(0,0,w+.34,d+.34)
    return
  }
  floor(0,0,w,d,y,{site:id})
  for(let side=0;side<4;side++){
    const across=side%2===0,span=across?w:d,depth=across?d:w
    const edge=(side<2?1:-1)*depth/2
    const wall=(x,width,thickness,low,options)=>across?
      solid(x,edge,width,thickness,low,Infinity,options):
      solid(edge,x,thickness,width,low,Infinity,options)
    const door=doors.find(d=>d.side===side)
    if(!door)wall(0,span+.34,.34)
    else{
      const {width,height}=sizes.get(door.id)??{width:2,height:2.45}
      for(const s of [-1,1])wall(s*(span+width)/4,(span-width)/2,.48)
      wall(0,width,.4,y+height)
      wall(0,width,.34,-Infinity,{door:door.id})
    }
  }

  const h=3.35
  if(!stair)solid(0,0,w,d,y+h-.2)
  else{
    const {x,w:width,d:run,steps}=stair
    const end=run/2,top=y+stair.h
    const deck=(cx,cz,sw,sd,landing=false)=>{
      floor(cx,cz,sw,sd,top,{site:id,level:1})
      solid(cx,cz,sw,sd,top-.2,top,landing?{landing:id}:{})
    }
    for(const s of [-1,1]){
      const edge=x+s*width/2
      deck((edge+s*w/2)/2,0,w/2-s*edge,d)
      deck(x,s*(d+run)/4,width,(d-run)/2,s<0)
      solid(x+s*(width/2-.05),0,.1,run,y,top+1.06)
    }
    solid(x,end-.045,width,.09,top+.335,top+1)
    for(let i=0;i<steps;i++)
      floor(x,end-(i+.5)*run/steps,width,run/steps,y+(i+1)*stair.h/steps,{site:id,tread:true})
    solid(0,0,w,d,top+h-.2)
  }
  for(const f of furniture){
    const base=y+f.level*h
    solid(f.x,f.z,f.w,f.d,base,base+h)
  }
  if(Math.min(w,d)>=4){
    for(const sign of [-1,1])for(const base of stair?[y,y+h]:[y])
      solid(0,sign*d*.32,w,.19,base+2.895,base+3.145)
    solid(0,0,1.4,1.4,y+2.53,y+3.16)
  }
}

// scene-ground builds solid street and stair skirts, but a bridge has
// an independent .62 m slab. Its closure and rails travel with the grade.
function road({floor,solid},edge,y,rise,len,closed,radius){
  const {width,kind,id}=edge
  const bridge=kind==='bridge',stairs=kind==='stair',grade=rise/len
  const slope={grade,run:len}
  const margin=Math.abs(grade)*radius
  if(stairs){
    const n=Math.max(1,Math.min(120,Math.ceil(Math.abs(rise)/.19)))
    for(let i=0;i<n;i++)
      floor(0,(i+.5)*len/n,width,len/n,y+rise*(i+.5)/n,{stairs:{len,y,rise}})
  }else floor(0,len/2,width,len,y,{grade,bridge:bridge?id:null})
  if(bridge){
    solid(0,len/2,width,len,y-.62-margin,y,{...slope,slab:id})
    const n=Math.min(32,Math.ceil(len/3))
    for(let i=3;i<n;i+=3)for(const sign of [-1,1])
      solid(sign*width*.395,len*i/n,.77,.76,-Infinity,y+rise*i/n,{pier:id})
  }
  // Retain the walker's rail proxy at the deck ends. Finials and lamps
  // are decorative, outside the post shaft and not separate route barriers.
  if(bridge||stairs)for(const sign of [-1,1])
    solid(sign*width/2,len/2,.24,len,y-.12-margin,y+1.72+margin,slope)
  if(closed)solid(0,len/2,width+.26,len,bridge?y-.12-margin:-Infinity,y+1.62+margin,slope)
}
