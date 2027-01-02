import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

function replaceOnce(text,pattern,paint) {
  const matches = text.match(new RegExp(pattern,'g'))
  if (matches?.length !== 1) throw Error('Changed Rainward template '+pattern)
  return text.replace(pattern,paint)
}

function liteTemplate(text) {
  text = replaceOnce(text,/<title>Rainward /,'<title>Rainward Lite ')
  text = replaceOnce(text,/<h1>Rainward<\/h1>/,'<h1>Rainward Lite</h1>')
  text = replaceOnce(text,/<button id="rich"[^>]*>[^<]*<\/button>/,
    '<button id="rich" hidden disabled></button>')
  // Keep the existing IDs for shared initialization and reset. Only street
  // and hinge inspection are useful with the procedural surround.
  return replaceOnce(text,/<div id=tools>[\s\S]*?<p id=grade><\/p><\/div>/,block=>{
    const distance = /<select id=distance\b[^>]*>[\s\S]*?<\/select>/.exec(block)?.[0]
    if (!distance) throw Error('Missing camera controls')
    const camera = replaceOnce(distance,/<option value=rock>[^<]*<\/option>/,'')
    return '<div id=tools><hr><label>Camera '+camera+'</label>'+
      '<p>Lite uses the original timber frame and direct lighting.</p>'+
      '<fieldset hidden disabled>'+block.slice('<div id=tools>'.length,-6).replace(distance,'')+
      '</fieldset></div>'
  })
}

// Produces one self-contained document. No texture pack, scan, HDR, loader,
// special entry point or additional request is needed for the Lite build.
export async function buildRainwardLite(choices, root=process.cwd()) {
  const stub = fileURLToPath(new URL('./lite-runtime.mjs',import.meta.url))
  const imports = new Set()
  const result = await build({
    absWorkingDir:root,entryPoints:['studio/crossing/main.mjs'],bundle:true,write:false,
    minify:true,metafile:true,legalComments:'inline',
    define:{WORLDS:JSON.stringify(choices),PORCH:'null'},
    plugins:[{name:'rainward-lite',setup(context) {
      context.onResolve({filter:/\/engine\/settlements\/(porch\/index|study-optics)\.mjs$/},args=>{
        imports.add(args.path)
        return {path:stub}
      })
    }}]
  })
  const inputs = Object.keys(result.metafile.inputs).map(p=>p.replaceAll('\\','/'))
  if (imports.size !== 2 || inputs.some(p=>
    /(?:^|\/)(?:assets\/(?:porch|study-optics)|engine\/settlements\/(?:porch\/|study-(?:light|finish|optics))|GLTFLoader\.js|postprocessing\/)/.test(p)
  )) throw Error('Unexpected Lite dependencies')
  for (const path of ['studio/crossing/valley.mjs','studio/floor-atlas.mjs',
    'engine/presentation/masked-player.mjs','engine/settlements/opening.mjs']) {
    if (!inputs.some(p=>p.endsWith(path))) throw Error('Missing Lite capability '+path)
  }
  const text = readFileSync(resolve(root,'studio/crossing/index.html'),'utf8')
  const js = result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
  return replaceOnce(liteTemplate(text),/\/\*LAB\*\//,()=>js)
}
