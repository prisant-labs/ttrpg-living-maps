import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {verifyModule} from '../engine/settlements/modules.mjs'
import {validateSocket} from '../engine/settlements/threshold.mjs'
import {preview} from '../engine/settlements/detail-edition.mjs'
import {ashbell,dry} from '../examples/settlements.mjs'
import {angledHall} from '../examples/angled-hall.mjs'

const read=p=>readFileSync(p,'utf8')
const out='_output/study'
mkdirSync(out,{recursive:true})
const surveys=[ashbell(),dry(),...['trindle-chalk','port-settlement'].map(n=>JSON.parse(read('examples/'+n+'.json')))]
if(process.argv[2])surveys.unshift(JSON.parse(read(process.argv[2])))
const studies=[...surveys,angledHall()].map(preview)
const {revision,unit,up,exterior,frames,maps,stone,rights}=JSON.parse(read('assets/threshold/manifest.json'))
if(!rights?.webPreview||!rights?.offlineBundle||!rights?.redistribution)throw Error('Distribution hold')
const frame=frames.find(f=>f.width===2)
const bytes={}
for(const item of [frame.high,frame.low,frame.eave,...Object.values(maps)]){
  if(!/^[a-z0-9-]+\.(glb|png)$/.test(item.file))throw Error('Module path')
  const data=readFileSync('assets/threshold/'+item.file)
  if(createHash('sha256').update(data).digest('hex')!==item.sha256)throw Error('Changed '+item.file)
  if(item.file.endsWith('.glb'))await verifyModule(data,item)
  else if(data.length>250000||data.readUInt32BE(16)>1024||data.readUInt32BE(20)>1024)throw Error('Bake budget')
  bytes[item.file]=data.toString('base64')
}
const pack={revision,unit,up,exterior,frame,bytes,maps}
validateSocket(pack)
for(const [key,entry,dir] of [['crafted',stone,'threshold'],['scan',JSON.parse(read('assets/threshold-scan/entry.json')),'threshold-scan']]){
  const data=readFileSync('assets/'+dir+'/stone.glb')
  await verifyModule(data,entry)
  pack[key]={entry,data:data.toString('base64')}
}
for(const name of ['diff','rough','nor_gl','venice_sunset','overcast_soil_puresky'])
  pack[name]=readFileSync('assets/threshold-light/'+name+'.bin').toString('base64')
const fonts=['dm-sans','eb-garamond'].map((name,i)=>{
  const file='node_modules/@fontsource-variable/'+name+'/files/'+name+'-latin-wght-normal.woff2'
  return '@font-face{font-family:'+(i?'EB':'DM')+';font-weight:100 900;src:url(data:font/woff2;base64,'+readFileSync(file).toString('base64')+')}'
}).join('\n')
const js=await build({entryPoints:['studio/study.mjs'],bundle:true,write:false,format:'iife',
  define:{THRESHOLD:JSON.stringify(pack),STUDIES:JSON.stringify(studies),LINKS:JSON.stringify(process.argv[3]?JSON.parse(read(process.argv[3])):{})},minify:true,legalComments:'none'})
const html=read('studio/study.html').replace('/*fonts*/',()=>fonts)
  .replace('/*styles*/',()=>read('studio/study.css'))
  .replace('/*script*/',()=>js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
writeFileSync(out+'/index.html',html)
const notices=['three','@fontsource-variable/dm-sans','@fontsource-variable/eb-garamond']
  .map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE').trim()).join('\n\n')
writeFileSync(out+'/notices.txt',[notices.replace(/[ \t]+$/gm,''),read('docs/DETAIL-LIGHT.md'),
  ...['threshold','threshold-light','threshold-scan'].map(dir=>read('assets/'+dir+'/README.md'))].join('\n\n'))
console.log('Built',studies.length,'offline settlement studies')
