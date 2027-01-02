/**
 * Somebody is gone from a match that one machine plays for all (docs/hosted.md): each of the four things that the host of a room can have happen then, by both of his times, among three people and among sixteen, and while another machine goes on with the match.
 * What the others hear of it, and how long the match stands still for them, has to be what rust/host/src/gone.txt says of every room.
 *
 *   node judge/gone.ts <folder of Zero Hour, with Generals in ZH_Generals> [--only lost]
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { abreast } from '../src/net/abreast.ts'
import { HostedLine } from '../src/net/hosted.ts'
import { settingsOf } from '../src/net/machines.ts'
import type { Waiting } from '../src/net/protocol.ts'
import { Guest } from '../src/seen/guest.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { withOurMaps } from './ourmaps.ts'

const { values: { only }, positionals: [given] } = parseArgs({ allowPositionals: true, options: { only: { type: 'string', default: '' } } })
if (!given) throw new Error('usage: node judge/gone.ts <folder of Zero Hour>')
const NAME = 'abcd-1', PORT = 8300, AT_ONCE = 5
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), build = join(root, 'build/gone')
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1', THREADS: '1' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds)), children: ChildProcess[] = []
process.on('exit', () => {
  for (const child of children) child.kill('SIGKILL')
  rmSync(folder, { recursive: true, force: true })
})
const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
if (built.status !== 0) throw new Error('rust/host cannot be built')
const program = built.stdout.trim().split('\n').at(-1)!
rmSync(build, { recursive: true, force: true })

/** Somebody who sits there, as his page does it: he reads the letters and says that they have come. */
class Person {
  readonly heard: { at: number; says: string }[] = []
  me = -1
  private line: HostedLine | null = null
  private guest: Guest | null = null
  private player = 127
  /** When the letters came that were due at these milliseconds of the match */
  readonly went: [now: number, at: number][] = []
  private readonly to: string[]
  private readonly ticket: Uint8Array
  constructor(to: string[], ticket: Uint8Array) {
    this.to = to
    this.ticket = ticket
  }
  comes(): void { this.line = new HostedLine(this.to.map(abreast), this.ticket) }
  /** His page is no more: nobody says goodbye. */
  goes(): void {
    this.line?.close()
    this.line = this.guest = null
  }
  goOnWithout(slot: number): void { this.line?.say({ kind: 'without', slot }) }
  round(now: number): void {
    const { line } = this
    if (!line) return
    line.step(now)
    const { setup } = line
    for (const news of line.takeNews()) {
      if (news.kind === 'setup') [this.me, this.player] = [news.me, news.players.find(({ slot }) => slot === news.me)?.index ?? 127]
      else if (news.kind === 'seat') this.heard.push({ at: now, says: `${news.slot} ${news.is}` })
      else if (news.kind === 'away') this.heard.push({ at: now, says: news.all.length === 0 ? 'goes on' : `waits for ${news.all.map(({ slot }) => slot).join()}` })
      else if (news.kind === 'waits' && news.why === 'most') this.heard.push({ at: now, says: 'waits for most' })
    }
    for (const letter of line.letters()) {
      if (!setup) continue
      if (letter.isFirst || !this.guest) this.guest = new Guest(setup.across, setup.wide * setup.high, this.player)
      this.guest.read(letter.bytes)
      line.confirm(...this.guest.confirmation())
      this.went.push([now, letter.at])
    }
  }
  /** Milliseconds between two moments in which the match stood still for him */
  stood(from: number, to: number): number {
    const all = this.went.filter(([now]) => now >= from && now <= to), [first, last] = [all[0], all.at(-1)]
    return first && last ? last[0] - first[0] - (last[1] - first[1]) : 0
  }
}

interface Trial {
  name: string
  people: number
  wait: Waiting
  /** Who is gone, and from when to when, in seconds of this trial */
  gone: [who: number, from: number, to: number][]
  votesAt?: number
  /** When the machine that plays is killed */
  diesAt?: number
  /** What the first one hears: of whom, and about so many seconds after the trial has begun */
  hears: [says: string, at: number][]
  /** So many seconds the match stands still for him */
  stands: number
  /** Who was gone is back at the end, and watches or leads his army. */
  watches: boolean
}
const LAST = 40, long = { each: 5, inAll: 30 }, short = { each: 8, inAll: 8 }
/** Twice for four seconds, of which each costs three, and then for good: two are left. */
const again: Trial['gone'] = [[1, 5, 9], [1, 13, 17], [1, 21, 32]]
const ends = (then: Waiting['then'], says: string): Trial[] => [
  { name: `${then}, each time`, people: 3, wait: { ...long, then }, gone: [[1, 5, 25]], hears: [['1 gone', 8], [says, then === 'computer' || then === 'stands' ? 11 : 10.7]], stands: 4.7, watches: then === 'lost' || then === 'allies' },
  { name: `${then}, in all`, people: 3, wait: { ...short, then }, gone: again, hears: [[says, then === 'computer' || then === 'stands' ? 27 : 24]], stands: 8, watches: then === 'lost' || then === 'allies' },
]
const trials: Trial[] = [
  ...ends('computer', '1 computer'), ...ends('lost', '1 out'), ...ends('allies', '1 allies'), ...ends('stands', '1 stands'),
  { name: 'back in time', people: 3, wait: { ...long, then: 'lost' }, gone: [[1, 5, 9]], hears: [], stands: 3, watches: false },
  { name: 'sixteen, lost, two at once', people: 16, wait: { ...long, then: 'lost' }, gone: [[3, 5, 25], [9, 5, 25]], hears: [['3 out', 10.7], ['9 out', 10.7]], stands: 0, watches: true },
  { name: 'sixteen, computer, two at once', people: 16, wait: { ...long, then: 'computer' }, gone: [[3, 5, 25], [9, 5, 25]], hears: [['3 computer', 11], ['9 computer', 11]], stands: 0, watches: false },
  { name: 'the others do not want to wait', people: 3, wait: { each: 20, inAll: 60, then: 'stands' }, votesAt: 7, gone: [[1, 5, 30]], hears: [['1 stands', 15.9]], stands: 9.9, watches: false },
  { name: 'the machine dies, lost in all', people: 3, wait: { ...short, then: 'lost' }, gone: again, diesAt: 18, hears: [['1 out', 24]], stands: 8, watches: true },
  // What the engine has to hear of the first one waits until the clock goes on, and that the machine does not live to see.
  { name: 'the machine dies while all wait for the second one', people: 3, wait: { each: 6, inAll: 30, then: 'lost' }, gone: [[1, 5, 28], [2, 8, 16]], diesAt: 12.6, hears: [['1 out', 11.7]], stands: 10, watches: true },
  { name: 'the machine dies, stands', people: 3, wait: { ...long, then: 'stands' }, gone: [[1, 5, 30]], diesAt: 18, hears: [['1 stands', 11]], stands: 4.7, watches: false },
]

/** What was otherwise than it should be */
async function play(trial: Trial, port: number): Promise<string[]> {
  const { name, people, wait, gone, votesAt = Infinity, diesAt = Infinity, hears, stands, watches } = trial, faults: string[] = [], place = join(build, String(port))
  const has = (is: boolean, what: string): void => void (is || faults.push(`${name}: ${what}`))
  mkdirSync(place, { recursive: true })
  const secret = randomBytes(32).toString('hex'), key = join(place, 'key'), ports = diesAt < Infinity ? [port, port + 1] : [port]
  writeFileSync(key, secret)
  const said = ['', ''], programs = ports.map((own, i) => {
    const child = spawn(program, ['stand', `port=${own}`, `key=${key}`, `save=${join(place, `save-${i}`)}`, ...ports.length > 1 ? [`other=127.0.0.1:${ports[1 - i]}`] : []], { env, stdio: ['ignore', 'pipe', 'inherit'] })
    child.stdout.setEncoding('utf8').on('data', (more: string) => { said[i] += more })
    children.push(child)
    return child
  })
  const machines = new PlayingMachines(ports.map(port => `ws://127.0.0.1:${port}`).join('+'), secret)
  for (let i = 0; i < 600 && !machines.areThere; ++i) await sleep(100)
  await sleep(1500)
  const tickets = Array.from({ length: people }, () => new Uint8Array(randomBytes(16)))
  // Two are allies, for what allies can get.
  const seats = tickets.map((_, slot) => ({ place: slot, kind: 'player', name: '', values: new Map([['team', String(Math.min(slot >> 1, 3))]]) })) as unknown as Parameters<typeof settingsOf>[0]['seats']
  const values = new Map([['map', 'maps\\meridian\\meridian.map'], ['cash', '10000'], ['rules', '1']])
  const hasBegun = machines.begin({
    name: NAME, number: 1, settings: settingsOf({ seats, values }, 77), steps: 60, wait, strength: 1, watchDelay: 0, gathering: 60, host: tickets[0]!, map: new Uint8Array(0), seats: tickets.map((ticket, slot) => ({ ticket, slot, name: `N${slot}`, away: 0 })),
  }, { isBeside: false, isMany: people > 8, isLent: true })
  has(hasBegun, 'no machine begins')
  const all = tickets.map(ticket => new Person(ports.map(port => `ws://127.0.0.1:${port}/play`), ticket)), first = all[0]!
  for (const person of all) person.comes()
  const turn = async (): Promise<number> => {
    await sleep(4)
    const now = performance.now()
    for (const person of all) person.round(now)
    return now
  }
  for (const end = performance.now() + 120_000; all.some(({ went }) => (went.at(-1)?.[1] ?? 0) < 2000);) if (await turn() > end) return [`${name}: after two minutes not all are in the match`, ...said]
  const began = performance.now(), isAway = all.map(() => false), isNow = { voted: false, dead: false }
  for (let time = 0; time < LAST; time = (await turn() - began) / 1000) {
    for (const [who, person] of all.entries()) {
      const isGone = gone.some(([one, from, to]) => one === who && time >= from && time < to)
      if (isGone !== isAway[who]) isGone ? person.goes() : person.comes()
      isAway[who] = isGone
    }
    if (time > votesAt && !isNow.voted) {
      isNow.voted = true
      for (const [who, person] of all.entries()) if (!isAway[who]) person.goOnWithout(gone[0]![0])
    }
    if (time > diesAt && !isNow.dead) {
      isNow.dead = true
      programs[machines.stands.findIndex(stand => stand?.match === NAME)]?.kill('SIGKILL')
    }
  }
  const heard = first.heard.filter(({ at }) => at > began).map(({ at, says }) => ({ says, at: (at - began) / 1000 }))
  for (const [says, at] of hears) {
    const it = heard.find(it => it.says === says)
    has(it !== undefined && Math.abs(it.at - at) < 0.8, `'${says}' should be heard after ${at} s and is ${it ? `after ${it.at.toFixed(1)}` : 'not'}`)
  }
  const isDead = diesAt < Infinity, stood = first.stood(began, performance.now()) / 1000
  // Another machine needs a moment.
  has(Math.abs(stood - stands) < (isDead ? 4 : 0.8), `it should stand still for ${stands} s in all and does for ${stood.toFixed(1)}`)
  for (const who of new Set(gone.filter(([who]) => name.includes('two at once') || who === 1).map(([who]) => who))) {
    const last = heard.filter(({ says }) => says.startsWith(`${who} `)).at(-1)?.says
    has(all[who]!.me === (watches ? 255 : who), `${who} ${watches ? 'should watch' : 'should lead his army'} when he is back`)
    has(last === undefined ? hears.length === 0 || stands > 0 : last === `${who} ${watches ? 'out' : 'here'}`, `the last that is heard of ${who} is ${last}`)
  }
  for (const text of said) for (const line of text.split('\n')) if (/differ|panicked|cannot|is not kept/.test(line)) faults.push(`${name}: ${line}`)
  console.log(`${faults.length === 0 ? 'good' : 'BAD '}  ${name}: stood ${stood.toFixed(1)} s; ${heard.map(({ says, at }) => `${says} ${at.toFixed(1)}`).join(', ')}`)
  machines.close()
  for (const person of all) person.goes()
  for (const child of programs) child.kill('SIGKILL')
  return faults
}
const wanted = trials.filter(({ name }) => name.includes(only)), faults: string[] = []
for (let i = 0; i < wanted.length; i += AT_ONCE) faults.push(...(await Promise.all(wanted.slice(i, i + AT_ONCE).map((trial, j) => play(trial, PORT + 2 * (i + j))))).flat())
console.log(faults.length === 0 ? `${wanted.length} trials: whoever is gone is treated as the host has said` : `${faults.length} FAULTS\n${faults.join('\n')}`)
process.exit(faults.length === 0 ? 0 : 1)
