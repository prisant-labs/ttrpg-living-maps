import {checkLandscape} from './landscape-model.mjs'

// Cross the same carved triangles as the walking surface. Each edge is
// evaluated uphill in both adjacent faces so their endpoints agree exactly.
function crossing(low,high,y){
  if(high.y===y)return {x:high.x,y,z:high.z}
  const t=(y-low.y)/(high.y-low.y)
  return {x:low.x+(high.x-low.x)*t,y,z:low.z+(high.z-low.z)*t}
}

// One metre between strokes, with a heavier index every five metres.
// These drawing marks never contribute terrain, route or support data.
export function contours(world,land){
  if(!land||!world||typeof world!=='object')throw new TypeError('Missing landscape for contours')
  checkLandscape(land,world)
  const {faces}=land.terrain
  if(!Array.isArray(faces)||faces.length>50000)throw new RangeError('Invalid contour mesh')
  const strokes=[],ridges=new Set()
  let budget=50000
  for(const face of faces){
    if(!Array.isArray(face)||face.length!==3||!face.every(p=>p&&
      [p.x,p.y,p.z].every(v=>Number.isFinite(v)&&Math.abs(v)<Number.MAX_SAFE_INTEGER)))
      throw new TypeError('Invalid contour face')
    const [lo,mid,hi]=[...face].sort((a,b)=>a.y-b.y)
    // Count levels in (lo, hi]. Horizontal faces emit no internal edges.
    budget-=Math.floor(hi.y)-Math.floor(lo.y)
    if(budget<0)throw new RangeError('Exceeded contour budget')
    for(let y=Math.floor(lo.y)+1;y<=hi.y;y++){
      if(y===hi.y){
        if(mid.y!==y)continue // only touches a summit
        const key=Math.min(mid.id,hi.id)+':'+Math.max(mid.id,hi.id)
        if(ridges.has(key))continue
        ridges.add(key)
      }
      const a=y<=mid.y?crossing(lo,mid,y):crossing(mid,hi,y)
      const b=crossing(lo,hi,y)
      if(a.x!==b.x||a.z!==b.z)strokes.push({a,b,major:y%5===0})
    }
  }
  return strokes
}
