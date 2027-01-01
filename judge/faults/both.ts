/**
 * Plays the scenes of shared.ts in both engines: by the rules of the original, by those of Optimized as they were before the newest repairs, and by those of today.
 *
 *   node judge/faults/both.ts <folder of Zero Hour, with Generals in ZH_Generals> [--only pilots,armor] [--here] [--log]
 *
 * --here   only the engine in TypeScript, which needs no Rust
 * --log    also all that happened
 *
 * It ends with 1 when a fault does not happen by the older rules or happens by the newest ones, or something right does not work. Some do not happen in the fast order of the Rust engine in the first place, as that of the pilots: there whoever claims something has his turn before those who get in.
 */
import { parseArgs } from 'node:util'
import { G, REPAIRS } from '../../src/engine/all.ts'
import { factions } from '../seconds/kinds.ts'
import { playInProgram } from '../seconds/program.ts'
import type { Line } from '../seconds/scene.ts'
import { openEngine, playInTypeScript } from '../seconds/typescript.ts'
import { Log, sceneOf, sharedScenes, WIDTH } from './shared.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { only: { type: 'string', default: '' }, here: { type: 'boolean', default: false }, log: { type: 'boolean', default: false } } }), [game] = positionals
if (!game) throw new Error('usage: node judge/faults/both.ts <folder of Zero Hour> [--only pilots,armor] [--here]')
openEngine(game, false, [WIDTH])
const all = sharedScenes(), names = Object.keys(all).filter(name => !values.only || values.only.split(',').includes(name)), sides = ['America', 'China'].map(side => factions().find(faction => faction.side === side)!.name) as [string, string]
const scenes = names.map(name => sceneOf(name, all[name]!, sides, 3))

interface Rules { says: string; repairs: number; rate: number }
const ORIGINAL: Rules = { says: 'Original', repairs: 0, rate: 30 }, before = (rate: number): Rules => ({ says: `before, ${rate}`, repairs: REPAIRS - 1, rate }), now = (rate: number): Rules => ({ says: `now, ${rate}`, repairs: REPAIRS, rate })
const inTypeScript = ({ repairs }: Rules): Line[][] => scenes.map(scene => playInTypeScript(scene, { isGenerals: false, behind: repairs ? `R1:F${repairs}:` : '' }))
const inRust = ({ repairs, rate }: Rules): Line[][] => {
  const { answers, missing } = playInProgram(`rust/x run seconds --threads 4 --repairs ${repairs}`, scenes, { rate, rules: repairs ? 'optimized' : 'original', isGenerals: false, game: game! })
  for (const what of missing) console.log(`Rust lacks ${what}`)
  return answers
}
const runs = [{ engine: 'TypeScript', play: inTypeScript, rules: [ORIGINAL, before(30), now(30)] }, ...(values.here ? [] : [{ engine: 'Rust', play: inRust, rules: [ORIGINAL, before(30), now(30), before(60), now(60)] }])]
const said = new Map<string, string[]>(names.map(name => [name, []]))
let isWrong = false
for (const { engine, play, rules } of runs) for (const rule of rules) play(rule).forEach((lines, i) => {
  const name = names[i]!, stopped = lines.find(([, verb]) => verb === 'stopped'), { fault, right, says } = stopped ? { fault: false, right: false, says: stopped.slice(2).join(' ') } : all[name]!.read(new Log(lines)), isGone = engine === 'Rust' && rule.repairs > 0, isGood = right && (isGone ? !fault || rule.repairs < REPAIRS : fault === (rule.repairs < REPAIRS))
  isWrong ||= !isGood
  if (values.log) console.log(`${name}, ${engine}, ${rule.says}\n${lines.map(line => `  ${line.join(' ')}`).join('\n')}`)
  said.get(name)!.push(`${isGood ? '        ' : 'WRONG   '} ${engine.padEnd(10)} ${rule.says.padEnd(10)} ${fault ? 'fault   ' : 'no fault'} ${says}${right ? '' : ', AND WHAT IS RIGHT DOES NOT WORK'}`)
})
for (const [name, lines] of said) console.log([name, ...lines].join('\n'))
G.TheGameEngine = null
process.exit(isWrong ? 1 : 0)
