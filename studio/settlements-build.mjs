import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {ashbell,dry} from '../examples/settlements.mjs'
import {save,open} from '../engine/settlements/model.mjs'

const read=p=>readFileSync(p,'utf8')
const out='_output/settlements'
mkdirSync(out,{recursive:true})
const worlds=[open(read('examples/port-settlement.json')),ashbell(),dry()]
for (const world of worlds) writeFileSync(out+'/'+world.id+'.json', save(world)+'\n')
const fonts=['dm-sans','eb-garamond'].map((name,i)=>{
  const file='node_modules/@fontsource-variable/'+name+'/files/'+name+'-latin-wght-normal.woff2'
  return '@font-face{font-family:'+(i?'EB':'DM')+';font-weight:100 900;src:url(data:font/woff2;base64,'+readFileSync(file).toString('base64')+')}'
}).join('\n')
const js=await build({entryPoints:['studio/settlements.mjs'],bundle:true,write:false,format:'iife',
  define:{SURVEYS:JSON.stringify(worlds)},minify:true,legalComments:'none'})
const html=read('studio/settlements.html').replace('/*fonts*/',()=>fonts)
  .replace('/*styles*/',()=>read('studio/settlements.css'))
  .replace('/*script*/',()=>js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
writeFileSync(out+'/index.html',html)
const notices=['three','@fontsource-variable/dm-sans','@fontsource-variable/eb-garamond']
  .map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE').trim()).join('\n\n')
writeFileSync(out+'/notices.txt',notices.replace(/[ \t]+$/gm,'')+'\n')
console.log('Built three shared settlements in '+out)
