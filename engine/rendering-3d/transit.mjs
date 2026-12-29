import { Kit, Frame, pen } from './kit.mjs'
import { dockY, liftY, spanY } from '../geography/transit.mjs'

const timber='#58352a', rope='#b48b4b', brass='#ebaf55', stone='#534958'
const frame = new Frame(0,0,0)

// Static structure, abutments, rope rails and the path to dry land.
export function connections(k,w){
  const t=w.transit
  if(!t)return
  if(t.kind==='quay'){
    for(const p of t.docks){
      const {face,line}=pen(k,new Frame(p.x,0,p.z))
      const at=(u,v,h=0)=>[u*p.side,dockY(p,u)+h,v]
      for(let i=10;i<21;i++){
        face([at(i,-4),at(i+1,-4),at(i+1,4),at(i,4)],i%2?'#ba8356':'#935c41')
      }
      for(const s of [-1,1]){
        for(const i of [10,15,20])line(at(i,4*s,-2),at(i,4*s,3),.38,timber)
        line(at(10,4*s,2.7),at(20,4*s,2.7),.21,brass)
      }
    }
    return
  }
  const forest=w.kind==='canopy'
  const [a,b]=t.lifts, z=a.z
  const {line,box,face}=pen(k,frame)
  const point=(x,v,h=0)=>[x,spanY(t,x)+h,z+v]
  const n=42,step=(b.x-a.x-9.5)/n
  for(let i=0;i<n;i++){
    const x=a.x+4.75+step*i,u=x+step
    face([point(x,-3),point(x,3),point(u,3),point(u,-3)],forest?'#9d6944':'#837684',i%2?1:.88)
    for(const s of [-3,3]){
      line(point(x,s,-.23),point(u,s,-.23),.57,forest?timber:stone)
      line(point(x,s,3),point(u,s,3),.17,brass)
      line(point(x,s,1.43),point(u,s,1.43),.09,rope)
      if(i%3===0)line(point(x,s),point(x,s,3.3),.22,forest?timber:brass)
      if(!forest)line(point(x,s,-.5-6*Math.pow(2*i/n-1,2)),point(x,s,0),1.42,stone)
    }
  }
  for(const l of t.lifts){
    const {x,low}=l,h=t.top+13
    for(const dx of [-4.68,4.68])for(const dz of [-4.75,4.75]){
      box(x+dx,low-6,z+dz,.68,h-low+6.5,.68,forest?timber:stone)
      for(let i=low;i<h;i+=6.3)box(x+dx,i,z+dz,.93,.32,.93,brass)
      line([x+dx,h,z+dz],[x,h+6,z],.43,brass)
    }
    for(const s of [-1,1]){
      const c=s*5
      box(x,h-.6,z+c,10.9,.89,.91,timber)
      box(x+c,h-.62,z,.92,.89,10.9,timber)
      for(const u of [-1,1]){
        face([[x+c,h,z],[x+c,h,z+u*5],[x,h+6,z]],forest?'#197065':'#bc512a')
        face([[x,h,z+c],[x+u*5,h,z+c],[x,h+6,z]],forest?'#1b8473':'#923124')
      }
    }
    line([x,h+5,z],[x,h+9,z],.28,brass)
    // Street landing and hot lanterns on the frame.
    for(const dx of [-4.7,4.7]){
      box(x+dx,low+5,z+5,1,1.55,.96,'#ffd477',2)
      box(x+dx,low+6.54,z+5,1.2,.4,1.13,brass)
    }
  }
}

// Mesh transforms follow the very same travel coordinate as the passenger.
// The suspended counterweight pays out one foot for each foot of ascent.
export function machinery(w,materials,group){
  if(!w.transit?.lifts)return null
  const top=w.transit.top
  function part(make){
    const k=new Kit()
    make(pen(k,frame))
    const [mesh]=k.meshes(materials)
    mesh.castShadow=false
    group.add(mesh)
    return mesh
  }
  const update=w.transit.lifts.map(l=>{
    const {x,z,low,side}=l
    const cab=part(({box,line})=>{
      for(let j=-4;j<=4;j++)box(j*1.05,-.54,0,1.03,.54,9.5,j%2?'#c18753':'#ad7042')
      for(const s of [-1,1]){
        box(s*4.3,-.9,0,.6,.56,9.55,timber)
        for(const u of [-1,1]){
          box(s*4.25,0,u*4.2,.32,9,.32,brass)
          line([s*4.25,9,u*4.2],[0,10,0],.36,timber)
        }
        box(0,9,s*4.2,9,.32,.46,timber)
        box(s*4.2,9,0,.46,.32,9,timber)
      }
      for(const h of [1.38,3]){
        box(0,h,-4.24,8.6,.24,.32,brass)
        box(4.21*side,h,0,.32,.24,8.5,brass)
      }
    })
    const mass=part(({box})=>{
      box(0,-1.7,0,1.6,3.4,2,stone)
      for(const h of [-1.6,.9])box(0,h,0,1.83,.47,2.2,brass)
    })
    const cable=()=>part(({box})=>box(0,0,0,.18,1,.18,rope))
    const rise=cable(),fall=cable()
    const sheaves=[0,side*6.5].map(u=>{
      const m=part(({wheel})=>wheel(0,0,0,1.32,8,timber,brass,'#8c633c'))
      m.position.set(x+u,top+11.55,z)
      return m
    })
    const run=part(({box})=>box(0,0,0,6.5,.18,.18,rope))
    run.position.set(x+side*3.25,top+12.87,z)
    return ()=>{
      const y=liftY(w,l),h=low+top-y+3
      cab.position.set(x,y,z)
      mass.position.set(x+side*6.5,h,z)
      rise.position.set(x,y+10,z)
      rise.scale.y=top+11.55-y-10
      fall.position.set(x+side*6.5,h,z)
      fall.scale.y=top+11.55-h
      for(const m of sheaves)m.rotation.z=-side*(y-low)/1.32
    }
  })
  return ()=>update.forEach(fn=>fn())
}
