/**
 * Several matches at once on one machine (tools/machine/places.sh), begun by a relay as rooms do it: what each costs, whether their clocks go as they should, and what falls when one of them is killed.
 *
 *   node judge/places.ts <folder of Zero Hour, with Generals in ZH_Generals> [--places 8] [--minutes 12] [--computers 8] [--level MH] [--watchers 8] [--kill 5] [--pairs] [--large] [--processors 2] [--memory 2]
 *
 * Needs what `node tools/machine.ts pack FOLDER` has made, and systemd. In each match so many computers play, and so many guests without a page get letters of all that happens: more than players get. In minute --kill the program of the third match is killed, a
 * minute later all of its place, and then its memory runs out. Each time it has to be there again by itself, and the others may not notice. --large: beside them a match of 64 computers, in a group without a limit that comes before the others. At the end the relay ends all
 * matches, and each has to have left its record. --pairs: each place has one that stands by for it, as on a second machine, and whichever plays is killed twice.
 */
import { type ChildProcess, execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { type AddressInfo } from 'node:net'
import { availableParallelism, loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Match } from '../src/net/machines.ts'
import { PlayingMachines, STEP } from '../tools/relay/machines.ts'
import { Rooms } from '../tools/relay/rooms.ts'

const { values } = parseArgs({ allowPositionals: true, options: {
  places: { type: 'string', default: '8' }, minutes: { type: 'string', default: '12' }, computers: { type: 'string', default: '8' }, level: { type: 'string', default: 'MH' }, watchers: { type: 'string', default: '8' }, kill: { type: 'string', default: '0' },
  large: { type: 'boolean', default: false }, pairs: { type: 'boolean', default: false }, processors: { type: 'string', default: '0' }, memory: { type: 'string', default: '0' }, map: { type: 'string', default: 'Meridian' }, port: { type: 'string', default: '8300' },
} })
const count = Number(values.places), minutes = Number(values.minutes), kill = Number(values.kill), port = Number(values.port)
const root = resolve(import.meta.dirname, '..'), packed = join(root, 'build/machine'), place = join(root, 'build/places')
if (!existsSync(join(packed, 'places.sh'))) throw new Error('node tools/machine.ts pack FOLDER comes first')
rmSync(place, { recursive: true, force: true })
mkdirSync(place, { recursive: true })
cpSync(packed, place, { recursive: true })
const secret = randomBytes(32).toString('hex'), sum = `call:${createHash('sha256').update(secret).digest('hex')}`
const key = randomBytes(32).toString('hex'), second = { place: join(root, 'build/places-second'), secret: randomBytes(32).toString('hex'), units: 'match-second', port: port + 500 }
writeFileSync(join(place, 'key'), key)
writeFileSync(join(place, 'secret'), secret)
if (values.pairs) {
  rmSync(second.place, { recursive: true, force: true })
  cpSync(place, second.place, { recursive: true })
  writeFileSync(join(second.place, 'secret'), second.secret)
}
const env = { ...process.env, XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR ?? `/run/user/${process.getuid!()}` }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const systemctl = (...words: string[]): string => spawnSync('systemctl', ['--user', ...words], { env, encoding: 'utf8' }).stdout.trim()
const script = (...words: (string | number)[]): string => execFileSync(join(place, 'places.sh'), words.map(String), { env, encoding: 'utf8' })
const unitsOf = (i: number): string[] => [`match-place-${i}`, ...values.pairs ? [`${second.units}-${i}`] : []]

const LARGE = 'match-place-large', NET = 'match-place-trial-ends', children = new Set<ChildProcess>()
/** The programs are no children of this one. When somebody kills it they end by themselves, since nobody touches this file any more. */
const beat = join(place, 'beat'), touch = (): void => writeFileSync(beat, '')
touch()
setInterval(touch, 5000).unref()
spawnSync('systemd-run', ['--user', '--quiet', '--collect', `--unit=${NET}`, 'bash', '-c', `while [ $(($(date +%s) - $(stat -c %Y '${beat}' || echo 0))) -lt 40 ]; do sleep 5; done; systemctl --user stop ${[...Array.from({ length: count }, (_, i) => unitsOf(i)).flat(), LARGE].join(' ')}`], { env, stdio: 'inherit' })
const end = (): void => {
  for (const child of children) child.kill('SIGKILL')
  systemctl('stop', ...Array.from({ length: count }, (_, i) => unitsOf(i)).flat(), LARGE, NET)
  for (const folder of [place, second.place]) rmSync(join(folder, 'game'), { recursive: true, force: true })
}
process.on('exit', end)
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(signal, () => process.exit(1))

// The relay, in this program
const other = randomBytes(32).toString('hex'), sumOf = (secret: string): string => `call:${createHash('sha256').update(secret).digest('hex')}`, machines = new PlayingMachines([`${sum}*${count}${values.pairs ? `+${sumOf(second.secret)}*${count}` : ''}`, ...values.large ? [sumOf(other)] : []].join(','), ''), rooms = new Rooms({ hasList: false })
const relay = createServer((_, response) => response.writeHead(404).end())
rooms.letPlay(machines)
rooms.take(relay)
await new Promise<void>(done => relay.listen(0, '127.0.0.1', done))
const address = `127.0.0.1:${(relay.address() as AddressInfo).port}`
console.log(`worker: ${availableParallelism()} processors, ${/model name\s*:\s*(.*)/.exec(readFileSync('/proc/cpuinfo', 'utf8'))?.[1]}, ${Math.round(Number(/cpu MHz\s*:\s*(.*)/.exec(readFileSync('/proc/cpuinfo', 'utf8'))?.[1]))} MHz now, load ${loadavg()[0]!.toFixed(1)}`)
console.log(script('up', count, values.processors, Math.round(Number(values.memory) * 1024), port, STEP, values.pairs ? `127.0.0.1:${second.port}` : '-', `http://${address}`).trim())
if (values.pairs) execFileSync(join(second.place, 'places.sh'), ['up', count, values.processors, Math.round(Number(values.memory) * 1024), second.port, STEP, `127.0.0.1:${port}`, `http://${address}`].map(String), { env: { ...env, UNITS: second.units } })
if (values.large) {
  const own = join(place, 'large')
  mkdirSync(own)
  writeFileSync(join(own, 'secret'), other)
  writeFileSync(join(own, 'run.sh'), `cd ${own}
while :; do node ../calls.mjs ${port - STEP} secret ../key http://${address}; sleep 1; done &
export ZEROHOUR=${place}/game GENERALS= MODS=yes THREADS=8
exec ../host keep stand port=${port - STEP} at=127.0.0.1 key=../key save=save`)
  execFileSync('systemd-run', ['--user', '--quiet', '--collect', `--unit=${LARGE}`, `--setenv=PATH=${process.env.PATH}`, '-p', 'CPUWeight=1000', '-p', 'OOMPolicy=continue', '-p', `StandardOutput=append:${own}/log`, '-p', `StandardError=append:${own}/log`, 'bash', join(own, 'run.sh')], { env, stdio: 'inherit' })
}
const all = count + Number(values.large)
for (let i = 0; machines.places.free < all; ++i) {
  if (i > 100) throw new Error(`only ${machines.places.free} of ${all} places are there:\n${script('look')}`)
  await sleep(200)
}

const levels = values.level.split(''), slots = (many: number): string => `${Array.from({ length: many }, (_, i) => `C${levels[i % levels.length]},-1,-1,-1,-1:`).join('')}${'X:'.repeat(Math.max(0, 8 - many))}`
function begin(name: string, computers: number, guests: number): void {
  const seats = Array.from({ length: guests }, (_, i) => ({ ticket: randomBytes(16), slot: 255, name: `Watcher ${i + 1}`, away: 0 }))
  const match: Match = { name, number: 1, settings: `US=1;SR=0;SC=10000;O=N;M=07maps/${values.map};MC=0;MS=0;SD=${randomBytes(4).readUInt32LE() >>> 1};C=100;S=${slots(computers)}R1:;`, steps: 60, wait: { each: 30, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 120, seats, host: seats[0]!.ticket, map: new Uint8Array(0) }
  if (!machines.begin(match, { isBeside: false, isMany: computers > 8, isLent: true })) throw new Error(`no place for ${name}`)
  const tickets = join(place, `${name}.tickets`)
  writeFileSync(tickets, seats.map(({ ticket, slot }) => `ticket ${slot} ${ticket.toString('hex')}\n`).join(''))
  // What they take is no part of what a match costs, and no match waits for them.
  children.add(spawn('nice', ['-n', '19', join(place, 'host'), 'guests', `at=${address}/${name}`, `tickets=${tickets}`, `seconds=${minutes * 60 + 20}`, 'orders=0', 'blind=yes'], { stdio: ['ignore', openSync(join(place, `${name}.guests`), 'w'), 'inherit'] }))
}
const names = Array.from({ length: count }, (_, i) => `m${i}`)
if (values.large) begin('large', 64, 64)
for (const name of names) {
  begin(name, Number(values.computers), Number(values.watchers))
  await sleep(100)
}

/** Of a group of the system: processor seconds so far, the share of its periods in which it had to wait for its limit, and its memory now and at most, in MB */
function groupOf(unit: string): { used: number; waited: number; memory: number; most: number } {
  const folder = `/sys/fs/cgroup${systemctl('show', unit, '-p', 'ControlGroup', '--value')}`, read = (name: string): string => existsSync(join(folder, name)) ? readFileSync(join(folder, name), 'utf8') : ''
  const stat = (name: string): number => Number(new RegExp(`^${name} (\\d+)`, 'm').exec(read('cpu.stat'))?.[1] ?? 0)
  return { used: stat('usage_usec') / 1e6, waited: stat('nr_throttled') / Math.max(1, stat('nr_periods')), memory: Number(read('memory.current')) / 1e6, most: Number(read('memory.peak')) / 1e6 }
}
const logOf = (folder: string): string => existsSync(join(place, folder, 'log')) ? readFileSync(join(place, folder, 'log'), 'utf8') : ''
const folders = [...names.map((_, i) => `place-${i}`), ...values.large ? ['large'] : []], unitOf = (folder: string): string => folder === 'large' ? LARGE : `match-${folder}`
/** How far each match is, by what the relay hears each second */
const secondsOf = (name: string): number | null => machines.stateOf(name)?.seconds ?? null
const faults: string[] = [], began = Date.now()
const everybody = [...names, ...values.large ? ['large'] : []]
/** Who was behind the clock on the wall by how many seconds when it was looked last */
const late = new Map<string, number>()
let victim = -1

async function falls(what: string, act: () => void): Promise<void> {
  // Some may have been slow before, which is no fault of the one that falls.
  const earlier = new Map(everybody.map(name => [name, secondsOf(name) ?? 0]))
  await sleep(10_000)
  const speed = new Map(everybody.map(name => [name, ((secondsOf(name) ?? 0) - earlier.get(name)!) / 10]))
  const before = new Map(everybody.map(name => [name, secondsOf(name)])), name = names.find(name => folderOf(name) === victim)!, from = Date.now()
  act()
  await sleep(1500)
  let back = 0
  while (Date.now() - from < 60_000) {
    if ((secondsOf(name) ?? 0) > (before.get(name) ?? 0)) {
      back = Date.now() - from
      break
    }
    await sleep(50)
  }
  const took = (Date.now() - from) / 1000, held = everybody.filter(other => other !== name && (secondsOf(other) ?? 0) - (before.get(other) ?? 0) < took * speed.get(other)! * 0.7 - 2)
  console.log(`${what}: ${back === 0 ? 'NOT BACK after a minute' : `its clock went on after ${(back / 1000).toFixed(1)} s`}; of the ${everybody.length - 1} others ${held.length === 0 ? 'none stood still' : `${held.join(', ')} stood still`}`)
  if (back === 0) faults.push(`${what}: the match is not back`)
  if (held.length > 0) faults.push(`${what}: ${held.length} others have stood still`)
}
/** The one of its two that plays */
const playing = (i: number): string => unitsOf(i)[Math.max(0, machines['pairs'][i]!.machines.findIndex(machine => machine === machines['pairs'][i]!.leads(names.find(name => folderOf(name) === i)!)))]!
/** The program itself, and not what starts it again */
const programOf = (unit: string): number => Number(spawnSync('bash', ['-c', `for pid in $(cat /sys/fs/cgroup${systemctl('show', unit, '-p', 'ControlGroup', '--value')}/cgroup.procs); do tr '\\0' ' ' < /proc/$pid/cmdline | grep -q '^[^ ]*host stand ' && echo $pid; done`], { encoding: 'utf8' }).stdout.trim())

/** Processor seconds of the guests so far */
const ofGuests = (): number => [...children].reduce((sum, { pid }) => {
  const words = existsSync(`/proc/${pid}/stat`) ? readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ').at(-1)!.split(' ') : []
  return sum + (Number(words[11] ?? 0) + Number(words[12] ?? 0)) / 100
}, 0)
/** What others have taken from this machine below it, and all that there was */
const taken = (): [number, number] => {
  const all = readFileSync('/proc/stat', 'utf8').split('\n')[0]!.split(/\s+/).slice(1, 9).map(Number)
  return [all[7]!, all.reduce((a, b) => a + b, 0)]
}
let last = folders.map(folder => groupOf(unitOf(folder))), before = taken(), guests = ofGuests()
// Computers beat each other after half an hour or more.
for (let minute = 1; minute <= minutes && !everybody.every(name => machines.stateOf(name)?.isOver ?? true); ++minute) {
  await sleep(began + minute * 60_000 - Date.now())
  const now = folders.map(folder => groupOf(unitOf(folder))), passed = (Date.now() - began) / 1000
  // A place that was killed has begun to count anew.
  const used = now.map(({ used }, i) => Math.max(0, used - (used < last[i]!.used ? 0 : last[i]!.used)) / 60), behind = everybody.map(name => passed - (secondsOf(name) ?? 0)), lost = everybody.map((name, i) => behind[i]! - (late.get(name) ?? behind[i]!))
  everybody.forEach((name, i) => late.set(name, behind[i]!))
  const small = used.slice(0, count), worst = Math.max(...lost.slice(0, count))
  console.log(`minute ${minute}: small ones ${(small.reduce((a, b) => a + b, 0) / count).toFixed(2)} processors each (${Math.max(...small).toFixed(2)} at most), ${Math.round(now.slice(0, count).reduce((sum, { memory }) => sum + memory, 0) / count)} MB (${Math.round(Math.max(...now.slice(0, count).map(({ most }) => most)))} at most); the slowest clock lost ${Math.max(0, worst).toFixed(0)} s of this minute, ${lost.slice(0, count).filter(it => it > 1.5).length} lost more than one${values.large ? `; the large one ${used.at(-1)!.toFixed(2)} processors, ${Math.round(now.at(-1)!.memory)} MB, lost ${Math.max(0, lost.at(-1)!).toFixed(0)} s` : ''}; the guests ${((ofGuests() - guests) / 60).toFixed(2)} processors; load ${loadavg()[0]!.toFixed(1)}, ${/some.*avg60=([\d.]+)/.exec(readFileSync('/proc/pressure/cpu', 'utf8'))?.[1]} % of the time something waited, ${((taken()[0] - before[0]) / (taken()[1] - before[1]) * 100).toFixed(1)} % was taken from this machine`)
  last = now
  before = taken()
  guests = ofGuests()
  if (kill > 0 && minute === kill) {
    victim = Math.min(2, count - 1)
    await falls('its program is killed', () => process.kill(programOf(playing(victim)), 'SIGKILL'))
  }
  if (kill > 0 && minute === kill + 1) await falls('all of its place is killed', () => void systemctl('kill', '--signal=SIGKILL', playing(victim)))
  if (kill > 0 && !values.pairs && minute === kill + 2) {
    const unit = `match-place-${victim}`, limit = systemctl('show', unit, '-p', 'MemoryMax', '--value')
    await falls('its memory runs out', () => {
      systemctl('set-property', '--runtime', unit, 'MemoryMax=150M')
      setTimeout(() => systemctl('set-property', '--runtime', unit, `MemoryMax=${limit}`), 2000)
    })
  }
  // What the kills have cost is said above, and is no part of the next minute.
  if (kill > 0 && minute >= kill && minute <= kill + 2) everybody.forEach(name => late.set(name, (Date.now() - began) / 1000 - (secondsOf(name) ?? 0)))
}

// What each has said of its clock, by minute of its own
const clocks = folders.map(folder => [...logOf(folder).matchAll(/the clock at (\d+) % of its speed, in the worst second (\d+), with (\d+) steps/g)].map(([, mean, worst, steps]) => ({ mean: Number(mean), worst: Number(worst), steps: Number(steps) })))
for (const [i, clock] of clocks.entries()) console.log(`${folders[i]}: ${clock.map(({ mean, worst, steps }) => `${mean}${worst < 90 ? `(${worst})` : ''}${steps < 60 ? '*' : ''}`).join(' ')}`)
console.log('(the clock of each minute in percent, in brackets its worst second where that is under 90, with * at thirty steps)')

// The end, and a record of each
for (const name of everybody) machines.over(name)
const wanted = new Set(everybody)
for (let i = 0; i < 150 && wanted.size > 0; ++i) {
  await sleep(100)
  for (const name of wanted) {
    const record = machines.recordOf(name)
    if (!record) continue
    wanted.delete(name)
    const [recording] = record.recording, own = name === 'large' ? 'large' : `place-${folderOf(name)}`, folder = join(values.pairs && playing(folderOf(name)).startsWith(second.units) ? second.place : place, own, 'save-past', recording?.name ?? '-', 'match')
    if (!recording || !existsSync(folder) || createHash('sha256').update(readFileSync(folder)).digest('hex') !== Buffer.from(recording.sum).toString('hex')) faults.push(`${name}: its recording is not there, or another one`)
    if (record.players.length !== (name === 'large' ? 64 : Number(values.computers))) faults.push(`${name}: ${record.players.length} players stand in its record`)
  }
}
/** The place that has a match of this name is known by the record alone: matches are dealt out by chance. */
function folderOf(name: string): number {
  return folders.findIndex((_, i) => machines['pairs'][i]?.machines.some(({ led }) => led === name))
}
if (wanted.size > 0) faults.push(`no record of ${[...wanted].join(', ')}`)
const spoilt = names.filter(name => /[1-9]\d* spoilt/.test(readFileSync(join(place, `${name}.guests`), 'utf8')))
if (spoilt.length > 0) faults.push(`spoilt letters in ${spoilt.join(', ')}`)
for (const fault of faults) console.log(`FAULT: ${fault}`)
console.log(`${all} matches, ${minutes} minutes: ${faults.length === 0 ? 'all as it should be' : `${faults.length} FAULTS`}`)
process.exit(faults.length === 0 ? 0 : 1)
