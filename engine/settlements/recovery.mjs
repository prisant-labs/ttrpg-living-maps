// Node-only rehearsal store. No Field, browser storage, library or player adapter.
import {createHash} from 'node:crypto'
import {existsSync,lstatSync,mkdtempSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {open,route} from './model.mjs'
import {fromDistrict} from './district.mjs'
import {preview,checkStudy,fitsStudy,runtime} from './detail-edition.mjs'
import {length,sample} from './walk.mjs'

const digest=text=>createHash('sha256').update(text).digest('hex')
const token=(...items)=>digest(JSON.stringify(items))
function requireThat(ok){
  if(!ok)throw Error('Recovery held. Keep existing files and review the inputs and approval again.')
}
function exact(value,keys){
  requireThat(value&&Object.getPrototypeOf(value)===Object.prototype&&
    Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)))
}
function data(text){
  requireThat(typeof text==='string'&&text.length<=1_000_000)
  return JSON.parse(text)
}
function load(file){
  const info=lstatSync(file)
  requireThat(info.isFile()&&info.size<=4_000_000)
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(file))
  requireThat(text.length<=1_000_000)
  return text
}
function verifyDir(path){requireThat(lstatSync(path).isDirectory())}

// This intentionally small visit vocabulary cannot express player disclosure,
// profile changes, rewards, hidden places, stairs or a free-walk pose.
function replay(text,hash,world){
  if(text===undefined)return []
  const saved=data(text)
  exact(saved,['schema','edition','parties'])
  requireThat(saved.schema==='guided-rehearsal/1'&&saved.edition===hash&&
    Array.isArray(saved.parties)&&saved.parties.length>0&&saved.parties.length<=2)
  const seen=new Set()
  return saved.parties.map(p=>{
    exact(p,['party','target','closed','metres'])
    requireThat(['A','B'].includes(p.party)&&!seen.has(p.party)&&world.targets.includes(p.target)&&
      Array.isArray(p.closed)&&new Set(p.closed).size===p.closed.length&&Number.isFinite(p.metres)&&p.metres>=0)
    seen.add(p.party)
    const path=route(world,p.target,p.closed)
    requireThat(path.length&&p.metres<=length(path))
    return {path:path.map(n=>n.id),pose:sample(path,p.metres)}
  })
}

function prepare(source,visits){
  const input=data(source),original=digest(source)
  const district=input?.units==='relative'&&!['format','version','runtime'].some(k=>Object.hasOwn(input,k))
  const family=district?'district':Object.hasOwn(input,'runtime')?'study':'settlement'
  let omissions=null
  if(district){
    requireThat(visits===undefined)
    const report=fromDistrict(input).report
    omissions={...report.omitted,landmarks:report.omitted.landmarks.length,
      roofApproximations:report.roofApproximations.length}
  }
  const study=preview(family==='settlement'?open(source):input)
  requireThat(fitsStudy(study.world))
  const candidate=JSON.stringify(study),upgrade=digest(candidate)
  const reopened=checkStudy(data(candidate))
  const world=family==='settlement'?input:study.world
  requireThat(JSON.stringify(world)===JSON.stringify(reopened.world))
  const before=replay(visits,original,world)
  const files={'original.json':source,'study.json':candidate}
  if(visits!==undefined){
    const next=JSON.stringify({...data(visits),edition:upgrade})
    const after=replay(next,upgrade,reopened.world)
    requireThat(JSON.stringify(before)===JSON.stringify(after))
    files['original-visits.json']=visits
    files['study-visits.json']=next
  }
  const hashes=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,digest(v)]))
  const report={schema:'recovery/1',family,runtime,hashes,omissions,
    geometry:district?'approximate-footprints':'unchanged',parties:before.length,
    review:district?'author-review':'gm-review',playerCopy:false}
  report.previewDigest=token(report)
  files['receipt.json']=JSON.stringify(report)
  return {files,report,world:reopened.world}
}

export function inspectRecovery(source,visits){
  return prepare(source,visits).report
}

function fromFiles(source,visits){
  return prepare(load(source),visits===undefined?undefined:load(visits))
}

// Keep every unsuccessful staging directory apart from the chosen path.
// A rename publishes only a complete set. Never overwrite an existing file.
function publish(path,files,check){
  verifyDir(dirname(path))
  requireThat(!existsSync(path))
  const temp=mkdtempSync(join(dirname(path),'.staging-'))
  for(const [name,text] of Object.entries(files)){
    const file=join(temp,name)
    writeFileSync(file,text,{flag:'wx',flush:true,mode:0o600})
    requireThat(load(file)===text)
  }
  // A brief Windows sharing lock can outlive the last file close.
  // Recheck every input and the destination before another rename.
  for(let attempt=0;;attempt++){
    check()
    requireThat(!existsSync(path))
    try{return renameSync(temp,path)}
    catch(error){
      if(process.platform!=='win32'||attempt>=4||
         !['EBUSY','EPERM','EACCES'].includes(error.code))throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,25*2**attempt)
      verifyDir(temp)
      for(const [name,text] of Object.entries(files))requireThat(load(join(temp,name))===text)
    }
  }
}

function eventFor(report,epoch,action,parent,visits){
  const approval=token(report.previewDigest,epoch,action,parent,visits)
  return {epoch,action,parent,visits,approval}
}
function reopen(dir){
  verifyDir(dir)
  const input=join(dir,'original-visits.json')
  const {report,files,world}=fromFiles(join(dir,'original.json'),existsSync(input)?input:undefined)
  for(const [name,expected] of Object.entries(files))requireThat(load(join(dir,name))===expected)
  const list=readdirSync(dir).filter(f=>!f.startsWith('.staging-')&&!Object.hasOwn(files,f))
  requireThat(list.length<=1024&&list.every(f=>/^choice-[1-9][0-9]*$/.test(f)))
  let selected='original',parent=report.previewDigest,visitHash=report.hashes['original-visits.json']??null
  for(let i=1;i<=list.length;i++){
    const step=join(dir,'choice-'+i)
    verifyDir(step)
    const raw=load(join(step,'choice.json')), {action}=data(raw)
    if(action==='activate'||action==='restore'){
      requireThat(action===(selected==='original'?'activate':'restore'))
      selected=action==='activate'?'study':'original'
      visitHash=report.hashes[selected+'-visits.json']??null
    }else if(action==='advance'){
      requireThat(selected==='study'&&report.parties>0)
      const next=load(join(step,'visits.json'))
      replay(next,report.hashes['study.json'],world)
      requireThat(roster(next)===roster(files['study-visits.json']))
      visitHash=digest(next)
    }else{
      requireThat(action==='rewind'&&selected==='study'&&report.parties>0)
      visitHash=report.hashes['study-visits.json']
    }
    const expected=eventFor(report,i,action,parent,visitHash)
    requireThat(JSON.stringify(expected)===raw)
    parent=expected.approval
  }
  const epoch=list.length+1
  const next=action=>eventFor(report,epoch,action,parent,
    report.hashes[(action==='restore'?'original':'study')+'-visits.json']??null)
  const change=next(selected==='original'?'activate':'restore')
  const status={...report,selected,visitHash,revision:list.length,next:change.action,approval:change.approval}
  if(selected==='study'&&report.parties>0&&visitHash!==report.hashes['study-visits.json'])
    status.rewindApproval=next('rewind').approval
  return {report,world,files,status,change,epoch,parent,next}
}
function roster(text){
  return data(text).parties.map(p=>p.party).sort().join()
}

export function recoveryStatus(directory){
  return reopen(resolve(directory)).status
}

export function copyRecovery(source,directory,previewDigest,visits){
  const dir=resolve(directory)
  const {files,report}=fromFiles(source,visits)
  requireThat(report.previewDigest===previewDigest)
  if(!existsSync(dir))publish(dir,files,()=>{
    requireThat(fromFiles(source,visits).report.previewDigest===previewDigest)
  })
  const status=recoveryStatus(dir)
  requireThat(status.previewDigest===previewDigest)
  return status
}

// The journal represents a choice inside the rehearsal only. Bind the
// operator's separate confirmation to exact inputs and the prior choice.
export function selectRecovery(directory,action,approval,source,visits){
  const dir=resolve(directory)
  const {report,world,files,status,change,epoch,parent,next}=reopen(dir)
  let event=change
  const extra={}
  if(action==='rewind'){
    requireThat(status.rewindApproval)
    event=next('rewind')
  }else if(action==='advance'||action==='compare-visit'){
    requireThat(status.selected==='study'&&report.parties>0)
    const updated=load(source)
    replay(updated,report.hashes['study.json'],world)
    requireThat(roster(updated)===roster(files['study-visits.json']))
    event=eventFor(report,epoch,'advance',parent,digest(updated))
    if(action==='compare-visit')return {...status,next:'advance',approval:event.approval}
    extra['visits.json']=updated
  }
  requireThat(action===event.action&&approval===event.approval&&epoch<=1024)
  publish(join(dir,'choice-'+epoch),{'choice.json':JSON.stringify(event),...extra},()=>{
    if(action==='activate')requireThat(fromFiles(source,visits).report.previewDigest===report.previewDigest)
    if(action==='advance')requireThat(load(source)===extra['visits.json'])
    requireThat(reopen(dir).parent===parent)
  })
  return recoveryStatus(dir)
}
