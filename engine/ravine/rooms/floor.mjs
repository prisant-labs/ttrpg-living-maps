import {tools,lamp,ink,oak,cedar,honey,jade,sea,mint,brass,copper,red,lime,stone,sand} from './craft.mjs'

// Tessellate a slab at every actual stair and atrium boundary. No invisible
// slab beneath the tread geometry. Share its cut intervals with the walk.
export function deck(k,d,b,y){
  const t=tools(k),upper=y===10&&b.id==='shop'
  const holes=upper?d.stair.cells.concat(d.voids):[]
  const trim=(a,h,u,v)=>t.box((a+u)/2,y-.52,(h+v)/2,u-a,.52,v-h,oak)
  const edges=[b.z0,b.z1,...holes.flatMap(q=>[q.z0,q.z1])]
  for(let z=b.z0;z<b.z1;z++)edges.push(z)
  const zs=[...new Set(edges)].sort((a,b)=>a-b)
  let tick=0
  for(let i=1;i<zs.length;i++){
    const z=zs[i-1],v=zs[i]
    function run(a,b){
      if(b<=a)return
      trim(a,z,b,v)
      for(let x=a;x<b;){
        const end=Math.min(b,x+6+tick*7%9)
        const c=(tick++*11%23)/100+.83
        const x0=x+.014,x1=end-.014
        if(end-x>.04)t.face([[x0,y+.012,v-.014],[x1,y+.012,v-.014],[x1,y+.012,z+.014],[x0,y+.012,z+.014]],'#c58250',c)
        if(tick%3===0&&end-x>1)t.line([x0+.28,y+.017,z+.16],[x0+.28,y+.017,z+.22],.042,ink)
        x=end
      }
    }
    let cursor=b.x0
    for(const q of holes.filter(q=>q.z0<v&&q.z1>z).sort((a,b)=>a.x0-b.x0)){
      run(cursor,q.x0)
      cursor=q.x1
    }
    run(cursor,b.x1)
  }
  if(upper)for(const q of d.voids){
    const {x0:a,z0:z,x1:b,z1:v}=q
    for(const [x,r,u,s] of [[a,z,b,z],[a,v,b,v],[a,z,a,v],[b,z,b,v]])rail(t,x,r,u,s,10,10)
  }
}

function rail(t,x,z,u,v,y,h){
  const a=(u-x),b=(v-z)
  const n=Math.ceil(Math.hypot(a,b)/2.5)
  for(let i=0;i<=n;i++){
    const end=i===0||i===n
    const w=end?.24:.13
    const X=x+a*i/n,Z=z+b*i/n,Y=y+(h-y)*i/n
    t.box(X,Y-.09,Z,w,3.16,w,end?sea:oak)
    if(end)t.box(X,Y+3,Z,.34,.16,.34,brass)
  }
  for(const [offset,c,w] of [[.41,ink,.16],[1.2,oak,.095],[2.82,sea,.25],[2.98,honey,.11]])
    t.line([x,y+offset,z],[u,h+offset,v],w,c)
}

export function staircase(k,d,upper){
  const guard=tools(upper)
  const t=tools(k)
  for(const q of d.stair.cells){
    if(!q.count){
      t.box(q.x,0,q.z,q.x1-q.x0,q.bottom,q.z1-q.z0,oak)
      t.box(q.x,q.bottom-.08,q.z,q.x1-q.x0,.1,q.z1-q.z0,copper)
      t.box(q.x,q.bottom+.02,q.z,q.x1-q.x0-.26,.02,q.z1-q.z0-.26,jade)
      continue
    }
    const a=(q.u-q.x)/q.count,b=(q.v-q.z)/q.count
    const c=tools(k,q.x,0,q.z,Math.atan2(a,-b))
    for(let i=0;i<q.count;i++){
      const y=q.bottom+(i+1)*(q.top-q.bottom)/q.count
      const stonework=d.style==='dwarven'
      c.box(0,0,-i-.5,6,y,1,stonework?stone:oak)
      c.box(0,y-.14,-i-.5,6,.14,1,stonework?sand:cedar)
      c.box(0,y-.16,-i-.488,3.54,.174,1,i%2?jade:sea)
      for(const s of [-1,1])c.box(s*1.53,y+.018,-i-.5,.101,.015,1,honey)
      c.box(0,y-.1,-i-.025,5.83,.13,.11,brass)
    }
  }
  for(const g of d.stair.guards){
    const {x,z,u,v,y,h}=g
    if(!g.opening)rail(t,x,z,u,v,y,h)
    if(g.opening!=='head'&&!g.divider){
      // Upper guard sits above the side wall. Keep the true foot unobstructed.
      rail(guard,x,z,u,v,10,10)
      guard.line([x,9.8,z],[u,9.8,v],.39,ink)
    }
  }
  const q=d.stair.cells[0],s=tools(k,q.x,0,q.z,Math.atan2(q.u-q.x,q.z-q.v))
  for(const i of [-1,1])lamp(s,3*i,3.15,0,.84)
  for(let i=0;i<3;i++)for(const sign of [-1,1])
    s.line([1.01*sign,.06,i*.7+1.2],[0,.06,i*.7+.75],.12,copper)
}

export function passage(k,l,roof){
  const t=tools(k), x=(l.x0+l.x1)/2,z=(l.z0+l.z1)/2
  if(l.id==='high'){
    t.box(x,9.38,z,12,.6,6.46,oak)
    for(let i=0;i<12;i++)t.box(x+i-5.5,9.98,z,.965,.04,6.42,cedar,.86+.04*(i%5))
    for(const r of [z-3.21,z+3.21]){
      rail(t,l.x0,r,l.x1,r,10,10)
      t.box(x,9,r,12,.78,.37,sea)
      t.box(x,9.23,r,12,.16,.4,copper)
      for(const s of [-1,1])t.line([x+s*5.8,8.32,r],[x+s*3.4,9.41,r],.34,oak)
    }
  }else{
    for(const r of [z-3.29,z+3.29]){
      t.box(x,.05,r,12,.43,.34,stone)
      t.box(x,7.96,r,12,.57,.36,oak)
      for(const u of [x-5,x,x+5]){
        t.box(u,0,r,.32,8.1,.36,sea)
        t.box(u,.06,r,.5,1,.51,ink)
        t.box(u,6.8,r,.5,.18,.51,brass)
      }
      for(const u of [x-2.5,x+2.5])for(const s of [-1,1])
        t.line([u+2.5*s,6.38,r],[u+.96*s,8.06,r],.25,oak)
    }
    const p=tools(roof)
    for(const s of [-1,1]){
      p.face([[x-6,10,z],[x+6,10,z],[x+6,8.6,z+3.5*s],[x-6,8.6,z+3.5*s]],s>0?jade:sea)
      for(let u=x-5.8;u<x+6;u+=1.4)p.line([u,10,z],[u,8.6,z+3.5*s],.12,ink)
      p.box(x,8.43,z+3.5*s,12,.25,.19,honey)
    }
    p.box(x,9.9,z,12,.24,.29,copper)
  }
}
