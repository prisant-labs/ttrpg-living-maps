import {atlasEligibility,floorAtlas} from '../../engine/settlements/route-atlas.mjs'
import {readPassage} from '../../engine/settlements/route-passage.mjs'
import {inspectVisit} from '../../engine/settlements/guided-recovery.mjs'
import {acceptsLandscape,createLandscape} from '../../engine/settlements/landscape.mjs'
import {assessPorchSurvey} from '../../engine/settlements/porch/fit.mjs'
import {open} from '../../engine/settlements/model.mjs'
import {contours} from '../../engine/settlements/contours.mjs'
import {snowTracks} from '../../engine/settlements/snow-tracks.mjs'
import {inspectRoute,routeClearance} from '../../engine/settlements/clearance-route.mjs'

const policy=(name,requires,test,accepts,adoption='preview-copy')=>({
 id:'rainward-'+name,requires,adoption,accepts,
 test:'tests/'+test+'.test.mjs',
 blocked:'Keep the original. Supply the required source and verify the selected anchors.',
 rollback:'Discard the preview. Return to the original survey, viewer and visit.'
})
export default [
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
