/**
 * Two rows of units against each other for the same money, as "Try it" in the page does it beside a balance set, natively:
 *
 *   node judge/rows.ts <folder of Zero Hour, with Generals in ZH_Generals> --one Raptor --other "China: Battlemaster" [--money 5000] [--set FILE] [--fights 24] [--seconds 120] [--keep FILE]
 *
 * Names are those of docs/balance.md. --keep: the settings of each fight, a line each, for rust/x run line rows FILE and for rust/x run line tell.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { GlobalDataFile, mountFolder } from '../src/engine/all.ts'
import { compile } from '../src/packs/compile.ts'
import { type Found, Names } from '../src/packs/names.ts'
import { count, FIELD, fightsOf } from '../src/packs/rows.ts'
import { settingsOfFight } from '../src/browser/page/watchrows.ts'
import { rulesOf } from './battles-rules.ts'
import { nodeFolder } from './disk.ts'

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: { one: { type: 'string' }, other: { type: 'string' }, money: { type: 'string', default: '5000' }, set: { type: 'string' }, fights: { type: 'string', default: '24' }, seconds: { type: 'string', default: '120' }, keep: { type: 'string' }, threads: { type: 'string', default: '8' } } })
if (!folder || !values.one || !values.other) throw new Error('usage: node judge/rows.ts <folder of Zero Hour> --one NAME --other NAME')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
const ours = resolve(import.meta.dirname, '../maps/hidden', FIELD.name)
rulesOf(folder, false)
mountFolder(`Maps\\${FIELD.name}`, nodeFolder(ours))
const text = values.set ? readFileSync(values.set, 'utf8') : '', { list, mistakes } = text === '' ? { list: '', mistakes: [] } : compile(text)
if (mistakes.length > 0) throw new Error(mistakes.map(({ line, text }) => `line ${line}: ${text}`).join('\n'))
const names = new Names(), inner = (name: string): string => {
  const found = names.find(name), his = (one: Found): boolean => one.kind === 'Object' && names.ofSide(one.side).some(it => it.name === one.name), it = typeof found === 'string' ? null : found.find(his)
  if (!it) throw new Error(typeof found === 'string' ? found : `${name} is no unit`)
  return it.name
}
const began = performance.now(), fights = fightsOf(text, list, { one: inner(values.one), other: inner(values.other), money: Number(values.money) }), each = Math.ceil(Number(values.fights) / 2)
const asked = fights.flatMap(fight => (settings => Array.from({ length: each }, (_, seed) => ({ fight, settings: settings(seed + 1) })))(settingsOfFight(fight)))
console.log(`asked in ${Math.round(performance.now() - began)} ms`)
const file = values.keep ?? join(mkdtempSync(join(tmpdir(), 'rows-')), 'settings')
writeFileSync(file, asked.map(({ settings }) => settings).join('\n'))
const from = performance.now(), answers = execFileSync(join(import.meta.dirname, '../rust/x'), ['run', 'line', 'rows', file, `seconds=${values.seconds}`, `threads=${values.threads}`, `maps=${resolve(ours, '..')}`], { env: { ...process.env, ZEROHOUR: resolve(folder), GENERALS: resolve(folder, 'ZH_Generals'), FAST: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim().split('\n')
console.log(`fought in ${Math.round(performance.now() - from)} ms`)
for (const isOwn of fights.some(fight => !fight.isOwn) ? [false, true] : [true]) {
  const its = asked.flatMap(({ fight }, i) => (fight.isOwn === isOwn ? [{ ...fight, said: answers[i]!, left: answers[i]!.split(' ').slice(1).map(Number) as [number, number] }] : [])), [a, b] = its[0]!.rows, { wins, draws, all } = count(its)
  console.log(`${isOwn ? "the game's own numbers" : 'the set'}: ${a.count} x ${a.title} ($${a.price}) against ${b.count} x ${b.title} ($${b.price}): ${wins} of ${all} won, ${draws} without an end`)
  for (const isTurned of [false, true]) console.log(`  ${isTurned ? 'the other way' : 'as they stand'}: ${its.filter(it => it.isTurned === isTurned).map(({ said }) => said.replaceAll(' ', '/')).join(' ')}`)
}
