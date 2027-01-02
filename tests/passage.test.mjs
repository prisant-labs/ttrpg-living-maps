import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readPassage,passageTicket,receivePassage} from '../engine/settlements/passage.mjs'
const a={id:'jetty',site:'port',edition:'port-2',floor:'bank',x:5,y:8,bearing:15,units:'m',
  scale:'measured',visibility:'arrival',to:'ferry',target:'gate',targetEdition:'ferry-1',reverse:'both'}
const b={...a,id:'gate',site:'ferry',edition:'ferry-1',x:9,y:1,bearing:320,units:'ft',
  scale:'proposal',to:'port',target:'jetty',targetEdition:'port-2'}
const pair=readPassage(a,b)
const state={from:'port',to:'ferry',party:'a',nonce:'task-1',sourceRevision:'2',targetRevision:'3',
  atDoor:true,closed:false,blocked:false,pending:true,note:'not public'}
test('both directions keep independent frames and withhold visit data',()=>{
  for(const [start,end] of [pair,[...pair].reverse()]){
    const x={...state,from:start.site,to:end.site}
    const t=passageTicket(pair,x)
    assert.equal(receivePassage(pair,JSON.parse(JSON.stringify(t)),x),end)
    assert.ok(!JSON.stringify(t).includes(x.note))
  }
})
test('refuse altered portals, discovery gates, closed and blocked departures',()=>{
  assert.throws(()=>passageTicket([{...a,note:'secret'},b],state))
  assert.throws(()=>passageTicket(structuredClone(pair),state))
  for(const change of [{x:NaN},{bearing:360},{target:'wrong'},{targetEdition:'port-1'},
    {visibility:'discovery'},{reverse:'one'},{units:'px'}])
    assert.throws(()=>readPassage({...a,...change},b))
  for(const change of [{closed:true},{blocked:true},{atDoor:false},{closed:undefined}])
    assert.throws(()=>passageTicket(pair,{...state,...change}))
})
test('a stale revision, duplicate, swapped party, wrong anchor or changed floor cannot arrive',()=>{
  const t=passageTicket(pair,state)
  for(const change of [{sourceRevision:'3'},{targetRevision:'6'},{party:'b'},{nonce:'task-2'},
    {pending:false},{to:'port'}])assert.throws(()=>receivePassage(pair,t,{...state,...change}))
  for(const change of [{x:2},{floor:'upper'},{bearing:28}]){
    assert.throws(()=>receivePassage(readPassage(a,{...b,...change}),t,state))
  }
})
