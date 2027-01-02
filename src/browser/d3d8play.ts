// Plays the tapes of d3d8record.ts on the real device, each as often as the screen wants. What moves is drawn on its way from the tape before to the newest one: the camera, and all that has a number.

import {
  D3DCLEAR_TARGET, D3DDEVTYPE_HAL, D3DDISPLAYMODE, D3DFMT_A8R8G8B8, D3DLOCK_READONLY, D3DBOX, D3DCUBEMAP_FACE_POSITIVE_X, D3DLIGHT8, D3DLOCKED_BOX, D3DLOCKED_RECT, D3DMATERIAL8, D3DPOINTER, D3DPRESENT_PARAMETERS, D3DRECT, D3DTSS_TCI_CAMERASPACEPOSITION, D3DTSS_TEXCOORDINDEX, D3DTS_TEXTURE0,
  D3DRS_STENCILMASK, D3DTS_PROJECTION, D3DTS_TEXTURE2, D3DTS_VIEW, D3DTS_WORLD, D3DVIEWPORT8, type IDirect3DBaseTexture8, type IDirect3DCubeTexture8, type IDirect3DDevice8, type IDirect3DIndexBuffer8, type IDirect3DSurface8, type IDirect3DTexture8,
  type IDirect3DVertexBuffer8, type IDirect3DVolumeTexture8, D3DGAMMARAMP, POINT, RECT,
} from '../engine/d3d8.ts'
import { formatInfo } from '../engine/d3dformat.ts'
import { giveBack } from '../engine/giveback.ts'
import { ref } from '../engine/ref.ts'
import type { Errand } from '../net/errands.ts'
import { type Device, Direct3D8, type Screen } from './d3d8.ts'
import { makeLayers, type Texture, VertexBuffer } from './d3d8resources.ts'
import type { Cut } from './cuts.ts'
import { Kind, Larger, type LargerWorkers, picturesOf } from './larger.ts'
import { OP, type Tape, TELL, type ToEngine } from './d3d8tape.ts'
import { programsSoFar } from './newprograms.ts'
import type { Beside } from './ownmodels.ts'
import { Places } from './places.ts'

/** `View` of rust/draw/src/scene.rs */
export const VIEW_WORDS = 36
/** The crate rust/draw, on the same card: crateplay.ts. */
export interface CrateHere {
  /** What its functions take, from the tape. */
  take(what: number, number: number, bytes: Uint8Array): void
  /** A picture that is on the card, with WebGL's filters and what is beyond its edges. */
  addTexture(number: number, texture: WebGLTexture, layers: number, filters: Iterable<number>): void
  /** What stands out of this picture: rust/draw/src/enhance_relief.rs */
  setRelief(number: number, relief: Uint8Array): void
  onBound: ((texture: WebGLTexture | null) => void) | null
  /** Packs its own pictures: larger.ts */
  beside: Beside | null
  /** What it draws now nobody will see: `rehearse`. */
  isUnseen: boolean
  /** How many pictures it still waits for. Until they are there the game's own are shown. */
  readonly waiting: number
  /** What it may fetch now beside a match: src/net/errands.ts */
  errand: Errand
  /** Puts one texture in the place of another that it has. */
  swapTexture(from: WebGLTexture, to: WebGLTexture): void
  /** `View` of scene.rs, whose numbers are the same for each stage of a picture as long as the camera stands. `kept`: the bits of the stencil buffer that are not for shadows. */
  draw(stage: number, view: Float32Array, enhance: number, strength: number, kept: number): void
  /** A part of the ground or what stands on it: `Turn` of ground.rs and the numbers behind it. The rest is set. */
  drawGround(part: number, turn: Float32Array, numbers: Float32Array, phase: number, enhance: number, strength: number): void
  /** Has the programs built that this needs, and says how many are still to come. */
  prepare(enhance: number): number
  /** As if this picture were drawn: who is in it, how much of the better graphics is on, and one more of the things that come picture by picture. */
  skip(view: Float32Array, enhance: number, strength: number): void
  /** Before a picture begins: the tracks of vehicles, for the ground to be pressed in there. */
  pressTracks(view: Float32Array, enhance: number, strength: number): void
  /** What lies on roads: they are drawn, and the marks of blasts, which come over it, are not. */
  layOnRoads(view: Float32Array, enhance: number): void
  /** What vehicles leave on roads and bridges. False: with these steps the original's tracks are to be seen. */
  drawTracks(view: Float32Array, enhance: number): boolean
  /** With these steps a model of ours stands in the place of this one. */
  shows(model: number, enhance: number, strength: number): boolean
  /** The better light has the world drawn into a framebuffer of its own until it is done. Null: with these steps it does not. */
  open(width: number, height: number, enhance: number, strength: number): WebGLFramebuffer | null
  /** It darkens what lies in a shadow, `mask` of the stencil buffer, and what others stand close to. From then on the world is drawn into this framebuffer. */
  darken(view: Float32Array, color: number, mask: number): WebGLFramebuffer | null
  /** What clear air leaves of the light on roads and rain of their colour, red, green and blue; or what the dark edge has of a white sign on snow. Null: all of it, and no edge. */
  air(enhance: number, isSign: boolean): readonly number[] | null
  /** The surface of water comes next, for its depth alone. */
  beginWater(): void
  /** Water has been drawn, with its depth and with marks in the stencil buffer: it mirrors what stands around it. */
  endWater(view: Float32Array): void
  /** The world comes into the picture itself. */
  close(picture: WebGLFramebuffer): void
}

const stencilMask = ref(0)
/** So much is left of the original's mark of a blast where the ground has a hole of ours: a veil of soot, also on a road, which has none. */
const SOOT = 0.3
/** So far above a white sign on the ground its dark edge lies, in units of the map: from where one plays it is a line beside each of its own. */
const ABOVE = 0.9

/** What goes farther from one tape to the next was put there and did not move. */
const LEAP = 60

type Matrix = Float32Array
/** The camera's matrix is for row vectors: v' = v * M. This is what leads back. */
function inverse(m: Matrix, out: Matrix): Matrix {
  const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!
  const x = e * i - f * h, y = f * g - d * i, z = d * h - e * g, k = 1 / (a * x + b * y + c * z)
  out[0] = x * k; out[1] = (h * c - i * b) * k; out[2] = (b * f - c * e) * k; out[3] = 0
  out[4] = y * k; out[5] = (i * a - g * c) * k; out[6] = (c * d - a * f) * k; out[7] = 0
  out[8] = z * k; out[9] = (g * b - h * a) * k; out[10] = (a * e - b * d) * k; out[11] = 0
  const p = m[12]!, q = m[13]!, r = m[14]!
  for (let n = 0; n < 3; n++) out[12 + n] = -(p * out[n]! + q * out[4 + n]! + r * out[8 + n]!)
  out[15] = 1
  return out
}
function multiply(a: Matrix, b: Matrix, out: Matrix): Matrix {
  for (let i = 0; i < 16; i += 4) {
    const x = a[i]!, y = a[i + 1]!, z = a[i + 2]!, w = a[i + 3]!
    for (let k = 0; k < 4; k++) out[i + k] = x * b[k]! + y * b[4 + k]! + z * b[8 + k]! + w * b[12 + k]!
  }
  return out
}

const IDENTITY = Float32Array.from({ length: 16 }, (_, i) => i % 5 === 0 ? 1 : 0)
/** Are these two matrices the same? 0 is none, but for IDENTITY. */
function isSame(a: Matrix, from: number, b: Matrix, to: number): boolean {
  if (from === 0 || to === 0 && b !== IDENTITY) return false
  for (let i = 0; i < 16; i++) if (a[from + i] !== b[to + i]) return false
  return true
}

/** A tape with what a first look at it has found. */
class Reel {
  readonly tape: Tape
  readonly w: Int32Array
  readonly f: Float32Array
  readonly pieces: D3DPOINTER[]
  /** Where the matrix of the camera stands that sees most. 0 is none. */
  view = 0
  projection = 0
  /** And where it says which part of the screen that camera has: the control bar lies below it */
  port = 0
  /** Milliseconds of the game's clock for what moves by itself in its world */
  clock = 0
  isPlayed = false
  /** It says when its world is done. */
  hasWorld = false
  /** There are tracks of vehicles in it, if only the original's. */
  hasTracks = false
  /** What is written of the surfaces of its water, and how the second picture lies on them: where these commands stand */
  readonly waves: number[] = []
  readonly freed: number[] = []
  constructor(tape: Tape) {
    this.tape = tape
    this.w = new Int32Array(tape.words)
    this.f = new Float32Array(tape.words)
    this.pieces = tape.pieces.map(memory => {
      const pointer = new D3DPOINTER()
      pointer.u8 = new Uint8Array(memory)
      pointer.u16 = new Uint16Array(memory)
      pointer.u32 = new Uint32Array(memory)
      pointer.f32 = new Float32Array(memory)
      return pointer
    })
  }
}

/** Words of a vertex of water (XYZ, normal, colour, two places in its pictures), and from which one on these places stand. A place that goes farther than this from tape to tape did not flow there. */
const WATER_WORDS = 11, FLOWS = 7, FLOWN = 0.25

/** Into which textures a tape draws, and which of them it wipes before it draws there or looks at them: so nobody needs what was in them. */
function targetsOf({ w, tape: { count } }: Reel): { drawn: Set<number>; wiped: Set<number> } {
  const drawn = new Set<number>(), wiped = new Set<number>(), looked = new Set<number>(), stages = [0, 0, 0, 0, 0, 0, 0, 0]
  let target = 0, surface = 0
  for (let next = 0; next < count;) {
    const word = w[next]!, at = next + 1
    next += word >>> 8
    switch (word & 255) {
      case OP.TARGET:
        target = w[at]!
        surface = w[at + 1]!
        break
      case OP.SETTEXTURE: stages[w[at]!] = w[at + 1]!; break
      case OP.COPY:
        looked.add(w[at]!)
        drawn.add(w[at + 2]!)
        break
      case OP.CLEAR:
        if (surface === 0 && w[at]! & D3DCLEAR_TARGET && w[at + 4] === 0 && !drawn.has(target) && !looked.has(target)) wiped.add(target)
        drawn.add(target)
        break
      case OP.WORLD: case OP.GROUND: case OP.DRAW: case OP.DRAWINDEXED: case OP.DRAWUP:
        for (const texture of stages) looked.add(texture)
        drawn.add(target)
        break
    }
    if (surface !== 0) wiped.delete(target) // Only one side or size of it was.
  }
  drawn.delete(0) // the screen
  return { drawn, wiped }
}
/** Is there something in a texture that the next tape needs? */
function leaves(reel: Reel, next: Reel): boolean {
  const { wiped } = targetsOf(next)
  return [...targetsOf(reel).drawn].some(texture => !wiped.has(texture))
}

/** Milliseconds of this thread that a bit of a rehearsal takes at most, but for what cannot be parted. */
const BIT = 8
/** Of a picture that nobody sees so much as is drawn at once: what draws by itself, from one on, until a program has come that the card has never drawn with, or `BIT` has passed. */
class Bit {
  private readonly from: number
  private readonly programs: () => number
  private readonly begun = performance.now()
  private readonly had: number
  /** What has come by, and where the next bit begins. */
  count = 0
  next = 0
  isFull = false
  constructor(from: number, programs: () => number) {
    this.from = from
    this.programs = programs
    this.had = programs()
  }
  takes(): boolean {
    const at = this.count++
    if (at < this.from || this.next > 0) return false
    if (at > this.from && (this.isFull ||= this.programs() !== this.had || performance.now() - this.begun > BIT)) {
      this.next = at
      return false
    }
    return true
  }
}

type Buffer = IDirect3DVertexBuffer8 & IDirect3DIndexBuffer8
interface Picture { texture: IDirect3DBaseTexture8; kind: number; levels: number; format: number }

const pointer = new D3DPOINTER()
const rect = new D3DLOCKED_RECT()
const box = new D3DLOCKED_BOX()
void D3DBOX

export class Player {
  readonly d3d: Direct3D8
  device: IDirect3DDevice8 | null = null
  private readonly buffers: Buffer[] = []
  private readonly pictures: Picture[] = []
  private readonly shaders = new Map<number, number>()
  private back: IDirect3DSurface8 | null = null
  private backDepth: IDirect3DSurface8 | null = null
  private isCreated = false
  private now: Reel | null = null
  private before: Reel | null = null
  private readonly give: (used: ToEngine['returned']) => void
  /** In the newest tape and in the one before. */
  private places = new Places()
  private placesBefore = new Places()
  readonly counts = { draws: 0, moved: 0, movedVertices: 0, written: 0 }
  /** Null: nobody asks it for anything. */
  crate: CrateHere | null = null
  /** The game's pictures, larger. Null where there are none: larger.ts. */
  larger: Larger | null = null
  private readonly largerWorkers: LargerWorkers | null
  /** What of the better graphics is on in the next picture: src/rust/enhance.ts */
  enhance = 0
  /** How much of the highest step of its light is there, from 0 to 1 */
  strength = 1
  /** Textures of the tape that the crate draws with too, by their numbers there. */
  private readonly flat = new Map<number, Texture>()

  constructor(screen: Screen, give: (used: ToEngine['returned']) => void, largerWorkers: LargerWorkers | null = null) {
    this.largerWorkers = largerWorkers
    this.d3d = new Direct3D8(screen)
    this.give = give
  }
  get hasPicture(): boolean { return this.now !== null }
  get tape(): Tape | null { return this.now?.tape ?? null }

  /** Freed in tapes that were no pictures. */
  private readonly owed: number[] = []
  /** The card has lost everything, or the crate has broken: the picture on the screen stays until there is one that the engine has made behind that. */
  isHeld = false
  private isReset = false

  /** What is made and written comes at once, what is drawn when the screen wants it. */
  take(tape: Tape): void {
    const reel = new Reel(tape)
    if (tape.time === null) {
      // What is freed in it may still be in the picture that is shown.
      this.look(reel)
      this.owed.push(...reel.freed)
      reel.freed.length = 0
      return this.leave(reel)
    }
    // Nobody has seen it. What it drew into textures stays, if this one does not begin with wiping them: as it mostly does, for the world is drawn into one first.
    if (this.now && !this.now.isPlayed && leaves(this.now, reel)) this.play(1, true)
    const { places } = this
    this.places = this.placesBefore
    this.placesBefore = places
    this.places.clear()
    if (this.before) this.leave(this.before)
    this.before = this.now
    this.now = reel
    this.look(reel)
    this.waves.clear()
    const was = this.before?.waves ?? []
    if (was.length === reel.waves.length) reel.waves.forEach((at, i) => { if (this.before!.w[was[i]! - 1] === reel.w[at - 1]) this.waves.set(at, was[i]!) })
    reel.freed.push(...this.owed)
    this.owed.length = 0
    if (this.isReset) this.isHeld = this.isReset = false
  }
  /** For each of the waves of this tape the same one in the tape before */
  private readonly waves = new Map<number, number>()
  /** Where the place of a picture on water is on its way, and not where the tape has it */
  private flow(at: number, to: Float32Array, o: number, phase: number): void {
    const was = this.waves.get(at), { before, now } = this
    if (was === undefined || phase >= 1) return
    const size = now!.w[at + 2]!, from = before!.pieces[before!.w[was + 3]!]!.f32.subarray(before!.w[was + 4]! >> 2)
    if (before!.w[was + 2] !== size || size % (4 * WATER_WORDS) !== 0) return
    for (let i = 0; i < size >> 2; i += WATER_WORDS) {
      for (let k = i + FLOWS; k < i + WATER_WORDS; k++) {
        const way = to[o + k]! - from[k]!
        if (Math.abs(way) < FLOWN) to[o + k] = to[o + k]! - way * (1 - phase)
      }
    }
  }
  /** The same for a picture that lies on it as the camera sees it: how far it has gone in the world, for column `k`. */
  private drift(at: number, k: number, phase: number): number {
    const was = this.waves.get(at), { before, now } = this
    if (was === undefined || phase >= 1 || !before!.view || !now!.view) return 0
    const place = ({ f, view }: Reel, at: number): number => f[view + 12]! * f[at + 1 + k]! + f[view + 13]! * f[at + 5 + k]! + f[view + 14]! * f[at + 9 + k]! + f[at + 13 + k]!
    const way = place(now!, at) - place(before!, was)
    return Math.abs(way) < FLOWN ? way * (phase - 1) : 0
  }
  private leave(reel: Reel): void {
    if (this.rehearsed && this.rehearsed.reel !== reel) this.rehearsed.reel.freed.push(...reel.freed.splice(0)) // That one may still need it.
    for (const number of reel.freed) {
      ;(this.buffers[number] ?? this.pictures[number]?.texture)?.Release()
      delete this.buffers[number]
      delete this.pictures[number]
    }
    const { words, pieces, time } = reel.tape
    if (time) return this.give({ words, pieces })
    // Of a map that loads: the engine is in the middle of it, hears nobody, and would find them only behind it.
    for (const memory of [words, ...pieces]) giveBack(memory)
  }

  /** The loading screen stands until the next picture comes, and is drawn again until then: what this one has freed may be in it. */
  private leaveUnseen(reel: Reel): void {
    this.owed.push(...reel.freed.splice(0))
    this.leave(reel)
  }

  private look(reel: Reel): void {
    const { w, pieces, tape: { count } } = reel
    let view = 0, seen = 0, most = 0, projection = 0, itsProjection = 0, port = 0, itsPort = 0, isWater = false
    const isMost = (): void => {
      if (seen > most) {
        most = seen
        reel.view = view
        reel.projection = itsProjection
        reel.port = itsPort
      }
    }
    for (let next = 0; next < count;) {
      const word = w[next]!, at = next + 1
      next += word >>> 8
      switch (word & 255) {
        case OP.RESET: this.reset(w, at); break
        case OP.VERTEXBUFFER: case OP.INDEXBUFFER: {
          const made = ref<Buffer | null>(null)
          if ((word & 255) === OP.VERTEXBUFFER) this.device!.CreateVertexBuffer(w[at + 1]!, w[at + 2]!, w[at + 3]!, w[at + 4]!, made as never)
          else this.device!.CreateIndexBuffer(w[at + 1]!, w[at + 2]!, w[at + 3]!, w[at + 4]!, made as never)
          this.buffers[w[at]!] = made.value!
          break
        }
        case OP.TEXTURE: {
          const made = ref<IDirect3DBaseTexture8 | null>(null), device = this.device!
          const kind = w[at + 1]!, width = w[at + 2]!, height = w[at + 3]!, depth = w[at + 4]!, levels = w[at + 5]!, usage = w[at + 6]!, format = w[at + 7]!, pool = w[at + 8]!
          if (kind === 1) device.CreateTexture(width, height, levels, usage, format, pool, made as never)
          else if (kind === 2) device.CreateCubeTexture(width, levels, usage, format, pool, made as never)
          else device.CreateVolumeTexture(width, height, depth, levels, usage, format, pool, made as never)
          this.pictures[w[at]!] = { texture: made.value!, kind, levels, format }
          break
        }
        case OP.FREE: reel.freed.push(w[at]!); break
        case OP.WRITE: {
          const size = w[at + 2]!, from = w[at + 4]!
          this.buffers[w[at]!]!.Lock(w[at + 1]!, size, pointer, 0)
          pointer.u8.set(pieces[w[at + 3]!]!.u8.subarray(from, from + size), pointer.offset)
          break
        }
        case OP.PIXELS: this.pixels(w, at, pieces); break
        case OP.SHOWS: {
          const texture = this.pictures[w[at]!]!.texture as unknown as Texture, sum: [number, number] = [w[at + 1]! >>> 0, w[at + 2]! >>> 0]
          const cuts = Array.from({ length: w[at + 4]! }, (_, i) => w.subarray(at + 5 + 4 * i, at + 9 + 4 * i)).map(([left, top, right, bottom]): Cut => [left!, top!, right! - left!, bottom! - top!])
          texture.source = { sum, colour: w[at + 3]!, cuts, wanted: null, larger: null }
          this.larger?.expect(texture.source, texture)
          break
        }
        case OP.PIECES: {
          const texture = this.pictures[w[at]!]!.texture as unknown as Texture
          const pieces = Array.from({ length: w[at + 1]! }, (_, i) => w.subarray(at + 2 + 5 * i, at + 7 + 5 * i)).map(([low, high, x, y, size]) => ({ sum: [low! >>> 0, high! >>> 0] as [number, number], x: x!, y: y!, size: size! }))
          texture.source = { sum: [0, 0], colour: 0, pieces, wanted: null, larger: null }
          this.larger?.expect(texture.source, texture)
          break
        }
        case OP.PRELOAD: this.pictures[w[at]!]!.texture.PreLoad(); break
        case OP.SETLOD: this.pictures[w[at]!]!.texture.SetLOD(w[at + 1]!); break
        case OP.SHADER: {
          const handle = ref(0), from = at + 3, middle = from + w[at + 1]!
          this.device!.CreateVertexShader(new Uint32Array(w.slice(from, middle)), new Uint32Array(w.slice(middle, middle + w[at + 2]!)), handle, 0)
          this.shaders.set(w[at]!, handle.value)
          break
        }
        case OP.PIXELSHADER: {
          const handle = ref(0)
          this.device!.CreatePixelShader(new Uint32Array(w.slice(at + 2, at + 2 + w[at + 1]!)), handle)
          this.shaders.set(w[at]!, handle.value)
          break
        }
        case OP.GAMMA: {
          const ramp = new D3DGAMMARAMP()
          ramp.red.set(w.subarray(at, at + 256))
          ramp.green.set(w.subarray(at + 256, at + 512))
          ramp.blue.set(w.subarray(at + 512, at + 768))
          this.device!.SetGammaRamp(0, ramp)
          break
        }
        case OP.CRATE: {
          const from = w[at + 4]!
          if (w[at] === TELL.RESTART) {
            this.larger?.dropSkins()
            this.larger?.hold(true) // Until the next picture that is none of a loading screen
            this.flat.clear()
          }
          this.crate?.take(w[at]!, w[at + 1]!, pieces[w[at + 3]!]!.u8.subarray(from, from + w[at + 2]!))
          ;(this.device as Device | null)?.forgetBindings()
          break
        }
        case OP.SKIN: {
          const isFlat = w[at + 5] === 1, textures = Array.from(w.subarray(at + 7, at + 7 + w[at + 6]!), number => this.pictures[number]!.texture as unknown as Texture)
          const { larger } = this, own = isFlat ? textures[0]!.ready() : makeLayers(textures), filters = w.subarray(at + 1, at + 5)
          larger?.dropSkin(w[at]!)
          this.crate?.addTexture(w[at]!, own, isFlat ? 0 : textures.length, filters)
          if (!isFlat && larger && this.crate) {
            this.crate.onBound = larger.onBound
            larger.raise = (number, relief) => this.crate?.setRelief(number, relief)
            this.crate.beside = larger
            larger.addSkin(w[at]!, textures, own, filters, w[at + 5] === 2 ? Kind.BODY : Kind.THING)
          }
          if (isFlat) this.flat.set(w[at]!, textures[0]!)
          ;(this.device as Device).forgetBindings()
          break
        }
        case OP.DONE: reel.hasWorld = true; break
        case OP.TRACKS: reel.hasTracks = true; break
        case OP.PLACE: if (reel.tape.time) this.places.add(w[at]!, at + 1); break
        case OP.VIEWPORT: port = at; break
        case OP.WATER: isWater = w[at] === 1; break
        case OP.WRITEDYNAMIC: if (isWater && this.buffers[w[at]!] instanceof VertexBuffer) reel.waves.push(at); break
        case OP.TRANSFORM:
          if (isWater && w[at] === D3DTS_TEXTURE2) reel.waves.push(at)
          if (w[at] === D3DTS_PROJECTION) projection = at + 1
          if (w[at] !== D3DTS_VIEW) break
          isMost()
          view = at + 1
          seen = 0
          break
        case OP.WORLD: case OP.GROUND: case OP.DRAW: case OP.DRAWINDEXED:
          if ((word & 255) === OP.WORLD) reel.clock = reel.f[at + 1]!
          if (seen === 0) [itsProjection, itsPort] = [projection, port]
          // With the crate the world is a few turns, and the windows are more draws than all of it.
          seen += (word & 255) === OP.WORLD || ((word & 255) === OP.GROUND && w[at + 3] === 0) ? 1e6 : 1
          break
      }
    }
    isMost()
  }
  private reset(w: Int32Array, at: number): void {
    this.isReset = true
    const parameters = new D3DPRESENT_PARAMETERS()
    parameters.BackBufferWidth = w[at]!
    parameters.BackBufferHeight = w[at + 1]!
    parameters.BackBufferFormat = w[at + 2]!
    parameters.EnableAutoDepthStencil = w[at + 3]!
    parameters.AutoDepthStencilFormat = w[at + 4]!
    this.back?.Release()
    this.backDepth?.Release()
    if (this.isCreated) this.device!.Reset(parameters)
    else {
      const made = ref<IDirect3DDevice8 | null>(null)
      this.d3d.CreateDevice(0, D3DDEVTYPE_HAL, null, 0, parameters, made)
      this.device = made.value
      if (this.largerWorkers) this.larger = Larger.on((made.value as Device).card, this.largerWorkers, (from, to) => this.crate?.swapTexture(from, to))
      this.isCreated = true
    }
    const surface = ref<IDirect3DSurface8 | null>(null)
    this.device!.GetRenderTarget(surface)
    this.back = surface.value
    surface.value = null
    this.device!.GetDepthStencilSurface(surface)
    this.backDepth = surface.value
  }

  private pixels(w: Int32Array, at: number, pieces: D3DPOINTER[]): void {
    const { texture, kind, levels, format } = this.pictures[w[at]!]!, index = w[at + 1]!
    const left = w[at + 2]!, top = w[at + 3]!, right = w[at + 4]!, bottom = w[at + 5]!, info = formatInfo(format), unit = info.block ? 4 : 1
    const from = pieces[w[at + 6]!]!.u8, bytes = Math.ceil((right - left) / unit) * info.bytes, rows = Math.ceil((bottom - top) / unit)
    let o = w[at + 7]!
    if (kind === 3) {
      ;(texture as IDirect3DVolumeTexture8).LockBox(index, box, null, 0)
      const slices = box.u8.length / box.SlicePitch
      for (let z = 0; z < slices; z++) for (let y = 0; y < rows; y++, o += bytes) box.u8.set(from.subarray(o, o + bytes), z * box.SlicePitch + y * box.RowPitch)
      return
    }
    const area = new RECT(left, top, right, bottom)
    if (kind === 1) (texture as IDirect3DTexture8).LockRect(index, rect, area, 0)
    else (texture as IDirect3DCubeTexture8).LockRect(D3DCUBEMAP_FACE_POSITIVE_X + Math.floor(index / levels), index % levels, rect, area, 0)
    for (let y = 0; y < rows; y++, o += bytes) rect.u8.set(from.subarray(o, o + bytes), rect.offset + y * rect.Pitch)
  }

  private surface(number: number, index: number): IDirect3DSurface8 {
    if (number === 0) return this.back!
    const surface = ref<IDirect3DSurface8 | null>(null)
    ;(this.pictures[number]!.texture as IDirect3DTexture8).GetSurfaceLevel(index, surface)
    surface.value!.Release() // The texture keeps it.
    return surface.value!
  }

  private readonly m = new Float32Array(16)
  private readonly m2 = new Float32Array(16)
  private readonly m3 = new Float32Array(16)
  private readonly camera = new Float32Array(16)
  /** From where the newest camera sees a thing to where the one of this picture sees it. */
  private readonly correction = new Float32Array(16)
  /** The way back: for what stands in the tape as the newest camera sees it, such as particles. */
  private readonly backAgain = new Float32Array(16)
  private readonly material = new D3DMATERIAL8()
  private readonly light = new D3DLIGHT8()
  private readonly viewport = new D3DVIEWPORT8()
  private readonly textureAt = new Int32Array(8)
  private readonly generated = new Uint8Array(8)

  /** The way of a thing in this picture, for column vectors in the world: twelve numbers in `m3`. False when it stands. */
  private way(who: number, phase: number): boolean {
    if (phase === 1 || who === 0 || !this.before) return false
    const to = this.places.get(who), from = this.placesBefore.get(who), a = this.before.f, b = this.now!.f, { m, m2, m3 } = this
    if (to === 0 || from === 0) return false
    let isMoving = false
    for (let i = 0; i < 12; i++) if (a[from + i] !== b[to + i]) isMoving = true
    if (!isMoving) return false
    for (let i = 3; i < 12; i += 4) if (Math.abs(a[from + i]! - b[to + i]!) > LEAP) return false
    // Both as matrices for row vectors, that is the columns.
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const goal = b[to + 4 * r + c]!, start = a[from + 4 * r + c]!
        m[4 * c + r] = goal
        m2[4 * c + r] = start + (goal - start) * phase
      }
    }
    m[3] = m[7] = m[11] = m2[3] = m2[7] = m2[11] = 0
    m[15] = m2[15] = 1
    multiply(inverse(m, m3), m2, this.product)
    m3.set(this.product)
    return true
  }
  private readonly product = new Float32Array(16)
  /** What goes beside a thing on the screen: how far in this picture, as a matrix for it. False when it stays. */
  private beside(who: number, phase: number, isCameraMoving: boolean): boolean {
    const { before, now, m3 } = this, to = this.places.get(who), from = before ? this.placesBefore.get(who) : 0
    if (!now!.view || !now!.projection || to === 0) return false
    const { f } = now!
    let x = f[to + 3]!, y = f[to + 7]!, z = f[to + 11]!
    const at = (camera: Float32Array, first: number, k: number): number => {
      const { projection } = now!, v = (c: number): number => x * camera[first + c]! + y * camera[first + 4 + c]! + z * camera[first + 8 + c]! + camera[first + 12 + c]!
      const vx = v(0), vy = v(1), vz = v(2), p = (c: number): number => vx * f[projection + c]! + vy * f[projection + 4 + c]! + vz * f[projection + 8 + c]! + f[projection + 12 + c]!
      return p(k) / p(3)
    }
    const right = at(f, now!.view, 0), up = at(f, now!.view, 1)
    if (from > 0) {
      const a = before!.f, dx = a[from + 3]! - x, dy = a[from + 7]! - y, dz = a[from + 11]! - z
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) <= LEAP) {
        x += dx * (1 - phase)
        y += dy * (1 - phase)
        z += dz * (1 - phase)
      } else if (!isCameraMoving) return false
    } else if (!isCameraMoving) return false
    const [camera, first] = isCameraMoving ? [this.camera, 0] as const : [f, now!.view] as const
    m3.fill(0)
    m3[0] = m3[5] = m3[10] = m3[15] = 1
    // The engine puts it on a whole point of the screen, and so it goes from point to point here. With parts of one it would tremble beside the thing with each tape.
    const { width, height } = this.device as Device, { w, port } = now!, [wide, high] = port > 0 ? [w[port + 2]!, w[port + 3]!] : [width, height]
    const across = (x: number): number => Math.floor((1 + x) / 2 * wide), down = (y: number): number => Math.floor((1 - y) / 2 * high)
    m3[12] = (across(at(camera, first, 0)) - across(right)) * 2 / width
    m3[13] = (down(up) - down(at(camera, first, 1))) * 2 / height
    return m3[12] !== 0 || m3[13] !== 0
  }

  /** For whoever measures: where one of these things stands in a picture, the rows of its Matrix3D. */
  placeOf(numbers: readonly number[], phase: number): Float32Array | null {
    const { before, now } = this, who = numbers.find(who => this.places.get(who) > 0)
    if (who === undefined) return null
    const to = this.places.get(who), from = this.placesBefore.get(who), row = now!.f.slice(to, to + 12)
    if (before && from > 0) for (let i = 0; i < 12; i++) row[i] = before.f[from + i]! + (row[i]! - before.f[from + i]!) * phase
    return row
  }

  /** The picture that was shown last. */
  read(): ToEngine['screen'] {
    const mode = new D3DDISPLAYMODE(), surface = ref<IDirect3DSurface8 | null>(null)
    this.device!.GetDisplayMode(mode)
    this.device!.CreateImageSurface(mode.Width, mode.Height, D3DFMT_A8R8G8B8, surface)
    this.device!.GetFrontBuffer(surface.value!)
    surface.value!.LockRect(rect, null, D3DLOCK_READONLY)
    const pixels = rect.u8.slice(rect.offset, rect.offset + 4 * mode.Width * mode.Height)
    surface.value!.Release()
    return { width: mode.Width, height: mode.Height, pixels }
  }

  /** The matrix of the camera in the newest tape that sees most, if there is one. */
  get view(): Float32Array | null { return this.now?.view ? this.now.f.subarray(this.now.view, this.now.view + 16) : null }

  /** Draws the newest tape, `phase` of the way from the one before. Above 1 what moves goes on beyond the newest one. The camera goes the same way, but not beyond, if it is not said where it stands. */
  draw(phase: number, camera: Float32Array | null = null): void {
    const { larger } = this
    if (this.isHeld) return
    larger?.setStep(picturesOf(this.enhance))
    larger?.hold(this.tape?.time?.isAtOnce === true)
    this.play(phase, false, camera)
    if (this.isHeld) return
    this.device!.Present(null, null, null, null)
    if (larger?.hasWork) (this.device as Device).lendCard(() => larger.work())
  }

  /** A picture that nobody will see, the first one of a game, and what of it was drawn. */
  private rehearsed: { reel: Reel; from: number } | null = null
  /** While the loading screen stands the card gets all that this needs: here what lasts, and the programs, which are built beside this thread. `rehearseOn` does the rest. */
  rehearse(tape: Tape, isDrawn = true): void {
    const reel = new Reel(tape)
    this.look(reel)
    reel.freed.push(...this.owed.splice(0))
    if (this.isHeld || !isDrawn) return this.leaveUnseen(reel)
    this.rehearsed = { reel, from: 0 }
    this.larger?.setStep(picturesOf(this.enhance))
    const device = this.device as Device, had = programsSoFar()
    device.onlyPrograms = true
    try {
      this.playUnseen(reel, null)
    } finally {
      device.onlyPrograms = false
    }
    this.prepare(this.enhance)
    if (programsSoFar() === had) this.endRehearsal() // The next picture is as good for what is left.
  }
  private endRehearsal(): void {
    const { rehearsed } = this
    this.rehearsed = null
    if (rehearsed) this.leaveUnseen(rehearsed.reel)
  }
  get isRehearsing(): boolean { return this.rehearsed !== null }
  /** How many programs of it are still being built */
  get programsToCome(): number { return this.rehearsed && !this.isHeld ? (this.device as Device).programsToCome + (this.prepare(this.enhance) ? 0 : 1) : 0 }
  /** Draws a bit of it, and says how much is done, from 0 to 1. */
  rehearseOn(): number {
    const { rehearsed } = this
    if (!rehearsed) return 1
    const bit = new Bit(rehearsed.from, () => (this.device as Device).counts.programs)
    if (!this.isHeld) this.playUnseen(rehearsed.reel, bit)
    rehearsed.from = bit.next
    if (bit.next > 0 && !this.isHeld) return bit.next / bit.count
    this.endRehearsal()
    return 1
  }
  private playUnseen(reel: Reel, bit: Bit | null): void {
    const { now, before } = this
    this.now = reel
    this.before = null
    if (this.crate) this.crate.isUnseen = true
    try {
      this.play(1, false, null, bit)
    } finally {
      if (this.crate) this.crate.isUnseen = false
      this.now = now
      this.before = before
    }
  }

  /** For a tool that only waits: the crate learns all that it would from the next picture, and nothing is drawn. Where a processor draws, a picture takes seconds. */
  skip(): void {
    const reel = this.now, { crate, larger } = this
    larger?.hold(reel?.tape.time?.isAtOnce === true)
    if (this.isHeld || !crate || !reel?.view || !this.viewport.Width) return
    larger?.setStep(picturesOf(this.enhance))
    const { f, view, projection, clock } = reel
    ;(this.device as Device).lendCard(() => crate.skip(this.viewOf(f.subarray(view, view + 16), f.subarray(projection, projection + 16), 1, clock), this.enhance, this.strength))
  }

  /** Whether all is there that this needs (src/rust/enhance.ts). What is not is being made, beside the pictures that go on. */
  prepare(enhance: number): boolean {
    let missing = 0
    if (this.crate && this.device) (this.device as Device).lendCard(() => { missing = this.crate!.prepare(enhance) })
    return missing === 0
  }

  private play(phase: number, isUnseen: boolean, told: Float32Array | null = null, bit: Bit | null = null): void {
    const reel = this.now!, device = this.device!, { w, f, pieces, tape: { count } } = reel, { textureAt, generated, counts } = this
    reel.isPlayed = true
    counts.draws = counts.moved = counts.movedVertices = counts.written = 0
    const { before } = this
    // The camera
    let isCameraMoving = false
    if (told && reel.view) {
      for (let i = 0; i < 16; i++) if ((this.camera[i] = told[i]!) !== f[reel.view + i]) isCameraMoving = true
    } else if (phase < 1 && before && before.view && reel.view) {
      let far = 0
      for (let i = 0; i < 16; i++) {
        const from = before.f[before.view + i]!, to = f[reel.view + i]!
        if (from !== to) isCameraMoving = true
        if (i < 12) far = Math.max(far, Math.abs(from - to))
        else if (i < 15 && Math.abs(from - to) > 4 * LEAP) far = 9
        this.camera[i] = from + (to - from) * phase
      }
      if (far > 0.5) isCameraMoving = false // a cut
    }
    if (isCameraMoving) {
      this.m.set(f.subarray(reel.view, reel.view + 16))
      multiply(inverse(this.camera, this.m2), this.m, this.correction)
      multiply(inverse(this.m, this.m2), this.camera, this.backAgain)
    }
    let isMain = false, dirtyTextures = 0, who = 0, isBeside = false, world = 0, isWorldSet = true, isMoved = false, isScreen = true, shade: number[] | null = null
    generated.fill(0)
    let view = 0, projection = 0
    const setView = (): void => {
      const isSeen = isCameraMoving && !isMain && isSame(f, view, IDENTITY, 0) && isSame(f, projection, f, reel.projection)
      device.SetTransform(D3DTS_VIEW, isMain && isCameraMoving ? this.camera : isSeen ? this.backAgain : f.subarray(view, view + 16))
    }
    /** The better light has darkened this world, and leaves out the draw that would do it. */
    let isDarkened = false, isLeftOut = false
    /** The crate has tracks or bridges of its own, and the original's are left out. */
    let areOurs = false
    /** Sets all as it was where the commands of the water begin, and says where that is */
    let again: (() => number) | null = null
    const { enhance } = this, card = device as Device | null, onlyPrograms = card!.onlyPrograms, crate = onlyPrograms ? null : this.crate
    if (!isUnseen && reel.hasTracks && crate && card) card.lendCard(() => crate.pressTracks(this.viewOf(isCameraMoving ? this.camera : f.subarray(reel.view, reel.view + 16), f.subarray(reel.projection, reel.projection + 16), phase, 0), enhance, this.strength))
    if (!isUnseen && reel.hasWorld && crate && card) card.instead = crate.open(card.width, card.height, enhance, this.strength)
    if (card) card.shoreBias = crate && (enhance >> 4 & 15) >= 2 ? 4 : 0 // From that step of the shapes on hills are round.
    const beforeDraw = (): boolean => {
      if (isUnseen && isScreen || bit && !bit.takes()) return false
      counts.draws++
      const moves = isBeside ? this.beside(who, phase, isCameraMoving) : this.way(who, phase)
      if (moves) {
        counts.moved++
        this.m.set(f.subarray(world, world + 16))
        device.SetTransform(D3DTS_WORLD, multiply(this.m, this.m3, this.product))
        isMoved = true
      } else if (isMoved || !isWorldSet) {
        device.SetTransform(D3DTS_WORLD, f.subarray(world, world + 16))
        isMoved = false
      }
      isWorldSet = true
      if (dirtyTextures) {
        for (let i = 0; i < 8; i++) {
          if (!(dirtyTextures & (1 << i))) continue
          const at = textureAt[i]!
          this.m.set(f.subarray(at, at + 16))
          if (this.waves.has(at - 1)) for (let k = 0; k < 2; k++) this.m[12 + k] = this.m[12 + k]! + this.drift(at - 1, k, phase)
          device.SetTransform(D3DTS_TEXTURE0 + i, isMain && isCameraMoving && generated[i] ? multiply(this.correction, this.m, this.product) : this.m)
        }
        dirtyTextures = 0
      }
      return true
    }
    for (let next = 0; next < count;) {
      const word = w[next]!, at = next + 1
      next += word >>> 8
      switch (word & 255) {
        case OP.STATES:
          for (let i = 0; i < 256; i++) device.SetRenderState(i, w[at + i]!)
          for (let i = 0; i < 256; i++) device.SetTextureStageState(i >> 5, i & 31, w[at + 256 + i]!)
          for (let i = 0; i < 8; i++) generated[i] = w[at + 256 + 32 * i + D3DTSS_TEXCOORDINDEX]! >>> 16 === D3DTSS_TCI_CAMERASPACEPOSITION >>> 16 ? 1 : 0
          break
        case OP.TARGET:
          isScreen = w[at] === 0
          device.SetRenderTarget(this.surface(w[at]!, w[at + 1]!), w[at + 2] ? this.backDepth : null)
          break
        case OP.COPY: {
          const x = w[at + 4]!, y = w[at + 5]!
          device.CopyRects(this.surface(w[at]!, w[at + 1]!), [new RECT(x, y, x + w[at + 6]!, y + w[at + 7]!)], 1, this.surface(w[at + 2]!, w[at + 3]!), [new POINT(w[at + 8]!, w[at + 9]!)])
          break
        }
        case OP.CLEAR: {
          // The textures have the depths and the stencil of the screen, with which the shadows are counted.
          const flags = isUnseen && isScreen ? w[at]! & ~D3DCLEAR_TARGET : w[at]!
          if (flags === 0) break
          const rects = Array.from({ length: w[at + 4]! }, (_, i) => Object.assign(new D3DRECT(), { x1: w[at + 5 + 4 * i], y1: w[at + 6 + 4 * i], x2: w[at + 7 + 4 * i], y2: w[at + 8 + 4 * i] }))
          device.Clear(rects.length, rects.length ? rects : null, flags, w[at + 1]!, f[at + 2]!, w[at + 3]!)
          break
        }
        case OP.TRANSFORM: {
          const state = w[at]!
          if (state === D3DTS_WORLD) {
            world = at + 1
            isWorldSet = false
          } else if (state >= D3DTS_TEXTURE0 && state < D3DTS_TEXTURE0 + 8) {
            textureAt[state - D3DTS_TEXTURE0] = at + 1
            dirtyTextures |= 1 << (state - D3DTS_TEXTURE0)
          } else if (state === D3DTS_VIEW) {
            view = at + 1
            const wasMain: boolean = isMain
            isMain = isSame(f, view, f, reel.view)
            if (wasMain !== isMain && isCameraMoving) for (let i = 0; i < 8; i++) if (generated[i]) dirtyTextures |= 1 << i
            setView()
          } else if (state === D3DTS_PROJECTION) {
            projection = at + 1
            device.SetTransform(state, f.subarray(projection, projection + 16))
            if (view !== 0 && isCameraMoving && !isMain) setView()
          } else device.SetTransform(state, f.subarray(at + 1, at + 17))
          break
        }
        case OP.VIEWPORT: {
          const { viewport } = this
          viewport.X = w[at]!
          viewport.Y = w[at + 1]!
          viewport.Width = w[at + 2]!
          viewport.Height = w[at + 3]!
          viewport.MinZ = f[at + 4]!
          viewport.MaxZ = f[at + 5]!
          device.SetViewport(viewport)
          break
        }
        case OP.MATERIAL: {
          const { material } = this
          material.Diffuse.init(f[at]!, f[at + 1]!, f[at + 2]!, f[at + 3]!)
          material.Ambient.init(f[at + 4]!, f[at + 5]!, f[at + 6]!, f[at + 7]!)
          material.Specular.init(f[at + 8]!, f[at + 9]!, f[at + 10]!, f[at + 11]!)
          material.Emissive.init(f[at + 12]!, f[at + 13]!, f[at + 14]!, f[at + 15]!)
          material.Power = f[at + 16]!
          device.SetMaterial(material)
          break
        }
        case OP.LIGHT: {
          const { light } = this
          light.Type = w[at + 2]!
          light.Diffuse.init(f[at + 3]!, f[at + 4]!, f[at + 5]!, f[at + 6]!)
          light.Specular.init(f[at + 7]!, f[at + 8]!, f[at + 9]!, f[at + 10]!)
          light.Ambient.init(f[at + 11]!, f[at + 12]!, f[at + 13]!, f[at + 14]!)
          light.Position.init(f[at + 15]!, f[at + 16]!, f[at + 17]!)
          light.Direction.init(f[at + 18]!, f[at + 19]!, f[at + 20]!)
          light.Range = f[at + 21]!
          light.Falloff = f[at + 22]!
          light.Attenuation0 = f[at + 23]!
          light.Attenuation1 = f[at + 24]!
          light.Attenuation2 = f[at + 25]!
          light.Theta = f[at + 26]!
          light.Phi = f[at + 27]!
          device.SetLight(w[at]!, light)
          device.LightEnable(w[at]!, w[at + 1]!)
          break
        }
        case OP.LIGHTENABLE: device.LightEnable(w[at]!, w[at + 1]!); break
        case OP.RENDERSTATE: device.SetRenderState(w[at]!, w[at + 1]!); break
        case OP.SETTEXTURE: device.SetTexture(w[at]!, this.pictures[w[at + 1]!]?.texture ?? null); break
        case OP.STAGESTATE: {
          const stage = w[at]!
          device.SetTextureStageState(stage, w[at + 1]!, w[at + 2]!)
          if (w[at + 1] === D3DTSS_TEXCOORDINDEX) {
            const isGenerated = w[at + 2]! >>> 16 === D3DTSS_TCI_CAMERASPACEPOSITION >>> 16 ? 1 : 0
            if (isGenerated !== generated[stage]) dirtyTextures |= 1 << stage
            generated[stage] = isGenerated
          }
          break
        }
        case OP.SETSHADER: device.SetVertexShader(this.shaders.get(w[at]!) ?? w[at]!); break
        case OP.SETPIXELSHADER: device.SetPixelShader(this.shaders.get(w[at]!) ?? 0); break
        case OP.CONSTANTS: device.SetVertexShaderConstant(w[at]!, f.subarray(at + 2, at + 2 + 4 * w[at + 1]!), w[at + 1]!); break
        case OP.THROUGH: {
          const { m, m2, m3, product } = this
          product.set(f.subarray(at + 2, at + 18))
          if (isMain && isCameraMoving) {
            m.set(f.subarray(world, world + 16))
            m2.set(f.subarray(projection, projection + 16))
            multiply(multiply(m, this.camera, m3), m2, m)
            for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) product[4 * c + r] = m[4 * r + c]!
          }
          device.SetVertexShaderConstant(w[at]!, product, 4)
          break
        }
        case OP.PIXELCONSTANTS: device.SetPixelShaderConstant(w[at]!, f.subarray(at + 2, at + 2 + 4 * w[at + 1]!), w[at + 1]!); break
        case OP.STREAM: device.SetStreamSource(w[at]!, this.buffers[w[at + 1]!] ?? null, w[at + 2]!); break
        case OP.INDICES: device.SetIndices(this.buffers[w[at]!] ?? null, w[at + 1]!); break
        case OP.WRITEDYNAMIC: this.write(w, at, pieces, phase); break
        case OP.WHO: case OP.BESIDE:
          who = w[at]!
          isBeside = (word & 255) === OP.BESIDE
          break
        case OP.GROUND:
          if (crate && beforeDraw()) {
            const numbers = f.subarray(at + 5, at + 5 + w[at + 4]!)
            ;(device as Device).lendDraw(w[at + 1]!, w[at + 2]!, turn => crate.drawGround(w[at]!, turn, numbers, Math.min(phase, 1), this.enhance, this.strength))
          }
          break
        case OP.WORLD:
          if ((isUnseen && isScreen) || !crate || bit && !bit.takes()) break
          if (bit) bit.isFull = true
          for (const texture of this.flat.values()) texture.ready()
          device.GetRenderState(D3DRS_STENCILMASK, stencilMask)
          ;(device as Device).lendCard(() => crate.draw(w[at]!, this.worldView(phase, f[at + 1]! - (1 - phase) * (reel.tape.time?.step ?? 0)), this.enhance, this.strength, stencilMask.value))
          break
        case OP.DARKEN:
          if (!card!.isInstead) break
          if (!isDarkened) {
            let next: WebGLFramebuffer | null = null
            card!.lendCard(() => { next = crate!.darken(this.worldView(phase, 0), w[at]!, w[at + 1]!) })
            card!.instead = next ?? card!.instead
          }
          isDarkened = isLeftOut = w[at + 1] !== 0
          break
        case OP.WATER:
          if (w[at] === 1) {
            if (card!.isInstead && (enhance & 15) >= 4) {
              const from = next, wasWorld = world, wasWho = who, wasBeside = isBeside, recall = card!.remember()
              again = () => {
                recall()
                world = wasWorld
                isWorldSet = false
                who = wasWho
                isBeside = wasBeside
                return from
              }
            }
          } else if (card!.isWater) {
            card!.isWater = false
            card!.lendCard(() => crate!.endWater(this.worldView(phase, f[at + 1]! - (1 - phase) * (reel.tape.time?.step ?? 0))))
          } else if (again) {
            // All of it once more, for its depth. With the depth at once the clear rim of one river would hide another one that flows below it, and one would see the bare ground there.
            card!.lendCard(() => crate!.beginWater())
            card!.isWater = true
            next = again()
            again = null
          }
          break
        case OP.PAINTED: {
          const air = w[at] !== 0 && !(isUnseen && isScreen) ? crate?.air(enhance, w[at] === 3) : null
          if (w[at] === 2 && crate && !(isUnseen && isScreen)) card!.lendCard(() => crate.layOnRoads(this.worldView(phase, 0), enhance))
          shade = w[at] === 3 && air ? [...air, 1] : null
          card!.air = air && !shade ? [...air, w[at] === 2 ? SOOT : 1] : null
          break
        }
        case OP.TRACKS:
          areOurs = w[at] === 1 && !(isUnseen && isScreen) && crate !== null && card!.lendCard(() => crate.drawTracks(this.worldView(phase, f[at + 1]! - (1 - phase) * (reel.tape.time?.step ?? 0)), enhance))
          break
        case OP.INSTEAD: areOurs = w[at]! > 0 && !(isUnseen && isScreen) && crate !== null && crate.shows(w[at]! - 1, enhance, this.strength); break
        case OP.DONE: this.close(); break
        case OP.DRAW: if (beforeDraw()) device.DrawPrimitive(w[at]!, w[at + 1]!, w[at + 2]!); break
        case OP.DRAWINDEXED: {
          if (areOurs || !beforeDraw()) break
          const draw = (): void => void device.DrawIndexedPrimitive(w[at]!, w[at + 1]!, w[at + 2]!, w[at + 3]!, w[at + 4]!)
          if (shade) {
            const now = isMoved ? this.product : f.subarray(world, world + 16)
            this.m.set(now)
            this.m[14]! += ABOVE
            device.SetTransform(D3DTS_WORLD, this.m)
            card!.air = shade
            draw()
            card!.air = null
            device.SetTransform(D3DTS_WORLD, now)
          }
          draw()
          break
        }
        case OP.DRAWUP: if (isLeftOut) isLeftOut = false; else if (beforeDraw()) device.DrawPrimitiveUP(w[at]!, w[at + 1]!, pointer.set(pieces[w[at + 2]!]!, w[at + 3]!), w[at + 4]!); break
      }
    }
  }

  /** What of the better light is drawn apart comes into the picture. */
  private close(): void {
    const card = this.device as Device
    if (!card.instead) return
    card.instead = null
    card.lendCard(picture => this.crate!.close(picture))
  }

  private readonly seen = new Float32Array(VIEW_WORDS)
  private readonly seenAt = new Int32Array(this.seen.buffer)
  /** `View` of scene.rs: the camera as the device has it now. */
  private worldView(phase: number, time: number): Float32Array {
    const { m, m2 } = this, device = this.device!
    device.GetTransform(D3DTS_VIEW, m)
    device.GetTransform(D3DTS_PROJECTION, m2)
    return this.viewOf(m, m2, phase, time)
  }
  private viewOf(m: Matrix, m2: Matrix, phase: number, time: number): Float32Array {
    const { seen, seenAt, m3, product, viewport } = this
    multiply(m, m2, product)
    for (let k = 0; k < 4; k++) for (let row = 0; row < 4; row++) seen[4 * row + k] = product[4 * k + row]!
    inverse(m, m3)
    for (let k = 0; k < 3; k++) {
      seen[16 + k] = m3[12 + k]!
      seen[20 + k] = m[4 * k]!
      seen[24 + k] = m[4 * k + 1]!
    }
    seen[19] = phase
    seen[23] = time
    seen[28] = 1 / viewport.Width
    seen[29] = 1 / viewport.Height
    seen[31] = -1 // Pictures of the device are upside down.
    seenAt[32] = viewport.X
    seenAt[33] = viewport.Y
    seenAt[34] = viewport.Width
    seenAt[35] = viewport.Height
    return seen
  }

  private write(w: Int32Array, at: number, pieces: D3DPOINTER[], phase: number): void {
    const size = w[at + 2]!, piece = pieces[w[at + 3]!]!, from = w[at + 4]!, who = w[at + 6]!
    this.counts.written += size
    this.buffers[w[at]!]!.Lock(w[at + 1]!, size, pointer, w[at + 5]!)
    const to = pointer.offset
    if (size > 256) pointer.u8.set(piece.u8.subarray(from, from + size), to)
    else if (((size | to) & 3) === 0) for (let i = 0; i < size >> 2; i++) pointer.u32[(to >> 2) + i] = piece.u32[(from >> 2) + i]!
    else for (let i = 0; i < size; i++) pointer.u8[to + i] = piece.u8[from + i]!
    if (who === 0) return this.flow(at, pointer.f32, to >> 2, phase)
    if (!this.way(who, phase)) return
    const { f32 } = pointer, m = this.m3, stride = w[at + 7]! >> 2
    for (let o = to >> 2; o < (to + size) >> 2; o += stride) {
      const x = f32[o]!, y = f32[o + 1]!, z = f32[o + 2]!
      f32[o] = x * m[0]! + y * m[4]! + z * m[8]! + m[12]!
      f32[o + 1] = x * m[1]! + y * m[5]! + z * m[9]! + m[13]!
      f32[o + 2] = x * m[2]! + y * m[6]! + z * m[10]! + m[14]!
      this.counts.movedVertices++
    }
  }
}
