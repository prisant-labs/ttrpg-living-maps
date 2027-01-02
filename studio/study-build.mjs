import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {preview} from '../engine/settlements/detail-edition.mjs'
import {ashbell,dry} from '../examples/settlements.mjs'

const read=p=>readFileSync(p,'utf8')
const out='_output/study'
mkdirSync(out,{recursive:true})
const surveys=[ashbell(),dry(),...['trindle-chalk','port-settlement'].map(n=>JSON.parse(read('examples/'+n+'.json')))]
if(process.argv[2])surveys.unshift(JSON.parse(read(process.argv[2])))
const studies=surveys.map(preview)
const fonts=['dm-sans','eb-garamond'].map((name,i)=>{
  const file='node_modules/@fontsource-variable/'+name+'/files/'+name+'-latin-wght-normal.woff2'
  return '@font-face{font-family:'+(i?'EB':'DM')+';font-weight:100 900;src:url(data:font/woff2;base64,'+readFileSync(file).toString('base64')+')}'
}).join('\n')
const js=await build({entryPoints:['studio/study.mjs'],bundle:true,write:false,format:'iife',
  define:{STUDIES:JSON.stringify(studies),LINKS:JSON.stringify(process.argv[3]?JSON.parse(read(process.argv[3])):{})},minify:true,legalComments:'none'})
const html=read('studio/study.html').replace('/*fonts*/',()=>fonts)
  .replace('/*styles*/',()=>read('studio/study.css'))
  .replace('/*script*/',()=>js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
writeFileSync(out+'/index.html',html)
const notices=['three','@fontsource-variable/dm-sans','@fontsource-variable/eb-garamond']
  .map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE').trim()).join('\n\n')
writeFileSync(out+'/notices.txt',notices.replace(/[ \t]+$/gm,'')+'\n\n'+read('docs/DETAIL-LIGHT.md'))
console.log('Built',studies.length,'offline settlement studies')
