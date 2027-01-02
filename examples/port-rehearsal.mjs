// Run this file with Node for a read-only preview. No path or save is accepted.
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {portEditions} from '../engine/settlements/edition-changes.mjs'
import {route} from '../engine/settlements/model.mjs'
import {fromPort} from './settlements.mjs'

const ports = portEditions(fromPort)

export function legacyPorts() {
  const survey = {
    formatVersion:1, revision:1, units:'illustrative metres', axes:'x east, z south, y elevation',
    terraces:[
      {west:-40,east:40,north:-6,south:26,y:3},
      {west:-40,east:40,north:-32,south:-6,y:12},
      {west:-40,east:40,north:-52,south:-32,y:24}
    ]
  }
  return [
    {
      ...survey, key:'sedge',name:'Sedge Quay',
      channel:{west:-5,east:5,head:-32,mouth:26,level:0},
      bridge:{id:'span',name:'Stone arch',west:-6,east:6,z:18,width:5,y:3},
      stair:{name:'Sedge steps',width:4},door:{site:'heron',x:18,z:10,width:2.6},
      walk:[[-19,12,-11],[-19,12,-6],[-19,3,6],[-19,3,18],[0,3,18],[18,3,18],[18,3,10],[18,3,4]],
      sites:[{id:'heron',name:'Heron Inn',x:18,z:4,y:3,w:14,d:12,floors:2,type:'inn',roofMaterial:'verdigris'}],
      annotations:{stone:['blue',2]}
    },
    {
      ...structuredClone(survey), key:'wick',name:'Wick Haven',
      channel:{west:-10,east:6,head:-32,mouth:26,level:1},
      bridge:{id:'span',name:'Timber span',west:-12,east:9,z:20,width:4,y:3},
      stair:{name:'Wick steps',width:5},door:{site:'bell',x:25,z:8,width:2},
      walk:[[-30,12,-18],[-30,12,-6],[-27,3,8],[-27,3,20],[-2,3,20],[25,3,20],[25,3,8],[25,3,2]],
      sites:[
        {id:'spire',name:'Tower',x:27,z:-20,y:12,w:8,d:8,floors:3,type:'belfry',roofMaterial:'verdigris'},
        {id:'bell',name:'Bell Hall',x:25,z:2,y:3,w:12,d:12,floors:2,type:'hall',roofMaterial:'clay'}
      ],
      annotations:{timber:['oak',1]}
    }
  ]
}

// A consistency check over both copies, never a credential or a signature.
function approval(old, city) {
  return createHash('sha256').update(JSON.stringify([old,city])).digest('hex')
}

export function previewPort(old) {
  const {from,to,changes,city} = ports.previewMigration(old)
  return {
    port:city.key, name:city.name, from,to,
    changes:[...changes, 'Remove the legacy formatVersion marker'],
    roofs:city.sites.map(s=>[s.id,s.roof]), waypoints:city.route.length,
    approval:approval(old,city)
  }
}

export function applyCopy(old, confirmed) {
  if (confirmed !== previewPort(old).approval) throw new Error('Preview the current port before applying')
  const original = JSON.stringify(old)
  const city = JSON.parse(JSON.stringify(ports.migrate(old)))
  if (approval(old,city) !== confirmed) throw new Error('Converted copy differs from preview')
  const survey = fromPort(city)
  if (!route(survey,'inside').length || route(survey,'inside',[city.bridge.id]).length)
    throw new Error('Unexpected bridge route')
  return {
    city,
    rollback(current) {
      const restored = ports.rollbackMigration(current,JSON.parse(original))
      if (JSON.stringify(restored) !== original) throw new Error('Original could not be restored')
      return restored
    }
  }
}

function run(args) {
  const examples = legacyPorts()
  if (!args.length) {
    for (const old of examples) {
      const p = previewPort(old)
      console.log(p.name+' · preview only · format '+p.from+' → '+p.to)
      console.log(p.changes.join(' · '))
      console.log(p.waypoints+' waypoints · '+p.roofs.map(([id,roof])=>id+' keeps '+roof).join(' · '))
      console.log('Annotations stay on the port copy. The projected survey omits them.')
      console.log('node examples/port-rehearsal.mjs --apply-copy '+p.port+' '+p.approval)
    }
    return
  }
  const [operation,key,token] = args
  const source = examples.find(p=>p.key===key)
  if (args.length!==3 || operation!=='--apply-copy' || !source)
    throw new Error('Run node examples/port-rehearsal.mjs for the two supported commands')
  const {city,rollback} = applyCopy(source,token)
  rollback(city)
  console.log(city.name+' · reopened in memory · bridge closure verified · exact rollback verified')
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { run(process.argv.slice(2)) }
  catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
