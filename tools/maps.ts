// Makes maps of the game from the plans in maps/plans, and says how fair they are.
//
//   node tools/maps.ts NAME ... [--to maps] [--picture FOLDER]
//
//   NAME              a plan, maps/plans/NAME.ts. Without one: all of them
//   --to FOLDER       where the maps go, each into a folder of its own as the game wants them. maps if it is not said
//   --picture FOLDER  a large picture of each as NAME.png, with the starts red, supplies yellow, oil and other tech buildings pink
//   --check           only looks: writes no map
//
// What the parts of a plan are says tools/maps/maker.ts, and docs/maps.md how to write one.

import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { writePng } from '../judge/png.ts'
import { writeCache } from './maps/cache.ts'
import { check } from './maps/check.ts'
import { make } from './maps/finish.ts'
import type { MapPlan } from './maps/maker.ts'
import { writeMap } from './maps/mapfile.ts'
import { draw, writeTga } from './maps/picture.ts'

const home = fileURLToPath(new URL('..', import.meta.url))
const { values, positionals } = parseArgs({ allowPositionals: true, options: { to: { type: 'string', default: join(home, 'maps') }, picture: { type: 'string' }, check: { type: 'boolean' } } })
const plans = join(home, 'maps', 'plans')
const names = positionals.length ? positionals : readdirSync(plans).map(name => name.replace(/\.ts$/, '')).sort()

let isGood = true
for (const name of names) {
  const start = performance.now(), { plan } = await import(pathToFileURL(join(plans, `${name}.ts`)).href) as { plan: MapPlan }
  const made = make(plan)
  console.log(`\n${plan.name}: ${plan.players} players, ${plan.size} by ${plan.size} cells`)
  isGood = check(made) && isGood
  if (values.picture) {
    mkdirSync(values.picture, { recursive: true })
    const { size, pixels } = draw(made, 1200)
    writeFileSync(join(values.picture, `${name}.png`), writePng({ width: size, height: size, rgb: pixels }))
  }
  if (!values.check) {
    const folder = join(values.to, plan.name), file = writeMap(made.file)
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, `${plan.name}.map`), file)
    writeFileSync(join(folder, `${plan.name}.tga`), writeTga(draw(made, 128)))
    writeFileSync(join(folder, 'MapCache.ini'), writeCache(made, file))
    console.log(`${file.length} bytes`)
  }
  console.log(`${((performance.now() - start) / 1000).toFixed(1)} s`)
}
if (!isGood) process.exitCode = 1
