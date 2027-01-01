// Makes maps of the game from the plans in maps/plans, and says how fair they are.
//
//   node tools/maps.ts NAME ... [--to maps] [--picture FOLDER]
//
//   NAME              a plan, maps/plans/NAME.ts, or the path of one that ends in .ts. Without one: all of them
//   --to FOLDER       where the maps go, each into a folder of its own as the game wants them. maps if it is not said
//   --picture FOLDER  a large picture of each as NAME.png, with the starts red, supplies yellow, oil and other tech buildings pink
//   --check           only looks: writes no map
//   --keep            a file that is another one than before: the one before goes to old-maps beside that folder, where recordings that were made on it find it
//
// What the parts of a plan are says tools/maps/maker.ts, and docs/maps.md how to write one.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { writePng } from '../judge/png.ts'
import { oldOne, writeCache } from './maps/cache.ts'
import { check } from './maps/check.ts'
import { make } from './maps/finish.ts'
import type { MapPlan } from './maps/maker.ts'
import { writeMap } from './maps/mapfile.ts'
import { draw, writeTga } from './maps/picture.ts'
import { makeScape } from './maps/scape/finish.ts'
import type { Plan } from './maps/scape/making.ts'

const home = fileURLToPath(new URL('..', import.meta.url))
const { values, positionals } = parseArgs({ allowPositionals: true, options: { to: { type: 'string', default: join(home, 'maps') }, picture: { type: 'string' }, check: { type: 'boolean' }, keep: { type: 'boolean' } } })
const plans = join(home, 'maps', 'plans')
const names = positionals.length ? positionals : readdirSync(plans).map(name => name.replace(/\.ts$/, '')).sort()

let isGood = true
for (const name of names) {
  const start = performance.now(), { plan } = await import(pathToFileURL(name.endsWith('.ts') ? resolve(name) : join(plans, `${name}.ts`)).href) as { plan: MapPlan | Plan }
  const made = 'build' in plan ? make(plan) : makeScape(plan)
  console.log(`\n${plan.name}: ${plan.players} players, ${made.width - 2 * made.border} by ${made.height - 2 * made.border} cells`)
  isGood = check(made) && isGood
  if (values.picture) {
    mkdirSync(values.picture, { recursive: true })
    writeFileSync(join(values.picture, `${basename(name, '.ts')}.png`), writePng(draw(made, 1200)))
  }
  if (!values.check) {
    const folder = join(values.to, plan.name), file = writeMap(made)
    mkdirSync(folder, { recursive: true })
    const path = join(folder, `${plan.name}.map`), before = values.keep && existsSync(path) ? readFileSync(path) : null
    if (before && Buffer.compare(before, file) !== 0) {
      const old = oldOne(plan.name, before, readFileSync(join(folder, 'MapCache.ini'), 'utf8'), new Date()), to = join(values.to, '../old-maps', old.name)
      mkdirSync(to, { recursive: true })
      writeFileSync(join(to, `${old.name}.map`), before)
      writeFileSync(join(to, 'MapCache.ini'), old.cache)
    }
    writeFileSync(path, file)
    writeFileSync(join(folder, `${plan.name}.tga`), writeTga(draw(made, 128)))
    writeFileSync(join(folder, 'MapCache.ini'), writeCache(plan.name, made, file))
    console.log(`${file.length} bytes`)
  }
  console.log(`${((performance.now() - start) / 1000).toFixed(1)} s`)
}
if (!isGood) process.exitCode = 1
