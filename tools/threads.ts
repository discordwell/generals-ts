// What it brings that the picture has a thread of its own (docs/two-threads.md): the same battle in a page, on one thread and on two, one after the other.
//
//   node tools/threads.ts FOLDER --map NAME [--count 1000] [--threads 1,2] [--idle-card] [--size 1440x900] [--from 200] [--frames 150] [--clicks 16]
//
// --count units on each side attack each other by the rules for large battles, on a large map (node judge/many.ts FOLDER --maps). 0 is the start of a common skirmish. It measures --frames frames of the logic from the frame --from after
// the order on, with the camera where most units stand. --idle-card: a graphics card that costs nothing, so what is left is our own code. --clicks 0 leaves out the last part, in which a unit is sent to and fro: from the click to the
// picture in which it moves. Says speed and pictures a second, and milliseconds in the middle, for 95 of 100, and at most. On Linux also how much of a processor each thread takes, which says more on a busy machine.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import type { Player } from '../src/browser/d3d8play.ts'
import type { Times } from '../src/browser/page/worker.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import type { IdleCard } from './idlecard.ts'
import { kindsOf, orderMany, placeMany } from './many.ts'
import { openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const times: Times
/** Of the worker that draws. */
declare const player: Player
declare const card: IdleCard | null

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: { map: { type: 'string' }, count: { type: 'string', default: '1000' }, threads: { type: 'string', default: '1,2' }, 'idle-card': { type: 'boolean', default: false },
  size: { type: 'string', default: '1440x900' }, from: { type: 'string', default: '200' }, frames: { type: 'string', default: '150' }, clicks: { type: 'string', default: '16' } } })
if (!folder || !values.map) throw new Error('usage: node tools/threads.ts FOLDER --map NAME, see the head of this file')
const [width, height] = values.size.split('x').map(Number)
const count = Number(values.count)
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const of = (list: number[]): string => {
  const sorted = list.toSorted((a, b) => a - b)
  return [0.5, 0.95, 1].map(part => (sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))] ?? NaN).toFixed(1)).join(' / ')
}

/** Milliseconds of the processor of each worker of our page so far, in the order in which they began. */
function processorTimes(): number[] {
  if (!existsSync('/proc/self/stat')) return []
  const parentOf = (pid: string): string => readFileSync(`/proc/${pid}/stat`, 'latin1').replace(/^.*\) /s, '').split(' ')[1]!
  const isOurs = (pid: string): boolean => pid === String(process.pid) || (Number(pid) > 1 && isOurs(parentOf(pid)))
  let found: number[] = []
  for (const pid of readdirSync('/proc').filter(name => /^\d+$/.test(name))) try {
    if (!readFileSync(`/proc/${pid}/cmdline`, 'latin1').includes('--type=renderer') || !isOurs(pid)) continue
    const workers = readdirSync(`/proc/${pid}/task`).sort((a, b) => Number(a) - Number(b)).filter(thread => readFileSync(`/proc/${pid}/task/${thread}/comm`, 'latin1').startsWith('DedicatedWorker'))
      .map(thread => Number(readFileSync(`/proc/${pid}/task/${thread}/schedstat`, 'latin1').split(' ')[0]) / 1e6)
    if (workers.length > found.length) found = workers
  } catch {} // It has ended meanwhile.
  return found
}

for (const threads of values.threads.split(',').map(Number)) {
  const game = await openGame(folder, {
    width, height, isCardIdle: values['idle-card'], isDrawn: true, draw: threads > 1 ? 'new' : 'old', pictures: 60, settings: BEST, onMessage: text => /15 seconds/.test(text) || console.log(`[page] ${text.slice(0, 500)}`),
    skirmish: { map: values.map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: count > 0 ? RULES_LARGE_BATTLES : RULES_ORIGINAL },
  })
  try {
    await game.until(30)
    const painter = game.screen() ?? game.worker
    if (count > 0) {
      await game.evaluate(`void (globalThis.many = (${placeMany})(Engine, { scene: 'armies', count: ${count}, kinds: [] }, (${kindsOf})(Engine)), Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex()))`)
      await game.until(60)
      await game.evaluate(`void (${orderMany})(Engine, globalThis.many)`)
      await game.until(60 + Number(values.from) - 40)
      await game.ask(() => {
        const { Coord3D, G, KindOfType } = Engine, cells = new Map<string, { x: number; y: number; count: number }>()
        let best = { x: 0, y: 0, count: 0 }
        for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
          if (!object.isKindOf(KindOfType.KINDOF_CAN_ATTACK) || object.isEffectivelyDead()) continue
          const x = Math.floor(object.getPosition().x / 200) * 200 + 100, y = Math.floor(object.getPosition().y / 200) * 200 + 100, key = `${x} ${y}`
          const cell = cells.get(key) ?? { x, y, count: 0 }
          cells.set(key, cell)
          if (++cell.count > best.count) best = cell
        }
        G.TheTacticalView!.lookAt(new Coord3D(best.x, best.y, 0))
      })
    }
    await game.until(60 + Number(values.from))

    await game.page.evaluate(() => {
      const shown: number[] = [], { transferFromImageBitmap: show } = ImageBitmapRenderingContext.prototype
      ImageBitmapRenderingContext.prototype.transferFromImageBitmap = function (picture) {
        show.call(this, picture)
        shown.push(performance.now())
      }
      Object.assign(window, { shown })
    })
    const clear = (): void => { for (const list of [...Object.values(times), ...(typeof card === 'undefined' ? [] : [card?.pictures])]) if (Array.isArray(list)) list.length = 0 }
    await game.worker.evaluate(clear)
    await painter.evaluate(clear)
    const first = await game.frame(), begun = performance.now(), before = processorTimes()
    while ((await game.frame()) < first + Number(values.frames)) await sleep(200)
    const frames = (await game.frame()) - first, seconds = (performance.now() - begun) / 1000, after = processorTimes()
    const { logic, pictures } = await game.worker.evaluate(() => times)
    const drawn = threads > 1 ? (await painter.evaluate(() => times)).pictures : []
    const shown = values['idle-card'] ? await painter.evaluate(() => card!.pictures.length) : await game.page.evaluate(() => (window as unknown as { shown: number[] }).shown.length)
    console.log(`${threads} ${threads > 1 ? 'threads' : 'thread'}, ${count > 0 ? `${count} against ${count}` : 'the start of a skirmish'}${values['idle-card'] ? ', a card that costs nothing' : ''}: speed ${(frames / seconds / 0.3).toFixed(0)} %, ${(shown / seconds).toFixed(1)} pictures a second`)
    console.log(`  milliseconds: a frame of the logic ${of(logic)}, a picture in the engine's worker ${of(pictures)}${threads > 1 ? `, in the other one ${of(drawn)}` : ''}`)
    if (after.length > 0) console.log(`  of a processor, for each frame of the logic: ${after.map((time, i) => ((time - (before[i] ?? 0)) / frames).toFixed(1)).join(' + ')} ms`)
    if (Number(values.clicks) === 0) continue

    // A unit of the player's that nobody attacks, as from the first frame on.
    await game.ask(() => {
      const { G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()
      let unit = null
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) if (object.getControllingPlayer() === me && object.isKindOf(KindOfType.KINDOF_DOZER)) unit = object
      G.TheTacticalView!.lookAt(unit!.getPosition())
      Object.assign(globalThis, { unit })
    })
    await sleep(2500)
    const model = 'unit.getDrawable().getDrawModules().find(module => module.getRenderObject?.()).getRenderObject()'
    if (threads > 1) await game.evaluate('void (Engine.Crate.rows = null)') // The player knows where a thing on the tape is, and not where one of the crate is.
    const numbers = threads > 1 ? await game.evaluate<number[]>(`(() => { const model = ${model}; return Array.from({ length: model.Get_Num_Sub_Objects() }, (_, i) => model.Get_Sub_Object(i).Get_Number()) })()`) : null
    if (numbers === null) await game.evaluate(`void (globalThis.placeOf = () => ${model}.Get_Transform().Row)`)
    await painter.evaluate(numbers => {
      const seen: { time: number; place: number }[] = []
      const { placeOf } = globalThis as unknown as { placeOf(): ArrayLike<number> }
      let phase = 1
      if (numbers) {
        const { draw } = player
        player.draw = (now, camera) => draw.call(player, (phase = now), camera)
      }
      const note = (): void => {
        const row = numbers ? player.placeOf(numbers, phase) : placeOf()
        if (row) seen.push({ time: performance.timeOrigin + performance.now(), place: row[3]! + 2 * row[7]! + 50 * row[0]! })
      }
      if (typeof card !== 'undefined' && card) {
        const { present } = card
        card.present = () => {
          present.call(card)
          note()
        }
      } else {
        const { transferToImageBitmap } = OffscreenCanvas.prototype
        OffscreenCanvas.prototype.transferToImageBitmap = function () {
          note()
          return transferToImageBitmap.call(this)
        }
      }
      Object.assign(globalThis, { seen })
    }, numbers)
    await game.page.evaluate(() => {
      const clicks: number[] = []
      addEventListener('mouseup', () => clicks.push(performance.timeOrigin + performance.now()), true)
      Object.assign(window, { clicks })
    })
    const spot = (): Promise<{ x: number; y: number }> => game.evaluate('(() => { const at = new Engine.ICoord2D(); Engine.G.TheTacticalView.worldToScreen(unit.getPosition(), at); return { x: at.x, y: at.y } })()')
    const click = async (x: number, y: number): Promise<void> => {
      await game.page.mouse.move(x, y)
      await sleep(250)
      await game.page.mouse.click(x, y, { delay: 50 })
    }
    const at = await spot()
    await click(at.x, at.y)
    await sleep(700)
    const waits: number[] = []
    for (let i = 0; i < Number(values.clicks); i++) {
      const { x, y } = await spot()
      await painter.evaluate(() => void ((globalThis as unknown as { seen: unknown[] }).seen.length = 0))
      await click(x + (i % 2 ? -170 : 170), y + (i % 4 < 2 ? 60 : -60))
      await sleep(1300)
      const clicked = (await game.page.evaluate(() => (window as unknown as { clicks: number[] }).clicks.at(-1)))!
      const seen = await painter.evaluate(() => (globalThis as unknown as { seen: { time: number; place: number }[] }).seen)
      const rest = seen.findLast(({ time }) => time < clicked)?.place ?? NaN
      const moves = seen.find(({ time, place }) => time > clicked && Math.abs(place - rest) > 0.02)
      if (moves) waits.push(moves.time - clicked)
      await game.page.keyboard.press('s')
      await sleep(700 + ((i * 37) % 50))
    }
    console.log(`  from a click to the picture in which the unit moves: ${of(waits)} ms, ${waits.length} of ${values.clicks} clicks`)
  } finally {
    await game.close()
  }
}
