// Editable tor-1 proposal. x east, y south, elevation up. Separate relative landmark frame.
const Tor = (() => {
  const D=Math.PI/180, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const ridge=[22.5,62.5], mouth=[172.5,62.5], screen=[78,82], lee=[66,92]
  const wall=[[170,55],[180,55],[180,45],[190,35],[205,35],[215,45],[215,80],[205,90],[190,90],[180,80],[180,70],[170,70]]
  const spots=[[187.5,52.5],[197.5,42.5],[207.5,47.5],[187.5,77.5],[197.5,82.5],[207.5,77.5]]
  const floor=(x,y)=>Math.max(0,Math.min(17, (110-x)*.19)) + (x<166? Math.max(0,Math.abs(y-61)-41)*.48 : 0)
  function project(angle=30){
    if(![20,25,30,35].includes(angle))throw Error("Choose a marked angle")
    const watch=[mouth[0]-60*Math.cos(angle*D),mouth[1]-60*Math.sin(angle*D)]
    return {angle,watch,rocks:[[...screen,10,7,11],[watch[0],watch[1]-7,6,5,8],[38,37,7,5,9],[136,93,7,6,5],[52,106,5,4,5],[156,18,7,5,12]],
      stops:{
        tor:[0,62.5,90],crag:[73,62.5,90],ravine:[...ridge,90],
        lee:[...lee,49],sentry:[watch[0]-10,watch[1]+2,108],
        mouth:[160,62.5,90],'orc-camp':[182.5,62.5,90],exit:[190,62.5,270]
      }}
  }
  function inside(x,y){
    let ok=false
    wall.forEach(([a,b],i)=>{
      const [c,d]=wall[(i+1)%wall.length]
      if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)ok=!ok
    })
    return ok
  }
  function passable(g,x,y,blocked=false){
    return x>=1&&y>=1&&y<=119&&(x<170||inside(x,y))&&!(blocked&&x>=170&&x<175)&&
      !g.rocks.some(([a,b,w,h])=>((x-a)/(w+1))**2+((y-b)/(h+1))**2<=1)
  }
  function clear(g,a,b){
    const n=Math.ceil(dist(a,b)*2)
    for(let i=0;i<=n;i++){
      const t=i/n,x=a[0]*(1-t)+b[0]*t,y=a[1]*(1-t)+b[1]*t
      const z=(floor(...a)+5)*(1-t)+(floor(...b)+5)*t
      if(floor(x,y)>=z||g.rocks.some(([u,v,w,h,H])=>((x-u)/w)**2+((y-v)/h)**2<=1 && floor(u,v)+H>z))return false
    }
    return true
  }
  const initial=()=>({hours:0,found:false,sight:false,seen:false,observed:0,interior:false,watch:'post',warned:false,blocked:false,fallen:false,
    fled:false,gog:'here',scout:'home',loot:false,harbin:'none',kost:'none',trail:false,note:''})
  function move(s,event,angle=30){
    const t={...s}
    switch(event){
      case 'miss': case 'find': if(s.found)return s
        t.hours++; t.found=event==='find';break
      case 'sight': if(!s.found||s.sight)return s
        t.sight=true;t.seen=s.watch==='post';t.observed=angle;break
      case 'inside': if(!s.sight||s.blocked)return s
        t.interior=true;break
      case 'run': if(s.watch!=='post'||s.fled)return s
        t.watch='lane';break
      case 'stop': if(!['post','lane'].includes(s.watch))return s
        t.watch='stopped';break
      case 'warn': if(s.blocked||s.watch!=='lane'||s.fled)return s
        t.watch='inside';t.warned=true;break
      case 'block': t.blocked=!s.blocked;break
      case 'lose': if(s.fallen)return s
        t.fallen=true;break
      case 'leave': if(!s.fallen||s.blocked||s.fled)return s
        t.fled=true
        if(s.watch!=='stopped')t.watch='gone'
        break
      case 'patrol': if(s.scout!=='home'||s.fled||s.blocked)return s
        t.scout='away';break
      case 'return': if(s.scout!=='away'||s.blocked||s.fled)return s
        t.scout='home';break
      case 'loot':t.loot=!s.loot;break
      case 'trail':t.trail=!s.trail;break
      default:return s
    }
    return t
  }
  function cast(g,s){
    const out=[]
    if(!s.fled){
      if(s.watch==='post')out.push(['W',...g.watch])
      if(s.watch==='lane')out.push(['W',...g.watch.map((v,i)=>(v+mouth[i])/2)])
      if(s.watch==='inside')out.push(['W',182.5,67.5])
      spots.forEach((p,i)=>{if(i||s.scout==='home')out.push(['S',...p])})
    }
    if(!s.fallen)out.push(['B',207.5,62.5])
    if(s.gog!=='down')out.push(['G',195,55])
    return out
  }
  function valid(s){
    const base=initial()
    return !!s&&Object.keys(s).length===Object.keys(base).length&&Object.keys(base).every(k=>typeof s[k]===typeof base[k])&&
      Number.isSafeInteger(s.hours)&&s.hours>=0&&(!s.found||s.hours>0)&&(!s.sight||s.found)&&(!s.seen||s.sight)&&(!s.interior||s.sight)&&
      (s.sight?[20,25,30,35].includes(s.observed):s.observed===0)&&
      ['post','lane','stopped','inside','gone'].includes(s.watch)&&(!s.fled||s.fallen&&['gone','stopped'].includes(s.watch))&&
      (!s.warned||['inside','gone'].includes(s.watch))&&(s.watch!=='inside'||s.warned)&&(s.watch!=='gone'||s.fled)&&
      ['here','fighting','down'].includes(s.gog)&&['home','away'].includes(s.scout)&&
      [s.harbin,s.kost].every(x=>['none','heard','reported'].includes(x))&&s.note.length<=1200
  }
  return {D,dist,ridge,mouth,screen,lee,wall,spots,floor,project,inside,passable,clear,initial,move,cast,valid}
})()
if(typeof module!=='undefined')module.exports=Tor
