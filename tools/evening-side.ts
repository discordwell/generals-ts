// Our side of an evening for many, as one command: two relays that have the page and the room, two machines that play the match for all, and a program that looks after the four until it is over. docs/evening.md
//
//   node tools/evening-side.ts up R1=https://A R2=https://B M1=https://C M2=https://D --pages NAME:FOLDER --until 2027-01-16T03:00Z
//
//        makes them ready: R1 to M2 are names for ssh, and behind each stands where others find it. A is the address of the evening, which guests get: a name that can be led to R2 within a minute is best. It puts there what each needs,
//        starts it, leads them to each other, lets two pages play a short match by the address of the evening, and says "ready", or what is not. Then it stays, also when this window is closed, and says the address of the page for
//        whoever sits beside the host. Once more, and what runs already is left as it is.
//   node tools/evening-side.ts look     what it sees now, and what has been
//   node tools/evening-side.ts stay     goes on looking, when this computer has started again
//   node tools/evening-side.ts wipe     when all is over: fetches the matches that were played, ends everything, takes it away, and looks whether anything is left
//
//   --pages NAME:FOLDER   a fifth machine, which has the game in FOLDER, with Chromium: the two pages of the short match are there. Without NAME: on this one. Without --pages nobody has tried the evening
//   --until TIME          until when the machines are rented
//   --lead COMMAND        leads the name of the evening to the machine whose name stands behind it, as you would do it by hand. It is run when nobody has got to the first relay for a minute and the second one is well. Without it the page
//                         beside the host has a new link for whoever comes then
//   --anew                also what runs already is put there anew. Whoever plays is thrown out
//   --port 8080, --machine-port 8100, --side-port 8090    of the relays, of the machines, and of the page beside the host on the relays
//   --environment NAME=VALUE, --browser=WORDS    for the relays and for the browser of the short match, where the certificates are your own
//
// It needs build/machine: node tools/machine.ts pack FOLDER, on a machine like those and with this commit. The four have Linux, Node 24, git and bash, and a proxy for HTTPS before the ports that says who comes, in x-forwarded-for.
// It makes no machine, pays for none and writes to nobody. All that it knows lies in build/evening-side: the log, and the secrets.

import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import * as machine from './machine.ts'
import type { Beat, EyeOptions } from './side/eye.ts'
import { answer } from './side/page.ts'
import * as relay from './side/relays.ts'
import { Eye, on, send } from './side/there.ts'
import { CANNOT, type Deed, FOUR, LITTLE_DISK, NAMES, type Saying, Watch, type Who } from './side/watch.ts'

interface Evening {
  /** Each by its name for ssh, and where others find it. */
  relays: [Required<Pick<machine.Playing, 'name' | 'url'>>, Required<Pick<machine.Playing, 'name' | 'url'>>]
  machines: [machine.Playing, machine.Playing]
  pages: { name: string | null; folder: string } | null
  until: number | null
  port: number
  machinePort: number
  sidePort: number
  environment: string[]
  browser: string
  lead: string
  commit: string
  /** Of the relays and the machines among themselves, and of the page beside the host. */
  key: string
  secret: string
}

const root = resolve(import.meta.dirname, '..'), own = join(root, 'build/evening-side')
const FILE = join(own, 'evening.json'), LOG = join(own, 'log'), NOW = join(own, 'now.json'), KEEPER = join(own, 'keeper')
/** In the home folder of the machine with the two pages. */
const PAGES = 'evening-pages'
const SECOND = 1000, HOUR = 3600 * SECOND
const DOOR_EACH = 3 * SECOND, DOOR_WAITS = 4 * SECOND
/** What a machine has to have free before it begins, in megabytes, and for how long it has to be ours. */
const DISK = 5000, MEMORY = { relay: 1500, machine: 3000 }, HOURS = 6
/** Percent of the time in which work waits for a processor, on a machine on which nobody plays yet. */
const BUSY = 20
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const reason = (error: unknown): string => error instanceof Error ? error.message : String(error)

const isRelay = (who: Who): who is 'relay1' | 'relay2' => who.startsWith('relay')
const at = ({ relays, machines }: Evening, who: Who): machine.Playing => [...relays, ...machines][FOUR.indexOf(who)]!
const load = (): Evening => {
  if (!existsSync(FILE)) throw new Error('No evening stands here. See the head of tools/evening-side.ts')
  return JSON.parse(readFileSync(FILE, 'utf8')) as Evening
}
function log(line: string): void {
  const text = `${new Date().toISOString().slice(0, 19).replace('T', ' ')}Z ${line}`
  console.log(text)
  appendFileSync(LOG, `${text}\n`)
}

// Looking

/** The eyes on all four, and what comes of it. */
class Side {
  readonly watch: Watch
  readonly beats = new Map<Who, Beat>()
  readonly isOpen = new Map<Who, boolean>()
  /** Why a machine has not begun a match. */
  cannot = ''
  saying: Saying = { colour: 'wait', text: 'We have only just begun to look.' }
  private readonly eyes: Eye[]
  private readonly timers: NodeJS.Timeout[]
  private readonly evening: Evening
  private isAgain = false

  constructor(evening: Evening, tell: (line: string) => void = log) {
    const { relays, machines, port, machinePort, sidePort, until, secret } = evening, [one, two] = machines
    this.evening = evening
    this.watch = new Watch({ urls: { relay1: relays[0].url, relay2: relays[1].url }, until, canLead: evening.lead !== '', log: tell }, Date.now())
    const options = (who: Who): EyeOptions => isRelay(who) ? { is: 'relay', place: relay.PLACE, port, side: sidePort }
      : { is: 'machine', place: machine.PLACE, port: machinePort, other: who === 'machine1' ? machine.otherOf(one, two, machinePort) : machine.otherOf(two, one, machinePort) }
    const page = { secret, urls: relays.map(({ url }) => url), say: () => this.saying, press: (what: string) => void (this.isAgain ||= what === 'again') }
    this.eyes = FOUR.map(who => new Eye(at(evening, who).name, options(who), beat => {
      this.beats.set(who, beat)
      for (const line of beat.log) this.cannot ||= CANNOT.exec(line)?.[1] ?? ''
      this.watch.hear(who, beat, Date.now())
    }, async asked => answer(asked, at(evening, who).url ?? '', page)))
    this.timers = [setInterval(() => void (this.saying = this.watch.look(Date.now())), SECOND), ...FOUR.map(who => setInterval(() => void this.knock(who), DOOR_EACH))]
  }
  /** As somebody from outside. */
  private async knock(who: Who): Promise<void> {
    const { url } = at(this.evening, who)
    if (!url) return
    // A machine that does not lead says 503, and is well.
    const isOpen = await fetch(`${url}/health`, { signal: AbortSignal.timeout(DOOR_WAITS), cache: 'no-store' }).then(async answer => isRelay(who) ? answer.ok : /^(leads|waits)$/.test(await answer.text()), () => false)
    this.isOpen.set(who, isOpen)
    this.watch.door(who, isOpen, Date.now())
  }
  /** One thing after the other, for as long as this runs. */
  async mend(): Promise<never> {
    for (;; await sleep(SECOND)) {
      const wanted = this.isAgain ? this.watch.silent.map((who): Deed => ({ kind: 'start', who })) : [this.watch.next(Date.now())].filter(deed => deed !== null)
      if (this.isAgain) log('Somebody has pressed the button: all that does not answer is started again.')
      for (const deed of wanted) {
        // A program that runs and says nothing has to end before it can start.
        if (this.isAgain && this.beats.get(deed.who)?.programs.some(({ part }) => part === 'program')) deed.kind = 'restart'
        await this.carryOut(deed).catch((error: unknown) => log(`${NAMES[deed.who]}: to ${deed.kind} it did not work: ${reason(error)}`))
      }
      this.isAgain = false
    }
  }
  private async carryOut({ kind, who }: Deed): Promise<void> {
    const { name } = at(this.evening, who), of = isRelay(who) ? relay : machine
    if (kind === 'clean') return log(`The disk of ${NAMES[who].toLowerCase()} was almost full. Without our old logs ${await relay.clean(name)} MB are free.`)
    if (kind === 'lead') {
      log(`Nobody has got to the first relay for a minute. The address of the evening is led to the second one.`)
      const { status, stderr } = spawnSync('bash', ['-c', `${this.evening.lead} "$1"`, 'lead', name], { encoding: 'utf8', timeout: 60_000 })
      if (status !== 0) throw new Error(stderr.trim().slice(-300) || `ended with ${status}`)
      return
    }
    await of[kind](name)
  }
  close(): void {
    for (const eye of this.eyes) eye.close()
    for (const timer of this.timers) clearInterval(timer)
  }
}

// Making ready

function read(words: readonly string[], values: ReturnType<typeof options>['values']): Evening {
  const all = words.map(word => {
    const [, name = '', url = ''] = /^([^=]+)=?(.*)$/.exec(word) ?? []
    return { name, ...(url && { url: new URL(url).origin }) }
  })
  const [r1, r2, m1, m2] = all
  if (all.length !== 4 || !r1?.url || !r2?.url) throw new Error('usage: node tools/evening-side.ts up R1=https://A R2=https://B M1=https://C M2=https://D [--pages NAME:FOLDER] [--until TIME], see its head')
  if (new Set(all.map(({ name }) => name)).size < 4) throw new Error('Two of the four are the same machine. When that one dies nothing stands by.')
  const [, name = null, folder = ''] = /^(?:([^:/]+):)?(.+)$/.exec(values.pages) ?? [], until = values.until ? Date.parse(values.until) : null
  if (Number.isNaN(until)) throw new Error(`--until ${values.until} is no time. 2027-01-16T03:00Z is one`)
  const before = existsSync(FILE) ? load() : null
  return {
    relays: [r1, r2] as Evening['relays'], machines: [m1!, m2!], pages: folder ? { name, folder } : null, until, port: Number(values.port), machinePort: Number(values['machine-port']), sidePort: Number(values['side-port']),
    environment: values.environment, browser: values.browser, lead: values.lead, commit: relay.commitHere(), key: before?.key ?? randomBytes(32).toString('hex'), secret: before?.secret ?? randomBytes(16).toString('hex'),
  }
}

/** What runs there already is left alone, when it is this commit. */
async function bring(evening: Evening, isAnew: boolean): Promise<void> {
  const { relays, machines, port, machinePort, sidePort, key, commit, environment } = evening
  const runs = async (name: string, place: string, of: string): Promise<boolean> => !isAnew && (await on(name, `cd ${place} 2> /dev/null && cat commit key; true`)).split(/\s+/).join() === `${of},${key}`
  const packed = machine.packedCommit(), isPacked = packed !== '' && spawnSync('git', ['-C', root, 'diff', '--quiet', packed, commit, '--', 'rust', 'maps', 'tools/machine']).status === 0
  if (!isPacked) console.log(`build/machine is ${packed === '' ? 'not there' : 'of other rules than the page'}. node tools/machine.ts pack FOLDER makes it.`)
  await relay.withRepository(async repository => {
    const words = (of: string): string[] => [String(port), '--proxy', `--side=${sidePort}`, `--machines=${machine.addressesOf(machines, machinePort)}`, of]
    // Each of them for itself, and all at the same time.
    const results = await Promise.allSettled([
      ...relays.map(async ({ name }, i) => {
        if (!(await runs(name, relay.PLACE, commit))) {
          console.log(`${name}: puts the relay there, and makes the page`)
          await relay.put(name, repository, key, words(i === 0 ? `--second=${relays[1].url}` : `--first=${relays[0].url}`), environment)
          await on(name, `echo ${commit} > ${relay.PLACE}/commit`)
        }
        await relay.start(name)
        await relay.isReady(name)
        console.log(`${name}: the relay hands out the page`)
      }),
      ...machines.map(async (one, i) => {
        if (!(await runs(one.name, machine.PLACE, packed))) {
          if (!isPacked) throw new Error(`${one.name}: there is nothing of this commit to put there`)
          console.log(`${one.name}: puts the program there that plays`)
          await machine.put(one, machines[1 - i], key, machinePort, environment)
        }
        await machine.start(one.name)
        console.log(`${one.name}: the program that plays runs`)
      }),
    ])
    const wrong = results.flatMap(result => result.status === 'rejected' ? [reason(result.reason)] : [])
    if (wrong.length > 0) throw new Error(wrong.join('\n'))
  })
}

/** What is not as it has to be, one sentence each. */
export function lacking({ beats, isOpen, until, now }: { beats: ReadonlyMap<Who, Beat>; isOpen: ReadonlyMap<Who, boolean>; until: number | null; now: number }): string[] {
  const all: string[] = []
  for (const who of FOUR) {
    const beat = beats.get(who), name = NAMES[who], other = isRelay(who) ? null : who === 'machine1' ? 'the second one' : 'the first one'
    if (!beat) {
      all.push(`${name} cannot be reached by ssh, or has no Node 24.`)
      continue
    }
    if (beat.answers === null) all.push(`${name} does not run.`)
    if (isOpen.get(who) === false) all.push(`${name} does not answer at its address: what stands before it does not lead there.`)
    if (beat.disk.free < DISK) all.push(`${name} has only ${(beat.disk.free / 1000).toFixed(1)} GB free on its disk. ${DISK / 1000} are needed.`)
    const memory = MEMORY[isRelay(who) ? 'relay' : 'machine']
    if (beat.memory.free < memory) all.push(`${name} has only ${(beat.memory.free / 1000).toFixed(1)} GB of memory free. ${memory / 1000} are needed.`)
    if (beat.waits > BUSY) all.push(`${name} has other work: something waits for a processor ${beat.waits} % of the time.`)
    if (beat.machine && beat.machine.hasOther === false) all.push(`${name} does not reach ${other}.`)
    if (beat.relay?.warning) all.push(`${name}: ${beat.relay.warning}`)
    const seen = beat.relay?.processes.map(({ seen }) => seen) ?? []
    if (seen.some(each => each === null)) all.push(`${name}: one of its processes does not answer.`)
    for (const [i, which] of (['machine1', 'machine2'] as const).entries()) if (seen.some(each => each && each.machines[i] === null)) all.push(`${name} does not reach ${NAMES[which].toLowerCase()}.`)
    if (who === 'relay1' && seen.some(each => each?.hasSecond === false)) all.push('The first relay does not reach the second one.')
  }
  if (until === null) all.push('Nobody has said until when the machines are rented (--until).')
  else if (until - now < HOURS * HOUR) all.push(`The machines end at ${new Date(until).toISOString().slice(11, 16)}Z, in less than ${HOURS} hours.`)
  return all
}

/** Two pages play a short match by the address of the evening. Gives what was wrong with it. */
async function play({ relays, pages, browser, commit }: Evening, side: Side): Promise<string[]> {
  if (!pages) return ['Nobody has played by the address of the evening (--pages).']
  const words = ['tools/hostedroom.ts', pages.folder, '--at', relays[0].url, '--matches', '1', '--minutes', '1', ...(browser ? [`--browser=${browser}`] : [])], seen: string[] = []
  const hear = (line: string): void => {
    // What the robots think is for whoever looks for a fault of theirs.
    if (!line.trimStart().startsWith('[')) console.log(`  ${line}`)
    seen.push(line)
  }
  const given = new AbortController()
  let isFollowed = false
  const timer = setInterval(() => {
    isFollowed ||= (side.beats.get('machine2')?.machine?.wrote ?? Infinity) < 10 && side.beats.get('machine1')?.machine?.leads === true
    // The two would try it again and again.
    if (side.cannot !== '') given.abort()
  }, SECOND)
  const quote = (text: string): string => `'${text.replaceAll("'", "'\\''")}'`
  try {
    if (pages.name === null) {
      const child = spawn(process.execPath, words, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'], signal: given.signal })
      child.on('error', () => {})
      const { createInterface } = await import('node:readline')
      createInterface(child.stdout).on('line', hear)
      await new Promise(done => child.once('close', done))
    } else {
      const { name } = pages
      if ((await on(name, `cat ${PAGES}/commit 2> /dev/null; true`)) !== commit) {
        console.log(`${name}: puts there what the two pages need`)
        await on(name, `rm -rf "$HOME/${PAGES}"`)
        await relay.withRepository(repository => send(repository, name, PAGES))
        await on(name, `cd ${PAGES} && git reset -q --hard && { pnpm install --frozen-lockfile || npx --yes pnpm@10.34.5 install --frozen-lockfile; } >&2 && echo ${commit} > commit`, { seconds: 600 })
      }
      await on(name, `cd ${PAGES} && timeout 900 node ${words.map(quote).join(' ')} >&2`, { seconds: 930, hear, signal: given.signal }).catch(() => {}) // What it has said tells more.
      if (given.signal.aborted) await on(name, 'pkill -f tools/hostedroom.ts; true')
    }
  } finally {
    clearInterval(timer)
  }
  if (side.cannot !== '') return [`A machine could not begin the short match: ${side.cannot}`]
  const isPlayed = seen.some(line => line.startsWith('yes: ')), byMachine = seen.filter(line => line.includes('a machine plays it')).length === 2
  return [
    ...(isPlayed ? [] : [`The short match did not come to its score: ${seen.findLast(line => line.startsWith('NO')) ?? seen.at(-1) ?? 'nothing was said'}`]),
    ...(isPlayed && !byMachine ? ['The short match was not played by a machine.'] : []),
    ...(isPlayed && !isFollowed ? ['The second machine did not follow the short match.'] : []),
  ]
}

async function up(words: readonly string[], values: ReturnType<typeof options>['values']): Promise<void> {
  const evening = read(words, values)
  endKeeper()
  mkdirSync(own, { recursive: true, mode: 0o700 })
  writeFileSync(FILE, JSON.stringify(evening, null, 1), { mode: 0o600 })
  await bring(evening, values.anew)
  const side = new Side(evening)
  let lacks: string[] = []
  const look = async (seconds: number): Promise<void> => {
    for (const end = Date.now() + seconds * SECOND; ; await sleep(SECOND)) {
      lacks = lacking({ beats: side.beats, isOpen: side.isOpen, until: evening.until, now: Date.now() })
      if (Date.now() > end || (lacks.length === 0 && side.isOpen.size >= 2)) return
    }
  }
  await look(30)
  console.log(lacks.length === 0 ? 'All four stand. Two pages play a short match.' : `So far:\n${lacks.map(text => `- ${text}`).join('\n')}`)
  const wrong = await play(evening, side)
  // By then the relays have seen people come, and know whether the proxy says who they are.
  await look(15)
  side.close()
  keep()
  const all = [...lacks, ...wrong], address = `${evening.relays[0].url}/side/${evening.secret}`
  console.log(all.length === 0 ? '\nready' : `\nNOT READY:\n${all.map(text => `- ${text}`).join('\n')}`)
  console.log(`\nThe address of the evening:       ${evening.relays[0].url}\nThe page for whoever helps the host: ${address}\n  the same by the second relay:      ${evening.relays[1].url}/side/${evening.secret}\nIt goes on looking after this window is closed. node tools/evening-side.ts look | wipe`)
  process.exitCode = all.length === 0 ? 0 : 1
}

// Staying

/** In a session of its own, and started again after a fault. */
function keep(): void {
  const out = openSync(join(own, 'keeper.log'), 'w'), script = `while :; do ${JSON.stringify(process.execPath)} ${JSON.stringify(import.meta.filename)} stay inside; sleep 1; done`
  const child = spawn('bash', ['-c', script], { cwd: root, detached: true, stdio: ['ignore', out, out] })
  child.unref()
  writeFileSync(KEEPER, String(child.pid))
}
function endKeeper(): void {
  const pid = existsSync(KEEPER) ? Number(readFileSync(KEEPER, 'utf8')) : 0
  rmSync(KEEPER, { force: true })
  // After a restart of this computer it may be the number of another program.
  if (pid > 1 && spawnSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8' }).stdout.includes('evening-side')) process.kill(-pid, 'SIGKILL')
}
async function stay(): Promise<void> {
  const side = new Side(load())
  process.on('uncaughtException', error => log(`A fault of the program that watches: ${reason(error)}`))
  log('Somebody watches from now on.')
  setInterval(() => writeFileSync(NOW, JSON.stringify({ at: Date.now(), ...side.saying, ...side.watch.state })), SECOND)
  await side.mend()
}
function look(): void {
  load()
  const now = existsSync(NOW) ? JSON.parse(readFileSync(NOW, 'utf8')) as Saying & { at: number } : null
  console.log(now && Date.now() - now.at < 10 * SECOND ? now.text : 'NOBODY WATCHES. node tools/evening-side.ts stay')
  console.log(existsSync(LOG) ? readFileSync(LOG, 'utf8').trim().split('\n').slice(-20).join('\n') : '')
}

async function wipe(): Promise<void> {
  const { relays, machines, pages } = load()
  endKeeper()
  for (const { name } of machines) {
    const to = join(own, 'past', name)
    mkdirSync(to, { recursive: true })
    const { status } = spawnSync('bash', ['-c', `set -o pipefail; ssh -o BatchMode=yes "$1" "[ ! -d ${machine.PLACE}/save-past ] || tar -C ${machine.PLACE}/save-past -cz ." | { tar -C "$2" -xz 2> /dev/null || true; }`, 'fetch', name, to])
    if (status !== 0) throw new Error(`${name}: the matches that were played there did not come. Nothing has been taken away yet`)
  }
  const left = await Promise.all([
    ...relays.map(async ({ name }) => [name, await relay.wipe(name)] as const), ...machines.map(async ({ name }) => [name, await machine.wipe(name)] as const),
    ...(pages?.name ? [relay.wipe(pages.name, PAGES).then(text => [pages.name!, text] as const)] : []),
  ])
  for (const [name, text] of left) console.log(`${name}: ${text === '' ? 'nothing is left' : `STILL THERE: ${text}`}`)
  console.log(`The matches that were played, without names, and the log: ${own}`)
  if (left.some(([, text]) => text !== '')) process.exitCode = 1
  else rmSync(FILE)
}

const options = () => parseArgs({
  allowPositionals: true,
  options: {
    pages: { type: 'string', default: '' }, until: { type: 'string', default: '' }, anew: { type: 'boolean', default: false }, port: { type: 'string', default: '8080' }, 'machine-port': { type: 'string', default: '8100' }, 'side-port': { type: 'string', default: '8090' },
    lead: { type: 'string', default: '' }, environment: { type: 'string', multiple: true, default: [] }, browser: { type: 'string', default: '' },
  },
})
if (process.argv[1] === import.meta.filename) {
  const { values, positionals: [command, ...words] } = options()
  try {
    if (command === 'up') await up(words, values)
    else if (command === 'look') look()
    else if (command === 'stay' && words[0] === 'inside') await stay()
    else if (command === 'stay') {
      load()
      endKeeper()
      keep()
      console.log('It watches, also when this window is closed.')
    } else if (command === 'wipe') await wipe()
    else throw new Error('usage: node tools/evening-side.ts up ... | look | stay | wipe, see its head')
  } catch (error) {
    console.error(reason(error))
    process.exitCode = 1
  }
}
