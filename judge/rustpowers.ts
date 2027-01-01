/**
 * Holds special powers and abilities in the Rust engine (rust/powers) against this one with everything that the state has: the scenes of judge/seconds.ts, in which each power is used on each kind of target, saved some seconds after the order, and then
 * judge/rustjudge.ts from there.
 *
 *   node judge/rustpowers.ts <folder of Zero Hour, with Generals in ZH_Generals> [--unit NAME,NAME] [--only power,income] [--at 1.1,3,8,20] [--keep DIR] [-- WORDS FOR rustjudge]
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, SaveCode, SaveFileType, XferDisk } from '../src/engine/all.ts'
import { worldOf } from './seconds/cells.ts'
import { experiments } from './seconds/experiments.ts'
import { factions, listKinds } from './seconds/kinds.ts'
import { pack, WIDTHS } from './seconds/pack.ts'
import { openEngine, playInTypeScript } from './seconds/typescript.ts'

const split = process.argv.indexOf('--'), words = process.argv.slice(2, split < 0 ? undefined : split), rest = split < 0 ? [] : process.argv.slice(split + 1)
const { values, positionals: [game] } = parseArgs({ args: words, allowPositionals: true, options: { unit: { type: 'string' }, only: { type: 'string', default: 'power' }, at: { type: 'string', default: '1.1,3,8,20' }, keep: { type: 'string' } } })
if (!game) throw new Error('usage: node judge/rustpowers.ts <folder of Zero Hour>')
openEngine(game, false, WIDTHS)
const kinds = listKinds(), world = worldOf(kinds, factions()), wanted = values.unit?.split(',')
for (const name of wanted ?? []) if (!kinds.some(kind => kind.name === name)) throw new Error(`there is no ${name}: node judge/seconds.ts <folder> --list says what there is`)
const chosen = wanted ? kinds.filter(kind => wanted.includes(kind.name)) : kinds.filter(kind => kind.makers.length > 0)
const sides = ['America', 'China'].map(side => world.factions.find(faction => faction.side === side)!.name) as [string, string]
const cells = experiments(chosen, world, values.only.split(',')).flat().filter(({ how }) => !/, (Upgrade|scrap|veteran|elite)/.test(how))
const folder = values.keep ?? mkdtempSync(join(tmpdir(), 'rustpowers-'))
mkdirSync(folder, { recursive: true })
const files: string[] = []
pack(cells, sides).forEach(({ scene, cells }, number) => {
  for (const end of values.at.split(',').map(Number)) {
    const file = join(folder, `${number}-${end}.sav`)
    playInTypeScript({ ...scene, seed: 3, end }, { isGenerals: false, after() {
      if (G.TheGameState!.saveGame('power.sav', 'power', SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) throw new Error('it cannot be saved')
      writeFileSync(file, XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory('power.sav'))!)
    } })
    files.push(file)
  }
  console.log(`${number}: ${cells.map(({ cell }) => `${cell.kind.name} ${cell.how}`).join(' | ')}`)
})
execFileSync(process.execPath, [join(resolve(import.meta.dirname, '..'), 'judge/rustjudge.ts'), game, ...files, ...rest], { stdio: 'inherit' })
process.exit(0)
