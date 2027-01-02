// Static frames from a depth-buffered triangle mesh, including the cutaway and the walking camera.
// No driver, network, clock or library dependency. Coordinates stay in the geographic frame.
function relief(canvas,g,{overview=false,pos,orbit=0,mode,zoom=false,cast=[],block=false,chest=false}){
  const {D,floor}=Tor, {cos,sin,abs,min,max,round}=Math
  const walk=mode==='walk',plan=mode==='plan'
  let r=noise(71)
  const W=canvas.width=1320,H=canvas.height=720
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H)
  const pixels=new Uint32Array(img.data.buffer),depth=new Float32Array(W*H)
  const rgb=(color,k=1)=>[(color>>16)*k,((color>>8)&255)*k,(color&255)*k]
  const blend=(a,b,w)=>a.map((n,i)=>n*(1-w)+b[i]*w)
  const packed=a=>0xff000000|(min(255,a[2])<<16)|(min(255,a[1])<<8)|min(255,a[0])
  const [x0,y0,b]=pos
  const yaw=(walk?b:plan?0:60+orbit)*D,pitch=(walk?(overview?9: x0<100?-5:0):plan?-79:-46)*D
  const ux=sin(yaw),uy=-cos(yaw),cp=cos(pitch),sp=sin(pitch)
  const range=overview?330:zoom?106:310
  const tx=overview?101:zoom?188:110,ty=61
  const ox=walk?x0:tx-range*ux*cp,oy=walk?y0:ty-range*uy*cp,oz=walk?(overview?6:floor(x0,y0)+5):(overview?34:6)-range*sp
  const f=walk?(overview?805:x0<40?1150:775):plan?1490:zoom?1240:1090
  const sky=rgb(0xfde0ad)
  for(let y=0;y<H;y++){
    const w=max(0,min(1,(y-H/2-f*Math.tan(pitch))/(H*.85)+1))
    pixels.fill(packed(blend(rgb(0x4d91a1),sky,w)),W*y,W*(y+1))
  }
  function transform([x,y,z]){
    x-=ox;y-=oy;z-=oz
    const q=x*ux+y*uy
    return [-uy*x+ux*y,sp*q-cp*z,cp*q+sp*z]
  }
  function project([x,y,z]){
    const k=f/(plan?range:z)
    return [W*.5+x*k,H*.5+y*k,1/z]
  }
  function paint(a,b,c,col){
    const left=max(0,Math.ceil(min(a[0],b[0],c[0]))),right=min(W-1,Math.floor(max(a[0],b[0],c[0])))
    const top=max(0,Math.ceil(min(a[1],b[1],c[1]))),bottom=min(H-1,Math.floor(max(a[1],b[1],c[1])))
    if(right<left||top>bottom)return
    const u=b[0]-a[0],v=b[1]-a[1],s=c[0]-a[0],t=c[1]-a[1],det=u*t-v*s
    if(!det)return
    const du=t/det,dv=-v/det
    for(let y=top;y<=bottom;y++){
      let m=((left-a[0])*t-(y-a[1])*s)/det,n=((y-a[1])*u-(left-a[0])*v)/det
      for(let x=left,i=y*W+x;x<=right;x++,i++,m+=du,n+=dv){
        if(m<-.00001||n<-.00001||m+n>1.00001)continue
        const z=a[2]+m*(b[2]-a[2])+n*(c[2]-a[2])
        if(z>depth[i]){pixels[i]=col;depth[i]=z}
      }
    }
  }
  function face(a,b,c,colour,k=1){
    const points=[transform(a),transform(b),transform(c)]
    const near=.32
    if(points.every(p=>p[2]<near))return
    const fog=walk?min(.94,(points[0][2]+points[1][2]+points[2][2])/(overview?1150:1910)):0
    const col=packed(blend(rgb(colour,k),sky,max(0,fog)))
    const shape=[]
    for(let i=0;i<3;i++){
      const p=points[i],q=points[(i+1)%3]
      if(p[2]>=near)shape.push(project(p))
      if((p[2]>=near)!=(q[2]>=near))shape.push(project(p.map((v,j)=>v+(q[j]-v)*(near-p[2])/(q[2]-p[2]))))
    }
    for(let i=2;i<shape.length;i++)paint(shape[0],shape[i-1],shape[i],col)
  }
  function slab(a,b,c,d,col,k=1){face(a,b,c,col,k);face(c,d,a,col,k*.975)}
  const ground=overview?()=>0:floor
  function lump(x,y,z,w,h,height,col,top=.6,steps=8,lean=0){
    const ring=[],cap=[]
    for(let i=0;i<steps;i++){
      const a=(i+.25)*Math.PI*2/steps,radius=.88+r()*.16
      ring.push([x+w*cos(a)*radius,y+h*sin(a)*radius,z])
      cap.push([x+lean+top*w*cos(a),y+top*h*sin(a),z+height*(.93+r()*.075)])
    }
    for(let i=0;i<steps;i++){
      const j=(i+1)%steps
      const light=.76-.3*cos(i*Math.PI*2/steps)-.16*sin(i*Math.PI*2/steps)
      slab(ring[i],ring[j],cap[j],cap[i],col,light)
      face(cap[i],cap[j],[x+lean,y,z+height],col,1.19)
    }
  }
  function pine(x,y,h){
    const z=ground(x,y)
    lump(x,y,z-2,.04*h,.04*h,h*.62+2,0x4d3d31,.68,5)
    const tint=[0x336454,0x2c534e,0x386d5a,0x415c45][Math.floor(r()*4)]
    for(let i=0;i<3;i++)lump(x,y,z+h*(.14+i*.2),h*(.22-.05*i),h*(.22-.05*i),h*.48,tint,.015,7)
  }
  const shadow=(x,y,w,h)=>{
    for(let i=0;i<10;i++){
      const point=t=>[x+w*cos(t*.62832),y+h*sin(t*.62832)]
      const v=([a,b])=>[a,b,ground(a,b)+.12]
      face(v(point(i)),v(point(i+1)),v([x,y]),0x5d654b)
    }
  }
  // Far ridges and broken walls of rock.
  if(walk)for(let i=0;i<100;i++){
    const a=i*2*Math.PI/100
    lump(105+316*cos(a),60+316*sin(a),-35,74,77,67+r()*75,0x506576,.06,6,8)
  }
  for(let x=walk?-60:0;x<(walk?300:220);x+=5)for(let y=walk?-80:0;y<(walk?210:120);y+=5){
    const at=(i,j)=>[x+i,y+j,ground(x+i,y+j)]
    const track=abs(y+2.5-62-4*sin(x*.07))<6
    const base=!overview&&x>=170?(Tor.inside(x+2.5,y+2.5)?0x855e43:0x484440):track?0xd4ab75:abs(y-62)<42?0xa6a05a:0x758044
    let k=.86+r()*.2
    if(!overview&&x>=175)k=.67+max(0,1-Math.hypot(x-197,y-67)/21)*.72
    face(at(0,0),at(5,0),at(5,5),base,k)
    face(at(0,0),at(0,5),at(5,5),base,k*(.87+r()*.19))
  }
  r=noise(43)
  for(let i=0;i<2100;i++){
    const x=r()*170,y=r()*120,z=ground(x,y)
    if(abs(y-62)<7&&r()<.89)continue
    const h=.4+r()*1.3,col=[0xe5bb58,0x9c6231,0x69703c,0xe4ce82][Math.floor(r()*4)]
    for(let j=-1;j<=1;j++)face([x-.29,y-.32,z-.12],[x+.31,y+.21,z-.12],[x+.27,y+j*.62,z+r()*h],col,.87+r()*.32)
    if(i%10===0)lump(x,y,z-.37,.8,.64,.92,0xa09980,.48,5)
  }
  for(let i=0;i<105;i++){
    const x=r()*170,y=i%2?1-r()*25:121+r()*26,h=6+r()*26
    if(walk)lump(x,y,ground(x,y)-10,h*.7,11,h*1.4,0x777974,.43,7)
    if(i%2||i%5===0)pine(x,walk?y+(i%2?7:-7):i%2?5+r()*6:110+r()*7,h*.76)
  }
  r=noise(103)
  const trees=[[15,45,18],[20,41,13],[30,83,14],[36,86,20],[64,21,17],[69,23,10],[85,105,19],[89,102,12],[146,99,19],[149,102,15],[157,31,20],[153,29,11],[54,31,9]]
  trees.forEach(([x,y,h])=>{shadow(x+2,y+2,h*.26,h*.14);pine(x,y,h)})
  if(overview){
    for(let i=0;i<45;i++){
      const x=116+r()*58,y=62+(r()-.5)*92
      const h=10+r()*29+min(x-116,22)
      lump(x,y,-4,16,15,h,0x82796e,.51,7,5)
    }
    for(const [x,y,w,d,h] of [[159,43,23,20,85],[153,69,22,13,71],[156,81,19,14,77],[131,40,14,11,61],[131,87,19,12,49]]){
      lump(x,y,0,w,d,h,0x6c7171,.56,7,-4)
      lump(x-4,y,h*.94,w*.58,d*.58,h*.09,0xc4aa81,.78,7)
    }
    for(let i=0;i<38;i++)pine(100+r()*23,8+r()*105,5+r()*14)
    if(!walk)lump(x0,y0,0,3,3,12,0x00969f,.15)
  }else{
    for(const [x,y,w,h,height] of g.rocks){
      shadow(x+w*.36,y+h*.48,w*1.06,h)
      lump(x,y,floor(x,y)-2,w,h,height+2,0xa19b8d,.73,7)
      lump(x,y,floor(x,y)+height-.6,w*.73,h*.73,.86,0xdcb987,.89,7)
    }
    // The aperture and chamber use the plan polygon. Leave the west edge open.
    for(let i=1;i<Tor.wall.length;i++){
      const a=Tor.wall[i-1],b=Tor.wall[i]
      const n=Math.ceil(Tor.dist(a,b)/5)
      const v=(t,z)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z]
      for(let j=0;j<n;j++){
        const k=j/n,l=(j+1)/n
        for(let z=0;z<(walk?15:3);z+=3)
          slab(v(k,z),v(k,z+3),v(l,z+3),v(l,z),0x73574a,.72+r()*.47)
      }
    }
    if(walk){
      // At a distance the shadow in the throat masks the hearth and roster.
      if(x0<150)slab([175,55,0],[175,70,0],[175,70,14],[175,55,14],0x151923)
      slab([170,55,13],[170,70,13],[220,134,13],[220,-4,13],0x392e31)
      for(let i=0;i<6;i++){
        const y=56.25+i*2.5
        lump(170,y,11.9-Math.abs(y-62.5)*.39,2.45,1.67,5.4,0x665f58,.73,6)
      }
      slab([175,-5,13],[175,135,13],[220,135,13],[220,-5,13],0x3c3032)
      for(let y=-6;y<140;y+=5){
        const base=y>=54&&y<=69?12:0
        slab([170,y,base],[170,y+5,base],[170,y+5,31],[170,y,31],0x827d74,.9+r()*.24)
        lump(185,y,14,14,10,12+r()*19,0x77787b,.48,7)
        if(!base&&abs(y-62)>13)lump(174,y,-6,12+r()*5,7,26+r()*16,0x837e79,.53,7)
      }
    }else{
      for(let x=173;x<220;x+=6)for(let y=3;y<120;y+=6){
        if(y>29&&y<96&&x>177||y>49&&y<75)continue
        const h=3+Math.abs(y-62)*.18+r()*7
        lump(x,y,-1,4.6,4.8,h,0x8a8174,.74,7)
      }
      lump(...pos.slice(0,2),floor(...pos)+.5,zoom?1:2,zoom?1:2,zoom?4:7,0x13c7d3,.2)
    }
    if(block)slab([172.5,55,0],[172.5,70,0],[172.5,70,7],[172.5,55,7],0x963c24)
    for(const [x,y] of Tor.spots){
      lump(x,y,0,1.7,2.5,.53,0xb29868,.9,6)
      lump(x,y-1.75,.37,1.46,.7,.66,0xd3c19b,.9,6)
    }
    if(chest)lump(212,69.5,0,2,1.5,2.6,0xaf7134,.93,4)
    lump(197.5,67.5,0,2,2,.62,0x34303a)
    for(let i=0;i<15;i++)lump(197.5+r()*2-1,67.5+r()*2-1,.45,.59,.54,.65+r()*2,i%2?0xffbd46:0xff7025,0,5)
    for(const [type,x,y] of cast){
      const z=floor(x,y),h=type==='G'?10:6.2,w=type==='G'?2.6:1.23
      for(const d of [-1,1])lump(x,y+d*w*.46,z,w*.43,w*.38,h*.48,0x393031)
      lump(x,y,z+h*.35,w,w*1.22,h*.45,type==='W'||type==='B'?0xb53821:0x876448,1.07)
      lump(x,y,z+h*.5,w*1.09,w*1.28,h*.065,0x422b23,1)
      lump(x,y,z+h*.79,w*.64,w*.66,h*.24,0x899263,.73)
      for(const d of [-1,1]){
        lump(x,y+d*w*1.04,z+h*.47,w*.34,w*.35,h*.28,0x68724b,.92,6)
        lump(x,y+d*w*.99,z+h*.71,w*.49,w*.52,h*.12,0x4a4140,.57,6)
        lump(x-w*.54,y+d*w*.28,z+h*.81,w*.105,w*.105,h*.077,0xffddac,0,5)
      }
      if(type!=='G')lump(x,y,z+h*.94,w*.74,w*.74,h*.11,type==='B'?0xdd9d45:0x413a37,.45,7)
      lump(x-.8,y+w*1.3,z,.11,.11,h*1.28,0x352725)
      lump(x-.8,y+w*1.3,z+h*1.22,.44,.44,1.25,0xe6d8ae,0,5)
    }
  }
  ctx.putImageData(window.phLight.software(img,canvas,()=>draw()),0,0)
  if(!overview&&!zoom&&!(walk&&x0>=170)){
    for(let i=0;i<34;i++){
      const v=transform([168-i*.35,62+i*.86,10+Math.sqrt(i)*3.4])
      if(v[2]<1)continue
      const [a,b]=project(v),radius=(2.5+i*.21)*f/v[2]
      const cloud=ctx.createRadialGradient(a,b,0,a,b,radius)
      cloud.addColorStop(0,'rgba(246,235,210,.17)');cloud.addColorStop(1,'rgba(234,226,211,0)')
      ctx.fillStyle=cloud;ctx.fillRect(a-radius,b-radius,2*radius,2*radius)
    }
  }
  const fade=ctx.createRadialGradient(660,360,213,660,360,775)
  fade.addColorStop(0,'#37261500');fade.addColorStop(1,'#161a283b')
  ctx.fillStyle=fade;ctx.fillRect(0,0,W,H)
}
