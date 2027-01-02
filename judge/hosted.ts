/**
 * A match that a machine plays for all (rust/host, docs/hosted.md), with guests that a program makes: what it costs, and what becomes of them when the machine dies.
 *
 *   node judge/hosted.ts <folder of Zero Hour, with Generals in ZH_Generals> [--kills 10] [--people 8] [--computers 4] [--map Meridian] [--level M] [--threads 4] [--orders 300]
 *   node judge/hosted.ts <folder of Zero Hour> --kills 0 --both                          both end at once after some minutes, and only the one that led comes again
 *   node judge/hosted.ts <folder of Zero Hour> --kills 0 --slow 50                       each step takes the second one so many milliseconds more, as on a server whose processors others take: it must not fall behind by more and more
 *   node judge/hosted.ts <folder of Zero Hour> --cut 7                                   the way between the two takes everything and says nothing for so many seconds before each death, as one over a computer that has lost its line does
 *   node judge/hosted.ts <folder of Zero Hour> --minutes 10 --people 64 --computers 0       one machine, nobody dies: what a minute costs
 *
 * Two programs stand by for each other. So many times the one that leads is killed, at any moment, and started again some seconds later. Everybody has to go on with the other one within ten seconds, no letter may be spoilt, and the two have to
 * come to the same sums. --orders: milliseconds between two orders of a guest, 0: none. --watchers 2 --late 20: so many more who watch, so many seconds behind. --away 20: the first guest is gone for so long, a computer plays for him from the tenth second on, and he
 * gets his army back. --led: computers lead the armies of the guests, as in a whole match, which it is only with --orders 0.
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { connect, createServer, type Socket } from 'node:net'
import { loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  kills: { type: 'string', default: '10' }, slow: { type: 'string', default: '0' }, people: { type: 'string', default: '8' }, computers: { type: 'string', default: '4' }, map: { type: 'string', default: 'Meridian' }, level: { type: 'string', default: 'M' }, threads: { type: 'string', default: '4' },
  orders: { type: 'string', default: '300' }, minutes: { type: 'string' }, blind: { type: 'boolean', default: false }, led: { type: 'boolean', default: false }, watchers: { type: 'string', default: '0' }, late: { type: 'string', default: '0' }, away: { type: 'string', default: '0' }, port: { type: 'string', default: '8123' }, both: { type: 'boolean', default: false }, cut: { type: 'string', default: '0' },
} })
if (!game) throw new Error('usage: node judge/hosted.ts <folder of Zero Hour> [--kills 10 | --minutes 10] [--people 8] [--computers 4]')
/** From the death of the one that led until the last guest is with the other one, in milliseconds. */
const LONGEST = 10_000
/** The same when both have ended and only the one that led comes again. It has a state of the other one's that is two or three minutes old, and plays from there: of a match of hours not more than of a short one. */
const LONGEST_ALONE = 60_000, UNTIL_BOTH = 250_000
/** With --slow, in seconds: so long the match lasts, and so far the second one may be behind in the end: LATE and AGAIN of rust/host/src/stand.rs, and what comes meanwhile */
const SLOW = 120, BEHIND = 45

const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(game), generals = join(folder, 'ZH_Generals'), place = join(root, 'build/hosted')
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', THREADS: values.threads }
const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env: { ...env, FAST: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
if (built.status !== 0) throw new Error('rust/host cannot be built')
const program = built.stdout.trim(), key = join(place, 'key')
rmSync(place, { recursive: true, force: true })
mkdirSync(place, { recursive: true })
writeFileSync(key, randomBytes(32).toString('hex'))

const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const all = new Set<ChildProcess>()
process.on('exit', () => {
  all.forEach(child => child.kill('SIGKILL'))
  rmSync(folder, { recursive: true, force: true })
})

/** Between the two, with --cut. */
class Between {
  private readonly lines = new Set<Socket>()
  private isCut = false
  constructor(port: number, to: number) {
    createServer(near => {
      const holds = (line: Socket, other: Socket): void => void this.lines.add(line.on('error', () => line.destroy()).on('close', () => {
        this.lines.delete(line)
        if (!this.isCut) other.destroy()
      }))
      if (this.isCut) return holds(near.pause(), near)
      const far = connect(to, '127.0.0.1')
      holds(near, far)
      holds(far, near)
      near.pipe(far).pipe(near)
    }).listen(port, '127.0.0.1').unref()
  }
  cut(): void {
    this.isCut = true
    for (const line of this.lines) line.unpipe().pause()
  }
  mend(): void {
    this.isCut = false
    for (const line of this.lines) line.destroy()
  }
}
/** Its port, from that of the machine to which it leads */
const BETWEEN = 20

/** One of the two: each has its own port and its own disk. */
class Machine {
  readonly port: number
  private readonly name: string
  private child: ChildProcess | null = null
  constructor(name: string, port: number) {
    this.name = name
    this.port = port
  }
  private get file(): string { return join(place, `${this.name}.txt`) }
  get said(): string { return existsSync(this.file) ? readFileSync(this.file, 'utf8') : '' }
  start(words: readonly string[], other: Machine | null): void {
    const child = this.child = spawn(program, [...words, `port=${this.port}`, `key=${key}`, `save=${join(place, this.name)}`, ...other ? [`other=127.0.0.1:${other.port + (isCut ? BETWEEN : 0)}`] : []], { env, stdio: ['ignore', 'pipe', 'pipe'] })
    all.add(child)
    const out = createWriteStream(this.file, { flags: 'a' })
    child.stdout!.pipe(out, { end: false })
    child.stderr!.pipe(out, { end: false })
  }
  async has(text: string, seconds: number): Promise<void> {
    for (const until = Date.now() + seconds * 1000; !this.said.includes(text);) {
      if (Date.now() > until || this.child?.exitCode) throw new Error(`${this.name} does not say "${text}":\n${this.said}`)
      await sleep(100)
    }
  }
  get hasState(): boolean { return readdirSync(join(place, this.name)).some(name => name.startsWith('state-')) }
  async kill(): Promise<void> {
    const over = new Promise(done => this.child!.once('exit', done))
    this.child!.kill('SIGKILL')
    await over
  }
}

const isCut = values.cut !== '0', isAway = values.away !== '0', isLong = values.minutes !== undefined, isSlow = values.slow !== '0', kills = isLong ? 0 : Number(values.kills), port = Number(values.port)
let [first, second] = [new Machine('a', port), new Machine('b', port + 1)]
const between = isCut ? [new Between(port + BETWEEN, port), new Between(port + 1 + BETWEEN, port + 1)] : []
const before = loadavg()[0]!
first.start(['play', `map=${values.map}`, `people=${values.people}`, `computers=${values.computers}`, `level=${values.level}`, `watchers=${values.watchers}`, `late=${values.late}`, ...values.led ? ['led=yes'] : [], ...isAway ? ['wait=10/1800/computer'] : []], isLong ? null : second)
await first.has('ticket', 120)
if (!isLong) second.start(['stand', ...values.led ? ['led=yes'] : [], `slow=${values.slow}`], first)
const seconds = isLong ? Number(values.minutes) * 60 + 20 : kills * (25 + Number(values.cut)) + 40 + (isSlow ? SLOW : 0) + (values.both ? (UNTIL_BOTH + LONGEST_ALONE) / 1000 : 0)
const guests = spawn(program, ['guests', `at=127.0.0.1:${port}${isLong ? '' : `,127.0.0.1:${port + 1}`}`, `tickets=${join(place, 'a.txt')}`, `seconds=${seconds}`, `orders=${values.orders}`, `away=${values.away}`, ...values.blind ? ['blind=yes'] : []], { env, stdio: ['ignore', 'pipe', 'inherit'] })
all.add(guests)
let told = ''
guests.stdout.setEncoding('utf8').on('data', (more: string) => { told += more })
const over = new Promise<void>(done => guests.once('exit', (code, signal) => {
  if (code !== 0) console.log(`the program of the guests has ended with ${code ?? signal}: what follows says nothing of the machines`)
  done()
}))

if (!isLong) await sleep(15_000)
if (isSlow) await sleep(SLOW * 1000)
for (let i = 0; i < kills; ++i) {
  await sleep(Math.random() * 8000)
  between.forEach(way => way.cut())
  await sleep(Number(values.cut) * 1000)
  await first.kill()
  await sleep(5000)
  between.forEach(way => way.mend())
  first.start(['stand', ...values.led ? ['led=yes'] : []], second)
  ;[first, second] = [second, first]
  await sleep(10_000)
}
const faults: string[] = []
if (values.both) {
  await sleep(UNTIL_BOTH)
  // Without one it comes back all the same, only the later the longer the match has lasted.
  if (!first.hasState) faults.push('the one that leads has no state of its own on its disk')
  await Promise.all([first.kill(), second.kill()])
  const from = Date.now(), before = first.said.length
  first.start(['stand'], second)
  while (Date.now() - from < LONGEST_ALONE && !first.said.slice(before).includes('goes on with the match')) await sleep(100)
  const took = Date.now() - from
  console.log(`both ended, and the one that led went on alone after ${(took / 1000).toFixed(1)} s`)
  if (took >= LONGEST_ALONE) faults.push('alone it does not come to where the match was: it plays all of it again')
}
await over

const lines = told.trim().split('\n')
for (const line of lines) {
  const back = (/came back \[([^\]]*)\]/.exec(line)?.[1] ?? '').split(', ').filter(Boolean).map(Number)
  const ends = kills + Number(values.both)
  if (back.length !== ends && !(isAway && lines.indexOf(line) === 0)) faults.push(`${line.split(':')[0]} came back ${back.length} times after ${ends} deaths`)
  // He who stays away on purpose must be back as quickly after his time as the others.
  const meant = isAway && lines.indexOf(line) === 0 ? Number(values.away) * 1000 : 0
  if (back.some((took, i) => took - meant > (i === kills ? LONGEST_ALONE : LONGEST))) faults.push(`${line.split(':')[0]} was away for ${Math.max(...back)} ms`)
  if (!/, 0 spoilt/.test(line)) faults.push(`${line.split(':')[0]} got letters that could not be read`)
  if (/closed/.test(line)) faults.push(line)
}
// Gone, led by a computer, here again: IS of src/net/hosted.ts.
const heard = [...(/heard \[(.*)\]/.exec(lines[1] ?? '')?.[1] ?? '').matchAll(/\(0, (\d)\)/g)].map(([, is]) => is).filter((is, i, all) => is !== all[i - 1]).join('')
if (isAway && heard !== '120') faults.push(`the second guest has heard something else of the first one: ${lines[1]}`)
if (lines.length !== Number(values.people) + Number(values.watchers)) faults.push(`${lines.length} guests of ${values.people} and ${values.watchers} who watch`)
// Who has lost watches as late as the others who do, so what counts is how far the first of those who play is.
const seen = lines.map(line => Number(/as far as ([\d.]+) s/.exec(line)?.[1])), behind = seen.slice(0, Number(values.people)).reduce((a, b) => Math.max(a, b), 0) - seen.slice(Number(values.people)).reduce((a, b) => Math.max(a, b), 0)
if (values.watchers !== '0' && (behind < Number(values.late) - 0.5 || behind > Number(values.late) + 5)) faults.push(`who watches is ${behind.toFixed(1)} s behind, and not ${values.late}`)
const late = [...second.said.matchAll(/(\d+) s behind the first machine/g)].map(([, seconds]) => Number(seconds))
if (isSlow && (late.length < 2 || Math.max(...late) > BEHIND)) faults.push(`the second machine was ${late.join(', ') || 'never'} s behind`)
for (const machine of [first, second]) for (const line of machine.said.split('\n')) if (/differ|panicked|is over|no longer/.test(line)) faults.push(line)
console.log([...first.said.split('\n'), ...isLong ? [] : ['-- the other one', ...second.said.split('\n')]].filter(line => !line.startsWith('ticket')).join('\n').trim())
console.log(lines.length > 12 ? [...lines.slice(0, 6), `... ${lines.length - 6} more`].join('\n') : lines.join('\n'))
// Two minutes after the beginning a computer has built more than he began with. A match in which nobody plays is quick and says nothing. Where the guests give orders they send the builders of their computers about, and nothing is built.
const grown = lines.slice(0, Number(values.people)).filter(line => Number(/, (\d+) units of his own/.exec(line)?.[1]) > 6).length
if (values.led && values.orders === '0' && !values.blind && Math.max(...seen) > 120 && grown < Number(values.people) / 4) faults.push(`only ${grown} of ${values.people} armies have grown: the computers do not play`)
console.log(`${values.people} guests, ${kills} deaths, load ${before.toFixed(1)} before and ${loadavg()[0]!.toFixed(1)} after: ${faults.length === 0 ? 'all went on' : `${faults.length} FAULTS`}`)
for (const fault of faults) console.log(fault)
process.exit(faults.length === 0 ? 0 : 1)
