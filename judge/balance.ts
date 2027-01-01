/**
 * Reads a balance set (docs/balance.md) with the numbers and the words of a player's own copy, and says what is wrong with it, what it changes, and the line for the settings of a game.
 *
 *   node judge/balance.ts <folder of Zero Hour, with Generals in ZH_Generals> FILE [--line]
 *   node judge/balance.ts --generals <folder of Generals> FILE
 *   node judge/balance.ts <folder of Zero Hour> --sheet ChinaTankGeneral      the file to begin with that the page writes: all that a side has, with the game's own numbers. It is nobody's but the player's
 *   node judge/balance.ts <folder of Zero Hour> --chance 1-20 [--things 30] [--last 18000]      sets by chance, with numbers at their ends: computers play each of them in the Rust engine, by the rules Optimized with 60 steps a
 *                                                                                             second, on one thread and on three. None may stop, and both have to come to the same
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { applyChanges, GlobalDataFile, signOf } from '../src/engine/all.ts'
import { whyNot } from '../src/packs/check.ts'
import { compile } from '../src/packs/compile.ts'
import { differences } from '../src/packs/differences.ts'
import { sheetOf } from '../src/packs/sheet.ts'
import { setByChance } from './balances.ts'
import { rulesOf } from './battles-rules.ts'
import { Dice } from './dice.ts'

const { values, positionals: [folder, file] } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false }, line: { type: 'boolean', default: false }, sheet: { type: 'string' }, chance: { type: 'string' }, things: { type: 'string', default: '30' }, last: { type: 'string', default: '18000' } } })
if (!folder || (!file && !values.sheet && !values.chance)) throw new Error('usage: node judge/balance.ts [--generals] <folder of the game> FILE [--line]')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
const { maps, sides } = rulesOf(folder, values.generals)
if (values.sheet) {
  const sheet = sheetOf(values.sheet)
  const { mistakes } = compile(sheet.replaceAll(/^ {4}\/\/ /gm, '    '))
  for (const { line, text } of mistakes) console.error(`${line}: ${text}`)
  console.log(sheet)
  process.exit(0)
}
if (values.chance) {
  const [from, to = from] = values.chance.split('-').map(Number) as [number, number?], small = maps.filter(({ players }) => players === 2), to_ = mkdtempSync(join(tmpdir(), 'balance-'))
  let failed = 0
  for (let seed = from; seed <= to!; seed++) {
    const dice = new Dice(seed), text = setByChance(dice, Number(values.things)), { list, mistakes } = compile(text)
    const said = (what: string): void => {
      failed++
      mkdirSync('build/balance', { recursive: true })
      writeFileSync(`build/balance/chance-${seed}.json5`, text)
      console.log(`${seed}: ${what}. The set is in build/balance/chance-${seed}.json5`)
    }
    if (mistakes.length > 0) {
      said(`not fine: ${mistakes.map(({ line, text }) => `${line}: ${text}`).join('; ')}`)
      continue
    }
    const why = whyNot(list)
    if (why !== null) {
      said(`refused: ${why}`)
      continue
    }
    const map = dice.one(small).name, slots = [0, 1].map(() => `C${dice.one([...'EMH'])},-1,${2 + dice.below(sides)},-1,-1`), line = join(to_, 'line')
    writeFileSync(line, list)
    const words = (threads: number): string[] => ['run', 'start', `US=1;SR=0;SC=${dice.one([10000, 50000])};O=N;M=07maps/${map};MC=0;MS=0;SD=${seed};C=100;S=${slots.join(':')}:X:X:X:X:X:X:;`, `balance=${line}`, 'order=fast', 'steps=60', `last=${values.last}`, 'every=3600', `threads=${threads}`]
    const one = words(1), play = (words: string[]): string => execFileSync(join(import.meta.dirname, '../rust/x'), words, { env: { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals'), FAST: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 })
    try {
      const [first, other] = [one, one.with(-1, 'threads=3')].map(play) as [string, string]
      if (first !== other) said('another game on three threads')
      else console.log(`${seed}: ${map}, ${slots.join(' ')}, ${list.length} letters: ${first.trim().split('\n').at(-2)?.slice(0, 220)}`)
    } catch (error) {
      said(`STOPPED on ${map}, ${slots.join(' ')}: ${(error as { stderr: string }).stderr.split('\n').slice(-12).join('\n')}`)
    }
  }
  rmSync(to_, { recursive: true })
  console.log(failed === 0 ? 'all of them played' : `${failed} did not`)
  process.exit(failed === 0 ? 0 : 1)
}
const set = compile(readFileSync(file!, 'utf8'))
for (const { line, text } of set.mistakes) console.error(`${file}:${line}: ${text}`)
for (const { line, text } of set.notes) console.error(`${file}:${line}: note: ${text}`)
if (set.mistakes.length > 0) process.exit(1)
const refused = set.list === '' ? null : whyNot(set.list)
if (refused !== null) throw new Error(`nobody else would take it: ${refused}`)
if (values.line) console.log(set.list)
else {
  const began = performance.now(), all = differences(set.list || 'B1**')
  console.log(`${set.name} ${set.version}${set.by === '' ? '' : ` by ${set.by}`}, ${signOf(set.list)}, ${set.list.length} letters${set.pro === '' ? '' : `, pro rules ${set.pro}`}`)
  for (const { title, sides, what } of all) console.log(`  ${title}${sides.length === 0 ? '' : ` (${sides.join(', ')})`}: ${what.join(', ')}`)
  console.log(`looked at in ${(performance.now() - began).toFixed(0)} ms`)
  applyChanges(set.list)
  applyChanges('')
}
