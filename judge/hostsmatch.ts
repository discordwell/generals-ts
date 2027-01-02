/**
 * What the host of a room can do with a match that a machine plays for all (docs/hosted.md): ten who play, of whom one comes late, one who watches ten seconds later than they play, two machines, and the relay's end of them. The host asks for a pause, one gets another name, the match goes back a
 * minute and goes on, the host ends it, and the match that is over is played again out of what was written down. In the pause the machine that leads dies. Every guest has to hear all of it, no letter may be spoilt, and the orders of all count to the end.
 *
 *   node judge/hostsmatch.ts <folder of Zero Hour, with Generals in ZH_Generals> [--late 10]      who watches is so many seconds behind. With more than 60 they still watch when all others have gone
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { settingsOf } from '../src/net/machines.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { withOurMaps } from './ourmaps.ts'

const { values: { late: lateWord }, positionals: [given] } = parseArgs({ allowPositionals: true, options: { late: { type: 'string', default: '10' } } })
if (!given) throw new Error('usage: node judge/hostsmatch.ts <folder of Zero Hour>')
const PLAYERS = 10, PORTS = [8171, 8172], NAME = 'abcd-1'
/** Seconds by which the one who watches is behind, and that the guests stay */
const LATE = Number(lateWord), STAY = 230 + 2 * LATE
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), place = join(root, 'build/hostsmatch')
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1', THREADS: '3' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds)), children: ChildProcess[] = []
process.on('exit', () => {
  for (const child of children) child.kill('SIGKILL')
  rmSync(folder, { recursive: true, force: true })
})

const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
if (built.status !== 0) throw new Error('rust/host cannot be built')
const program = built.stdout.trim().split('\n').at(-1)!
rmSync(place, { recursive: true, force: true })
mkdirSync(place, { recursive: true })
const secret = randomBytes(32).toString('hex'), key = join(place, 'key'), file = join(place, 'tickets')
writeFileSync(key, secret)
/** `said`: all that it has said so far. */
function begin(words: readonly string[]): { child: ChildProcess; said: () => string; over: Promise<unknown> } {
  const child = spawn(program, words, { env, stdio: ['ignore', 'pipe', 'inherit'] })
  children.push(child)
  let said = ''
  child.stdout.setEncoding('utf8').on('data', (more: string) => { said += more })
  return { child, said: () => said, over: new Promise(done => child.once('exit', done)) }
}
const machine = (i: number): ReturnType<typeof begin> => begin(['stand', `port=${PORTS[i]}`, `key=${key}`, `save=${join(place, `save-${i}`)}`, `other=127.0.0.1:${PORTS[1 - i]}`])
const plays = PORTS.map((_, i) => machine(i))
const machines = new PlayingMachines(PORTS.map(port => `ws://127.0.0.1:${port}`).join('+'), secret)
const faults: string[] = [], has = (is: boolean, what: string): void => void (is || faults.push(what))
async function until(is: () => boolean, seconds: number, what: string): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !is(); await sleep(50)) if (performance.now() > end) return void faults.push(`after ${seconds} s not yet: ${what}`)
}
await until(() => machines.areThere, 60, 'a machine is there')
await sleep(1500)

const tickets = Array.from({ length: PLAYERS + 1 }, () => new Uint8Array(randomBytes(16))), slotOf = (i: number): number => (i < PLAYERS ? i : 255)
const seats = Array.from({ length: PLAYERS }, (_, slot) => ({ place: slot, kind: 'player', name: '', values: new Map() })) as unknown as Parameters<typeof settingsOf>[0]['seats']
const values = new Map([['map', 'maps\\meridian\\meridian.map'], ['cash', '10000'], ['rules', '1']])
const begun = machines.begin({
  name: NAME, number: 1, settings: settingsOf({ seats, values }, 77), steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: LATE, gathering: 60, host: tickets[0]!, map: new Uint8Array(0),
  seats: tickets.map((ticket, i) => ({ ticket, slot: slotOf(i), name: `N${i}`, away: 0 })),
}, { isBeside: false, isMany: true, isLent: true })
has(begun, 'a machine begins')
writeFileSync(file, tickets.map((ticket, i) => `ticket ${slotOf(i)} ${Buffer.from(ticket).toString('hex')}\n`).join(''))
// The tenth player is the last of those who have a ticket in this file, and the one who watches comes by himself.
writeFileSync(join(place, 'watcher'), `ticket 255 ${Buffer.from(tickets[PLAYERS]!).toString('hex')}\n`)
const watcher = begin(['guests', `at=${PORTS.map(port => `127.0.0.1:${port}`).join(',')}`, `tickets=${join(place, 'watcher')}`, `seconds=${STAY}`, 'orders=0'])
const guests = begin(['guests', `at=${PORTS.map(port => `127.0.0.1:${port}`).join(',')}`, `tickets=${file}`, `count=${PLAYERS}`, `seconds=${STAY}`, 'last=9', 'pause=25', 'orders=300'])
const now = (): number => machines.stateOf(NAME)?.seconds ?? 0
// He asks for a pause when he has played for 25 seconds, and takes it back seven seconds later. In the middle of it the machine dies.
await until(() => now() >= 15, 120, 'second 15')
let stoodAt = 0, last = -1
await until(() => {
  if (now() !== last) [last, stoodAt] = [now(), performance.now()]
  return performance.now() - stoodAt > 2500
}, 40, 'the pause')
const dead = machines.stands.findIndex(stand => stand?.match === NAME)
has(dead >= 0, 'nobody leads in the pause')
plays[dead]?.child.kill('SIGKILL')
await until(() => machines.stands[1 - dead]?.match === NAME, 15, 'the other machine has gone on')
plays.push(machine(dead))
await until(() => now() >= 70, 120, 'second 70')
machines.name(NAME, tickets[3]!, 'Player 12')
await until(() => (machines.stateOf(NAME)?.back ?? 0) > 0, 70, 'a state to go back to')
const back = machines.stateOf(NAME)?.back ?? 0, before = now()
machines.back(NAME, back)
await until(() => now() > 0 && now() < before - 5, 10, 'it has gone back')
// Of a match that was shorter than a minute nothing stays.
const end = Math.max(back + 8, 65, LATE + 5)
await until(() => now() >= end, end + 20, 'and goes on')
await sleep(1000)
machines.over(NAME)
await until(() => machines.stateOf(NAME)?.isOver ?? false, 5, 'the end')
await Promise.all([guests.over, watcher.over])
const lines = guests.said().trim().split('\n')
has(lines.length === PLAYERS, `${lines.length} guests of ${PLAYERS}`)
for (const line of lines) {
  const who = line.split(':')[0]!, told = /told: (.*?)(?:; saw|$)/.exec(line)?.[1] ?? '', isLast = who === `guest ${PLAYERS - 1}`
  has(/, 0 spoilt/.test(line), `${who} got letters that could not be read`)
  // Those of his last moments, when it was over already.
  has(Number(/, (\d+) not yet/.exec(line)?.[1] ?? Infinity) < 12, `${who} is not heard any more`)
  has(isLast || /waits for N9 and 0 more/.test(told), `${who} has not heard for whom it waits`)
  has(isLast || /waits for nobody/.test(told), `${who} has not heard that it waits no more`)
  has(/paused by 'N0' for 180/.test(told), `${who} has not heard of the pause`)
  has(/3 is Player 12/.test(told), `${who} has not heard the other name`)
  has(new RegExp(`back to (${back}|${back + 1}|${back + 2})`).test(told), `${who} has not gone back`)
  has(/saw the end/.test(line), `${who} has not seen the end`)
}
const late = watcher.said().trim()
has(Number(/(\d+) letters/.exec(late)?.[1] ?? 0) > 1000 && /, 0 spoilt/.test(late), 'whoever watches later gets letters, and can read them')
has(/saw the end/.test(late), 'whoever watches later has not seen the end')
console.log(lines.slice(0, 2).concat(lines.at(-1)!, late).join('\n'))

// What is left of it, and once more
machines.end(NAME)
await sleep(2500)
machines.close()
for (const { child } of plays) child.kill('SIGKILL')
const past = join(place, `save-${1 - dead}-past`), kept = existsSync(past) ? readdirSync(past) : []
has(kept.length === 1, `one match stays, and not ${kept.length}`)
if (kept.length === 1) {
  const again = begin(['again', `log=${join(past, kept[0]!)}`, 'port=8173', 'watchers=1'])
  await until(() => /ticket 255/.test(again.said()), 60, 'the match of the past')
  writeFileSync(file, again.said())
  const looks = begin(['guests', 'at=127.0.0.1:8173', `tickets=${file}`, 'seconds=40', 'orders=0'])
  await looks.over
  console.log(looks.said().trim())
  has(/as far as (3\d|4\d)/.test(looks.said()) && /, 0 spoilt/.test(looks.said()), 'whoever looks at it again sees it go')
}
console.log(plays.map(({ said }, i) => `-- machine ${i}\n${said().trim()}`).join('\n'))
for (const text of plays.map(({ said }) => said())) for (const line of text.split('\n')) if (/differ|panicked|cannot|is not kept/.test(line)) faults.push(line)
console.log(faults.length === 0 ? 'the host can do all of it' : `${faults.length} FAULTS\n${faults.join('\n')}`)
process.exit(faults.length === 0 ? 0 : 1)
