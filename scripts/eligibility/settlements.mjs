import { open } from '../../engine/settlements/model.mjs'
import { fromDistrict } from '../../engine/settlements/district.mjs'

import {checkStudy,preview,obstacles,fitsStudy} from '../../engine/settlements/detail-edition.mjs'
import {freeWalk} from '../../engine/settlements/detail-walk.mjs'
import {roomLayout} from '../../engine/settlements/detail-walk-layout.mjs'
import {sockets} from '../../engine/settlements/threshold.mjs'
import {seasonalVisit} from '../../engine/settlements/landscape.mjs'
import {readPassage} from '../../engine/settlements/passage.mjs'
import {inspectRecovery} from '../../engine/settlements/recovery.mjs'
import {destinationSite} from '../../engine/settlements/floor-atlas.mjs'
import {approach} from '../../engine/settlements/detail-edition.mjs'

function feature(id, requires, test, accepts=()=>true, adoption='preview-copy'){
  return {id,requires:'Validated v1 survey or compatible pinned study within the 3D budget. '+requires,
    adoption, test:'tests/detail-'+test+'.test.mjs',
    blocked:'Retain the previous edition. Check the source, site dimensions and feature prerequisites.',
    rollback:'Close the study, discard its local door and camera state and restore the original viewer and survey.',
    accepts(text){
      const data=JSON.parse(text)
      const study=data?.runtime?checkStudy(data):preview(open(text))
      return fitsStudy(study.world)&&accepts(study)
    }}
}
function walkable({world,props},need='start'){
  freeWalk(world,{obstacles:obstacles(props)})
  const reached=new Set([world.start])
  const links=new Map(world.nodes.map(n=>[n.id,[]]))
  for(const {a,b} of world.edges){
    links.get(a).push(b); links.get(b).push(a)
  }
  for(const id of reached)for(const other of links.get(id))reached.add(other)
  if(!world.targets.some(id=>reached.has(id)))return false
  return need==='start'||world.sites.some(b=>b.doors.some(id=>reached.has(id))&&
    (need==='door'||roomLayout(b,world.nodes).stair))
}
export default [
  ...['verified-surround','baked-relief','scanned-stone'].map(id=>feature(id,
    'Needs a matching 2 × 2.45 m study opening and a 4.25 m facade. Confirm art and clearance on a copy.',
    'threshold',s=>sockets(s.world).length>0&&walkable(s,'door'),'author-review')),
  ...['hardware-surface','sky-reflections','contact-shade','edge-smoothing','exposure-lift','lantern-glow'].map(id=>
    feature(id,'Use Realistic mode. Verify GPU support and compare on a copy.','threshold',
      s=>id!=='hardware-surface'||s.world.sites.some(site=>site.doors.length>0))),
  feature('floor-sheets','Needs an accessible study room. GM sheets include illustrative interiors.','threshold',
    s=>walkable(s,'door')&&s.world.targets.some(t=>destinationSite(s.world,approach(s.world,t))),'gm-review'),
  feature('standing-clearance','Rehearse the standing route and check declared overhead solids.','walk',walkable,'gm-review'),
  {
    ...feature('seasonal-ground','Check water, grade, shelter and closures.','walk',s=>{
      const v=seasonalVisit(s.world,{season:'frost'})
      return s.world.land.length>0&&v.world!==s.world
    },'gm-review'),test:'tests/landscape.test.mjs'
  },
  {id:'reciprocal-passage',test:'tests/passage.test.mjs',adoption:'gm-review',
    requires:'An array of two reciprocal, versioned ground or floor arrival records with units and bearings.',
    blocked:'Check both portal identities, references and units. Stay in the source edition.',
    rollback:'Discard the trial and resume the retained visit with its own viewer.',
    accepts(text){const pair=JSON.parse(text);return Array.isArray(pair)&&pair.length===2&&readPassage(...pair).length===2}},
  {id:'rehearsal-recovery',test:'tests/recovery.test.mjs',adoption:'gm-review',
    requires:'A supported local survey, study or relative drawing. Review projection omissions before a rehearsal.',
    blocked:'Keep the original. Resolve unsupported source fields and versions first.',
    rollback:'Select the retained original checkpoint in the rehearsal store. Leave the source untouched.',
    accepts(text){return inspectRecovery(text).schema==='recovery/1'}},
  feature('settlement-styles','Check contours, focus, realistic textures and player legibility.','edition'),
  feature('surface-library','Check colour and material scale.','light'),
  feature('weather-light','Review visibility at dusk and in rain.','light',undefined,'gm-review'),
  feature('vernacular-buildings','Each doorway needs a site at least 2.6 m wide and deep.','city',undefined,'author-review'),
  feature('study-edition','Keep a separate survey and retain the input.','edition'),
  feature('market-props','Needs authored prop positions.','edition',s=>s.props.length>0,'author-review'),
  feature('free-walk','Needs a clear start and a connected destination.','walk',walkable,'gm-review'),
  feature('working-doors','Needs a clear start and a connected room link.','walk',
    s=>walkable(s,'door'),'gm-review'),
  feature('upper-room','Needs a clear start and a connected second-floor stair layout.','walk',
    s=>walkable(s,'stairs'),'gm-review'),
  {
  id: 'settlement-survey',
  requires: 'Settlement v1 with validated terrain, sites and route data. Walking requires a surveyed route.',
  adoption: 'preview-copy',
  blocked: 'Check the settlement version and geometry. A drawing needs a separate projection.',
  rollback: 'Close the preview and reopen the saved survey in the previous studio.',
  test: 'tests/settlements.test.mjs',
  accepts(text) {
    open(text)
    return true
  }
}, {
  id: 'district-footprints',
  requires: 'An unversioned 1080 by 640 relative district with a revision, validated drawing layers and a building.',
  adoption: 'author-review',
  blocked: 'Keep the original drawing and request the complete relative district source.',
  rollback: 'Discard the approximate shells and return to the original drawing, including its notes.',
  test: 'tests/settlement-district.test.mjs',
  accepts(text) {
    const drawing = JSON.parse(text)
    if (Object.hasOwn(drawing, 'version') || Object.hasOwn(drawing, 'format')) return false
    fromDistrict(drawing)
    return true
  }
}]
