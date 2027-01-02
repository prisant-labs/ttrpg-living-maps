import {fitModule,requireModule as check,vector,studyFrameSocket} from './modules-manifest.mjs'
import {assessThresholdScan,stonePosition} from './threshold-scan.mjs'
import {validate} from '../model.mjs'
import {roomLayout} from '../detail-walk-layout.mjs'
import catalog from '../../../assets/porch/catalog.json' with {type:'json'}

const codes=new Map([[.9,'090'],[1.2,'120'],[1.8,'180'],[2,'200']])
export {stonePosition}

// These volumes are synthetic controls, never permissions inferred from a survey.
export function porchFixture(width=2){
  check(codes.has(width),'unknown fixture width')
  const height=width===2?2.45:2.2
  return {width,height,revision:1,unit:'m',up:'+Y',exterior:'+Z',
    surround:[[-width/2-.3,-.1,-.2],[width/2+.3,height+.25,.3]],
    canopy:[[-1.39,height+.17,-.08],[1.39,height+.72,1]],
    freeBox:[[-1.73,0,.43],[-1.23,.21,.84]],
    outwardSweepClear:true}
}

function volume(box,at){
  check(Array.isArray(box) && box.length===2 && vector(box[0]) && vector(box[1]),'missing cleared space')
  const [min,max]=box.map(v=>v.map((x,i)=>x-at[i]))
  return {min,max}
}

function size(socket){
  const {width,height,revision,unit,up,exterior}=socket
  check(revision===1 && unit==='m' && up==='+Y' && exterior==='+Z','wrong axes, units or revision')
  check(codes.has(width) && height===(width===2?2.45:2.2),'opening mismatch')
  return {width,height}
}

// Read-only frame eligibility for a measured survey socket. No route width
// is a replacement for the approved aperture or the available free space.
export function assessPorchSurvey(survey,doorId,dimensions){
  try{
    check(dimensions,'missing measured opening')
    const opening=size(dimensions)
    const world=validate(survey)
    const socket=studyFrameSocket(world,doorId,opening)
    const site=world.sites.find(s=>s.doors.includes(doorId))
    const door=roomLayout(site,world.nodes).doors.find(d=>d.id===doorId)
    const span=door.side%2?site.d:site.w
    const bounds=volume(dimensions.surround,[0,0,0])
    const code=codes.get(opening.width)
    for(const id of ['frame-'+code,'frame-'+code+'-low']){
      const {min,max}=catalog.modules.find(m=>m.id===id)
      check(min[0]>=-span/2 && max[0]<=span/2,'insufficient wall span')
      check(min.every((n,i)=>n>=bounds.min[i] && max[i]<=bounds.max[i]),'insufficient frame clearance')
    }
    return {eligible:true,reason:'Frame fit only',adoption:'preview-copy',fallback:'procedural',
      socket:{...socket,bounds}}
  }catch(error){return {eligible:false,reason:error.message,fallback:'procedural'}}
}

export function assessPorch(pack,socket,options={}){
  try{
    const {detail='high',leaf=false,eave=true,stone='none',cavity=false}=options
    const {width,height}=size(socket)
    check(['high','low','baked'].includes(detail) && ['none','authored','scan'].includes(stone)
      && [cavity,leaf,eave].every(v=>typeof v==='boolean'),'invalid options')
    const code=codes.get(width), opening={width,height},warnings=[],parts=[]
    function part(id,position,limits){
      const entry=pack.manifest.entries.find(e=>e.id===id)
      const spec={id,kind:entry.kind,position,yaw:0}
      if(entry.opening)spec.opening=opening
      if(limits)spec.bounds=volume(limits,position)
      if(entry.kind==='leaf'){
        const right=id.endsWith('-right'),side=right?1:-1
        spec.anchors={hinge:[side*(width/2+.055),0,.16]}
        spec.sweep={hinge:right?'right':'left',radians:side*Math.PI/2}
      }
      fitModule(entry,spec)
      parts.push(spec)
    }
    check(socket.surround,'missing frame clearance')
    part('frame-'+code+(detail==='high'?'':'-low'),[0,0,0],socket.surround)
    if(leaf){
      check(socket.outwardSweepClear===true,'unconfirmed outward sweep')
      part('leaf-'+code,[0,0,0])
      if(width>=1.8)part('leaf-'+code+'-right',[0,0,0])
    }
    if(eave){
      try{part('eave',[0,height+.24,0],socket.canopy)}
      catch{warnings.push('Hood held outside approved space')}
    }
    let prop='none'
    if(stone!=='none'){
      try{
        check(socket.freeBox[0][1]===0 && socket.freeBox[1][0]<-width/2,'side clearance')
        // Exported authored stone sits 7.45 nanometres below zero in float32.
        // Keep the measured floor exact and allow that error only in its gate.
        part('stone',[...stonePosition],[[socket.freeBox[0][0],-1e-8,socket.freeBox[0][2]],socket.freeBox[1]])
        prop='authored'
        if(stone==='scan'){
          if(assessThresholdScan(socket,pack.scan?.entry,pack.scan?.rights).eligible)prop='scan'
          else warnings.push('Scan unavailable, keep authored stone')
        }
      }catch{warnings.push('No safe side stone position')}
    }
    return {eligible:true,adoption:'preview-copy',fallback:'procedural',parts,code,detail,
      stone:prop,cavity,warnings}
  }catch(error){return {eligible:false,reason:error.message,fallback:'procedural'}}
}
