import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,mkdtempSync,mkdirSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {run} from '../scripts/recovery.mjs'
import {run as claude} from '../plugins/claude-code/recovery.mjs'
import {run as codex} from '../plugins/codex/recovery.mjs'
import {inspectRecovery} from '../engine/settlements/recovery.mjs'
import {ashbell} from '../examples/settlements.mjs'

const drawing={name:'Withheld map',units:'relative',width:1080,height:640,revision:3,
  places:[{id:'gate',name:'South gate',kind:'inn',x:180,y:64,w:30,d:16,angle:-28,roof:'wood',locked:true}],
  roads:[[[6,8],[9,12]]],fields:[],hills:[],groves:[],cottages:[],notes:'GM private'}
const chalk=readFileSync('examples/trindle-chalk.json','utf8')
const read=p=>readFileSync(p,'utf8')
const json=JSON.stringify
function files(sourceText=chalk){
  mkdirSync('_output',{recursive:true})
  const base=mkdtempSync('_output/recovery-test-')
  const input=join(base,'input.json'),dir=join(base,'edition'),visits=join(base,'visits.json')
  writeFileSync(input,sourceText)
  return {base,input,dir,visits}
}
function saved(hash,target='loom'){
  return {schema:'guided-rehearsal/1',edition:hash,
    parties:['A','B'].map((party,i)=>({party,target,metres:1+i,closed:[]}))}
}
function cli(args){
  return JSON.parse(execFileSync(process.execPath,['scripts/recovery.mjs',...args],{encoding:'utf8'}))
}
test('three command paths inspect both families without writing, projecting secrets or changing files',()=>{
  for(const text of [chalk,json(ashbell()),json(drawing)]){
    const {base,input}=files(text),args=['inspect',input]
    const report=cli(args)
    assert.deepEqual(report,claude(args))
    assert.deepEqual(report,codex(args))
    assert.deepEqual(report,inspectRecovery(text))
    assert.equal(report.playerCopy,false)
    assert.doesNotMatch(json(report),/Withheld|private|South gate|loom|recovery-test/)
    assert.deepEqual(readdirSync(base),['input.json'])
    assert.equal(read(input),text)
  }
})
test('preserve the drawing with a loss report and no claimed route or imported visit',()=>{
  const {input,dir,visits}=files(json(drawing))
  const a=run(['inspect',input])
  assert.equal(a.geometry,'approximate-footprints')
  assert.equal(a.omissions.roads,1)
  assert.equal(a.omissions.roofApproximations,1)
  writeFileSync(visits,json(saved(a.hashes['original.json'])))
  assert.throws(()=>run(['inspect',input,visits]))
  const choice=codex(['copy',input,dir,a.previewDigest])
  const study=read(join(dir,'study.json'))
  assert.deepEqual(JSON.parse(study).world.nodes,[])
  assert.equal(inspectRecovery(study).hashes['study.json'],choice.hashes['study.json'])
  const activated=claude(['activate',input,dir,choice.approval])
  assert.equal(activated.selected,'study')
  assert.equal(cli(['restore',dir,activated.approval]).selected,'original')
  assert.equal(read(join(dir,'original.json')),json(drawing))
})
test('replay two parties, switch separately, move, rewind only visits, restore both, retain later play',()=>{
  const {input,dir,visits,base}=files()
  const initial=saved(run(['inspect',input]).hashes['original.json'])
  writeFileSync(visits,json(initial))
  const preview=claude(['inspect',input,visits])
  const copy=['copy',input,dir,preview.previewDigest,visits]
  const ready=cli(copy)
  assert.equal(ready.selected,'original')
  assert.deepEqual(ready,codex(copy))
  assert.deepEqual(ready,claude(['status',dir]))
  assert.equal(read(join(dir,'original-visits.json')),json(initial))
  const changed=join(base,'paused.json')
  const staged=JSON.parse(read(join(dir,'study-visits.json')))
  assert.deepEqual(staged.parties,initial.parties)
  assert.equal(staged.edition,preview.hashes['study.json'])
  const approve=['activate',input,dir,ready.approval,visits]
  const active=codex(approve)
  assert.equal(active.selected,'study')
  assert.throws(()=>claude(approve))
  staged.parties[0].metres=3
  writeFileSync(changed,json(staged))
  const proposed=claude(['compare-visit',dir,changed])
  assert.deepEqual(proposed,cli(['compare-visit',dir,changed]))
  assert.throws(()=>run(['advance',dir,changed,active.approval]))
  const moved=run(['advance',dir,changed,proposed.approval])
  assert.notEqual(moved.visitHash,active.visitHash)
  assert.throws(()=>codex(['restore',dir,active.approval]))
  const rewound=cli(['rewind',dir,moved.rewindApproval])
  assert.equal(rewound.selected,'study')
  assert.equal(rewound.visitHash,active.visitHash)
  const restored=claude(['restore',dir,rewound.approval])
  assert.equal(restored.selected,'original')
  assert.equal(restored.visitHash,ready.visitHash)
  assert.equal(read(join(dir,'choice-2','visits.json')),json(staged))
  assert.equal(read(input),chalk)
  assert.equal(read(visits),json(initial))
  assert.throws(()=>run(approve))
})
test('reject unsupported or private payloads and changed destinations without persisting a candidate',()=>{
  const {input,dir,visits}=files()
  for(const bad of [null,{version:2},{...drawing,version:1},{runtime:'future'}])
    assert.throws(()=>inspectRecovery(json(bad)))
  const a=run(['inspect',input])
  const initial=saved(a.hashes['original.json'])
  for(const change of [{target:'missing'},{metres:-1},{metres:99999},{closed:['bad']},
    {closed:['fork-wind'],target:'wind'},{party:'B'},{visible:true},{note:'private'}]){
    const altered=structuredClone(initial)
    Object.assign(altered.parties[0],change)
    writeFileSync(visits,json(altered))
    for(const op of [run,claude,codex])assert.throws(()=>op(['inspect',input,visits]),/Recovery held/)
  }
  assert.throws(()=>inspectRecovery(chalk,json({...initial,edition:'unknown'})))
  writeFileSync(input,chalk+' ')
  assert.throws(()=>run(['copy',input,dir,a.previewDigest]))
  assert.equal(existsSync(dir),false)
})
test('quarantine interrupted writes and reject stale approvals, changed copies and invalid history',()=>{
  const {input,dir}=files()
  const a=run(['inspect',input])
  const ready=run(['copy',input,dir,a.previewDigest])
  const interrupted=join(dir,'.staging-test')
  mkdirSync(interrupted)
  writeFileSync(join(interrupted,'choice.json'),'{')
  assert.deepEqual(run(['status',dir]),ready)
  writeFileSync(input,chalk+' ')
  assert.throws(()=>run(['activate',input,dir,ready.approval]))
  assert.deepEqual(run(['status',dir]),ready)
  writeFileSync(input,chalk)
  const active=run(['activate',input,dir,ready.approval])
  const candidate=join(dir,'study.json'),before=read(candidate)
  writeFileSync(candidate,before+' ')
  assert.throws(()=>run(['restore',dir,active.approval]))
  assert.equal(read(join(dir,'original.json')),chalk)
  writeFileSync(candidate,before)
  writeFileSync(join(dir,'choice-1','choice.json'),'{}')
  assert.throws(()=>run(['status',dir]))
})
