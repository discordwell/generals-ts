// What the page needs on an old laptop: memory from the menu to the third game, the time of the processor for each thread, and what the graphics card has to do for a picture.
//
//   node tools/laptop.ts FOLDER [options]
//
// FOLDER as for tools/play.ts.
//   --map NAME,NAME     a game on each of them, one after the other on the same page
//   --slots LIST        as for tools/play.ts
//   --match ADDRESS,TICKET    no game on a map, but a match that another machine plays and this page only shows (docs/hosted.md). It is measured after each of --seconds 60,300. --many: it has more than eight players
//   --armies 64         in place of both a match of so many, as its address begins it (src/rust/match), and no menu
//   --seconds 60        so long each game goes before it is measured, or 60,120,600 for more than one look, and --over 15: for so long
//   --settings original for the graphics of 2003, --size 1366x768, --rust 1, --enhance 213    as for tools/play.ts
//   --card NAME         the name of the card that the page shall take it for: an Intel UHD Graphics 620 if nothing is said
//   --minutes 10        each game goes on as fast as it can until so many minutes of it have passed, and is measured then once more, with the camera where the most are fighting
//   --profile           behind --minutes also which functions of the engine's worker take the most time, and what its longest halts were
//   --limit 2500        for a test: more megabytes than these, with what the card holds, fewer than 28 frames of the logic or fewer than 30 pictures a second is a NO, and the program ends with 1
//   --heap NAME         at the end of each game also what the memory of these workers is taken by: worker,picture
//   --dump              with each line also what Chromium's own count says of each process (laptop/inside.ts): whose the memory is, also what no heap shows
//   --empty             before it what this browser takes for an empty page
//   --slow              two slow processors: each thread gets so much of one of this machine's as makes it one of a laptop's, by how fast this one is now (laptop/speed.ts, laptop/slowcores.ts; Linux, with sudo). Without it one
//                       sees only what each thread needs
//   --of 0.18           with --slow: one of its processors is so much of a quiet one of ours. Without it 0.36, as of a laptop of 2018 (docs/hosting.md, How old may a computer be)
//   --takes 10          so many milliseconds the card takes for a picture: with 10 the better light neither goes nor comes, and the page keeps what it guesses for such a card
//   --makers            also who has made what the card holds, and what the crate that draws keeps, and with --match which functions take the time, until it stands and then
//   --out FILE          all numbers, for a program
//   --before FILE       such a file of an earlier day: by how much it has grown since. tools/watch/laptop.sh does that each day
//
// Such a laptop has two processors that count as four, and the page goes by that: taskset -c 0-3 in front of it gives the browser as many. It has 8 GB, and the page goes by that too: DEVICE_MEMORY=8 in front of this or of any other
// tool that opens the page.
//
// The card draws nothing and counts (tools/idlecard.ts), so what is left is our own code. What a card needs memory for it says too: on such a laptop that is the same memory.

import { readFileSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { parseArgs } from 'node:util'
import { type CDPSession, chromium } from 'playwright'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { BEST } from '../src/browser/page/settings.ts'
import type { startSkirmish as StartSkirmish, Skirmish } from '../src/browser/page/skirmish.ts'
import { lookAtFight } from './armies.ts'
import { type CardCount, describeLook, KINDS } from './cardcount.ts'
import type { IdleCard, PictureCounts } from './idlecard.ts'
import { grown, type Stage } from './laptop/grown.ts'
import { Snapshot } from './laptop/heap.ts'
import { mapsOf, partsOf, treeOf } from './laptop/inside.ts'
import { below, megabytesOf, Peak, threadsOf } from './laptop/processes.ts'
import { SlowCores } from './laptop/slowcores.ts'
import { LAPTOP, partOfLaptop, speedNow, UHD } from './laptop/speed.ts'
import { describeProfile, matchOf, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const startSkirmish: typeof StartSkirmish
declare const card: IdleCard
declare const count: CardCount
declare const rust: object | undefined
declare const guest: import('../src/guest/match.ts').GuestMatch | undefined

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    armies: { type: 'string' }, map: { type: 'string', default: 'Tournament Desert,Twilight Flame,Whitehorn' }, slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CM,-1,-1,-1,-1' }, seconds: { type: 'string', default: '60' }, over: { type: 'string', default: '15' },
    settings: { type: 'string', default: 'upscaled' }, size: { type: 'string', default: '1366x768' }, rust: { type: 'string', default: '1' }, enhance: { type: 'string' }, card: { type: 'string', default: UHD }, makers: { type: 'boolean', default: false }, match: { type: 'string' }, many: { type: 'boolean', default: false }, minutes: { type: 'string' }, heap: { type: 'string' }, dump: { type: 'boolean', default: false }, empty: { type: 'boolean', default: false }, slow: { type: 'boolean', default: false }, of: { type: 'string', default: String(LAPTOP) }, profile: { type: 'boolean', default: false }, limit: { type: 'string' }, takes: { type: 'string', default: '10' }, out: { type: 'string' }, before: { type: 'string' },
  },
})
if (!folder) throw new Error('usage: node tools/laptop.ts FOLDER [options], see the head of this file')
const [width, height] = values.size.split('x').map(Number)
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

const CORES = 2
const part = values.slow ? partOfLaptop(Number(values.of)) : 1
// An object, since a variable that only the function below fills is null for ever by the compiler's reckoning.
const machine: { slow: SlowCores | null } = { slow: null }
const sum = (list: { megabytes: number }[]): string => list.reduce((sum, { megabytes }) => sum + megabytes, 0).toFixed(0)
if (values.empty) {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), empty = await browser.newPage({ viewport: { width: width!, height: height! } })
  await empty.goto('about:blank')
  await sleep(3000)
  const all = below(process.pid).map(({ id, kind }) => ({ kind, megabytes: megabytesOf(id) }))
  console.log(`an empty page: ${sum(all)} MB: ${all.map(({ kind, megabytes }) => `${kind} ${megabytes.toFixed(0)}`).join(', ')}`)
  await browser.close()
}
const peak = new Peak(process.pid)
const game = await openGame(folder, {
  isAsPlayed: true,
  width, height, rust: values.match || values.rust === '0' ? undefined : values.rust, match: matchOf(values.match), isForMany: values.many, isCardIdle: true, isCardCounted: true, cardName: values.card, cardTakes: Number(values.takes), pictures: 60, words: ['-nologo'], settings: { ...BEST, graphics: values.settings === 'upscaled' ? 'upscaled' : 'original' }, enhance: values.enhance, ...(values.armies && { asked: { armies: values.armies, seed: '1' } }),
  onBrowser: async () => void (machine.slow = values.slow ? new SlowCores(CORES, part, () => below(process.pid).map(({ id }) => id)) : null),
  onMessage: text => console.log(`[page] ${text.slice(0, 300)}`),
})
const { page } = game
const processes = below(process.pid), renderer = processes.filter(({ kind }) => kind === 'renderer')
/** A thread of the engine in Rust beside its first. It sleeps until there is work, and until then it answers nobody. It has no memory of its own but its stack. */
const HELPER = 'helper'

/** Which thread of the browser each worker is: Chromium calls all of them alike, and both begin one after the other. */
function namesOfThreads(): Map<number, string> {
  const threads = below(process.pid).flatMap(({ id }) => [...threadsOf(id)]).filter(([, { name }]) => name.startsWith('DedicatedWorker')).map(([id]) => id).sort((a, b) => a - b), workers = page.workers()
  return new Map(threads.length === workers.length ? threads.map((id, i) => [id, nameIn(workers[i]!.url())]) : []) // One comes or goes just now.
}

/** What the worker does for so many seconds: by function, and for each halt of more than 150 ms what filled it. */
async function showHalts(seconds: number): Promise<void> {
  const profile = (await game.profile(seconds))!, names = new Map(profile.nodes.map(({ id, callFrame: { functionName, lineNumber } }) => [id, `${functionName || '(anonymous)'} ${lineNumber + 1}`]))
  const add = (sums: Map<string, number>, name: string, ms: number): void => void sums.set(name, (sums.get(name) ?? 0) + ms)
  const top = (sums: Map<string, number>, most: number): string => [...sums].sort((a, b) => b[1] - a[1]).slice(0, most).map(([name, ms]) => `${ms.toFixed(0)} ${name}`).join(', ')
  const all = new Map<string, number>(), halts: { at: number; lasts: number; sums: Map<string, number> }[] = []
  let now = 0, halt = { at: 0, lasts: 0, sums: new Map<string, number>() }
  profile.samples.forEach((id, i) => {
    const name = names.get(id)!, ms = (profile.timeDeltas[i + 1] ?? 0) / 1000
    now += ms
    if (name.startsWith('(idle)') || name.startsWith('(program)') && halt.lasts === 0) {
      if (halt.lasts > 150) halts.push(halt)
      halt = { at: now, lasts: 0, sums: new Map() }
      return
    }
    add(all, name, ms)
    add(halt.sums, name, ms)
    halt.lasts += ms
  })
  console.log(`the engine's worker for ${seconds} s, milliseconds of the clock: ${top(all, 25)}\nhalts of more than 150 ms: ${halts.length}`)
  for (const { at, lasts, sums } of halts.sort((a, b) => b.lasts - a.lasts).slice(0, 6)) console.log(`  ${lasts.toFixed(0)} ms, ${(at / 1000).toFixed(1)} s after the beginning: ${top(sums, 6)}`)
}

interface Target { name: string; ask<T>(method: string, params?: object): Promise<T>; hear: (event: string, data: any) => void }
/** What was asked of a worker that has gone meanwhile, as those go that have nothing more to do */
class Gone extends Error {}
/** The browser's debugger for each worker, and for those that workers have started. */
async function withTargets<T>(work: (targets: Target[], session: CDPSession) => Promise<T>): Promise<T> {
  const session: CDPSession = await page.context().newCDPSession(page), targets: Target[] = []
  let last = 0
  interface Way { hear(message: string): void; end(): void }
  /** What a worker's own worker says comes inside of a letter of his. */
  const attach = (send: (message: string) => unknown, name: string): Way => {
    const inside = new Map<string, Way>(), waiting = new Map<number, { resolve(answer: any): void; reject(error: Error): void }>()
    let isGone = false
    const target: Target = {
      name, hear: () => {},
      ask: (method, params = {}) => new Promise((resolve, reject) => {
        if (isGone) return reject(new Gone(name))
        waiting.set(++last, { resolve, reject })
        send(JSON.stringify({ id: last, method, params }))
      }),
    }
    targets.push(target)
    target.ask('Target.setAutoAttach', AUTO).catch(() => {})
    return {
      hear(message) {
        const { id, result, method, params } = JSON.parse(message) as { id?: number; result?: unknown; method?: string; params?: any }
        if (method === 'Target.attachedToTarget') inside.set(params.sessionId, attach(message => target.ask('Target.sendMessageToTarget', { sessionId: params.sessionId, message }).catch(() => {}), nameIn(params.targetInfo.url)))
        else if (method === 'Target.receivedMessageFromTarget') inside.get(params.sessionId)?.hear(params.message)
        else if (method === 'Target.detachedFromTarget') inside.get(params.sessionId)?.end()
        else if (method) target.hear(method, params)
        else if (id !== undefined) waiting.get(id)?.resolve(result)
      },
      end() {
        isGone = true
        targets.splice(targets.indexOf(target), 1)
        for (const { reject } of waiting.values()) reject(new Gone(name))
        for (const way of inside.values()) way.end()
      },
    }
  }
  const ways = new Map<string, Way>()
  session.on('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
    if (targetInfo.type === 'worker') ways.set(sessionId, attach(message => session.send('Target.sendMessageToTarget', { sessionId, message }).catch(() => {}), nameIn(targetInfo.url)))
  })
  session.on('Target.receivedMessageFromTarget', ({ sessionId, message }) => ways.get(sessionId)?.hear(message))
  session.on('Target.detachedFromTarget', ({ sessionId }) => ways.get(sessionId)?.end())
  await session.send('Target.setAutoAttach', AUTO)
  await sleep(1000)
  try {
    return await work(targets, session)
  } finally {
    await session.detach()
  }
}
const AUTO = { autoAttach: true, waitForDebuggerOnStart: false, flatten: false }
const nameIn = (url: string): string => /\/(\w+)[^/]*$/.exec(new URL(url).pathname)?.[1] ?? url

/** Megabytes of all memories of WebAssembly that a worker has: the debugger counts none of them, and none ever gets smaller. */
async function programsOf({ ask }: Pick<Target, 'ask'>): Promise<number> {
  const { result: kind } = await ask<{ result: { objectId: string } }>('Runtime.evaluate', { expression: 'WebAssembly.Memory.prototype' })
  const { objects } = await ask<{ objects: { objectId: string } }>('Runtime.queryObjects', { prototypeObjectId: kind.objectId })
  const { result } = await ask<{ result: { value: number } }>('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function () { return [...new Set(this.map(it => it.buffer))].reduce((sum, { byteLength }) => sum + byteLength, 0) }', returnByValue: true })
  return result.value / 1e6
}

async function showHeap(names: string): Promise<void> {
  for (const name of names.split(',')) await withTargets(async targets => {
    const target = targets.find(it => it.name === name)!, snapshot = new Snapshot()
    target.hear = (event, data) => { if (event === 'HeapProfiler.addHeapSnapshotChunk') snapshot.hear((data as { chunk: string }).chunk) }
    await target.ask('HeapProfiler.takeHeapSnapshot')
    const { all, classes, ways, holders, buffers } = snapshot.sum(5, 60), size = (bytes: number): string => (bytes / 1e6).toFixed(1).padStart(7)
    console.log(`\n-- the memory of ${name}: ${size(all)} MB\nby class\n${classes.map(([name, bytes, count]) => `${size(bytes)} ${String(count).padStart(8)} ${name}`).join('\n')}\nbuffers, lists and numbers by who has them\n${holders.map(([name, bytes, count]) => `${size(bytes)} ${String(count).padStart(8)} ${name}`).join('\n')}\nby the way to it\n${ways.map(([way, bytes]) => `${size(bytes)} ${way}`).join('\n')}\nthe largest\n${buffers.map(([way, bytes]) => `${size(bytes)} ${way}`).join('\n')}`)
  })
  peak.take() // A snapshot takes gigabytes of the browser itself.
}

interface Heap { usedSize: number; totalSize: number; embedderHeapUsedSize?: number; backingStorageSize?: number }
/** Of each worker and the page, behind a garbage collection if one wants it. */
interface Taken { name: string; objects: number; taken: number; buffers: number; programs: number }
async function heaps(isCollected: boolean): Promise<Taken[]> {
  return withTargets(async (targets, session) => {
    const all: Taken[] = []
    const take = (name: string, { usedSize, totalSize, backingStorageSize = 0 }: Heap, programs: number): void => void all.push({ name, objects: usedSize / 1e6, taken: totalSize / 1e6, buffers: backingStorageSize / 1e6, programs })
    for (const { name, ask } of targets.filter(({ name }) => name !== HELPER)) {
      try {
        if (isCollected) await ask('HeapProfiler.collectGarbage')
        take(name, await ask<Heap>('Runtime.getHeapUsage'), await programsOf({ ask }))
      } catch (error) {
        if (!(error instanceof Gone)) throw error
      }
    }
    if (isCollected) await session.send('HeapProfiler.collectGarbage')
    take('page', await session.send('Runtime.getHeapUsage') as Heap, 0)
    return all
  })
}

const middle = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? 0
const all: Stage[] = []

async function measure(stage: string): Promise<void> {
  const over = Number(values.over), screen = game.screen()!, speed = speedNow()
  const names = namesOfThreads()
  const threads = (): Map<number, { process: string; name: string; milliseconds: number }> => new Map(below(process.pid).flatMap(({ id, kind }) => [...threadsOf(id)].map(([thread, it]) => [thread, { process: kind, ...it }] as const)))
  const before = threads(), frame = await game.frame(), begun = performance.now()
  await screen.evaluate(() => void (card.pictures.length = 0))
  await sleep(over * 1000)
  const after = threads(), frames = (await game.frame()) - frame, span = (performance.now() - begun) / 1000
  const pictures = await screen.evaluate(() => card.pictures)
  const look = await screen.evaluate(() => count.look()), held = Object.fromEntries(KINDS.map(kind => [kind, look.kinds[kind].bytes]))
  const logic = await game.evaluate<number[]>(`times.logic.slice(-${Math.max(1, frames)})`)
  const times = new Map<string, number>()
  for (const [id, { process, name, milliseconds }] of after) {
    const spent = (milliseconds - (before.get(id)?.milliseconds ?? 0)) / span
    const key = `${process}: ${names.get(id) ?? name.replace(/[\d/]+$/, '')}`
    times.set(key, (times.get(key) ?? 0) + spent)
  }
  const live = below(process.pid).map(({ id, kind }) => ({ kind, megabytes: megabytesOf(id) }))
  const highest = peak.take(), objects = await game.ask(() => Engine.G.TheGameLogic?.getObjectCount() ?? 0), heap = await heaps(false)
  const settled = await heaps(true)
  await sleep(1500)
  const rested = below(process.pid).map(({ id, kind }) => ({ kind, megabytes: megabytesOf(id) }))
  const ofCard = (key: keyof PictureCounts): number => middle(pictures.map(it => it[key]))
  const result = { stage, speed, objects, frames: frames / span, pictures: pictures.length / span, times: Object.fromEntries([...times].filter(([, ms]) => ms >= 1).sort((a, b) => b[1] - a[1])), live, rested, highest: highest.megabytes, heap, settled, held, logic: { middle: middle(logic), most: Math.max(0, ...logic) }, draws: ofCard('draws'), triangles: ofCard('triangles'), calls: ofCard('calls'), kilobytes: ofCard('kilobytes'), uploads: ofCard('uploadKilobytes') }
  all.push(result)
  console.log(`\n== ${stage}: ${objects} things, ${(frames / span).toFixed(1)} frames and ${(pictures.length / span).toFixed(1)} pictures a second; a processor here has ${speed.toFixed(2)} of the speed of a quiet one`)
  console.log(`memory ${sum(live)} MB, after a garbage collection ${sum(rested)}: ${live.map(({ kind, megabytes }, i) => `${kind} ${megabytes.toFixed(0)} (${rested[i]?.megabytes.toFixed(0)})`).join(', ')}`)
  // A worker may have come or gone in between.
  const left = [...settled]
  for (const { name, objects, taken, buffers, programs } of heap) {
    const at = left.findIndex(it => it.name === name && it.programs >= programs), then = at < 0 ? null : left.splice(at, 1)[0]
    console.log(`  ${name.padEnd(12)} objects ${objects.toFixed(0)} of ${taken.toFixed(0)} MB, buffers ${buffers.toFixed(0)}, WebAssembly ${programs.toFixed(0)}; after a garbage collection ${then ? `${then.objects.toFixed(0)} of ${then.taken.toFixed(0)}, ${then.buffers.toFixed(0)}` : 'it is gone'}`)
  }
  console.log(`  at most since the last look ${highest.text}`)
  if (values.dump) await showInside()
  console.log(`a frame of the logic: ${middle(logic).toFixed(1)} ms in the middle, ${Math.max(0, ...logic).toFixed(0)} at most`)
  console.log(`the card holds ${(look.bytes / 1e6).toFixed(0)} MB (${Object.entries(held).filter(([, bytes]) => bytes >= 1e6).map(([kind, bytes]) => `${kind} ${(bytes / 1e6).toFixed(0)}`).join(', ')}) with the graphics ${(await screen.evaluate(() => (self as unknown as { player: { enhance: number } }).player.enhance)).toString(16).padStart(3, '0')}; a picture has ${result.draws} draws, ${result.triangles.toFixed(0)} triangles, ${result.calls} calls, ${result.kilobytes.toFixed(0)} KB of buffers, ${result.uploads.toFixed(0)} KB of textures`)
  if (values.makers) await screen.evaluate(() => void (self as unknown as { player: { crate: { drawing: { crate: { weigh?(): void } } | null } | null } }).player.crate?.drawing?.crate.weigh?.())
  if (values.makers) console.log(describeLook(look))
  check(stage, Number(sum(rested)) + look.bytes / 1e6, frames / span, pictures.length / span)
  console.log(`milliseconds of the processor a second:\n${Object.entries(result.times).map(([name, ms]) => `  ${ms.toFixed(1).padStart(7)} ${name}`).join('\n')}`)
}

/** Megabytes by what Chromium counts and by what Linux maps, of the processes that have much. */
async function showInside(): Promise<void> {
  const inside = await partsOf(page.context().browser()!, false), size = (bytes: number): string => (bytes / 1e6).toFixed(0).padStart(6)
  for (const { id, kind } of below(process.pid)) {
    if (megabytesOf(id) < 30) continue
    console.log(`  -- ${kind}, by its maps: MB of its own, with others in part, on the disk of this machine, how many`)
    for (const { name, private: own, shared, swapped, count } of mapsOf(id).filter(it => it.private + it.shared + it.swapped > 2e6).slice(0, 14)) console.log(`  ${size(own)}${size(shared)}${size(swapped)}${String(count).padStart(6)} ${name}`)
    const parts = inside.get(id)?.parts
    if (parts) console.log(`  -- ${kind}, by its own count\n${treeOf(parts, 4, 3e6).map(([way, bytes]) => `  ${size(bytes)} ${way}`).join('\n')}`)
  }
}

/** The least of frames of the logic and of pictures a second with which one plays well on such a laptop. */
const FRAMES = 28, PICTURES = 30
let failures = 0
function check(stage: string, megabytes: number, frames: number, pictures: number): void {
  if (values.limit === undefined) return
  for (const [isSo, what] of [[megabytes <= Number(values.limit), `${megabytes.toFixed(0)} MB with the card's, ${values.limit} at most`], [frames >= FRAMES, `${frames.toFixed(1)} frames a second, ${FRAMES} at least`], [pictures >= PICTURES, `${pictures.toFixed(1)} pictures a second, ${PICTURES} at least`]] as const) {
    if (!isSo) failures++
    console.log(`${isSo ? 'yes' : 'NO '} ${stage}: ${what}`)
  }
}

/** From the link to the first picture, and then so many seconds into the match. */
async function measureMatch(): Promise<void> {
  const begun = performance.now(), isThere = async (): Promise<void> => {
    while (!(await game.evaluate<boolean>('typeof guest !== "undefined" && guest.times.shown > 0').catch(() => false))) await sleep(200)
  }
  const profile = values.makers ? await game.profile(isThere) : await isThere()
  if (profile) {
    console.log(describeProfile(profile, (performance.now() - begun) / 1000, 60))
    if (values.out) writeFileSync(`${values.out}.cpuprofile`, JSON.stringify(profile))
  }
  console.log(`seconds of the page: ${await game.evaluate<string>('`the engine is there ${(times.ready / 1000).toFixed(1)}, the host has said what is played ${(guest.times.told / 1000).toFixed(1)}, the map stands ${(guest.times.loaded / 1000).toFixed(1)}, the first frame ${(guest.times.shown / 1000).toFixed(1)}`')}`)
  console.log(`the match stands ${((performance.now() - begun) / 1000).toFixed(1)} s after the engine was asked for, on ${loadavg()[0]!.toFixed(1)} of load${values.slow ? `, each thread with ${part.toFixed(2)} of a processor` : ''}`)
  const from = performance.now()
  for (const second of values.seconds.split(',').map(Number)) {
    await sleep(Math.max(0, from + second * 1000 - performance.now()))
    await measure(`second ${second} of the match`)
    console.log(`there and back ${await game.ask(() => guest!.line!.delay.toFixed(0))} ms, ${await game.ask(() => guest!.twins.count)} things of the letters`)
    if (values.makers) {
      const profile = await game.profile(Number(values.over))
      if (profile) console.log(describeProfile(profile, Number(values.over), 60))
    }
    if (values.heap) await showHeap(values.heap)
  }
}

async function measureGames(): Promise<void> {
  if (values.armies) await game.until(30)
  else while (!(await game.ask(() => !!Engine.G.TheShell?.top() && Engine.G.TheGameLogic!.isInShellGame() && Engine.G.TheGameLogic!.getFrame() > 60))) await sleep(300)
  // A page for which no build of it is there plays with the other engine, and only says so.
  const plays = await game.evaluate<boolean>(`typeof rust !== 'undefined'`) ? 'Rust' : 'TypeScript', wanted = values.rust === '0' ? 'TypeScript' : 'Rust'
  if (plays !== wanted) throw new Error(`The engine in ${plays} plays and not the one in ${wanted}. FAST=1 rust/x wasm web && FAST=1 rust/x wasm drawpage builds it.`)
  const name = await game.screen()!.evaluate(() => { const gl = (self as unknown as { player: { d3d: { gl: WebGL2RenderingContext } } }).player.d3d.gl; return String(gl.getParameter(gl.RENDERER)) })
  if (name !== values.card) throw new Error(`The page takes the card for ${name}.`)
  console.log(`the engine in ${plays}, graphics ${values.settings}, ${values.size}, on ${loadavg()[0]!.toFixed(1)} of load${values.slow ? `, each thread with ${part.toFixed(2)} of a processor` : ''}`)
  await sleep(5000)
  console.log(`processes: ${processes.map(({ id, kind }) => `${kind} ${id}`).join(', ')}; page ${renderer.length}; workers: ${page.workers().map(worker => nameIn(worker.url())).join(', ')}`)
  await measure(values.armies ? `${values.armies} armies, begin` : 'menu')
  /** What is measured of each game, from its beginning on */
  const follow = async (what: string): Promise<void> => {
    const from = performance.now()
    for (const second of values.seconds.split(',').map(Number)) {
      await sleep(Math.max(0, from + second * 1000 - performance.now()))
      if (await game.ask(() => Engine.G.TheGameLogic!.getObjectCount()) === 0) {
        console.log(`\n== ${what}: over before ${second} s, so nothing is measured. --slots with computers only plays longer.`)
        break
      }
      await measure(`${what}, after ${second} s`)
    }
    if (values.minutes) {
      await game.ask(() => void (Engine.G.TheWritableGlobalData!.m_useFpsLimit = false))
      await game.until(1800 * Number(values.minutes))
      await game.ask(() => void (Engine.G.TheWritableGlobalData!.m_useFpsLimit = true))
      await game.evaluate(`void (Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex()), (${lookAtFight})(Engine))`)
      await sleep(3000)
      await measure(`${what}, after ${values.minutes} minutes of the game`)
      if (values.profile) await showHalts(20)
    }
    if (values.heap) await showHeap(values.heap)
  }
  if (values.armies) await follow(`${values.armies} armies`)
  else for (const [at, map] of values.map.split(',').entries()) {
    const skirmish: Skirmish = { map, seed: 1 + at, slots: values.slots, cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES }
    await game.ask(async (skirmish: Skirmish) => {
      const logic = Engine.G.TheGameLogic!
      if (logic.isInGame() && !logic.isInShellGame()) {
        // The player goes back to the menu first.
        logic.clearGameData(false)
        await new Promise(done => setTimeout(done, 5000))
      }
      if (logic.isInGame()) logic.clearGameData(false)
      startSkirmish(skirmish)
    }, skirmish)
    while (!(await game.ask(() => Engine.G.TheGameLogic!.isInSkirmishGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 30))) await sleep(500)
    await measure(`${map}, begins`)
    await follow(map)
  }
  await game.ask(() => void Engine.G.TheGameLogic!.clearGameData(false))
  await sleep(5000)
  await measure('back in the menu')
}

try {
  await (values.match ? measureMatch() : measureGames())
} finally {
  peak.end()
  if (values.out) writeFileSync(values.out, JSON.stringify(all, null, 1))
  await game.close()
  await machine.slow?.end()
}
if (values.before) for (const { stage, text, isWorse } of grown(JSON.parse(readFileSync(values.before, 'utf8')) as Stage[], all)) console.log(`${isWorse ? 'WORSE' : 'as before'} ${stage}: ${text}`)
if (failures > 0) process.exitCode = 1
