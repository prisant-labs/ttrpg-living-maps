// Report only the input order, evidence digests and trusted policy text.
// No source HTML, file paths, sheet names, parser errors or map notes enter the report.
import {reviewedHost} from './style-kit.mjs'
import {createHash} from 'node:crypto'
import {readFileSync, lstatSync, mkdirSync, realpathSync, writeFileSync} from 'node:fs'
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readRecords, validateRecord} from './acceptance.mjs'
import {assess, policiesFor} from './eligibility.mjs'
import {bundle, verify} from './presentation.mjs'
import {edition} from '../engine/presentation/contract.mjs'
import {fitsStudy, preview, runtime} from '../engine/settlements/detail-edition.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = file => {
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.size > 16_000_000) throw new Error('Expected a regular file up to 16 MB')
  return readFileSync(file)
}
const text = bytes => new TextDecoder('utf-8',{fatal:true}).decode(bytes)
const requireThat = ok => { if (!ok) throw new Error('Check the edition inventory and dependency pins') }

// Check every file that the existing edition verifier will read. Retain
// historical single-page entries outside the current presentation assessment.
function editionFile(root,name) {
  let file = root
  for (const part of name.split('/')) {
    requireThat(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))
    file = join(file,part)
    requireThat(!lstatSync(file).isSymbolicLink())
  }
  return read(file)
}

function campaign(root, policies, pin, source) {
  const get = name => editionFile(root,name)
  const manifest = get('presentation.json'), inventory = get('inventory.json')
  const meta = JSON.parse(text(manifest)), entries = JSON.parse(text(inventory))
  const code = get('presentation.js')
  const current = entries.filter(e=>e.url.endsWith('/index.html'))
  for (const name of Object.keys(meta.assets)) get(name)
  for (const entry of current) {
    get(entry.url)
    get(entry.url.slice(0,-'index.html'.length)+'player-art.js')
  }
  const count = verify(root, text(code))
  requireThat(count === current.length && hash(code) === meta.engine)
  const matched = meta.engine === pin
  // A descriptor can only speak for presentation. Avoid passing unrelated
  // properties of an adapter descriptor to settlement readers.
  const table = new Map([['table-presentation',policies.get('table-presentation')]])
  const styles=new Map([['field-styles',policies.get('field-styles')]])
  let supported=false
  try{supported=matched&&reviewedHost(root)}catch{ /* Unrecognized hosts keep their installed viewer. */ }
  const rows = current.map((entry,i)=>{
    const map = meta.maps.find(m=>m.id===entry.url.split('/').at(-2))
    const checks = assess(table,JSON.stringify(map))
    checks.push(...assess(styles,JSON.stringify({map,reviewedHost:supported})))
    return {source,number:i+1,kind:'Presentation',sha256:entry.sha256,checks,
      status:matched && checks[0].eligible?'Review':'Hold',
      note:matched?'Check the player sheet and exercise both windows. Geography is assessed separately.':
        'The installed bundle differs. Keep the pinned edition and verify any sibling build before review.'}
  })
  return {rows, receipt:{source, inventory:hash(inventory), manifest:hash(manifest),
    installed:meta.engine, matched, active:count, historical:entries.length-count}}
}

function single(bytes, policies, source, copies) {
  const sha256 = hash(bytes)
  const row = {source,kind:'Saved data',sha256,status:'Hold',checks:[],
    note:'Supply a supported JSON file. Keep the original edition and its visits.'}
  try {
    const input = text(bytes)
    row.checks = assess(policies,input)
    if (!row.checks.some(c=>c.eligible)) return row
    row.status = 'Review'
    row.note = 'Compare the same viewpoints and test restored state on a separate copy.'
    const data = JSON.parse(input)
    const is = id => row.checks.some(c=>c.id===id && c.eligible)
    if (is('table-presentation')||is('field-styles')) {
      row.status = 'Hold'
      row.note = 'This descriptor needs its complete edition for dependency and sheet checks.'
    } else if (data?.runtime === runtime || is('settlement-survey') || is('district-footprints')) {
      const study = preview(data)
      row.kind = data.runtime === runtime ? 'Pinned study' : is('district-footprints')?'Drawing':'Settlement'
      if (!fitsStudy(study.world)) {
        row.status = 'Hold'
        row.note = 'The original data can be read, but the study exceeds the scene budget or has incompatible building dimensions. Keep the original viewer.'
        return row
      }
      if (is('district-footprints'))
        row.note = 'Approximate building shells only. Review omissions and keep the original drawing. No routes inferred.'
      if (copies && data.runtime !== runtime) {
        const file = 'study-'+source+'.json', payload = JSON.stringify(study)+'\n'
        copies.set(file,payload)
        row.copy = {file,sha256:hash(payload)}
      }
    }
  } catch {
    row.status = 'Hold'
    row.note = 'Unable to validate this input. Keep the original and check the source version.'
  }
  return row
}

export async function audit(inputs, {copies=false}={}) {
  if (!inputs.length) throw new Error('Supply one or more saved JSON files or edition directories')
  const records = readRecords()
  Object.values(records).forEach(r=>validateRecord(r))
  const policies = await policiesFor(records)
  const pin = hash(await bundle())
  const files = copies ? new Map() : null
  const report = {version:1, runtime, presentation:{version:edition,sha256:pin}, campaigns:[], rows:[]}
  for (const [index,input] of inputs.entries()) {
    const source = index+1
    try {
      if (lstatSync(input).isDirectory()) {
        const {rows, receipt} = campaign(resolve(input),policies,pin,source)
        report.campaigns.push(receipt)
        report.rows.push(...rows)
      } else {
        report.rows.push(single(read(input),policies,source,files))
      }
    } catch {
      report.rows.push({source,kind:'Unverified input',status:'Hold',checks:[],
        note:'Check file access, original bytes, inventory, scripts and player sheets. No part of a failed edition is cleared.'})
    }
  }
  report.coverage = [...policies.keys()].map(id=>{
    const attempted = report.rows.filter(row=>row.checks.some(c=>c.id===id))
    const qualified = attempted.filter(row=>row.status==='Review' && row.checks.some(c=>c.id===id && c.eligible))
    return {id, checked:attempted.length, candidates:qualified.length}
  })
  return {report,files}
}

const escape = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;')
const title = value=>escape(value).replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())
const badge = row=>'<strong class="'+(row.status==='Hold'?'amber':'green')+'">'+escape(row.status)+'</strong>'
function detail(row) {
  const name = 'Input '+row.source+(row.number?' / map '+row.number:'')
  const checks = row.checks.map(c=>`<li><b>${title(c.id)}</b> · ${title(c.next)}
    <p>${escape(c.requires)} ${c.eligible?'':escape(c.reason)}</p>
    <p><i>Recovery</i> · ${escape(c.rollback)}</p></li>`).join('')
  const eligible = row.checks.filter(c=>c.eligible).length
  return `<details><summary><span>${escape(name)}</span><span>${escape(row.kind)}</span>
    <span>${row.checks.length?`${eligible} of ${row.checks.length} checks`:'Check blocked'}</span>${badge(row)}</summary>
    <div><p>${escape(row.note)}</p><code>SHA-256 · ${escape(row.sha256||'unavailable')}</code>
    ${row.copy?`<p>Private preview · ${escape(row.copy.file)}</p><code>SHA-256 · ${escape(row.copy.sha256)}</code>`:''}
    <ul>${checks}</ul></div></details>`
}
export function html(report) {
  const held = report.rows.filter(r=>r.status==='Hold').length
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Edition review · Living Maps</title><style>
*{box-sizing:border-box}body{background:#f5f2e9;color:#193937;font:16px/1.5 system-ui;margin:0}
main{max-width:970px;margin:auto;padding:5vw 4vw}header{padding:clamp(18px,4vw,48px);background:#153c3a;color:#fffbea;border-radius:14px}
h1,h2{font:normal clamp(2rem,5vw,3.8rem)/1.1 Georgia;margin:.35em 0}
h2{font-size:1.65rem;margin-top:1.6em}small{letter-spacing:.18em;color:#d3be8e}
section{display:flex;flex-wrap:wrap;gap:1em 2em;font-size:1.15rem}section b{font-size:2rem;margin-right:.25em}
p{max-width:67ch}a{color:#164d50}details{border-top:1px solid #c0c9be}summary{display:grid;grid-template-columns:1.25fr 1fr 1fr auto;gap:.6rem;cursor:pointer;padding:16px 10px;align-items:center}
summary:before{content:"+ ";position:absolute;transform:translateX(-14px)}details[open] summary:before{content:"− "}
summary:hover,details[open]{background:#e6e9de}div{padding:0 16px 16px}strong{border-radius:16px;padding:3px 12px;min-width:85px;text-align:center}
.green{background:#cce5d3;color:#154531}.amber{background:#f5dbac;color:#613514}
li{margin-top:16px}li p{margin:.3em 0}code{display:block;overflow-wrap:anywhere;font-size:.85rem}
@media(max-width:660px){summary{grid-template-columns:1fr auto;font-size:.9rem}ul{padding-left:14px}}
article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(215px,100%),1fr));gap:10px}
article p{display:grid;align-items:start;grid-template-columns:1fr auto;gap:.65rem;margin:0;background:#fffdf7;padding:15px;border:1px solid #e2decd;border-radius:8px}
article span{grid-column:1/-1;height:5px;background:#e2e6df;border-radius:6px}article i{display:block;height:100%;background:#277760;border-radius:6px}
@media print{summary,article p{break-inside:avoid}header{background:transparent;color:#153c3a}small{color:inherit}}
</style></head><body><main><header><small>LIVING MAPS / ENGINE</small><h1>Edition review</h1>
<section><span><b>${report.rows.length-held}</b>for review</span><span><b>${held}</b>on hold</span></section>
<p>Every original stays pinned. Review a candidate on a copy before deciding whether to switch a group or issue a player file.</p></header>
<h2>Runtime checks</h2><p>${escape(report.runtime)} · Presentation ${escape(report.presentation.version)}</p>
<code>Target bundle SHA-256 · ${escape(report.presentation.sha256)}</code>
${report.campaigns.map(c=>`<p>Input ${escape(c.source)} · ${escape(c.active)} map adapters · ${escape(c.historical)} historical entries excluded · ${c.matched?'Bundle matches':'Different bundle'}</p><code>Installed SHA-256 · ${escape(c.installed)}</code>`).join('')}
<h2>Coverage by capability</h2><p>Candidates for review out of inputs checked. One map can qualify for several features.</p>
<article>${report.coverage.map(c=>`<p>${title(c.id)}<b>${c.checked?escape(c.candidates)+' / '+escape(c.checked):'—'}</b>
<span><i style="width:${c.checked?Math.round(c.candidates*100/c.checked):0}%"></i></span></p>`).join('')}</article>
<h2>Eligibility by input</h2><p>Open a row for requirements, limits and recovery. Numbers follow the command arguments and current map inventory order. A presentation check covers the adapter only.</p>
${report.rows.map(detail).join('')}<p><a href="report.json">Machine-readable report</a></p></main></body></html>\n`
}

export async function writeAudit(output,inputs,options) {
  const dest = join(realpathSync(dirname(resolve(output))),basename(resolve(output)))
  for (const input of inputs) {
    const stat=lstatSync(input,{throwIfNoEntry:false})
    if (!stat?.isDirectory() && !stat?.isSymbolicLink()) continue
    const rel=relative(realpathSync(input),dest)
    if (rel!=='..' && !rel.startsWith('..'+sep) && !isAbsolute(rel))
      throw new Error('Keep reports outside the edition directory')
  }
  const {report,files}=await audit(inputs,options)
  mkdirSync(dest)
  const write = (file,content)=>writeFileSync(join(dest,file),content,{flag:'wx'})
  for (const [file,content] of files||[]) write(file,content)
  write('report.json',JSON.stringify(report,null,2)+'\n')
  write('index.html',html(report))
  return report
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const copies = args[0]==='--copies'
  if (copies) args.shift()
  if (args.length<2 || args.some(s=>s.startsWith('--')))
    throw new Error('Usage: node scripts/study-audit.mjs [--copies] NEW_DIRECTORY INPUT ...')
  const report = await writeAudit(args[0],args.slice(1),{copies})
  const held = report.rows.filter(r=>r.status==='Hold').length
  console.log(report.rows.length+' rows, '+held+' held, '+report.rows.filter(r=>r.copy).length+' private copies')
  if (held) process.exitCode=2
}
