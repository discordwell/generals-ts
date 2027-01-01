/**
 * Plays each known fault of the original in a small game of its own, without the repairs and with them (docs/repairs.md), and beside it what has to go on working. test/knownfaults.test.ts looks at the single places in the code.
 *
 *   node judge/faults.ts <folder of Zero Hour, with Generals in ZH_Generals> [--only tunnel,crate] [--large] [--at-once 4]
 *
 * It says of each scene what happens in the game without repairs and in the one with them, and ends with 1 when a fault does not happen in the first or happens in the second, or something right does not work in one of them. By the rules for large
 * battles (--large) some do not happen in the first either. Those of number 4 are played by judge/faults/both.ts, in both engines. What a scene needs it finds in the player's own files by what it is, not by its name. Each game has a process of its own.
 */
import { execFile } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'
import { REPAIRS } from '../src/engine/all.ts'
import { complained, sides } from './faults/complained.ts'
import { forbidden } from './faults/forbidden.ts'
import { openGame, type Result, type Scenes } from './faults/lab.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { only: { type: 'string', default: '' }, large: { type: 'boolean', default: false }, 'at-once': { type: 'string', default: '4' }, scene: { type: 'string' }, closed: { type: 'boolean', default: false } },
})
const [game] = positionals
if (!game) throw new Error('usage: node judge/faults.ts <folder of Zero Hour> [--only tunnel,crate] [--large]')

const scenes: Scenes = { ...forbidden, ...complained }

if (values.scene) {
  openGame(game, values.closed ? REPAIRS : 0, values.large, sides[values.scene])
  console.log(JSON.stringify(scenes[values.scene]!()))
  process.exit(0)
}
const names = Object.keys(scenes).filter(name => !values.only || values.only.split(',').includes(name)), results = new Map<string, Result | string>()
const games = names.flatMap(name => [false, true].map(isClosed => ({ name, isClosed })))
await Promise.all(Array.from({ length: Number(values['at-once']) }, async () => {
  for (let next = games.shift(); next; next = games.shift()) {
    const { name, isClosed } = next
    try {
      const { stdout } = await promisify(execFile)(process.execPath, [...process.execArgv, process.argv[1]!, game, '--scene', name, ...(values.large ? ['--large'] : []), ...(isClosed ? ['--closed'] : [])])
      results.set(`${name} ${isClosed}`, JSON.parse(stdout.trim().split('\n').at(-1)!) as Result)
    } catch (error) {
      results.set(`${name} ${isClosed}`, String((error as { stderr?: string }).stderr ?? error).split('\n').find(line => /Error/.test(line)) ?? String(error))
    }
  }
}))
let isWrong = false
for (const name of names) {
  const [open, closed] = [false, true].map(isClosed => results.get(`${name} ${isClosed}`)!) as [Result | string, Result | string]
  const isRight = typeof open !== 'string' && typeof closed !== 'string' && (open.fault || values.large) && !closed.fault && open.right && closed.right
  isWrong ||= !isRight
  const say = (result: Result | string): string => (typeof result === 'string' ? result : `${result.says}${result.right ? '' : ', AND WHAT IS RIGHT DOES NOT WORK'}`)
  console.log(`${!isRight ? 'WRONG   ' : (open as Result).fault ? 'repaired' : 'absent  '} ${name}: ${say(open)} | ${say(closed)}`)
}
process.exit(isWrong ? 1 : 0)
