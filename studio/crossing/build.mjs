import {build} from 'esbuild'
import {buildRainwardLite} from './lite.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {buildPorchPack} from '../../engine/settlements/porch/pack.mjs'
import {angledHall} from '../../examples/angled-hall.mjs'
import {shallowHall} from '../../examples/shallow-hall.mjs'
import {roomLayout} from '../../engine/settlements/detail-walk-layout.mjs'
import {validate} from '../../engine/settlements/model.mjs'
import {floorAtlasHTML} from '../floor-atlas.mjs'

import {inspectRoute} from '../../engine/settlements/clearance-route.mjs'
const pack=await buildPorchPack()
const worlds=[angledHall(),validate(JSON.parse(read('examples/trindle-chalk.json')))]
const choices=worlds.map((world,i)=>{
 const station=i?'loomDoor':'hall-south',site=world.sites.find(s=>s.doors.includes(station))
 const anchor=world.nodes.find(n=>n.id===station)
 const layout=roomLayout(site,world.nodes),door=layout.doors.find(d=>d.id===station)
 const edge=kind=>world.edges.find(e=>[e.a,e.b].includes(station)&&e.kind===kind)
 if(door.side!==0||!layout.stair)throw Error('Changed example entrance')
 const pin=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
 const passage={station,angle:site.angle,outside:pin({anchor,approach:edge('street')}),
  inside:pin({door,layout,entry:edge('room')})}
 return {name:i?'Trindle Chalk':'Ashbell Vale',site,anchor,door,width:edge('room').width,
  entry:edge('room').id,approachWidth:edge('street').width,layout,world,passage,target:i?'loom':'hall'}
})
const out='_output/rainward/'
mkdirSync(out,{recursive:true})
const js=(await build({entryPoints:['studio/crossing/main.mjs'],bundle:true,write:false,minify:true,
 legalComments:'inline',define:{WORLDS:JSON.stringify(choices),PORCH:JSON.stringify(pack)}})).outputFiles[0].text
const html=read('studio/crossing/index.html','utf8').replace('/*LAB*/',()=>js.replaceAll(/<\/script/gi,'<\\/script'))
const notices=['node_modules/three/LICENSE','assets/porch/README.md','assets/porch-rock/README.md',
 'assets/study-optics/NOTICE.txt','docs/DETAIL-LIGHT.md'].map(p=>read(p,'utf8')).join('\n\n')
if(/files\.sharetextures|3D_stone_5|threshold-scan\/README/i.test(html+notices)) throw Error('Held source in output')
const files={'index.html':html,'notices.txt':notices}
files['lite.html']=await buildRainwardLite(choices)
const small=shallowHall()
files['shallow-hall.html']=floorAtlasHTML(small.world,{measured:small.measured})
for(const c of choices){
 const avoid=c.world.water.length?['low']:[]
 const result=inspectRoute(c.world,c.target,{avoid})
 files[c.world.id+'.html']=floorAtlasHTML(c.world,{target:c.target,avoid,hold:!result.ok})
}
const sums={}
for(const [name,bytes] of Object.entries(files)){
 write(out+name,bytes)
 sums[name]=createHash('sha256').update(bytes).digest('hex')
}
write(out+'hashes.json',JSON.stringify(sums,null,2)+'\n')
console.log('Built two Rainward examples',Buffer.byteLength(html),'bytes')
