// How quickly a player finds a unit and knows it, in numbers: once with the original's graphics and once with the better ones (docs/better-graphics.md). Every unit that can be built, each model once, stands on the ground of a map, seen
// from as far as one plays, in the real game.
//
//   node tools/draw/outline.ts FOLDER --map NAME [--map NAME ...] [--enhance 213] [--size 1440x900] [--ratio 1] [--art FOLDER] [--out .audit/outline]
//
// For each unit:
//   outline   how far the colours on both sides of its outline lie from each other (CIE 1976, 2.3 is what one just sees), on average
//   within    the same without the points of the edge itself, which clean edges mix with the ground: the eye does that too from so far away
//   lost      the part of the outline where that is less than 8
//   over      within, divided by the unrest of the ground around it: a unit is found by what differs from it more than the ground does from itself
//   nearest   how far its picture lies from that of the unit that looks most like it
//   size      points of the picture that it covers: no unit may get larger

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { readPng } from '../../judge/png.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { enhanceFrom, MOST } from '../../src/rust/enhance.ts'
import { drawBeside, openGame } from '../play.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string', multiple: true }, enhance: { type: 'string' }, size: { type: 'string', default: '1440x900' }, ratio: { type: 'string', default: '1' }, art: { type: 'string' }, out: { type: 'string', default: '.audit/outline' },
  },
})
if (!folder || !values.map) throw new Error('usage: node tools/draw/outline.ts FOLDER --map NAME')
const [width, height] = values.size.split('x').map(Number) as [number, number], ratio = Number(values.ratio)
const enhance = values.enhance ? enhanceFrom(values.enhance) : MOST
mkdirSync(values.out, { recursive: true })

const [COLUMNS, ROWS] = [8, 4]
interface Spot { name: string; x: number; y: number; radius: number }

type EngineType = typeof import('../../src/engine/all.ts')
/** The next units in rows on a level place, and nobody else near it, each model once. Runs in the engine's worker, which keeps them as `shown`. The number of the kind that is next, or 0 when there is none. */
function place(Engine: EngineType, first: number, count: number, columns: number): number {
  const { Coord3D, G, KindOfType: K, MAKE_OBJECT_STATUS_MASK, ObjectStatusTypes, Region3D } = Engine
  const here = globalThis as unknown as { shown?: import('../../src/engine/all.ts').Object[]; level?: { x: number; y: number }; seen?: Set<string> }
  const kinds = []
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    if ([K.KINDOF_VEHICLE, K.KINDOF_INFANTRY, K.KINDOF_AIRCRAFT].some(kind => template.isKindOf(kind)) && template.isKindOf(K.KINDOF_SELECTABLE) && template.isBuildableItem()) kinds.push(template)
  }
  const terrain = G.TheTerrainLogic!, at = (x: number, y: number) => new Coord3D(Math.fround(x), Math.fround(y), terrain.getGroundHeight(Math.fround(x), Math.fround(y)))
  for (const object of here.shown ?? []) G.TheGameLogic!.destroyObject(object)
  if (!here.level) {
    const extent = new Region3D()
    terrain.getExtent(extent)
    const others: { x: number; y: number }[] = []
    for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) others.push({ x: object.getPosition()!.x, y: object.getPosition()!.y })
    let best = Infinity
    for (let x = extent.lo.x + 350; x < extent.hi.x - 350; x += 50) for (let y = extent.lo.y + 350; y < extent.hi.y - 350; y += 50) {
      let [low, high, wet] = [Infinity, -Infinity, 0]
      for (let i = -240; i <= 240; i += 30) for (let j = -160; j <= 200; j += 30) {
        const ground = terrain.getGroundHeight(x + i, y + j)
        ;[low, high] = [Math.min(low, ground), Math.max(high, ground)]
        if (terrain.isUnderwater(x + i, y + j)) wet++
      }
      const worse = high - low + 100 * wet + 15 * others.filter(other => Math.abs(other.x - x) < 270 && Math.abs(other.y - y) < 220).length
      if (worse < best) [best, here.level] = [worse, { x, y }]
    }
  }
  const { x, y } = here.level!
  const team = G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam()
  // Only inside a frame of the logic are the bones looked up that a new unit needs.
  const logic = G.TheGameLogic as unknown as { m_isInUpdate: boolean }
  logic.m_isInUpdate = true
  const seen = (here.seen ??= new Set()), shown: import('../../src/engine/all.ts').Object[] = here.shown = []
  let next = first
  for (; next < kinds.length && shown.length < count; next++) {
    const object = G.TheThingFactory!.newObject(kinds[next]!, team)!, i = shown.length
    const model = object.getDrawable()!.getDrawModules().map(module => (module as import('../../src/engine/all.ts').W3DModelDraw).getRenderObject?.()?.Get_Name()).join()
    if (seen.has(model)) {
      G.TheGameLogic!.destroyObject(object)
      continue
    }
    seen.add(model)
    object.setPosition(at(x + (i % columns - (columns - 1) / 2) * 58, y + 100 - Math.floor(i / columns) * 62))
    object.setOrientation(-1)
    object.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK)) // Or they win the game.
    shown.push(object)
  }
  logic.m_isInUpdate = false
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  G.TheInGameUI!.deselectAllDrawables()
  G.TheTacticalView!.lookAt(at(x, y))
  return next < kinds.length ? next : 0
}
/** Where they stand in the picture. */
function look(Engine: EngineType): Spot[] {
  const { Coord3D, G, ICoord2D } = Engine
  return (globalThis as unknown as { shown: import('../../src/engine/all.ts').Object[] }).shown.map(object => {
    const [middle, side, on, beside] = [new Coord3D(), new Coord3D(), new ICoord2D(), new ICoord2D()]
    const { x, y, z } = object.getPosition()!, radius = object.getGeometryInfo().getBoundingSphereRadius()
    Object.assign(middle, { x, y, z: z + object.getGeometryInfo().getMaxHeightAbovePosition() / 2 })
    Object.assign(side, { x: x + radius, y, z: middle.z })
    G.TheTacticalView!.worldToScreen(middle, on)
    G.TheTacticalView!.worldToScreen(side, beside)
    return { name: object.getTemplate()!.getName(), x: on.x, y: on.y, radius: Math.abs(beside.x - on.x) }
  })
}
function show(Engine: EngineType, isShown: boolean, hasShadow: boolean): void {
  for (const object of (globalThis as unknown as { shown: import('../../src/engine/all.ts').Object[] }).shown) {
    object.getDrawable()?.setDrawableHidden(!isShown)
    object.getDrawable()?.setShadowsEnabled(hasShadow)
  }
}

/** Lightness and two colours, as the eye sees them apart: CIELAB. */
function labOf({ rgb }: { rgb: Uint8Array }): Float32Array {
  const lab = new Float32Array(rgb.length)
  const line = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4))
  const bend = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  for (let i = 0; i < rgb.length; i += 3) {
    const r = line[rgb[i]!]!, g = line[rgb[i + 1]!]!, b = line[rgb[i + 2]!]!
    const x = bend((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = bend(0.2126 * r + 0.7152 * g + 0.0722 * b), z = bend((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
    lab[i] = 116 * y - 16
    lab[i + 1] = 500 * (x - y)
    lab[i + 2] = 200 * (y - z)
  }
  return lab
}
/** The part of a picture that lies there, `count` pictures beside each other. */
function part(picture: { width: number; height: number; rgb: Uint8Array }, number: number): { rgb: Uint8Array } {
  const rgb = new Uint8Array(3 * width * height)
  for (let y = 0; y < height; y++) rgb.set(picture.rgb.subarray(3 * (y * picture.width + number * width), 3 * (y * picture.width + (number + 1) * width)), 3 * y * width)
  return { rgb }
}
const apart = (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)

type Box = [left: number, top: number, right: number, bottom: number]
/** Whose each point is: 0 is the ground, 1 the first of the spots. It is a unit's where the picture without the units is another. */
function maskOf(lab: Float32Array, empty: Float32Array, spots: Spot[]): { owner: Uint16Array; boxes: Box[]; sizes: number[] } {
  const owner = new Uint16Array(width * height), boxes = spots.map((): Box => [width, height, 0, 0]), sizes = spots.map(() => 0)
  for (let at = 0; at < owner.length; at++) {
    if (apart(lab.subarray(3 * at, 3 * at + 3), empty.subarray(3 * at, 3 * at + 3)) < 1) continue
    const [x, y] = [at % width, Math.floor(at / width)]
    let [nearest, who] = [1.3, -1]
    spots.forEach((spot, i) => {
      const distance = Math.hypot(x - spot.x, y - spot.y) / Math.max(spot.radius, 8 * ratio)
      if (distance < nearest) [nearest, who] = [distance, i]
    })
    if (who < 0) continue
    owner[at] = who + 1
    sizes[who]!++
    const [left, top, right, bottom] = boxes[who]!
    boxes[who] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)]
  }
  return { owner, boxes, sizes }
}

interface Numbers { outline: number; within: number; lost: number; over: number }
const REACH = Math.round(2 * ratio)
/** `owner`: whose each point is, 0 is the ground */
function measure(lab: Float32Array, owner: Uint16Array, who: number, box: Box): Numbers {
  const [left, top, right, bottom] = box, mean = (x: number, y: number, reach: number, is: (at: number, distance: number) => boolean): number[] | null => {
    const sum = [0, 0, 0]
    let count = 0
    for (let j = Math.max(0, y - reach); j <= Math.min(height - 1, y + reach); j++) for (let i = Math.max(0, x - reach); i <= Math.min(width - 1, x + reach); i++) {
      const at = j * width + i, distance = Math.hypot(i - x, j - y)
      if (distance > reach + 0.5 || !is(at, distance)) continue
      count++
      for (let k = 0; k < 3; k++) sum[k]! += lab[3 * at + k]!
    }
    return count > 0 ? sum.map(value => value / count) : null
  }
  const isIts = (at: number): boolean => owner[at] === who, isInner = (at: number): boolean => [at, at - 1, at + 1, at - width, at + width].every(isIts)
  let [sum, sumWithin, lost, points] = [0, 0, 0, 0]
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const at = y * width + x
    if (!isIts(at) || isInner(at)) continue
    const inside = mean(x, y, REACH, isIts), outside = mean(x, y, REACH + 1, (at, distance) => owner[at] === 0 && distance > 1.4)
    if (!inside || !outside) continue
    const difference = apart(inside, outside)
    sum += difference
    sumWithin += apart(mean(x, y, REACH + 1, isInner) ?? inside, outside)
    if (difference < 8) lost++
    points++
  }
  // The unrest of the ground: how far places as large as a detail of a unit lie from the middle one around it.
  const around: number[][] = [], wide = 12 * ratio
  for (let y = Math.max(0, top - wide); y <= Math.min(height - 1, bottom + wide); y += 2) for (let x = Math.max(0, left - wide); x <= Math.min(width - 1, right + wide); x += 2) {
    if (owner[y * width + x] !== 0) continue
    const spot = mean(x, y, REACH, at => owner[at] === 0)
    if (spot) around.push(spot)
  }
  const middle = [0, 1, 2].map(k => around.reduce((sum, spot) => sum + spot[k]!, 0) / around.length)
  const unrest = around.reduce((sum, spot) => sum + apart(spot, middle), 0) / around.length
  return { outline: sum / points, within: sumWithin / points, lost: lost / points, over: sumWithin / points / (unrest + 2) }
}

/** A unit as it lies on grey, its middle in the middle, blurred a little. */
interface Cut { name: string; size: number; lab: Float32Array; is: Uint8Array }
const SIZE = Math.round(80 * ratio)
function cut(name: string, lab: Float32Array, owner: Uint16Array, who: number, [left, top, right, bottom]: Box): Cut {
  const grey = new Float32Array(3 * SIZE * SIZE), is = new Uint8Array(SIZE * SIZE), [x0, y0] = [((left + right) >> 1) - (SIZE >> 1), ((top + bottom) >> 1) - (SIZE >> 1)]
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const at = (y + y0) * width + x + x0, to = y * SIZE + x
    const isIts = x + x0 >= 0 && x + x0 < width && owner[at] === who
    is[to] = isIts ? 1 : 0
    for (let k = 0; k < 3; k++) grey[3 * to + k] = isIts ? lab[3 * at + k]! : k === 0 ? 50 : 0
  }
  const soft = new Float32Array(grey.length)
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) for (let k = 0; k < 3; k++) {
    let sum = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += grey[3 * ((y + j) * SIZE + x + i) + k]!
    soft[3 * (y * SIZE + x) + k] = sum / 9
  }
  return { name, size: SIZE, lab: soft, is }
}
function farApart(a: Cut, b: Cut): number {
  let [sum, count] = [0, 0]
  for (let i = 0; i < a.is.length; i++) {
    if (!a.is[i] && !b.is[i]) continue
    sum += apart(a.lab.subarray(3 * i, 3 * i + 3), b.lab.subarray(3 * i, 3 * i + 3))
    count++
  }
  return sum / Math.max(count, 1)
}

const middleOf = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? NaN
const names = ['original', 'upscaled'] as const
interface Unit { name: string; numbers: [Numbers, Numbers]; nearest: [number, number]; cuts: [Cut, Cut]; sizes: [number, number] }

for (const map of values.map) {
  const game = await openGame(folder, { width, height, ratio, draw: 'new', art: values.art, enhance: enhance.toString(16).padStart(3, '0'), settings: { ...BEST, pictures: 1 }, skirmish: { map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 0, speed: 30 } })
  const units: Unit[] = []
  try {
    await game.until(5)
    const screen = game.screen()!
    const run = <T>(act: (Engine: EngineType, ...words: never[]) => T, ...words: unknown[]): Promise<T> => game.evaluate<T>(`(${act})(Engine${words.map(word => `, ${JSON.stringify(word)}`).join('')})`)
    const shoot = async (numbers: number[], seconds = 0): Promise<{ width: number; height: number; rgb: Uint8Array }> => {
      await screen.evaluate(async () => {
        const { player } = self as unknown as { player: import('../../src/browser/d3d8play.ts').Player }
        for (let tapes = 0, last = player.tape; tapes < 4; await new Promise(done => setTimeout(done, 10))) if (player.tape !== last) (last = player.tape, tapes++)
      })
      return readPng(Buffer.from((await screen.evaluate(drawBeside, { numbers, seconds })).png, 'base64'))
    }
    for (let first = 0, number = 0; number === 0 || first > 0; number++) {
      await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(false)') // No longer than that, or one of the players loses meanwhile.
      first = await run(place, first, COLUMNS * ROWS, COLUMNS)
      await game.until((await game.frame()) + 25)
      await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(true)')
      const spots = await run(look)
      await run(show, true, false)
      const forms = [0, enhance & 0xff0] // Without the light, which also falls on the ground beside it
      const plain = await shoot(forms, 60)
      await run(show, false, false)
      const empty = await shoot(forms)
      await run(show, true, true)
      const both = await shoot([0, enhance])
      writeFileSync(join(values.out, `${map}-${number}.png`), Buffer.from((await screen.evaluate(drawBeside, { numbers: [0, enhance], seconds: 0 })).png, 'base64'))

      const labs = [labOf(part(both, 0)), labOf(part(both, 1))] as const
      const masks = [maskOf(labOf(part(plain, 0)), labOf(part(empty, 0)), spots), maskOf(labOf(part(plain, 1)), labOf(part(empty, 1)), spots)] as const
      spots.forEach(({ name }, i) => {
        if (masks.some(({ sizes }) => sizes[i]! < 30 * ratio * ratio)) return console.log(`${map}: ${name} is not to be seen`)
        const of = <T>(act: (lab: Float32Array, owner: Uint16Array, box: Box) => T): [T, T] => [0, 1].map(k => act(labs[k]!, masks[k]!.owner, masks[k]!.boxes[i]!)) as [T, T]
        units.push({ name, numbers: of((lab, owner, box) => measure(lab, owner, i + 1, box)), nearest: [NaN, NaN], cuts: of((lab, owner, box) => cut(name, lab, owner, i + 1, box)), sizes: [masks[0].sizes[i]!, masks[1].sizes[i]!] })
      })
    }
  } finally {
    await game.close()
  }
  for (const unit of units) unit.nearest = [0, 1].map(k => Math.min(...units.filter(other => other !== unit && farApart(other.cuts[0], unit.cuts[0]) > 3).map(other => farApart(other.cuts[k as 0 | 1], unit.cuts[k as 0 | 1])))) as [number, number]
  console.log(`${map}: ${units.length} units, the middle one. ${names.join(' / ')}`)
  const rows = { outline: (unit: Unit, k: 0 | 1) => unit.numbers[k].outline, within: (unit: Unit, k: 0 | 1) => unit.numbers[k].within, over: (unit: Unit, k: 0 | 1) => unit.numbers[k].over, lost: (unit: Unit, k: 0 | 1) => 1 - unit.numbers[k].lost, nearest: (unit: Unit, k: 0 | 1) => unit.nearest[k], size: (unit: Unit, k: 0 | 1) => unit.sizes[k] }
  for (const [name, of] of Object.entries(rows)) {
    const changes = units.map(unit => ({ name: unit.name, before: of(unit, 0), after: of(unit, 1), change: of(unit, 1) / of(unit, 0) - 1 })).sort((a, b) => a.change - b.change)
    if (name === 'size') changes.reverse()
    const worse = changes.filter(({ change }) => (name === 'size' ? change > 0.02 : change < -0.05))
    const label = name === 'lost' ? 'outline that is seen' : name
    console.log(`  ${label.padEnd(21)}${middleOf(changes.map(({ before }) => before)).toFixed(2)} / ${middleOf(changes.map(({ after }) => after)).toFixed(2)}, change ${(100 * middleOf(changes.map(({ change }) => change))).toFixed(1)} %; ${name === 'size' ? 'larger by more than 2 %' : 'worse by more than 5 %'}: ${worse.length}${worse.length > 0 ? `, most ${worse.slice(0, 6).map(({ name, before, after }) => `${name} ${before.toFixed(2)} > ${after.toFixed(2)}`).join(', ')}` : ''}`)
  }
  writeFileSync(join(values.out, `${map}.json`), JSON.stringify(units.map(({ cuts, ...unit }) => unit), null, 1))
}
