// A detached study route within a south-facing two-storey hall. Coordinates
// are relative to the sill. Never use this to authorize a stored visit.
export function landingGuide(site,layout){
 const stair=layout.stair
 if(!stair||site.d<12||site.w<11||stair.w<1||stair.x<=2||stair.z!==0||
    !Number.isSafeInteger(stair.steps)||stair.steps<1||
    ![site.w,site.d,stair.y??0,stair.x,stair.w,stair.d,stair.h].every(Number.isFinite)||
    stair.d<=0||stair.h<=0||stair.x+stair.w/2>site.w/2)throw Error('Unsupported study stair')
 const {x,d,h}=stair
 const foot=(d-site.d)/2,head=foot-d
 if(foot> -3.5||head-1.55< -site.d||h!==3.35)throw Error('No clear landing')
 const path=[[0,0,-4],[0,0,-2.9],[x,0,-2.9],[x,0,foot],[x,h,head],[x,h,head-1.05],[x-2.3,h,head-1.05]]
 const lengths=path.slice(1).map((p,i)=>Math.hypot(...p.map((n,j)=>n-path[i][j])))
 const metres=lengths.reduce((a,b)=>a+b)
 function sample(f){
  if(!Number.isFinite(f)||f<0||f>1)throw RangeError('Outside study')
  let m=f*metres,i=0
  while(i<lengths.length-1&&m>lengths[i])m-=lengths[i++]
  const t=Math.min(1,m/lengths[i]),a=path[i],b=path[i+1]
  const [x,y,z]=a.map((v,j)=>v+(b[j]-v)*t)
  const ease=t*t*(3-2*t)
  const headings=[Math.PI,Math.PI*1.5,Math.PI*2,Math.PI*2,Math.PI*2,Math.PI*2.5,Math.PI*3]
  return {x,y,z,yaw:headings[i]+(headings[i+1]-headings[i])*ease,
   floor:y===0?'Hall':y===h?'Landing':'Stair',metres:f*metres}
 }
 return {path,metres,sample}
}
