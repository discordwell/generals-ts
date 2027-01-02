// How much of our own models a player fetches for what stands on a map from the start, in all its states: whole, damaged and in ruins, by the map's own weather and hour. What the armies bring is not in it.
//
//   node tools/models/onmap.ts GAME [NAME]   the heaviest ten maps of GAME, which holds both games, or those with NAME in their names with each file. The maps of this repository are among them

import { readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Engine from '../../src/engine/all.ts'
import { readMap } from '../../src/formats/map.ts'
import { readOwnModel } from '../../src/formats/ownmodel.ts'
import { mapsIn } from '../maps/all.ts'
import { picturesBeside } from './beside.ts'
import { startGame } from './game.ts'
import { besideOf, readStore, type Stored } from './list.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))

/** All models that things of this kind may show by this weather and at this hour: no script of the game changes either, and a page reads no others (src/engine/readahead.ts). */
function modelsOf(thing: string, isNight: boolean, isSnowy: boolean): Set<string> {
  const modules = Engine.G.TheThingFactory!.findTemplate(thing, false)?.getDrawModuleInfo()
  return new Set(Array.from({ length: modules?.getCount() ?? 0 }, (_, i) => modules!.getNthData(i)!.getAsW3DModelDrawModuleData())
    .flatMap(data => data?.getStatesForTimeAndWeather(isNight, isSnowy) ?? []).map(({ m_modelName }) => m_modelName.toLowerCase()).filter(name => name !== ''))
}
/** Those that lie in models/ itself, as the store would name them */
const lyingHere = (): Stored[] => readdirSync(join(root, 'models')).filter(name => name.endsWith('.glb')).map(name => {
  const content = readFileSync(join(root, 'models', name)), model = readOwnModel(content, name)
  return { name, sum: '', size: content.length, replaces: model.replaces, pictures: picturesBeside(model) }
})

/** `towns`: bytes of those that are neither a soldier's, a vehicle's nor an army's building. A mission has whole armies standing there, and those come with the page. */
export interface Heavy { map: string; bytes: number; towns: number; files: Stored[] }
/** The heaviest first. `store` is the list as it would be. startGame has to have been there. */
export function weigh(game: string, store: readonly Stored[] = readStore()): Heavy[] {
  const standing = new Map<string, Stored>(), models = new Map<string, Set<string>>()
  for (const one of [...store, ...lyingHere()]) for (const model of one.replaces ?? []) standing.set(model, one)
  return [...mapsIn(game), ...mapsIn(join(root, 'maps'))].map(([map, file]) => {
    const files = new Set<Stored>(), { things, world, lights } = readMap(file)
    const isNight = lights.hour === Engine.TimeOfDay.TIME_OF_DAY_NIGHT, isSnowy = world.some(({ name, value }) => name === 'weather' && value === Engine.Weather.WEATHER_SNOWY)
    for (const thing of new Set(things.map(({ name }) => name))) {
      const then = `${thing} ${isNight} ${isSnowy}`
      let own = models.get(then)
      if (!own) models.set(then, (own = modelsOf(thing, isNight, isSnowy)))
      for (const model of own) {
        const one = standing.get(model)
        if (one) for (const file of [one, ...(one.sum ? one.pictures ?? [] : []).map(picture => besideOf(store, one.name, picture))]) files.add(file)
      }
    }
    const sum = (files: Stored[]): number => files.reduce((sum, { size }) => sum + size, 0)
    return { map: basename(map.replaceAll('\\', '/')), bytes: sum([...files]), towns: sum([...files].filter(({ name }) => name.startsWith('towns/'))), files: [...files] }
  }).sort((a, b) => b.bytes - a.bytes)
}

if (process.argv[1] === import.meta.filename) {
  const [game, name] = process.argv.slice(2)
  if (!game) throw new Error('usage: node tools/models/onmap.ts GAME [NAME]')
  startGame(game)
  const all = weigh(game), mb = (bytes: number): string => `${(bytes / 1e6).toFixed(2)} MB`
  for (const { map, bytes, towns, files } of name ? all.filter(({ map }) => map.toLowerCase().includes(name.toLowerCase())) : all.slice(0, 10)) {
    console.log(`${map}: ${mb(bytes)} in ${files.length} files, ${mb(towns)} of it its towns`)
    if (name) for (const { name, size } of files.toSorted((a, b) => b.size - a.size)) console.log(`  ${mb(size)} ${name}`)
  }
  process.exit()
}
