// Where the time of the better light goes, on the graphics card of this machine: the same moment of a battle with each part of it switched by itself, in a shuffled order, each twice, and without any of it at the beginning, in the middle and at the end.
//
//   node tools/draw/light.ts FOLDER --card [--size 2880x1800] [--ratio 2] [--map "Tournament Desert"] [--units 300] [--seconds 2] [--out .audit/light]
//
// It takes about four minutes and needs no window in front. What it says stands in --out as light.txt too, and each measure by itself in light.json. Of each line, both measures:
//   a second    pictures that come onto the screen, as a player gets them: 60 at most
//   gap         the longest time from one to the next
//   worker      milliseconds of the worker that draws, for a picture
//   clock       of the card, by its own clock: what it does for a picture, in the middle, and for 95 of 100
//   fence       until the card is ready with a picture, as the worker sees it
//   process     milliseconds of the processor for a picture in Chrome's own process that talks to the card
//   at most     milliseconds for a picture when one comes right behind the other and nobody waits for the screen: what it really costs, since a card with little to do goes slowly
//   programs    that were built meanwhile. All are made ready before, so this should be 0
//   first       milliseconds of the very first picture with it, before all that, and how many programs were built for it: what a player feels when it comes on in the middle of a game. Each line needs only what those above it have not built
//
//   --count     the passes of a picture for each step instead, and what a card that draws in tiles loads and stores for them, without a card: passes.ts. It fails when something in a picture waits for the card or is made anew
//   --plant 10  three lines more that cost something on purpose: so many milliseconds of the worker, work for the card, a program for each picture. So one sees that it finds them
//   --base 320  what the planted lines and the three in between have on
//   --only 2    only the lines whose name begins so
//   --of models what our own models take (docs/own-models.md), 1,000 a side, in place of the steps: with the game's own, without the light of explosions, without gloss and the picture of their normals, with their depth drawn first, without their light,
//               and with their corners alone, of which nothing is drawn
//   --after 600 so many frames of the fight more before it stands still: the armies are in the thick of it then, and more of them in the picture
//   --of trees  what our own trees take, where the map shows the most of them, without any units: the game's own, and ours. --high: from as far up as the camera ever goes
//   --models FOLDER  these in place of our own

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Player } from '../../src/browser/d3d8play.ts'
import type { Device } from '../../src/browser/d3d8.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { MOST_REACH } from '../../src/engine/reach.ts'
import { enhanceFrom, WITHOUT } from '../../src/rust/enhance.ts'
import { lookAtFight, lookAtWood, middleOfMap, placeArmies, unitsInSight } from '../armies.ts'
import { openGame } from '../play.ts'
import { describePasses, recordPicture } from './passes.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    card: { type: 'boolean', default: false }, size: { type: 'string', default: '2880x1800' }, ratio: { type: 'string', default: '2' }, map: { type: 'string', default: 'Tournament Desert' }, units: { type: 'string' },
    seconds: { type: 'string', default: '2' }, out: { type: 'string', default: '.audit/light' }, art: { type: 'string' }, count: { type: 'boolean', default: false }, plant: { type: 'string' }, base: { type: 'string' }, only: { type: 'string' }, of: { type: 'string', default: 'light' }, high: { type: 'boolean', default: false }, models: { type: 'string' }, after: { type: 'string', default: '0' },
  },
})
if (!folder) throw new Error('usage: node tools/draw/light.ts FOLDER --card, see the head of this file')
const [width, height] = values.size.split('x').map(Number) as [number, number]

type Planted = 'worker' | 'card' | 'programs'
interface Line { name: string; number: number; planted?: Planted }
const busy = Number(values.plant)
const without = (...parts: (keyof typeof WITHOUT)[]): number => parts.reduce((sum, part) => sum | WITHOUT[part], 0)
const isOfModels = values.of === 'models', isOfTrees = values.of === 'trees', isOfOurs = isOfModels || isOfTrees, units = isOfTrees ? 0 : Number(values.units ?? (isOfModels ? 1000 : 300))
const base = enhanceFrom(values.base ?? (isOfOurs ? '324' : '320'))
// The first line builds the programs of all that there is: so with trees that is the game's own, and what stands behind ours is what theirs take.
const BASE: Line = isOfTrees ? { name: "the game's own", number: base | without('ours') } : { name: isOfModels ? 'ours' : values.base ?? '320 no light', number: base }
const OF_MODELS: Line[] = [
  { name: "the game's own", number: base | without('ours') },
  { name: 'no explosions', number: base | without('lamps') },
  { name: 'less gloss', number: base | without('gloss') },
  { name: 'depth first', number: base | without('hidden') },
  { name: 'both of these', number: base | without('hidden', 'gloss') },
  { name: 'no light on ours', number: base | without('lit') },
  { name: 'their corners alone', number: base | without('points') },
]
const OF_LIGHT: Line[] = [
  { name: '000 original', number: 0 },
  { name: '321 each point', number: 0x321 },
  { name: '321 without ground', number: 0x321 | without('ground') },
  { name: '321 without units', number: 0x321 | without('units') },
  { name: '322 edges, shadows', number: 0x322 },
  { name: '322 one sample', number: 0x322 | without('samples') },
  { name: '322 hard shadows', number: 0x322 | without('soft') },
  { name: '322 without glare', number: 0x322 | without('glare') },
  { name: '322 none of these', number: 0x322 | without('samples', 'soft', 'glare') },
  { name: '323 touch, glow', number: 0x323 },
  { name: '323 without around', number: 0x323 | without('around') },
  { name: '323 without glow', number: 0x323 | without('glow') },
  { name: '323 without lamps', number: 0x323 | without('lamps') },
  { name: '323 one sample', number: 0x323 | without('samples') },
  { name: '324 mirror', number: 0x324 },
  { name: '324 one sample', number: 0x324 | without('samples') },
]
const LINES: Line[] = [
  ...(isOfModels ? OF_MODELS : isOfTrees ? [{ name: 'ours', number: base }] : OF_LIGHT), ...(values.plant ? [
    { name: 'planted: worker', number: base, planted: 'worker' as const }, { name: 'planted: card', number: base, planted: 'card' as const }, { name: 'planted: programs', number: base, planted: 'programs' as const },
  ] : []),
].filter(({ name }) => !values.only || name.startsWith(values.only))

interface Order { number: number; planted: Planted | null; busy: number; milliseconds: number; isAlone: boolean }
interface Measured { pictures: number; span: number; gap: number; worker: number; clock: [number, number]; fence: number; programs: number; all: number; first: number }

/**
 * In the worker that draws: pictures with this number for so long, as the screen wants them, or, `isAlone`, one right behind the other and none of them onto the screen. The game stands still, so all show the same.
 */
async function measure({ number, planted, busy, milliseconds, isAlone }: Order): Promise<Measured> {
  const { player, choose, times } = self as unknown as { player: Player; choose: (number: number) => void; times: Record<'card', number[]> }
  const { gl, screen } = player.d3d as unknown as { gl: WebGL2RenderingContext; screen: { present: () => void } }, draw = player.draw, present = screen.present
  const at = (list: number[], part: number): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))] ?? NaN
  let programs = 0, all = 0, isCounted = false, last = 0
  const own: number[] = [], gaps: number[] = [], fences: number[] = []
  let seen: [number, Float32Array | null] = [1, null]

  const build = (source: string): WebGLProgram => {
    const program = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [gl.FRAGMENT_SHADER, source]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${text}`)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.getProgramParameter(program, gl.LINK_STATUS)
    return program
  }
  const empty = gl.createVertexArray(), slow = planted === 'card' ? build('out vec4 o; void main() { float s = 0.; for (int i = 0; i < 300; i++) s += sin(s + gl_FragCoord.x * float(i)); o = vec4(s); }') : null
  const plant = (): void => {
    if (planted === 'worker') for (const end = performance.now() + busy; performance.now() < end;);
    if (planted === null || planted === 'worker') return
    ;(player.device as Device).lendCard(() => {
      const program = slow ?? build(`out vec4 o; void main() { o = vec4(${Math.random()}); }`)
      gl.useProgram(program)
      gl.bindVertexArray(empty)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (!slow) gl.deleteProgram(program)
    })
  }
  gl.linkProgram = program => {
    programs++
    WebGL2RenderingContext.prototype.linkProgram.call(gl, program)
  }
  const picture = (phase: number, sight: Float32Array | null): WebGLSync => {
    const begun = performance.now()
    draw.call(player, phase, sight)
    plant()
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!
    gl.flush()
    all++
    if (isCounted) {
      own.push(performance.now() - begun)
      gaps.push(begun - last)
    }
    last = begun
    return fence
  }
  const isReady = (fence: WebGLSync): boolean => {
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false
    gl.deleteSync(fence)
    return true
  }
  const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
  player.draw = (phase, sight = null) => {
    const since = performance.now(), fence = picture(phase, sight)
    player.strength = -1 // So the next turn of the screen draws one too.
    const look = (): void => void (isReady(fence) ? isCounted && fences.push(performance.now() - since) : setTimeout(look, 1))
    setTimeout(look, 1)
  }
  player.strength = -1
  if (isAlone) player.draw = (phase, sight = null) => void (seen = [phase, sight && sight.slice()])
  choose(number)
  await sleep(isAlone ? 50 : 300)
  let span = 0, first = NaN
  if (!isAlone) {
    times.card.length = 0
    isCounted = true
    const begun = performance.now(), before = all
    await sleep(milliseconds)
    span = performance.now() - begun
    all -= before
    isCounted = false
  } else {
    screen.present = () => {}
    const waiting: WebGLSync[] = [], turn = (): Promise<void> => new Promise(done => {
      const { port1, port2 } = new MessageChannel()
      port1.onmessage = () => (port1.close(), done())
      port2.postMessage(null)
    })
    const most = async (left: number): Promise<void> => {
      while (waiting.length > left) if (isReady(waiting[0]!)) waiting.shift(); else await turn()
    }
    player.enhance = number
    player.strength = 1
    for (let i = 0; i < 3; i++) {
      const begun = performance.now()
      waiting.push(picture(...seen))
      await most(0)
      if (i === 0) first = performance.now() - begun
    }
    isCounted = true
    all = 0
    const begun = performance.now()
    while (performance.now() - begun < milliseconds || all < 4) {
      waiting.push(picture(...seen))
      await most(2)
    }
    await most(0)
    span = performance.now() - begun
  }
  screen.present = present
  delete (player as Partial<Player>).draw
  delete (gl as Partial<WebGL2RenderingContext>).linkProgram
  gl.deleteVertexArray(empty)
  if (slow) gl.deleteProgram(slow)
  player.strength = -1
  return { pictures: all, span, gap: at(gaps.slice(1), 1), worker: at(own, 0.5), clock: [at(times.card, 0.5), at(times.card, 0.95)], fence: at(fences, 0.5), programs, all, first }
}

/** In the worker that draws: the crate hears of no frame any more, and keeps the last one. The lights of shots and explosions fade by the clock of the picture, which runs on while the game stands still: half a second later there would be none. How many lights there are */
function holdFrame(): Promise<number> {
  const { player } = self as unknown as { player: { crate: { last: { tell(name: string, number: number, bytes: Uint8Array): void } } } }, { last } = player.crate, tell = last.tell.bind(last)
  return new Promise(resolve => {
    let isHeld = false
    last.tell = (name, number, bytes) => {
      if (name !== 'take_frame') return tell(name, number, bytes)
      if (isHeld) return
      isHeld = true
      tell(name, number, bytes)
      resolve(new Uint32Array(bytes.slice(0, 20).buffer)[4]!)
    }
  })
}

const begun = performance.now(), passed = (): string => `${((performance.now() - begun) / 1000).toFixed(0)} s`
const lines: string[] = []
const say = (line: string): void => {
  lines.push(line)
  console.log(line)
}
mkdirSync(values.out, { recursive: true })
const game = await openGame(folder, {
  width, height, ratio: Number(values.ratio), isDrawn: true, draw: 'new', enhance: '320', hasCard: values.card, pictures: 60, art: values.art, models: values.models, settings: { ...BEST, pictures: 60 }, words: ['-quickstart'],
  skirmish: { map: values.map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: (await import('../../src/engine/large.ts')).RULES_LARGE_BATTLES, proRules: '', ...(values.high && { reach: MOST_REACH }) },
  onMessage: text => { if (/graphics card|rror/.test(text)) say(text.slice(0, 300)) },
})
try {
  await game.until(2)
  const reveal = 'Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())'
  // The engine in Rust rests from when somebody is put there until it is told to go on. Without that nobody fights.
  await game.evaluate(isOfTrees ? reveal : `void (middle => ((${placeArmies})(Engine, ${units}, middle), ${reveal}, Engine.G.TheTacticalView.lookAt(middle), globalThis.rust?.again()))((${middleOfMap})(Engine))`)
  let wood = ''
  if (isOfTrees) wood = `, ${await game.evaluate(`(${lookAtWood})(Engine, ${values.high})`) as number} trees in the picture${values.high ? ', from as high as one gets' : ''}`
  else {
    await game.until((await game.frame()) + 200)
    for (let left = Number(values.after); left > 0; left -= 60) {
      await game.evaluate(`(${lookAtFight})(Engine)`)
      await game.until((await game.frame()) + Math.min(left, 60))
    }
    await game.evaluate(`(${lookAtFight})(Engine)`)
  }
  await game.until((await game.frame()) + 10)
  const screen = game.screen()!, lights = await screen.evaluate(holdFrame)
  await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(true, false)')
  const all = [BASE, ...LINES]
  // All programs, shapes and framebuffers are there before anything counts, and the larger pictures, which take the card time of their own.
  const firsts = new Map<Line, Measured>()
  for (const line of all) firsts.set(line, await screen.evaluate(measure, { busy, number: line.number, planted: null, milliseconds: 1, isAlone: true }))
  const waiting = (): Promise<number> => screen.evaluate(() => { const { player } = self as unknown as { player: Player }; return (player.larger?.waiting ?? 0) + (player.crate?.waiting ?? 0) })
  for (const end = performance.now() + (values.card ? 60_000 : 1); performance.now() < end && await waiting() > 0;) await screen.evaluate(measure, { busy, number: BASE.number, planted: null, milliseconds: 500, isAlone: false })
  say(`${values.map}, ${units} units a side${wood}, ${values.size}; ready after ${passed()}, ${await waiting()} larger pictures are still to come; in sight ${await game.evaluate<string>(`(${unitsInSight})(Engine).filter(Boolean).join(' and ')`)} units, ${lights} lights of shots and explosions`)

  if (!isOfTrees && lights === 0) say('NOBODY SHOOTS at this moment, so it is a quiet one and says nothing of a battle. --after 600 waits until they are in the thick of it')

  if (values.count) {
    for (const { name, number } of all) {
      const recorded = await screen.evaluate(recordPicture, number)
      say(describePasses(name, recorded))
      if (recorded.held.length > 0) process.exitCode = 1
    }
  } else {
    const order: Line[][] = [0, 1].map(round => {
      const list = [...LINES]
      let seed = 7 + round
      for (let i = list.length - 1; i > 0; i--) {
        seed = (seed * 16807) % 2147483647
        const k = seed % (i + 1)
        ;[list[i], list[k]] = [list[k]!, list[i]!]
      }
      return list
    })
    const browser = await game.page.context().browser()!.newBrowserCDPSession()
    const spent = async (): Promise<number> => ((await browser.send('SystemInfo.getProcessInfo').catch(() => ({ processInfo: [] }))) as { processInfo: { type: string; cpuTime: number }[] }).processInfo.filter(({ type }) => /gpu/i.test(type)).reduce((sum, { cpuTime }) => sum + 1000 * cpuTime, 0)
    const milliseconds = 1000 * Number(values.seconds)
    const results: { line: Line; paced: Measured; alone: Measured; process: number }[] = []
    for (const line of [BASE, ...order[0]!, BASE, ...order[1]!, BASE]) {
      const planted = line.planted ?? null, before = await spent(), since = performance.now()
      const paced = await screen.evaluate(measure, { busy, number: line.number, planted, milliseconds, isAlone: false })
      // What it does in a second, for so many pictures in a second
      const process = (await spent() - before) / (performance.now() - since) / (paced.pictures / paced.span)
      results.push({ line, paced, process, alone: await screen.evaluate(measure, { busy, number: line.number, planted, milliseconds: milliseconds / 3, isAlone: true }) })
    }
    const cell = (texts: string[], wide: number): string => texts.join(' ').padStart(wide)
    say(`${'milliseconds'.padEnd(20)}${['a second', 'gap', 'worker', 'clock', 'fence', 'process', 'at most', 'programs', 'first'].map((name, i) => name.padStart([18, 14, 16, 24, 14, 16, 20, 10, 12][i]!)).join('')}`)
    for (const line of all) {
      const mine = results.filter(result => result.line === line), of = (value: (result: (typeof mine)[number]) => number, digits = 1): string[] => mine.map(result => value(result).toFixed(digits))
      say(line.name.padEnd(20) + cell(of(({ paced }) => (1000 * paced.pictures) / paced.span), 18) + cell(of(({ paced }) => paced.gap, 0), 14) + cell(of(({ paced }) => paced.worker), 16) + cell(mine.map(({ paced: { clock } }) => `${clock[0].toFixed(1)}/${clock[1].toFixed(1)}`), 24)
        + cell(of(({ paced }) => paced.fence), 14) + cell(of(({ process }) => process), 16) + cell(of(({ alone }) => alone.span / alone.pictures), 20) + String(mine.reduce((sum, { paced, alone }) => sum + paced.programs + alone.programs, 0)).padStart(10) + `${firsts.get(line)!.first.toFixed(0)}/${firsts.get(line)!.programs}`.padStart(12))
    }
    writeFileSync(join(values.out, 'light.json'), JSON.stringify(results))
  }
  say(`done after ${passed()}`)
  writeFileSync(join(values.out, 'light.txt'), `${lines.join('\n')}\n`)
  await game.check()
} finally {
  await game.close()
}
