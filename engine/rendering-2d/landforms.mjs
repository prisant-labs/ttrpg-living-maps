import { barAt } from '../geography/terrain.mjs'
import { rng } from '../generation/random.mjs'

// Draw over the channel washes and below paths, tree crowns and roofs.
export function landforms(w,{line,fill}) {
  const grain=rng(w.seed+'/reedbeds')
  for(const bar of w.river.islands??[]){
    const outline=(scale)=>{
      const a=[],b=[]
      for(let z=bar.z;z<=bar.end;z++){
        const {x,radius}=barAt(bar,z)
        a.push([x-radius*scale,z])
        b.push([x+radius*scale,z])
      }
      return a.concat(b.reverse())
    }
    const strip=outline(1)
    line(strip,'#e0e9b6',2.5)
    fill(strip,'#d9c57c','#635533',.76)
    fill(outline(.85),'#a4ad54','#7b743c',.45)
    fill(outline(.58),'#909c4d')
    for(let i=0;i<127;i++){
      const z=grain.range(bar.z+5,bar.end-3)
      const q=barAt(bar,z),x=q.x+grain.range(-.88,.88)*q.radius
      const h=grain.range(1,3)
      line([[x-.8,z-h],[x,z],[x+.96,z-h*.8]],i%3?'#656a30':'#efe6a8',.41)
    }
  }
}
