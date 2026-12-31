import {clamp,mix,smooth} from '../../generation/random.mjs'

// The weather clock controls energies only. Sun direction and physical masks
// stay fixed so brighter sky cannot smuggle in a geometry change.
export function resolve(options={}){
  const {weather='day',motion=true,quality='high',gray=false}=options
  const timed=Number.isFinite(options.progress)
  const dusk=!timed&&weather==='dusk',day=!timed&&weather==='day'
  const p=timed?clamp(options.progress):weather==='rain'?0:1
  const part=smooth(.21,.65,p),breaks=smooth(.45,.78,p)
  const variable=(key,v)=>Number.isFinite(options[key])?clamp(options[key]):v
  return {
    dusk,day,gray,progress:p,part,
    seconds:motion&&Number.isFinite(options.seconds)?options.seconds:0,
    motion,rich:quality!=='low'&&!gray,
    sun:variable('sun',dusk?.10:day?.83:mix(.055,1,breaks)),
    sky:variable('sky',dusk?.58:day?.93:mix(.79,.91,part)),
    lamp:variable('lamp',dusk?1:day?.12:mix(.74,.23,part)),
    mist:variable('mist',dusk?.45:day?.15:mix(.92,.32,smooth(.35,1,p))),
    wet:variable('wet',dusk?.2:day?0:mix(1,.59,smooth(.55,1,p))),
    rain:variable('rain',1-smooth(.18,.53,p)),
    reflection:variable('reflection',1),
    exposure:Number.isFinite(options.exposure)?clamp(options.exposure,-2,2):null
  }
}
