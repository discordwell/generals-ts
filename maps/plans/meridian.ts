// Meridian, for 64. Eight countries around an inland sea, from the snow in the north to the sand in the south. In each of them eight bases stand around a middle of their own:
// first everybody fights at home, and who is left goes out by the gates and meets the others.

import { cars, fields, sounds } from '../../tools/maps/scape/dress.ts'
import type { GroundName } from '../../tools/maps/scape/grounds.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import { levels } from '../../tools/maps/scape/land.ts'
import { day } from '../../tools/maps/scape/lights.ts'
import type { Plan } from '../../tools/maps/scape/making.ts'
import type { Palette } from '../../tools/maps/scape/paint.ts'
import { alps } from '../../tools/maps/scape/rises.ts'
import { type House, Scene, Taken } from '../../tools/maps/scape/scene.ts'
import { clamp, curve, layers, type Place, polar, soft, turn } from '../../tools/maps/scape/shape.ts'

const SEED = 64, LAND = 7720, RING = 1730, FLOOR = 42, WATER = 24, COAST = 2900

/** The kinds of country from south to north, each with where it begins: -1 is the southern edge of the world, 1 the northern one. */
const DESERT = 0, STEPPE = 1, FIELDS = 2, GREEN = 3, AUTUMN = 4, THAW = 5, SNOW = 6
const BEGIN = [-9, -0.44, -0.36, -0.1, 0.08, 0.4, 0.46]
const drift = layers(SEED + 90, 3300, 3), rag = layers(SEED + 91, 260, 3)
/** Which country a place belongs to. `up`: half of the height of the map. */
const country = (x: number, y: number, up: number): number => {
  const t = (y - up) / 10100 + 0.17 * drift(x, y) + 0.05 * rag(x, y)
  let k = DESERT
  while (k < SNOW && t >= BEGIN[k + 1]!) k++
  return k
}

function make(): Scene {
  const make = new Scene(SEED, { across: 20200, up: 20200 }, 230, 6400)
  const local = (k: number) => {
    const home = turn(k * 45 + 22.5)
    return (far: number, degrees: number): Place => {
      const [x, y] = polar(far, degrees)
      return home([LAND + x, y])
    }
  }
  make.still(Array.from({ length: 64 }, (_, n) => local(n >> 3)(RING, (n % 8) * 45 + 22.5)))
  const { land, dice } = make
  const small = make.layers(1, 320, 3), wide = make.layers(2, 1300, 2), bays = make.layers(3, 1400, 3), r = make.from([0, 0])
  const where = (x: number, y: number): number => country(x, y, make.up / 2)
  land.field((x, y) => 4000 + 420 * wide(x, y) - r(x, y), (x, y) => 40 + 6 * wide(x, y), { blend: 100 })
  const gates: Place[][] = []
  for (let k = 0; k < 8; k++) {
    const at = local(k), near = make.from(at(0, 0))
    land.field((x, y) => 2230 + 300 * wide(x, y) - near(x, y), () => FLOOR, { blend: 80 })
    // Ridges between the eight, from the wall inward; each second leaves room for a gate.
    for (let i = 0; i < 8; i++) {
      const isGate = i % 2 === 0, jump = () => dice.from(-4.5, 4.5)
      if (!isGate) make.ridge(curve([2600, 2250, 1900, 1500, 1150].map((far, n) => at(far, i * 45 + (n === 0 ? 0 : n < 3 ? jump() : jump() / 3))), 40), way => 250 + 50 * Math.sin(way / 150 + i + k) - way * 0.09)
      else for (const side of [-1, 1]) make.ridge(curve([2450, 2100, 1800].map((far, n) => at(far, i * 45 + side * (5.5 + n * 1.3))), 40), way => 170 - way * 0.12)
    }
    for (let i = 0; i < 8; i++) {
      const place = at(RING, i * 45 + 22.5), gate = Math.round((i * 45 + 22.5) / 90) * 90, other = i * 45 + 22.5 + Math.sign(i * 45 + 22.5 - gate) * 22.5
      make.floor([place], { width: 1070, level: FLOOR + 4, blend: 60, firm: 5 })
      make.start(place, [[at(560, i * 45 + 22.5), place], [at(1560, gate), place], [at(1000, other), at(1200, i * 45 + 22.5), place]])
    }
  }
  // Two bases lie opposite each other on both sides of a border: a wall between them, and the gate farther out, where the way through it is as long for the pair beside them.
  for (let k = 0; k < 8; k++) make.ridge([6250, 6800, 7400, 7850].map(far => turn(k * 45 + 45)(polar(far, 0))), 220)
  for (let k = 0; k < 8; k++) {
    const at = local(k)
    // The gates: to the inland sea, to both neighbours, and out to the edge of the world.
    const way = (points: Place[], width: number, level: (way: number) => number): void => {
      const line = curve(points, 40)
      gates.push(line)
      make.floor(line, { width, level, blend: 50, firm: 2 })
    }
    way([at(1700, 180), at(2300, 180 + dice.from(-5, 5)), at(3900, 180)], 260, levels([0, FLOOR], [600, 64], [1500, 42]))
    way([at(1700, 90), turn(k * 45 + 45)(polar(LAND * 1.08, 0)), local(k + 1)(1700, -90)], 260, levels([0, FLOOR], [1300, 80], [2600, FLOOR]))
    way([at(1700, 0), at(2150, dice.from(-4, 4)), at(2520, 0)], 240, levels([0, FLOOR], [500, 84]))
    make.floor([at(2520, 0)], { width: 560, level: 84, blend: 50, firm: 4 })
  }
  // Out of the sea to the north and to the south a river, through a gorge between two countries.
  land.raise((x, y) => 28 * small(x, y) + 10, alps(9, { size: 1100, wall: 36, reach: 300 }))
  land.wear(dice, 500000, at => land.far[at]! > 25)
  const isles = Array.from({ length: 4 }, (_, k) => make.from(turn(k * 90 + 45)(polar(1560, 0))))
  land.sea((x, y) => Math.max(1000 + 260 * bays(x + 5000, y) - r(x, y), r(x, y) - 2110 - 280 * bays(x, y), 110 - Math.min(...isles.map(from => from(x, y)))), WATER, { bank: 90, beach: 6 })
  for (const side of [1, -1]) land.flood(make.line(curve([[0, 1900], [330, 2500], [-260, 3150], [40, 3900], [-90, 4700], [130, 5500], [0, 5970], [-130, 6600], [240, 7600], [-260, 8600], [-60, 9700], [100, 10900], [-80, 11400]].map(([x, y]): Place => [side * x!, side * y!]), 40)), way => 170 + 30 * Math.sin(way / 300), WATER, { bank: 40, beach: 6, edge: (x, y) => 14 * small(x, y) })
  // In the middle of each country a small lake, or a rock.
  const lakes = [0, 2, 3, 5]
  for (let k = 0; k < 8; k++) {
    const place = make.place(local(k)(0, 0)), from = make.from(local(k)(0, 0)), shape = layers(SEED + 60 + k, 420, 2)
    if (lakes.includes(k)) land.brush([place], 520, (i, _far, _way, x, y) => {
      const far = from(x, y) - 245 + 90 * shape(x, y)
      if (k === 2) {
        // Frozen.
        if (far < 40) { land.height[i] = land.height[i]! - 5 * soft(40, -20, far); make.colour(i, far < -30 ? 'iceBlue' : far < 12 ? 'ice' : 'snowStones'); make.taken[i] = Taken.field }
      } else land.wet(i, far, WATER, 14, 60, 6)
    })
    else {
      const top = alps(SEED + k, { size: 300, wall: 34, reach: 200, high: () => 0.8 })
      land.brush([place], 420, (i, _far, _way, x, y) => {
        const far = 215 + 90 * shape(x, y) - from(x, y)
        if (far <= 0) return
        land.height[i] = top(x, y, far, land.height[i]!)
        land.far[i] = far
      })
    }
  }
  make.waters.push({ name: 'Sea', level: WATER, points: [[-900, -900], [make.across + 900, -900], [make.across + 900, make.up + 900], [-900, make.up + 900]] })

  // What somebody lives by lies where the plan says, not bent: a start that has it a seventh farther away than another one is a poorer start.
  const exact = (at: ReturnType<typeof local>) => (far: number, degrees: number): Place => { const [x, y] = at(far, degrees); return [x + make.middle[0], y + make.middle[1]] }

  // Goods.
  const crowds = [HOUSES.village, HOUSES.works, HOUSES.alpine, HOUSES.village, HOUSES.town, HOUSES.mud, HOUSES.dusty, HOUSES.town] as readonly (readonly House[])[]
  make.slantsDocks = true
  for (let k = 0; k < 8; k++) {
    const at = local(k), put = (far: number, degrees: number): Place => make.place(at(far, degrees))
    const just = exact(at)
    // And everybody has the same: two docks, a heap and a well of his own, and in the middle of the country one more well and heap that are nearer to him than to anybody else. Nothing lies before the gates: each leads somewhere else, and who had
    // wells before his own earned a tenth more than who had none.
    for (let i = 0; i < 8; i++) {
      const toGate = i % 2 === 0 ? -1 : 1, degrees = i * 45 + 22.5
      make.base(at(RING, degrees), at(0, 0), -toGate, { isBehind: true, dock: 450 })
      make.dock(just(1130, degrees + toGate * 10.5), just(RING, degrees))
      make.derrick(just(1250, degrees - toGate * 12.5))
      make.derrick(just(480, degrees))
      make.piles(just(700, degrees), 4)
    }
    ;['TechOilRefinery', 'TechRepairbay', 'TechArtilleryPlatform', 'TechReinforcementPad'].forEach((name, i) => make.tech(name, just(520, ((i + k) % 4) * 90), dice.from(0, 6)))
    make.tech('TechHospital', just(2560, 0), dice.from(0, 6))
  }
  const isle = (far: number, degrees: number): Place => make.place(polar(far, degrees))
  make.tech('TechOilRefinery', isle(0, 0), 0.7)
  for (let k = 0; k < 4; k++) {
    make.derrick(isle(330, k * 90))
    make.tech(['TechHospital', 'TechArtilleryPlatform', 'TechReinforcementPad', 'TechArtilleryPlatform'][k]!, isle(760, k * 90), k * 1.57)
  }

  // Roads: each country has its own kind.
  const kindAt = ([x, y]: Place): [string, number] => {
    const c = where(x, y)
    return c >= THAW ? ['DirtRoadSnow', 50] : c === AUTUMN ? ['DirtRoad2', 40] : c <= STEPPE ? ['DirtRoad', 50] : ['TwoLaneOld3', 44]
  }
  const circle = (count: number, place: (degrees: number) => Place): Place[] => curve(Array.from({ length: count }, (_, i) => place((i * 360) / count)), 30, true)
  const lanes: { at: ReturnType<typeof local>; lane: Place[]; through: Place[] }[] = []
  for (let k = 0; k < 8; k++) {
    const at = local(k), [kind, width] = kindAt(make.place(at(0, 0)))
    const lane = make.line(circle(24, degrees => at(870 + 40 * Math.sin((degrees * Math.PI) / 60 + k), degrees)))
    make.road(kind, lane, { width })
    for (let i = 0; i < 8; i++) make.road(kind, make.line([at(870 + 40 * Math.sin(((i * 45 + 22.5) * Math.PI) / 60 + k), i * 45 + 22.5), at(RING - 70, i * 45 + 22.5)]), { width, worn: null })
    for (const [i, degrees] of [180, 90, 0].entries()) {
      const gate = gates[k * 3 + i]!
      make.road(kind, make.line([at(870 + 40 * Math.sin((degrees * Math.PI) / 60 + k), degrees), at(1400, degrees), ...gate, ...(i === 1 ? [local(k + 1)(1400, -90), local(k + 1)(870 + 40 * Math.sin((-90 * Math.PI) / 60 + ((k + 1) % 8)), -90)] : [])]), { width, side: 60 })
    }
    // One lane leads through the place in the middle, between the heaps and the wells.
    const from = Math.floor(dice.from(0, 4)) * 90, [begin, end] = [from, from + 90].map(degrees => make.place(at(850, degrees))) as [Place, Place], on = exact(at)
    const through = curve([begin, on(605, from + 18), on(590, from + 45), on(605, from + 72), end], 40)
    make.road(kind, through, { width })
    lanes.push({ at, lane, through })
  }
  // That place: no two countries have built it alike. Its houses follow some of the bends of the road.
  for (const [k, { at, lane, through }] of lanes.entries()) {
    // Not where a ridge ends at the lane: there neighbours go around it.
    const all = lane.length - 1, first = Math.floor(dice.from(0, 4))
    for (let part = 0; part < 3; part++) {
      const long = dice.from(0.09, 0.18), from = ((first + part) % 4) / 4 + 0.16 + dice.from(0, 0.18 - long), street = Array.from({ length: Math.floor(long * all) }, (_, n) => lane[(Math.floor(from * all) + n) % all]!)
      make.houses(street, crowds[k]!, { width: 60, gap: [5, 26], empty: 0.1 })
      make.houses(street, crowds[k]!, { width: 190, gap: [10, 50], empty: 0.3 })
      cars(make, street, 260)
    }
    make.houses(through, crowds[k]!, { width: 60, gap: [5, 24], empty: 0.12, ends: 60 })
    for (let n = 0; n < 5; n++) if (where(...make.place(at(0, 0))) >= STEPPE && where(...make.place(at(0, 0))) <= AUTUMN) fields(make, make.place(at(dice.from(1020, 1220), dice.from(0, 8) * 45)), dice.from(0, 3), undefined, null)
  }
  const coast = circle(48, degrees => polar(COAST + 60 * Math.sin((degrees * Math.PI) / 30), degrees))
  make.road('TwoLaneOld2', make.line(coast), { width: 44 })
  make.road('Cobblestone', make.line(circle(24, degrees => polar(560, degrees))), { width: 36 })
  for (let k = 0; k < 8; k++) make.road('TwoLaneOld2', make.line([turn(k * 45 + 22.5)(polar(COAST, 0)), turn(k * 45 + 22.5)(polar(LAND - 3860, 0))]), { width: 44 })
  for (let k = 0; k < 4; k++) {
    const at = turn(k * 90 + 45)
    make.road('TwoLaneOld2', make.line([at(polar(COAST, 0)), at(polar(1560, 0)), at(polar(850, 0))]), { width: 44 })
    make.road('Cobblestone', make.line([at(polar(870, 0)), at(polar(560, 0))]), { width: 36 })
    make.houses(make.line([at(polar(860, 0)), at(polar(590, 0))]), HOUSES.town, { gap: [3, 9], width: 44, ends: 10 })
    // A harbour where each causeway begins, and one across the river.
    const harbour = (degrees: number): Place => polar(COAST, k * 90 + 45 + degrees)
    make.houses(make.line(curve([-13, -7, 0, 7, 13].map(harbour), 40)), k === 0 || k === 1 ? HOUSES.town : [...HOUSES.town, ...HOUSES.dusty], { gap: [4, 14], width: 60, empty: 0.1 })
    make.houses(make.line(curve([-11, -5, 0, 5, 11].map(degrees => polar(COAST - 190, k * 90 + 45 + degrees)), 40)), HOUSES.works, { gap: [10, 50], width: 40, empty: 0.3, sides: [1] })
    make.houses(make.line(curve([-9, 0, 9].map(degrees => polar(COAST + 210, k * 90 + 45 + degrees)), 40)), HOUSES.village, { gap: [10, 40], width: 50, empty: 0.3 })
  }
  make.houses(make.line(circle(24, degrees => polar(560, degrees))), HOUSES.town, { gap: [3, 9], width: 42, empty: 0.06 })
  make.spread(isle(0, 0), 500, 'cobbles', 0.15)
  cars(make, make.line(coast), 900)
  for (let k = 0; k < 24; k++) {
    const p = make.place(polar(dice.from(2450, 3900), k * 15 + dice.from(-5, 5))), c = where(...p)
    if (c >= STEPPE && c <= AUTUMN) fields(make, p, dice.from(0, 3))
  }
  const by = (low: number, high: number) => (x: number, y: number): number => { const c = where(x, y); return c >= low && c <= high && land.far[land.index(x, y)]! < 300 ? 1 : 0 }
  sounds(make, ['Amb_DesertNatureWindThinLoop', 'Amb_DesertNatureDayInsects2'], 1500, by(DESERT, STEPPE))
  sounds(make, ['Amb_TemperateMeadowBirds', 'Amb_TemperateForestBirds', 'Amb_TemperateForestTreesLoop'], 1500, by(FIELDS, AUTUMN))
  sounds(make, ['Amb_WinterNatureWind', 'Amb_WinterNatureCrows'], 1500, by(THAW, SNOW))

  // What grows.
  const groves = make.layers(31, 680, 3), kinds = [TREES.palms, TREES.dry, TREES.south, TREES.green, TREES.autumn, TREES.pines, TREES.snow] as readonly (readonly string[])[]
  for (let c = DESERT; c <= SNOW; c++) make.plant({ kinds: kinds[c]!, apart: 42, density: (x, y) => {
    const i = land.index(x, y), far = land.far[i]!
    if (far > 520 || where(x, y) !== c) return 0
    const thick = groves(x, y), shore = land.shore[i]!
    if (c === DESERT) return far > 0 ? 0.02 : shore < 160 && shore > 14 ? 0.4 : clamp(thick * 1.6 - 0.75, 0, 0.35)
    if (c === STEPPE) return far > 0 ? 0.06 : clamp(thick - 0.2, 0, 0.3)
    return far > 0 ? clamp(0.36 + thick * 1.1, 0, 0.78) : clamp(thick * 2 - 0.3 + (land.room[i]! < 100 ? 0.28 : 0), 0, 0.72)
  } }, { slope: 1 })
  for (let c = DESERT; c <= SNOW; c++) make.plant({ kinds: kinds[c]!, apart: 170, density: (x, y) => (where(x, y) === c && land.far[land.index(x, y)] === 0 ? 0.24 : 0) })
  for (const [kind, isIn] of [[STONES.brown, (c: number) => c <= STEPPE], [STONES.grey, (c: number) => c > STEPPE && c < THAW], [STONES.snow, (c: number) => c >= THAW]] as const) {
    make.plant({ kinds: kind, apart: 75, density: (x, y) => { const i = land.index(x, y); return land.far[i] === 0 && land.room[i]! < 50 && isIn(where(x, y)) ? 0.16 : 0 } }, { slope: 0.9 })
  }
  return make
}

const palette = (ground: GroundName, patches: [GroundName, number, number][], bank: GroundName, scree: GroundName, cliff: GroundName, wild: GroundName, top: GroundName, high: number, worn: GroundName, yard: GroundName): Palette => ({
  ground, patches: patches.map(([ground, size, share]) => ({ ground, size, share })), bed: 'bedDark', shore: worn, bank, scree, cliff, wild, top, high, worn, yard,
})
const PALETTES: Palette[] = [
  palette('sand', [['sandRocky', 900, 0.4], ['sandGrass', 460, 0.14]], 'sandGrass', 'sandScree', 'sandCliff', 'sandTop', 'sandTop', 118, 'earth', 'sandRocky'),
  palette('sandGrass', [['stubble', 600, 0.4], ['sandRocky', 420, 0.2]], 'sandGrass', 'sandScree', 'sandCliff', 'sandTop', 'sandTop', 118, 'earth', 'stubble'),
  palette('grassDry', [['grassOlive', 800, 0.4], ['stubble', 420, 0.18], ['grass', 560, 0.2]], 'grassOlive', 'greenScree', 'greyCliff', 'grassOlive', 'greyCliff', 122, 'earth', 'stubble'),
  palette('grass', [['grassLight', 900, 0.4], ['grassDry', 700, 0.22], ['grassOlive', 330, 0.12]], 'grassDark', 'greenScree', 'greyCliff', 'grassDark', 'greyCliff', 122, 'earth', 'grassOlive'),
  palette('grassDark', [['leaves', 700, 0.36], ['heath', 520, 0.26]], 'grassDark', 'greenScree', 'lavaBlue', 'heath', 'snowPeak', 128, 'mud', 'heath'),
  palette('snowMeadow', [['snowGrass', 500, 0.45], ['heath', 330, 0.14]], 'snowGrass', 'snowRocks', 'snowCliff', 'snowGrass', 'snowPeak', 120, 'snowDirt', 'snowDirt'),
  palette('snow', [['snowRough', 800, 0.42], ['snowGrass', 560, 0.16]], 'snowRough', 'snowRocks', 'snowCliff', 'snowRough', 'snowPeak', 116, 'snowDirt', 'snowDirt'),
]

export const plan = {
  name: 'Meridian', players: 64, make,
  look: ({ up }) => ({
    order: ['bedDark', 'sand', 'sandRocky', 'sandGrass', 'grassDry', 'grass', 'grassLight', 'grassOlive', 'grassDark', 'leaves', 'heath', 'stubble', 'plough', 'crops', 'earth', 'mud', 'snow', 'snowRough', 'snowMeadow', 'snowGrass', 'snowStones', 'snowDirt', 'ice', 'iceBlue', 'cobbles', 'sandTop', 'sandScree', 'greenScree', 'snowRocks', 'sandCliff',
      'greyCliff', 'lavaBlue', 'snowCliff', 'snowPeak'],
    palette: (_at, x, y) => PALETTES[country(x, y, up / 2)]!,
    time: 2, lights: day([1, 0.95, 0.84], [0.35, 0.34, 0.35], [-0.82, 0.3, -0.52]),
  }),
} satisfies Plan
