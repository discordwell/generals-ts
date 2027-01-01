// What a frame of a game with ?rust costs in the page, part by part: the rules, what Rust says of them, the twins, the client, the tape, and the worker that draws. For docs/rust.md, "What a frame costs in the page".
//
//   node tools/parts.ts FOLDER [--map Meridian] [--units 500,1000,2000,4000] [--threads 1,4] [--seconds 6] [--players 2] [--hackers 10000] [--armies 64] [--size 1440x900] [--draw new] [--profile [--names]] [--garbage] [--memory] [--awake] [--out FILE]
//
// Each number of units is a game of its own: half of them for each of two players, who attack each other in the middle of the map. It is looked at from a corner, where none of them is in sight, and then from the middle of the fight.
// The card is idle, so it says what our own code costs. `taskset -c 0,1` before it: a machine with two processors.
// --hackers 10000: so many sit and earn in the middle of the map meanwhile (tools/armies.ts). With --units 0 it is they who are in sight.
// --armies 64: a match of so many computers (src/rust/match). Each has his part of the units at his base, and they go for the nearest other one.
// --awake: everybody is told of in each frame and drawn by the client, also who is out of sight or only walks (src/rust/eyes.ts, src/rust/lent.ts).
// --profile --names: the functions of Rust each by itself.
// --garbage: which functions make new objects, that the garbage collector has to clear away.
// --memory: what the objects and buffers of the worker in which the game runs are, by class and by the way to them.
// Milliseconds of one frame of the page, 30 a second, in the middle and for 95 of 100. Each part is without what it calls of the others.

import { appendFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { parseArgs } from 'node:util'
import { lookAtFight, middleOfMap, placeArmies, placeHackers, unitsInSight } from './armies.ts'
import { below, threadsOf } from './laptop/processes.ts'
import { type Game, openGame } from './play.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  map: { type: 'string', default: 'Meridian' }, units: { type: 'string', default: '500,1000,2000,4000' }, threads: { type: 'string', default: '1' }, seconds: { type: 'string', default: '6' }, players: { type: 'string', default: '2' }, hackers: { type: 'string', default: '0' }, armies: { type: 'string' },
  size: { type: 'string', default: '1440x900' }, draw: { type: 'string', default: 'new' }, enhance: { type: 'string', default: '000' }, profile: { type: 'boolean', default: false }, names: { type: 'boolean', default: false }, garbage: { type: 'boolean', default: false }, memory: { type: 'boolean', default: false }, awake: { type: 'boolean', default: false }, out: { type: 'string' },
} })
if (!folder) throw new Error('usage: node tools/parts.ts FOLDER [options], see the head of this file')

/** The parts, in the order of a frame. */
export const PARTS = ['logic', 'words', 'twins', 'new', 'gone', 'behind', 'drawables', 'scene', 'rows', 'tape', 'windows', 'files', 'rest'] as const
type Part = (typeof PARTS)[number]
type Took = Record<Part, number>

/** Runs in the worker: wraps what belongs to each part, and keeps the time of each frame in `parts`. */
function watch(): void {
  const { G, Crate } = Engine, now = (): number => performance.now()
  const frames: Took[] = [], rowsTaken: number[] = []
  const none = (): Took => ({ logic: 0, words: 0, twins: 0, new: 0, gone: 0, behind: 0, drawables: 0, scene: 0, rows: 0, tape: 0, windows: 0, files: 0, rest: 0 })
  let took = none(), part: Part = 'rest', since = now()
  const change = (to: Part): Part => {
    const at = now(), before = part
    took[before] += at - since
    since = at
    part = to
    return before
  }
  const wrap = (it: object, name: string, own: Part, end?: (result: unknown) => void): void => {
    const all = it as Record<string, (...words: unknown[]) => unknown>, run = all[name]!
    all[name] = function (this: unknown, ...words: unknown[]) {
      const before = change(own)
      try {
        return run.apply(this, words)
      } finally {
        change(before)
        end?.(null)
      }
    }
  }
  const rust = (globalThis as unknown as { rust: Record<string, unknown> }).rust
  if (rust) {
    rust.isCalled = true
    const exports = { ...(rust.exports as Record<string, () => number>) }
    rust.exports = exports
    wrap(exports, 'play_frame', 'logic', () => {
      const words = exports.play_told?.() ?? 0
      took.logic -= words
      took.words += words
    })
    wrap(rust, 'readAll', 'twins')
    wrap(rust, 'tellEyes', 'twins')
    wrap(rust, 'UPDATE', 'behind')
  } else wrap(G.TheGameLogic!, 'UPDATE', 'logic')
  // Twins that are made and that go, and of which kinds they are
  const made: Record<string, number> = { shells: 0, soldiers: 0, vehicles: 0, buildings: 0, others: 0 }, { KindOfType: K } = Engine
  const { newObject } = G.TheThingFactory!
  G.TheThingFactory!.newObject = function (template, ...words) {
    made[template!.isKindOf(K.KINDOF_PROJECTILE) ? 'shells' : template!.isKindOf(K.KINDOF_INFANTRY) ? 'soldiers' : template!.isKindOf(K.KINDOF_VEHICLE) ? 'vehicles' : template!.isKindOf(K.KINDOF_STRUCTURE) ? 'buildings' : 'others']!++
    return newObject.call(this, template, ...words)
  }
  wrap(G.TheThingFactory!, 'newObject', 'new')
  wrap(G.TheGameLogic!, 'processDestroyList', 'gone')
  const client = G.TheGameClient!, display = G.TheDisplay! as unknown as Record<string, object>
  wrap(client, 'UPDATE', 'windows')
  wrap(G.TheFileSystem!, 'openFile', 'files') // Here they come over HTTP, one piece after the other.
  wrap(client, 'updateDrawables', 'drawables')
  wrap(display, 'DRAW', 'tape')
  const scene = (Engine as unknown as { W3DDisplay: { m_3DScene: object } }).W3DDisplay.m_3DScene
  wrap(scene, 'Visibility_Check', 'scene')
  wrap(client, 'iterateDrawablesInRegion', 'scene')
  if (Crate.rows) {
    wrap(Crate.rows, 'write', 'rows')
    const { takes } = Crate.rows
    let taken = 0
    Crate.rows.takes = function (...words) {
      const is = takes.apply(this, words)
      if (is) taken++
      return is
    }
    const { begin } = Crate.rows
    Crate.rows.begin = function (...words) {
      rowsTaken.push(taken)
      taken = 0
      begin.apply(this, words)
    }
  }
  const game = G.TheGameEngine!, { update } = game
  game.update = () => {
    const logic = G.TheGameLogic!, frame = logic.getFrame()
    took = none()
    part = 'rest'
    since = now()
    update.call(game)
    change('rest')
    if (logic.getFrame() !== frame) frames.push(took)
  }
  ;(globalThis as unknown as { parts: object }).parts = { frames, rowsTaken, made }
}

/** So many units of each player beside his base, who set out for the nearest base of another one. */
function placeAtHome(Engine: EngineType, count: number): void {
  const { BuildableStatus, CommandSourceType, Coord3D, G, KindOfType, NO_MAX_SHOTS_LIMIT } = Engine
  const place = (x: number, y: number): import('../src/engine/all.ts').Coord3D => new Coord3D(Math.fround(x), Math.fround(y), G.TheTerrainLogic!.getGroundHeight(Math.fround(x), Math.fround(y)))
  const homes = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).flatMap(player => {
    const at = player.isPlayableSide() && !player.isPlayerObserver() ? player.findNaturalCommandCenter()?.getPosition() : null
    return at ? [{ player, x: at.x, y: at.y }] : []
  })
  for (const { player, x, y } of homes) {
    const templates: import('../src/engine/all.ts').ThingTemplate[] = [], goal = homes.filter(home => home.player !== player).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!, group = G.TheAI!.createGroup()!
    for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
      const isUnit = (template.isKindOf(KindOfType.KINDOF_VEHICLE) || template.isKindOf(KindOfType.KINDOF_INFANTRY)) && template.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !template.isKindOf(KindOfType.KINDOF_AIRCRAFT)
      if (isUnit && template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === player.getSide()) templates.push(template)
    }
    const angle = Math.atan2(goal.y - y, goal.x - x), across = Math.ceil(Math.sqrt(count))
    for (let i = 0; i < count; i++) {
      const object = G.TheThingFactory!.newObject(templates[i % templates.length]!, player.getDefaultTeam()), [out, aside] = [200 + Math.floor(i / across) * 25, ((i % across) - across / 2) * 25]
      object.setPosition(place(x + out * Math.cos(angle) - aside * Math.sin(angle), y + out * Math.sin(angle) + aside * Math.cos(angle)))
      object.setOrientation(Math.fround(angle))
      group.add(object)
    }
    group.groupAttackMoveToPosition(place(goal.x, goal.y), NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
  }
}

/** Of all that is in sight and not lent how many there are of each kind, the most first. */
function whyClient({ G }: typeof Engine, lent: { why(draw: unknown): string }): string {
  const { asleep, drawables, shown } = G.TheGameClient!.m_table, whys = new Map<string, number>()
  for (const [row, draw] of drawables.entries()) {
    if (!draw || shown[row] === 0 || asleep[row] !== 0 || !draw.getDrawModules().some(module => module.getSceneObject()?.In_Crate)) continue
    const why = `${lent.why(draw)} (${draw.getTemplate()!.getName()})`
    whys.set(why, (whys.get(why) ?? 0) + 1)
  }
  return [...whys].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([why, count]) => `${count} ${why}`).join('; ')
}

/** Milliseconds of each function that is not Rust's, without and with what it calls. */
function sumsOf({ nodes, samples, timeDeltas }: NonNullable<Awaited<ReturnType<Game['profile']>>>): { own: Map<string, number>; whole: Map<string, number> } {
  const names = new Map(nodes.map(({ id, callFrame: { functionName, lineNumber } }) => [id, functionName.startsWith('_R') && !values.names ? 'Rust' : `${functionName || '(anonymous)'} ${lineNumber + 1}`]))
  const parents = new Map(nodes.flatMap(({ id, children }) => (children ?? []).map(child => [child, id] as const)))
  const own = new Map<string, number>(), whole = new Map<string, number>()
  samples.forEach((id, at) => {
    const time = (timeDeltas[at + 1] ?? 0) / 1000, met = new Set<string>()
    own.set(names.get(id)!, (own.get(names.get(id)!) ?? 0) + time)
    for (let one: number | undefined = id; one !== undefined; one = parents.get(one)) met.add(names.get(one)!)
    for (const name of met) whole.set(name, (whole.get(name) ?? 0) + time)
  })
  return { own, whole }
}

interface Parts { frames: Took[]; rowsTaken: number[]; made: Record<string, number> }
const at = (list: readonly number[], part: number): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))] ?? NaN
const sumOf = (took: Took): number => PARTS.reduce((sum, part) => sum + took[part], 0)
const say = (line: string): void => {
  console.log(line)
  if (values.out) appendFileSync(values.out, `${line}\n`)
}

/** The busiest thread of the browser and what it has had of a processor: nobody else who works on this machine is in that, as he is in the time that goes by. Linux. */
const threadsNow = (): Map<number, number> => new Map((process.platform === 'linux' ? below(process.pid) : []).filter(({ kind }) => kind === 'renderer').flatMap(({ id }) => [...threadsOf(id)].map(([thread, { milliseconds }]) => [thread, milliseconds] as const)))
const busiest = (before: Map<number, number>): number => Math.max(...[...threadsNow()].map(([thread, spent]) => spent - (before.get(thread) ?? 0)))

const [width, height] = values.size.split('x').map(Number) as [number, number]
const slots = ['HPlayer,0,0,TT,-1,-1,-1,-1,1', ...new Array<string>(Number(values.players) - 1).fill('CE,-1,-1,-1,-1')].join(':')
for (const threads of values.threads.split(',')) for (const units of values.units.split(',').map(Number)) {
  const game = await openGame(folder, {
    isAsPlayed: true,
    width, height, rust: threads === '0' ? undefined : threads, draw: values.draw, enhance: values.enhance, isCardIdle: true, pictures: 60,
    ...values.armies ? { asked: { armies: values.armies, seed: '1', map: values.map }, settings: {} } : { skirmish: { map: values.map, seed: 1, slots, cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES } },
    onMessage: text => { if (!/^\s*$|Not there yet|DevTools/.test(text)) console.log(`[page] ${text.slice(0, 600)}`) },
  })
  try {
    await game.until(5)
    if (threads !== '0' && !(await game.evaluate<boolean>('globalThis.rust !== undefined'))) throw new Error('The page has no engine in Rust: build it first (FAST=1 rust/x wasm web).')
    if (Number(values.hackers) > 0) say(await game.evaluate<string>(`(said => (globalThis.rust?.again(), said))((${placeHackers})(Engine, ${values.hackers}, (${middleOfMap})(Engine)))`))
    if (values.armies && units > 0) await game.evaluate(`(${placeAtHome})(Engine, ${Math.round(units / Number(values.armies))})`)
    else if (units > 0) await game.evaluate(`void (middle => ((${placeArmies})(Engine, ${Math.round(units / Number(values.players))}, middle), Engine.G.TheTacticalView.lookAt(middle), globalThis.rust?.again()))((${middleOfMap})(Engine))`)
    await game.evaluate('Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())')
    await game.evaluate(`void (globalThis.rust && (rust.eyes.isOff = rust.lent.isOff = ${values.awake}, rust.again()))`)
    // What the page reads in time that is left over belongs to the first minute of a game.
    await game.evaluate('void (() => { for (const until = performance.now() + 90000; Engine.readAhead() && performance.now() < until;); })()')
    await game.until((await game.frame()) + 150) // The first shots of each kind load their sounds and models.
    await game.evaluate(`(${watch})()`)
    for (const view of ['out of sight', 'in sight']) {
      if (view === 'out of sight') await game.evaluate('void Engine.G.TheTacticalView.lookAt(new Engine.Coord3D(300, 300, 0))')
      else await game.evaluate(units > 0 ? `(${lookAtFight})(Engine)` : `void Engine.G.TheTacticalView.lookAt((${middleOfMap})(Engine))`)
      await new Promise(done => setTimeout(done, 1500))
      await game.evaluate('void (parts.frames.length = parts.rowsTaken.length = 0, Object.keys(parts.made).forEach(kind => parts.made[kind] = 0))')
      await game.screen()?.evaluate('void (times.pictures.length = times.takes.length = 0)')
      const begun = Date.now(), from = await game.frame(), before = threadsNow()
      if (values.profile) {
        const profile = (await game.profile(Number(values.seconds)))!
        const { own, whole } = sumsOf(profile)
        const list = (sums: Map<string, number>, count: number): string[] => [...sums].sort((a, b) => b[1] - a[1]).slice(0, count).map(([name, time]) => `  ${(time / profiled).toFixed(3)} ${name}`)
        const profiled = (await game.frame()) - from
        say(['milliseconds of a frame, by function without what it calls:', ...list(own, 60), 'with what it calls:', ...list(whole, 130)].join('\n'))
      } else if (values.garbage) {
        const made = (await game.allocations(Number(values.seconds)))!, drawn = (await game.frame()) - from, all = [...made.values()].reduce((sum, bytes) => sum + bytes, 0)
        say([`kilobytes of new objects a frame: ${(all / drawn / 1000).toFixed(0)}, by function:`, ...[...made].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, bytes]) => `  ${(bytes / drawn / 1000).toFixed(1)} ${name}`)].join('\n'))
      } else await new Promise(done => setTimeout(done, Number(values.seconds) * 1000))
      const spent = busiest(before)
      const { frames, rowsTaken, made } = JSON.parse(await game.evaluate<string>('JSON.stringify(parts)')) as Parts
      const speed = ((await game.frame()) - from) / (Date.now() - begun) / 0.0003
      const screen = await game.screen()?.evaluate('({ pictures: times.pictures, takes: times.takes })') as { pictures: number[]; takes: number[] } | undefined
      const [all, seen] = await game.evaluate<[number, number[]]>(`[[...(function* () { for (let it = Engine.G.TheGameLogic.getFirstObject(); it; it = it.getNextObject()) yield it })()].length, (${unitsInSight})(Engine)]`)
      const wall = frames.reduce((sum, took) => sum + sumOf(took), 0), mean = (of: (took: Took) => number): number => frames.reduce((sum, took) => sum + of(took), 0) / frames.length * spent / wall
      const line = (part: number): string => PARTS.map(name => `${name} ${at(frames.map(took => took[name]), part).toFixed(2)}`).join(', ')
      const beside = (part: number): number => at(frames.map(took => sumOf(took) - took.logic - took.files), part)
      say(`${values.map}, ${values.hackers !== '0' ? `${values.hackers} who sit and earn, ` : ''}${units} units, ${threads} thread(s), ${view}: ${all} things, ${seen.reduce((a, b) => a + b, 0)} units in sight, ${at(rowsTaken, 0.5)} rows, ${await game.evaluate<number>('globalThis.rust?.lent.count ?? 0')} lent; speed ${speed.toFixed(0)} %, load ${loadavg()[0]!.toFixed(1)}
${spent > 0 ? `  of the processor, in the mean: ${PARTS.map(name => `${name} ${mean(took => took[name]).toFixed(2)}`).join(', ')}; BESIDE THE LOGIC AND THE FILES ${mean(took => sumOf(took) - took.logic - took.files).toFixed(2)}\n` : ''}\
  a quarter below: ${line(0.25)}; beside the logic and the files ${beside(0.25).toFixed(2)}, all ${at(frames.map(sumOf), 0.25).toFixed(2)}
  middle: ${line(0.5)}; beside the logic and the files ${beside(0.5).toFixed(2)}, all ${at(frames.map(sumOf), 0.5).toFixed(2)}
  95 of 100: ${line(0.95)}; beside the logic and the files ${beside(0.95).toFixed(2)}, all ${at(frames.map(sumOf), 0.95).toFixed(2)}
  new in a frame: ${Object.entries(made).map(([kind, count]) => `${kind} ${(count / frames.length).toFixed(2)}`).join(', ')}
  the worker that draws: a tape ${at(screen?.takes ?? [], 0.5).toFixed(2)} (${at(screen?.takes ?? [], 0.95).toFixed(2)}), a picture ${at(screen?.pictures ?? [], 0.5).toFixed(2)} (${at(screen?.pictures ?? [], 0.95).toFixed(2)})`)
    }
    if (values.memory) {
      const { all, classes, ways, buffers } = (await game.heap())!.sum(6, 70), size = (bytes: number): string => (bytes / 1e6).toFixed(1).padStart(7)
      const list = (title: string, lines: string[]): string => `${title}\n${lines.join('\n')}`
      say([`megabytes of the worker: ${size(all)}, for ${await game.evaluate<number>('Engine.G.TheGameLogic.getObjectCount()')} things`,
        list('by class', classes.map(([name, bytes, count]) => `${size(bytes)} ${String(count).padStart(8)} ${name}`)), list('by the way to it', ways.map(([way, bytes]) => `${size(bytes)} ${way}`)),
        list('the largest', buffers.slice(0, 25).map(([way, bytes]) => `${size(bytes)} ${way}`))].join('\n'))
    }
    if (threads !== '0') say(`  drawn by the client, and why: ${await game.evaluate<string>(`((${whyClient})(Engine, rust.lent))`)}`)
    await game.check()
  } finally {
    await game.close()
  }
}
