/**
 * A match that a machine plays is saved and goes on at another machine (docs/multiplayer.md, "Another day"), as large as one wants and without a page: how large is what is kept, how long does it take to get it, does anybody notice, and has everybody
 * his army again?
 *
 *   node judge/savedmatch.ts <folder of Zero Hour, with Generals in ZH_Generals> [--computers 62] [--minutes 15] [--level MH] [--map Meridian] [--threads 8]
 *
 * Two guests that a program makes are there, and on the second day only one of them.
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Army } from '../src/net/protocol.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  computers: { type: 'string', default: '62' }, minutes: { type: 'string', default: '15' }, level: { type: 'string', default: 'MH' }, map: { type: 'string', default: 'Meridian' }, threads: { type: 'string', default: '8' },
} })
if (!given) throw new Error('usage: node judge/savedmatch.ts <folder of Zero Hour> [--computers 62] [--minutes 15], see the head of this file')
const PORTS = [8181, 8182], DAY = 'day-2', PEOPLE = 2
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), place = join(root, 'build/savedmatch')
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1', THREADS: values.threads }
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
const secret = randomBytes(32).toString('hex'), key = join(place, 'key')
writeFileSync(key, secret)

interface Running { child: ChildProcess; said: () => string }
function begin(name: string, words: readonly string[]): Running {
  const child = spawn(program, words, { env, stdio: ['ignore', 'pipe', 'inherit'] })
  children.push(child)
  let said = ''
  child.stdout.setEncoding('utf8').on('data', (more: string) => {
    said += more
    for (const line of more.split('\n')) if (/clock at|broken|panicked|differ|cannot|begins with/.test(line)) console.log(`[${name}] ${line.trim().slice(0, 300)}`)
  })
  return { child, said: () => said }
}
async function until<T>(what: string, seconds: number, is: () => T | null | undefined | false): Promise<T> {
  for (const end = Date.now() + seconds * 1000; ; await sleep(50)) {
    const found = is()
    if (found) return found
    if (Date.now() > end) throw new Error(`${what} does not come`)
  }
}
const guests = (day: number, tickets: readonly string[], seconds: number): Running => {
  const file = join(place, `tickets-${day}`)
  writeFileSync(file, tickets.map(line => `${line}\n`).join(''))
  return begin(`guests ${day}`, ['guests', `at=127.0.0.1:${PORTS[day - 1]}`, `tickets=${file}`, `seconds=${seconds}`, 'orders=0'])
}
const machineAt = (day: number, words: readonly string[]): { running: Running; machines: PlayingMachines } => {
  const running = begin(`day ${day}`, [...words, `port=${PORTS[day - 1]}`, `key=${key}`, `save=${join(place, `save-${day}`)}`, `maps=${join(root, 'maps')}`])
  return { running, machines: new PlayingMachines(`ws://127.0.0.1:${PORTS[day - 1]}`, secret) }
}
const inAll = (armies: readonly Army[]): string => `${armies.length} armies of computers with ${armies.reduce((sum, { units }) => sum + units, 0)} units and ${armies.reduce((sum, { buildings }) => sum + buildings, 0)} buildings`

let isRight = false
try {
  const one = machineAt(1, ['play', `map=${values.map}`, `people=${PEOPLE}`, `computers=${values.computers}`, `level=${values.level}`])
  const tickets = (await until('the match', 180, () => one.running.said().match(/^ticket .*$/gm)?.length === PEOPLE && one.running.said().match(/^ticket .*$/gm))) as string[]
  const minutes = Number(values.minutes), watching = guests(1, tickets, minutes * 60 * 3)
  const name = await until('its name', 60, () => one.machines.stands[0]?.match)
  const now = (): number => one.machines.stateOf(name)?.seconds ?? 0
  await until(`minute ${minutes}`, minutes * 60 * 4, () => now() >= minutes * 60)
  const before = one.machines.armiesOf(name), from = performance.now(), second = now()
  one.machines.save(name)
  const saved = await until('the match as it is', 300, () => one.machines.savedOf(name)), took = performance.now() - from
  console.log(`saved at second ${saved.seconds}, asked at ${second}: ${(saved.bytes.length / 1e6).toFixed(1)} MB, here after ${(took / 1000).toFixed(1)} s. ${inAll(before)}`)
  await sleep(3000)
  const clock = now() - second
  console.log(`the clock went on by ${clock} s in ${((performance.now() - from) / 1000).toFixed(1)} s`)
  one.machines.close()
  one.running.child.kill('SIGKILL')
  watching.child.kill('SIGKILL')

  const two = machineAt(2, ['stand']), ticket = (): Uint8Array => randomBytes(16), [own, others] = [ticket(), ticket()]
  await until('the second machine', 180, () => two.machines.areThere)
  const start = performance.now()
  two.machines.begin({ name: DAY, number: 1, settings: '', steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 120, seats: [{ ticket: own, slot: 0, name: 'Fred', away: 0 }, { ticket: others, slot: 1, name: 'Ann', away: 0 }], host: own, map: new Uint8Array(0) }, { isBeside: false, isMany: true, isLent: true }, { bytes: saved.bytes, absent: [1] })
  guests(2, [`ticket 0 ${Buffer.from(own).toString('hex')}`], 120)
  await until('the second day', 300, () => (two.machines.stateOf(DAY)?.seconds ?? 0) >= saved.seconds && two.running.said().includes('the match begins with'))
  const began = performance.now() - start, after = await until('its armies', 20, () => two.machines.armiesOf(DAY).length > 0 && two.machines.armiesOf(DAY)), at = two.machines.stateOf(DAY)!.seconds
  console.log(`the second day goes on at second ${at}, ${(began / 1000).toFixed(1)} s after the word for it: ${inAll(after)}`)
  await sleep(10_000)
  const later = two.machines.stateOf(DAY)!.seconds
  const strange = before.filter(({ slot, units, buildings }) => {
    const now = after.find(army => army.slot === slot)
    return !now || Math.abs(now.units - units) > Math.max(5, units / 4) || Math.abs(now.buildings - buildings) > Math.max(3, buildings / 4)
  })
  // What the computers have is told each five seconds, and meanwhile they fight on.
  if (strange.length > before.length / 10) throw new Error(`${strange.length} of ${before.length} armies are others: ${JSON.stringify(strange.slice(0, 5))}`)
  if (later < at + 5) throw new Error(`the clock of the second day goes from ${at} to ${later} in ten seconds`)
  isRight = true
} catch (error) {
  console.log(`NO: ${String(error)}`)
}
console.log(isRight ? 'yes: it goes on at another machine as it was' : 'NO')
process.exit(isRight ? 0 : 1)
