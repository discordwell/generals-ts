import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { property, readMap } from '../src/formats/map.ts'
import { asked } from '../tools/maps/asked.ts'
import { nearestTo } from '../tools/maps/check.ts'
import type { MapFile, MapThing } from '../tools/maps/mapfile.ts'
import { type Point, distance, isInside } from '../tools/maps/shape.ts'
import { Grid, waysFor } from '../tools/maps/ways.ts'

const SIZE = 400, AT: Point[] = [[1000, 1000], [3000, 1000], [1000, 3000], [3000, 3000]]
const thing = (name: string, x: number, y: number): MapThing => ({ name, x, y, angle: 0, flags: 0, properties: {} })
/** Flat land with four starts, each with two places for supplies and a well beside it, all on the same side. */
function land(wells: (at: Point) => Point = ([x, y]) => [x + 600, y]): Pick<MapFile, 'width' | 'height' | 'border' | 'heights' | 'areas' | 'things' | 'starts'> {
  const things = AT.flatMap(at => [thing('SupplyDock', at[0] - 300, at[1]), thing('SupplyDock', at[0], at[1] - 600), thing('TechOilDerrick', ...wells(at))])
  return { width: SIZE, height: SIZE, border: 0, heights: new Uint8Array(SIZE * SIZE).fill(16), areas: [], things, starts: AT.map((at, n) => ({ number: n + 1, at, front: [2000, 2000] })) }
}
const withWays = (file: ReturnType<typeof land>): Parameters<typeof asked>[0] & typeof file => {
  const { things, areas, links } = waysFor(file)
  return { ...file, things: [...things, ...file.things], areas: [...file.areas, ...areas], links }
}

test('a map that is made here has all that the scripts of computer players ask for', () => {
  const file = withWays(land())
  assert.deepEqual(asked(file, new Grid(file)), [])
})

// Where the zone holds no tech building the original sends those who shall take one to the corner of the map: computers then never had any oil.
test('the place where armies meet lies between neighbours and holds the nearest well of its base', () => {
  const file = withWays(land())
  for (const { number, at } of file.starts) {
    const outline = file.areas.find(({ name }) => name === `CombatZone${number}`)!.points.map(([x, y]): Point => [x, y]), near = Math.min(...AT.filter(other => other !== at).map(other => distance(at, other)))
    assert.ok(isInside(outline, [at[0] + 600, at[1]]), `the well of ${number}`)
    assert.ok(!isInside(outline, at), `the base of ${number} itself`)
    assert.ok(outline.every(p => distance(p, at) < near), `it ends before the neighbour of ${number}`)
  }
})

test('what a map lacks is named', () => {
  const file = withWays(land()), grid = new Grid(file), without = (name: RegExp): string => asked({ ...file, areas: file.areas.filter(area => !name.test(area.name)) }, grid).join('; ')
  assert.match(without(/^CombatZone2$/), /^start 2: no CombatZone2$/)
  assert.match(without(/^InnerPerimeter3$/), /^start 3: no InnerPerimeter3 around it$/)
  assert.match(asked({ ...file, things: file.things.filter(({ name, y }) => name !== 'SupplyDock' || y !== 400) }, grid).join('; '), /start 1: no second supplies near by/)
  const far = { ...file, things: [...file.things.filter(({ name }) => name !== 'TechOilDerrick'), thing('TechOilDerrick', 3900, 3900)] }
  assert.match(asked(far, grid).join('; '), /start 1: CombatZone1 does not hold the nearest tech building, so nobody takes it; start 1: no tech building is near enough for the scripts/)
})

// On Meridian the starts at the gates to the sea had a well and a dock more than those at the gates between two countries, and earned a tenth more among sixty-four.
test('what lies nearer to one start than to all others is counted, and a well more before one gate is seen', () => {
  const file = withWays(land()), of = (things: MapThing[]): { wells: number; sources: number }[] => file.starts.map(({ at }) => nearestTo(at, { starts: file.starts, things: [...file.things, ...things] }))
  assert.deepEqual(of([]), AT.map(() => ({ wells: 1, sources: 2 })))
  const heaps = [[0, 0], [40, 0], [0, 40], [40, 40]].map(([x, y]) => thing('SupplyPileSmall', 1700 + x!, 1500 + y!))
  assert.deepEqual(of([thing('TechOilDerrick', 1800, 1200), ...heaps]), [{ wells: 2, sources: 3 }, ...AT.slice(1).map(() => ({ wells: 1, sources: 2 }))])
})

// Sixty-four strangers play one match on Meridian. Until 2 January 2027 half of its starts had a well less near them, and 16 had a third enemy at half the distance.
test('on Meridian no start has more near it than another one, nor nearer', () => {
  const { things } = readMap(readFileSync(new URL('../maps/Meridian/Meridian.map', import.meta.url))), places = (name: RegExp): Point[] => things.filter(it => name.test(it.name)).map(({ x, y }) => [x, y])
  const starts = things.filter(it => /^Player_\d+_Start$/.test(String(property(it.properties, 'waypointName')))).map(({ x, y }, n) => ({ number: n + 1, at: [x, y] as Point, front: [0, 0] as Point }))
  const file = { starts, things: things.map(({ name, x, y }) => thing(name, x, y)) }, docks = places(/^SupplyDock$/), wells = places(/^TechOilDerrick$/)
  const far = (at: Point, places: Point[], n: number): number => places.map(p => distance(p, at)).sort((a, b) => a - b)[n]!
  assert.equal(starts.length, 64)
  for (const { number, at } of starts) {
    assert.deepEqual(nearestTo(at, file), { wells: 2, sources: 4 }, `start ${number}`)
    for (const [what, is, usual] of [['first dock', far(at, docks, 0), 450], ['second dock', far(at, docks, 1), 652], ['first well', far(at, wells, 0), 577], ['nearest enemy', far(at, starts.map(it => it.at), 1), 1324]] as const) assert.ok(Math.abs(is - usual) < 10, `${what} of start ${number}: ${is}`)
    assert.ok(far(at, starts.map(it => it.at), 3) > 2400, `a third enemy is near start ${number}`)
  }
})
