import {build} from 'esbuild'
import {readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, lstatSync} from 'node:fs'
import {resolve, dirname, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {checkEdition, edition, features} from '../engine/presentation/contract.mjs'

const source=resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read=file=>readFileSync(file,'utf8')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
export async function bundle() {
  const result=await build({absWorkingDir:source, entryPoints:['engine/presentation/index.mjs'],
    globalName:'LivingMaps', format:'iife',platform:'browser',bundle:true,write:false,minify:true,
    legalComments:'none',target:'es2022', charset:'utf8'})
  return result.outputFiles[0].text
}
// A rebuild is deliberate. Checking an old edition never writes into it.
export function verify(root, code) {
  const inventory=JSON.parse(read(resolve(root,'presentation.json')))
  const maps=JSON.parse(read(resolve(root,'inventory.json'))).filter(m=>m.url.endsWith('/index.html'))
  const expected=maps.map(m=>m.url.split('/').at(-2))
  checkEdition(inventory.maps,expected)
  if (inventory.engine!==hash(code) || read(resolve(root,'presentation.js'))!==code)
    throw new Error('Rebuild this edition with the selected engine')
  const assets=inventory.assets || {}
  for (const name of ['start.js','viewer.js','field.js','state.js','light.js']) {
    if (!assets[name]) throw new Error('Missing dependency '+name)
  }
  for (const [name,digest] of Object.entries(assets)) {
    const file=resolve(root,name)
    if (!file.startsWith(resolve(root)+sep) || !name.endsWith('.js') || !lstatSync(file).isFile() ||
        hash(readFileSync(file))!==digest) throw new Error('Changed dependency '+name)
  }
  for (const map of inventory.maps) {
    const entry=maps.find(m=>m.url.split('/').at(-2)===map.id)
    const file=resolve(root,entry.url)
    if (!file.startsWith(resolve(root)+sep)) throw new Error('Outside edition')
    const html=read(file)
    const prefix='../'.repeat(entry.url.split('/').length-1)
    let prior=-1
    const scripts=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1])
    for (const name of scripts) {
      if (name==='player-art.js'||name===prefix+'presentation.js') continue
      const local=resolve(dirname(file),name)
      if (!assets[local.slice(resolve(root).length+1).split(sep).join('/')] || !local.startsWith(resolve(root)+sep))
        throw new Error('Unregistered script '+name)
    }
    for (const token of ['data-map="'+map.id+'"','src="'+prefix+'presentation.js"','src="player-art.js"','src="'+prefix+'start.js"','src="'+prefix+'viewer.js"']) {
      if (html.indexOf(token)<=prior) throw new Error('Missing or out-of-order dependency '+token)
      prior=html.indexOf(token)
      if (html.split(token).length!==2) throw new Error('Missing or duplicated '+token+' on '+map.id)
    }
    if (entry.sha256!==hash(html) || map.art!==hash(readFileSync(resolve(dirname(file),'player-art.js'))))
      throw new Error('Stale map or player drawing '+map.id)
  }
  return expected.length
}
// Only refresh an adapter-compatible copy. Refuse a directory containing symlinks.
export function upgrade(input, destination, code) {
  const root=resolve(input), dest=resolve(destination)
  if (existsSync(dest) || dest.startsWith(root+sep)) throw new Error('Choose a new sibling directory')
  verify(root,read(resolve(root,'presentation.js')))
  cpSync(root,dest,{recursive:true,errorOnExist:true,force:false,filter:file=>{
    if (lstatSync(file).isSymbolicLink()) throw new Error('Upgrade refused for symbolic link')
    return true
  }})
  const inventory=JSON.parse(read(resolve(dest,'presentation.json')))
  inventory.engine=hash(code)
  writeFileSync(resolve(dest,'presentation.js'),code)
  writeFileSync(resolve(dest,'presentation.json'),JSON.stringify(inventory,null,2)+'\n')
  return verify(dest,code)
}
if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const code=await bundle()
  if (process.argv[2]==='--upgrade') {
    console.log('Prepared',upgrade(process.argv[3],process.argv[4],code),'maps for browser review')
  } else if (process.argv[2]==='--verify') {
    console.log('Verified',verify(resolve(process.argv[3]),code),'maps')
  } else {
    const dir=resolve(source,'_output/presentation')
    mkdirSync(dir,{recursive:true})
    writeFileSync(resolve(dir,'presentation.js'),code)
    writeFileSync(resolve(dir,'version.json'),JSON.stringify({version:edition,engine:hash(code),features}))
    console.log('Built shared presentation',edition)
  }
}
