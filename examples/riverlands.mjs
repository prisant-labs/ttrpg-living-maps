import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { generate } from '../engine/generation/world.mjs'
import { saveMap, tide, openMap } from '../engine/geography/storm.mjs'

const recipes=JSON.parse(readFileSync(new URL('riverlands.json',import.meta.url),'utf8'))
const out=new URL('../_output/crossings/',import.meta.url)
mkdirSync(out,{recursive:true})
for(const {wave,kind,seed,edits,flooded=false} of recipes){
  const world=generate(kind,seed,edits,wave)
  const survey=saveMap(tide(world,flooded))
  const file=JSON.stringify(survey)
  openMap(JSON.parse(file))
  writeFileSync(new URL('wave-'+wave+'.json',out),file+'\n')
}
