import test from 'node:test'
import assert from 'node:assert/strict'
import {ashbell} from '../examples/settlements.mjs'
import {seasonalVisit} from '../engine/settlements/landscape.mjs'
import {seasonalKit} from '../engine/settlements/landscape-view.mjs'
import {compose} from '../engine/settlements/scene.mjs'

test('a seasonal closure shows a crossing barrier even on a non-bridge',()=>{
  const world=ashbell()
  const crossing=world.edges.find(e=>e.id==='low')
  crossing.kind=world.edges.find(e=>!['room','bridge','stair'].includes(e.kind)).kind
  const visit=seasonalVisit(world,{season:'flood'})
  assert.ok(visit.closed.includes('low'))
  const view=compose(visit.world,seasonalKit({},visit))
  try{
    const barrier=view.scene.getObjectByName('Closure low')
    assert.ok(barrier)
    view.aim({closed:visit.closed},1)
    assert.equal(barrier.visible,true)
    view.aim({closed:[]},1)
    assert.equal(barrier.visible,false)
  }finally{view.dispose()}
})
