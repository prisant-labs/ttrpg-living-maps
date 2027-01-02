// Input must be a reviewed, trusted Field source directory. Never run imported code.
import {build} from 'esbuild'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {bundle,verify,upgrade} from './presentation.mjs'

const read=f=>readFileSync(f,'utf8')
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
const must=(ok,msg)=>{if(!ok)throw new Error(msg)}
// Pin the two reviewed inventories. A descriptor alone cannot establish how a
// host saves state, supplies frames or gates a discovered route.
export function reviewedHost(root){
  return hash(join(root,'presentation.json'))==='97499f670f6912f7a0a8b41c465276efa20d132af1b173d2917491a753d36953' &&
    hash(join(root,'inventory.json'))==='910f617a5bdc7c947e6791a3d0e5c9027be5f36bc486d20fb5d01ab627dca2d4' &&
    hash(join(root,'gallery.js'))==='9161ea8ad4a50406e31aa93b19d8db7324b5bf99bea354cccfb48015d2b24caa'
}

export async function makeKit(input,output){
  const root=resolve(input),dest=resolve(output)
  const code=await bundle()
  must(reviewedHost(root),'Unsupported Field host. Keep the installed edition.')
  verify(root,code)
  const state=read(join(root,'state.js')), gallery=read(join(root,'gallery.js'))
  const start=read(join(root,'start.js')),marker='window.presentRenderer=renderer'
  const key='phandelver:1:',isolated='living-maps:styles-preview:1:'
  must(start.split(marker).length===2&&state.includes(key)&&gallery.includes(key),'Unsupported host or storage adapter')
  const js=(await build({entryPoints:['engine/styles/campaign.mjs'],write:false,bundle:true,
    format:'iife',minify:true,target:'es2022',legalComments:'none'})).outputFiles[0].text
  upgrade(root,dest,code)
  const write=(f,data)=>writeFileSync(join(dest,f),data)
  const cards=JSON.parse(read(join(root,'inventory.json'))).filter(m=>m.url.endsWith('/index.html'))
  const catalog=read(join(root,'index.html'))
  must(catalog.split('The field edition').length===2,'Unexpected catalog layout')
  const reduced=['Custom 3D view','Static relief','Software renderer']
  const limits=new Map([[0,reduced[0]],[2,reduced[1]],[13,reduced[2]]])
  // Card order and the three alternate renderers belong to the exact pinned inventory above.
  must(cards.length===16&&cards.filter((_,i)=>limits.has(i)).length===3,'Check every renderer')
  const guide='<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>Map styles</title><h1>Preview styles</h1><p>Separate saves. Choose a view, then Style. Player sheets stay unchanged.</p>'+
    cards.map((m,i)=>'<p><a href="'+m.url+'">'+m.place+'</a>'+
      (limits.has(i)?' · '+limits.get(i)+' · image finish only':'')+'</p>').join('')
  write('styles.html',guide)
  write('index.html',catalog.replace('The field edition','<a href="styles.html">Style preview · separate saves</a>'))
  write('light.js',js)
  write('state.js',state.replaceAll(key,isolated))
  write('gallery.js',gallery.replaceAll(key,isolated))
  write('start.js',start.replace(marker,marker+';window.phLight.capture(renderer,scene,camera)'))
  const manifest=JSON.parse(read(join(dest,'presentation.json')))
  for(const f of ['light.js','state.js','start.js','gallery.js'])manifest.assets[f]=hash(join(dest,f))
  write('presentation.json',JSON.stringify(manifest,null,2)+'\n')
  const count=verify(dest,code)
  must(hash(join(root,'inventory.json'))===hash(join(dest,'inventory.json')),'Changed map inventory')
  return count
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(process.argv.length!==4)throw new Error('Supply an approved Field directory and a new sibling directory')
  console.log('Built a separate style preview for',await makeKit(...process.argv.slice(2)),'maps')
}
