// New paper projections. Player branch is given witnessed features only.
function noise(seed=2027){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function chart(c,g,opt){
  const {watch,rocks}=g,{ridge,mouth,wall}=Tor,r=noise()
  const cut=opt.cut, zoom=opt.zoom
  c.width=zoom?1440:1760;c.height=zoom?1120:960
  const p=c.getContext('2d')
  p.scale(zoom?16:8,zoom?16:8)
  if(zoom)p.translate(-130,-25)
  const line=(points,col,w=.3,fill='')=>{
    p.beginPath()
    points.forEach(([x,y])=>p.lineTo(x,y))
    if(fill){p.closePath();p.fillStyle=fill;p.fill()}
    if(col){p.strokeStyle=col;p.lineWidth=w;p.stroke()}
  }
  const oval=(x,y,a,b,color)=>{
    p.beginPath();p.ellipse(x,y,a,b,0,0,Math.PI*2);p.fillStyle=color;p.fill()
  }
  const text=(t,x,y,size,color='#233e38',bg='')=>{
    p.font='bold '+size+'px Georgia';p.textAlign='center';p.textBaseline='middle'
    if(bg){p.fillStyle=bg;const w=p.measureText(t).width+size;p.fillRect(x-w/2,y-size*.7,w,size*1.38)}
    p.fillStyle=color;p.fillText(t,x,y)
  }
  const land=p.createLinearGradient(0,0,0,120)
  for(const [v,col] of [[0,'#749078'],[.29,'#c2c397'],[.54,'#eed5a3'],[.76,'#c7c79b'],[1,'#749281']])land.addColorStop(v,col)
  p.fillStyle=land;p.fillRect(0,0,220,120)
  for(let i=0;i<3400;i++){
    const x=r()*170,y=r()*120
    oval(x,y,r()*3+.1,r()*1.2,r()>.45?'#fceacc24':'#55683a13')
  }
  for(let i=0;i<24;i++){
    const pts=[]
    for(let y=-1;y<=121;y+=2)pts.push([i*5+4*Math.sin(y*.09+i*.2)+.003*(y-60)**2,y])
    line(pts,'#64503747',i%5?.13:.31)
  }
  for(const sign of [-1,1])for(let j=0;j<7;j++){
    const pts=[]
    for(let x=-1;x<176;x++)pts.push([x,60+sign*(39+3*j+5*Math.sin(x*.08+j*.2)+2*Math.cos(x*.28)+r())])
    line(pts,'#283d386b',.18)
  }
  function stone(x,y,w,h){
    const pts=Array.from({length:9},(_,i)=>[x+Math.cos(i*.698)*w*(1-r()*.17),y+Math.sin(i*.698)*h*(1-r()*.18)])
    oval(x+w*.22,y+h*.42,w,h,'#3c3c3870')
    line(pts,'#354543',.3,'#778080')
    const top=pts.map(([u,v])=>[x+(u-x)*.71-w*.19,y+(v-y)*.72-h*.27])
    for(let j=0;j<9;j++)line([pts[j],top[j],top[(j+1)%9],pts[(j+1)%9]],'#374546',.11,['#776e65','#48545a','#53595b','#969181'][j%4])
    line(top,'#343f3f',.18,'#e4cc9d')
    line([top[6],top[7],[x+.1,y],top[2]],'#866f54',.2)
  }
  for(let i=0;i<125;i++){
    const x=r()*160,y=r()*14+(i%2?105:1),a=r()*1.8+1
    oval(x+.7,y+1,a,a,'#193d3645')
    const pts=Array.from({length:16},(_,j)=>[x+Math.sin(j*.3927)*a*(j%2?.54:1),y+Math.cos(j*.3927)*a*(j%2?.54:1)])
    line(pts,'#274e42',.12,i%3?'#356453':'#56805b')
    oval(x-.35,y-.45,.31,.35,'#e1c37a')
  }
  for(const a of rocks)stone(...a)
  line([[170,0],[220,0],[220,120],[170,120]],null,0,'#3f5050')
  for(let x=216;x>=169;x-=9)for(let y=0;y<126;y+=10)stone(x+3*r(),y+4*r(),6+r()*4,6+r()*4)
  if(cut){
    line(wall,'#2b3337',1.4,'#edd2a0')
    line([[163,55],[180,55],[180,70],[163,70]],null,0,'#e8ce99')
    for(const y of [55,70])line([[170,y],[180,y]],'#343537',1)
    if(opt.furnish)for(const [x,y] of Tor.spots)line([[x-1.4,y-2],[x+1.4,y-2],[x+1.4,y+2],[x-1.4,y+2]],'#957455',.19,'#cab680')
    oval(197.5,67.5,2.1,2.1,'#64564a');oval(197.5,67.5,1.4,1.4,'#d36532')
  }else{
    line([[170,55],[176,56],[176,69],[170,70]],'#363a38',.45,'#252f32')
    for(let i=0;i<21;i++)oval(174+i*.64,63+i*.51,1+i*.16,.9+i*.13,'#fff4d83a')
  }
  if(opt.grid){
    for(let i=0;i<=220;i+=5){
      line([[i,0],[i,120]],'#2a353559',i%25?.105:.22)
      if(i<=120)line([[0,i],[220,i]],'#2a353559',i%25?.105:.22)
    }
  }
  if(opt.rays){
    p.setLineDash([1.6,1])
    line([ridge,Tor.lee,[115,87],mouth],'#355e56',.5)
    line([ridge,mouth,watch],'#933925',.56)
    p.setLineDash([])
    text('150 ft   ·   30 cells',88,62.5,3.3,'#803221','#fff0cd')
    text('60 ft',147,(watch[1]+62.5)/2,3.1,'#803221','#fff0cd')
  }
  if(opt.labels){
    const label=(name,x,y,size=3.4)=>text(name,x,y,size,'#fff4ce','#203939')
    label('Ridge',22.5,54);label('Lee',66,98)
    label('Boulder',watch[0],watch[1]-15,3.2)
    label('Mouth',155,74,3.2)
    if(cut)label('Shelter',197.5,30,zoom?2.3:3.3)
    oval(...ridge,1.2,1.2,'#8a341f');oval(...mouth,1,1,'#8a341f')
    if(!zoom){
      line([[10,10],[6,23],[10,20],[14,23]],'#1b3735',.4,'#fff1c9')
      line([[10,10],[10,20],[14,23]],null,0,'#1b3735')
      label('N',10,6)
    }
  }
  for(const [name,x,y] of opt.tokens||[]){
    const radius=name==='G'?4.65:2.32
    oval(x,y,radius,radius,'#fff4dc');oval(x,y,radius-.3,radius-.3,name==='W'?'#913519':'#3c3936')
    text(name,x,y+.1,radius*1.26,'#fff4dc')
  }
  if(opt.block)line([[172.5,55],[172.5,70]],'#9d351b',1.6)
  if(opt.chest)line([[210,68],[214,68],[214,71],[210,71]],'#371e13',.35,'#975d31')
  if(opt.pos){
    const [x,y,b]=opt.pos
    p.save();p.translate(x,y);p.rotate(b*Tor.D)
    line([[0,-4],[-2.6,2.6],[0,1.6],[2.6,2.6]],'#fff9d3',.6,'#067375');p.restore()
  }
  const X=zoom?136:12,Y=zoom?89:114
  for(let i=0;i<4;i++){p.fillStyle=i%2?'#f3dfb7':'#1b3c3c';p.fillRect(X+i*5,Y,5,1)}
  text('20 ft',X+10,Y-2.7,zoom?1.9:3,'#183632','#f8eace')
  p.strokeStyle='#333934';p.lineWidth=.8;p.strokeRect(zoom?130:0,zoom?25:0,zoom?90:220,zoom?70:120)
}
