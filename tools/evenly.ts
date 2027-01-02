// How evenly pictures come on a screen with more than 60 a second, what that costs, and what gives way when it is too much: where each thing stands in each picture, and when they become fewer or the better graphics go.
//
//   node tools/evenly.ts FOLDER [--card] [--screen 120] [--seconds 40]
//
//   --card            the graphics card of this machine draws. Without it nothing does, and a picture takes the card --takes milliseconds: so it says what our own code does, and nothing of a card
//   --takes 4         or 4,9,4: it takes so long in the first part of each scene, in the second and in the third
//   --screen 120      so many pictures a second has the screen. The page is told so and needs none; with --window 0 stands for the one that is there
//   --window          with a window, on the screen of this machine. It takes the focus
//   --rate 240        "Frame rate" of the settings: 30, 60, or 240 for the highest
//   --only march,battle   march: a few drive and the camera goes to and fro. battle: 1,000 against 1,000, in the thick of it. after: as the battle, from when most of it is over
//   --patience 90     so many seconds at most it waits before each scene until the page has made its larger pictures
//   --army 1000  --threads 4  --size 1440x900  --enhance 324  --map NAME
//   --each FILE       for each picture a line with tabs: milliseconds, which moment of the game it shows, turns of the screen that it stood, what is on, where the camera is
//
// For each scene: pictures a second and in the worst second, how many came as long after the one before as they should, and of what moves how many steps were too short, too long, none or back. Then the speed of the game, what the card and the two threads took,
// and with its second all that gave way and came back. It ends with 1 when the game was slower than it should be, or what moves did not go evenly.

import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { BEST } from '../src/browser/page/settings.ts'
import { TELL } from '../src/browser/d3d8tape.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { lookAtFight, middleOfMap, placeArmies } from './armies.ts'
import { below, threadsOf } from './laptop/processes.ts'
import { kindsOf, orderMany, placeMany } from './many.ts'
import { type Game, openGame } from './play.ts'

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  card: { type: 'boolean', default: false }, takes: { type: 'string', default: '4' }, screen: { type: 'string', default: '120' }, window: { type: 'boolean', default: false }, rate: { type: 'string', default: '240' }, only: { type: 'string', default: 'march,battle' }, army: { type: 'string', default: '1000' },
  threads: { type: 'string', default: '4' }, size: { type: 'string', default: '1440x900' }, enhance: { type: 'string' }, map: { type: 'string', default: 'Tournament Desert' }, seconds: { type: 'string', default: '40' }, each: { type: 'string' }, patience: { type: 'string', default: '90' },
} })
if (!folder) throw new Error('usage: node tools/evenly.ts FOLDER [options], see the head of this file')
if (values.each) mkdirSync(dirname(values.each), { recursive: true })
const [width, height] = values.size.split('x').map(Number), seconds = Number(values.seconds), takes = values.takes.split(',').map(Number)
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

/** A picture: when its turn of the screen was, which moment of the game it shows, where the camera is, what was on, how many turns one stands now, milliseconds of the worker for it and of the card for one of the last, and of those that are on their way in it how many were where they should be, too near, too far, where they had been, and farther back */
type Seen = [at: number, moment: number, x: number, y: number, z: number, enhance: number, turns: number, took: number, card: number, right: number, near: number, far: number, stood: number, back: number]

/** In the worker that draws. */
function watch({ FRAME }: { FRAME: number }): void {
  const it = self as unknown as { player: any; turns: any; even: { turns: number }; times: { card: number[] }; seen: Seen[] }, { player, turns } = it, seen: Seen[] = (it.seen = [])
  const { draw } = player, { tick } = turns, { crate } = player
  let now = 0, shownAt = 0, moment = 0
  turns.tick = function (at: number) {
    now = at
    tick.call(this, at)
  }
  /** Where all are in the last two frames that were told, and where each one stood in the last picture */
  let before = new Map<number, number[]>(), last = new Map<number, number[]>()
  const stood = new Map<number, number[]>()
  const take = crate?.take
  if (take) crate.take = function (what: number, number: number, bytes: Uint8Array) {
    take.call(this, what, number, bytes)
    if (what !== FRAME) return
    const words = new Uint32Array(bytes.slice().buffer), f32 = new Float32Array(words.buffer)
    before = last
    last = new Map()
    for (let i = 0, at = 8; i < words[2]!; i++, at += 20) last.set(words[at + 12]!, [f32[at]!, f32[at + 1]!, f32[at + 2]!])
  }
  player.draw = function (phase: number, sight: Float32Array | null) {
    const begun = performance.now()
    draw.call(this, phase, sight)
    const took = performance.now() - begun, shown = turns.before + phase * (turns.at - turns.before), passed = shown - moment, counts = [0, 0, 0, 0, 0] as [number, number, number, number, number]
    for (const [id, to] of last) {
      const from = before.get(id), old = stood.get(id), way = from && Math.hypot(to[0]! - from[0]!, to[1]! - from[1]!)
      if (!from || way === undefined || way > 50) {
        stood.delete(id)
        continue
      }
      const here = from.map((k, i) => k + (to[i]! - k) * phase)
      stood.set(id, here)
      if (!old || way < 0.2 || now - shownAt > 60) continue
      // As far as it goes on this way while time passes on the screen
      const should = way * (now - shownAt) / Math.max(1, turns.at - turns.before), went = ((here[0]! - old[0]!) * (to[0]! - from[0]!) + (here[1]! - old[1]!) * (to[1]! - from[1]!)) / way
      counts[went < -0.02 * should ? 4 : went < 0.05 * should ? 3 : went < 0.6 * should ? 1 : went > 1.4 * should ? 2 : 0]++
    }
    for (const id of stood.keys()) if (!last.has(id)) stood.delete(id)
    const view = sight ?? player.view
    // The place of the camera: minus what it moves, turned back
    const camera = view ? [0, 4, 8].map(k => -(view[12]! * view[k]! + view[13]! * view[k + 1]! + view[14]! * view[k + 2]!)) as [number, number, number] : [0, 0, 0] as const
    seen.push([now, shown, ...camera, player.enhance, it.even.turns, took, it.times.card.at(-1) ?? 0, ...counts])
    shownAt = now
    moment = shown
    void passed
  }
}

interface Scene { hasCamera?: boolean; prepare(game: Game): Promise<void>; meanwhile?(game: Game, until: number): Promise<void> }
const middle = `(${middleOfMap})(Engine)`, place = (count: number): string => `void ((${placeArmies})(Engine, ${count}, ${middle}), Engine.G.TheTacticalView.lookAt(${middle}), globalThis.rust?.again())`
const SCENES: Record<string, Scene> = {
  march: {
    hasCamera: true,
    prepare: game => game.evaluate(`{ const { G } = Engine; globalThis.many = (${placeMany})(Engine, { scene: 'block', count: 60, kinds: [] }, (${kindsOf})(Engine)); globalThis.rust?.again(); (${orderMany})(Engine, many)
      const x = many.units.reduce((sum, unit) => sum + unit.x, 0) / 60, y = many.units.reduce((sum, unit) => sum + unit.y, 0) / 60; G.TheTacticalView.lookAt(new Engine.Coord3D(x, y, 0)); for (const order of many.orders) Object.assign(order, { homeX: x, homeY: y }) }`),
    async meanwhile(game, until) {
      const { keyboard } = game.page
      for (let i = 0; performance.now() < until - 3000; i++) {
        // There and back, so that somebody is always on his way.
        if (i % 8 === 7) await game.evaluate(`{ for (const order of many.orders) [order.x, order.y, order.homeX, order.homeY] = [order.homeX, order.homeY, order.x, order.y]; (${orderMany})(Engine, many) }`)
        const key = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'][i % 4]!
        await keyboard.down(key)
        await sleep(1200)
        await keyboard.up(key)
        await sleep(300)
      }
    },
  },
  battle: { prepare: game => game.evaluate(place(Number(values.army))), meanwhile: async (game, until) => { for (; performance.now() < until - 2500; await sleep(2000)) await game.evaluate(`void (${lookAtFight})(Engine)`) } },
}
const a = (number: number): string => number.toFixed(1)
const middleOf = (numbers: readonly number[], part = 0.5): number => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length * part)] ?? 0
/** Milliseconds of a processor for each thread of the browser so far. Only Linux says it. */
const spent = (): Map<number, { name: string; milliseconds: number }> => process.platform === 'linux' ? new Map(below(process.pid).flatMap(({ id, kind }) => [...threadsOf(id)].map(([thread, { name, milliseconds }]) => [thread, { name: `${kind} ${name}`, milliseconds }] as const))) : new Map()

let isRed = false
for (const name of values.only.split(',')) {
  const scene = SCENES[name]
  if (!scene) throw new Error(`there is no scene ${name}: ${Object.keys(SCENES).join(', ')}`)
  const opened = performance.now(), game = await openGame(folder, {
    isAsPlayed: true, width: width!, height: height!, rust: values.threads, draw: 'new', ...(values.card || values.window ? { hasCard: true, hasWindow: values.window, isUnlimited: !values.window } : { isCardIdle: true, isCardCounted: true, cardName: 'Apple M4 Max', cardTakes: takes[0]! }),
    hertz: Number(values.screen) || undefined, settings: { ...BEST, pictures: Number(values.rate) }, ...(values.enhance && { enhance: values.enhance }),
    skirmish: { map: values.map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES }, onMessage: text => { if (!/15 seconds|404|GL Driver|^\s*$/.test(text)) console.log(`[page] ${text.slice(0, 300)}`) },
  })
  try {
    await game.until(30)
    await game.evaluate('void Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())')
    await scene.prepare(game)
    const painter = game.screen()!
    // What the page makes for itself in the first minute, larger pictures and our own ground, is not the question.
    const isMaking = (): Promise<boolean> => painter.evaluate(() => { const { player } = self as unknown as { player: { crate: { waiting: number } | null; larger: { hasWork: boolean } | null } }; return (player.crate?.waiting ?? 0) > 0 || player.larger?.hasWork === true })
    for (let calm = 0, end = performance.now() + 1000 * Number(values.patience); calm < 6 && performance.now() < end; await sleep(1000)) calm = (await isMaking()) ? 0 : calm + 1
    console.log(`${name}: begins ${a((performance.now() - opened) / 1000)} s after the page`)
    await painter.evaluate(watch, { FRAME: TELL.FRAME })
    await game.evaluate('void (globalThis.sparedWas = [], setInterval(() => sparedWas.push([performance.timeOrigin + performance.now(), globalThis.spared ?? "0", globalThis.rust?.steps ?? 30]), 250))')
    const offset = await painter.evaluate(() => performance.timeOrigin + (self as unknown as { clock(): { engineBehind: number } }).clock().engineBehind), frame = await game.frame(), begun = performance.now(), had = spent()
    const others = scene.meanwhile?.(game, begun + 1000 * seconds)
    for (const [i, took] of takes.entries()) {
      if (i > 0 && !values.card) await painter.evaluate(took => void ((self as unknown as { card: { takes: number } }).card.takes = took), took)
      await sleep(Math.max(0, begun + 1000 * seconds * (i + 1) / takes.length - performance.now()))
    }
    const ran = (await game.frame()) - frame, passed = (performance.now() - begun) / 1000, now = spent()
    const seen = await painter.evaluate(() => (self as unknown as { seen: Seen[] }).seen), spared = await game.evaluate<[number, string, number][]>('sparedWas')
    await others
    const first = seen[0]![0], gaps = seen.slice(1).map(([at], i) => at - seen[i]![0]), turn = Number(values.screen) ? 1000 / Number(values.screen) : middleOf(gaps, 0.1)
    const stands = gaps.map(gap => Math.round(gap / turn)), perSecond = Array.from({ length: Math.floor(passed) }, (_, k) => seen.filter(([at]) => at >= first + 1000 * k && at < first + 1000 * (k + 1)).length)
    /** How long the pictures around each one stand for the most part: what it should be */
    const usual = stands.map((_, i) => middleOf(stands.slice(Math.max(0, i - 20), i + 21))), evenly = stands.filter((turns, i) => turns === usual[i]).length / stands.length * 100
    const moments = seen.slice(1).flatMap(([at, moment], i) => { const [wasAt, was] = seen[i]!; return at - wasAt < 60 ? [(moment - was) / (at - wasAt)] : [] })
    const counts = [9, 10, 11, 12, 13].map(k => seen.reduce((sum, picture) => sum + picture[k]!, 0)), all = Math.max(1, counts.reduce((sum, count) => sum + count, 0)), of = (count: number): string => `${(count / all * 100).toFixed(2)} %`
    const camera = seen.slice(1).map(([, , x, y, z], i) => Math.hypot(x - seen[i]![2], y - seen[i]![3], z - seen[i]![4])), rolls = camera.map((way, i) => way / gaps[i]!), isRolling = (i: number): boolean => rolls[i]! > 0.01 || (rolls[i - 1]! > 0.01 && rolls[i + 1]! > 0.01)
    const rolling = rolls.flatMap((way, i) => i > 0 && i < rolls.length - 1 && isRolling(i) && rolls[i - 1]! > 0.01 && rolls[i + 1]! > 0.01 ? [way / ((rolls[i - 1]! + rolls[i + 1]!) / 2)] : [])
    const speed = ran / passed / 0.3, gone: string[] = []
    for (let i = 1; i < seen.length; i++) {
      const [at, , , , , enhance, turns] = seen[i]!, [, , , , , was, had] = seen[i - 1]!, when = `${a((at - first) / 1000)} s:`
      if (turns !== had) gone.push(`${when} ${Math.round(1000 / turn / had)} > ${Math.round(1000 / turn / turns)} pictures`)
      if (enhance !== was) gone.push(`${when} graphics ${was.toString(16)} > ${enhance.toString(16)}`)
    }
    spared.forEach(([at, level, steps], i) => { const was = spared[i - 1]; if (was && (was[1] !== level || was[2] !== steps)) gone.push(`${a((at - offset - first) / 1000)} s: ${was[1] !== level ? `step ${was[1]} > ${level} for the processors` : `${was[2]} > ${steps} steps of the rules`}`) })
    console.log(`${name}, a screen with ${Math.round(1000 / turn)}, ${values.threads} threads, ${width}x${height}:
  ${a(seen.length / passed)} pictures a second, ${Math.min(...perSecond)} in the worst one; ${a(evenly)} % came after as many turns as those around them
  the moment that a picture shows goes evenly in ${a(moments.filter(step => Math.abs(step - 1) < 0.2).length / Math.max(1, moments.length) * 100)} %, stood ${moments.filter(step => step < 0.02 && step > -0.02).length} times and went back ${moments.filter(step => step <= -0.02).length} times
  of ${all} steps of what moves ${of(counts[0]!)} were as long as they should be, ${of(counts[1]!)} too short, ${of(counts[2]!)} too long, ${of(counts[3]!)} none, ${of(counts[4]!)} back
${!scene.hasCamera ? '' : `  the camera, while it goes: ${rolling.length === 0 ? 'it stood' : `${a(rolling.filter(step => Math.abs(step - 1) < 0.25).length / rolling.length * 100)} % of ${rolling.length} steps as long as those beside them, ${rolling.filter(step => step < 0.05).length} none`}
`}  the game went at ${a(speed)} %; a picture took the worker that draws ${a(middleOf(seen.map(it => it[7])))} ms (95 of 100: ${a(middleOf(seen.map(it => it[7]), 0.95))}), the card ${a(middleOf(seen.map(it => it[8])))} (${a(middleOf(seen.map(it => it[8]), 0.95))})
  gave way: ${gone.length === 0 ? 'nothing' : gone.slice(0, 30).join('; ')}; at the end ${Math.round(1000 / turn / seen.at(-1)![6])} pictures, graphics ${seen.at(-1)![5].toString(16)}`)
    const parts = [...now].map(([thread, { name, milliseconds }]) => ({ name, part: (milliseconds - (had.get(thread)?.milliseconds ?? 0)) / passed / 10 })).filter(({ part }) => part >= 2).sort((a, b) => b.part - a.part)
    if (parts.length > 0) console.log(`  of a processor: ${parts.map(({ name, part }) => `${name} ${a(part)} %`).join(', ')}`)
    if (values.each) appendFileSync(values.each, seen.map(([at, moment, x, y, z, enhance, turns]) => [name, a(at - first), a(moment), turns, enhance.toString(16), a(x), a(y), a(z)].join('\t') + '\n').join(''))
    isRed ||= speed < 99 || counts[0]! / all < 0.97
    await game.check()
  } catch (error) {
    isRed = true
    console.log(`${name}: NO: ${(error as Error).stack}`)
  } finally {
    await game.close().catch(() => {})
  }
}
process.exit(isRed ? 1 : 0)
