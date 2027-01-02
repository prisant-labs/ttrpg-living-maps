import {DataTexture,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {requireModule as check} from './modules-manifest.mjs'

// Only decode pinned, unfiltered, single-IDAT PNGs written by threshold.py.
// No image requests, optional CPU/GPU decoders or browser colour conversion.
const pins={
  '090':['330cc9c3cba4a76ef1a26221d4008ebbdce581782c959a8cc47581fd8627a5c0',
    'bc2f77252efc853d59b9c92fcb4ec802ae8bf0588a8364943e0a2c38ab3aafd0'],
  '120':['b4c5a1740567d108b6b2aff44e34ef8065e45071b117aed84751dd2f49367209',
    '833f223f434c07c023cebccc6c467362d4666b86eb1858f7875c62d6f4c454a7'],
  '180':['bd3465987ef167b94f97e0b2720730daab5ddd7f15810982939bcaa75d483abc',
    '9fbfd4ff8cc18c722fe4835153c66f5b47779e0364599299f636359a8cec4c5f'],
  '200':['75e8a395d0eab7a948bc90d7d0723e3b34ab47ce136306823e890c984a0552dd',
    '4ba9288fa3b8dafdf971232c1722db7c0044ea966ec3f62d804d1e0f6b78ce50']
}

export async function sha(bytes){
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}

export function decode(text,max){
  check(typeof text==='string' && text.length<=Math.ceil(max/3)*4,'invalid encoded asset')
  const raw=atob(text)
  check(raw.length<=max && btoa(raw)===text,'invalid bytes')
  return Uint8Array.from(raw,x=>x.charCodeAt(0))
}

export async function bakeTexture(maps,code,kind){
  const meta=maps?.[code]?.[kind]
  const bytes=decode(meta?.data,65536)
  const channels=kind==='normal'?3:1
  check(meta.bytes===bytes.length && meta.sha256===pins[code][channels===3?0:1] &&
    await sha(bytes)===meta.sha256,'unreviewed relief')
  const view=new DataView(bytes.buffer)
  check(view.getUint32(16)===512 && view.getUint32(20)===512 &&
    bytes[24]===8 && bytes[25]===channels-1 && view.getUint32(37)===0x49444154,'bad atlas')
  const stream=new Blob([bytes.slice(41,41+view.getUint32(33))]).stream()
    .pipeThrough(new DecompressionStream('deflate'))
  const raw=new Uint8Array(await new Response(stream).arrayBuffer())
  check(raw.length===512*(1+512*channels),'bad atlas extent')
  const pixels=new Uint8Array(512*512*4)
  let k=0, p=0
  for(let y=0;y<512;y++){
    check(raw[k++]===0,'unexpected row encoding')
    for(let x=0;x<512;x++){
      pixels[p++]=raw[k]
      pixels[p++]=raw[k+(channels===3?1:0)]
      pixels[p++]=raw[k+channels-1]
      pixels[p++]=255
      k+=channels
    }
  }
  const map=new DataTexture(pixels,512,512)
  map.channel=1
  map.flipY=false
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
