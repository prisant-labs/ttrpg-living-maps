import {profile} from './craft.mjs'

// The atlas supplies the transform and labels. Use illustrated shapes and
// physical cuts even on the small monochrome overview, never color alone.
export function draw(g,d,cfg,view={}){
  const {scale=5,mono=false,level='all',detail=false}=view
  const fine=detail||scale>6
  const [ink,shade,oak,clay,wood,floor,paper,jade,sea,light,brass,brick,glass]=mono?
    ['#211f1b','#362f2a44','#534e49','#85817a','#c0b9ae','#e4e0d8','#fff','#655f59','#3e3934','#aba49b','#e9e5d9','#534940','#eee']:
    ['#302538','#371a2944','#78412f','#c25b34','#d89954','#edc586','#fff2ca','#247d73','#134d56','#86c39c','#ffcf61','#a33527','#a7e0cf']
  const w=Math.min(.65,Math.max(.13,1.1/scale))
  g.save()
  g.lineJoin=g.lineCap='round'
  function finish(c,b,h){
    if(c){g.fillStyle=c;g.fill()}
    if(b){g.lineWidth=h;g.strokeStyle=b;g.stroke()}
  }
  function rect(x,z,a,b,c,r,h=w){
    g.beginPath();g.rect(x,z,a,b);finish(c,r,h)
  }
  function line(x,z,u,v,c,h=w){
    g.beginPath();g.moveTo(x,z);g.lineTo(u,v);finish(null,c,h)
  }
  function poly(points,c,r,h=w){
    g.beginPath();g.moveTo(...points[0])
    for(const p of points.slice(1))g.lineTo(...p)
    g.closePath();finish(c,r,h)
  }
  function circle(x,z,r,c,b,h=w){
    g.beginPath();g.arc(x,z,r,0,Math.PI*2);finish(c,b,h)
  }
  function seal(x,z,r,broken=true){
    circle(x,z,r,sea,ink,w*1.6)
    circle(x,z,r*.88,null,brass,.09*r)
    for(let i=0;i<12;i++){
      if(broken&&i===2)continue
      const point=(a,b)=>[x+r*b*Math.cos(a),z+r*b*Math.sin(a)]
      const a=i*Math.PI/6
      poly([point(a,.83),point(a-.24,.33),point(a+.24,.33)],brass)
    }
    circle(x,z,r*.27,brass)
  }
  function arrow(x,z,u,v){
    const r=Math.atan2(v-z,u-x)
    for(const [c,h] of [[ink,.68],[paper,.28]]){
      line(x,z,u,v,c,h)
      for(const s of [-1,1])line(u,v,u-1.7*Math.cos(r+s*.63),v-1.7*Math.sin(r+s*.63),c,h)
    }
  }
  function cover(b){
    const p=profile(b,d.style)
    const l=b.x0-1,z=b.z0-1,a=b.x1-b.x0+2,h=b.z1-b.z0+2
    const warm=b.id==='weigh'||b.id==='shop'&&d.style==='human'
    const dark=warm?oak:sea,mid=warm?clay:jade,bright=warm?wood:light
    rect(l+1,z+1.5,a,h,shade)
    rect(l,z,a,h,dark,ink,w*2.1)
    for(let i=1;i<p.length;i++){
      const [x,y]=p[i-1],[r,k]=p[i]
      const span=r-x
      if(!span)continue
      rect(x,z,span,h,k<y?dark:mid)
      for(let j=z+1.4;j<z+h;j+=fine?1.39:3.1){
        line(x+.09,j,r-.09,j,ink,w*.55)
        line(x+.21,j+.2,r-.21,j+.2,k<y?mid:bright,w*.62)
      }
      for(let q=x+2;q<r-.6;q+=3.2)line(q,z,q,z+h,dark,w*.73)
      line(x,z,x,z+h,ink,w*2.7)
      line(x+.26,z,x+.26,z+h,brass,w*.85)
      for(const v of [z+.5,z+h-.5])line(x,v,r,v,bright,w)
    }
    rect(l,z,a,h,null,ink,w*1.7)
    if(b.id==='pattern'||b.id==='shop'&&d.style==='elven'){
      const x=(b.x0+b.x1)/2
      for(const s of [z+3,z+h-3]){
        poly([[x,s-2.6],[x+1.67,s],[x,s+2.6],[x-1.67,s]],brass,ink)
        circle(x,s,.72,jade,ink)
      }
    }
    if(b.id==='weigh'){
      line(-47,15,-37,15,ink,.68)
      for(const x of [-45,-39])circle(x,15,1.18,brass,oak)
    }
    if(b.id==='shop'){
      if(d.style==='gnomish'){
        for(const [x,y] of [[-10,-9],[-13,-9],[3,4]]){
          circle(x+.42,y+.72,1.4,shade)
          circle(x,y,1.14,clay,ink)
          circle(x,y,.63,ink,brass)
        }
      }else if(d.style==='dwarven'){
        for(const [x,z] of [[-7,-15],[8,-2]])rect(x-1.41,z-1.41,2.82,2.82,ink,brass)
      }
      seal(d.door,16.3,Math.min(4.6,Math.max(2.5,7/scale)))
    }
    for(const o of b.doors)if(!o.vertical){
      const q=o.side==='south'?1:-1
      poly([[o.x-2.25,o.z+q],[o.x+2.25,o.z+q],[o.x,o.z+q*3.65]],o.kind==='door'?brass:ink,ink)
    }
  }
  function fixture(f){
    const {x,z,kind,w:a,d:b,x0:l,z0:t}=f
    rect(l+.24,t+.32,a,b,shade)
    rect(l,t,a,b,wood,ink)
    rect(l+.21,t+.21,a-.42,b-.42,null,oak,.08)
    if(['gauge','finish','drawing'].includes(kind)){
      rect(l+.28,t+.19,a-.56,b-.38,kind==='gauge'?brick:paper)
      seal(x,z,kind==='finish'?.83:1.54,kind!=='drawing')
      if(kind==='gauge'){
        rect(x-1.53,z-2.49,2.21,.53,ink)
        circle(x+.55,z-2.21,.68,clay,ink)
        line(x+.41,z+2.41,x+1.39,z+3.44,oak,.34)
      }else if(kind==='drawing'){
        for(const s of [-1,1])for(let i=-3;i<4;i++)line(x+2*s,z+i*.31,x+3.15*s,z+i*.31,oak,.083)
      }
    }else if(kind==='orders'){
      rect(l+.44,t+.24,a*.59,b-.48,paper,oak)
      for(let i=-2;i<=2;i++)line(l+.92,z+i*.33,x+.25,z+i*.33,oak,.11)
      circle(x+2.42,z,.84,brass,oak)
    }else if(kind==='bundles'){
      for(const i of [-1,0,1]){
        rect(x+i*2.59-1.2,t+.05,2.4,b-.1,clay,ink)
        rect(x+i*2.59-.98,t+.46,1.96,b-.92,paper,oak)
        for(const s of [-1,1])line(x+i*2.59+s*.54,t+.4,x+i*2.59+s*.54,t+b-.4,oak,.18)
        line(x+i*2.59-.91,z,x+i*2.59+.91,z,brick,.11)
      }
    }else if(kind==='scale'){
      line(x-2.56,z,x+2.56,z,ink,.52)
      circle(x,z,.42,jade,ink)
      for(const s of [-1,1])circle(x+2.38*s,z,.99,brass,oak)
    }else if(kind==='press'||kind==='pulleys')seal(x,z,1.33)
    else if(kind==='hearth'||kind==='stack'){
      rect(l,t,a,b,sea,ink)
      circle(x,z,1.55,brick,ink)
      circle(x,z,.92,brass)
    }else if(['post','pier','fork','crate','chest','packing'].includes(kind)){
      for(const s of [-1,1])line(x-a*.39,z+s*b*.39,x+a*.39,z-s*b*.39,oak,w*1.35)
    }else if(fine){
      for(let i=-1;i<=1;i++)circle(x+i*(a>b?a/4:0),z+i*(a>b?0:b/4),Math.min(a,b)*.24,kind==='scrolls'?paper:clay,oak)
    }
  }
  function stair(){
    for(const q of d.stair.cells){
      const {x,z,u,v,count}=q
      rect(q.x0,q.z0,q.x1-q.x0,q.z1-q.z0,wood)
      if(!count){
        rect(q.x0+.42,q.z0+.42,q.x1-q.x0-.84,q.z1-q.z0-.84,jade,oak)
        const p=d.stair.path,i=p.findIndex(([x,z])=>x>=q.x0&&x<=q.x1&&z>=q.z0&&z<=q.z1)
        if(i>=0){
          const [a,b]=p[i],[u,v]=p[i+1]
          const points=d.style==='gnomish'?[[a,b],[u,v]]:[[a,b+1.75],[a,b],[a-1.75,b]]
          if(level==='upper')points.reverse()
          line(...points[0],...points[1],brass,.23)
          if(points.length===3)line(...points[1],...points[2],brass,.23)
          circle(...points.at(-1),.43,brass,ink)
        }
        continue
      }
      for(let i=0;i<count;i++){
        const a=x+(u-x)*i/count,b=z+(v-z)*i/count
        if(x===u)line(a-2.85,b,a+2.85,b,oak,w)
        else line(a,b-2.85,a,b+2.85,oak,w)
      }
      g.lineCap='butt';line(x,z,u,v,jade,2.42);g.lineCap='round'
      const dx=(u-x)/count,dz=(v-z)/count
      const start=[x+1.12*dx,z+1.12*dz],end=[u-1.12*dx,v-1.12*dz]
      if(level==='upper')arrow(...end,...start)
      else arrow(...start,...end)
    }
    for(const q of d.stair.guards){
      if(q.opening===(level==='upper'?'head':'foot'))continue
      line(q.x,q.z,q.u,q.v,ink,.47)
      line(q.x,q.z,q.u,q.v,brass,.12)
    }
  }
  function floorCut(b){
    const {x0:x,z0:z,x1:u,z1:v}=b
    const y=level==='upper'?10:0
    if(b.id!=='shop'&&y!==b.y)return
    rect(x,z,u-x,v-z,floor,ink)
    for(let i=z+1;i<v;i++){
      line(x,i,u,i,shade,.065)
      for(let j=x+1+(i*5+100)%9;j<u;j+=11)line(j,i-1,j,i,shade,.066)
    }
    if(b.id==='shop'){
      if(!y){
        const depth=d.door===6?6:8
        rect(d.door-2,18-depth,4,depth,jade,oak)
        for(const s of [-1,1])line(d.door+s*1.56,18-depth,d.door+s*1.56,18,brass,.16)
        seal(d.door,18-depth+.97,1.13)
      }
      else {
        rect(-2.6,-18,5.2,8,sea,oak)
        for(const x of [-2.12,2.12])line(x,-18,x,-10,brass,.13)
        if(d.high)rect(12,-13.25,6,4.5,jade,oak)
      }
      if(y)for(const q of d.voids){
        rect(q.x0,q.z0,q.x1-q.x0,q.z1-q.z0,sea,ink,.49)
        g.save();g.clip()
        for(let i=q.x0-12;i<q.x1;i+=1.1)line(i,q.z0,i+12,q.z0+12,light,.1)
        g.restore()
      }
      stair()
    }
    for(const f of d.objects)if(f.lot===b.id&&f.y===y)fixture(f)
    for(const q of b.walls)if(q.y===y){
      rect(q.x0,q.z0,q.x1-q.x0,q.z1-q.z0,oak,ink,.46)
    }
    for(const q of b.lights.concat(b.doors)){
      if(q.base!==y)continue
      const r=q.width/2
      g.save()
      g.translate(q.x,q.z)
      g.rotate(({west:1,east:-1,north:2,south:0})[q.side]*Math.PI/2)
      if(q.kind==='door'){
        rect(-3,-.69,6,1.38,wood,oak,w)
        for(const s of [-3,3])rect(s-.33,-.76,.66,1.52,brass,ink)
        arrow(0,-1.62,0,2.19)
      }else{
        rect(-r,-.54,q.width,1.08,q.kind==='sash'&&d.shutter?brick:glass,ink)
        line(-r,0,r,0,ink,w*.62)
        for(const s of [-1,1])line(s*r*.68,-.46,s*r*.68,.46,ink,w*.76)
      }
      g.restore()
    }
    for(const u0 of [x,u])for(const v0 of [z,v]){
      rect(u0-.7,v0-.7,1.4,1.4,jade,ink)
      circle(u0,v0,.26,brass)
    }
  }
  const all=level==='all'||!d.open
  for(const q of d.links){
    if(!all&&q.y!==(level==='upper'?10:0))continue
    rect(q.x0,q.z0,12,6,all&&q.id==='low'?jade:wood,ink)
    for(let i=1;i<12;i++)line(q.x0+i,q.z0,q.x0+i,q.z1,oak,w*.61)
    for(const s of [q.z0,q.z1]){
      line(q.x0,s,q.x1,s,ink,.62)
      line(q.x0,s,q.x1,s,brass,.19)
    }
  }
  if(level!=='upper'){
    const a=d.awning
    if(a.deployed)for(let i=0;i<8;i++)rect(a.x0+.75*i,18,.75,6,i%2?jade:paper,ink,w*.39)
    rect(a.x0,a.z1-.22,6,.25,clay,oak)
  }
  for(const b of d.lots)all?cover(b):floorCut(b)
  g.restore()
}
