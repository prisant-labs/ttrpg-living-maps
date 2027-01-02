import {atlasEligibility} from '../../engine/settlements/route-atlas.mjs'
import {readPassage} from '../../engine/settlements/route-passage.mjs'
import {inspectVisit} from '../../engine/settlements/guided-recovery.mjs'
import {acceptsLandscape} from '../../engine/settlements/landscape.mjs'
import {assessPorchSurvey} from '../../engine/settlements/porch/fit.mjs'
import {open} from '../../engine/settlements/model.mjs'
import {routeClearance} from '../../engine/settlements/clearance-route.mjs'

const policy=(name,requires,test,accepts,adoption='preview-copy')=>({
 id:'rainward-'+name,requires,adoption,accepts,
 test:'tests/'+test+'.test.mjs',
 blocked:'Keep the original. Supply the required source and verify the selected anchors.',
 rollback:'Discard the preview. Return to the original survey, viewer and visit.'
})
export default [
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
