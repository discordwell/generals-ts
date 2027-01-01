// How quickly a player finds a unit and knows it, in numbers: once with the original's graphics and once with the better ones (docs/better-graphics.md). Every unit that can be built, each model once, stands on the ground of a map, seen
// from as far as one plays, in the real game.
//
//   node tools/draw/outline.ts FOLDER --map NAME [--map NAME ...] [--enhance 213] [--size 1440x900] [--ratio 1] [--art FOLDER] [--out .audit/outline]
//
// --enhance 320,324 counts one behind the other, each against the original. --near: each fills its place in the picture, eight of them in one, and --all takes everything that has a model, also buildings and what stands on maps: so one sees what the better graphics made worse. --part 0/4 is the
// first of four parts of that, --only WORD,WORD2 those whose names have one of these words in them.
//
// For each unit:
//   outline   how far the colours on both sides of its outline lie from each other (CIE 1976, 2.3 is what one just sees), on average
//   within    the same without the points of the edge itself, which clean edges mix with the ground: the eye does that too from so far away
//   lost      the part of the outline where that is less than 8
//   over      within, divided by the unrest of the ground around it: a unit is found by what differs from it more than the ground does from itself
//   nearest   how far its picture lies from that of the unit that looks most like it
//   size      points of the picture that it covers: no unit may get larger
// and what nobody painted there, to find what looks worse than it was:
//   rough     how much brightness goes up and down from point to point: as much for a narrow edge as for a wide one, and more for each streak, rim and grain
//   sparks    the part of its points that are brighter than all of the original within a point of the game's own pictures
//   white     the part of its points that are as good as white

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { readPng } from '../../judge/png.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { MOST } from '../../src/rust/enhance.ts'
import { drawBeside, openGame } from '../play.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string', multiple: true }, enhance: { type: 'string' }, size: { type: 'string', default: '1440x900' }, ratio: { type: 'string', default: '1' }, art: { type: 'string' }, out: { type: 'string', default: '.audit/outline' },
    near: { type: 'boolean', default: false }, all: { type: 'boolean', default: false }, part: { type: 'string', default: '0/1' }, only: { type: 'string', default: '' },
  },
})
if (!folder || !values.map) throw new Error('usage: node tools/draw/outline.ts FOLDER --map NAME')
const [width, height] = values.size.split('x').map(Number) as [number, number], ratio = Number(values.ratio)
const enhances = values.enhance?.split(',').map(text => parseInt(text, 16)) ?? [MOST]
mkdirSync(values.out, { recursive: true })

const [COLUMNS, ROWS] = values.near ? [4, 2] : [8, 4]
interface Spot { name: string; x: number; y: number; radius: number; points: number }

type EngineType = typeof import('../../src/engine/all.ts')
interface Which { columns: number; rows: number; isNear: boolean; isAll: boolean; part: number; parts: number; words: string[] }
/** The next units in rows on a level place, and nobody else near it, each model once. Runs in the engine's worker, which keeps them as `shown`. The number of the kind that is next, or 0 when there is none. */
function place(Engine: EngineType, first: number, { columns, rows, isNear, isAll, part, parts, words }: Which): number {
  const { Coord3D, G, KindOfType: K, MAKE_OBJECT_STATUS_MASK, ObjectStatusTypes, Region3D } = Engine
  const here = globalThis as unknown as { shown?: import('../../src/engine/all.ts').Object[]; level?: { x: number; y: number }; seen?: Set<string>; zoom?: number }
  let kinds: import('../../src/engine/all.ts').ThingTemplate[] = []
  const radiusOf = (template: (typeof kinds)[0]): number => template.getTemplateGeometryInfo().getBoundingSphereRadius()
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    const isUnit = [K.KINDOF_VEHICLE, K.KINDOF_INFANTRY, K.KINDOF_AIRCRAFT].some(kind => template.isKindOf(kind)) && template.isKindOf(K.KINDOF_SELECTABLE) && template.isBuildableItem()
    // A bridge needs its river, and waves their shore.
    const isOther = isAll && ![K.KINDOF_BRIDGE, K.KINDOF_BRIDGE_TOWER, K.KINDOF_LANDMARK_BRIDGE, K.KINDOF_WAVEGUIDE, K.KINDOF_WAVE_EFFECT, K.KINDOF_PROJECTILE, K.KINDOF_DRAWABLE_ONLY].some(kind => template.isKindOf(kind))
    if ((isUnit || isOther) && (words.length === 0 || words.some(word => template.getName().includes(word)))) kinds.push(template)
  }
  // Those of about one size come together. By threes and not by single ones a part has all sizes too.
  if (isNear) kinds = kinds.sort((a, b) => radiusOf(a) - radiusOf(b)).filter((_, i) => Math.floor(i / (4 * columns * rows)) % parts === part)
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
  let [next, step] = [first, 58]
  for (; next < kinds.length && shown.length < columns * rows; next++) {
    if (isNear) step = Math.max(step === 58 ? 0 : step, 18, 2.2 * radiusOf(kinds[next]!))
    const object = G.TheThingFactory!.newObject(kinds[next]!, team)
    if (!object) continue
    const model = (object.getDrawable()?.getDrawModules() ?? []).map(module => (module as import('../../src/engine/all.ts').W3DModelDraw).getRenderObject?.()?.Get_Name() ?? '').join()
    if (seen.has(model) || model.replaceAll(',', '') === '') {
      G.TheGameLogic!.destroyObject(object)
      continue
    }
    seen.add(model)
    object.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK)) // Or they win the game.
    shown.push(object)
  }
  shown.forEach((object, i) => {
    object.setPosition(at(x + (i % columns - (columns - 1) / 2) * step, y + (0.12 + 1.07 * ((rows - 1) / 2 - Math.floor(i / columns))) * step))
    object.setOrientation(-1)
  })
  logic.m_isInUpdate = false
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  G.TheInGameUI!.deselectAllDrawables()
  G.TheTacticalView!.lookAt(at(x, y))
  here.zoom = isNear ? Math.fround(step * columns / 464) : 0
  return next < kinds.length ? next : 0
}
/** Goes near, which holds only as long as the logic stands still. Where they stand in the picture */
function look(Engine: EngineType): Spot[] {
  const { Coord3D, G, ICoord2D } = Engine, { zoom } = globalThis as unknown as { zoom: number }
  if (zoom) G.TheTacticalView!.setZoom(zoom)
  return (globalThis as unknown as { shown: import('../../src/engine/all.ts').Object[] }).shown.map(object => {
    const [middle, side, on, beside] = [new Coord3D(), new Coord3D(), new ICoord2D(), new ICoord2D()]
    const { x, y, z } = object.getPosition()!, radius = object.getGeometryInfo().getBoundingSphereRadius()
    Object.assign(middle, { x, y, z: z + object.getGeometryInfo().getMaxHeightAbovePosition() / 2 })
    Object.assign(side, { x: x + radius, y, z: middle.z })
    G.TheTacticalView!.worldToScreen(middle, on)
    G.TheTacticalView!.worldToScreen(side, beside)
    return { name: object.getTemplate()!.getName(), x: on.x, y: on.y, radius: Math.abs(beside.x - on.x), points: Math.abs(beside.x - on.x) / radius }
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
function partOf(picture: { width: number; height: number; rgb: Uint8Array }, number: number): { rgb: Uint8Array } {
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

interface Numbers { outline: number; within: number; lost: number; over: number; rough: number; sparks: number; white: number }
const REACH = Math.round(2 * ratio)
/** `owner`: whose each point is, 0 is the ground */
function measure(lab: Float32Array, owner: Uint16Array, who: number, box: Box): Omit<Numbers, 'rough' | 'sparks' | 'white'> {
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

/**
 * What the better graphics have painted onto one that nobody painted there. Brightness goes up and down from point to point, and the sum of these steps is the same for a wide edge and a narrow one, but more for each streak, rim and
 * grain: rust/enlarge/src/soft.rs.
 */
function paintOf(rgbs: readonly { rgb: Uint8Array }[], owners: readonly Uint16Array[], who: number, [left, top, right, bottom]: Box, points: number): Pick<Numbers, 'rough' | 'sparks' | 'white'>[] {
  // A point of the game's own pictures takes about a third of a step of the world.
  const reach = Math.min(12, Math.max(1, Math.round(0.35 * points))), isIts = (at: number): boolean => owners.every(owner => owner[at] === who)
  const light = (k: number, at: number): number => 0.3 * rgbs[k]!.rgb[3 * at]! + 0.59 * rgbs[k]!.rgb[3 * at + 1]! + 0.11 * rgbs[k]!.rgb[3 * at + 2]!
  const sums = rgbs.map(() => ({ rough: 0, sparks: 0, white: 0 }))
  let count = 0
  for (let y = Math.max(reach, top); y <= Math.min(height - 1 - reach, bottom); y++) for (let x = Math.max(reach, left); x <= Math.min(width - 1 - reach, right); x++) {
    const at = y * width + x
    if (![at, at - reach, at + reach, at - reach * width, at + reach * width].every(isIts)) continue // Not at its outline
    let brightest = 0
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) brightest = Math.max(brightest, light(0, at + j * width + i))
    count++
    sums.forEach((sum, k) => {
      const here = light(k, at)
      sum.rough += Math.abs(light(k, at + 1) - here) + Math.abs(light(k, at + width) - here)
      if (here > brightest + 20) sum.sparks++
      if (Math.min(...rgbs[k]!.rgb.subarray(3 * at, 3 * at + 3)) >= 240) sum.white++
    })
  }
  return sums.map(sum => ({ rough: sum.rough / count, sparks: sum.sparks / count, white: sum.white / count }))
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
interface Unit { name: string; picture: string; box: Box; numbers: [Numbers, Numbers]; nearest: [number, number]; cuts: [Cut, Cut]; sizes: [number, number] }

for (const map of values.map) {
  const game = await openGame(folder, { width, height, ratio, draw: 'new', art: values.art, enhance: enhances[0]!.toString(16).padStart(3, '0'), settings: { ...BEST, pictures: 1 }, skirmish: { map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 0, speed: 30 } })
  const found = enhances.map((): Unit[] => []), [part = 0, parts = 1] = values.part.split('/').map(Number)
  const which: Which = { columns: COLUMNS, rows: ROWS, isNear: values.near, isAll: values.all, part, parts, words: values.only.split(',').filter(Boolean) }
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
      first = await run(place, first, which)
      await game.until((await game.frame()) + 25)
      await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(true)')
      const spots = await run(look)
      await run(show, true, false)
      const forms = [0, ...enhances.map(enhance => enhance & 0xff0)] // Without the light, which also falls on the ground beside it
      const plain = await shoot(forms, 240)
      await run(show, false, false)
      const empty = await shoot(forms)
      await run(show, true, true)
      const all = await shoot([0, ...enhances]), picture = `${map}-${values.part.replace('/', 'of')}-${number}.png`
      writeFileSync(join(values.out, picture), Buffer.from((await screen.evaluate(drawBeside, { numbers: [0, ...enhances], seconds: 0 })).png, 'base64'))

      const [own, ...others] = [0, ...enhances].map((_, k) => ({ rgb: partOf(all, k), lab: labOf(partOf(all, k)), mask: maskOf(labOf(partOf(plain, k)), labOf(partOf(empty, k)), spots) }))
      others.forEach((other, which) => spots.forEach(({ name, points }, i) => {
        const rgbs = [own!.rgb, other.rgb] as const, labs = [own!.lab, other.lab] as const, masks = [own!.mask, other.mask] as const
        if (masks.some(({ sizes }) => sizes[i]! < 30 * ratio * ratio)) return console.log(`${map}: ${name} is not to be seen`)
        const of = <T>(act: (lab: Float32Array, owner: Uint16Array, box: Box) => T): [T, T] => [0, 1].map(k => act(labs[k]!, masks[k]!.owner, masks[k]!.boxes[i]!)) as [T, T]
        const box = masks[1].boxes[i]!, paint = paintOf(rgbs, masks.map(({ owner }) => owner), i + 1, box, points)
        found[which]!.push({ name, picture, box, numbers: of((lab, owner, box) => measure(lab, owner, i + 1, box)).map((numbers, k) => ({ ...numbers, ...paint[k]! })) as [Numbers, Numbers], nearest: [NaN, NaN], cuts: of((lab, owner, box) => cut(name, lab, owner, i + 1, box)), sizes: [masks[0].sizes[i]!, masks[1].sizes[i]!] })
      }))
    }
  } finally {
    await game.close()
  }
  found.forEach((units, number) => {
    const beside = `${map}, ${enhances[number]!.toString(16).padStart(3, '0')}`, file = `${map}${number > 0 ? `-${number}` : ''}`
    if (values.near) {
      // The worst first: by how much rougher it got, and by what shines that did not
      const worse = ({ numbers: [was, is] }: Unit): number => (is.rough + 1) / (was.rough + 1) + 5 * is.sparks + 2 * Math.max(0, is.white - was.white)
      units.sort((a, b) => worse(b) - worse(a))
      console.log(`${beside}: ${units.length} of them. worse, rough ${names.join(' > ')}, sparks and white in hundredths, outline seen ${names.join(' > ')}`)
      for (const unit of units) {
        const { name, picture, numbers: [was, is] } = unit
        console.log(`  ${worse(unit).toFixed(2)}  ${was.rough.toFixed(1)} > ${is.rough.toFixed(1)}  ${(100 * is.sparks).toFixed(1)}  ${(100 * was.white).toFixed(1)} > ${(100 * is.white).toFixed(1)}  ${(1 - was.lost).toFixed(2)} > ${(1 - is.lost).toFixed(2)}  ${name} ${picture}`)
      }
      writeFileSync(join(values.out, `${file}-${part}of${parts}.json`), JSON.stringify(units.map(({ cuts, nearest, ...unit }) => unit), null, 1))
      return
    }
    for (const unit of units) unit.nearest = [0, 1].map(k => Math.min(...units.filter(other => other !== unit && farApart(other.cuts[0], unit.cuts[0]) > 3).map(other => farApart(other.cuts[k as 0 | 1], unit.cuts[k as 0 | 1])))) as [number, number]
    console.log(`${beside}: ${units.length} units, the middle one. ${names.join(' / ')}`)
    const rows = { outline: (unit: Unit, k: 0 | 1) => unit.numbers[k].outline, within: (unit: Unit, k: 0 | 1) => unit.numbers[k].within, over: (unit: Unit, k: 0 | 1) => unit.numbers[k].over, lost: (unit: Unit, k: 0 | 1) => 1 - unit.numbers[k].lost, nearest: (unit: Unit, k: 0 | 1) => unit.nearest[k], rough: (unit: Unit, k: 0 | 1) => unit.numbers[k].rough, size: (unit: Unit, k: 0 | 1) => unit.sizes[k] }
    const most: { [name: string]: number } = { rough: 0.15, size: 0.02 } // Of these more is worse.
    for (const [name, of] of Object.entries(rows)) {
      const changes = units.map(unit => ({ name: unit.name, before: of(unit, 0), after: of(unit, 1), change: of(unit, 1) / of(unit, 0) - 1 })).sort((a, b) => a.change - b.change)
      if (name in most) changes.reverse()
      const worse = changes.filter(({ change }) => (name in most ? change > most[name]! : change < -0.05))
      const label = name === 'lost' ? 'outline that is seen' : name
      console.log(`  ${label.padEnd(21)}${middleOf(changes.map(({ before }) => before)).toFixed(2)} / ${middleOf(changes.map(({ after }) => after)).toFixed(2)}, change ${(100 * middleOf(changes.map(({ change }) => change))).toFixed(1)} %; ${name in most ? `more by over ${100 * most[name]!} %` : 'worse by more than 5 %'}: ${worse.length}${worse.length > 0 ? `, most ${worse.slice(0, 6).map(({ name, before, after }) => `${name} ${before.toFixed(2)} > ${after.toFixed(2)}`).join(', ')}` : ''}`)
    }
    writeFileSync(join(values.out, `${file}.json`), JSON.stringify(units.map(({ cuts, ...unit }) => unit), null, 1))
  })
}
