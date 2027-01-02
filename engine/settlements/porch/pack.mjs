// Trusted Node build only. The runtime receives no paths or survey-supplied assets.
import {readFile, lstat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {packModules,thresholdManifest} from './modules-pack.mjs'
import {prepareThresholdScan} from './threshold-scan.mjs'
import {porchFixture} from './fit.mjs'
import {verifyModule} from '../modules.mjs'
import {requireModule as check} from './modules-manifest.mjs'

const art=new URL('../../../assets/porch/',import.meta.url)
const rock=new URL('../../../assets/porch-rock/',import.meta.url)
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const catalogPin='33d70407a68199d1d796d00b239b352b8651650521aacc848a1427a21800db67'
async function local(url,file,limit){
  const path=new URL(file,url), stat=await lstat(path)
  check(stat.isFile() && stat.size<=limit,'invalid porch resource')
  const bytes=await readFile(path)
  check(bytes.length===stat.size,'resource changed')
  return bytes
}

export async function buildPorchPack(){
  const source=await local(art,'catalog.json',65536)
  check(digest(source)===catalogPin,'unreviewed porch catalog')
  const catalog=JSON.parse(source)
  const manifest=thresholdManifest(catalog,{
    creator:'Living Maps',rights:'assets/porch/README.md',revision:1,
    permissions:{web:true,offline:true,source:true,redistribute:true}
  })
  const {files}=await packModules(fileURLToPath(art),manifest,'offline')
  const maps={}, warnings=[]
  for(const [id,opening] of Object.entries(catalog.openings)){
    maps[id]={}
    for(const [kind,entry] of Object.entries(opening.maps)){
      try{
        const bytes=await local(art,entry.file,65536)
        check(bytes.length===entry.bytes && digest(bytes)===entry.sha256,'stale map')
        maps[id][kind]={...entry,data:bytes.toString('base64')}
      }catch{warnings.push('Omitted '+entry.file)}
    }
  }

  // No other scanned stone can substitute for this pinned derivative. Do not
  // use the synthetic packing volume as evidence of fit on an actual site.
  let scan=null
  try{
    const entry=JSON.parse(await local(rock,'entry.json',2048))
    const rights=JSON.parse(await local(rock,'rights.json',8192))
    const sample=porchFixture(2)
    const trial=await prepareThresholdScan(sample,entry,rights,
      await local(rock,'stone.glb',13116),verifyModule)
    if(!trial.eligible) throw Error('Scan rejected')
    scan={entry,rights,data:Buffer.from(trial.bytes).toString('base64')}
  }catch{warnings.push('Omitted optional Moon Rock 01')}
  return {version:1,manifest,files,maps,scan,warnings}
}
