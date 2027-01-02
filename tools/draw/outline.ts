// How quickly a player finds a unit and knows it, in numbers: once with the original's graphics and once with the better ones (docs/better-graphics.md). Every unit that can be built, each model once, stands on the ground of a map, seen
// from as far as one plays, in the real game. What lies on the ground, mines and crates and rings, tools/draw/lying.ts counts.
//
//   node tools/draw/outline.ts FOLDER --map NAME [--map NAME ...] [--enhance 213] [--size 1440x900] [--ratio 1] [--art FOLDER] [--models FOLDER] [--out .audit/outline]
//
// --keep leaves two more pictures beside each, without light: NAME-plain.png with the units and NAME-empty.png without them. What differs between the two is a unit, so from all three one can count again and see where an outline is lost.
//
// With --grounds in place of --map the units stand on each of the grounds that we have drawn ourselves, one after the other, on a level map that is made for it (grounds.ts), or on those that --grounds sand,snow says, and --time morning,day,evening,night
// says by which light. --colours gives them the colours of all eight armies by turns, others on each ground. Behind the units stands what the ground itself is like.
//
// --driven: thirty tanks have driven to and fro over the place before, so the units stand between their tracks, as in a battle.
// --models with an empty folder leaves our own models out, so that the same units stand on both sides.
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
import { FIELDS, type Field, middleOf as middleOfField, type Time, writeGrounds } from './grounds.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string', multiple: true }, enhance: { type: 'string' }, size: { type: 'string', default: '1440x900' }, ratio: { type: 'string', default: '1' }, art: { type: 'string' }, models: { type: 'string' }, out: { type: 'string', default: '.audit/outline' },
    grounds: { type: 'string' }, time: { type: 'string', default: 'day' }, colours: { type: 'boolean', default: false }, driven: { type: 'boolean', default: false },
    near: { type: 'boolean', default: false }, all: { type: 'boolean', default: false }, part: { type: 'string', default: '0/1' }, only: { type: 'string', default: '' }, keep: { type: 'boolean', default: false },
  },
})
if (!folder || (!values.map && values.grounds === undefined)) throw new Error('usage: node tools/draw/outline.ts FOLDER --map NAME, or --grounds all')
const [width, height] = values.size.split('x').map(Number) as [number, number], ratio = Number(values.ratio)
const enhances = values.enhance?.split(',').map(text => parseInt(text, 16)) ?? [MOST]
mkdirSync(values.out, { recursive: true })

const [COLUMNS, ROWS] = values.near ? [4, 2] : [8, 4]
interface Spot { name: string; x: number; y: number; radius: number; points: number }

type EngineType = typeof import('../../src/engine/all.ts')
/** `level`: where they stand, if it is not to be looked for. `colours`: the first of the armies' colours that they get by turns, or -1 */
interface Which { columns: number; rows: number; isNear: boolean; isAll: boolean; part: number; parts: number; words: string[]; level: { x: number; y: number } | null; colours: number }
/** The next units in rows on a level place, and nobody else near it, each model once. Runs in the engine's worker, which keeps them as `shown`. The number of the kind that is next, or 0 when there is none. */
function place(Engine: EngineType, first: number, { columns, rows, isNear, isAll, part, parts, words, level, colours }: Which): number {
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
  if (level) {
    if (first === 0) here.seen = new Set()
    here.level = level
  }
  if (!here.level) {
    const extent = new Region3D()
    terrain.getExtent(extent)
    const others: { x: number; y: number }[] = []
    for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) others.push({ x: object.getPosition()!.x, y: object.getPosition()!.y })
    const { m_trees = [], m_numTrees = 0 } = G.TheTerrainRenderObject!.m_treeBuffer ?? {}, trees = m_trees.slice(0, m_numTrees)
    let best = Infinity
    for (let x = extent.lo.x + 350; x < extent.hi.x - 350; x += 50) for (let y = extent.lo.y + 350; y < extent.hi.y - 350; y += 50) {
      let [low, high, wet] = [Infinity, -Infinity, 0]
      for (let i = -240; i <= 240; i += 30) for (let j = -160; j <= 200; j += 30) {
        const ground = terrain.getGroundHeight(x + i, y + j)
        ;[low, high] = [Math.min(low, ground), Math.max(high, ground)]
        if (terrain.isUnderwater(x + i, y + j)) wet++
      }
      // A man behind a tree is half a man, on a ground of leaves. So none among the rows, and none just before them.
      const hides = trees.filter(({ location }) => Math.abs(location.X - x) < 240 && location.Y > y - 140 && location.Y < y + 110).length
      const worse = high - low + 100 * wet + 15 * (hides + others.filter(other => Math.abs(other.x - x) < 270 && Math.abs(other.y - y) < 220).length)
      if (worse < best) [best, here.level] = [worse, { x, y }]
    }
  }
  const { x, y } = here.level!
  Object.assign(G.TheVictoryConditions!, { UPDATE() {} }) // It takes longer than one of the players lives.
  G.TheWritableGlobalData!.m_makeTrackMarks = false // They are turned on the spot, and no unit stands in such a ring in a game.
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
    if (colours >= 0) {
      const colour = G.TheMultiplayerSettings!.getColor((colours + shown.length) % 8)!
      object.setCustomIndicatorColor(G.TheWritableGlobalData!.m_timeOfDay === Engine.TimeOfDay.TIME_OF_DAY_NIGHT ? colour.getNightColor() : colour.getColor())
    }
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
/** Tanks around the place where the units are going to stand, each across its middle to the other side and back by another way */
function drive(Engine: EngineType, isBack: boolean): void {
  const { CommandSourceType, Coord3D, G, KindOfType: K, MAKE_OBJECT_STATUS_MASK, ObjectStatusTypes } = Engine, here = globalThis as unknown as { shown: import('../../src/engine/all.ts').Object[]; level: { x: number; y: number }; seen?: Set<string> }
  const { x, y } = here.level, logic = G.TheGameLogic as unknown as { m_isInUpdate: boolean }, COUNT = 30
  const at = (k: number): import('../../src/engine/all.ts').Coord3D => {
    const turn = (2 * Math.PI * k) / COUNT, place = [x + 270 * Math.cos(turn), y + 170 * Math.sin(turn)].map(Math.fround) as [number, number]
    return new Coord3D(...place, G.TheTerrainLogic!.getGroundHeight(...place))
  }
  if (!isBack) {
    for (const object of here.shown) G.TheGameLogic!.destroyObject(object)
    here.seen = undefined
    G.TheWritableGlobalData!.m_makeTrackMarks = true
    let tank = G.TheThingFactory!.firstTemplate()
    while (tank && !(tank.isKindOf(K.KINDOF_VEHICLE) && tank.isBuildableItem() && tank.getCrusherLevel() > 0 && tank.isKindOf(K.KINDOF_CAN_ATTACK) && !tank.isKindOf(K.KINDOF_AIRCRAFT))) tank = tank.friend_getNextTemplate()
    logic.m_isInUpdate = true
    here.shown = Array.from({ length: COUNT }, () => G.TheThingFactory!.newObject(tank!, G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam())!)
    here.shown.forEach((object, k) => {
      object.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK))
      object.setPosition(at(k))
      object.setOrientation(Math.fround((2 * Math.PI * k) / COUNT - Math.PI))
    })
    logic.m_isInUpdate = false
  }
  here.shown.forEach((object, k) => object.getAIUpdateInterface()?.aiMoveToPosition(at(isBack ? k + 4 : k + 13), CommandSourceType.CMD_FROM_AI))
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

/** What the ground itself is like, without anybody on it: how light, how strong its colour, and how far it goes from that in lightness, from point to point and from one place as large as a tank to the next. */
interface Ground { light: number; colour: number; grain: number; spots: number }
function groundOf(lab: Float32Array): Ground {
  const [grain, tank] = [1, 14].map(units => Math.round(units * width / 360)) as [number, number], [from, to] = [Math.round(0.08 * height), Math.round(0.64 * height)] // Above the control bar
  const spreadOf = (list: number[]): number => {
    const middle = list.reduce((sum, k) => sum + k, 0) / list.length
    return Math.sqrt(list.reduce((sum, k) => sum + (k - middle) ** 2, 0) / list.length)
  }
  let [light, colour, count] = [0, 0, 0]
  const grains: number[] = [], spots: number[] = []
  for (let top = from; top + tank <= to; top += tank) for (let left = 0; left + tank <= width; left += tank) {
    let sum = 0
    for (let y = top; y < top + tank; y += grain) for (let x = left; x < left + tank; x += grain) {
      const points: number[] = []
      for (let j = y; j < Math.min(y + grain, top + tank); j++) for (let i = x; i < Math.min(x + grain, left + tank); i++) {
        const at = 3 * (j * width + i)
        points.push(lab[at]!)
        colour += Math.hypot(lab[at + 1]!, lab[at + 2]!)
      }
      grains.push(spreadOf(points) ** 2)
      sum += points.reduce((sum, k) => sum + k, 0)
      count += points.length
    }
    light += sum
    spots.push(sum / tank ** 2)
  }
  return { light: light / count, colour: colour / count, grain: Math.sqrt(grains.reduce((sum, k) => sum + k, 0) / grains.length), spots: spreadOf(spots) }
}

const table: string[] = []
function report(title: string, units: Unit[], grounds: [Ground, Ground]): void {
  if (values.near) {
    // The worst first: by how much rougher it got, and by what shines that did not
    const worse = ({ numbers: [was, is] }: Unit): number => (is.rough + 1) / (was.rough + 1) + 5 * is.sparks + 2 * Math.max(0, is.white - was.white)
    units.sort((a, b) => worse(b) - worse(a))
    console.log(`${title}: ${units.length} of them. worse, rough ${names.join(' > ')}, sparks and white in hundredths, outline seen ${names.join(' > ')}`)
    for (const unit of units) {
      const { name, picture, numbers: [was, is] } = unit
      console.log(`  ${worse(unit).toFixed(2)}  ${was.rough.toFixed(1)} > ${is.rough.toFixed(1)}  ${(100 * is.sparks).toFixed(1)}  ${(100 * was.white).toFixed(1)} > ${(100 * is.white).toFixed(1)}  ${(1 - was.lost).toFixed(2)} > ${(1 - is.lost).toFixed(2)}  ${name} ${picture}`)
    }
    writeFileSync(join(values.out, `${title}-${values.part.replace('/', 'of')}.json`), JSON.stringify(units.map(({ cuts, nearest, ...unit }) => unit), null, 1))
    return
  }
  for (const unit of units) unit.nearest = [0, 1].map(k => Math.min(...units.filter(other => other !== unit && farApart(other.cuts[0], unit.cuts[0]) > 3).map(other => farApart(other.cuts[k as 0 | 1], unit.cuts[k as 0 | 1])))) as [number, number]
  console.log(`${title}: ${units.length} units, the middle one. ${names.join(' / ')}`)
  const rows = { outline: (unit: Unit, k: 0 | 1) => unit.numbers[k].outline, within: (unit: Unit, k: 0 | 1) => unit.numbers[k].within, over: (unit: Unit, k: 0 | 1) => unit.numbers[k].over, lost: (unit: Unit, k: 0 | 1) => 1 - unit.numbers[k].lost, nearest: (unit: Unit, k: 0 | 1) => unit.nearest[k], rough: (unit: Unit, k: 0 | 1) => unit.numbers[k].rough, size: (unit: Unit, k: 0 | 1) => unit.sizes[k] }
  const most: { [name: string]: number } = { rough: 0.15, size: 0.02 } // Of these more is worse.
  const short: string[] = []
  for (const [name, of] of Object.entries(rows)) {
    const changes = units.map(unit => ({ name: unit.name, before: of(unit, 0), after: of(unit, 1), change: of(unit, 1) / of(unit, 0) - 1 })).sort((a, b) => a.change - b.change)
    if (name in most) changes.reverse()
    const worse = changes.filter(({ change }) => (name in most ? change > most[name]! : change < -0.05)), middle = (100 * middleOf(changes.map(({ change }) => change))).toFixed(1)
    const label = name === 'lost' ? 'outline that is seen' : name
    if (['within', 'over', 'lost'].includes(name)) short.push(`${middle} (${worse.length})`)
    console.log(`  ${label.padEnd(21)}${middleOf(changes.map(({ before }) => before)).toFixed(2)} / ${middleOf(changes.map(({ after }) => after)).toFixed(2)}, change ${middle} %; ${name in most ? `more by over ${100 * most[name]!} %` : 'worse by more than 5 %'}: ${worse.length}${worse.length > 0 ? `, most ${worse.slice(0, 6).map(({ name, before, after }) => `${name} ${before.toFixed(2)} > ${after.toFixed(2)}`).join(', ')}` : ''}`)
  }
  const [was, is] = grounds, both = (key: keyof Ground): string => `${was[key].toFixed(1)} > ${is[key].toFixed(1)}`
  table.push([title.padEnd(24), ...short.map(text => text.padStart(11)), both('light'), both('colour'), both('grain'), both('spots')].join(' | '))
  // Snow has a violet light in many maps of the game, and is white with us.
  if (!/snow/i.test(title) && is.colour < PALE * was.colour) console.log(`  PALE: the ground has ${Math.round(100 * is.colour / was.colour)} % of the colour of the game's own`)
  writeFileSync(join(values.out, `${title}.json`), JSON.stringify({ grounds, units: units.map(({ cuts, ...unit }) => unit) }, null, 1))
}

/** A ground with less of its colour than that lies under a veil. Morning mist was one: it took a seventh from each lawn, and no count had a morning in it. */
const PALE = 0.95

/** So many grounds for a game: in a longer one somebody has lost. */
const GROUNDS_A_GAME = 6
const places = values.map?.map(map => ({ map, maps: undefined, time: '', fields: [null] as (Field | null)[] })) ?? (values.time.split(',') as Time[]).flatMap(time => {
  const maps = join(values.out, 'maps'), map = writeGrounds(maps, time), fields = values.grounds!.split(',').flatMap(name => (name === 'all' ? FIELDS : [name as Field]))
  return Array.from({ length: Math.ceil(fields.length / GROUNDS_A_GAME) }, (_, i) => ({ map, maps, time, fields: fields.slice(i * GROUNDS_A_GAME, (i + 1) * GROUNDS_A_GAME) }))
})
for (const { map, maps, time, fields } of places) {
  const game = await openGame(folder, { width, height, ratio, isDrawn: true, draw: 'new', maps, models: values.models, art: values.art, enhance: enhances[0]!.toString(16).padStart(3, '0'), settings: { ...BEST, pictures: 1 }, skirmish: { map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 0, speed: 30 } })
  const [part = 0, parts = 1] = values.part.split('/').map(Number)
  try {
    await game.until(5)
    const screen = game.screen()!
    const run = <T>(act: (Engine: EngineType, ...words: never[]) => T, ...words: unknown[]): Promise<T> => game.evaluate<T>(`(${act})(Engine${words.map(word => `, ${JSON.stringify(word)}`).join('')})`)
    const shoot = async (numbers: number[], seconds = 0): Promise<Buffer> => {
      await screen.evaluate(async () => {
        const { player } = self as unknown as { player: import('../../src/browser/d3d8play.ts').Player }
        for (let tapes = 0, last = player.tape; tapes < 4; await new Promise(done => setTimeout(done, 10))) if (player.tape !== last) (last = player.tape, tapes++)
      })
      const { png, waiting } = await screen.evaluate(drawBeside, { numbers, seconds })
      if (seconds > 0 && waiting > 0) console.log(`${waiting} larger pictures have not come: what follows counts some of the game's own in their place`)
      return Buffer.from(png, 'base64')
    }
    for (const field of fields) {
      const title = field ? `${field} by ${time}` : map, found = enhances.map(enhance => ({ enhance, units: [] as Unit[], grounds: [] as [Ground, Ground][] }))
      const which: Which = { columns: COLUMNS, rows: ROWS, isNear: values.near, isAll: values.all, part, parts, words: values.only.split(',').filter(Boolean), level: field ? middleOfField(field) : null, colours: values.colours ? (field ? FIELDS.indexOf(field) : 0) : -1 }
      if (values.driven) {
        await run(place, 0, which)
        for (const isBack of [false, true]) {
          await run(drive, isBack)
          // Only what somebody sees leaves a track.
          for (let i = 0; i < 40; i++) await game.until((await game.frame()) + 10)
        }
      }
      for (let first = 0, number = 0; number === 0 || first > 0; number++) {
        await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(false)')
        first = await run(place, first, which)
        await game.until((await game.frame()) + 25)
        // Where snow lies they have stood for two minutes: it grows on whoever stands, and nobody may be lost in it (rust/draw/src/enhance_lain.rs, which believes half a minute from one picture to the next).
        if (await game.evaluate<boolean>(`Engine.G.TheTerrainRenderObject.getMap().m_textureClasses.some(kind => /snow/i.test(kind?.name ?? ''))`)) {
          for (let i = 0; i < 5; i++) {
            await game.evaluate('for (let i = 0; i < 720; i++) Engine.G.TheGameLogic.UPDATE()')
            await game.until((await game.frame()) + 2)
          }
        }
        await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(true)')
        const spots = await run(look)
        await run(show, true, false)
        // Whose each point is the shapes alone say, our own models among them, when they have come: the first screen once took the outline of the game's man for that of ours. Ground of ours has powder in the wind, breath before mouths and marks of tracks, and light falls on the ground beside a unit too.
        const forms = [0, ...enhances.map(enhance => enhance & 0xf0)]
        const withUnits = await shoot(forms, 240), plain = readPng(withUnits)
        await run(show, false, false)
        const without = await shoot([...forms, ...enhances], 240), empty = readPng(without)
        await run(show, true, true)
        const file = await shoot([0, ...enhances], 240), all = readPng(file), picture = `${title}-${values.part.replace('/', 'of')}-${number}.png`
        writeFileSync(join(values.out, picture), file)
        if (values.keep) for (const [name, png] of [['plain', withUnits], ['empty', without]] as const) writeFileSync(join(values.out, picture.replace(/\.png$/, `-${name}.png`)), png)

        const bare = groundOf(labOf(partOf(empty, 0)))
        const [own, ...others] = forms.map((_, k) => ({ rgb: partOf(all, k), lab: labOf(partOf(all, k)), mask: maskOf(labOf(partOf(plain, k)), labOf(partOf(empty, k)), spots) }))
        others.forEach((other, which) => {
          const { units, grounds } = found[which]!
          grounds.push([bare, groundOf(labOf(partOf(empty, forms.length + which)))])
          spots.forEach(({ name, points }, i) => {
            const rgbs = [own!.rgb, other.rgb] as const, labs = [own!.lab, other.lab] as const, masks = [own!.mask, other.mask] as const
            if (masks.some(({ sizes }) => sizes[i]! < 30 * ratio * ratio)) return console.log(`${title}: ${name} is not to be seen`)
            const of = <T>(act: (lab: Float32Array, owner: Uint16Array, box: Box) => T): [T, T] => [0, 1].map(k => act(labs[k]!, masks[k]!.owner, masks[k]!.boxes[i]!)) as [T, T]
            const box = masks[1].boxes[i]!, paint = paintOf(rgbs, masks.map(({ owner }) => owner), i + 1, box, points)
            units.push({ name, picture, box, numbers: of((lab, owner, box) => measure(lab, owner, i + 1, box)).map((numbers, k) => ({ ...numbers, ...paint[k]! })) as [Numbers, Numbers], nearest: [NaN, NaN], cuts: of((lab, owner, box) => cut(name, lab, owner, i + 1, box)), sizes: [masks[0].sizes[i]!, masks[1].sizes[i]!] })
          })
        })
      }
      for (const { enhance, units, grounds } of found) report(`${title}${enhances.length > 1 ? `, ${enhance.toString(16).padStart(3, '0')}` : ''}`, units, grounds[0]!)
    }
  } finally {
    await game.close()
  }
}
if (table.length > 0) console.log(`${'the middle change in %, and how many lose over 5 %'}\n${'ground'.padEnd(24)} |      within |        over | outline seen | light | colour | grain | spots as large as a tank\n${table.join('\n')}`)
