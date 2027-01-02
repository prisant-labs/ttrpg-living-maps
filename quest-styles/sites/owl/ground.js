// All positions in feet, east and south from NW. Heights above court datum.
const Ground=(()=>{
const site='owl-1', rad=Math.PI/180
function rng(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const heading=(a,b)=>(Math.atan2(b[0]-a[0],a[1]-b[1])/rad+360)%360
function height(x,y){
 const t=Math.min(1,Math.max(0,(y-84)/19))
 return t*t*(3-2*t)*(6.5+2*Math.cos((x-60)*.07))
}
const walls=[ [15,18,45,18],[58,13,95,13],[102,13,115,13],[115,13,115,42],[115,56,115,79],[106,82.5,117,82.5],[70,82.5,89,82.5],[42,82.5,59,82.5],[12,82.5,24,82.5],[14,61,14,82],[12,19,12,43] ]
const trees=[[6,10,13],[19,7,10],[51,5,10],[121,8,14],[126,40,10],[6,69,12],[124,73,13],[9,94,10],[114,97,9],[79,6,6],[7,31,6],[110,26,6],[22,72,5],[70,21,4]]
const tower=[87.5,32.5],ridge=[62.5,102.5,340],west=[32.5,82.5],east=[97.5,82.5]
const base={tentX:37.5,tentY:37.5,wellX:57.5,wellY:62.5}
const limits={tentX:[32.5,42.5],tentY:[32.5,37.5],wellX:[52.5,62.5],wellY:[62.5,67.5]}
function valid(p){return !!p&&Object.keys(p).length===4&&Object.entries(limits).every(([k,[a,b]])=>Number.isFinite(p[k])&&p[k]>=a&&p[k]<=b&&(p[k]-a)%5===0)}
function survey(p){
 if(!valid(p))throw Error('Invalid footprint')
 const tent=[p.tentX,p.tentY],well=[p.wellX,p.wellY]
 const face=(a,b)=>[...a,heading(a,b)]
 const stops={owl:[...ridge],ridge:[...ridge],west:face(west,[tent[0]+11,36]),east:face(east,[62,35]),
 well:face([well[0],well[1]+10],well),tent:face([tent[0],tent[1]+20],tent),
 'tower-shell':face([87.5,62.5],tower),back:[62.5,77.5,180],side:[tent[0]-15,tent[1],90]}
 const paths=[[[62,110],ridge,west,[32,62],[tent[0],tent[1]+10]],[ridge,east,[96,69],[87.5,55],[87.5,48]],
 [west,[well[0]-7,well[1]+7],[67,69],east],[[0,53],[20,56],[well[0]-7,well[1]], [71,57],[110,50],[130,48]],
 [[52,0],[53,18],[61,39],[64,53],[well[0]+7,well[1]]]]
 function obstruction(a,pad=1.1){
  const [x,y]=a
  if(x<pad||x>130-pad||y<pad||y>110-pad)return 'edge'
  if(Math.abs(x-tent[0])<10+pad&&Math.abs(y-tent[1])<10+pad)return 'canvas'
  if(dist(a,tower)<16.5+pad)return 'masonry'
  if(dist(a,well)<4+pad)return 'lip'
  if(trees.some(t=>dist(a,t)<pad+.6))return 'trunk'
  if(walls.some(([i,j,k,l])=>dist(a,[Math.max(i,Math.min(x,k)),Math.max(j,Math.min(y,l))])<1.5+pad))return 'wall'
  return ''
 }
 const trigger=a=>dist(a,tower)<=24?'tower-shell':Math.hypot(...tent.map((t,i)=>Math.max(0,Math.abs(a[i]-t)-10)))<=8?'tent':''
 const actors=Array.from({length:12},(_,i)=>[67.5+5*(i%6)+(i%6>=3?15:0),52.5+5*Math.floor(i/6)])
 const reserve=actors.slice(0,9).map((_,i)=>[82.5+i%3*5,27.5+5*Math.floor(i/3)])
 reserve.push([77.5,32.5],[97.5,32.5],[87.5,22.5])
 return {tent,well,tower,stops,paths,obstruction,trigger,actors,reserve,speaker:[tent[0]+5,tent[1]+12.5],scout:[well[0]-5,well[1]+5]}
}
const fresh=()=>({pos:[...ridge],pitch:-8,orbit:0,zoom:1,approach:'',talk:false,contact:false,loss:0,water:false,odor:false,inside:false,mark:false,scout:false,tor:'unasked',name:'unasked',report:'open',answer:false,note:''})
function validVisit(v,g){
 const options={approach:['','tent','tower-shell'],report:['open','witness','purpose'],tor:['unasked','asked','done'],name:['unasked','asked','done','spent']}
 return v&&Object.keys(v).length===Object.keys(fresh()).length&&Object.entries(fresh()).every(([k,d])=>typeof v[k]===typeof d)&&
 Object.entries(options).every(([k,arr])=>arr.includes(v[k]))&&v.note.length<=1500&&
 Array.isArray(v.pos)&&v.pos.length===3&&v.pos.every(Number.isFinite)&&!g.obstruction(v.pos)&&v.pos[2]>=0&&v.pos[2]<360&&
 v.pitch>=-65&&v.pitch<=50&&v.zoom>=.65&&v.zoom<=2&&Number.isFinite(v.orbit)&&Math.abs(v.orbit)<=360&&
 Number.isInteger(v.loss)&&v.loss>=0&&v.loss<=12&&(v.approach||(!v.loss&&!v.inside))&&
 (!v.answer||v.name==='done'||v.tor==='done')&&(v.contact||!(v.talk||v.mark||v.approach||v.tor!=='unasked'||v.name!=='unasked'))
}
const living=v=>v.approach?12-v.loss:0
function close(v,where){
 if(!v.approach&&['tower-shell','tent'].includes(where)){v.approach=where;v.contact=true}
}
return {site,rad,rng,dist,heading,height,walls,trees,base,limits,survey,valid,validVisit,fresh,living,close}
})()
globalThis.Ground=Ground
