import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const read = path => readFileSync(path,'utf8')
const out = '_output/ravine'
mkdirSync(out,{recursive:true})
const fonts = ['dm-sans','eb-garamond'].map((name,i) => {
  const path = 'node_modules/@fontsource-variable/'+name+'/files/'+name+'-latin-wght-normal.woff2'
  const data = readFileSync(path).toString('base64')
  return '@font-face{font-family:'+(i?'EB':'DM')+';font-weight:100 900;src:url(data:font/woff2;base64,'+data+')}'
}).join('\n')

const result = await build({
  loader:{'.html':'text'},
  entryPoints:['studio/ravine.mjs'], bundle:true, write:false,
  minify:true, format:'iife', legalComments:'none'
})
const script = result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script').replaceAll('</script','<\\/script')
const html = read('studio/ravine.html')
  .replace('/*fonts*/',()=>fonts)
  .replace('/*sheet*/',()=>read('studio/ravine.css'))
  .replace('/*script*/',()=>script)
  .split('\n').map(line=>line.trimEnd().replace(/^[ \t]+/,v=>v.replaceAll('\t','    '))).join('\n')
const licenses=['three','@fontsource-variable/dm-sans','@fontsource-variable/eb-garamond']
  .map(lib=>lib+'\n'+read('node_modules/'+lib+'/LICENSE').trimEnd())
  .join('\n\n').replace(/[ \t]+$/gm,'')
writeFileSync(out+'/index.html',html)
writeFileSync(out+'/notices.txt',licenses+'\n')
console.log('Built '+out+'/index.html')
