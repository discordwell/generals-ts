// Our side of an evening for many, as one command: two relays that have the page and the room, two machines that play the match for all, and a program that looks after the four until it is over. docs/evening.md
//
//   node tools/evening-side.ts up R1=https://A R2=https://B M1=https://C M2=https://D --pages NAME:FOLDER --until 2027-01-16T03:00Z
//
//        makes them ready: R1 to M2 are names for ssh, and behind each stands where others find it. A is the address of the evening, which guests get: a name that can be led to R2 within a minute is best. M1 and M2 without an
//        address call the relays and open nothing themselves: then no relay has a key for them, and the two find each other over this computer. A - stands in the place of a second one that there is not. It puts there what each needs,
//        starts it, leads them to each other, lets two pages play a short match by the address of the evening, and says "ready", or what is not. Then it stays, also when this window is closed, and says the address of the page for
//        whoever sits beside the host. Once more, and what runs already is left as it is.
//   node tools/evening-side.ts try ADDRESS   the short match once more, by this address: when a name leads to the first relay now
//   node tools/evening-side.ts look     what it sees now, and what has been
//   node tools/evening-side.ts stay     goes on looking, when this computer has started again
//   node tools/evening-side.ts replace M1 M3   one of the four is gone for good, and M3 stands in its place from now on, at the same address: a tunnel or a name leads there now. A machine that plays may have another one, M3=https://E. M3 may have the
//                                       same name for ssh as the old one. When its other half is gone too the match, or the rooms, go on there with what this computer has of them, which is some seconds old
//   node tools/evening-side.ts worth NAME...   what such a machine is worth, in a minute, before it is one of the four: its processors, what is taken away from them, its memory and its line, and YES or NO for one that plays. `up` says the same of each at its head
//   node tools/evening-side.ts wipe     when all is over: fetches the matches that were played, ends everything, takes it away, and looks whether anything is left
//
//   --pages NAME:FOLDER   a fifth machine, which has the game in FOLDER, with Chromium: the two pages of the short match are there. Without NAME: on this one. Without --pages programs on this computer play it, who need neither, and no browser has tried the evening
//   --https               the addresses A and B lead to R1 and R2 themselves, where nothing stands for HTTPS yet: Caddy is put before the relay and gets the certificate. The ports 80 and 443 have to be open. Without it a proxy of yours, or of whoever rents them to you, is there already
//   --certificates URL    from whom (ACME), when not from Let's Encrypt
//   --name https://NAME   the name by which people come, when its web server stands elsewhere and passes everything on to the first relay (docs/relay.md). The links have it, and the pages open their lines at the relays themselves
//   --until TIME          until when the machines are rented
//   --lead COMMAND        leads the name of the evening to the machine whose name stands behind it, as you would do it by hand. It is run when nobody has got to the first relay for a minute and the second one is well. Without it the page
//                         beside the host has a new link for whoever comes then
//   --anew                also what runs already is put there anew. Whoever plays is thrown out
//   --port 8080, --machine-port 8100, --side-port 47090    of the relays, of the machines, and of the page beside the host on the relays
//   --ssh FILE            a file for ssh -F with the names of these machines
//   --environment NAME=VALUE, --browser=WORDS    for the relays and for the browser of the short match, where the certificates are your own
//
// It needs build/machine: node tools/machine.ts pack FOLDER, on a machine like those and with this commit. The four have Linux and bash, and a proxy for HTTPS before the ports of the relays that says who comes, in x-forwarded-for, or --https. What else is missing there is brought (side/needs.ts).
// It makes no machine, pays for none and writes to nobody. All that it knows lies in build/evening-side: the log, the secrets, and in `kept` what the four have on their disks of the match and of the rooms.

import { execFile, spawn, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs, promisify } from 'node:util'
import * as machine from './machine.ts'
import type { Beat, EyeOptions } from './side/eye.ts'
import { answer } from './side/page.ts'
import { Copies, gather, isBehind, youngestRooms } from './side/copies.ts'
import * as needs from './side/needs.ts'
import * as relay from './side/relays.ts'
import { Bridge, bringHome, Eye, on, send } from './side/there.ts'
import { against, textOf, type Worth, worthOf } from './side/worth.ts'
import { CANNOT, type Deed, FOUR, NAMES, type Saying, Watch, type Who, span } from './side/watch.ts'

type Named = Required<Pick<machine.Playing, 'name' | 'url'>>
interface Evening {
  /** Each by its name for ssh, and where others find it. Null: there is no second one. */
  relays: [Named, Named | null]
  machines: [machine.Playing, machine.Playing | null]
  pages: { name: string | null; folder: string } | null
  until: number | null
  port: number
  machinePort: number
  sidePort: number
  environment: string[]
  browser: string
  lead: string
  ssh: string
  name: string
  /** HTTPS of its own before each relay, and from whom its certificate is, or ''. */
  https: boolean
  certificates: string
  commit: string
  /** Of the machines, and of relays that call them. Of the two relays among themselves. Of each machine, for relays that it calls. Of the page beside the host. */
  key: string
  relayKey: string
  secrets: [string, string]
  /** Of the program for matches of more than eight beside the large one, for both relays. */
  beside: string
  secret: string
  /** The word with which the host's rooms get a machine. */
  pass: string
  /** Machines that were among the four, and another one stands in their place. What lies there has to go too. */
  former?: string[]
  /** It was wiped, but not each machine could be reached. The next evening has other secrets. */
  isOver?: boolean
}

const root = resolve(import.meta.dirname, '..'), own = join(root, 'build/evening-side')
const FILE = join(own, 'evening.json'), LOG = join(own, 'log'), NOW = join(own, 'now.json'), KEEPER = join(own, 'keeper'), KEPT = join(own, 'kept'), CERTIFICATES = join(own, 'certificates'), GOING = join(own, 'going')
/** In the home folder of the machine with the two pages. */
const PAGES = 'evening-pages'
/** So far behind the port of a machine is that of its second program. Between them is the way to the other machine. */
const BESIDE = 2
/** The same of a machine of which somebody asks what it is worth. */
const TRIAL = 'evening-worth'
const SECOND = 1000, HOUR = 3600 * SECOND
/** So long without a beat, and nobody knows whether a machine plays. */
const DEAF = 6 * SECOND
const DOOR_EACH = 3 * SECOND, DOOR_WAITS = 4 * SECOND
/** What a machine has to have free before it begins, in megabytes, and for how long it has to be ours. */
const DISK = 5000, MEMORY = { relay: 1500, machine: 3000 }, HOURS = 6
/** Percent of the time in which work waits for a processor, on a machine on which nobody plays yet. */
const BUSY = 20
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const reason = (error: unknown): string => error instanceof Error ? error.message : String(error)

const isRelay = (who: Who): who is 'relay1' | 'relay2' => who.startsWith('relay')
const at = ({ relays, machines }: Evening, who: Who): machine.Playing => [...relays, ...machines][FOUR.indexOf(who)]!
const isThere = ({ relays, machines }: Evening) => (who: Who): boolean => [...relays, ...machines][FOUR.indexOf(who)] !== null
/** Nobody can call the machines, so they call the relays. */
const areCalling = ({ machines }: Evening): boolean => machines.every(one => !one?.url)
const namesOf = ({ relays, machines }: Evening): string[] => [...relays, ...machines].flatMap(one => one ? [one.name] : [])
const urlsOf = ({ relays }: Evening): string[] => relays.flatMap(relay => relay ? [relay.url] : [])
/** Where a machine finds the other one, or '': there is none. */
const besideOf = (evening: Evening, which: 0 | 1): string => {
  const { machines, machinePort } = evening, one = machines[which], other = machines[1 - which]
  return !one || !other ? '' : areCalling(evening) ? `127.0.0.1:${machinePort + 1}` : machine.otherOf(one, other, machinePort)
}
const load = (): Evening => {
  if (!existsSync(FILE)) throw new Error('No evening stands here. See the head of tools/evening-side.ts')
  const evening = JSON.parse(readFileSync(FILE, 'utf8')) as Evening
  if (evening.ssh) process.env.EVENING_SSH = evening.ssh
  return evening
}
function log(line: string): void {
  const text = `${new Date().toISOString().slice(0, 19).replace('T', ' ')}Z ${line}`
  console.log(text)
  appendFileSync(LOG, `${text}\n`)
}

/** By what a machine was made of. Anything else is put there anew. */
const stampOf = ({ relays, machines, port, machinePort, sidePort, key, relayKey, secrets, beside, environment, name, pass, https, certificates }: Evening, of: string): string =>
  createHash('sha256').update(JSON.stringify([of, relays, machines, port, machinePort, sidePort, key, relayKey, secrets, beside, environment, name, pass, https, certificates])).digest('hex')
const stamp = (evening: Evening, name: string, place: string, of: string): Promise<string> => on(name, `echo ${stampOf(evening, of)} > ${place}/stamp`)
/** What a relay is started with. */
function wordsOfRelay(evening: Evening, i: number): string[] {
  const { relays: [first, second], machines, port, machinePort, sidePort, secrets, beside, name } = evening, those = machines.flatMap(one => one ? [one] : [])
  const places = areCalling(evening) ? those.map((_, i) => machine.wordOf(secrets[i]!)).join('+') : machine.addressesOf(those, machinePort)
  return [String(port), '--proxy', ...name ? [`--own=${evening.relays[i]!.url}`, `--name=${name}`] : [], `--side=${sidePort}`, `--machines=${places},beside=${machine.wordOf(beside)}`, ...(i === 1 ? [`--first=${first.url}`] : second ? [`--second=${second.url}`] : [])]
}
/** A relay that calls the machines and knows a second one has one key for both. One that is called has none, unless there is a second one. */
const secretsOfRelay = (evening: Evening): relay.Secrets => ({ ...(!areCalling(evening) ? { key: evening.key } : evening.relays[1] && { key: evening.relayKey }), pass: evening.pass })
const httpsOf = ({ https, certificates, relays, port }: Evening, i: number): relay.Https | undefined => {
  const { url } = relays[i]!
  return https ? { address: url, port, from: certificates, kept: join(CERTIFICATES, new URL(url).hostname) } : undefined
}
const startOf = (evening: Evening, i: number): relay.Start => ({ secrets: secretsOfRelay(evening), words: wordsOfRelay(evening, i), environment: evening.environment, https: httpsOf(evening, i) })
/** With this link the host opens the page, and his rooms get a machine. Nobody else's do. */
const linkOfHost = ({ pass }: Evening, address: string): string => `${address}/#pass=${pass}`
/** `before`: what is done there while nothing runs yet. */
async function putMachine(evening: Evening, which: 0 | 1, save = '', before = (): Promise<void> => Promise.resolve()): Promise<void> {
  const { machines, key, machinePort, environment, secrets } = evening, one = machines[which]!, other = machines[1 - which] ?? undefined
  await machine.put(other && areCalling(evening) ? { ...one, other: besideOf(evening, which) } : one, other, key, machinePort, environment, areCalling(evening) ? { relays: urlsOf(evening), secret: secrets[which] } : undefined, save)
  await before()
  await stamp(evening, one.name, machine.PLACE, machine.packedCommit())
  await startMachine(evening, which)
}
/** What belongs there and does not run. The one that stands by also plays matches of more than eight for those who are out of the large one, with what it has left over. */
async function startMachine(evening: Evening, which: 0 | 1): Promise<void> {
  const { machines, machinePort, beside, environment } = evening, { name } = machines[which]!
  await machine.start(name)
  if (!machines[which + 1]) await machine.startBeside(name, machinePort + BESIDE, urlsOf(evening), { secret: beside, environment })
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
  private readonly bridge: Bridge | null
  private isAgain = false

  constructor(evening: Evening, tell: (line: string) => void = log) {
    const { relays, machines, port, machinePort, sidePort, until, secret } = evening, [one, two] = machines, all = FOUR.filter(isThere(evening))
    this.evening = evening
    this.bridge = two && areCalling(evening) ? new Bridge(one.name, two.name, machinePort, machinePort + 1) : null
    this.watch = new Watch({ urls: { relay1: relays[0].url, relay2: relays[1]?.url ?? '' }, absent: FOUR.filter(who => !all.includes(who)), until, canLead: evening.lead !== '', log: tell }, Date.now())
    const options = (who: Who): EyeOptions => isRelay(who) ? { is: 'relay', place: relay.PLACE, port, side: sidePort }
      : { is: 'machine', place: machine.PLACE, port: machinePort, other: besideOf(evening, who === 'machine1' ? 0 : 1) }
    const page = { secret, urls: urlsOf(evening), say: () => this.saying, press: (what: string) => void (this.isAgain ||= what === 'again') }
    this.eyes = all.map(who => new Eye(at(evening, who).name, options(who), beat => {
      this.beats.set(who, beat)
      for (const line of beat.log) this.cannot ||= CANNOT.exec(line)?.[1] ?? ''
      this.watch.hear(who, beat, Date.now())
    }, async asked => answer(asked, at(evening, who).url ?? '', page)))
    const knocksAtName = (): Promise<void> => fetch(`${evening.name}/health`, { signal: AbortSignal.timeout(DOOR_WAITS), cache: 'no-store' }).then(async answer => ((await answer.json()) as { commit?: string }).commit === evening.commit, () => false)
      .catch(() => false).then(isOurs => this.watch.name(isOurs, Date.now()))
    this.timers = [...evening.name ? [setInterval(() => void knocksAtName(), DOOR_EACH)] : [], setInterval(() => void (this.saying = this.watch.look(Date.now())), SECOND), ...all.map(who => setInterval(() => void this.knock(who), DOOR_EACH))]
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
      // The four are heard meanwhile.
      await promisify(execFile)('bash', ['-c', `${this.evening.lead} "$1"`, 'lead', name], { timeout: 60_000 }).catch((error: { stderr?: string; code?: unknown }) => {
        throw new Error(error.stderr?.trim().slice(-300) || `ended with ${String(error.code)}`)
      })
      return
    }
    if (kind === 'start' && !isRelay(who)) {
      await this.bringForward(who)
      return startMachine(this.evening, who === 'machine1' ? 0 : 1)
    }
    await of[kind](name)
  }
  /** Before a machine starts again on which nothing ran: when the other one has played on alone meanwhile, and is gone now too, the match goes on from where that one was, and not from where this one had ended. */
  private async bringForward(who: Who): Promise<void> {
    const { name } = at(this.evening, who), otherWho = who === 'machine1' ? 'machine2' : 'machine1', { machines } = this.evening
    const folders = machines.flatMap(one => one ? [join(KEPT, one.name)] : []), other = this.beats.get(otherWho)
    if ((other && Date.now() - other.at < DEAF && other.answers !== null) || !isBehind(join(KEPT, name), folders)) return
    const copy = gather(folders, GOING)
    if (!copy) return
    await machine.giveMatch(name, copy.folder)
    rmSync(GOING, { recursive: true, force: true })
    log(`${NAMES[who]} goes on with the match as the other one had it ${span(copy.age)} ago.`)
  }
  close(): void {
    for (const eye of this.eyes) eye.close()
    this.bridge?.close()
    for (const timer of this.timers) clearInterval(timer)
  }
}

// Making ready

const random = (bytes: number): string => randomBytes(bytes).toString('hex')

/** `before`: what stands by these words already, or stood. */
export function read(words: readonly string[], values: ReturnType<typeof options>['values'], before: Evening | null = null): Evening {
  const all = words.map(word => {
    if (word === '-') return null
    const [, name = '', url = ''] = /^([^=]+)=?(.*)$/.exec(word) ?? []
    return { name, ...(url && { url: new URL(url).origin }) }
  })
  const [r1, r2, m1, m2] = all
  if (all.length !== 4 || !r1?.url || (r2 && !r2.url) || !m1) throw new Error('usage: node tools/evening-side.ts up R1=https://A R2=https://B M1=https://C M2=https://D [--pages NAME:FOLDER] [--until TIME], see its head')
  if (Boolean(m1.url) !== Boolean(m2?.url ?? m1.url)) throw new Error('Either both machines have an address, or none of them: then they call the relays.')
  const names = all.flatMap(one => one ? [one.name] : [])
  if (new Set(names).size < names.length) throw new Error('Two of the four are the same machine. When that one dies nothing stands by.')
  const [, name = null, folder = ''] = /^(?:([^:/]+):)?(.+)$/.exec(values.pages) ?? [], until = values.until ? Date.parse(values.until) : null
  if (Number.isNaN(until)) throw new Error(`--until ${values.until} is no time. 2027-01-16T03:00Z is one`)
  const kept = before?.isOver ? null : before, former = before ? [...namesOf(before), ...before.former ?? []].filter((name, i, all) => !names.includes(name) && all.indexOf(name) === i) : []
  return {
    relays: [r1, r2] as Evening['relays'], machines: [m1, m2 ?? null], pages: folder ? { name, folder } : null, until, port: Number(values.port), machinePort: Number(values['machine-port']), sidePort: Number(values['side-port']),
    environment: values.environment, browser: values.browser, lead: values.lead, ssh: values.ssh && resolve(values.ssh), name: values.name && new URL(values.name).origin, https: values.https, certificates: values.certificates,
    commit: relay.commitHere(), key: kept?.key ?? random(32), relayKey: kept?.relayKey ?? random(32), secrets: kept?.secrets ?? [random(32), random(32)], beside: kept?.beside ?? random(32), secret: kept?.secret ?? random(16), pass: kept?.pass ?? random(16),
    ...(former.length > 0 && { former }),
  }
}

/** Whether what lies in build/machine is of the same rules as the page. */
const isPacked = (commit: string): boolean => {
  const packed = machine.packedCommit()
  return packed !== '' && spawnSync('git', ['-C', root, 'diff', '--quiet', packed, commit, '--', 'rust', 'maps', 'tools/machine']).status === 0
}
/** By what a relay or a machine says at /health: somebody is in a room there, or it leads a match. */
export const isInUse = (health: string): boolean => health === 'leads' || Number(/"players":(\d+)/.exec(health)?.[1] ?? 0) > 0
/** Of which of the four somebody would be thrown out by this: they play there, and what runs is of another commit or was started with other words. `before`: the ports of what stands. */
async function inUse(evening: Evening, before: Evening): Promise<string[]> {
  const { relays, machines, commit } = evening, packed = machine.packedCommit()
  const all = [...relays.map(one => [one, relay.PLACE, commit, before.port] as const), ...machines.map(one => [one, machine.PLACE, packed, before.machinePort] as const)]
  const found = await Promise.all(all.map(async ([one, place, of, port]) => {
    if (!one) return []
    // One that cannot be reached is a sentence later on.
    const [stamp, health = ''] = (await on(one.name, `[ -e ${place}/stamp ] || exit 0; cat ${place}/stamp; curl -s -m 5 http://127.0.0.1:${port}/health; true`).catch(() => '')).split('\n')
    return stamp !== stampOf(evening, of) && isInUse(health) ? [one.name] : []
  }))
  return found.flat()
}
/** What runs there already is left alone, when it is this commit. Gives what did not work. `worths`: what each machine is worth on which something was put. */
async function bring(evening: Evening, isAnew: boolean, worths: Map<string, Worth>): Promise<string[]> {
  const { relays, machines, commit } = evening
  const runs = async (name: string, place: string, of: string): Promise<boolean> => !isAnew && (await on(name, `cat ${place}/stamp 2> /dev/null; true`)) === stampOf(evening, of)
  const weigh = async (name: string, place = ''): Promise<void> => {
    // It only tells. Where it does not come to an end the evening is made ready all the same.
    await worthOf(name, place).then(worth => {
      worths.set(name, worth)
      console.log(textOf(name, worth))
    }, (error: unknown) => console.log(`${reason(error)}. So nobody knows what ${name} is worth.`))
  }
  const packed = machine.packedCommit(), isReady = isPacked(commit)
  if (!isReady) console.log(`build/machine is ${packed === '' ? 'not there' : 'of other rules than the page'}. node tools/machine.ts pack FOLDER makes it.`)
  return relay.withRepository(async repository => {
    // Each of them for itself, and all at the same time.
    const results = await Promise.allSettled([
      ...relays.flatMap(relay => relay ? [relay] : []).map(async ({ name }, i) => {
        const https = httpsOf(evening, i)
        if (!(await runs(name, relay.PLACE, commit))) {
          await needs.prepare(name, own)
          if (https) await needs.prepareHttps(name)
          await weigh(name)
          console.log(`${name}: puts the relay there, and makes the page`)
          await relay.put(name, repository, startOf(evening, i))
          await stamp(evening, name, relay.PLACE, commit)
        }
        await relay.start(name)
        await relay.isReady(name)
        if (https) await relay.isOpen(name, https)
        console.log(`${name}: the relay hands out the page`)
      }),
      ...machines.flatMap(one => one ? [one] : []).map(async (one, i) => {
        if (!(await runs(one.name, machine.PLACE, packed))) {
          if (!isReady) throw new Error(`${one.name}: there is nothing of this commit to put there`)
          await needs.prepare(one.name, own)
          console.log(`${one.name}: puts the program there that plays`)
          await putMachine(evening, i as 0 | 1, '', () => weigh(one.name, machine.PLACE))
        } else await startMachine(evening, i as 0 | 1)
        console.log(`${one.name}: the program that plays runs`)
      }),
    ])
    return results.flatMap(result => result.status === 'rejected' ? [reason(result.reason)] : [])
  }).catch((error: unknown) => [reason(error)])
}

/** What is not as it has to be, one sentence each. */
export function lacking({ beats, isOpen, until, now, absent = [] }: { beats: ReadonlyMap<Who, Beat>; isOpen: ReadonlyMap<Who, boolean>; until: number | null; now: number; absent?: readonly Who[] }): string[] {
  const all: string[] = []
  for (const who of FOUR) {
    if (absent.includes(who)) {
      all.push(`There is no second ${isRelay(who) ? 'relay' : 'machine'}: when the first one dies the evening is over.`)
      continue
    }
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
    for (const [i, which] of (['machine1', 'machine2'] as const).entries()) if (!absent.includes(which) && seen.some(each => each && each.machines[i] === null)) all.push(`${name} does not reach ${NAMES[which].toLowerCase()}.`)
    if (isRelay(who) && !absent.includes(who === 'relay1' ? 'relay2' : 'relay1') && seen.some(each => each?.hasSecond === false)) all.push(`${name} does not reach the other one.`)
  }
  // Whoever has rented them by the hour, for as long as he wants, says no end.
  if (until !== null && until - now < HOURS * HOUR) all.push(`The machines end at ${new Date(until).toISOString().slice(11, 16)}Z, in less than ${HOURS} hours.`)
  return all
}

/** So many programs, when there are no pages. */
const PROGRAMS = 8, PROGRAMS_IN = 300 * SECOND
/** A short match by the address of the evening, of two pages or of programs. Gives what was wrong with it. */
export async function play(evening: Evening, side: Pick<Side, 'beats' | 'cannot'>, address = evening.relays[0].url): Promise<string[]> {
  const given = new AbortController(), is = { led: false, followed: evening.machines[1] === null }
  const timer = setInterval(() => {
    const leads = side.beats.get('machine1')?.machine?.leads === true
    is.led ||= leads
    is.followed ||= leads && (side.beats.get('machine2')?.machine?.wrote ?? Infinity) < 10
    // They would try it again and again.
    if (side.cannot !== '') given.abort()
  }, SECOND)
  try {
    const wrong = evening.pages ? await playPages(evening, evening.pages, address, given.signal) : await playPrograms(evening, address, given.signal)
    if (side.cannot !== '') return [`A machine could not begin the short match: ${side.cannot}`]
    return [
      ...(wrong ? [wrong] : []),
      ...(!wrong && !is.led ? ['The short match was not played by a machine.'] : []),
      ...(!wrong && !is.followed ? ['The second machine did not follow the short match.'] : []),
    ]
  } finally {
    clearInterval(timer)
  }
}
/** Gives why it did not come to its score, or ''. */
async function playPages({ browser, commit, pass }: Evening, { name, folder }: NonNullable<Evening['pages']>, address: string, signal: AbortSignal): Promise<string> {
  const words = ['tools/hostedroom.ts', folder, '--at', address, '--pass', pass, '--matches', '1', '--minutes', '1', ...(browser ? [`--browser=${browser}`] : [])], seen: string[] = []
  const hear = (line: string): void => {
    // What the robots think is for whoever looks for a fault of theirs.
    if (!line.trimStart().startsWith('[')) console.log(`  ${line}`)
    seen.push(line)
  }
  const quote = (text: string): string => `'${text.replaceAll("'", "'\\''")}'`
  try {
    if (name === null) await program(words, hear, signal)
    else {
      if ((await on(name, `cat ${PAGES}/commit 2> /dev/null; true`)) !== commit) {
        console.log(`${name}: puts there what the two pages need`)
        await on(name, `rm -rf "$HOME/${PAGES}"`)
        await relay.withRepository(repository => send(repository, name, PAGES))
        await on(name, `cd ${PAGES} && git reset -q --hard && { pnpm install --frozen-lockfile || npx --yes pnpm@10.34.5 install --frozen-lockfile; } >&2 && echo ${commit} > commit`, { seconds: 600 })
      }
      await on(name, `cd ${PAGES} && timeout 900 node ${words.map(quote).join(' ')} >&2`, { seconds: 930, hear, signal }).catch(() => {}) // What it has said tells more.
      if (signal.aborted) await on(name, 'pkill -f tools/hostedroom.ts; true')
    }
  } catch (error) {
    return `The two pages that try the evening could not begin: ${reason(error)}`
  }
  return seen.some(line => line.startsWith('yes: ')) ? '' : `The short match did not come to its score: ${seen.findLast(line => line.startsWith('NO')) ?? seen.at(-1) ?? 'nothing was said'}`
}
/** The same from this computer, without a browser and without the game: one makes the room with the host's word, and the others come by its link. */
async function playPrograms({ pass }: Evening, address: string, signal: AbortSignal): Promise<string> {
  const ends = new AbortController(), all = AbortSignal.any([signal, ends.signal, AbortSignal.timeout(PROGRAMS_IN)])
  let last = '', isOver = false, guests: Promise<void> | null = null
  await program(['tools/roomhost.ts', address, '--hosted', '--pass', pass, '--people', String(PROGRAMS)], line => {
    last = line.trim()
    const [, link] = /LINK (.+)/.exec(line) ?? []
    guests ??= link ? program(['tools/crowd.ts', link, '--people', String(PROGRAMS), '--within', '5', '--minutes', '1'], line => {
      if (/: none|longer than|without the room|trouble/.test(line)) console.log(`  ${line.trim()}`)
    }, all) : null
    isOver ||= /is over$/.test(line)
  }, all)
  await (isOver ? guests : ends.abort())
  return isOver ? '' : `The short match of ${PROGRAMS} programs did not come to its end: ${last || 'nothing was said'}`
}
/** One of this repository, here, until it ends. */
async function program(words: readonly string[], hear: (line: string) => void, signal: AbortSignal): Promise<void> {
  const child = spawn(process.execPath, words, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'], signal })
  child.on('error', () => {})
  createInterface(child.stdout).on('line', hear)
  await new Promise(done => child.once('close', done))
}

async function up(words: readonly string[], values: ReturnType<typeof options>['values']): Promise<void> {
  const before = existsSync(FILE) ? load() : null, evening = read(words, values, before)
  if (evening.ssh) process.env.EVENING_SSH = evening.ssh
  const busy = before && !values.anew ? await inUse(evening, before) : []
  if (busy.length > 0) throw new Error(`Somebody plays at ${busy.join(' and ')}, and what runs there is of another commit or was started with other words than these. Nothing was touched. Wait until nobody plays, or say --anew, which throws them out.`)
  endKeeper()
  mkdirSync(own, { recursive: true, mode: 0o700 })
  writeFileSync(FILE, JSON.stringify(evening, null, 1), { mode: 0o600 })
  const worths = new Map<string, Worth>(), wrong = await bring(evening, values.anew, worths)
  const side = new Side(evening)
  let lacks: string[] = []
  const look = async (seconds: number): Promise<void> => {
    for (const end = Date.now() + seconds * SECOND; ; await sleep(SECOND)) {
      lacks = lacking({ beats: side.beats, isOpen: side.isOpen, until: evening.until, now: Date.now(), absent: FOUR.filter(who => !isThere(evening)(who)) })
      if (Date.now() > end || (lacks.length === 0 && side.isOpen.size > 0)) return
    }
  }
  await look(30)
  const areBrought = wrong.length === 0
  console.log(areBrought && lacks.length === 0 ? `All four stand. ${evening.pages ? 'Two pages' : 'Programs'} play a short match.` : `So far:\n${[...wrong, ...lacks].map(text => `- ${text}`).join('\n')}`)
  if (areBrought) wrong.push(...await play(evening, side))
  // By then the relays have seen people come, and know whether the proxy says who they are.
  await look(15)
  for (const url of urlsOf(evening)) {
    const hasPage = await fetch(`${url}/side/${evening.secret}/now`, { signal: AbortSignal.timeout(DOOR_WAITS) }).then(answer => answer.ok, () => false)
    if (!hasPage) wrong.push(`The page beside the host is not there by ${url}. Does another program have the port ${evening.sidePort} there? --side-port takes another one.`)
  }
  side.close()
  keep()
  const all = [...lacks, ...wrong], [address, other] = urlsOf(evening).map(url => `${url}/side/${evening.secret}`)
  console.log(all.length === 0 ? '\nready' : `\nNOT READY:\n${all.map(text => `- ${text}`).join('\n')}`)
  for (const one of evening.machines) {
    const worth = one && worths.get(one.name), reasons = worth ? against(worth) : []
    if (reasons.length > 0) console.log(`${one!.name} is not for a match of sixty-four: ${reasons.join('; ')}.`)
  }
  if (!evening.pages) console.log('Programs have played it, and no browser has (--pages).')
  console.log(`\nThe address of the evening:       ${evening.name || evening.relays[0].url}\nThe link for the host alone:      ${linkOfHost(evening, evening.name || evening.relays[0].url)}\nThe page for whoever helps the host: ${address}\n${other ? `  the same by the second relay:      ${other}\n` : ''}It goes on looking after this window is closed. node tools/evening-side.ts look | wipe`)
  process.exitCode = all.length === 0 ? 0 : 1
}

/** By a name that leads to the first relay now. Nobody looks after the evening meanwhile, so it is for the time before people come. */
async function tryBy(address: string): Promise<void> {
  const evening = load(), { origin } = new URL(address)
  endKeeper()
  const side = new Side(evening)
  await sleep(5 * SECOND)
  const wrong = await play(evening, side, origin), page = `${origin}/side/${evening.secret}`
  if (!await fetch(`${page}/now`, { signal: AbortSignal.timeout(DOOR_WAITS) }).then(answer => answer.ok, () => false)) wrong.push(`The page beside the host is not there by ${origin}.`)
  side.close()
  keep()
  console.log(wrong.length === 0 ? `\nready, by ${origin} too. The page for whoever helps the host: ${page}` : `\nNOT READY BY ${origin}:\n${wrong.map(text => `- ${text}`).join('\n')}`)
  process.exitCode = wrong.length === 0 ? 0 : 1
}

/** Of machines on which nothing stands yet. What was put there for it goes again. */
async function tellWorth(names: readonly string[], ssh: string): Promise<void> {
  if (ssh) process.env.EVENING_SSH = resolve(ssh)
  mkdirSync(own, { recursive: true, mode: 0o700 })
  if (machine.packedCommit() === '') console.log('Nobody can say how quick it is: node tools/machine.ts pack FOLDER comes first.')
  // Who ends it ends what it does there, and then nothing of it may stay.
  process.on('SIGINT', () => {})
  await Promise.all(names.map(async name => {
    // All its processors work for a while.
    await on(name, `for place in ${relay.PLACE} ${machine.PLACE}; do [ -e "$HOME/$place" ] && { echo "an evening stands there" >&2; exit 1; }; done; true`)
    await needs.prepare(name, own)
    try {
      if (machine.packedCommit() !== '') await machine.sendPacked(name, TRIAL)
      console.log(textOf(name, await worthOf(name, machine.packedCommit() === '' ? '' : TRIAL)))
    } finally {
      await on(name, `rm -rf "$HOME/${TRIAL}"`)
      await needs.takeAway(name)
    }
  }))
}

/** One of the four is gone, and another machine stands in its place. Whoever plays over the other half notices nothing. */
async function replace(name: string, by: string): Promise<void> {
  const evening = load(), { relays, machines, commit, port, machinePort } = evening, pair = relays.some(one => one?.name === name) ? relays : machines
  const isOfRelays = pair === relays, which = pair.findIndex(one => one?.name === name), old = pair[which], other = pair[1 - which], [, ofNew = '', address = ''] = /^([^=]+)=?(.*)$/.exec(by) ?? []
  const all = [...relays, ...machines].flatMap(one => one?.name ?? []), url = address ? new URL(address).origin : old?.url
  if (!old) throw new Error(`${name} is none of the four. They are ${all.join(', ')}.`)
  if (ofNew === '' || (ofNew !== name && all.includes(ofNew))) throw new Error(`usage: node tools/evening-side.ts replace ${name} NEW`)
  // The pages that are open know both relays by their addresses.
  if (isOfRelays && url !== old.url) throw new Error(`Whoever plays looks for this relay at ${old.url}. Lead that address to ${ofNew}, and say: replace ${name} ${ofNew}`)
  if (!isOfRelays && Boolean(url) === areCalling(evening)) throw new Error('These machines call the relays, and the new one has no address either.')
  if (!isOfRelays && !isPacked(commit)) throw new Error('There is nothing in build/machine to put there, or it has other rules.')
  endKeeper()
  try {
    const folders = pair.flatMap(one => one ? [join(KEPT, one.name)] : []), copy = isOfRelays ? youngestRooms(folders) : gather(folders, GOING), age = copy ? Math.round(copy.age / SECOND) : 0
    const said = other ? await on(other.name, `curl -s -m 3 http://127.0.0.1:${isOfRelays ? port : machinePort}/health; true`, { seconds: 15 }).catch(() => '') : ''
    // The other half has all of it, and the new one gets it from there.
    const isLed = isOfRelays ? said.startsWith('{') : said === 'leads', save = isLed ? undefined : copy?.folder
    pair[which] = { name: ofNew, ...(url && { url }) } as Named
    await needs.prepare(ofNew, own)
    const https = isOfRelays ? httpsOf(evening, which) : undefined
    if (https) await needs.prepareHttps(ofNew)
    if (ofNew !== name) evening.former = [...evening.former ?? [], name].filter(one => one !== ofNew)
    console.log(isLed ? `${other!.name} goes on with it, and ${ofNew} stands by.` : save ? `${ofNew} goes on with what was there ${age} seconds ago.` : `Nothing is kept here, and ${ofNew} begins anew.`)
    if (isOfRelays) await relay.withRepository(async repository => {
      await relay.put(ofNew, repository, startOf(evening, which), save)
      await relay.start(ofNew)
      await relay.isReady(ofNew)
      if (https) await relay.isOpen(ofNew, https).catch((error: unknown) => console.log(reason(error)))
    })
    else {
      await putMachine(evening, which as 0 | 1, save)
      if (other && url && url !== old.url) await machine.leadTo(other.name, machinePort, url).catch((error: unknown) => console.log(`${reason(error)}. It looks for the new one at the old address. When it is there again: replace ${other.name} ${other.name}`))
    }
    writeFileSync(FILE, JSON.stringify(evening, null, 1), { mode: 0o600 })
    // Relays that call the machines have to know where the new one is. Each starts again with its rooms, the second one first: when the first one is away for a moment everybody may go there.
    for (const [i, one] of [...relays.entries()].reverse()) {
      if (!one) continue
      const change = url !== old.url ? relay.change(one.name, startOf(evening, i)) : Promise.resolve()
      await change.then(() => stamp(evening, one.name, relay.PLACE, commit)).catch((error: unknown) => console.log(`${one.name}: ${reason(error)}`))
    }
    for (const one of machines) if (one) await stamp(evening, one.name, machine.PLACE, machine.packedCommit()).catch(() => {})
    log(`${ofNew} stands in the place of ${name}${save ? `, and goes on with what was there ${age} seconds before` : ''}.`)
  } finally {
    rmSync(GOING, { recursive: true, force: true })
    keep()
  }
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
/** So long nothing may come of the match, or of the rooms, until the log says so. */
const OLD = 120 * SECOND
async function stay(): Promise<void> {
  const began = Date.now()
  const side = new Side(load())
  process.on('uncaughtException', error => log(`A fault of the program that watches: ${reason(error)}`))
  log('Somebody watches from now on.')
  const { relays, machines, commit } = load()
  for (const [what, all, place] of [['rooms', relays, relay.roomsAt(commit)], ['match', machines, `${machine.PLACE}/save`]] as const) {
    const copies = new Copies(KEPT, all.flatMap(one => one ? [one.name] : []), place)
    let isTold = false
    setInterval(() => {
      // Of both of them, or nobody need know it.
      const isOld = copies.all.every(({ copy }) => Date.now() - copy.heardAt > OLD) && Date.now() - began > OLD
      if (isOld !== isTold) log(isOld ? `For two minutes nothing of the ${what} has come to us. What is kept here gets older.` : `The ${what} ${what === 'match' ? 'comes' : 'come'} to us again.`)
      isTold = isOld
    }, 5 * SECOND)
  }
  setInterval(() => {
    writeFileSync(`${NOW}.new`, JSON.stringify({ at: Date.now(), ...side.saying, ...side.watch.state }))
    renameSync(`${NOW}.new`, NOW)
  }, SECOND)
  await side.mend()
}
function look(): void {
  load()
  const now = existsSync(NOW) ? JSON.parse(readFileSync(NOW, 'utf8')) as Saying & { at: number } : null
  console.log(now && Date.now() - now.at < 10 * SECOND ? now.text : 'NOBODY WATCHES. node tools/evening-side.ts stay')
  console.log(existsSync(LOG) ? readFileSync(LOG, 'utf8').trim().split('\n').slice(-20).join('\n') : '')
}

/** Each of these machines for itself: one that is dead keeps none of the others. Gives what is to be said of each, and whether nothing is left there. */
export const wipeEach = (all: readonly (readonly [name: string, wipe: (name: string) => Promise<string>, gone?: string])[]): Promise<{ text: string; isClean: boolean }[]> => Promise.all(all.map(([name, wipe, gone = '']) => wipe(name).then(
  left => ({ text: `${name}: ${left === '' ? `nothing is left${gone}` : `STILL THERE: ${left}`}`, isClean: left === '' }),
  (error: unknown) => ({ text: `${name}: NOT WIPED, and nobody knows what is there: ${reason(error)}. Say wipe once more when it can be reached.`, isClean: false }))))
async function wipe(): Promise<void> {
  const evening = load(), { relays, machines, pages, former = [] } = evening
  endKeeper()
  // Somebody may have asked what it is worth, and his line broke before it was taken away again.
  const wipeRest = (wipes: (name: string) => Promise<string>) => async (name: string): Promise<string> => await wipes(name) + await on(name, `rm -rf "$HOME/${TRIAL}"`) + await needs.takeAway(name)
  const wipeMachine = async (name: string): Promise<string> => {
    const to = join(own, 'past', name)
    mkdirSync(to, { recursive: true })
    // Nothing is taken away before they are here.
    await bringHome(name, `${machine.PLACE}/save-past`, to)
    return wipeRest(machine.wipe)(name)
  }
  const left = await wipeEach([
    ...relays.flatMap(one => one ? [[one.name, wipeRest(name => relay.wipe(name)), `${relays[1] ? ', and the key between the two relays is gone' : ''}, and so is the host's word`] as const] : []),
    ...machines.flatMap(one => one ? [[one.name, wipeMachine] as const] : []), ...former.map(name => [name, async (name: string) => await relay.wipe(name) + await wipeMachine(name)] as const),
    ...(pages?.name ? [[pages.name, (name: string) => relay.wipe(name, PAGES)] as const] : []),
  ])
  for (const { text } of left) console.log(text)
  console.log(`The matches that were played, without names, and the log: ${own}`)
  rmSync(KEPT, { recursive: true, force: true })
  if (left.some(({ isClean }) => !isClean)) {
    writeFileSync(FILE, JSON.stringify({ ...evening, isOver: true } satisfies Evening, null, 1), { mode: 0o600 })
    process.exitCode = 1
  } else rmSync(FILE)
}

const options = () => parseArgs({
  allowPositionals: true,
  options: {
    pages: { type: 'string', default: '' }, until: { type: 'string', default: '' }, anew: { type: 'boolean', default: false }, port: { type: 'string', default: '8080' }, 'machine-port': { type: 'string', default: '8100' }, 'side-port': { type: 'string', default: '47090' },
    https: { type: 'boolean', default: false }, certificates: { type: 'string', default: '' }, lead: { type: 'string', default: '' }, ssh: { type: 'string', default: '' }, name: { type: 'string', default: '' }, environment: { type: 'string', multiple: true, default: [] }, browser: { type: 'string', default: '' },
  },
})
if (process.argv[1] === import.meta.filename) {
  const { values, positionals: [command, ...words] } = options()
  try {
    if (command === 'up') await up(words, values)
    else if (command === 'look') look()
    else if (command === 'worth' && words.length > 0) await tellWorth(words, values.ssh)
    else if (command === 'try' && words[0]) await tryBy(words[0])
    else if (command === 'stay' && words[0] === 'inside') await stay()
    else if (command === 'stay') {
      load()
      endKeeper()
      keep()
      console.log('It watches, also when this window is closed.')
    } else if (command === 'replace' && words.length === 2) await replace(words[0]!, words[1]!)
    else if (command === 'wipe') await wipe()
    else throw new Error('usage: node tools/evening-side.ts up ... | worth NAME... | try ADDRESS | look | stay | replace OLD NEW | wipe, see its head')
  } catch (error) {
    console.error(reason(error))
    process.exitCode = 1
  }
}
