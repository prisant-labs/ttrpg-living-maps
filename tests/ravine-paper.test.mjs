import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as district from '../engine/ravine/district/index.mjs'
import * as rooms from '../engine/ravine/rooms/index.mjs'
import {createEngine} from '../engine/ravine/survey.mjs'
import {stage} from '../engine/ravine/stage.mjs'

test('paper edition can trace sun with no WebGL, including changed bays',()=>{
  const game=createEngine(district,rooms)
  const paper=stage(null)
  try{
    const cases=[{}, {awning:true},{shutter:true},{sash:8},{}]
    for(const [i,cfg] of cases.entries()){
      const w=game.generate(cfg)
      paper.load(w)
      const q=w.rooms.sample
      const trial=paper.inspect(q.x,q.y+.08,q.z)
      assert.equal(trial.sun,i===0||i===4)
      assert.equal(trial.rain,false)
      if(!trial.sun)assert.ok(trial.solar.point[1]>q.y)
    }
  }finally{paper.dispose()}
})
