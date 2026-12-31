// The worker that draws: it plays the tapes of the engine's worker (d3d8record.ts), one picture for each tick of the screen, and never holds the engine up. docs/two-threads.md

import { IdleCard } from '../../../tools/idlecard.ts'
import { D3DCAPS8 } from '../../engine/d3d8.ts'
import { graphicsOf } from '../d3d8.ts'
import { CratePlayer } from '../crateplay.ts'
import { Player } from '../d3d8play.ts'
import type { Card, Tape, ToEngine } from '../d3d8tape.ts'
import { linkTo } from '../link.ts'
import { type Chosen, Graphics } from './graphics.ts'
import type { Tick } from './worker.ts'

export interface Canvas { port: MessagePort; width: number; height: number; isCardIdle: boolean }

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
/** The crate rust/draw, or null when the page was built without it. */
declare const CRATE: string | null

const crate = CRATE === null ? null : fetch(new URL(CRATE, self.location.href)).then(answer => answer.arrayBuffer()).then(bytes => WebAssembly.compile(bytes)).catch(error => (console.warn(error), null))

const link = linkTo(self as unknown as Worker)
const failed = (error: unknown): void => link.send('failed', error instanceof Error ? `${error.message}\n\n${error.stack}` : String(error))
self.addEventListener('error', event => failed(event.error ?? event.message))
self.addEventListener('unhandledrejection', event => failed(event.reason))

const KEPT = 600
/** Of the last pictures and tapes: milliseconds of a picture, until the card had drawn it, of taking a tape in, megabytes of a tape, draws. */
const times = { pictures: [] as number[], card: [] as number[], takes: [] as number[], megabytes: [] as number[], draws: [] as number[] }
const keep = (list: number[], value: number): void => { if (list.push(value) > KEPT) list.shift() }

/** A second, as the player has chosen. */
let pictures = 60
link.on<number>('pictures', wanted => void (pictures = wanted))

let chosen: Chosen = { most: 0, isFixed: false, borne: null }
link.on<Chosen>('graphics', wanted => void (chosen = wanted))

/** So much of what it is too early or too late is made up for in each second, in seconds. */
const PULL = 4

link.on<Canvas>('canvas', ({ port, width, height, isCardIdle }) => {
  const canvas = new OffscreenCanvas(width, height)
  const idle = DEVELOPMENT && isCardIdle ? new IdleCard() : null
  if (idle) Object.assign(canvas, { getContext: () => idle.gl })
  const engine = linkTo(port)
  port.start()
  const present = (): void => {
    if (idle) return idle.present()
    const picture = canvas.transferToImageBitmap()
    link.send('picture', picture, [picture])
  }
  let player: Player
  try {
    player = new Player({ canvas, present, lost: isLost => {
      if (isLost) graphics.lost()
      engine.send('lost', isLost)
    }, desktop: { Width: width, Height: height } }, used => engine.send('returned', used satisfies ToEngine['returned'], [used.words, ...used.pieces]))
  } catch (error) {
    console.warn(error)
    return engine.send('card', null)
  }
  const card = describe(player, canvas), graphics = new Graphics(player.d3d.gl, card, borne => link.send('borne', borne), DEVELOPMENT ? milliseconds => keep(times.card, milliseconds) : null)

  /** From the clock of the engine's worker to this one: the tape that came the soonest says it best. */
  let ahead = Infinity
  /** The time of the newest tape and of the one before it, by this worker's clock. */
  let at = 0, before = 0
  /** So long behind its time a tape is shown whole, so that the next one is there by then. */
  let behind = 1000 / 30
  /** How late tapes come, the latest of the last second or so. */
  let late = 0
  let isSettled = true, isNew = false, taken = 0, lastTick = 0, ticks = 0, shownAt = 0, between = 1000 / 60
  engine.on<Tape>('tape', tape => {
    const now = performance.now()
    player.take(tape)
    keep(times.takes, performance.now() - now)
    keep(times.megabytes, (tape.bytes + 4 * tape.count) / 1e6)
    if (tape.time === null) return
    taken++
    ahead = Math.min(ahead, now - tape.sent)
    before = at
    at = tape.time.at + ahead
    late = Math.max(now - at, late - (at - before) / 1000 * late)
    isSettled = false
    isNew = true
  })
  link.on<Tick>('tick', ({ step }) => {
    const now = performance.now(), passed = lastTick > 0 ? Math.min(now - lastTick, 100) : step
    lastTick = now
    const { time } = player.tape ?? {}
    // Every picture of the screen, or every second, third, so that all stand equally long.
    const every = Math.max(1, Math.floor(1000 / step / (pictures * 0.9))), { enhance, strength } = graphics.next(chosen, now)
    if (time && (!isSettled || player.enhance !== enhance || player.strength !== strength) && ++ticks % every === 0) {
      const gap = Math.max(1, Math.min(at - before, 250))
      const wanted = time.beyond > 0 ? 0.6 * time.step : Math.min(gap + late, 400)
      behind += (wanted - behind) * Math.min(1, PULL * passed / 1000)
      const phase = Math.max(0, Math.min(1 + (now - behind - at) / gap, 1 + time.beyond * time.step / gap))
      Object.assign(player, { enhance, strength })
      graphics.draw(() => player.draw(phase), every * step)
      isSettled = phase >= 1 && time.beyond === 0 || now > at + 1000
      keep(times.pictures, performance.now() - now)
      keep(times.draws, player.counts.draws)
      between += (now - shownAt - between) / 30
      shownAt = now
      if (isNew) engine.send('shown', { pictures: taken, every: between } satisfies ToEngine['shown'])
      isNew = false
    }
    link.send('ticked')
  })
  if (DEVELOPMENT) Object.assign(self, { times, player, card: idle, isSettled: () => isSettled, clock: () => ({ ahead, at, before, behind, late, between }) })

  // The engine waits for this letter, and the page's ticks do not.
  void Promise.resolve(crate).then(module => {
    if (module) player.crate = new CratePlayer(player.d3d.gl, module)
  }).catch(console.warn).then(() => engine.send('card', { ...card, hasCrate: player.crate !== null }))
})

function describe({ d3d }: Player, canvas: OffscreenCanvas): Omit<Card, 'hasCrate'> {
  const caps = new D3DCAPS8(), name = graphicsOf(canvas)
  d3d.GetDeviceCaps(0, 1, caps)
  return { caps: { ...caps }, name, isProcessor: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) }
}
