// Cinder Lake, for 16. A dead volcano: sixteen bases stand on the terraces inside the wall of its crater, around the lake. In the lake lies the young cone, with everything that is worth a war.

import { sounds } from '../../tools/maps/scape/dress.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import type { Palette } from '../../tools/maps/scape/paint.ts'
import { levels } from '../../tools/maps/scape/land.ts'
import { day } from '../../tools/maps/scape/lights.ts'
import type { Plan } from '../../tools/maps/scape/making.ts'
import { alps, rough } from '../../tools/maps/scape/rises.ts'
import { Scene, Taken } from '../../tools/maps/scape/scene.ts'
import { clamp, crests, curve, type Place, polar, soft, turn } from '../../tools/maps/scape/shape.ts'

const START = 3780, SHORE = 2820, WALL = 4420, LAKE = 22

function make(): Scene {
  const make = new Scene(16, { across: 10800, up: 10800 }, 160, 5200)
  make.still(Array.from({ length: 16 }, (_, k) => polar(START, k * 22.5 + 11.25)))
  const { land, dice } = make
  const r = make.from([0, 0])
  const large = make.layers(2, 1500, 2), small = make.layers(1, 320, 3), bays = make.layers(3, 1000, 3)

  // The floor of the crater falls in terraces from its wall to the lake.
  land.field((x, y) => Math.min(WALL + 230 * large(x, y) - r(x, y), r(x, y) - 2480 + 210 * bays(x, y)), (x, y) => 36 + 24 * soft(2950, 3350, r(x, y) + 120 * small(x, y)))
  land.field((x, y) => 1180 + 260 * bays(x + 7000, y) - r(x, y), () => 40, { blend: 80 })
  // Old streams of lava between the bases. No two look the same; what counts, their gaps, is.
  for (let k = 0; k < 16; k++) {
    const isPair = k % 2 === 0, at = turn(k * 22.5)
    const wide = dice.from(0, 6)
    make.ridge(curve([4900, 4500, 4100, 3700, 3320, 2990].map((far, i) => at(polar(far, i < 1 ? 0 : dice.from(-2.4, 2.4)))), 40), way => (isPair ? 250 : 190) + 70 * Math.sin(way / 170 + wide) - 90 * soft(1500, 1950, way))
    for (let spur = 0; spur < 3; spur++) {
      const far = dice.from(3200, 4100), side = dice.isTrue(0.5) ? 1 : -1
      make.ridge(curve([polar(far, 0), polar(far - 90, side * dice.from(2, 3)), polar(far - dice.from(180, 330), side * dice.from(3.4, 4.6))].map(at), 40), way => 130 - way * 0.25)
    }
  }
  const ups: Place[][] = []
  for (let k = 0; k < 8; k++) {
    const pair = turn(k * 45), gap = turn(k * 45 + 22.5)
    // High up behind each two of them a hollow in the wall.
    make.floor([pair(polar(4560, 0))], { width: 560, level: 98, blend: 40, firm: 6 })
    make.floor(curve([polar(START - 60, -8), polar(3420, -3), polar(3420, 3), polar(START - 60, 8)].map(gap), 40), { width: 200, level: 60, blend: 40 })
    for (const isMirrored of [false, true]) {
      const at = turn(k * 45, isMirrored), start = polar(START, 11.25)
      make.floor([at(start)], { width: 1080, level: 60, blend: 60, firm: 5 })
      const up = curve([start, polar(4260, 7.5), polar(4500, 3.6), polar(4560, 0)].map(at), 40)
      ups.push(up)
      make.floor(up, { width: 200, level: levels([420, 60], [900, 98]), blend: 40, firm: 2 })
      make.start(at(start), [[at(polar(2500, 14)), at(polar(SHORE, 12)), at(start)], [at(polar(START - 60, 33)), at(polar(3420, 22.5)), at(start)], [...up].reverse()])
    }
  }
  make.floor(curve(Array.from({ length: 48 }, (_, k) => polar(SHORE, k * 7.5)), 60, true), { width: 330, level: 36, blend: 60 })
  // Eight ways to the island: banks of ashes, every second one with a gap for a bridge.
  const banks: Place[][] = []
  for (let k = 0; k < 8; k++) {
    const way = turn(k * 45 + 22.5), bow = (k % 2 ? 1 : -1) * dice.from(5, 13), isBridge = k % 2 === 0
    const line = curve((isBridge ? [polar(SHORE, 0), polar(2350, bow * 0.3), polar(1950, bow * 0.5), polar(1600, bow * 0.5), polar(1200, bow * 0.3), polar(950, 0)]
      : [polar(SHORE, 0), polar(2350, bow * 0.3), polar(1800, bow), polar(1300, bow), polar(950, bow * 0.3)]).map(way) as Place[], 50)
    banks.push(line)
    const width = (at: number): number => (isBridge ? 170 - 700 * soft(800, 860, at) * soft(1200, 1140, at) : 150 + 70 * Math.sin(at / 160 + k))
    make.floor(line, { width, level: levels([0, 36], [500, 32], [1200, 32], [1700, 40]), blend: 40 })
  }
  const cone = make.from([110, -70]), gullies = crests(21, 240, 4)
  const wall = alps(5, { high: (x, y) => 1 - 0.55 * soft(5600, 7600, r(x, y)) }), lava = rough(6)
  land.raise((x, y) => 28 * small(x, y) + 14, (x, y, far, foot) => {
    const out = r(x, y)
    if (out < 2700) return foot - 40 * soft(0, 60, far)
    const isWall = soft(4300, 4700, out)
    return lava(x, y, far, foot) * (1 - isWall) + wall(x, y, far, foot) * isWall
  })
  // The cone stands a little aside.
  for (let at = 0; at < land.height.length; at++) {
    const x = (at % land.across) * 10, y = Math.floor(at / land.across) * 10, far = cone(x, y) + 40 * small(x, y)
    if (far > 620) continue
    const up = clamp((620 - far) * 0.55 * (0.75 + 0.5 * gullies(x, y)) + 30 * soft(620, 590, far), 0, 116)
    land.height[at] = 40 + up - 62 * soft(230, 90, far)
    land.far[at] = Math.max(1, 620 - far)
  }
  land.wear(dice, 260000, at => land.far[at]! > 25)
  land.sea((x, y) => {
    if (r(x, y) > 2900) return 1e6
    const at = land.index(x, y)
    return land.far[at] === 0 || cone(x, y) < 700 ? 40 : 30 - land.far[at]!
  }, LAKE, { deep: 16, bank: 60, beach: 5 })
  make.waters.push({ name: 'Lake', level: LAKE, points: make.line(Array.from({ length: 40 }, (_, k) => polar(2790, k * 9))) })

  // Goods.
  for (let k = 0; k < 8; k++) {
    const pair = turn(k * 45)
    make.derrick(make.place(pair(polar(4600, 0))))
    make.piles(make.place(pair(polar(4470, 1.6))), 3)
    for (const isMirrored of [false, true]) {
      const at = (far: number, degrees: number): Place => make.place(turn(k * 45, isMirrored)(polar(far, degrees)))
      const base = at(START, 11.25), shore = at(SHORE, 11.25)
      make.supplies(base, Math.atan2(shore[1] - base[1], shore[0] - base[0]))
      make.dock(at(SHORE + 330, 8.2), base)
      // Clearly nearer than the next one: where two are about as near computers take both at once, and earn more than the others.
      make.derrick(at(3130, 15.6))
      make.claim(make.near([at(START, 11.25)], 470), Taken.base)
      make.spread(at(START, 11.25), 150, 'worn', 0.7)
    }
  }
  for (let k = 0; k < 4; k++) {
    const at = (far: number, degrees: number): Place => make.place(turn(k * 90)(polar(far, degrees)))
    // Computers go for what lies nearest to them on the island, so that is oil for each of them.
    make.derrick(at(1075, 0))
    make.derrick(at(1075, 45))
    make.tech(['TechHospital', 'TechArtilleryPlatform', 'TechOilRefinery', 'TechArtilleryPlatform'][k]!, at(870, 45), k * 1.57 + 0.4, 45, 45)
    make.piles(at(1000, 68), 4)
  }

  // Roads: along the shore, over the banks, and up to each base.
  const shore = curve(Array.from({ length: 48 }, (_, k) => polar(SHORE + 20 * (k % 3), k * 7.5)), 30, true)
  make.road('GravelRoad', make.line(shore), { width: 40, off: 7 })
  make.road('GravelRoad', make.line(curve(Array.from({ length: 24 }, (_, k) => polar(790 + 20 * (k % 2), k * 15)), 30, true)), { width: 40, off: 7 })
  banks.forEach(line => make.road('GravelRoad', make.line([...line.slice(1, -1), turn(0)(polar(800, (Math.atan2(line.at(-1)![1], line.at(-1)![0]) * 180) / Math.PI))]), { width: 40, bridge: 'EuropeanBridgeWide', off: 7 }))
  for (let k = 0; k < 8; k++) for (const isMirrored of [false, true]) make.road('DirtRoad2', make.line(curve([polar(SHORE, 11.25), polar(3250, 11.7), polar(START - 70, 11.25)].map(turn(k * 45, isMirrored)), 30)), { width: 50, worn: null })
  ups.forEach(up => make.road('DirtRoad2', make.line(up.slice(14)), { width: 50, worn: null, side: 60 }))

  // A fishing village at every second bank, and huts elsewhere.
  for (let k = 0; k < 8; k++) {
    const at = (far: number, degrees: number): Place => make.place(turn(k * 45 + 22.5)(polar(far, degrees)))
    make.houses([at(SHORE + 30, -5), at(SHORE + 30, 5)], k % 2 ? HOUSES.huts : HOUSES.town, { sides: [1, -1], width: 50, empty: 0.3, gap: [10, 60] })
  }
  // The harbour town of the island, on the side where the cone is furthest away.
  const quay = make.line(curve([polar(1010, 200), polar(1040, 218), polar(1010, 236)], 40)), upper = make.line(curve([polar(810, 196), polar(830, 218), polar(800, 240)], 40))
  make.houses(quay, HOUSES.town, { gap: [4, 14], width: 44 })
  make.houses(upper, HOUSES.town, { gap: [4, 18], width: 50 })
  make.build('SecretResearchLab', make.place(polar(1000, 113)), 2, 30, 50)
  make.build('TallTower02', make.place(polar(1010, 122)), 2, 6, 5)

  const woods = make.layers(31, 620, 3)
  make.plant({ kinds: TREES.autumn, apart: 38, density: (x, y) => {
    const at = land.index(x, y), out = r(x, y)
    if (out > 6100 || (land.far[at]! > 700)) return 0
    if (out < 1500) return cone(x, y) < 640 ? 0 : clamp(woods(x, y) * 1.4 - 0.2, 0, 0.4)
    return clamp(woods(x, y) * 1.9 - 0.12 + (land.far[at]! > 0 ? 0.35 : 0) + (land.room[at]! < 110 ? 0.16 : 0), 0, 0.8)
  } }, { slope: 1.1 })
  make.plant({ kinds: TREES.autumn, apart: 150, density: (x, y) => (r(x, y) < 4600 && r(x, y) > 1300 ? 0.2 : 0) })
  make.plant({ kinds: TREES.dead, apart: 45, density: (x, y) => { const far = cone(x, y); return far < 900 ? 0.24 * soft(900, 600, far) : 0.03 } }, { slope: 0.9 })
  make.plant({ kinds: STONES.grey, apart: 50, density: (x, y) => { const at = land.index(x, y); return r(x, y) > 4700 ? 0 : land.far[at]! > 0 ? (land.far[at]! < 60 ? 0.12 : 0.03) : land.room[at]! < 50 ? 0.2 : land.shore[at]! < 60 ? 0.12 : 0 } }, { slope: 0.9 })
  sounds(make, ['Amb_MountainNatureAmbientLoop', 'Amb_MountainBirds', 'Amb_WinterNatureCrows'], 1500, (x, y) => land.shore[land.index(x, y)]!)
  sounds(make, ['Amb_WaterLakeLapping'], 900, (x, y) => { const shore = land.shore[land.index(x, y)]!; return shore < 0 && shore > -160 ? 1 : 0 })
  return make
}

const ASHES: Palette = {
  ground: 'ash', bed: 'bedDark', shore: 'cinders', bank: 'heathGreen', scree: 'cinders', cliff: 'lavaBlue', wild: 'lava', top: 'lavaTop', high: 128, worn: 'mud', yard: 'mud',
  patches: [{ ground: 'heath', size: 900, share: 0.42 }, { ground: 'heathGreen', size: 620, share: 0.32 }, { ground: 'ashSand', size: 420, share: 0.16 }],
}

export const plan = {
  name: 'Cinder Lake', players: 16, first: [1, 2, 5, 6, 9, 10, 13, 14], make,
  look: () => ({
    order: ['bedDark', 'ash', 'heath', 'heathGreen', 'ashSand', 'mud', 'cinders', 'lava', 'lavaBlue', 'lavaTop'], palette: () => ASHES,
    time: 3, lights: day([1, 0.72, 0.46], [0.38, 0.33, 0.42], [-0.8, -0.24, -0.55], [0.24, 0.22, 0.34]),
  }),
} satisfies Plan
