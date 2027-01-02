// What a film does within the two workers of a page (tools/film.ts). Each function is sent there as it stands here, so it uses nothing else of this file.

import type { View } from './way.ts'

type EngineType = typeof import('../../src/engine/all.ts')
declare const Engine: EngineType
declare const rust: import('../../src/rust/logic.ts').RustLogic

/** An order to the loudspeakers, and when the engine gave it: seconds of the game since the film took the clock */
export interface Heard { at: number; orders: import('../../src/browser/miles-orders.ts').Orders }

interface Film {
  /** One more step of the game, seen from there. `isBlind`: nobody sees it, and there is no tape of it. */
  step(view: View, isBlind?: boolean): void
  /** Since the last time */
  heard(): Heard[]
  usualDown: number
}
declare const film: Film
export function stepFilm({ view, blind }: { view: View; blind: number }): void {
  for (let i = 0; i < blind; i++) film.step(view, true)
  if (blind === 0) film.step(view)
}

/**
 * In the engine's worker, whose game is held: from now on only the film says when a frame runs, all clocks go by that, and the picture shows the world alone, whoever's side it is.
 * `seed`: the same smoke and the same sparks each time. `colours`: of each place, or null for its own.
 */
export function beginFilm({ seed, colours }: { seed: number; colours: (number | null)[] }): number {
  const { Clock, Comfort, Coord3D, D3D8, Drawable, FramePacer, G, RandomValue, Vector3 } = Engine
  let time = Math.ceil(performance.now())
  const begun = time
  Object.defineProperty(performance, 'now', { value: () => time })
  Object.assign(Clock, { timeGetTime: () => time >>> 0, QueryPerformanceCounter: () => time })

  // A frame of the logic and its picture in turns, and none left out because pictures come slowly.
  Object.assign(FramePacer.prototype, { isLogicFirst: () => false, movesCamera: () => false })
  Object.assign(G.TheFramePacer!, { m_isElsewhere: false, m_between: false })
  Object.assign(G.TheWritableGlobalData!, { m_enableDynamicLOD: false, m_maxParticleCount: 20000, m_useFpsLimit: false })
  Comfort.m_edgeScroll = false
  // A game begins when the card says that it is ready, and no word comes in while one step follows the other. Each picture of a film waits for the card itself.
  D3D8.Rehearse = null

  // Nothing flat in front of the world
  const nothing = (): void => {}
  Object.assign(G.TheInGameUI!, { DRAW: nothing, draw: nothing, addFloatingText: nothing, message: nothing })
  Object.assign(G.TheMouse!, { DRAW: nothing, draw: nothing })
  Object.assign(Drawable.prototype, { drawIconUI: nothing, drawUIText: nothing })
  G.TheWindowManager!.winRepaint = nothing
  G.TheAudio!.setOn(false, 1)

  const players = G.ThePlayerList!, { newGame } = players
  players.newGame = () => {
    newGame.call(players)
    for (const [at, colour] of colours.entries()) {
      const player = colour === null ? null : players.findPlayerWithNameKey(Engine.NAMEKEY(`player${at}`))
      if (player) player.m_color = player.m_nightColor = colour! | 0xff << 24
    }
  }

  const view = G.TheTacticalView as import('../../src/engine/all.ts').W3DView, eye = new Vector3(), target = new Vector3(), place = new Coord3D()
  const usual = G.TheWritableGlobalData!.m_maxCameraHeight, usualDown = G.TheWritableGlobalData!.m_cameraPitch
  let now: View = { x: 0, y: 0, high: 1, turn: 0, down: usualDown }, ground = 0
  /** The ground below the middle of the picture, and some way around it: the camera does not follow each hump. */
  const groundAt = (x: number, y: number): number => {
    let sum = 0
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) sum += G.TheTerrainLogic!.getGroundHeight(x + 40 * i, y + 40 * j)
    return sum / 81
  }
  view.buildCameraTransform = transform => {
    const down = (now.down * Math.PI) / 180, turn = (now.turn * Math.PI) / 180, high = now.high * usual, back = high / Math.tan(down)
    target.Set(now.x, now.y, ground)
    eye.Set(now.x + back * Math.sin(turn), now.y - back * Math.cos(turn), ground + high)
    transform.Make_Identity()
    transform.Look_At(eye, target, 0)
  }
  Object.assign(view, { m_okToAdjustHeight: false, calcCameraConstraints: nothing, shake: nothing, Add_Camera_Shake: nothing, m_zoom: 1.2, m_cameraConstraintValid: true })
  Object.assign(view.m_cameraConstraint.lo, { x: -1e6, y: -1e6 })
  Object.assign(view.m_cameraConstraint.hi, { x: 1e6, y: 1e6 })

  // What would go to the loudspeakers the film keeps.
  let kept: Heard[] = []
  const post = self.postMessage.bind(self) as (message: unknown, transfer: Transferable[]) => void
  self.postMessage = ((message: [string, never], transfer: Transferable[]) => {
    if (message[0] === 'miles') kept.push({ at: (time - begun) / 1000, orders: message[1] })
    else post(message, transfer)
  }) as typeof self.postMessage

  RandomValue.theGameClientSeed.forEach((_, i, all) => void (all[i] = seed + i))
  const { DRAW } = G.TheDisplay!
  const it: Film = {
    usualDown,
    step(next, isBlind = false) {
      now = next
      G.TheDisplay!.DRAW = isBlind ? nothing : DRAW
      ground = groundAt(now.x, now.y)
      time += 1000 / 30
      place.set_Real_Real_Real(now.x, now.y, ground)
      view.setPosition(place)
      view.m_cameraConstraintValid = true
      view.setCameraTransform()
      G.TheGameEngine!.update()
    },
    heard() {
      const all = kept
      kept = []
      return all
    },
  }
  Object.assign(self, { film: it })
  return usualDown
}

/** What people ordered in a step of a match, as the page that they played in wrote it down, in hexadecimal */
export interface Ordered { step: number; bytes: string }

/** In the engine's worker: the game goes on from its state behind this step, which lies at this address, and has these orders from there on. */
export async function goOnFilm({ address, step, ordered }: { address: string; step: number; ordered: Ordered[] }): Promise<void> {
  const answer = await fetch(address)
  if (!answer.ok) throw new Error(`${address}: ${answer.status}`)
  rust.goOn(new Uint8Array(await answer.arrayBuffer()))
  // Each step asks once for what the player has ordered here, which is nothing.
  const of = new Map(ordered.map(({ step, bytes }) => [step, Uint8Array.from(bytes.match(/../g) ?? [], byte => parseInt(byte, 16))]))
  let next = step
  Object.assign(rust, { ordersOf: () => of.get(next++) ?? new Uint8Array() })
  // The first step was this engine's.
  const here = Engine.G.TheGameLogic!.getFrame()
  if (Math.abs(here - step) > 2) throw new Error(`the game stands at ${here} and not at ${step}`)
  // A beam out of the sky belongs to nobody but the picture, and nobody takes it away.
  const beams = new Engine.StaticNameKey('LaserUpdate')
  for (let it = Engine.G.TheGameClient!.getDrawableList(), next; it; it = next) {
    next = it.getNextDrawable()
    if (!it.getObject() && it.findClientUpdateModule(beams.key())) Engine.G.TheGameClient!.destroyDrawable(it)
  }
  // The world has the whole picture.
  Engine.HideControlBar(true)
  Engine.G.TheTacticalView!.setHeight(Engine.G.TheDisplay!.getHeight())
}

/** Hands over all that was to be heard, as JSON with the samples in letters. */
export async function hearFilm({ address }: { address: string }): Promise<void> {
  const text = (samples: Int16Array): string => {
    const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)
    let text = ''
    for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
    return btoa(text)
  }
  const answer = await fetch(address, { method: 'POST', body: JSON.stringify(film.heard(), (_, value: unknown) => (value instanceof Int16Array ? text(value) : value)) })
  if (!answer.ok) throw new Error(`${address}: ${answer.status}`)
}

type Painter = typeof globalThis & {
  turns: { coming: import('../../src/browser/d3d8tape.ts').Tape[]; next(): null; tick(now: number): void }
  player: import('../../src/browser/d3d8play.ts').Player
  choose(most: number): void
  shootFilm: { take(): Promise<void>; draw(phase: number, address: string, patience: number): Promise<string[]> }
}

/** In the worker that draws: only the film says what is drawn, with this number of src/rust/enhance.ts. */
export function beginPictures({ enhance }: { enhance: number }): void {
  const { turns, player, choose } = self as unknown as Painter, { take, draw } = Object.getPrototypeOf(player) as Painter['player']
  const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
  choose(enhance)
  Object.assign(player, { enhance, strength: 1, draw() {} })
  const coming = turns.coming
  turns.next = () => null
  const own = OffscreenCanvas.prototype.transferToImageBitmap
  let paper: OffscreenCanvasRenderingContext2D | null = null, bytes: Uint8ClampedArray<ArrayBuffer> | null = null
  const larger = (): boolean => (player.larger?.hasWork ?? false)
  Object.assign(self, {
    shootFilm: {
      /** The tape of the frame that has just run */
      async take() {
        while (!coming.some(tape => tape.time !== null)) await sleep(1)
        for (let tape = coming.shift(); tape; tape = coming.shift()) take.call(player, tape)
      },
      /** `phase` of the way from the tape before the last one. Every texture that the better graphics want is there before: a film waits for it, for so many seconds at most. Says which are missing: the checksum of the file, and how large it is. */
      async draw(phase: number, address: string, patience: number) {
        // Our own pictures are only packed there, and look the same before.
        type Wanted = { width: number; height: number; square: object | null; order: { sum: readonly [number, number]; scale: number; kind: number } }
        const wanted = (): Wanted[] => [...(player.larger as unknown as { wanted: Map<number, Wanted> } | null)?.wanted.values() ?? []].filter(({ square, order }) => square !== null || order.scale > 1)
        const waiting = (): number => wanted().length + (player.crate?.waiting ?? 0)
        const show = (): void => {
          OffscreenCanvas.prototype.transferToImageBitmap = function () {
            const picture = own.call(this)
            paper ??= new OffscreenCanvas(picture.width, picture.height).getContext('2d', { willReadFrequently: true })!
            paper.drawImage(picture, 0, 0)
            bytes = paper.getImageData(0, 0, picture.width, picture.height).data as Uint8ClampedArray<ArrayBuffer>
            return picture
          }
          Object.assign(player, { enhance, strength: 1 })
          draw.call(player, phase)
          OffscreenCanvas.prototype.transferToImageBitmap = own
        }
        const work = (): void => (player.device as import('../../src/browser/d3d8.ts').Device).lendCard(() => { for (let i = 0; i < 100 && larger(); i++) player.larger!.work() })
        // What a picture shows for the first time it asks for, and only the next one has it. Of what the crate waits for it takes a little in with each picture: so it is drawn again also while something else has not come yet.
        const AGAIN = 3000
        for (const end = performance.now() + 1000 * patience; ;) {
          show()
          const now = performance.now()
          if ((waiting() === 0 && !larger()) || now > end) break
          do {
            if (larger()) work()
            await sleep(5)
          } while ((wanted().length > 0 || larger()) && performance.now() < Math.min(now + AGAIN, end))
        }
        const answer = await fetch(address, { method: 'POST', body: bytes! })
        if (!answer.ok) throw new Error(`${address}: ${answer.status}`)
        const missing = wanted().map(({ width, height, order: { sum: [low, high], scale, kind } }) => `${(high >>> 0).toString(16).padStart(8, '0')}${(low >>> 0).toString(16).padStart(8, '0')} ${width}x${height} times ${scale}, kind ${kind}`)
        return [...missing, ...Array.from({ length: player.crate?.waiting ?? 0 }, () => 'of the crate')]
      },
    },
  })
}

export const drawFilm = ({ phase, address, patience }: { phase: number; address: string; patience: number }): Promise<string[]> => (self as unknown as Painter).shootFilm.draw(phase, address, patience)
