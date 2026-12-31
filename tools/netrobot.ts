// Robots play whole games against each other in real time through a real relay, over lines that the kernel makes bad (tools/netns.ts), and the state of all of them is compared frame by frame.
//
//   node tools/netrobot.ts FOLDER [--only 150/1,cut] [--seconds 120] [--write]
//   node tools/netrobot.ts FOLDER --lines 50/0,150/1 [--in node,firefox] [--computers 2] [--watch 30] [--cut 1:40+20] [--reload 1:40+2] [--slower 1:2] [--least 1:50] [--patience 5]
//
// FOLDER holds Zero Hour, and Generals in ZH_Generals. Linux alone, with sudo.
//   --lines LIST      one for each player: milliseconds there and back / packets lost of a hundred
//   --in LIST         where each plays: node, chromium, firefox, webkit, or light: without the engine, so that eight fit onto one machine. The last one goes for the rest too
//   --computers N     computer players beside them
//   --watch 30        somebody comes after so many seconds of the game and watches
//   --cut 1:40+20     the line of player 1 breaks off after 40 seconds, for 20
//   --reload 1:40+2   the program of player 1 is killed after 40 seconds, and 2 seconds later another one comes with nothing but the code of the room and his token
//   --snip 1:5        every 5 seconds one of the TCP connections of player 1 is ended
//   --slower 1:2      each frame of the logic takes player 1 twice as long
//   --least 1:50      each frame takes player 1 at least 50 milliseconds, more than there is time for
//   --patience 5      seconds after which the others want to go on without somebody who is gone
//   --pace 0.1        how often each does something, 3 times a second. Each time some orders
//   --single          over one WebSocket and not over several side by side
//   --map 1           a name, or the number of the map among all for so many
//   --only LIST       the games of the table, by their names: SCENES. '' plays none
//   --every 300       frames between two comparisons of the whole state, for which all stop a moment. Without it only the last frame is compared as a whole, and of the others the random numbers
//   --write           puts the table into docs/multiplayer.md, with the lines of earlier runs (build/netrobot) that this one has not played

import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createReadStream, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { differences, frameTexts, parseFrame } from '../judge/compare.ts'
import { nodeFolder, textFile } from '../judge/disk.ts'
import type { PlayerOptions, Report, Saying } from '../judge/netplayer.ts'
import { Network, type Line } from './netns.ts'
import { Rooms } from './relay/rooms.ts'
import { type BrowserName, handOutPage, WorkerPages } from './workerpage.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'build/netrobot')
const PORT = 8000

const OPTIONS = {
  lines: { type: 'string', default: '50/0,50/0' }, in: { type: 'string', default: 'node' }, computers: { type: 'string', default: '0' }, watch: { type: 'string' }, cut: { type: 'string' }, reload: { type: 'string' },
  snip: { type: 'string' }, slower: { type: 'string' }, least: { type: 'string' }, patience: { type: 'string', default: '5' }, pace: { type: 'string', default: '0.1' }, map: { type: 'string', default: '1' }, seconds: { type: 'string', default: '120' },
  every: { type: 'string' }, detail: { type: 'string' }, seed: { type: 'string', default: '1' }, name: { type: 'string', default: 'game' }, only: { type: 'string' }, write: { type: 'boolean', default: false }, player: { type: 'string' }, relay: { type: 'string' }, single: { type: 'boolean', default: false },
} as const
const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: OPTIONS })
if (!given) throw new Error('usage: node tools/netrobot.ts FOLDER [--only NAME] [--lines 50/0,150/1] [--write]')
const folder = resolve(given)

// One player, in a process of its own on his own line

interface Seat { place: string; options: PlayerOptions }

async function playHere(player: PlayerOptions, say: (saying: Saying) => void): Promise<void> {
  const [{ G, HeadlessGameEngine, mountFolder, setStringInRegistry, Version }, { playInRoom }] = await Promise.all([import('../src/engine/all.ts'), import('../judge/netplayer.ts')])
  mountFolder('', nodeFolder(folder))
  mountFolder('ZH_Generals', nodeFolder(join(folder, 'ZH_Generals')))
  if (player.isLight) return playInRoom(player, say)
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['port', '-headless'])
  await playInRoom(player, say)
}
async function playInBrowser(name: BrowserName, player: PlayerOptions, say: (saying: Saying) => void): Promise<void> {
  const page = await new WorkerPages().open(name, folder, player.address.replace(/^ws(.*)line$/, 'http$1'))
  process.on('SIGTERM', () => void page.close().finally(() => process.exit()))
  await page.run({ player, isGenerals: false }, answer => {
    if ('error' in answer) throw new Error(answer.error)
    if ('kind' in answer) say(answer)
  })
}
if (values.player) {
  const { place, options } = JSON.parse(values.player) as Seat
  const say = (saying: Saying): void => void process.stdout.write(`${JSON.stringify(saying)}\n`)
  console.log(JSON.stringify({ pid: process.pid }))
  await (place === 'node' || place === 'light' ? playHere(options, say) : playInBrowser(place as BrowserName, options, say))
}

/** The relay as it is, on a server that hands out the page of the robots too. */
if (values.relay) {
  const server = createServer()
  await handOutPage(server)
  new Rooms('', ({ headers, socket }) => String(headers['x-forwarded-for'] ?? socket.remoteAddress)).take(server) // tools/relay/load.ts plays a crowd.
  server.listen(Number(values.relay), '0.0.0.0', () => console.log(process.pid))
}

// A game

interface Scene {
  lines: string
  in?: string
  computers?: string
  watch?: string
  cut?: string
  reload?: string
  snip?: string
  slower?: string
  least?: string
  patience?: string
  map?: string
}
/** What is said of a game in the table. */
interface Result {
  name: string
  scene: Scene
  seconds: number
  players: { place: string; line: string; report: Report | null; up: number; down: number; isWatching: boolean }[]
  /** Frames that all have, and what differed. */
  compared: number
  different: string[]
  relay: { processor: number; memory: number; atRest: number }
}

const SCENES: { [name: string]: Scene } = {
  '50/0': { lines: '50/0,50/0' },
  '50/1': { lines: '50/1,50/1' },
  '50/5': { lines: '50/5,50/5' },
  '150/0': { lines: '150/0,150/0' },
  '150/1': { lines: '150/1,150/1' },
  '150/5': { lines: '150/5,150/5' },
  '300/0': { lines: '300/0,300/0' },
  '300/1': { lines: '300/1,300/1' },
  '300/5': { lines: '300/5,300/5' },
  uneven: { lines: '50/0,300/1' },
  cut: { lines: '50/0,50/0', cut: '1:40+20' },
  'connections end': { lines: '50/0,50/0', snip: '1:5' },
  reload: { lines: '50/0,50/0', reload: '1:40+2' },
  'reload and wait': { lines: '50/0,50/0', reload: '1:40+2', patience: '600' },
  'half speed': { lines: '50/0,50/0', slower: '1:2' },
  'too slow': { lines: '50/0,50/0', least: '1:50' },
  eight: { lines: '50/0,50/1,150/0,150/1,50/0,50/1,150/0,300/1', in: 'node,light,light,light,light,light,light,node', watch: '30' },
  'eight engines': { lines: '50/0,50/1,150/0,150/1,50/0,50/1,150/0,300/1', watch: '30' },
  browsers: { lines: '50/1,50/1,50/1,50/1', in: 'chromium,firefox,webkit,node' },
}

const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const lineOf = (text: string): Line => {
  const [delay = 50, loss = 0] = text.split('/').map(Number)
  return { delay, loss }
}
/** "1:40+20" is player 1, at 40, for 20. */
const eventOf = (text: string | undefined): { player: number; at: number; length: number } | null => {
  const [, player, at, length = 0] = /^(\d+):([\d.]+)(?:\+([\d.]+))?$/.exec(text ?? '') ?? []
  return player === undefined ? null : { player: Number(player), at: Number(at), length: Number(length) }
}

/** User and system time in milliseconds, and megabytes in memory. */
function costOf(pid: number): { processor: number; memory: number } {
  const stat = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1]!.split(' ')
  return { processor: (Number(stat[11]) + Number(stat[12])) * 10, memory: Math.round(Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))![1]) / 1000) }
}

async function play(name: string, scene: Scene): Promise<Result> {
  const seconds = Number(values.seconds), last = seconds * 30, file = (who: number): string => join(out, `${name.replace(/\W+/g, '-')}-${who}.txt`)
  const lines = scene.lines.split(','), people = lines.length
  if (scene.watch) lines.push('50/0')
  const places = lines.map((_, i) => (scene.in ?? 'node').split(',')[i] ?? (scene.in ?? 'node').split(',').at(-1)!)
  const network = new Network(`nr${process.pid % 10000}`, lines.map(lineOf))
  const children: ChildProcess[] = []
  const enter = (who: number | 'relay', words: string[]): ChildProcess => {
    const [command, ...rest] = [...network.words(who), ...words]
    const child = spawn(command!, rest, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stderr!.on('data', (piece: Buffer) => console.error(`${name}, ${who}: ${String(piece).slice(0, 2000)}`))
    children.push(child)
    return child
  }
  const pids = new Map<number, number>()
  /** The programs of the players. One that ends by itself has failed. */
  const programs = new Map<number, ChildProcess>()
  try {
    const relay = enter('relay', [process.execPath, fileURLToPath(import.meta.url), folder, '--relay', String(PORT)])
    const relayPid = await new Promise<number>(done => createInterface(relay.stdout!).once('line', line => done(Number(line))))
    const atRest = costOf(relayPid).memory

    const tokens = lines.map(() => [...randomBytes(16)])
    const reports: (Report | null)[] = lines.map(() => null)
    let playsAt = 0, code = ''
    const waiting: [is: () => boolean, done: () => void][] = []
    let fail = (_: Error): void => {}
    const until = (is: () => boolean): Promise<void> => new Promise((done, failed) => {
      if (playsAt === 0) fail = failed // Later the table says who has not come to an end.
      if (is()) done()
      else waiting.push([is, done])
    })
    const look = (): void => { for (const wait of waiting.splice(0)) wait[0]() ? wait[1]() : waiting.push(wait) }
    const there = new Set<number>()
    const start = (who: number): void => {
      const { computers = '0', map = values.map, patience = values.patience } = scene
      const of = (text: string | undefined): number | null => (text?.startsWith(`${who}:`) ? Number(text.slice(2)) : null)
      const options: PlayerOptions = {
        address: `ws://${network.address(who)}:${PORT}/line`, isSingle: values.single, isLight: places[who] === 'light', code, token: tokens[who]!, name: `robot ${who}`, people, computers: Number(computers), map, cash: 50000, pace: Number(values.pace), seed: Number(values.seed), last, every: Number(values.every ?? last),
        ...(values.detail && { detail: values.detail }), slower: of(scene.slower) ?? 1, least: of(scene.least) ?? 0, patience: Number(patience),
      }
      const child = enter(who, [process.execPath, fileURLToPath(import.meta.url), folder, '--player', JSON.stringify({ place: places[who]!, options } satisfies Seat)])
      programs.set(who, child)
      child.on('exit', code => programs.get(who) === child && fail(new Error(`${name}: the program of player ${who} has ended with ${code}`)))
      const write = textFile(file(who))
      createInterface(child.stdout!).on('line', text => {
        const saying = JSON.parse(text) as Saying | { pid: number }
        if ('pid' in saying) return void pids.set(who, saying.pid)
        if (saying.kind === 'dump') write(saying.text)
        else if (saying.kind === 'code') code = saying.code
        else if (saying.kind === 'in the room') there.add(who)
        else if (saying.kind === 'playing') playsAt ||= performance.now()
        else if (saying.kind === 'done') reports[who] = saying.report
        else if (saying.kind === 'closed') console.error(`${name}: the relay has closed the line of ${who}: ${saying.reason}`)
        look()
      })
    }
    start(0)
    await until(() => code !== '')
    for (let who = 1; who < people; who++) {
      start(who)
      await until(() => there.has(who)) // One after the other, so that each has the slot of his number.
    }
    await until(() => playsAt > 0)
    const before = costOf(relayPid).processor, traffic = lines.map((_, i) => network.traffic(i)), counted = performance.now()
    const at = async (second: number): Promise<void> => sleep(Math.max(0, playsAt + second * 1000 - performance.now()))
    const events: Promise<void>[] = []
    if (scene.watch) events.push(at(Number(scene.watch)).then(() => start(people)))
    const [snipped, every] = (scene.snip ?? '').split(':').map(Number)
    if (every) {
      events.push((async () => {
        for (let second = every; second < seconds; second += every) {
          await at(second)
          network.snip(snipped!, PORT)
        }
      })())
    }
    const cut = eventOf(scene.cut), reload = eventOf(scene.reload)
    if (cut) {
      events.push((async () => {
        await at(cut.at)
        network.set(cut.player, { delay: 0, loss: 100 })
        await sleep(cut.length * 1000)
        network.set(cut.player, network.lines[cut.player]!)
      })())
    }
    if (reload) {
      events.push((async () => {
        await at(reload.at)
        programs.delete(reload.player)
        process.kill(pids.get(reload.player)!, places[reload.player] === 'node' ? 'SIGKILL' : 'SIGTERM')
        await sleep(reload.length * 1000)
        start(reload.player)
      })())
    }
    await at(seconds)
    const after = costOf(relayPid), span = (performance.now() - counted) / 1000
    const used = lines.map((_, i) => network.traffic(i))
    // Whoever stood still ends later.
    await Promise.race([Promise.all([...events, until(() => reports.every(Boolean))]), sleep(120_000)])
    const players = lines.map((line, i) => ({ place: places[i]!, line, report: reports[i]!, up: (used[i]!.up - traffic[i]!.up) / span, down: (used[i]!.down - traffic[i]!.down) / span, isWatching: i >= people }))
    const { compared, different } = await compare(lines.flatMap((_, i) => (places[i] === 'light' ? [] : [i])), file)
    for (const [i, { report }] of players.entries()) if (report && report.differs !== null) different.push(`the relay has told ${i} of a difference in frame ${report.differs}`)
    if (players.some(({ report }) => !report)) different.push(`no end: ${players.flatMap(({ report }, i) => (report ? [] : [i])).join(', ')}`)
    return { name, scene, seconds, players, compared, different, relay: { processor: (after.processor - before) / 10 / span, memory: after.memory, atRest } }
  } finally {
    programs.clear()
    for (const pid of pids.values()) try { process.kill(pid, 'SIGTERM') } catch {}
    for (const child of children) child.kill()
    await sleep(500)
    network.close()
  }
}

/** Frame by frame against the first. A program that was killed has written its dump anew. */
async function compare(players: number[], file: (player: number) => string): Promise<{ compared: number; different: string[] }> {
  const different: string[] = []
  let compared = Infinity
  for (const i of players.slice(1)) {
    const other = frameTexts(createReadStream(file(players[0]!)))
    let same = 0
    for await (const text of frameTexts(createReadStream(file(i)))) {
      const { value } = await other.next()
      if (value === undefined) break
      if (value !== text) {
        const a = parseFrame(value), wrong = differences(a, parseFrame(text))
        different.push(`${i} from ${players[0]} in frame ${a.number}: ${wrong.slice(0, 4).map(({ part }) => part).join(', ')}`)
        break
      }
      same++
    }
    compared = Math.min(compared, same)
  }
  return { compared, different }
}

// The table

const middle = (list: number[], part = 0.5): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN
const round = (n: number, digits = 0): string => (Number.isFinite(n) ? n.toFixed(digits) : '-')

const HEAD = [
  '| Game | Player | From order to frame: middle, 95 of 100 | Stood still, times and seconds | The relay stood still, for whom | Up, KB a second | Down | Frames compared | Relay: processor, memory |',
  '|---|---|---|---|---|---|---|---|---|',
]
/** What is special about a player. */
const about = ({ scene, players }: Result, i: number): string => {
  const { place, line, isWatching } = players[i]!
  const [delay, loss] = line.split('/')
  const of = (text: string | undefined): string | null => (text?.startsWith(`${i}:`) ? text.slice(2) : null)
  return [
    place, `${delay} ms`, loss !== '0' && `${loss} % lost`, of(scene.cut) && `line broken for ${eventOf(scene.cut)!.length} s`, of(scene.reload) && `page loaded again${Number(scene.patience) > 60 ? ', the others wait for him' : ''}`, of(scene.snip) && `one of three connections ends every ${of(scene.snip)} s`,
    of(scene.slower) && 'half as fast', of(scene.least) && `${of(scene.least)} ms a frame`, isWatching && 'comes later and watches',
  ].filter(Boolean).join(', ')
}
const heldFor = (report: Report | null): string => {
  const held = new Map<string, number>()
  for (const { reason, slots, ms } of report?.held ?? []) held.set(`${slots.join(', ')} ${reason}`, (held.get(`${slots.join(', ')} ${reason}`) ?? 0) + ms)
  return [...held].filter(([, ms]) => ms >= 100).map(([who, ms]) => `${who}: ${round(ms / 1000, 1)} s`).join('; ')
}
const delayOf = (report: Report | null): string => (report?.delays.length ? `${round(middle(report.delays))}, ${round(middle(report.delays, 0.95))}` : '-')
const stoodOf = (report: Report | null): string => (report ? `${report.stood.length}, ${round(report.stood.reduce((sum, { ms }) => sum + ms, 0) / 1000, 1)}` : 'NO END')
const caughtUpOf = (report: Report | null): string => (report?.caughtUp && report.caughtUp.frames > 100 ? `${report.caughtUp.frames} frames caught up in ${round(report.caughtUp.ms / 1000, 1)} s` : '')
const comparedOf = ({ compared, different }: Result): string => (different.length ? `DIFFERENT: ${different.join('; ')}` : `${compared}, no difference`)

const rows = (result: Result): string[] => result.players.map(({ report, up, down }, i) => {
  const { name, relay } = result
  return `| ${i === 0 ? name : ''} | ${i}: ${about(result, i)} | ${delayOf(report)} ms | ${[stoodOf(report) + ' s', caughtUpOf(report)].filter(Boolean).join('; ')} | ${heldFor(report)} | ${round(up / 1000, 1)} | ${round(down / 1000, 1)} | ${i > 0 ? '' : comparedOf(result)} | ${i > 0 ? '' : `${round(relay.processor, 1)} %, ${relay.memory} MB`} |`
})

/** For docs/multiplayer.md: a line for each game. Players of whom the same is said stand together. */
const SHORT_HEAD = ['| Players | From order to frame, ms: middle, 95 of 100 | Stood still: times, seconds | KB a second up, down | Frames compared |', '|---|---|---|---|---|']
function shortRow(result: Result): string {
  const groups = Object.entries(result.players.reduce<Record<string, number[]>>((groups, _, i) => {
    (groups[about(result, i)] ??= []).push(i)
    return groups
  }, {}))
  const each = (of: (player: Result['players'][number]) => string): string => groups.map(([, players]) => [...new Set(players.map(i => of(result.players[i]!)))].join(' and ')).join('; ')
  return `| ${groups.map(([what, { length }]) => (length > 1 ? `${length} times ${what}` : what)).join('; ')} | ${each(({ report }) => delayOf(report))} | ${each(({ report }) => stoodOf(report))} | ${each(({ up, down }) => `${round(up / 1000, 1)}, ${round(down / 1000, 1)}`)} | ${comparedOf(result)} |`
}

if (!values.player && !values.relay) {
  mkdirSync(out, { recursive: true })
  const { lines, in: place, computers, watch, cut, reload, snip, slower, least, patience, map } = values
  const names = values.only?.split(',').map(name => name.trim()).filter(Boolean) ?? (process.argv.includes('--lines') ? [] : Object.keys(SCENES))
  const games: [string, Scene][] = names.length || values.only !== undefined ? names.map(name => [name, SCENES[name] ?? (() => { throw new Error(`--only knows ${Object.keys(SCENES).join(', ')}`) })()]) : [[values.name, { lines, in: place, computers, watch, cut, reload, snip, slower, least, patience, map } as Scene]]
  console.log(HEAD.join('\n'))
  for (const [name, scene] of games) {
    const result = await play(name, scene)
    writeFileSync(join(out, `${name.replace(/\W+/g, '-')}.json`), JSON.stringify(result))
    console.log(rows(result).join('\n'))
    if (result.different.length) process.exitCode = 1
  }
  if (values.write) {
    const all = readdirSync(out).filter(file => file.endsWith('.json')).map(file => JSON.parse(readFileSync(join(out, file), 'utf8')) as Result)
    const table = [...SHORT_HEAD, ...Object.keys(SCENES).flatMap(name => all.filter(result => result.name === name).map(shortRow))].join('\n')
    const docs = join(root, 'docs/multiplayer.md'), text = readFileSync(docs, 'utf8')
    const [begin, end] = ['<!-- tools/netrobot.ts writes from here -->', '<!-- to here -->']
    if (text.includes(begin)) writeFileSync(docs, `${text.slice(0, text.indexOf(begin))}${begin}\n\n${table}\n\n${text.slice(text.indexOf(end))}`)
  }
  process.exit()
}
