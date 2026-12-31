import * as district from './district/index.mjs'
import * as rooms from './rooms/index.mjs'

export function paperView(detail=false){
  return {x:detail?0:-6,z:detail?0:31,zoom:1}
}
export function layout(width,height,cam,detail){
  const scale=Math.min(width/(detail?127:286),height/(detail?80:262))*cam.zoom
  const x=width/2-cam.x*scale,z=height/2-cam.z*scale+12
  return {x,z,scale,px:(a,b)=>[x+a*scale,z+b*scale],feet:(u,v)=>[(u-x)/scale,(v-z)/scale]}
}

export function chart(canvas,w,opt){
  const {width,height,level,mono,detail,cam,pose,route,names,spot,showLight}=opt
  const ctx=canvas.getContext('2d')
  const scalePx=Math.max(1,Math.min(2,devicePixelRatio||1))
  canvas.width=Math.round(width*scalePx)
  canvas.height=Math.round(height*scalePx)
  ctx.scale(scalePx,scalePx)
  const {x,z,scale,px,feet}=layout(width,height,cam,detail)
  const view={level,scale,mono,detail}
  const paper=mono?'#fff':'#eee4c9',ink=mono?'#181919':'#152f2c'
  ctx.fillStyle=paper;ctx.fillRect(0,0,width,height)
  ctx.save()
  ctx.translate(x,z);ctx.scale(scale,scale)
  district.draw(ctx,w.land,w.cfg,view)
  rooms.draw(ctx,w.rooms,w.cfg,view)
  if(showLight)showLight(ctx,view)
  ctx.restore()
  const accent=mono?'#1e2022':'#a53621'
  ctx.lineJoin='round'
  ctx.lineCap='round'
  if(route&&level==='all'){
    ctx.save()
    ctx.beginPath()
    route.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](...px(a,b)))
    ctx.strokeStyle=paper;ctx.lineWidth=5.2;ctx.stroke()
    ctx.strokeStyle=accent;ctx.setLineDash([5,5]);ctx.lineWidth=2.7;ctx.stroke()
    ctx.setLineDash([])
    for(const [i,q] of [route[0],route.at(-1)].entries()){
      ctx.beginPath();ctx.arc(...px(...q),i?4:7,0,Math.PI*2)
      ctx.fillStyle=i?paper:accent;ctx.fill();ctx.lineWidth=2;ctx.stroke()
    }
    ctx.restore()
  }
  const boxes=[]
  function label(t,u,v,small,selected){
    ctx.font=(small?'600 12':'700 14')+'px DM, sans-serif'
    const ww=ctx.measureText(t).width+15,hh=small?21:24
    const left=u-ww/2,top=v-hh/2
    if(left<4||left+ww>width-4||top<52||top+hh>height-12)return
    if(boxes.some(([a,b,r,s])=>a<left+ww+3&&b<top+hh+4&&r>left-3&&s>top-3))return
    boxes.push([left,top,left+ww,top+hh])
    ctx.fillStyle=selected?accent:small?paper:ink
    ctx.strokeStyle=selected?paper:ink
    ctx.lineWidth=1
    ctx.beginPath();ctx.roundRect(left,top,ww,hh,3);ctx.fill();ctx.stroke()
    ctx.fillStyle=selected||!small?'white':ink
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,u,v+.6)
  }
  if(names){
    for(const l of w.rooms.labels){
      if(w.rooms.open&&l.id!=='shop'&&level!=='all'&&((l.y===10)!==(level==='upper')))continue
      const upper=l.y===10||l.id==='shop'&&level==='upper'
      const [u,v]=px(l.x,detail?(upper?-23:23):l.z)
      label(l.label,u,v,width<650,l.id===spot||l.id==='shop'&&spot==='entrance')
    }
    for(const l of w.land.labels){
      if(detail||level==='upper'&&l.y<5||level==='lower'&&l.y>=5)continue
      label(l.label,...px(l.x,l.z),true,l.id===spot)
    }
  }
  if(!detail){
    const h=w.land.handle
    const [u,v]=px(h.x,h.z)
    ctx.save();ctx.translate(u,v);ctx.rotate(Math.PI/4)
    ctx.fillStyle='#fff7db';ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.fillRect(-5,-5,10,10);ctx.strokeRect(-5,-5,10,10)
    ctx.restore()
  }
  const [a,b]=px(pose.x,pose.z)
  const other=level!=='all'&&((level==='upper')!==(pose.y>=5))
  ctx.save();ctx.translate(a,b);ctx.rotate(pose.yaw)
  ctx.lineWidth=2.3;ctx.strokeStyle=other?accent:'#fff'
  ctx.fillStyle=other?paper:accent
  ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(8,8);ctx.lineTo(0,5);ctx.lineTo(-8,8);ctx.closePath()
  ctx.fill();ctx.stroke();ctx.restore()
  if(route&&level!=='all')label('Both levels for route',width/2,height-31,true)
  else if(showLight&&width>=320)label(opt.sun===0?'Direct sun off':'Dots · direct sun',width/2,height-29,true)
  if(other&&a>14&&a<width-14&&b>40&&b<height-30)label(pose.y>=5?'Above':'Below',a,b+24,true,true)
  const ft=[1,2,5,10,20,50,100].filter(n=>n*scale<=Math.min(132,width*.24)).at(-1)||1
  ctx.font='bold 12px DM,sans-serif'
  ctx.fillStyle=paper;ctx.strokeStyle=ink;ctx.lineWidth=1
  const dist=ft*scale
  ctx.fillRect(13,height-48,dist+36,36)
  ctx.fillStyle=ink;ctx.textAlign='left';ctx.textBaseline='bottom';ctx.fillText(ft+' feet',25,height-29)
  ctx.fillRect(25,height-25,dist,2)
  for(const n of [0,.5,1])ctx.fillRect(25+n*dist,height-29,1.5,8)
  ctx.save();ctx.translate(width-33,height-43);ctx.strokeStyle=paper;ctx.lineWidth=3
  ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(8,14);ctx.lineTo(0,9);ctx.lineTo(-8,14);ctx.closePath();ctx.stroke();ctx.fill()
  ctx.textAlign='center';ctx.strokeText('N',0,-13);ctx.fillText('N',0,-13);ctx.restore()
  if(mono){
    const bits=ctx.getImageData(0,0,canvas.width,canvas.height)
    for(let i=0;i<bits.data.length;i+=4){
      const v=bits.data[i]*.25+bits.data[i+1]*.64+bits.data[i+2]*.11
      bits.data[i]=bits.data[i+1]=bits.data[i+2]=v
    }
    ctx.putImageData(bits,0,0)
  }
  return {feet,scale}
}

export function section(canvas,p){
  const ctx=canvas.getContext('2d')
  ctx.setTransform(2,0,0,2,0,0)
  ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,275,86)
  ctx.fillStyle='#233f38';ctx.font='600 11px DM,sans-serif'
  ctx.fillText('High lane  +10 ft',10,16);ctx.fillText('Street  0 ft',202,79)
  ctx.beginPath();ctx.moveTo(11,28);ctx.lineTo(105,28)
  for(let i=0;i<10;i++){
    ctx.lineTo(105+6*(i+1),28+i*3.5)
    ctx.lineTo(105+6*(i+1),28+(i+1)*3.5)
  }
  ctx.lineTo(264,63);ctx.lineWidth=2;ctx.strokeStyle='#173c37';ctx.stroke()
  ctx.beginPath();ctx.moveTo(71,22);ctx.lineTo(166,22);ctx.lineTo(187,30);ctx.lineTo(187,63)
  ctx.strokeStyle='#99643a';ctx.stroke()
  const fraction=Math.max(0,Math.min(1,p.y/10))
  ctx.beginPath();ctx.arc(167-65*fraction,56-35*fraction,4.6,0,2*Math.PI)
  ctx.fillStyle='#ad4223';ctx.fill()
  ctx.fillText('You  '+p.y.toFixed(1)+' ft',10,60)
}

// A vertical slice through the sample. The surface hit comes from the same
// geometry as the shadow pass. This explains the path independent of weather.
export function lightSection(canvas,rooms,trial,sunOff){
  const ctx=canvas.getContext('2d')
  const {sample:s,awning:a,aperture:w,shutter}=rooms
  const X=z=>100+(z-w.z)*13,Y=y=>138-y*10
  const pane=Math.abs(s.x-w.x)<w.width/2
  const dark='#193c37',gold='#a4510f',wood='#895132',paper='#fffaf0'
  ctx.setTransform(2,0,0,2,0,0)
  ctx.fillStyle=paper;ctx.fillRect(0,0,280,158)
  ctx.fillStyle='#daebe7';ctx.fillRect(X(w.z),0,280-X(w.z),Y(0))
  ctx.fillStyle=dark
  ctx.fillRect(0,Y(0),280,2)
  ctx.fillRect(19,Y(10),X(w.z)-16,5)
  const box=(x,y,width,height,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,width,height)}
  box(X(w.z)-3,Y(10),6,Y(w.y+w.height)-Y(10),dark)
  box(X(w.z)-3,Y(w.y),6,Y(0)-Y(w.y),dark)
  if(shutter||!pane)box(X(w.z)-3,Y(w.y+w.height),6,w.height*10,pane?wood:dark)
  if(s.x>a.x0&&s.x<a.x1)box(X(a.z0),Y(a.y)-2,X(a.z1)-X(a.z0),5,'#176962')
  box(X(s.z)-13,Y(s.y),26,4,wood)
  for(const dx of [-11,8])box(X(s.z)+dx,Y(s.y)+4,3,s.y*10-4,wood)
  const pt=trial.solar?.point
  const y=s.y+.08,z=s.z
  const hit=pt&&pt[1]<=13.5
  const ex=hit?X(pt[2]):X(z),ey=hit?Y(pt[1]):Y(y)
  if(sunOff)ctx.globalAlpha=.15
  ctx.strokeStyle=gold;ctx.lineWidth=2.2;ctx.beginPath()
  ctx.moveTo(X(z+(12.6-y)/2),Y(12.6));ctx.lineTo(ex,ey);ctx.stroke()
  ctx.fillStyle=gold;ctx.beginPath();ctx.arc(ex,ey,4.1,0,Math.PI*2);ctx.fill()
  if(hit){
    ctx.lineWidth=1.3;ctx.setLineDash([3,4]);ctx.beginPath()
    ctx.moveTo(ex,ey);ctx.lineTo(X(z),Y(y));ctx.stroke();ctx.setLineDash([])
  }
  ctx.globalAlpha=1
  ctx.fillStyle=dark;ctx.font='bold 11px DM, sans-serif'
  ctx.fillText('Shop',13,27);ctx.fillText('Sun',184,17)
  ctx.fillText(pane?(shutter?'Shut':'Sash'):'Wall',12,81)
  ctx.fillText('Copper',12,110)
  ctx.fillText('Street',207,129)
  ctx.fillText(a.deployed&&pane?'Awning out':'',190,61)
  ctx.fillText(sunOff?'Direct sun off':trial.sun?'Clear to sample':'Blocked before sample',13,153)
  ctx.fillText('Slice at x = '+s.x+' ft',178,153)
}
