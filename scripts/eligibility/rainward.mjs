import {atlasEligibility,floorAtlas} from '../../engine/settlements/route-atlas.mjs'
import {readPassage} from '../../engine/settlements/route-passage.mjs'
import {inspectVisit} from '../../engine/settlements/guided-recovery.mjs'
import {acceptsLandscape,createLandscape} from '../../engine/settlements/landscape.mjs'
import {assessPorchSurvey} from '../../engine/settlements/porch/fit.mjs'
import {open} from '../../engine/settlements/model.mjs'
import {contours} from '../../engine/settlements/contours.mjs'
import {snowTracks} from '../../engine/settlements/snow-tracks.mjs'
import {inspectRoute,routeClearance} from '../../engine/settlements/clearance-route.mjs'
import {standingWalk} from '../../engine/settlements/clearance-walk.mjs'
import {edition,proposeRoof,applyRoof,undoRoof,portEditions} from '../../engine/settlements/edition-changes.mjs'
import {fromPort} from '../../examples/settlements.mjs'
import {weatherFront} from '../../engine/settlements/weather-front.mjs'
import {createCavern} from '../../engine/settlements/cavern.mjs'
import {sample} from '../../engine/settlements/walk.mjs'
import {roomLayout} from '../../engine/settlements/detail-walk-layout.mjs'
import {landingGuide} from '../../engine/settlements/landing-guide.mjs'
import {validateMap} from '../../engine/presentation/contract.mjs'
import {stoneCourses} from '../../engine/settlements/masonry.mjs'
import {current} from '../../engine/settlements/current.mjs'
import {cistern} from '../../engine/settlements/cistern.mjs'
import {roofForms} from '../../engine/settlements/roof-form.mjs'
import {windowSight} from '../../engine/settlements/window-sight.mjs'
import {openingState} from '../../engine/settlements/opening.mjs'

const policy=(name,requires,test,accepts,adoption='preview-copy')=>({
 id:'rainward-'+name,requires,adoption,accepts,
 test:'tests/'+test+'.test.mjs',
 blocked:'Keep the original. Supply the required source and verify the selected anchors.',
 rollback:'Discard the preview. Return to the original survey, viewer and visit.'
})
export default [
 policy('profiles','A world and unsigned 32-bit seed with at least one eligible roof. Keep existing silhouettes on unsupported lots.',
  'roof-form',s=>{
   const {world,seed}=JSON.parse(s)
   return Number.isInteger(seed)&&roofForms(world,seed).size>0
  },'author-review'),
 policy('windows','A world and matching study doorId with a clear ray to both windows from the hall. This does not authorize a reveal.',
  'window-sight',s=>{
   const {world,doorId}=JSON.parse(s)
   const sight=windowSight(world,doorId,openingState({width:2,height:2.45,open:true,blocked:false}))
   return sight.sample(-1).clear&&sight.sample(1).clear
  },'gm-review'),
 policy('stone-courses','A world, centred south doorId and unsigned 32-bit seed. Inspect window and beam clearances before changing the wall.',
  'masonry',s=>{
   const {world,doorId,seed}=JSON.parse(s)
   return stoneCourses(world,doorId,seed).length>0
  },'author-review'),
 policy('current','An open surveyed water ribbon that supports a trace. No crossing rights are granted.',
  'current',s=>{
   const world=open(s)
   if(!world.water.length)return false
   const trace=current(world,createLandscape(world,{enabled:true}))
   return trace.at(.5).marks.length>0&&trace.at(1).head.metres===trace.length
  }),
 policy('cistern','A world and site id with a mountable downspout. Supply an optional alternate boolean for the second eave.',
  'cistern',s=>{
   const {world,site,alternate=false}=JSON.parse(s)
   if(typeof site!=='string')return false
   const land=createLandscape(world,{enabled:true,rain:true})
   return !!cistern(world,land,site,{alternate})
  },'author-review'),
 policy('port-copy','A first-revision legacy port with walk and roofMaterial fields that can be previewed and reversed.',
  'port-rehearsal',s=>{
   const old=JSON.parse(s),ports=portEditions(fromPort)
   const {city}=ports.previewMigration(old)
   return JSON.stringify(ports.rollbackMigration(city,old))===JSON.stringify(old)
  },'convert-copy'),
 policy('roof','A world, site id and proposed after material for a reversible roof edit.',
  'edition-changes',s=>{
   const {world,site,after}=JSON.parse(s)
   const base=edition(world),proposal=proposeRoof(base,site,after)
   return undoRoof(applyRoof(base,proposal),proposal).revision===base.revision
  },'author-review'),
 policy('front','A wet survey with a drawable mid-storm rain band.','weather-front',s=>{
  const world=open(s)
  if(!world.water.length)return false
  const land=createLandscape(world,{enabled:true,rain:false,wind:{x:.84,z:.52}})
  return weatherFront(world,land,.5).marks.length>0
 }),
 policy('landing','A world and two-storey site id with a supported study stair.',
  'landing-guide',s=>{
   const input=JSON.parse(s),w=open(JSON.stringify(input.world))
   const site=w.sites.find(row=>row.id===input.site)
   return site?.floors===2&&landingGuide(site,roomLayout(site,w.nodes)).sample(1).floor==='Landing'
  },'gm-review'),
 policy('sill','A world and aperture with matching site, door id, width and height in metres. Check the rendered frame separately.',
  'measured-sill',s=>{
   const {world,aperture}=JSON.parse(s)
   const start=world.nodes.find(row=>row.id===aperture.id)
   if(!start)return false
   const walk=standingWalk(world,{start,open:[aperture.id],apertures:[aperture],body:{height:1.8,radius:.29}})
   return walk.read().y===start.y
  },'gm-review'),
 policy('lift','A vertical rail of two ascending points, units ft and finite yaw in radians. Check landings separately.',
  'lift-rides',s=>{
   const {rail,units,yaw}=JSON.parse(s)
   if(units!=='ft'||!Array.isArray(rail)||rail.length!==2||!Number.isFinite(yaw))return false
   const [a,b]=rail
   return [a.x,a.y,a.z,b.y,b.y-a.y].every(Number.isFinite)&&a.x===b.x&&a.z===b.z&&b.y>a.y&&
    sample(rail,b.y-a.y,{vertical:true,yaw}).y===b.y
  },'gm-review'),
 policy('cavern','A cavern layout, both sluices and a supported point with level. No disclosure or passage permission.',
  'cavern',s=>{
   const {layout,sluices,point}=JSON.parse(s)
   return createCavern(layout,{sluices}).at(point).disclose===false
  },'gm-review'),
 policy('player','A map descriptor, reviewedSheet key, maskReviewed and dedicatedCanvas confirmations. Verify blackout on the target display.',
  'masked-player',s=>{
   const {map,reviewedSheet,maskReviewed,dedicatedCanvas}=JSON.parse(s)
   return maskReviewed===true&&dedicatedCanvas===true&&validateMap(map).sheets.some(sheet=>sheet.key===reviewedSheet)
  },'gm-review'),
 {
  ...policy('measured-floors','A world and measured room in one JSON object. Include matching site, dimensions, openings, stair and furniture in local metres.',
   'measured-room',s=>{
    const {world,measured}=JSON.parse(s)
    if(typeof measured?.site!=='string')return false
    const plate=floorAtlas(world,{site:measured.site,measured})
    return plate.floors.length>0&&plate.floors.every(floor=>!floor.inferred)
   },'author-review'),
  blocked:'Keep the current sheets. Check the site, door alignment, dimensions, steps and furniture against the survey before retrying.',
  rollback:'Discard the measured sheets and reopen the original atlas without the measured option.'
 },
 policy('contours','A surveyed terrain with at least one whole-metre contour.','contours',s=>{
  const world=open(s)
  return contours(world,createLandscape(world,{enabled:true})).length>0
 }),
 policy('tracks','A checked winter route with exposed snow at the first destination.','snow-tracks',s=>{
  const world=open(s),land=createLandscape(world,{enabled:true,season:'winter'})
  const route=inspectRoute(world,world.targets[0],{land})
  return route.ok&&snowTracks(world,land).boot(route.path).marks.length>0
 }),
 policy('survey','A survey with an open, dry two-body centreline to the first destination.',
  'clearance-landscape',s=>routeClearance(open(s))),
 policy('porch','A survey, doorId and independently cleared dimensions in one JSON envelope.',
  'porch-integration',s=>{
   const {survey,doorId,dimensions}=JSON.parse(s)
   return assessPorchSurvey(survey,doorId,dimensions).eligible
  },'author-review'),
 policy('floors','At least one sliceable building in a survey or supported study.',
  'floor-atlas',s=>atlasEligibility(s).floors),
 policy('paired','A reciprocal measured pair. Require current party and both observed doors before crossing.',
  'guarded-passage',s=>readPassage(s).ends.length===2,'gm-review'),
 policy('visit','A replayable synthetic edition and visit text pair.',
  'guided-recovery-files',s=>!!inspectVisit(s),'convert-copy'),
 ...['terrain','shelter','water','wet-routes','drainage','ecology'].map(name=>
  policy(name,'An eligible survey with observable '+name+' data.','landscape-model',s=>acceptsLandscape(s,name)))
]
