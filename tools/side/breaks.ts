// Breaks one thing after the other in an evening that stands in the lab (lab.ts), while two pages play a match, and says of each: after how long it was noticed, after how long all was well again, and what the two players saw of it.
//
//   node tools/side/breaks.ts [--only WORDS] [--out FILE]      those whose name has these words in it. First: lab.ts up FOLDER, lab.ts side up

import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { cut, docker, FOUR, inside, join_, LAB, type Name, openDoor, pageAt, powerOff, powerOn, run, shutDoor } from './lab.ts'
import type { Saying, Who } from './watch.ts'

const { values } = parseArgs({ options: { only: { type: 'string', default: '' }, out: { type: 'string', default: '' } } })
const root = resolve(import.meta.dirname, '../..'), own = join(root, 'build/evening-side'), pulse = join(LAB, 'disks/pages/pulse')
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
type Four = (typeof FOUR)[number]
interface Now extends Saying { at: number; troubles: string[]; roomAt: Who | null; leader: Who | null }
const now = (): Now | null => {
  try {
    return JSON.parse(readFileSync(join(own, 'now.json'), 'utf8')) as Now
  } catch {
    return null // It is just being written.
  }
}
const log = (): string[] => existsSync(join(own, 'log')) ? readFileSync(join(own, 'log'), 'utf8').trim().split('\n') : []
interface Beat { at: number; name: string; ran: number; heard: number; edge: string }
const beats = (): Beat[] => existsSync(pulse) ? readFileSync(pulse, 'utf8').split('\n').filter(line => line.endsWith('}')).map(line => JSON.parse(line) as Beat) : []

/** Ends programs of ours there by the words of their command. */
const kill = (name: Name, words: string, signal = 'KILL'): void => void spawnSync('docker', ['exec', `evening-lab-${name}`, 'pkill', `-${signal}`, '-f', words])
const RELAY = 'tools/relay[.]ts [0-9]', MACHINE = 'host stand '
const all = (name: Four): void => kill(name, name.startsWith('r') ? 'run.sh|tools/relay' : 'host (keep|stand) |tunnel')
const fill = (name: Four): void => void docker('exec', `evening-lab-${name}`, 'bash', '-c', `cd ~ && mkdir -p evening-relay match-machine && yes 'an old line of a log' | head -c 400M >> ${name.startsWith('r') ? 'evening-relay' : 'match-machine'}/log; fallocate -l $(($(df -P --output=avail -B1 . | tail -1) - 200000000)) filler`)

const leads = (): Four => now()?.leader === 'machine2' ? 'm2' : 'm1', follows = (): Four => leads() === 'm1' ? 'm2' : 'm1'
interface Break { what: string; hurt: () => void; /** What comes back by itself, or what another one mends, after so many seconds. */ heal?: [seconds: number, work: () => void]; needs?: 'relay1' }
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
  () => ({ what: 'our own computer: the program that watches is killed', hurt: () => kill('side', 'evening-side.ts stay') }),
  () => ({ what: 'our own computer: no line for 40 s', hurt: () => cut('side'), heal: [40, () => join_('side')] }),
]

let pages: ChildProcess | null = null
/** Two people begin a match, at the first relay. */
async function play(): Promise<void> {
  if (pages) {
    kill('pages', 'hostedroom|chrom')
    await sleep(3000)
  }
  docker('exec', 'evening-lab-pages', 'bash', '-c', 'rm -f ~/pulse')
  const hash = run('bash', '-c', `openssl x509 -in ${join(LAB, 'lab/cert.pem')} -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl base64`)
  const child = pages = spawn('docker', ['exec', '-w', join(homedir(), 'evening-pages'), '-e', 'PLAYWRIGHT_BROWSERS_PATH=/browsers', 'evening-lab-pages', 'node', 'tools/hostedroom.ts', '/game', '--at', 'https://r1.evening.test', '--matches', '1', '--minutes', '300',
    '--pulse', join(homedir(), 'pulse'), `--browser=--ignore-certificate-errors-spki-list=${hash}`], { stdio: ['ignore', 'pipe', 'pipe'] })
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

const rows: string[][] = []
async function trial({ what, hurt, heal, needs }: Break): Promise<void> {
  if (!pages || pages.exitCode !== null || (needs && now()?.roomAt !== needs)) await play()
  const wasCalm = await calm(120), logged = log().length, began = Date.now()
  hurt()
  let noticed: number | null = null, sentence = '', isHealed = false, page = ''
  for (;; await sleep(250)) {
    const time = (Date.now() - began) / 1000, is = now()
    if (heal && !isHealed && time > heal[0]) {
      heal[1]()
      isHealed = true
    }
    if (is && is.at > began && is.troubles.length > 0) noticed ??= time
    if (is && is.at > began && is.colour !== 'well') sentence = is.text
    if (page === '' && time > 8) page = pageAt('r1') ? 'r1' : pageAt('r2') ? 'r2' : 'NOWHERE'
    if ((!heal || isHealed) && time > (heal ? heal[0] : 0) + 15 && (isCalm() || time > 180)) break
  }
  const lines = log().slice(logged), over = lines.findLast(line => /is back|well again|for \d/.test(line)), mended = over ? (Date.parse(over.slice(0, 20).replace(' ', 'T')) - began) / 1000 : null
  const seen = beats().filter(({ at }) => at > began - 2000), players = [...new Set(seen.map(({ name }) => name))].map(name => {
    const own = seen.filter(beat => beat.name === name)
    /** The longest time in which this stayed the same. */
    const longest = (what: 'ran' | 'heard'): string => {
      let gap = 0, last = own[0]
      for (const beat of own) {
        if (beat[what] !== last![what]) last = beat
        gap = Math.max(gap, beat.at - last!.at)
      }
      return (gap / 1000).toFixed(1)
    }
    const edges = [...new Set(own.map(({ edge }) => edge.replace(/\d+:\d\d/g, 'M:SS')).filter(Boolean))]
    return `${name}: stood ${longest('ran')} s, heard nothing for ${longest('heard')} s${edges.length > 0 ? `, ${edges.join(' / ')}` : ''}`
  })
  const row = [what, noticed === null ? 'not' : `${noticed.toFixed(0)} s`, isCalm() ? (mended === null ? '-' : `${mended.toFixed(0)} s`) : 'NOT', players.join('; '), sentence, lines.map(line => line.slice(11)).join('<br>'), page]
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
kill('pages', 'hostedroom|chrom')
process.exit()
