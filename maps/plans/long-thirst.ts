// The Long Thirst, for 32. Two countries of table lands face each other over a dry river bed, and the oil lies in between. Bases stand in box canyons, and rocks that can be climbed look down on the river bed.

import { cars, sounds, yards } from '../../tools/maps/scape/dress.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import { levels } from '../../tools/maps/scape/land.ts'
import { day } from '../../tools/maps/scape/lights.ts'
import type { Plan } from '../../tools/maps/scape/making.ts'
import type { Palette } from '../../tools/maps/scape/paint.ts'
import { tables } from '../../tools/maps/scape/rises.ts'
import { Scene } from '../../tools/maps/scape/scene.ts'
import { between, clamp, curve, type Place, soft } from '../../tools/maps/scape/shape.ts'

const PITCH = 1680, FRONT = 2780, BACK = 4500, HIGH = 1720, BED = 24

function make(): Scene {
  const make = new Scene(23, { across: 14300, up: 11200 }, 200, 4600)
  // Each base, its own well and its second supplies
  make.still([-1, 1].flatMap(side => Array.from({ length: 8 }, (_, c) => {
    const x = (c - 3.5) * PITCH, inner = c % 2 ? -1 : 1
    return [[x, FRONT], [x + inner * 30, FRONT - 580], [x - inner * 390, FRONT + 120], [x - inner * 60, BACK], [x - inner * 60, BACK + 540], [x - inner * 390, BACK + 120]].map(([x, y]): Place => [side * x!, side * y!])
  })).flat(), 500)
  const { land, dice } = make
  const small = make.layers(1, 280, 3), wide = make.layers(2, 1300, 2), nooks = make.layers(6, 520, 2), mid = make.place([0, 0])
  land.field((x, y) => 1130 + 380 * wide(x, y) - Math.abs(y - mid[1] - 300 * wide(x + 900, 77)), () => BED, { blend: 90 })
  const tracks: Place[][] = [], highs: { place: Place; ramp: Place[]; foot: Place }[] = [], bases: { front: Place; back: Place; canyon: number; inner: number; side: number; at: (x: number, y: number) => Place; x: number }[] = []
  for (const side of [-1, 1]) {
    const at = (x: number, y: number): Place => [side * x, side * y]
    for (let c = 0; c < 8; c++) {
      const x = (c - 3.5) * PITCH, inner = c % 2 ? -1 : 1, front = at(x, FRONT), back = at(x + inner * -60, BACK), canyon = x + inner * (PITCH / 2)
      bases.push({ front, back, canyon, inner, side, at, x })
      make.floor([front], { width: 1120, level: 44, blend: 60, firm: 5 })
      make.floor([back], { width: 1120, level: 52, blend: 60, firm: 5 })
      const track = (points: Place[], width: number | ((way: number) => number), level: number | ((way: number) => number), isTrack = true): void => {
        const line = curve(points, 40)
        if (isTrack) tracks.push(line)
        make.floor(line, { width, level, blend: 50 })
      }
      // The canyon that each two columns share, and the mouths of the four bases in it.
      if (inner > 0) track([5000, 4350, 3600, 2800, 1900, 900].map((y, k) => at(canyon + (k === 0 || k === 5 ? 0 : dice.from(-90, 90)), y)), way => 270 + 60 * Math.sin(way / 260 + c), levels([0, 52], [1400, 48], [2300, 40], [3300, BED]))
      track([front, at(canyon, FRONT + 200)], 260, levels([500, 44], [800, 42]))
      track([back, at(canyon, BACK + 100)], 260, 52)
      // Through the rock between the two of a column.
      track([front, at(x + inner * dice.from(20, 130), (FRONT + BACK) / 2), back], 190, levels([500, 44], [1200, 52]))
      // Its own way down into the river bed.
      track([front, at(x - inner * 60 + dice.from(-60, 60), FRONT - 700), at(x - inner * 120 + dice.from(-80, 80), 1700), at(x - inner * 60, 900)], 240, levels([480, 44], [1500, BED]))
      make.start(front, [[at(x, 1200), at(x - inner * 100, 1700), front], [at(canyon, 3300), at(canyon, FRONT + 200), front], [at(canyon, 1500), at(canyon, FRONT + 200), front]])
      make.start(back, [[at(canyon, 3300), at(canyon, BACK + 60), back], [at(x - inner * PITCH, BACK), back], [at(canyon, 3300), at(canyon, BACK + 60), back]])
      // Ways to the neighbours on the other side.
      if (inner < 0 && c < 7) {
        track([front, at(x + PITCH / 2, FRONT + dice.from(120, 260)), at(x + PITCH, FRONT)], 210, 44)
        track([back, at(x + PITCH / 2, BACK + dice.from(-260, -120)), at(x + PITCH, BACK)], 210, 52)
      }
      // The outermost ones have a canyon along the edge of the map instead, which leads around the end of the river bed too.
      if (c === 0 || c === 7) {
        const out = Math.sign(x) * (Math.abs(x) + 830)
        track([back, at(out, BACK - 200), at(out, 3500), at(out + dice.from(-60, 60), 2600), at(out, 1700), at(out - Math.sign(x) * 200, 700)], 230, levels([500, 52], [1600, 44], [3600, BED]))
      }
      make.floor([at(x + inner * 30, FRONT - 560)], { width: 460, level: 44, blend: 50 })
      make.floor([at(x - inner * 60, BACK + 520)], { width: 460, level: 52, blend: 50 })
      // Room for goods in the river bed, however far the rocks come out.
      make.floor([at(x - inner * 330, 830), at(x - inner * 330, 560)], { width: 440, level: BED, blend: 50 })
      // A rock beside each front base that one can climb from the river bed.
      const high = at(x + inner * 420, HIGH), ramp = curve([at(x + inner * 330, 980), at(x + inner * 420, 1250), high], 40)
      highs.push({ place: high, ramp, foot: at(x + inner * 330, 900) })
      make.floor([high], { width: 400, level: 98, blend: 30, firm: 8 })
      make.floor(ramp, { width: 150, level: levels([60, BED], [640, 98]), blend: 30, firm: 4 })
    }
  }
  // Rocks that the river has left standing.
  const goods = bases.flatMap(({ x, inner, side }): Place[] => [[side * (x - inner * 330), side * 830], [side * (x + inner * 330), side * 250], [side * (x + inner * 330), side * 900]])
  for (let k = 0, tries = 0; k < 9 && tries < 200; tries++) {
    const x = 500 + k * 700 + dice.from(-260, 260), y = dice.from(240, 700) * (dice.isTrue(0.5) ? 1 : -1), long = dice.from(50, 210), up = dice.from(-110, 110)
    if ([1, -1].some(side => goods.some(place => between(place, [side * x, side * y]) < long + 190))) continue
    k++
    for (const side of [-1, 1]) make.ridge(curve([[side * (x - long), side * (y - up)], [side * x, side * (y + dice.from(-40, 40))], [side * (x + long), side * (y + up)]], 40), way => 150 + 60 * Math.sin(way / 90 + k))
  }
  land.raise((x, y) => 34 * small(x, y) + 170 * Math.max(0, nooks(x, y) + 0.05) + 8, tables(5))
  land.wear(dice, 160000, at => land.far[at]! > 25, 0.2)
  // Dunes in the bed, softer than any wheel minds.
  const dunes = make.layers(9, 380, 2)
  land.ripple(dunes, at => (land.height[at]! < 32 ? 5 * soft(40, 200, land.room[at]!) : 1.5 * soft(40, 200, land.room[at]!)))

  // Goods.
  for (const { front, back, canyon, inner, at, x } of bases) {
    make.base(front, at(x, 0), -inner)
    make.base(back, at(x, 0), -inner)
    make.dock(make.place(at(x - inner * 330, 830)), make.place(at(x, 700)))
    make.dock(make.place(at(x - inner * 390, FRONT + 120)), make.place(front))
    make.dock(make.place(at(x - inner * 390, BACK + 120)), make.place(back))
    if (inner > 0) make.tech('TechRepairbay', make.place(at(canyon, 4930)), 0, 40, 40)
    make.derrick(make.place(at(x + inner * 330, 250)))
    // One straight in front of each front base, and behind each of the others, so that it is the nearest wherever the barracks stands. All others are far behind it: of two that are about as near computers take both at once, and that start earns a quarter more.
    make.derrick(make.place(at(x + inner * 30, FRONT - 580)))
    make.derrick(make.place(at(x - inner * 60, BACK + 540)))
    if (inner > 0) make.derrick(make.place(at(canyon, 3700)))
  }
  // On each rock heaps of supplies, and nothing that one can capture: computers send their first soldiers to what lies nearest as the crow flies, and the way up is four times as long.
  for (const { place } of highs) make.piles(make.place(place))
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) make.derrick(make.place([side * (900 + k * 1500), side * (120 + 60 * (k % 2))]))
    make.tech('TechOilRefinery', make.place([side * 420, side * 330]), side > 0 ? 0 : Math.PI)
    make.tech('TechHospital', make.place([side * 3300, side * -330]), 0.5)
    make.tech('TechReinforcementPad', make.place([side * 5400, side * -160]), 0)
    for (const x of [1500, 4300]) make.tech('TechArtilleryPlatform', make.place([side * x, side * -160]), side * 1.57, 40, 40)
    make.piles(make.place([side * 2100, side * -250]), 4)
    make.piles(make.place([side * 4400, side * 330]), 4)
  }

  // The railway and the road in the river bed, tracks everywhere else.
  const rails = curve(Array.from({ length: 17 }, (_, k): Place => [(k - 8) * 930, -30 + 90 * Math.sin((k - 8) / 2.6)]), 40), road = curve(Array.from({ length: 17 }, (_, k): Place => [(k - 8) * 930, 60 + 260 * Math.sin((k - 8) / 1.9)]), 40)
  make.road('TrainTrack', make.line(rails), { width: 36, worn: 'sandStones', shoulder: 5 })
  make.road('TwoLaneOld', make.line(road), { width: 44 })
  for (const line of tracks) make.road('DirtRoad', make.line(line), { width: 50, worn: 'sandPale', shoulder: 0 })
  for (const { ramp, foot } of highs) make.road('DirtRoadTracks2', make.line([foot, ...ramp.slice(0, -3)]), { width: 50, worn: null, side: 40 })
  for (const [k, name] of ['TrainCar02', 'TrainTank', 'TrainTank', 'TrainCoal', 'TrainCar03', 'TrainCar03', 'TrainTank', 'TrainCar04'].entries()) {
    const n = 60 + k * 2, a = make.place(rails[n]!), b = make.place(rails[n + 1]!)
    make.thing(name, a, Math.atan2(b[1] - a[1], b[0] - a[0]))
  }

  // The oil town in the middle, and mud villages further out.
  const town = [[-620, -330], [-240, -390], [180, -330], [560, -420]] as Place[], long = make.line(curve(town, 40))
  make.road('SandRoad1', long, { width: 40, worn: 'yard' })
  make.houses(long, HOUSES.dusty, { gap: [4, 14], width: 52 })
  make.houses(make.line(road.slice(150, 200)), [...HOUSES.dusty, ...HOUSES.works], { gap: [8, 40], width: 60, empty: 0.2 })
  for (const x of [-300, 240]) {
    make.road('SandRoad1', make.line([[x, -370], [x + 30, 40]]), { width: 40, worn: 'yard' })
    make.houses(make.line([[x, -350], [x + 30, 20]]), HOUSES.dusty, { gap: [4, 14], width: 52, ends: 40 })
  }
  for (const side of [-1, 1]) for (const [x, y] of [[2800, 480], [5000, -420]] as const) {
    const lane = make.line(curve([[side * (x - 330), side * y], [side * x, side * (y + 50)], [side * (x + 330), side * (y - 30)]], 40))
    make.road('SandRoad1', lane, { width: 40, worn: 'yard' })
    make.houses(lane, HOUSES.mud, { gap: [3, 16], width: 50 })
    make.houses(lane, HOUSES.mud, { gap: [6, 40], width: 150, empty: 0.3 })
  }
  // Tanks, barrels and wrecks around the wells of the oil town.
  const town_ = make.from([0, -120])
  yards(make, [{ name: 'OilStorageTank01', long: 24, deep: 24 }, { name: 'GasStorageTank01', long: 20, deep: 20 }, { name: 'BigWoodenBarrels', long: 8, deep: 8 }, { name: 'Barrel', long: 5, deep: 5 }, { name: '55GallonDrum', long: 5, deep: 5 }, { name: 'ShippingContainer01', long: 22, deep: 12 },
    { name: 'ShippingContainer03', long: 22, deep: 12 }, { name: 'CarScrap', long: 14, deep: 10 }, { name: 'Crate', long: 6, deep: 6 }, { name: 'TirePile', long: 10, deep: 10 }], 85, (x, y) => 0.4 * soft(1150, 700, town_(x, y)))
  cars(make, long, 160)
  cars(make, make.line(road), 1100)
  sounds(make, ['Amb_DesertNatureWindThinLoop', 'Amb_DesertNatureDayInsects2', 'Amb_DesertNatureDayInsects3', 'Amb_DesertNatureWindThickLoop'], 1500)
  const oasis = make.layers(31, 460, 3)
  make.plant({ kinds: TREES.palms, apart: 44, density: (x, y) => { const at = land.index(x, y); return land.far[at] === 0 && land.height[at]! < 60 ? clamp(oasis(x, y) * 1.8 - 0.75, 0, 0.45) : 0 } })
  make.plant({ kinds: TREES.dry, apart: 60, density: (x, y) => { const at = land.index(x, y); return land.far[at]! > 0 ? (land.far[at]! < 500 ? 0.05 : 0) : land.room[at]! < 90 ? 0.26 : 0.09 + 0.2 * Math.max(0, oasis(x, y)) } })
  make.plant({ kinds: STONES.brown, apart: 60, density: (x, y) => { const at = land.index(x, y); return land.far[at] === 0 && land.room[at]! < 55 ? 0.16 : land.far[at]! > 0 && land.far[at]! < 120 ? 0.04 : 0 } }, { slope: 0.9 })
  return make
}

const DRY: Palette = {
  ground: 'sand', bed: 'sandWet', shore: 'sandWet', bank: 'sandGrass', scree: 'sandScree', cliff: 'sandCliff', wild: 'sandTop', top: 'sandCliffPale', high: 112, worn: 'earth', yard: 'sandStones',
  patches: [{ ground: 'sandRocky', size: 900, share: 0.4 }, { ground: 'sandPale', size: 1100, share: 0.24 }, { ground: 'sandGrass', size: 460, share: 0.16 }, { ground: 'sandStones', size: 380, share: 0.12 }],
}
const RIVER: Palette = { ...DRY, ground: 'sandPale', patches: [{ ground: 'sand', size: 900, share: 0.36 }, { ground: 'sandCracked', size: 620, share: 0.4 }, { ground: 'sandWaves', size: 700, share: 0.2 }, { ground: 'sandBush', size: 420, share: 0.12 }] }

export const plan = {
  name: 'The Long Thirst', players: 32, first: [3, 5, 11, 13, 19, 21, 27, 29], make,
  look: ({ land }) => ({
    order: ['sand', 'sandPale', 'sandRocky', 'sandCracked', 'sandWaves', 'sandWet', 'sandGrass', 'sandBush', 'sandStones', 'earth', 'sandScree', 'sandTop', 'sandCliff', 'sandCliffPale'],
    palette: at => (land.height[at]! < 33 && land.far[at] === 0 ? RIVER : DRY),
    time: 2, lights: day([1, 0.95, 0.82], [0.34, 0.31, 0.29], [-0.82, 0.3, -0.52]),
  }),
} satisfies Plan
