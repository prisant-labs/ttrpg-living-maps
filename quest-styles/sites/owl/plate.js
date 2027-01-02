// Original ink plan and common ground texture. One unit = one foot.
const Ink=(()=>{
function paper(s=14){
 const c=document.createElement('canvas'); c.width=130*s;c.height=110*s
 const b=c.getContext('2d');b.scale(s,s);b.lineCap='round';b.lineJoin='round'
 function line(points,color,width=.16,fill){
  b.beginPath();for(const [x,y] of points)b.lineTo(x,y)
  if(fill){b.fillStyle=fill;b.closePath();b.fill()}
  if(color){b.strokeStyle=color;b.lineWidth=width;b.stroke()}
 }
 function dot(x,y,r,color,edge,w=.14,h=r){
  b.beginPath();b.ellipse(x,y,r,h,0,0,Math.PI*2);b.fillStyle=color;b.fill()
  if(edge){b.strokeStyle=edge;b.lineWidth=w;b.stroke()}
 }
 function shade(x,y,r,color){
  let grad=b.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,'transparent');dot(x,y,r,grad)
 }
 return {c,b,dot,line,shade}
}
function terrain(g){
 const p=paper(),{b,line,dot,shade}=p,r=Ground.rng(809)
 b.fillStyle='#a1935e';b.fillRect(0,0,130,110)
 for(let i=0;i<750;i++){
  const x=r()*130,y=r()*110
  shade(x,y,3+r()*14,Math.hypot(x-62,y-50)<40?'#ead19a66':r()<.55?'#364f3f88':'#e6b25c78')
 }
 for(const path of g.paths){
  for(let w=12;w>=5;w-=1)line(path,'#eacf9b35',w)
  for(let i=1;i<path.length;i++)for(let j=0;j<130;j++){
   let t=r(),[x,y]=path[i].map((v,k)=>v*t+path[i-1][k]*(1-t))
   dot(x+r()*8-4,y+r()*8-4,.3+r()*1.1,'#e8c59135')
  }
 }
 for(let i=0;i<42000;i++){
  const x=r()*130,y=r()*110,a=r()**3
  dot(x,y,.07+a*.25,i%2?'#67543140':'#fff0b847',null,0,.04+a*.11)
  if(i%14===0)line([[x-.2,y-.45],[x,y],[x+.3,y-.3]],'#494d2e50',.105)
 }
 for(const [a,d,x,y] of Ground.walls){
  line([[a,d],[x,y]],'#45372b33',5.7);line([[a,d],[x,y]],'#42372855',3.6)
 }
 for(const [x,y,size] of Ground.trees)shade(x,y,size,'#243424ed')
 for(const [x,y] of [g.well,g.tower,g.tent])shade(x,y,x===87.5?22:10,'#3e3129a1')
 return p.c
}
function draw(g,ground,visit=null,grid=true,labels=true,focus=''){
 const {c,b,dot,line,shade}=paper(),r=Ground.rng(587),ink='#33291f',ivory='#fff1ce'
 b.drawImage(ground,0,0,130,110)
 for(let j=0;j<9;j++){
  const pts=Array.from({length:131},(_,x)=>[x,87+j*2.6+Math.cos(x*.1+j*.23)*2+Math.sin(x*.25)*.8])
  line(pts,'#57382159',.105)
  for(let x=1;x<130;x+=2)line([pts[x],[x-.25,pts[x][1]-r()]],'#57382159',.09)
 }
 const stone=()=>['#d6bf9e','#c1b7a3','#b2a292','#ebd5ae','#b2a898'][Math.floor(r()*5)]
 function block(x,y,w,h,a){
  b.save();b.translate(x,y);b.rotate(a)
  line([[-w/2+.09,-h/2],[w/2,-h/2+.16],[w/2-.12,h/2],[-w/2,h/2-.15]],ink,.14,stone())
  line([[-w/2+.18,h/2-.25],[-w/2+.18,-h/2+.2],[w/2-.32,-h/2+.35]],ivory,.12)
  b.restore()
 }
 for(const [x,y,X,Y] of Ground.walls){
  const n=Math.round(Math.hypot(X-x,Y-y)/2.7)
  line([[x+1,y+1],[X+1,Y+1]],'#39282088',3.8)
  for(let i=0;i<n;i++){
   const a=x+(X-x)*(i+.5)/n,d=y+(Y-y)*(i+.5)/n
   for(let t=0;t<4;t++)block(a+r()*7-3.5,d+r()*7-3.5,.35+r(),.4+r(),r()*3)
   block(a,d,2.7,2.4,Math.atan2(Y-y,X-x)+r()*.15)
  }
 }
 function ring([x,y],s,n){
  dot(x+1,y+1,s+.35,'#30261caf');dot(x,y,s,'#302926',ink)
  for(let j=0;j<n;j++){
   let a=j*Math.PI*2/n,d=s*.88
   block(x+d*Math.cos(a),y+d*Math.sin(a),s*.27,5.55*s/n,a)
  }
 }
 ring(g.tower,16.5,34)
 b.fillStyle=ink;b.fillRect(84,44,7,5)
 for(let x of [82.6,92.4])block(x,46,2.6,4.5,0)
 let [u,v]=g.well
 ring(g.well,4,13)
 if(!visit||visit.water)dot(u,v,2.9,'#396668',ink)
 for(let x of [u-3.4,u+3.4])dot(x,v,.55,'#744227',ink)
 line([[u-4,v],[u+4,v]],ink,.65);line([[u-4,v-.1],[u+4,v-.1]],'#c28a51',.25)
 for(let i=-1;i<=1;i+=.32)line([[u+i,v-.44],[u+i,v+.44]],'#f2c488',.2)
 let [x,y]=g.tent
 b.save();b.translate(x,y)
 line([[-10,-10],[14,-7],[17,7],[12,12],[-9,11]],null,0,'#30251e80')
 for(let i=0;i<4;i++){
  b.rotate(Math.PI/2)
  for(let j=-10;j<10;j+=4)line([[j,10],[j+4,10],[(j+4)*.3,3],[j*.3,3]],'#74261d',.14,(j+10)%8===0?['#bd3921','#ff6533','#de4128','#a1261d'][i]:['#dea24c','#ffe8a1','#f8c978','#da9745'][i])
  line([[-10,10],[10,10],[3,3],[-3,3]],ink,.22)
  line([[-10,10],[-12,12]],ink,.14);dot(-12,12,.32,ink)
  line([[-3,3],[3,3],[0,0]],'#ffca58',.14,'#aa2720')
 }
 dot(0,0,.52,ivory,ink);b.restore()
 if(visit?.inside){
  b.save();b.translate(x,y)
  function rect(i,j,w,h,col){
   b.fillStyle=col;b.fillRect(i,j,w,h);b.strokeStyle=ink;b.lineWidth=.15;b.strokeRect(i,j,w,h)
  }
  rect(-9.1,-9.1,18.2,18.2,'#a77346')
  rect(-4,-3,8,11,'#8f3725');rect(-3.4,-2.4,6.8,9.8,'#ca7852')
  rect(-8,-5,3.8,8,'#53382b');rect(-7.7,-4.7,3.2,7.4,'#e7d5a7')
  rect(-7.6,-2.5,3,5,'#34605b');rect(-7.6,-4.4,3,1.4,ivory)
  rect(-3.6,-8,7.2,3.5,'#673e28');rect(-3,-7.4,2.2,2,ivory)
  dot(2,-7,.48,ink);rect(-1,-3.9,2.3,2.2,'#6a4528')
  rect(5,2,3,5,'#573024')
  for(let i of [2.5,6.1])rect(5,i,3,.38,'#c99e4f')
  for(let i of [-6,-3.5])dot(6.5,i,1.25,'#d7b272',ink)
  line([[-2.5,9.8],[2.5,9.8]],'#d9bd85',1.65)
  b.restore()
 }
 for(const [a,d,size] of Ground.trees){
  const s=size*.55
  shade(a+s*.48,d+s*.48,s*1.5,'#1d211c')
  let hue=r()<.45?18:37
  for(let i=0;i<170;i++){
   let t=r()*6.28,l=r()**.55*s,dx=Math.sin(t)*l,dy=Math.cos(t)*l
   dot(a+dx,d+dy,s*(.065+r()*.22),'hsl('+hue+' 71% '+(42+14*r()-18*(dx+dy)/s)+'%)','#5f291962',.08)
  }
  for(let i=0;i<50;i++)dot(a+r()*s*2-s,d+r()*s*2-s,.14,'#ffd27399')
 }
 if(grid){
  for(let i=0;i<=130;i+=5)line([[i,0],[i,110]],'#362e237d',.1)
  for(let i=0;i<=110;i+=5)line([[0,i],[130,i]],'#362e237d',.1)
 }
 function text(s,x,y,size=2.2,color=ivory){
  b.font='bold '+size+'px Georgia';b.textAlign='center';b.lineWidth=.6;b.strokeStyle=ink;b.strokeText(s,x,y);b.fillStyle=color;b.fillText(s,x,y)
 }
 line([[6,14],[8,5],[10,14],[8,12]],ivory,.17,ink);text('N',8,4)
 for(let i=0;i<4;i++){b.fillStyle=i%2?ivory:ink;b.fillRect(104+i*5,104,5,.85)}
 text('20 ft',114,102.6)
 if(!visit)return c
 if(labels){
  text('WATCHTOWER',87.5,33,2.5);text('PAVILION',x,y-12);text('WELL',u,v+7)
  text('WEST GAP',32.5,88);text('EAST GAP',97.5,88);text('LOW RIDGE',64,98)
  const point=focus==='tower-shell'?g.tower:g[focus]||g.stops[focus]
  if(point)dot(...point.slice(0,2),focus==='tower-shell'?17.6:focus==='tent'?15:6,'transparent','#ffee89',.33)
 }
 function pin([x,y],color,s){dot(x+.25,y+.45,2.1,'#201c1688');dot(x,y,1.9,color,ivory,.23);text(s,x,y+.73,2)}
 g.actors.slice(0,Ground.living(visit)).forEach((a,i)=>pin(a,visit.talk?'#21575a':'#90231d',visit.talk?'Ⅱ':String(i+1)))
 if(visit.contact)pin(g.speaker,'#7b2820','K')
 if(visit.scout)pin(g.scout,'#144456','S')
 const [a,d,h]=visit.pos;b.save();b.translate(a,d);b.rotate(h*Ground.rad)
 line([[0,-3.3],[2.2,2.1],[0,1],[-2.2,2.1]],ivory,.34,'#133e4c');b.restore()
 return c
}
return {terrain,draw}
})()
