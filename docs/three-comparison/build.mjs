import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const out='_output/comparison',base='docs/three-comparison'
mkdirSync(out,{recursive:true})
const read=p=>readFileSync(p,'utf8')
const bundle=async entry=>(await build({entryPoints:[base+'/'+entry+'.mjs'],bundle:true,write:false,minify:true,legalComments:'none'})).outputFiles[0].text
if(process.argv[2]==='prepare'){
  writeFileSync(out+'/capture.js',await bundle('capture'))
  writeFileSync(out+'/capture.html','<!doctype html><meta charset="utf-8"><canvas></canvas><script src="capture.js"></script>')
}else{
  const frames=read(out+'/frames.json')
  const script='const plates='+frames+';'+await bundle('interactive')
  const page=read(base+'/index.tpl').replace('/*script*/',()=>script.replace(/<\/script/gi,'<\\/script'))
  const source='https://github.com/prisant-labs/ttrpg-living-maps/blob/cd5707ee19458df96d8b6c09a9d6bd622f049c47/'
  writeFileSync('docs/three-comparison.html',page.replaceAll('@@SRC@@',source+'engine/settlements/').replaceAll('@@TEST@@',source+'tests/'))
}
