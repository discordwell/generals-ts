// What the drawing costs the program: a battle of computer players with the whole client, Direct3D 8 on WebGL 2 included, but with a graphics card that does nothing. Runs in Node, so a profiler sees all of it.
//
//   node [--cpu-prof] tools/drawing.ts FOLDER --map NAME [--slots LIST] [--seed 1] [--cash 10000] [--from 3000] [--pictures 300] [--size 1920x1080] [--sums both]
//
// The battle runs without pictures up to the frame of --from, then --pictures frames are drawn and measured. The camera looks at the place where most objects of the players stand, once a second. --slots is as in tools/play.ts.
//   --armies 100      puts so many units of each player into the middle of the map before that, 100 frames before the first picture. They attack each other
//   --at X,Y          the camera stays here, or with --at middle in the middle of the map
//   --between         draws sixty pictures a second, so every second one comes between two frames of the logic
//   --counters A,B    lets perf count only while the client has its turn: perf stat -D -1 --control fifo:A,B -e instructions:u,cycles:u node tools/drawing.ts ... The milliseconds of a busy machine
//                     say little, the instructions are the same everywhere
//   --profile FOLDER  also says which functions take the most time and which make the most garbage, and writes drawing.cpuprofile and drawing.heapprofile there, for Chrome's developer tools
// --whole draws the battle from its first frame up to that of --from and says when programs and textures are made and pictures sent. What comes in the middle of a battle holds a picture up.
//   --slow 16       also names for each round that takes longer than 16 ms what it spent its time on: judge/slow.ts
// --sums both plays the battle twice, drawn from its first frame and not drawn, and says whether the checksum of the logic was the same in each frame. --sums drawn and --sums undrawn write one of the two lists.

import { execFile } from 'node:child_process'
import { mkdirSync, openSync, readSync, writeFileSync, writeSync } from 'node:fs'
import { Session, type HeapProfiler, type Profiler } from 'node:inspector/promises'
import { join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { startSkirmish } from '../src/browser/page/skirmish.ts'
import { installDirect3D } from '../src/browser/d3d8.ts'
import * as Engine from '../src/engine/all.ts'
import { nodeFolder } from '../judge/disk.ts'
import { SlowFrames } from '../judge/slow.ts'
import { middleOfMap, placeArmies } from './armies.ts'
import { IdleCard, type PictureCounts } from './idlecard.ts'
import { idleFonts } from './idlefonts.ts'

const { Clock, Coord3D, G, Version, Win32GameEngine, WinMainFile, mountFolder, setStringInRegistry } = Engine

const { values, positionals } = parseArgs({ allowPositionals: true, options: { map: { type: 'string' }, slots: { type: 'string', default: 'CE,0,2,0,-1:CE,1,3,1,-1' }, seed: { type: 'string', default: '1' },
  cash: { type: 'string', default: '10000' }, armies: { type: 'string', default: '0' }, at: { type: 'string' }, between: { type: 'boolean', default: false }, profile: { type: 'string' }, counters: { type: 'string' }, whole: { type: 'boolean', default: false }, slow: { type: 'string' },
  from: { type: 'string', default: '3000' }, pictures: { type: 'string', default: '300' }, size: { type: 'string', default: '1920x1080' }, sums: { type: 'string' } } })
const [folder] = positionals
if (!folder || !values.map) throw new Error('usage: node tools/drawing.ts FOLDER --map NAME [--from 3000] [--pictures 300]')
if (values.sums === 'both') {
  const lists = await Promise.all(['drawn', 'undrawn'].map(async which => {
    const { stdout } = await promisify(execFile)(process.execPath, [...process.argv.slice(1), '--sums', which], { maxBuffer: 1e9 })
    return stdout.split('\n')
  }))
  const first = lists[0]!.findIndex((sum, at) => sum !== lists[1]![at])
  console.log(`${lists[0]!.length} and ${lists[1]!.length} frames, ${first < 0 ? 'the same drawn and not drawn' : `drawn otherwise first at ${first}`}`)
  process.exit(first < 0 ? 0 : 1)
}
const [width, height] = values.size.split('x').map(Number) as [number, number]

const card = new IdleCard()
const canvas = { width, height, getContext: () => card.gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
installDirect3D({ canvas, present: () => card.present() })
idleFonts()
let clock = 0
Clock.timeGetTime = () => Math.floor(clock)
WinMainFile.clientWidth = width
WinMainFile.clientHeight = height
mountFolder('', nodeFolder(resolve(folder)))
mountFolder('C:\\Generals\\', nodeFolder(resolve(folder, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'C:\\Generals\\')

G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new Win32GameEngine()
G.TheGameEngine = engine
engine.init_int_char(7, ['generals', '-xres', String(width), '-yres', String(height), '-noshellmap', '-quickstart'])
engine.update()

const display = G.TheDisplay!
const client = G.TheGameClient!
const logic = G.TheGameLogic!
let isDrawing = false
/** Milliseconds of the processor in each round, so that others who use this machine do not count: the client's whole turn (what moves on the screen, the picture, the windows), the picture in it, and the logic. */
const times = { turn: [] as number[], picture: [] as number[], logic: [] as number[] }
let tellPerf: ((order: 'enable' | 'disable') => void) | null = null
function measure<K extends string>(object: Record<K, () => void>, name: K, list: number[], isWanted = (): boolean => true): void {
  const run = object[name]
  object[name] = function () {
    if (!isWanted()) return
    if (list === times.turn) tellPerf?.('enable')
    const begun = process.threadCpuUsage()
    run.call(this)
    if (list === times.turn) tellPerf?.('disable')
    const { user, system } = process.threadCpuUsage(begun)
    list.push((user + system) / 1000)
  }
}
measure(display, 'DRAW', times.picture, () => isDrawing)
measure(display, 'drawBetween', times.picture, () => isDrawing)
measure(client, 'UPDATE', times.turn)
measure(client, 'updateBetween', times.turn)
measure(logic, 'UPDATE', times.logic)
const round = (seconds = 1 / 30): void => {
  clock += seconds * 1000
  G.TheFramePacer!.update(seconds, 30)
  engine.update()
}

/** Where most objects of players stand near each other. */
function busiestPlace(): Engine.Coord3D {
  interface Cell { place: Engine.Coord3D, count: number }
  const cells = new Map<string, Cell>()
  let best: Cell | null = null
  for (let object = logic.getFirstObject(); object; object = object.getNextObject()) {
    const player = object.getControllingPlayer()
    if (!player || player === G.ThePlayerList!.getNeutralPlayer()) continue
    const { x, y } = object.getPosition()
    const key = `${Math.floor(x / 250)} ${Math.floor(y / 250)}`
    const cell = cells.get(key) ?? { place: new Coord3D(x, y, 0), count: 0 }
    cells.set(key, cell)
    cell.count++
    if (!best || cell.count > best.count) best = cell
  }
  return best!.place
}

function look(): void {
  const view = G.TheTacticalView!
  if (values.at === undefined) return view.lookAt(busiestPlace())
  const [x = 0, y = 0] = values.at.split(',').map(Number)
  view.lookAt(values.at === 'middle' ? middleOfMap(Engine) : new Coord3D(x, y, 0))
}

function battle(isDrawn: boolean, sums: number[] | null): void {
  startSkirmish({ map: values.map!, seed: Number(values.seed), slots: values.slots, cash: Number(values.cash), speed: 30 })
  const from = Number(values.from)
  const last = from + Number(values.pictures)
  isDrawing = values.whole || (isDrawn && sums !== null)
  while (logic.getFrame() < (sums ? last : from)) {
    if (values.whole && logic.isInGame() && logic.getFrame() % 30 === 0) look()
    const before = { ...card.made }
    slowFrames?.begin()
    const begun = performance.now()
    round()
    slowFrames?.end(logic.getFrame(), performance.now() - begun)
    for (let i = 0; i < 2 && isDrawn; i++) Engine.readAhead()
    if (values.whole && logic.isInGame()) slowRounds.push({ frame: logic.getFrame(), turn: times.turn.at(-1)!, logic: times.logic.at(-1)!, programs: card.made.programs - before.programs, textures: card.made.textures - before.textures })
    sums?.push(logic.getCRC(1) >>> 0)
  }
}

/** With --whole: the milliseconds of each round, and what was made in it. */
const slowFrames = values.slow ? new SlowFrames(Number(values.slow)) : null
const slowRounds: { frame: number; turn: number; logic: number; programs: number; textures: number }[] = []

/** In which pictures something was made that should be there before the battle begins. */
function describeMakings(): string {
  const names = ['newPrograms', 'newTextures', 'uploads', 'uploadKilobytes'] as const
  const line = (label: string, counts: readonly string[]): string => `  ${label.padEnd(20)}${counts.map(count => count.padStart(17)).join('')}`
  const lines = [line('pictures', names)]
  for (let from = 0, to = 1; from < card.pictures.length; from = to, to = to < 1000 ? to * 10 : to + 1000) {
    const part = card.pictures.slice(from, to)
    lines.push(line(`${from + 1} to ${from + part.length}`, names.map(name => part.reduce((sum, counts) => sum + counts[name], 0).toFixed(0))))
  }
  const slow = slowRounds.filter(({ frame }) => frame > 30).sort((a, b) => b.turn + b.logic - a.turn - a.logic).slice(0, 25)
  return [
    ...lines, 'the longest rounds, client and logic:',
    ...slow.map(({ frame, turn, logic, programs, textures }) => `  ${turn.toFixed(0).padStart(4)} and ${logic.toFixed(0)} ms at frame ${frame}, with ${programs} new programs and ${textures} new textures`),
  ].join('\n')
}

const nameOf = ({ functionName, url, lineNumber }: { functionName: string; url: string; lineNumber: number }): string => `${functionName || '(anonymous)'} ${url.split('/').pop()}:${lineNumber + 1}`

/** Only of the client's turn; the garbage collector's pauses are of all. */
function describeProfile({ nodes, samples = [], timeDeltas = [] }: Profiler.Profile, pictures: number): string[] {
  const own = new Map<string, number>()
  const names = new Map<number, string>()
  const known = new Map(nodes.map(node => [node.id, node]))
  const name = (id: number, isTurn: boolean): void => {
    const { callFrame, children = [] } = known.get(id)!
    const isInside = isTurn || (callFrame.url.endsWith('/gameclient.ts') && /^update(Between)?$/.test(callFrame.functionName))
    names.set(id, isInside || callFrame.functionName === '(garbage collector)' ? nameOf(callFrame) : 'everything else')
    for (const child of children) name(child, isInside)
  }
  name(nodes[0]!.id, false)
  let pause = 0
  let longest = 0
  samples.forEach((id, at) => {
    const name = names.get(id)!
    const time = (timeDeltas[at + 1] ?? 0) / 1000
    own.set(name, (own.get(name) ?? 0) + time)
    pause = name.startsWith('(garbage collector)') ? pause + time : 0
    longest = Math.max(longest, pause)
  })
  const most = [...own].sort((a, b) => b[1] - a[1]).slice(0, 60)
  return [`longest pause for garbage ${longest.toFixed(1)} ms`, 'milliseconds a round, by function:', ...most.map(([name, time]) => `  ${(time / pictures).toFixed(3)} ${name}`)]
}

function describeHeap(head: HeapProfiler.SamplingHeapProfileNode, pictures: number): string[] {
  const own = new Map<string, number>()
  const walk = ({ callFrame, selfSize, children }: HeapProfiler.SamplingHeapProfileNode): void => {
    const name = nameOf(callFrame)
    own.set(name, (own.get(name) ?? 0) + selfSize)
    children.forEach(walk)
  }
  walk(head)
  const total = [...own.values()].reduce((a, b) => a + b, 0)
  return [`kilobytes thrown away in a round: ${(total / pictures / 1024).toFixed(0)}`, ...[...own].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, size]) => `  ${(size / pictures / 1024).toFixed(1)} ${name}`)]
}

if (values.sums) {
  const sums: number[] = []
  battle(values.sums === 'drawn', sums)
  writeFileSync(1, sums.join('\n'))
} else if (values.whole) {
  isDrawing = true
  battle(true, null)
  console.log(describeMakings())
  slowFrames?.finish()
} else {
  battle(true, null)
  if (Number(values.armies) > 0) {
    placeArmies(Engine, Number(values.armies), middleOfMap(Engine))
    for (let i = 0; i < 100; i++) round()
  }
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  isDrawing = true
  G.TheFramePacer!.m_between = values.between
  const pictures = Number(values.pictures)
  const draw = (count: number): void => {
    for (const list of Object.values(times)) list.length = 0
    card.pictures.length = 0
    for (let i = 0; i < count; i++) {
      if (i % 30 === 0) look()
      round(values.between ? 1 / 60 : 1 / 30)
    }
  }
  draw(60) // The first pictures load textures and make shaders.
  if (values.counters) {
    const [control, answer] = values.counters.split(',') as [string, string]
    const [to, from] = [openSync(control, 'w'), openSync(answer, 'r')]
    tellPerf = order => {
      writeSync(to, `${order}\n`)
      readSync(from, new Uint8Array(16))
    }
    draw(pictures)
    process.exit()
  }
  draw(pictures)
  const say = (list: number[], digits: number): string => {
    const sorted = list.toSorted((a, b) => a - b)
    return [0, 0.25, 0.5, 0.95, 1].map(part => sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))]!.toFixed(digits).padStart(8)).join('')
  }
  console.log(`frame ${logic.getFrame()}, ${logic.getObjectCount()} objects, ${client.getRenderedObjectCount()} in the picture, ${G.TheParticleSystemManager!.getParticleCount()} particles`)
  console.log(`milliseconds         least quarter  middle      95    most`)
  for (const [name, list] of [['the client\'s turn', times.turn], ['the picture in it', times.picture], ['the logic', times.logic]] as const) console.log(`  ${name.padEnd(17)}${say(list, 1)}`)
  console.log('a picture has')
  for (const name of Object.keys(card.now) as (keyof PictureCounts)[]) console.log(`  ${name.padEnd(17)}${say(card.pictures.map(counts => counts[name]), 0)}`)

  if (values.profile) {
    mkdirSync(values.profile, { recursive: true })
    const session = new Session()
    session.connect()
    await session.post('Profiler.enable')
    await session.post('Profiler.setSamplingInterval', { interval: 200 })
    await session.post('Profiler.start')
    draw(pictures)
    const { profile } = await session.post('Profiler.stop')
    writeFileSync(join(values.profile, 'drawing.cpuprofile'), JSON.stringify(profile))
    console.log(describeProfile(profile, pictures).join('\n'))
    // Node's own types do not know the two flags.
    await session.post('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true } as object)
    draw(pictures)
    const heap = await session.post('HeapProfiler.stopSampling')
    writeFileSync(join(values.profile, 'drawing.heapprofile'), JSON.stringify(heap.profile))
    console.log(describeHeap(heap.profile.head, pictures).join('\n'))
  }
}
process.exit()
