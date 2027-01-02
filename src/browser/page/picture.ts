// The worker that draws: it plays the tapes of the engine's worker (d3d8record.ts), one picture for each tick of the screen, and never holds the engine up. docs/two-threads.md

import { CardCount } from '../../../tools/cardcount.ts'
import { IdleCard } from '../../../tools/idlecard.ts'
import { D3DCAPS8 } from '../../engine/d3d8.ts'
import { graphicsOf } from '../d3d8.ts'
import { CratePlayer } from '../crateplay.ts'
import { Player } from '../d3d8play.ts'
import type { Card, Look, Tape, ToEngine, ToPainter } from '../d3d8tape.ts'
import { type Order, paintHere } from '../ownpaint.ts'
import { linkTo } from '../link.ts'
import { hasLittleMemory } from '../littlememory.ts'
import { Camera, Turns } from '../pictureclock.ts'
import { Even, everyOf, isPictureDue, LEVELS, sixtyOf, type Spared } from '../sparing.ts'
import { type Chosen, Graphics, isWeak } from './graphics.ts'
import { largerWorkers } from './largerworkers.ts'
import type { Tick } from './worker.ts'

export interface Canvas { port: MessagePort; width: number; height: number; isCardIdle: boolean; isCardCounted: boolean; cardName: string; cardTakes: number }

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
/** The crate rust/draw, or null when the page was built without it. */
declare const CRATE: string | null

const crate = CRATE === null ? null : fetch(new URL(CRATE, self.location.href)).then(answer => answer.arrayBuffer()).then(bytes => WebAssembly.compile(bytes)).catch(error => (console.warn(error), null))

const link = linkTo(self as unknown as Worker)
const failed = (error: unknown): void => link.send('failed', error instanceof Error ? `${error.message}\n\n${error.stack}` : String(error))
self.addEventListener('error', event => failed(event.error ?? event.message))
self.addEventListener('unhandledrejection', event => failed(event.reason))

// The worker that draws starts more of this script, which only paint.
link.on<Order>('paint', order => void crate?.then(module => module && paintHere(link, module, order)))

/** Pictures a second while only what goes on by itself moves, and nobody has touched anything for a while (rest.ts) */
const CALM = 30
/** So many times a second the page asks for a picture at least. Where nothing changes there is none, and the browser has all the less to do. The engine has to hear that somebody sees the page: UNSEEN in worker.ts. */
const ASKED = 15
/** Nothing has come for so many milliseconds. */
const STILL = 250

const KEPT = 600
/** Of the last pictures and tapes: milliseconds of a picture, until the card had drawn it, of taking a tape in, megabytes of a tape, draws. */
const times = { pictures: [] as number[], card: [] as number[], takes: [] as number[], megabytes: [] as number[], draws: [] as number[] }
const keep = (list: number[], value: number): void => { if (list.push(value) > KEPT) list.shift() }

/** A second, as the player has chosen. */
let pictures = 60
link.on<number>('pictures', wanted => void (pictures = wanted))

let chosen: Chosen = { most: 0, isFixed: false, borne: null, art: [] }
link.on<Chosen>('graphics', wanted => void (chosen = wanted))
/** Instead of it, for tools */
let tried: Chosen | null = null

link.on<Canvas>('canvas', ({ port, width, height, isCardIdle, isCardCounted, cardName, cardTakes }) => {
  const canvas = new OffscreenCanvas(width, height)
  const idle = isCardIdle ? new IdleCard(isCardCounted, cardName, cardTakes) : null
  if (idle) Object.assign(canvas, { getContext: () => idle.gl })
  let count: CardCount | null = null
  if (isCardCounted) {
    const own = canvas.getContext.bind(canvas) as (...words: unknown[]) => WebGL2RenderingContext | null
    let made: WebGL2RenderingContext | null = null
    Object.assign(canvas, { getContext: (...words: unknown[]) => (made ??= (count = new CardCount(own(...words)!)).gl) })
  }
  const engine = linkTo(port)
  port.start()
  const present = (): void => {
    count?.present()
    if (idle) return idle.present()
    const picture = canvas.transferToImageBitmap()
    link.send('picture', picture, [picture])
  }
  /** Known with the first look at the card, before anybody asks. */
  let isLittle = false
  const larger = largerWorkers(() => player, crate, () => chosen.art, () => isLittle)
  let player: Player
  try {
    player = new Player({ canvas, present, lost: isLost => {
      if (isLost) graphics.lost()
      player.isHeld = true
      engine.send('lost', isLost)
    }, desktop: { Width: width, Height: height } }, used => engine.send('returned', used satisfies ToEngine['returned'], [used.words, ...used.pieces]), larger)
  } catch (error) {
    console.warn(error)
    return engine.send('card', null)
  }
  const card = describe(player, canvas)
  isLittle = isWeak(card.name) || hasLittleMemory
  const graphics = new Graphics(player.d3d.gl, card, borne => link.send('borne', borne), enhance => player.prepare(enhance), () => link.send('too many points', null), DEVELOPMENT ? milliseconds => keep(times.card, milliseconds) : null)

  /** What the clocks of the engine's worker and of the page are behind the one here: the letter that came the soonest says it best. */
  let engineBehind = Infinity, pageBehind = Infinity
  const turns = new Turns(), camera = new Camera()
  let spared: Spared = LEVELS[0]!
  /** Milliseconds of this worker since the last picture, and whether there is one in this turn */
  let work = 0, isDrawn = false
  /** A map was loaded since the last picture of a game, or there was a film. */
  let isOther = false
  const even = new Even()
  let isSettled = true, isNew = false, taken = 0, lastDrawn = -Infinity, tickedAt = 0, between = 1000 / 60
  /** Larger pictures or models of ours were on their way when the last picture was drawn. */
  let isComing = false
  /** As the newest tape says, until the camera moves. */
  let isCalm = false
  /** So many turns of the screen the page waits from one tick to the next, and when something has come last. */
  let wants = 1, heard = 0
  /** Something has come that shall be seen in the next turn. */
  const wake = (): void => {
    heard = performance.now()
    isSettled = false
    if (wants > 1 && !isCalm) link.send('wake')
  }
  /** Tools on a machine without a graphics card draw only the pictures that somebody asks for (tools/play.ts). All else goes on as if they were drawn. */
  let isAsked = true, drawn = 0
  const shown = (every: number): void => {
    if (isNew) engine.send('shown', { pictures: taken, every: between * every } satisfies ToEngine['shown'])
    isNew = false
  }
  engine.on<Tape>('tape', tape => {
    engineBehind = Math.min(engineBehind, performance.now() - tape.sent)
    turns.add(tape)
    isCalm &&= tape.time?.isCalm === true
    wake()
    // The engine waits for it, also while the page is hidden and nobody wants a picture.
    if (tape.time?.isRehearsal) takeTapes()
  })
  /** When the loading screen may be drawn again, while a picture is rehearsed beside it: a processor that draws takes as long for it as for a bit of the other one. */
  let nextLoading = 0
  const LOADING_SHARE = 6, LONGEST_LOADING = 350
  /** As soon as the card has done one bit of it the next one begins. The loading screen is drawn between two. */
  const rehearse = (): void => {
    if (player.programsToCome > 0) return void setTimeout(rehearse, 5)
    const done = player.rehearseOn(), { gl } = player.d3d, fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const look = (): void => {
      if (fence && !gl.isContextLost() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(look, 2)
      gl.deleteSync(fence)
      engine.send('rehearsed', done satisfies ToEngine['rehearsed'])
      if (done < 1) rehearse()
    }
    setTimeout(look, 0)
  }
  engine.on<Look>('look', look => {
    engineBehind = Math.min(engineBehind, performance.now() - look.sent)
    camera.hear(look)
    isCalm = false
    wake()
  })
  engine.on<ToPainter['spared']>('spared', now => {
    spared = now
    graphics.spare(now.graphics)
  })
  engine.on<ToPainter['errand']>('errand', is => {
    if (player.crate) player.crate.errand = is
    larger?.errand(is)
  })
  engine.on('read screen', () => {
    if (!isAsked) player.draw(1)
    const screen = player.read()
    engine.send('screen', screen satisfies ToEngine['screen'], [screen.pixels.buffer])
  })
  const takeTapes = (): void => {
    for (let tape = turns.next(); tape; tape = turns.next()) {
      const begun = performance.now()
      if (tape.time?.isRehearsal) {
        Object.assign(player, graphics.next(tried ?? chosen, begun))
        player.rehearse(tape, isAsked)
        taken++
        rehearse()
        continue
      }
      player.take(tape)
      keep(times.takes, performance.now() - begun)
      keep(times.megabytes, (tape.bytes + 4 * tape.count) / 1e6)
      if (tape.time === null) continue
      isCalm = tape.time.isCalm === true
      taken++
      isNew = true
    }
  }
  link.on<Tick>('tick', ({ time, step }) => {
    const now = performance.now()
    pageBehind = Math.min(pageBehind, now - time)
    // A tick comes when the one before is answered, so this is how soon pictures can follow each other.
    if (wants === 1) between += (Math.min(now - tickedAt, 250) - between) / 30
    tickedAt = now
    if (engineBehind < Infinity) {
      turns.tick(time + pageBehind - engineBehind)
      camera.tick(time + pageBehind - engineBehind)
      takeTapes()
    }
    const what = player.tape?.time
    // Every picture of the screen, or every second, third, so that all stand equally long.
    const every = Math.max(even.turns, everyOf(step, pictures, spared.pictures)), sixty = sixtyOf(step), { enhance, strength } = graphics.next(tried ?? chosen, now)
    const isDue = what && (!isSettled || player.enhance !== enhance || player.strength !== strength || player.larger?.hasWork || isComing)
    if (!isAsked) {
      // The crate has to know who is in sight and how much of the better graphics is on, or no sand lies on what stands, and no powder hangs behind who drives.
      if (isDue && !player.isRehearsing) {
        Object.assign(player, { enhance, strength })
        player.skip()
      }
      graphics.rest()
      shown(every)
    } else if (!isDue || player.isRehearsing && now < nextLoading) graphics.rest()
    else if (isPictureDue(now, lastDrawn, isCalm ? Math.max(every, everyOf(step, CALM, Infinity)) : every, step)) {
      lastDrawn = now
      Object.assign(player, { enhance, strength })
      const { view } = player, sight = what.isCameraTold && view ? camera.see(view) : null
      if (!what.isAtOnce && isOther) (even.begin(), graphics.begin())
      isOther = what.isAtOnce
      graphics.draw(() => player.draw(turns.phase, sight), Math.max(every, sixty) * step, every < sixty, player.larger?.isMaking, isCalm)
      isSettled = turns.isSettled && camera.isSettled
      isComing = (player.larger?.waiting ?? 0) + (player.crate?.waiting ?? 0) > 0
      const took = performance.now() - now
      nextLoading = now + took + Math.min(LOADING_SHARE * took, LONGEST_LOADING)
      keep(times.pictures, took)
      keep(times.draws, player.counts.draws)
      drawn++
      shown(every)
      isDrawn = !player.isRehearsing && !what.isAtOnce && !isCalm
    }
    work += performance.now() - now
    if (isDrawn) even.took({ worker: work, card: graphics.took, isLate: (graphics.waited ?? 0) > (every + 0.5) * step }, step, now, player.larger?.isMaking)
    if (isDrawn || !isDue) work = 0
    isDrawn = false
    wants = !isDue && now - heard > STILL ? everyOf(step, ASKED, Infinity) : isCalm ? everyOf(step, CALM, Infinity) : 1
    link.send('ticked', wants)
  })
  if (DEVELOPMENT) Object.assign(self, { turns, choose: (most: number | null) => void (tried = most === null ? null : { ...chosen, most, isFixed: true, borne: null }), times, player, card: idle, count, isSettled: () => isAsked ? isSettled : turns.isSettled && camera.isSettled, asks: (is: boolean) => (isAsked = is, drawn), clock: () => ({ engineBehind, pageBehind, behind: turns.behind, camera: camera.behind, phase: turns.phase, between }), even })

  // The engine waits for this letter, and the page's ticks do not.
  void Promise.resolve(crate).then(module => {
    if (module) player.crate = new CratePlayer(player.d3d.gl, module, error => {
      player.isHeld = true
      player.larger?.dropSkins()
      engine.send('broken', String(error instanceof Error ? error.stack : error))
    })
  }).catch(console.warn).then(() => engine.send('card', { ...card, hasCrate: player.crate !== null }))
})

function describe({ d3d }: Player, canvas: OffscreenCanvas): Omit<Card, 'hasCrate'> {
  const caps = new D3DCAPS8(), name = graphicsOf(canvas)
  d3d.GetDeviceCaps(0, 1, caps)
  return { caps: { ...caps }, name, isProcessor: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) }
}
