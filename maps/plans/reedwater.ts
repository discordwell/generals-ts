// Reedwater, for 32. A lake whose water leaves for the sea by eight arms, and between them eight flat green lands of four bases each. Small towns stand on islands in the arms, a larger one in the lake.

import { cars, fields, sounds } from '../../tools/maps/scape/dress.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import { day } from '../../tools/maps/scape/lights.ts'
import type { Plan } from '../../tools/maps/scape/making.ts'
import type { Palette } from '../../tools/maps/scape/paint.ts'
import { rough } from '../../tools/maps/scape/rises.ts'
import { Scene, Taken } from '../../tools/maps/scape/scene.ts'
import { beside, clamp, curve, lengthOf, type Place, polar, soft, turn } from '../../tools/maps/scape/shape.ts'

const WATER = 16, FRONT = 3450, BACK = 5180, COAST = 6420, LAKESIDE = 2350, MIDDLE = 4400

function make(): Scene {
  const make = new Scene(32, { across: 14000, up: 14000 }, 380, 5200)
  // Each base, its own well and its second supplies
  make.still(Array.from({ length: 16 }, (_, k) => [[FRONT, 10.7], [2600, 12.4], [2560, 6.4], [BACK, 11], [4560, 15.8], [5820, 7]].map(([far, degrees]) => turn((k >> 1) * 45 + 22.5, k % 2 === 1)(polar(far!, degrees!)))).flat(), 600)
  const { land, dice } = make
  const r = make.from([0, 0]), bays = make.layers(3, 1300, 3), small = make.layers(1, 300, 3), hills = make.layers(4, 1000, 2), coast = make.layers(5, 2300, 4)
  land.field(() => 500, (x, y) => 31 + 8 * hills(x, y))
  const bases: [front: Place, back: Place][] = []
  for (let k = 0; k < 8; k++) {
    for (const isMirrored of [false, true]) {
      const at = turn(k * 45 + 22.5, isMirrored)
      const front = at(polar(FRONT, 10.7)), back = at(polar(BACK, 11))
      bases.push([front, back])
      make.floor([front], { width: 1060, level: 31, blend: 80, firm: 6 })
      make.floor([back], { width: 1060, level: 31, blend: 80, firm: 6 })
      make.start(front, [[at(polar(LAKESIDE - 100, 20)), at(polar(LAKESIDE, 12)), front], [at(polar(MIDDLE, 22)), at(polar(MIDDLE, 11)), front], [at(polar(MIDDLE, 0)), at(polar(MIDDLE, 7)), front]])
      make.start(back, [[at(polar(MIDDLE, 22)), at(polar(MIDDLE, 11)), back], [at(polar(MIDDLE, 0)), at(polar(MIDDLE, 7)), back], [at(polar(6000, 19)), at(polar(5900, 13)), back]])
    }
    // A wooded rise parts the bases in front from those behind.
    for (const [from, to] of [[-13.5, -9], [-3.5, 3.5], [9, 13.5]] as const) make.ridge(curve([from, (from + to) / 2, to].map(degrees => turn(k * 45 + 22.5)(polar(4080 + dice.from(-50, 50), degrees))), 40), way => 110 + 40 * Math.sin(way / 90 + k))
  }
  land.raise((x, y) => 25 * small(x, y), rough(3, { wall: 20, more: 26, slow: 0.25 }))
  // The arms: each bends its own way, and parts around an island.
  const arms: Place[][] = []
  for (let k = 0; k < 8; k++) {
    const at = turn(k * 45), bow = dice.from(3, 4.6) * (dice.isTrue(0.5) ? 1 : -1)
    const arm = curve([polar(1900, 0), polar(LAKESIDE, 0.2 * bow), polar(2750, bow), polar(3350, -bow * 0.6), polar(3800, 0), polar(4350, 0), polar(4900, 0), polar(5450, bow * 0.8), polar(6150, 0), polar(7300, 0)].map(at), 40)
    arms.push(arm)
    const length = lengthOf(arm), isle = (way: number): number => soft(1750, 2150, way) * soft(3250, 2850, way)
    for (const side of [-1, 1]) land.flood(make.line(beside(arm, part => side * 320 * isle(part * length))), way => 270 - 45 * soft(700, 1000, way) * soft(2100, 1800, way) - 80 * isle(way) + 240 * soft(3600, length, way) + 26 * Math.sin(way / 210 + k), WATER, { bank: 60, beach: 7, edge: (x, y) => 20 * small(x, y) })
    // Creeks: a pond with reeds in front, an inlet of the sea behind.
    const own = turn(k * 45 + 22.5)
    land.flood(make.line(curve([2700, 3050, 3450, 3850].map(far => own(polar(far, dice.from(-1.8, 1.8)))), 40)), way => 90 + 40 * Math.sin(way / 260 + k), WATER, { bank: 50, beach: 7 })
    land.flood(make.line(curve([7200, 6400, 5700, 5100, 4720].map((far, i) => own(polar(far, i === 0 ? 0 : dice.from(-1.8, 1.8)))), 40)), way => 330 - way * 0.1, WATER, { bank: 50, beach: 7 })
  }
  // The lake with its town, an islet for each bridge to it, and the sea.
  const islets = Array.from({ length: 8 }, (_, k) => make.from(turn(k * 45 + 22.5)(polar(1590, 0))))
  land.sea((x, y) => Math.max(1140 + 190 * bays(x + 4000, y) - r(x, y), r(x, y) - 2050 - 200 * bays(x, y), 95 - Math.min(...islets.map(from => from(x, y)))), WATER, { bank: 80, beach: 6 })
  land.sea((x, y) => COAST + 520 * coast(x, y) - r(x, y), WATER, { bank: 110, beach: 5 })
  for (let k = 0; k < 8; k++) land.ford(make.line([polar(6080, k * 45 - 5), polar(6130, k * 45), polar(6080, k * 45 + 5)]), 190, WATER)
  make.waters.push({ name: 'Sea', level: WATER, points: [[-900, -900], [make.across + 900, -900], [make.across + 900, make.up + 900], [-900, make.up + 900]] })

  // Goods. Each base has supplies of its own, one more place of them outside, and a derrick that its neighbour sees too.
  make.suppliesSide = 248
  bases.forEach(([front, back], n) => {
    const side = n % 2 ? -1 : 1, k = n >> 1, at = (far: number, degrees: number): Place => make.place(turn(k * 45 + 22.5, n % 2 === 1)(polar(far, degrees)))
    const f = make.base(front, [0, 0], side, { dock: 380 }), b = make.base(back, [0, 0], side, { dock: 380 })
    make.dock(at(2560, 6.4), f(0, 0))
    make.dock(at(5820, 7), b(0, 0))
    make.derrick(at(2600, 12.4))
    make.derrick(at(4560, 15.8))
  })
  const isleTown = (k: number, along: number, across: number): Place => { const [x, y] = polar(4350, 0); return make.place(turn(k * 45)([x + along, y + across])) }

  // Roads.
  const ring = (far: number, off = 0): Place[] => curve(Array.from({ length: 64 }, (_, k) => polar(far + off * Math.sin((k / 64) * Math.PI * 16), k * 5.625)), 30, true)
  make.road('TwoLaneOld3', make.line(ring(LAKESIDE)), { width: 44 })
  make.road('TwoLaneOld3', make.line(ring(MIDDLE, 30)), { width: 44 })
  make.road('Cobblestone', make.line(ring(640)), { width: 36 })
  for (let k = 0; k < 8; k++) {
    const own = turn(k * 45 + 22.5)
    make.road('TwoLaneOld3', make.line([polar(LAKESIDE, 0), polar(1590, 0), polar(960, 0)].map(own)), { width: 44 })
    make.road('Cobblestone', make.line([polar(980, 0), polar(640, 0)].map(own)), { width: 36 })
    for (const isMirrored of [false, true]) {
      const at = turn(k * 45 + 22.5, isMirrored)
      make.road('DirtRoad2', make.line(curve([polar(LAKESIDE, 10.4), polar(2800, 11), polar(FRONT - 70, 10.7)].map(at), 30)), { width: 50, worn: null })
      make.road('DirtRoad2', make.line(curve([polar(MIDDLE, 6.6), polar(4180, 6.4), polar(FRONT + 300, 8.6), polar(FRONT + 70, 10.4)].map(at), 30)), { width: 50, worn: null })
      make.road('DirtRoad2', make.line(curve([polar(MIDDLE, 11), polar(BACK - 70, 11)].map(at), 30)), { width: 50, worn: null })
    }
  }

  // Towns on the islands: a street along each, crossed by the road between its bridges.
  for (let k = 0; k < 8; k++) {
    const street = [isleTown(k, -330, 0), isleTown(k, 50, 0), isleTown(k, 290, 0)]
    make.road('Cobblestone', street, { width: 36 })
    make.tech(['TechHospital', 'TechArtilleryPlatform', 'TechReinforcementPad', 'TechRepairbay'][k % 4]!, isleTown(k, -430, 0), (k * Math.PI) / 4, 45, 45)
    make.derrick(isleTown(k, 190, k % 2 ? -120 : 120)) // the next one after their own for both lands beside it
    make.build('GermanTownHall', isleTown(k, 175, k % 2 ? 85 : -85), (k * Math.PI) / 4 + (k % 2 ? Math.PI : 0), 49, 35)
    make.houses(street, HOUSES.town, { gap: [4, 14], width: 40, back: 10 })
    make.houses([isleTown(k, 50, -230), isleTown(k, 50, 230)], HOUSES.town, { gap: [4, 14], width: 48, back: 10 })
    for (const across of [-150, 150]) make.houses([isleTown(k, -300, across), isleTown(k, 280, across)], HOUSES.village, { gap: [20, 60], width: 20, sides: [across > 0 ? 1 : -1], empty: 0.4 })
    make.row(street, 95, ['StreetLamp03'], { by: 26, but: Taken.house })
  }
  // The town in the lake: a square, a ring, eight streets.
  make.tech('TechOilRefinery', make.place([0, 0]), 0.6, 45, 45)
  for (let k = 0; k < 4; k++) make.derrick(make.place(polar(300, k * 90 + 45)))
  for (let k = 0; k < 8; k++) {
    if (k % 2 === 0) make.build('GermanTownHall', make.place(polar(790, k * 45 + 9)), (k * Math.PI) / 4, 49, 35)
    else make.build('EuroHighrise', make.place(polar(800, k * 45 + 12)), (k * Math.PI) / 4, 43, 36)
    make.houses(make.line([polar(1000, k * 45 + 22.5), polar(660, k * 45 + 22.5)]), HOUSES.town, { gap: [3, 9], width: 44, ends: 10 })
  }
  make.houses(make.line(ring(640)), HOUSES.town, { gap: [3, 10], width: 40, back: 9, empty: 0.06 })
  make.houses(make.line(ring(860)), HOUSES.town, { gap: [6, 40], width: 30, sides: [1], empty: 0.2 })
  make.houses(make.line(ring(450)), HOUSES.town, { gap: [6, 30], width: 30, sides: [-1], empty: 0.2 })
  make.spread(make.place([0, 0]), 560, 'cobbles', 0.15)
  // Farms along the roads through the lands, with fields behind them.
  for (let n = 0; n < 16; n++) {
    const at = turn((n >> 1) * 45 + 22.5, n % 2 === 1), place = (far: number, degrees: number): Place => make.place(at(polar(far, degrees)))
    make.houses([place(MIDDLE, 2.5), place(MIDDLE, 5.6)], HOUSES.village, { width: 60, gap: [30, 70], empty: 0.25 })
    make.houses([place(LAKESIDE, 13), place(LAKESIDE, 18.5)], HOUSES.huts, { width: 60, gap: [30, 90], empty: 0.35 })
    if (n % 3 === 0) make.build('GermanWindMill01', place(2520, 3.2), dice.from(0, 6), 29, 29)
    fields(make, place(4610, 6.4), Math.atan2(...(([x, y]: Place): [number, number] => [y, x])(at([1, 0]))))
    fields(make, place(2620, 13.4), dice.from(0, 3))
    fields(make, place(5900, 13.5), dice.from(0, 3))
    fields(make, place(5650, 5.2), dice.from(0, 3))
    fields(make, place(3000, 4.9), dice.from(0, 3))
  }

  // The harbour of the town in the lake, and boats at the islands.
  for (let k = 0; k < 8; k++) {
    const p = make.place(polar(1130 + 10 * (k % 3), k * 45 + 6)), out = make.place(polar(1400, k * 45 + 6))
    make.thing('BoatDocks01', p, Math.atan2(out[1] - p[1], out[0] - p[0]) + Math.PI / 2)
    const boat = make.place(polar(1350, k * 45 - 4))
    if (land.shore[land.index(...boat)]! < -60) make.thing(k % 2 ? 'BoatFishingTrowler' : 'BoatTugboat', boat, dice.from(0, 6), {}, 'teamPlyrCivilian')
  }
  for (let k = 0; k < 6; k++) make.build('ParkBench', make.place(polar(150, k * 60)), (k * Math.PI) / 3, 5, 5, { margin: 1 })
  for (let k = 0; k < 4; k++) make.build(k % 2 ? 'MarketVender01' : 'MarketVender03', make.place(polar(200, k * 90 + 20)), k * 1.57, 12, 12, { margin: 2 })
  cars(make, make.line(ring(640)), 230)
  cars(make, make.line(ring(MIDDLE, 30)), 900)
  cars(make, make.line(ring(LAKESIDE)), 700)
  sounds(make, ['Amb_TemperateMeadowBirds', 'Amb_TemperateForestBirds', 'Amb_TemperateForestTreesLoop', 'Amb_TemperateMeadowAmbientLoop'], 1300, (x, y) => land.shore[land.index(x, y)]!)
  sounds(make, ['Amb_WaterLakeLapping', 'Amb_WaterRiverLoop'], 1100, (x, y) => { const shore = land.shore[land.index(x, y)]!; return shore < 0 && shore > -160 ? 1 : 0 })

  // Trees: along roads and water, in woods, on the rises.
  const groves = make.layers(31, 620, 3)
  const wet = (x: number, y: number): number => { const shore = land.shore[land.index(x, y)]!; return shore > 14 && shore < 90 ? 0.32 + 0.5 * groves(x + 500, y) : 0 }
  make.plant({ kinds: TREES.water, apart: 42, density: (x, y) => (r(x, y) < 620 ? 0 : r(x, y) < 1150 ? 0.12 : wet(x, y)) })
  make.plant({ kinds: [...TREES.green, ...TREES.bushes], apart: 38, density: (x, y) => { const at = land.index(x, y); return land.far[at]! > 0 ? 0.8 : r(x, y) < 1300 ? 0.05 : clamp(groves(x, y) * 2.1 - 0.3, 0, 0.75) } })
  // Single trees in the meadows, and an avenue along both rings.
  make.plant({ kinds: TREES.green, apart: 120, density: () => 0.22 })
  for (const far of [LAKESIDE, MIDDLE]) for (const by of [-42, 42]) make.row(make.line(ring(far, far === MIDDLE ? 30 : 0)), 85, ['TreeDogwood7', 'TreeDogwood2', 'TreeBirch01'], { by, but: 255, loose: 5 })
  make.plant({ kinds: STONES.grey, apart: 90, density: (x, y) => (r(x, y) > 5700 && land.shore[land.index(x, y)]! < 80 ? 0.1 : 0) })
  return make
}

const MEADOW: Palette = {
  ground: 'grass', bed: 'bedDark', shore: 'mud', bank: 'grassDeep', scree: 'grassDark', cliff: 'greenCliff', wild: 'grassDark', top: 'grassDark', high: 200, worn: 'earth', yard: 'grassOlive',
  patches: [{ ground: 'grassLight', size: 900, share: 0.4 }, { ground: 'grassFlowers', size: 520, share: 0.26 }, { ground: 'grassDry', size: 700, share: 0.24 }, { ground: 'grassOlive', size: 330, share: 0.12 }],
}

export const plan = {
  name: 'Reedwater', players: 32, first: [2, 8, 10, 16, 18, 24, 26, 32], make,
  look: () => ({
    order: ['bedDark', 'grass', 'grassLight', 'grassDry', 'grassFlowers', 'grassOlive', 'grassDark', 'grassDeep', 'mud', 'earth', 'stubble', 'plough', 'crops', 'cobbles', 'greenCliff'], palette: () => MEADOW,
    time: 1, lights: day([1, 0.92, 0.74], [0.4, 0.4, 0.42], [0.72, 0.35, -0.62]),
  }),
} satisfies Plan
