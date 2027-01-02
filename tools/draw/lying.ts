// Whether a player sees what lies on the ground as well as in the original: mines, traps, crates with money, the rings of powers, fields of poison and radiation. outline.ts counts who stands; here it is how many points of a thing are
// seen, and how strongly it stands out from the same ground without it, ours against the original's at the same moment. Less than 95 of 100 is a fault: somebody drives into what he would have seen.
//
//   node tools/draw/lying.ts FOLDER --map NAME [--map NAME ...] [--enhance 324] [--spots 4] [--zoom 1] [--time night] [--size 1440x900] [--out FOLDER]
//
// They lie on so many places of a map, from the most level one to the most uneven one. What they are the kinds of the rules say (KINDOF_MINE ...), not their names. --out keeps the pictures, the original's on the left. They hold the game's own, and are for whoever has made them.

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { readPng } from '../../judge/png.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { MOST } from '../../src/rust/enhance.ts'
import { drawBeside, openGame } from '../play.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: { map: { type: 'string', multiple: true }, enhance: { type: 'string' }, spots: { type: 'string', default: '4' }, zoom: { type: 'string', default: '1' }, time: { type: 'string', default: 'day' }, size: { type: 'string', default: '1440x900' }, out: { type: 'string' } },
})
if (!folder || !values.map) throw new Error('usage: node tools/draw/lying.ts FOLDER --map NAME')
const [width, height] = values.size.split('x').map(Number) as [number, number], zoom = Number(values.zoom), ours = values.enhance ? parseInt(values.enhance, 16) : MOST

type EngineType = typeof import('../../src/engine/all.ts')
interface Lying { kind: string; x: number; y: number; z: number; radius: number; end: () => void }
interface Spot { kind: string; x: number; y: number; radius: number }
interface Place { x: number; y: number; rough: number }
const COLUMNS = 5, ROWS = 3, STEP = 72

/** So many places without water and houses, far from each other, from the most level one on. Runs in the engine's worker, as the next ones. */
function places(Engine: EngineType, count: number): Place[] {
  const { G, Region3D } = Engine, terrain = G.TheTerrainLogic!, extent = new Region3D(), others: { x: number; y: number }[] = [], all: Place[] = [], found: Place[] = []
  terrain.getExtent(extent)
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) others.push({ x: object.getPosition()!.x, y: object.getPosition()!.y })
  for (let x = extent.lo.x + 300; x < extent.hi.x - 300; x += 50) for (let y = extent.lo.y + 300; y < extent.hi.y - 300; y += 50) {
    if (others.some(other => Math.abs(other.x - x) < 190 && Math.abs(other.y - y) < 150)) continue
    let [rough, bad] = [0, 0]
    for (let i = -160; i <= 160; i += 20) for (let j = -130; j <= 130; j += 20) {
      const high = (right: number, up: number): number => terrain.getGroundHeight(x + i + right, y + j + up)
      if (terrain.isUnderwater(x + i, y + j) || terrain.isCliffCell(x + i, y + j)) bad++
      rough += Math.abs(high(0, 0) - 0.25 * (high(-20, 0) + high(20, 0) + high(0, -20) + high(0, 20)))
    }
    if (bad < 8) all.push({ x, y, rough })
  }
  all.sort((a, b) => a.rough - b.rough)
  for (let k = 0; k < count; k++) {
    const next = all.slice(Math.floor((all.length * k) / count)).find(place => found.every(other => Math.hypot(other.x - place.x, other.y - place.y) > 300))
    if (next) found.push(next)
  }
  Object.assign(G.TheVictoryConditions!, { UPDATE() {} })
  Object.assign(G.TheWritableGlobalData!, { m_enableDynamicLOD: false, m_useCloudMap: false }) // The shadows of clouds go on between two pictures.
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  return found
}
/** Takes away what lies there and looks at the empty place. */
function empty(Engine: EngineType, { x, y }: Place, zoom: number): void {
  const { Coord3D, G } = Engine, here = globalThis as unknown as { lying?: Lying[] }
  for (const thing of here.lying ?? []) thing.end()
  here.lying = []
  G.TheTacticalView!.setZoom(zoom)
  G.TheTacticalView!.lookAt(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
}
/** One of each kind after the other, `first` is the one with which it begins. */
function lay(Engine: EngineType, { x, y }: Place, first: number, [columns, rows, step]: [number, number, number]): void {
  const { Coord3D, G, KindOfType: K, ParticlePriorityType, RadiusDecal } = Engine, here = globalThis as unknown as { lying: Lying[] }, player = G.ThePlayerList!.getLocalPlayer()!, makers: [string, (pos: import('../../src/engine/all.ts').Coord3D) => { radius: number; end: () => void } | null][] = []
  const logic = G.TheGameLogic as unknown as { m_isInUpdate: boolean }, many = new Map<string, number>()
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    const kind = (['KINDOF_MINE', 'KINDOF_DEMOTRAP', 'KINDOF_BOOBY_TRAP', 'KINDOF_CRATE'] as const).find(name => template!.isKindOf(K[name])), own = template
    if (!kind || (kind === 'KINDOF_CRATE' && many.get(kind) === 3)) continue // Of crates there are many, and all look alike.
    many.set(kind, (many.get(kind) ?? 0) + 1)
    makers.push([kind.slice(7).toLowerCase(), pos => {
      logic.m_isInUpdate = true // Only inside a frame of the logic are the bones looked up that a new thing needs.
      const object = G.TheThingFactory!.newObject(own, player.getDefaultTeam())
      logic.m_isInUpdate = false
      if (!object) return null
      object.setPosition(pos)
      object.getDrawable()?.setShadowsEnabled(false)
      return { radius: object.getGeometryInfo().getBoundingCircleRadius(), end: () => G.TheGameLogic!.destroyObject(object) }
    }])
  }
  G.TheInGameUI!.m_radiusCursors.forEach((cursor, i) => {
    if (cursor.m_name === '' || i % 4 !== 2) return
    makers.push(['ring of a power', pos => {
      const decal = new RadiusDecal()
      cursor.createRadiusDecal(pos, 32, player, decal)
      decal.setOpacity(1)
      return { radius: 32, end: () => decal.clear() }
    }])
  })
  // What lies over a place for a while and harms whoever is there, where it is no wider than a ring
  const fields = [...(G.TheParticleSystemManager as unknown as { m_templateMap: Map<string, import('../../src/engine/all.ts').ParticleSystemTemplate> }).m_templateMap.values()].filter(({ m_priority, m_isGroundAligned, m_emissionVolume }) => m_priority === ParticlePriorityType.AREA_EFFECT && m_isGroundAligned && m_emissionVolume.cylinder.radius <= 30)
  for (const field of fields.filter((_, i) => i % 5 === 0)) makers.push(['field', pos => {
    const system = G.TheParticleSystemManager!.createParticleSystem(field)
    system?.setPosition(pos)
    return system && { radius: 28, end: () => system.destroy() }
  }])
  for (let k = 0; k < columns * rows; k++) {
    const [kind, make] = makers[(first + k) % makers.length]!, [i, j] = [Math.fround(x + ((k % columns) - (columns - 1) / 2) * step), Math.fround(y + 15 + ((rows - 1) / 2 - Math.floor(k / columns)) * step)], pos = new Coord3D(i, j, G.TheTerrainLogic!.getGroundHeight(i, j)), made = make(pos)
    if (made) here.lying.push({ kind, x: i, y: j, z: pos.z, ...made })
  }
  G.TheInGameUI!.deselectAllDrawables()
}
function look(Engine: EngineType, zoom: number): Spot[] {
  const { Coord3D, G, ICoord2D } = Engine, view = G.TheTacticalView!
  view.setZoom(zoom)
  return (globalThis as unknown as { lying: Lying[] }).lying.map(({ kind, x, y, z, radius }) => {
    const [on, beside] = [new ICoord2D(), new ICoord2D()]
    view.worldToScreen(new Coord3D(x, y, z), on)
    view.worldToScreen(new Coord3D(x + Math.max(6, radius), y, z), beside)
    return { kind, x: on.x, y: on.y, radius: Math.abs(beside.x - on.x) }
  })
}

const line = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4)), bend = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
/** Lightness and two colours, as the eye sees them apart: CIELAB. */
function labOf(rgb: Uint8Array): Float32Array {
  const lab = new Float32Array(rgb.length)
  for (let at = 0; at < rgb.length; at += 3) {
    const [r, g, b] = [0, 1, 2].map(k => line[rgb[at + k]!]!) as [number, number, number], y = bend(0.2126 * r + 0.7152 * g + 0.0722 * b)
    lab.set([116 * y - 16, 500 * (bend((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505) - y), 200 * (y - bend((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089))], at)
  }
  return lab
}
const middleOf = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? NaN

interface Seen { points: number; strength: number }
const MOMENTS = 3
/** What stands out by less than this on the whole, the original shows nothing of. */
const LEAST = 1500
/** So far apart two colours are another thing and no grain of the ground; and so near to where the original shows a thing ours is looked for. */
const OTHER = 5, BESIDE = 5
/** Points of a thing that are seen, and how strongly all of them together stand out, in the original and in ours. What lies nearer to another one is not its own. */
function seenOf(spot: Spot, spots: Spot[], pictures: { all: Float32Array; bare: Float32Array }[]): Seen[] {
  const { x, y, radius } = spot, reach = Math.round(1.1 * radius) + 4, near = new Set<number>(), apart = ({ all, bare }: (typeof pictures)[0], at: number): number => Math.hypot(all[at]! - bare[at]!, all[at + 1]! - bare[at + 1]!, all[at + 2]! - bare[at + 2]!)
  for (let q = Math.max(BESIDE, Math.round(y - 1.3 * reach)); q < Math.min(height - BESIDE, y + reach); q++) for (let p = Math.max(BESIDE, Math.round(x - reach)); p < Math.min(width - BESIDE, x + reach); p++) {
    if (apart(pictures[0]!, 3 * (q * width + p)) < 3) continue
    const own = Math.hypot(p - x, q - y)
    if (spots.some(other => Math.hypot(p - other.x, q - other.y) < own)) continue
    for (let j = -BESIDE; j <= BESIDE; j++) for (let i = -BESIDE; i <= BESIDE; i++) near.add((q + j) * width + p + i)
  }
  return pictures.map(picture => {
    let [points, strength] = [0, 0]
    for (const at of near) {
      const far = apart(picture, 3 * at)
      if (far >= OTHER) (points++, strength += far)
    }
    return { points, strength }
  })
}

if (values.out) mkdirSync(values.out, { recursive: true })
for (const map of values.map) {
  const game = await openGame(folder, { width, height, isDrawn: true, draw: 'new', rust: '0', enhance: ours.toString(16).padStart(3, '0'), settings: { ...BEST, pictures: 1 }, skirmish: { map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 0, speed: 30 } })
  try {
    await game.until(10)
    const screen = game.screen()!, run = <T>(act: (Engine: EngineType, ...words: never[]) => T, ...words: unknown[]): Promise<T> => game.evaluate<T>(`(${act})(Engine${words.map(word => `, ${JSON.stringify(word)}`).join('')})`)
    const pause = (isHeld: boolean): Promise<unknown> => game.evaluate(`void Engine.G.TheGameLogic.setGamePaused(${isHeld}, false)`)
    const shoot = async (seconds: number, name = ''): Promise<Float32Array[]> => {
      const { png, waiting } = await screen.evaluate(drawBeside, { numbers: [0, ours], seconds }), sheet = readPng(Buffer.from(png, 'base64'))
      if (waiting > 0) console.log(`${waiting} larger pictures have not come`)
      if (values.out && name) writeFileSync(join(values.out, `${map}-${name}.png`), Buffer.from(png, 'base64'))
      return [0, 1].map(which => {
        const rgb = new Uint8Array(3 * width * height)
        for (let y = 0; y < height; y++) rgb.set(sheet.rgb.subarray(3 * (y * sheet.width + which * width), 3 * (y * sheet.width + (which + 1) * width)), 3 * y * width)
        return labOf(rgb)
      })
    }
    if (values.time === 'night') await game.evaluate('void (Engine.G.TheWritableGlobalData.setTimeOfDay(Engine.TimeOfDay.TIME_OF_DAY_NIGHT), Engine.G.TheGameClient.setTimeOfDay(Engine.TimeOfDay.TIME_OF_DAY_NIGHT))')
    const rows = new Map<string, Seen[]>()
    for (const [number, place] of (await run(places, Number(values.spots))).entries()) {
      await pause(false)
      await run(empty, place, zoom)
      await game.until((await game.frame()) + 60)
      await pause(true)
      // The camera goes back to its own height by itself. Seen from another one than what lies there later, the whole ground would count as a thing.
      await run(look, zoom)
      const bare = await shoot(number === 0 ? 240 : 40)
      await pause(false)
      await run(lay, place, number * COLUMNS * ROWS, [COLUMNS, ROWS, STEP * zoom])
      await game.until((await game.frame()) + 75)
      // A mine glints for two thirds of a second in each one and a half, so each thing is taken at the moment at which the original shows the most of it.
      const best: { kind: string; seen: [Seen, Seen] }[] = []
      for (let moment = 0; moment < MOMENTS; moment++) {
        if (moment > 0) await pause(false)
        await game.until((await game.frame()) + 15)
        await pause(true)
        const spots = await run(look, zoom), all = await shoot(moment === 0 ? 40 : 5, `${number}-${moment}`)
        spots.forEach((spot, i) => {
          if (spot.x < 40 || spot.x > width - 40 || spot.y < 40 || spot.y > 0.66 * height) return // Beside the picture, or below the control bar
          const seen = seenOf(spot, spots, [0, 1].map(k => ({ all: all[k]!, bare: bare[k]! }))) as [Seen, Seen]
          if (!best[i] || seen[0].strength > best[i].seen[0].strength) best[i] = { kind: spot.kind, seen }
        })
      }
      for (const { kind, seen: [theirs, own] } of best.filter(Boolean)) if (theirs.strength > LEAST) rows.set(kind, [...(rows.get(kind) ?? []), { points: own.points / theirs.points, strength: own.strength / theirs.strength }])
    }
    console.log(`${map} by ${values.time}, ours against the original's: points that are seen, middle and least; how strongly, middle and least`)
    for (const [kind, all] of rows) {
      const [points, strength] = [all.map(row => row.points), all.map(row => row.strength)], isFault = middleOf(points) < 0.95 || middleOf(strength) < 0.9
      console.log(`  ${kind.padEnd(18)}${String(all.length).padStart(3)}   ${middleOf(points).toFixed(2)} ${Math.min(...points).toFixed(2)}   ${middleOf(strength).toFixed(2)} ${Math.min(...strength).toFixed(2)}${isFault ? '   A FAULT' : ''}`)
    }
  } finally {
    await game.close()
  }
}
