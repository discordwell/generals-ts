// How evenly pictures come on a screen with more than 60 a second, what that costs, and what gives way when it is too much: where each thing stands in each picture, and when they become fewer or the better graphics go.
//
//   node tools/evenly.ts FOLDER [--card] [--screen 120] [--seconds 40]
//
//   --card            the graphics card of this machine draws. Without it nothing does, and a picture takes the card --takes milliseconds: so it says what our own code does, and nothing of a card
//   --takes 4         or 4,9,4: it takes so long in the first part of each scene, in the second and in the third
//   --beside 0.5      in the second third of each scene another page takes this part of the card, as a streaming program may, and each third is told for itself. Where no card is a picture takes it so much longer
//   --screen 120      so many pictures a second has the screen. The page is told so and needs none; with --window 0 stands for the one that is there
//   --window          with a window, on the screen of this machine. It takes the focus
//   --rate 240        "Frame rate" of the settings: 30, 60, or 240 for the highest
//   --only march,battle   march: a few drive and the camera goes to and fro. flight: the same where a script flies the camera. battle: 1,000 against 1,000, in the thick of it
//   --patience 30     so many seconds at most it waits before each scene until the page has made its larger pictures
//   --hold            no picture gives way, whatever it costs: for whoever asks what 120 take beside 60. --profile: which functions of the worker that draws take the most of it
//   --threads 4       of the engine in Rust. 0: the one in TypeScript plays.
//   --army 1000  --size 1440x900  --enhance 324  --map NAME
//   --each FILE       for each picture a line with tabs: milliseconds, which moment of the game it shows, turns of the screen that it stood, what is on, where the camera is
//
// For each scene: pictures a second and in the worst second, how many came as long after the one before as they should, and of what moves how many steps were too short, too long, none or back. Then the speed of the game, what the card and the two threads took,
// and with its second all that gave way and came back. It ends with 1 when the game was slower than it should be, or what moves did not go evenly.

import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { BEST } from '../src/browser/page/settings.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { lookAtFight, middleOfMap, placeArmies } from './armies.ts'
import { Beside } from './evenly/beside.ts'
import { howEvenly, middleOf, picturesSeen, watchPictures } from './evenly/pictures.ts'
import { below, threadsOf } from './laptop/processes.ts'
import { kindsOf, orderMany, placeMany } from './many.ts'
import { CARD_WAYS, describeProfile, type Game, KEPT, openGame } from './play.ts'

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  card: { type: 'boolean', default: false }, beside: { type: 'string', default: '0' }, takes: { type: 'string', default: '4' }, screen: { type: 'string', default: '120' }, window: { type: 'boolean', default: false }, rate: { type: 'string', default: '240' }, only: { type: 'string', default: 'march,battle' }, army: { type: 'string', default: '1000' },
  threads: { type: 'string', default: '4' }, size: { type: 'string', default: '1440x900' }, enhance: { type: 'string' }, map: { type: 'string', default: 'Tournament Desert' }, seconds: { type: 'string', default: '40' }, each: { type: 'string' }, patience: { type: 'string', default: '30' }, hold: { type: 'boolean', default: false }, profile: { type: 'boolean', default: false },
} })
if (!folder) throw new Error('usage: node tools/evenly.ts FOLDER [options], see the head of this file')
if (values.each) mkdirSync(dirname(values.each), { recursive: true })
const [width, height] = values.size.split('x').map(Number), seconds = Number(values.seconds), part = Number(values.beside), all = values.takes.split(',').map(Number), takes = part > 0 ? [all[0]!, all[0]! / (1 - part), all[0]!] : all
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

interface Scene { hasCamera?: boolean; prepare(game: Game): Promise<void>; meanwhile?(game: Game, until: number): Promise<void> }
const middle = `(${middleOfMap})(Engine)`, place = (count: number): string => `void ((${placeArmies})(Engine, ${count}, ${middle}), Engine.G.TheTacticalView.lookAt(${middle}), globalThis.rust?.again())`
/** In sight of the camera, so that somebody is always on his way there */
const THERE_AND_BACK = `{ for (const order of many.orders) [order.x, order.y, order.homeX, order.homeY] = [order.homeX, order.homeY, order.x, order.y]; (${orderMany})(Engine, many) }`
const SCENES: Record<string, Scene> = {
  march: {
    hasCamera: true,
    prepare: game => game.evaluate(`{ const { G } = Engine; globalThis.many = (${placeMany})(Engine, { scene: 'block', count: 60, kinds: [] }, (${kindsOf})(Engine)); globalThis.rust?.again()
      const x = many.units.reduce((sum, unit) => sum + unit.x, 0) / 60, y = many.units.reduce((sum, unit) => sum + unit.y, 0) / 60; G.TheTacticalView.lookAt(new Engine.Coord3D(x, y, 0)); for (const order of many.orders) Object.assign(order, { x: x + 150, y, homeX: x - 150, homeY: y }) }`),
    async meanwhile(game, until) {
      const { keyboard } = game.page
      for (let i = 0; performance.now() < until - 3000; i++) {
        if (i % 4 === 0) await game.evaluate(THERE_AND_BACK)
        const key = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'][i % 4]!
        await keyboard.down(key)
        await sleep(1200)
        await keyboard.up(key)
        await sleep(300)
      }
    },
  },
  // A script's camera: each round of the page is a frame of the logic then, and nobody tells of the camera between two.
  flight: {
    hasCamera: true,
    async prepare(game) {
      await SCENES.march!.prepare(game)
      await game.evaluate(`void (globalThis.flies = setInterval(() => { const view = Engine.G.TheTacticalView, { x, homeX, y } = many.orders[0]; if (view.isCameraMovementFinished()) view.moveCameraTo(new Engine.Coord3D((x + homeX) / 2 + 300 * (globalThis.side = -(globalThis.side ?? 1)), y + 200 * side, 0), 4000, 0, false, 0, 0) }, 100))`)
    },
    async meanwhile(game, until) {
      for (; performance.now() < until - 7000; await sleep(6000)) await game.evaluate(THERE_AND_BACK)
      await game.evaluate('clearInterval(flies)')
    },
  },
  battle: { prepare: game => game.evaluate(place(Number(values.army))), meanwhile: async (game, until) => { for (; performance.now() < until - 2500; await sleep(2000)) await game.evaluate(`void (${lookAtFight})(Engine)`) } },
}
const a = (number: number): string => number.toFixed(1)
/** Milliseconds of a processor for each thread of the browser so far. Only Linux says it. */
const spent = (): Map<number, { name: string; milliseconds: number }> => process.platform === 'linux' ? new Map(below(process.pid).flatMap(({ id, kind }) => [...threadsOf(id)].map(([thread, { name, milliseconds }]) => [thread, { name: `${kind} ${name}`, milliseconds }] as const))) : new Map()

let isRed = false
const beside = part > 0 && values.card ? await Beside.open(part, CARD_WAYS[process.platform] ?? [], 'chromium') : null
for (const name of values.only.split(',')) {
  const scene = SCENES[name]
  if (!scene) throw new Error(`there is no scene ${name}: ${Object.keys(SCENES).join(', ')}`)
  const opened = performance.now(), game = await openGame(folder, {
    isAsPlayed: true, kept: KEPT, width: width!, height: height!, rust: values.threads, draw: 'new', ...(values.card || values.window ? { hasCard: true, hasWindow: values.window, isUnlimited: !values.window } : { isCardIdle: true, isCardCounted: true, cardName: 'Apple M4 Max', cardTakes: takes[0]! }),
    hertz: Number(values.screen) || undefined, settings: { ...BEST, pictures: Number(values.rate) }, ...(values.enhance && { enhance: values.enhance }),
    skirmish: { map: values.map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES }, onMessage: text => { if (!/15 seconds|404|GL Driver|^\s*$/.test(text)) console.log(`[page] ${text.slice(0, 300)}`) },
  })
  try {
    await game.until(30)
    await game.evaluate('void Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())')
    await scene.prepare(game)
    const painter = game.screen()!
    // What the page makes for itself in the first minute, larger pictures and our own ground, is not the question.
    const isMaking = (): Promise<boolean> => painter.evaluate(() => { const { player } = self as unknown as { player: { crate: { waiting: number } | null; larger: { hasWork: boolean; waiting: number } | null } }; return (player.crate?.waiting ?? 0) + (player.larger?.waiting ?? 0) > 0 || player.larger?.hasWork === true })
    for (let calm = 0, end = performance.now() + 1000 * Number(values.patience); calm < 6 && performance.now() < end; await sleep(1000)) calm = (await isMaking()) ? 0 : calm + 1
    console.log(`${name}: begins ${a((performance.now() - opened) / 1000)} s after the page${(await isMaking()) ? ', which still makes larger pictures: what the processors do counts for little' : ''}`)
    if (values.hold) await painter.evaluate(() => void Object.defineProperty((self as unknown as { even: object }).even, 'turns', { get: () => 1, set() {} }))
    await watchPictures(painter)
    await game.evaluate('void (globalThis.sparedWas = [], setInterval(() => sparedWas.push([performance.timeOrigin + performance.now(), globalThis.spared ?? "0", globalThis.rust?.steps ?? 30]), 250))')
    const offset = await painter.evaluate(() => performance.timeOrigin + (self as unknown as { clock(): { engineBehind: number } }).clock().engineBehind), frame = await game.frame(), begun = performance.now(), had = spent(), frames = [frame]
    const profile = values.profile ? game.profile(seconds - 2, true) : null
    const others = scene.meanwhile?.(game, begun + 1000 * seconds)
    for (const [i, took] of takes.entries()) {
      await beside?.takes(i === 1 ? part : 0)
      if (i > 0 && !values.card) await painter.evaluate(took => void ((self as unknown as { card: { takes: number } }).card.takes = took), took)
      await sleep(Math.max(0, begun + 1000 * seconds * (i + 1) / takes.length - performance.now()))
      frames.push(await game.frame())
      if (beside && i === 1) console.log(`beside it: ${await beside.had()}`)
    }
    const ran = (await game.frame()) - frame, passed = (performance.now() - begun) / 1000, now = spent()
    const seen = await picturesSeen(painter), spared = await game.evaluate<[number, string, number][]>('sparedWas')
    await others
    const first = seen[0]!.at, { text, turn, right } = howEvenly(seen, Number(values.screen), scene.hasCamera === true)
    const speed = ran / passed / 0.3, gone: string[] = []
    for (const [i, { at, enhance, turns, why }] of seen.entries()) {
      const was = seen[i - 1] ?? seen[0]!, when = `${a((at - first) / 1000)} s:`
      if (turns !== was.turns) gone.push(`${when} ${Math.round(1000 / turn / was.turns)} > ${Math.round(1000 / turn / turns)} pictures${turns > was.turns ? `, for ${why}` : ''}`)
      if (enhance !== was.enhance) gone.push(`${when} graphics ${was.enhance.toString(16)} > ${enhance.toString(16)}`)
    }
    spared.forEach(([at, level, steps], i) => { const was = spared[i - 1]; if (was && (was[1] !== level || was[2] !== steps)) gone.push(`${a((at - offset - first) / 1000)} s: ${was[1] !== level ? `step ${was[1]} > ${level} for the processors` : `${was[2]} > ${steps} steps of the rules`}`) })
    const took = seen.map(({ took }) => took), card = seen.map(({ card }) => card), made = seen.filter(({ isMaking }) => isMaking).length / seen.length
    console.log(`${name}, a screen with ${Math.round(1000 / turn)}, ${values.threads} threads, ${width}x${height}:
  ${text}
  the game went at ${a(speed)} % with ${spared.at(-1)?.[2] ?? 30} steps a second; a picture took the worker that draws ${a(middleOf(took))} ms (95 of 100: ${a(middleOf(took, 0.95))}), the card ${a(middleOf(card))} (${a(middleOf(card, 0.95))})
  gave way${made > 0 ? ` (larger pictures were being made in ${a(100 * made)} % of them)` : ''}: ${gone.length === 0 ? 'nothing' : gone.slice(0, 30).join('; ')}; at the end ${Math.round(1000 / turn / seen.at(-1)!.turns)} pictures, graphics ${seen.at(-1)!.enhance.toString(16)}`)
    if (part > 0) for (const [i, what] of ['before', 'beside it', 'afterwards'].entries()) {
      // Two seconds after each change do not count: what gives way takes as long.
      const third = 1000 * seconds / 3, mine = seen.filter(({ at }) => at - first > third * i + 2000 && at - first < third * (i + 1)), held = mine.map(({ enhance }) => enhance), gaps = mine.slice(1).map(({ at }, i) => at - mine[i]!.at)
      console.log(`  ${what}: ${a(mine.length / (third - 2000) * 1000)} pictures a second, 95 of 100 within ${a(middleOf(gaps, 0.95))} ms, the longest ${a(Math.max(...gaps))}; the game at ${a((frames[i + 1]! - frames[i]!) / third * 1000 / 0.3)} %; the card ${a(middleOf(mine.map(({ card }) => card)))} ms (95 of 100: ${a(middleOf(mine.map(({ card }) => card), 0.95))}); graphics ${[...new Set(held)].map(it => `${it.toString(16)} ${Math.round(100 * held.filter(other => other === it).length / held.length)} %`).join(', ')}`)
    }
    const parts = [...now].map(([thread, { name, milliseconds }]) => ({ name, part: (milliseconds - (had.get(thread)?.milliseconds ?? 0)) / passed / 10 })).filter(({ part }) => part >= 2).sort((a, b) => b.part - a.part)
    if (parts.length > 0) console.log(`  of a processor: ${parts.map(({ name, part }) => `${name} ${a(part)} %`).join(', ')}`)
    if (profile) console.log(describeProfile((await profile)!, seconds - 2, 30))
    if (values.each) appendFileSync(values.each, seen.map(({ at, moment, camera, enhance, turns }) => [name, a(at - first), a(moment), turns, enhance.toString(16), ...camera.map(a)].join('\t') + '\n').join(''))
    isRed ||= speed < 99 || right < 0.97
    await game.check()
  } catch (error) {
    isRed = true
    console.log(`${name}: NO: ${(error as Error).stack}`)
  } finally {
    await game.close().catch(() => {})
  }
}
await beside?.close()
process.exit(isRed ? 1 : 0)
