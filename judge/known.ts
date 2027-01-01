/**
 * What a player's own units tell him of whom he does not see (docs/seen-only.md, Orders): somebody is told to attack one who then drives off into the dark, and turns there. In a match that a machine plays for all the attacker has to go on to where the other one was seen last, and no
 * farther. Everybody who can shoot and move goes after the quickest one that he can hit, and so each way in which the engine goes after somebody has its turn.
 *
 *   node judge/known.ts <folder of Zero Hour, with Generals in ZH_Generals> [--truth]
 *
 * --truth   as in a game of each against all on their own machines, where he goes on after him: most have to, or this finds nothing
 */
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { KindOfType as K, StealthUpdateModuleData } from '../src/engine/all.ts'
import { factions, type Kind, listKinds } from './seconds/kinds.ts'
import { playInProgram } from './seconds/program.ts'
import type { Line, Scene } from './seconds/scene.ts'
import { openEngine } from './seconds/typescript.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: { truth: { type: 'boolean', default: false } } })
if (!game) throw new Error('usage: node judge/known.ts <folder of Zero Hour> [--truth]')
const WIDTH = 4000, ATTACKER = 5, RUNNER = 6, MIDDLE = WIDTH / 2
/** When he turns and is long out of sight, and when it ends. */
const TURNS = 12, ENDS = 40
/** What a unit may still roll on, and the cells by which a side sees, in units of the map */
const SLACK = 60

openEngine(game, false, [])
const kinds = listKinds().filter(({ makers }) => makers.length > 0)
const speedOf = ({ template }: Kind): number => Math.max(0, ...[...template.friend_getAIModuleInfo()?.m_locomotorTemplates.values() ?? []].flat().map(locomotor => locomotor?.m_maxSpeed ?? 0))
const isOnGround = (kind: Kind): boolean => kind.moves && !kind.flies && speedOf(kind) > 0
// Ground is hit by all who are asked here. The one who runs is the quickest that nobody hides.
const runner = kinds.filter(kind => isOnGround(kind) && kind.is(K.KINDOF_VEHICLE) && !kind.modules.some(({ data }) => data instanceof StealthUpdateModuleData && data.m_innateStealth)).sort((a, b) => speedOf(b) - speedOf(a))[0]!
const attackers = kinds.filter(kind => isOnGround(kind) && kind.weapons.some(({ weapons }) => weapons.some(({ anti }) => anti & 2)) && kind.range < 400 && speedOf(kind) < speedOf(runner))
const sides = factions().slice(0, 2).map(({ name }) => name) as [string, string]
const scenes: Scene[] = attackers.map((kind, i) => {
  const far = kind.radius + runner.radius + 0.9 * kind.range
  return {
    name: `${i}`, width: WIDTH, factions: sides, seed: 1, end: ENDS, lines: [
      [0, 'clear'], [0, 'put', ATTACKER, kind.name, 1, MIDDLE, 400, Math.PI / 2], [0, 'put', RUNNER, runner.name, 2, MIDDLE, 400 + far, Math.PI / 2], [0, 'health', RUNNER, 100000], [0, 'dark', 1], [0, 'watch', ATTACKER], [0, 'watch', RUNNER],
      [1, 'move', RUNNER, MIDDLE, 3600], [1.2, 'attack', ATTACKER, RUNNER], [TURNS, 'move', RUNNER, 300, 3600],
    ],
  }
})

process.env['FAST'] = '1'
const { answers } = playInProgram(`${resolve(import.meta.dirname, '../rust/x')} run seconds --threads 4${values.truth ? '' : ' --known'}`, scenes, { rate: 60, rules: 'optimized', isGenerals: false, game })

let isAll = true, went = 0
for (const [i, lines] of answers.entries()) {
  const places = (of: number): Line[] => lines.filter(([, verb, who]) => verb === 'place' && who === of), lost = lines.filter(([, verb, who]) => verb === 'seen' && who === RUNNER).at(-1), stopped = lines.find(([, verb]) => verb === 'stopped')
  if (stopped) {
    isAll = false
    console.log(`scene ${i} stopped: ${stopped.slice(2).join(' ')}`)
  }
  if (!lost || lost[3] !== 'no') continue // He was seen to the end: whoever shoots at him so far keeps him in sight.
  const last = places(RUNNER).filter(([at]) => at <= lost[0]).at(-1)!, own = places(ATTACKER), at = ([, , , x, y]: Line): [number, number] => [x as number, y as number], [x, y] = at(last)
  const beyond = Math.max(...own.filter(([second]) => second > lost[0]).map(line => at(line)[1] - y)), aside = Math.max(...own.map(line => Math.abs(at(line)[0] - x)))
  if (beyond > SLACK || aside > SLACK) {
    went++
    if (!values.truth) console.log(`scene ${i}: lost at ${lost[0]} s, and the attacker goes ${beyond.toFixed(0)} farther and ${aside.toFixed(0)} aside`)
  }
}
const isRight = isAll && (values.truth ? went > attackers.length / 3 : went === 0)
console.log(`${attackers.length} of those who can attack: ${went} go after somebody whom their side does not see. ${isRight ? 'yes' : 'NO'}`)
process.exit(isRight ? 0 : 1)
