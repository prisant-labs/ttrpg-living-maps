import {readFileSync,lstatSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inspectRecovery,copyRecovery,recoveryStatus,selectRecovery} from '../engine/settlements/recovery.mjs'

const text=path=>{
  const stat=lstatSync(path)
  if(!stat.isFile()||stat.size>4_000_000)throw Error()
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(path))
}

export function run(args){
  try{
    if(!Array.isArray(args)||!args.every(x=>typeof x==='string'&&x.length))throw Error()
    const [action,a,b,c,d]=args,n=args.length
    if(action==='inspect'&&(n===2||n===3))return inspectRecovery(text(a),b&&text(b))
    if(action==='copy'&&(n===4||n===5))return copyRecovery(a,b,c,d)
    if(action==='status'&&n===2)return recoveryStatus(a)
    if(action==='activate'&&(n===4||n===5))return selectRecovery(b,action,c,a,d)
    if(['restore','rewind'].includes(action)&&n===3)return selectRecovery(a,action,b)
    if(action==='compare-visit'&&n===3)return selectRecovery(a,action,undefined,b)
    if(action==='advance'&&n===4)return selectRecovery(a,action,c,b)
    throw Error()
  }catch{
    throw Error('Recovery held. Verify the local files, command, review digest and current selection. Original retained.')
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(run(process.argv.slice(2)),null,2))}
  catch(error){console.error(error.message);process.exitCode=1}
}
