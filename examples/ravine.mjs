import { readFileSync, writeFileSync } from 'node:fs'
import { createEngine, readFile } from '../engine/ravine/survey.mjs'
import * as streets from '../engine/ravine/district/index.mjs'
import * as interiors from '../engine/ravine/rooms/index.mjs'
const game=createEngine(streets,interiors)
for(const cfg of JSON.parse(readFileSync(new URL('ravine.json',import.meta.url)))){
  const saved=game.save(game.generate(cfg))
  game.open(readFile(saved))
  writeFileSync(new URL('../_output/ravine/wave-'+cfg.wave+'.json',import.meta.url),saved+'\n')
}
