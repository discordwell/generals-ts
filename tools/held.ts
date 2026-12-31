// Does the picture look the same with ?draw=new, when it has a thread of its own (docs/two-threads.md)? Three pages play the same rounds with a clock that stands still between them: two on one thread and one on two.
//
//   node tools/held.ts FOLDER --map NAME [--count 40] [--stops 30,90,120,150] [--size 1024x768] [--out .audit/held]
//
// Units, --count on each side, attack each other. After each of --stops more frames the pictures are compared, point by point, and written to --out. The first two pages are the control: when they differ, something else than the threads
// makes the difference, and what is said of the third is worth nothing. Ends with 1 when a picture differs.

import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { readPng } from '../judge/png.ts'
import { kindsOf, orderMany, placeMany } from './many.ts'
import { openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const times: { ready: number }
declare const isSettled: () => boolean

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: { map: { type: 'string' }, count: { type: 'string', default: '40' }, stops: { type: 'string', default: '30,90,120,150' },
  size: { type: 'string', default: '1024x768' }, out: { type: 'string', default: '.audit/held' } } })
if (!folder || !values.map) throw new Error('usage: node tools/held.ts FOLDER --map NAME, see the head of this file')
const [width, height] = values.size.split('x').map(Number)
mkdirSync(values.out, { recursive: true })
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const NAMES = ['one', 'one-again', 'two']
const games = await Promise.all(NAMES.map(name => openGame(folder, {
  width, height, held: true, draw: name === 'two' ? 'new' : undefined, onMessage: text => /15 seconds/.test(text) || console.log(`[${name}] ${text.slice(0, 500)}`),
  skirmish: { map: values.map!, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30 },
})))
const all = <T>(code: string): Promise<T[]> => Promise.all(games.map(game => game.evaluate<T>(code)))
for (const game of games) while (!(await game.worker.evaluate(() => times.ready > 0))) await sleep(300)
// The rounds are called here, a picture and a frame of the logic in each, so nobody has to say when one is due.
await all(`{ let time = 1e6; Engine.Clock.QueryPerformanceCounter = () => (time += 0.01); globalThis.pass = () => { time += 1000 / 30 }; Engine.G.TheFramePacer.m_isElsewhere = false }`)
/** Only the last pictures are drawn. */
const play = (rounds: number): Promise<void[]> => all(`{ const display = Engine.G.TheDisplay, draw = display.DRAW; for (let i = ${rounds}; i-- > 0;) { display.DRAW = i < 6 ? draw : () => {}; pass(); Engine.G.TheGameEngine.update() } }`)

let differ = 0
async function compare(what: string): Promise<void> {
  const painter = games[2]!.page.workers().find(worker => worker !== games[2]!.worker)!
  for (let calm = 0; calm < 4; await sleep(250)) calm = await painter.evaluate(() => isSettled()) ? calm + 1 : 0
  const files = NAMES.map(name => join(values.out, `${what}-${name}.png`))
  await Promise.all(games.map((game, i) => game.shot(files[i]!)))
  const [one, again, two] = files.map(file => readPng(readFileSync(file)).rgb)
  const far = (a: Uint8Array, b: Uint8Array): { points: number; most: number } => {
    let points = 0, most = 0
    for (let i = 0; i < a.length; i += 3) {
      const d = Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!))
      if (d > 0) points++
      most = Math.max(most, d)
    }
    return { points, most }
  }
  const control = far(one!, again!), found = far(one!, two!)
  const sums = new Set(await all<string>(`Engine.G.TheGameLogic.getFrame() + ' ' + (Engine.G.TheGameLogic.getCRC(1) >>> 0).toString(16)`))
  if (control.points > 0 || found.points > 0 || sums.size > 1) differ++
  console.log(`${what}: ${found.points} of ${one!.length / 3} points differ, by ${found.most} at most; the control ${control.points}; frame and checksum ${sums.size === 1 ? 'the same' : 'NOT the same'}, ${[...sums].join(' / ')}`)
}

try {
  await play(40)
  await compare('begin')
  await all(`void (globalThis.many = (${placeMany})(Engine, { scene: 'armies', count: ${Number(values.count)}, kinds: [] }, (${kindsOf})(Engine)), Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex()))`)
  await play(30)
  // What went before took longer in one page than in another. From here on all have the same camera and the same random numbers of the client.
  await all(`{ (${orderMany})(Engine, globalThis.many); let x = 0, y = 0; for (const unit of many.units) { x += unit.x; y += unit.y }
    Engine.G.TheTacticalView.lookAt(new Engine.Coord3D(x / many.units.length, y / many.units.length, 0)); Engine.RandomValue.theGameClientSeed.forEach((_, i, seed) => void (seed[i] = 1000 + i)) }`)
  for (const [i, stop] of values.stops.split(',').entries()) {
    await play(Number(stop))
    await compare(`battle-${i + 1}`)
  }
} finally {
  await Promise.all(games.map(game => game.close()))
}
process.exit(differ > 0 ? 1 : 0)
