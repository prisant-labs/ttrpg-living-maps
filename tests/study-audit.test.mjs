import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {audit, html, writeAudit} from '../scripts/study-audit.mjs'
import {bundle} from '../scripts/presentation.mjs'
import {edition,features} from '../engine/presentation/contract.mjs'
import {checkStudy,runtime} from '../engine/settlements/detail-edition.mjs'

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(),'living-study-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return name=>join(dir,name)
}
const sha = b=>createHash('sha256').update(b).digest('hex')
const port = readFileSync('examples/port-settlement.json','utf8')
const district = {
  name:'Private town', revision:7, width:1080, height:640, units:'relative',
  places:[{id:'smith',name:'Smith',kind:'house',roof:'wood',x:126,y:195,w:12,d:15,angle:5}],
  roads:[], fields:[], groves:[], hills:[], cottages:[], notes:'Keep the well secret'
}

test('a batch holds bad saves, keeps provenance and omits user content from both reports',async t=>{
  const path=workspace(t)
  const files=[path('private-path.json'),path('old.json'),path('damage.json'),path('absent.json')]
  const data=[port,JSON.stringify({...JSON.parse(port),version:999}),'{"private":"<img src=x>']
  data.forEach((s,i)=>writeFileSync(files[i],s))
  const report=await writeAudit(path('audit'),files)
  assert.deepEqual(report.rows.map(r=>r.status),['Review','Hold','Hold','Hold'])
  assert.equal(report.rows[0].sha256,sha(port))
  assert.equal(report.rows[2].sha256,sha(data[2]))
  assert.deepEqual(readdirSync(path('audit')).sort(),['index.html','report.json'])
  for (const name of ['report.json','index.html']) {
    const content=readFileSync(path('audit/'+name),'utf8')
    assert.ok(!content.includes('private-path') && !content.includes('<img') && !content.includes(JSON.parse(port).name))
  }
  report.rows[0].note = '<img src="x">'
  assert.match(html(report),/&lt;img src=&quot;x&quot;&gt;/)
  for(let i=0;i<data.length;i++) assert.equal(readFileSync(files[i],'utf8'),data[i])
})

test('optional copies are deterministic and cannot replace the original or a previous report',async t=>{
  const path=workspace(t)
  const drawing=JSON.stringify(district)
  writeFileSync(path('town.json'),drawing)
  writeFileSync(path('survey.json'),port)
  writeFileSync(path('unknown.json'),JSON.stringify({...district,version:80}))
  const cottages=Array.from({length:151},(_,i)=>[30+i%19*40,30+Math.floor(i/19)*35,12,12,0])
  writeFileSync(path('large.json'),JSON.stringify({...district,cottages}))
  const inputs=['town.json','survey.json','unknown.json','large.json'].map(path)
  const run=name=>writeAudit(path(name),inputs,{copies:true})
  const one=await run('first'), two=await run('second')
  assert.deepEqual(one,two)
  for (const [index,row] of one.rows.slice(0,2).entries()) {
    const content=readFileSync(path('first/'+row.copy.file),'utf8')
    assert.equal(content,readFileSync(path('second/'+row.copy.file),'utf8'))
    assert.equal(sha(content),row.copy.sha256)
    const study=checkStudy(JSON.parse(content))
    assert.equal(study.runtime,runtime)
    if (index) assert.deepEqual(study.world,JSON.parse(port))
    else {
      assert.equal(study.world.nodes.length,0)
      assert.ok(study.notes.length)
      assert.ok(!content.includes(district.notes))
    }
  }
  assert.equal(one.rows[2].status,'Hold')
  assert.equal(one.rows[2].copy,undefined)
  assert.equal(one.rows[3].status,'Hold')
  assert.match(one.rows[3].note,/budget/)
  assert.equal(one.rows[3].copy,undefined)
  await assert.rejects(run('first'),{code:'EEXIST'})
  await assert.rejects(run('town.json'),{code:'EEXIST'})
  assert.equal(readFileSync(inputs[0],'utf8'),drawing)
})

async function editionFixture(path) {
  const root=path('edition')
  mkdirSync(join(root,'hall'),{recursive:true})
  const write=(name,s)=>{writeFileSync(join(root,name),s);return sha(s)}
  const scripts=['../presentation.js','player-art.js','../start.js','../viewer.js']
  const html='<html data-map="hall">'+scripts.map(s=>'<script src="'+s+'"></script>').join('')
  const entry={url:'hall/index.html',sha256:write('hall/index.html',html)}
  write('inventory.json',JSON.stringify([entry,{url:'prior.html'}]))
  const assets=Object.fromEntries(['viewer.js','state.js','field.js','light.js','start.js']
    .map(name=>[name,write(name,'throw new Error("Must never execute")')]))
  const map={id:'hall',version:edition,view:'scene',profile:'inn',features,
    sheets:[{key:'sheet',title:'Secret sheet'}],art:write('hall/player-art.js','// drawing')}
  const meta={engine:write('presentation.js',await bundle()),assets,maps:[map]}
  write('presentation.json',JSON.stringify(meta))
  return {root,write,meta}
}

test('the entire campaign dependency set must verify and match the selected runtime',async t=>{
  const path=workspace(t)
  const {root,write,meta}=await editionFixture(path)
  const run=async()=> (await audit([root],{copies:true})).report
  const report=await run()
  assert.equal(report.rows.length,1)
  assert.equal(report.rows[0].status,'Review')
  assert.equal(report.rows[0].copy,undefined)
  assert.equal(report.rows[0].checks[0].next,'gm-review')
  assert.equal(report.campaigns[0].historical,1)
  assert.deepEqual(report.coverage.find(c=>c.id==='table-presentation'),
    {id:'table-presentation',checked:1,candidates:1})
  assert.equal(report.campaigns[0].installed,report.presentation.sha256)
  assert.ok(!JSON.stringify(report).includes('Secret sheet'))
  await assert.rejects(writeAudit(path('edition/new'),[root]),/outside/)
  meta.engine=write('presentation.js','// stale bundle')
  write('presentation.json',JSON.stringify(meta))
  const stale=await run()
  assert.equal(stale.rows[0].status,'Hold')
  assert.equal(stale.campaigns[0].matched,false)
  assert.equal(stale.coverage.find(c=>c.id==='table-presentation').candidates,0)
  write('hall/player-art.js','// stale sheet')
  const damaged=await run()
  assert.equal(damaged.rows[0].status,'Hold')
  assert.deepEqual(damaged.campaigns,[])
  assert.deepEqual(damaged.rows[0].checks,[])
})
