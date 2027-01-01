// With EVENING_LAB=real it breaks the evening that stands by evening-side.ts from here: then only programs can be ended, --only 'program'.
//
// Breaks one thing after the other in an evening that stands in the lab (lab.ts), while two pages play a match, and more people without a page with --people, and says of each: after how long it was noticed, after how long all was well again, and what the two players saw of it.
//
//   node tools/side/breaks.ts [--only WORDS] [--people 8] [--out FILE]      those whose name has these words in it. First: lab.ts up FOLDER, lab.ts side up

import { type ChildProcess, spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { addressNow, browserWords, commandOf, cut, type FOUR, game, hasPage, inside, join_, leadToNew, type Name, NEW, openDoor, openName, powerOff, powerOn, shutDoor, tryInside, written } from './lab.ts'
import type { Saying, Who } from './watch.ts'

const { values } = parseArgs({ options: { only: { type: 'string', default: '' }, people: { type: 'string', default: '2' }, out: { type: 'string', default: '' } } })
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
type Four = (typeof FOUR)[number]
interface Now extends Saying { at: number; troubles: string[]; roomAt: Who | null; leader: Who | null }
const now = (): Now | null => {
  try {
    return JSON.parse(written('now.json')) as Now
  } catch {
    return null // It is just being written, or our own machine does not answer.
  }
}
const log = (): string[] => written('log').trim().split('\n')
interface Beat { at: number; name: string; ran: number; heard: number; edge: string }
const beats = (): Beat[] => tryInside('pages', 'bash', '-c', 'tail -5000 ~/evening-pages/pulse 2> /dev/null').split('\n').filter(line => line.endsWith('}')).map(line => JSON.parse(line) as Beat)

/** Ends programs of ours there by the words of their command, and no others: the machine may have some of somebody else's. */
const kill = (name: Name, words: string, signal = 'KILL'): void => void tryInside(name, 'bash', '-c', `cd / && for pid in $(pgrep -f '${words}'); do
  case "$(readlink /proc/$pid/cwd)/" in "$HOME/evening-relay/"*|"$HOME/match-machine/"*|"$HOME/evening-pages/"*|/repository/*) kill -${signal} $pid;; esac
done`)
const RELAY = 'tools/relay[.]ts [0-9]', MACHINE = 'host stand '
const all = (name: Four): void => kill(name, name.startsWith('r') ? 'run.sh|tools/relay' : 'host (keep|stand) |tunnel')
const fill = (name: Four): void => void inside(name, 'bash', '-c', `cd ~ && mkdir -p evening-relay match-machine && yes 'an old line of a log' | head -c 60M >> ${name.startsWith('r') ? 'evening-relay' : 'match-machine'}/log; fallocate -l $(($(df --output=avail -B1 . | tail -1) - 1000000)) filler`)

const leads = (): Four => {
  for (let tries = 0; tries < 20; ++tries) {
    const is = now()
    if (is?.leader) return is.leader === 'machine2' ? 'm2' : 'm1'
  }
  throw new Error('nobody knows which machine plays')
}
const follows = (): Four => leads() === 'm1' ? 'm2' : 'm1'
interface Break { what: string; hurt: () => void; /** What comes back by itself, or what another one mends, after so many seconds. */ heal?: [seconds: number, work: () => void]; needs?: 'relay1'; /** So many seconds it may take in all. */ within?: number; /** What has to be so before it is hurt. */ before?: () => Promise<void> }
const once = (pick: () => Four): (() => Four) => {
  let name: Four | undefined
  return () => name ??= pick()
}
const breaks: (() => Break)[] = [
  () => ({ what: 'first relay: its program is killed', hurt: () => kill('r1', RELAY), needs: 'relay1' }),
  () => ({ what: 'first relay: the program, and what starts it again', hurt: () => all('r1'), needs: 'relay1' }),
  () => ({ what: 'first relay: the proxy before it is dead for 40 s', hurt: () => shutDoor('r1'), heal: [40, () => openDoor('r1')], needs: 'relay1' }),
  () => ({ what: 'first relay: no line for 40 s', hurt: () => cut('r1'), heal: [40, () => join_('r1')], needs: 'relay1' }),
  () => ({ what: 'first relay: its program hangs', hurt: () => kill('r1', RELAY, 'STOP'), needs: 'relay1' }),
  () => ({ what: 'first relay: the whole machine is off for 40 s', hurt: () => powerOff('r1'), heal: [40, () => powerOn('r1')], needs: 'relay1' }),
  () => ({ what: 'first relay: its disk is full', hurt: () => fill('r1'), heal: [60, () => void inside('r1', 'bash', '-c', 'rm -f ~/filler')], needs: 'relay1' }),
  () => ({ what: 'second relay: the program, and what starts it again', hurt: () => all('r2'), needs: 'relay1' }),
  () => ({ what: 'the relay that has taken over: the program, and what starts it again', hurt: () => all('r2'), needs: 'relay1', async before() {
    all('r1')
    for (const end = Date.now() + 60_000; now()?.roomAt !== 'relay2'; await sleep(500)) if (Date.now() > end) throw new Error('the second relay does not take over')
  } }),
  () => ({ what: 'second relay: no line for 40 s', hurt: () => cut('r2'), heal: [40, () => join_('r2')], needs: 'relay1' }),
  () => ({ what: 'the machine that plays: its program is killed', hurt: () => kill(leads(), MACHINE) }),
  () => ({ what: 'the machine that plays: the program, and what starts it again', hurt: () => all(leads()) }),
  () => {
    const name = once(leads)
    return { what: 'the machine that plays: no line for 40 s', hurt: () => cut(name()), heal: [40, () => join_(name())] }
  },
  () => ({ what: 'the machine that plays: its program hangs', hurt: () => kill(leads(), MACHINE, 'STOP') }),
  () => {
    const name = once(leads)
    return { what: 'the machine that plays: the whole machine is off for 40 s', hurt: () => powerOff(name()), heal: [40, () => powerOn(name())] }
  },
  () => {
    const name = once(leads)
    return { what: 'the machine that plays: its disk is full', hurt: () => fill(name()), heal: [60, () => void inside(name(), 'bash', '-c', 'rm -f ~/filler')] }
  },
  () => ({ what: 'the other machine: the program, and what starts it again', hurt: () => all(follows()) }),
  () => {
    const name = once(follows)
    return { what: 'the other machine: no line for 40 s', hurt: () => cut(name()), heal: [40, () => join_(name())] }
  },
  () => {
    // As a landlord does it: what comes back had ended long before the one that has played alone.
    const [first, second] = [once(leads), once(follows)]
    return { what: 'the other machine is off, the one that plays is alone for 90 s and then off too, and the other one comes back', hurt: () => {
      first()
      powerOff(second())
    }, heal: [90, () => {
      powerOff(first())
      setTimeout(() => powerOn(second()), 5000)
      setTimeout(() => powerOn(first()), 90_000)
    }], within: 400 }
  },
  // One of these two is the last one of its evening: the four are other ones then. Later the second one of them is there again.
  () => ({ what: 'both machines that play are gone for good, and after 30 s another one is put in the place of the first', hurt: () => (['m1', 'm2'] as const).forEach(powerOff), heal: [30, () =>
    replace('m1', written('evening.json').includes('https://m1') ? `${NEW}=https://${NEW}.evening.test` : NEW, () => powerOn('m2'))], within: 600 }),
  () => ({ what: 'both relays are gone for good, and after 30 s another one is put in the place of the first', hurt: () => (['r1', 'r2'] as const).forEach(powerOff), heal: [30, () => {
    leadToNew('r1')
    replace('r1', NEW, () => powerOn('r2'))
  }], needs: 'relay1', within: 900 }),
  () => ({ what: 'the server of the name is dead for 40 s', hurt: () => shutDoor('name'), heal: [40, openName] }),
  () => ({ what: 'our own computer: the program that watches is killed', hurt: () => kill('side', 'evening-side.ts stay') }),
  () => ({ what: 'our own computer: no line for 40 s', hurt: () => cut('side'), heal: [40, () => join_('side')] }),
]

/** By our own command, and twenty seconds after it has ended something else. */
function replace(name: Four, by: string, then: () => void): void {
  const [program, rest] = commandOf('side', 'bash', '-c', `cd /repository && exec node tools/evening-side.ts replace ${name} ${by}`)
  spawn(program, rest, { stdio: 'inherit' }).once('close', () => setTimeout(then, 20_000))
}

let pages: ChildProcess | null = null
/** Nobody plays any more. A match would be kept for those who were in it, and no machine would be free for the next one. */
function clear(): void {
  kill('pages', 'hostedroom|chrom|crowd')
  for (const name of ['m1', 'm2'] as const) {
    all(name)
    tryInside(name, 'bash', '-c', 'rm -rf ~/match-machine/save')
  }
}
/** Two people begin a match, at the first relay. */
async function play(): Promise<void> {
  clear()
  await sleep(10_000)
  await calm(120)
  tryInside('pages', 'bash', '-c', 'rm -f ~/evening-pages/pulse')
  // The robots and the crowd are those of the commit that stands there.
  const begin = (command: string): ChildProcess => {
    const [program, rest] = commandOf('pages', 'bash', '-c', `cd ~/evening-pages && ${command}`)
    return spawn(program, rest, { stdio: ['ignore', 'pipe', 'pipe'] })
  }
  const crowd = Number(values.people) - 2
  const child = pages = begin(`exec node tools/hostedroom.ts ${game} --at ${addressNow()} --pass ${(JSON.parse(written('evening.json')) as { pass: string }).pass} --matches 1 --minutes 300 --pulse ~/evening-pages/pulse --crowd ${crowd} ${browserWords() && `'${browserWords()}'`}`)
  let said = ''
  for (const stream of [child.stdout!, child.stderr!]) stream.on('data', piece => (said = (said + String(piece)).slice(-3000)))
  const isOn = (): boolean => beats().slice(-10).filter(({ ran }) => ran > 300).length > 5
  for (const end = Date.now() + 300_000; !isOn(); await sleep(1000)) if (Date.now() > end || child.exitCode !== null) throw new Error(`no match: ${said}`)
}
const isCalm = (): boolean => {
  const is = now()
  return is !== null && Date.now() - is.at < 3000 && is.colour === 'well' && is.troubles.length === 0
}
async function calm(seconds: number): Promise<boolean> {
  let since = Date.now()
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
    if (!isCalm()) since = Date.now()
    else if (Date.now() - since > 15_000) return true
  }
  return false
}

if (written('evening.json') === '') throw new Error('No evening stands in the lab: node tools/side/lab.ts side up')
const rows: string[][] = []
async function trial({ what, hurt, heal, needs, within = 180, before }: Break): Promise<void> {
  if (!pages || pages.exitCode !== null || (needs && now()?.roomAt !== needs)) {
    await play().catch(error => {
      pages = null
      throw error
    })
  }
  if (before) {
    await calm(120)
    await before()
  }
  const wasCalm = await calm(120), logged = log().length, began = Date.now()
  hurt()
  let noticed: number | null = null, sentence = '', isHealed = false, isWell = false, page = ''
  for (;; await sleep(250)) {
    const time = (Date.now() - began) / 1000, is = now()
    if (heal && !isHealed && time > heal[0]) {
      heal[1]()
      isHealed = true
    }
    if (is && is.at > began && is.troubles.length > 0) noticed ??= time
    if (is && is.at > began && is.colour !== 'well') sentence = is.text
    if (page === '' && time > 8) page = hasPage('r1') ? 'r1' : hasPage('r2') ? 'r2' : 'NOWHERE'
    isWell = isCalm()
    if ((!heal || isHealed) && time > (heal ? heal[0] : 0) + 15 && (isWell || time > within)) break
  }
  const lines = log().slice(logged), over = lines.findLast(line => /is back|well again|for \d/.test(line)), mended = over ? (Date.parse(over.slice(0, 20).replace(' ', 'T')) - began) / 1000 : null
  const endedAt = Date.now(), seen = beats().filter(({ at }) => at > began - 2000), players = [...new Set(seen.map(({ name }) => name))].map(name => {
    const own = seen.filter(beat => beat.name === name)
    /** The longest time in which this stayed the same. */
    const longest = (what: 'ran' | 'heard'): string => {
      let gap = 0, last = own[0]
      for (const beat of own) {
        if (beat[what] === last![what]) continue
        gap = Math.max(gap, beat.at - last!.at)
        last = beat
      }
      // Also when it stands still to the end, or when the page does not even answer.
      return (Math.max(gap, endedAt - (last?.at ?? began)) / 1000).toFixed(1)
    }
    /** In frames: what somebody has played and what has not been. */
    const back = own.reduce((most, { ran }, i) => Math.max(most, (own[i - 1]?.ran ?? 0) - ran), 0)
    const edges = [...new Set(own.map(({ edge }) => edge.replace(/\d+:\d\d/g, 'M:SS')).filter(Boolean))]
    return `${name}: stood ${longest('ran')} s, heard nothing for ${longest('heard')} s${back > 0 ? `, went back ${(back / 30).toFixed(1)} s` : ''}${edges.length > 0 ? `, ${edges.join(' / ')}` : ''}`
  })
  const row = [what, noticed === null ? 'not' : `${noticed.toFixed(0)} s`, isWell ? (mended === null ? '-' : `${mended.toFixed(0)} s`) : 'NOT', players.join('; '), sentence, lines.map(line => line.slice(11)).join('<br>'), page]
  rows.push(row)
  console.log(`\n${new Date().toISOString().slice(11, 19)} ${row.slice(0, 5).join(' | ')}${wasCalm ? '' : ' (it was not calm before)'}\n  ${lines.join('\n  ')}`)
  const text = ['| What | Noticed after | Well after | What the two players saw | The page beside the host | The log | That page by |', '|---|---|---|---|---|---|---|', ...rows.map(row => `| ${row.join(' | ')} |`)].join('\n')
  if (values.out) writeFileSync(values.out, `${text}\n`)
}

for (const make of breaks) {
  const one = make()
  if (values.only && !values.only.split(',').some(words => one.what.includes(words))) continue
  await trial(one).catch(error => console.log(`${one.what}: ${String(error)}`))
}
clear()
process.exit()
