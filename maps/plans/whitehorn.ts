// Whitehorn, for 16. A valley in winter runs around a mountain. Eight side valleys climb from it, two by two, over four passes to the high bowl under the peak, where a small town lies at a frozen lake.

import { cars, sounds } from '../../tools/maps/scape/dress.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import { levels } from '../../tools/maps/scape/land.ts'
import { day } from '../../tools/maps/scape/lights.ts'
import type { Plan } from '../../tools/maps/scape/making.ts'
import type { Palette } from '../../tools/maps/scape/paint.ts'
import { alps } from '../../tools/maps/scape/rises.ts'
import { Scene, Taken } from '../../tools/maps/scape/scene.ts'
import { along, clamp, curve, lengthOf, type Place, soft } from '../../tools/maps/scape/shape.ts'

const A = 4900, B = 2700

function make(): Scene {
  const make = new Scene(27, { across: 12900, up: 8500 }, 160, 5000)
  const { land, dice } = make
  // The valley: the starts stand along it at even distances, whatever its bends.
  const round = curve(Array.from({ length: 40 }, (_, k): Place => {
    const c = Math.cos((k * Math.PI) / 20), s = Math.sin((k * Math.PI) / 20)
    return [A * Math.sign(c) * Math.abs(c) ** 0.86, B * Math.sign(s) * Math.abs(s) ** 0.86]
  }), 30, true)
  const all = lengthOf(round)
  const shifts = new Array<number>(16).fill(0)
  /** A place at so many sixteenths of the valley's length, so far out from its middle. */
  const at = (part: number, out: number): Place => {
    const k = (((part - 0.5) % 16) + 16) % 16, n = Math.floor(k), shift = shifts[n]! * (1 - k + n) + shifts[(n + 1) % 16]! * (k - n)
    const { place: [x, y], angle } = along(round, ((((part + shift) % 16 + 16) % 16) / 16) * all)
    return [x + Math.sin(angle) * out, y - Math.cos(angle) * out]
  }
  // Every second base is as far from the next one as the crow flies, in the bends of the valley too.
  for (let round = 0; round < 300; round++) {
    const far = (k: number): number => { const [[x, y], [u, v]] = [at(k + 0.5, 160), at(k + 2.5, 160)]; return Math.hypot(u - x, v - y) }
    shifts.map((_, k) => (far(k) - far(k + 14)) * 0.00015).forEach((by, k) => { shifts[k] = shifts[k]! + by })
  }
  make.still(Array.from({ length: 16 }, (_, k) => at(k + 0.5, 160)))
  const small = make.layers(1, 300, 3), wide = make.layers(2, 1100, 2)
  make.floor(round, { width: 900, level: 40, blend: 60 })
  for (let k = 0; k < 16; k++) make.floor([at(k + 0.5, 190)], { width: 1240, level: 46, blend: 70 })
  for (let k = 0; k < 16; k++) {
    // Spurs of the mountains between the bases; every second one leaves the mouth of a side valley open on the inner side.
    const isMouth = k % 2 === 1, wander = () => dice.from(-0.09, 0.09)
    make.ridge(curve([1200, 900, 620, 330, isMouth ? 60 : 150].map((out, i) => at(k + (i === 0 ? 0 : wander()), out)), 40), way => (isMouth ? 230 : 270) + 60 * Math.sin(way / 140 + k) - way * 0.08)
    if (!isMouth) make.ridge(curve([-900, -640, -400, -110].map((out, i) => at(k + (i === 0 ? 0 : wander()), out)), 40), way => 330 - way * 0.2)
  }
  const ups: Place[][] = [], passes: Place[][] = []
  for (let k = 0; k < 16; k++) {
    const place = at(k + 0.5, 160), alp = Math.round((k + 0.5) / 2 + (k % 2 ? 0.25 : -0.25)) * 2, side = alp > k ? 1 : -1, high = at(alp, 1060)
    make.floor([place], { width: 1080, level: 46, blend: 60, firm: 5 })
    if (k % 2 === (side < 0 ? 0 : 1)) make.floor([high], { width: 520, level: 98, blend: 40, firm: 6 })
    const up = curve([place, at(alp - side * 0.3, 640), at(alp - side * 0.13, 930), high], 40)
    ups.push(up)
    make.floor(up, { width: 190, level: levels([420, 46], [1000, 98]), blend: 40, firm: 2 })
    make.start(place, [[at(k + 0.5 + side, 0), place], [at(k + 0.5 - side, 0), place], [...up].reverse()])
  }
  // The bowl under the peak and the four passes.
  make.floor(curve([[-2350, 60], [-1200, -90], [0, 60], [1200, 90], [2350, -60]], 60), { width: 1050, level: 104, blend: 80, firm: 3 })
  make.floor([[0, 0]], { width: 1500, level: 104, blend: 80, firm: 3 })
  const climb = (points: Place[], level: (way: number) => number): void => {
    const line = curve(points, 40)
    passes.push(line)
    make.floor(line, { width: 240, level, blend: 40, firm: 2 })
  }
  for (const [k, turned] of [[0, 1], [8, -1]] as const) {
    const joint: Place = [turned * 3080, 0]
    for (const side of [-1, 1]) climb([at(k + side, 0), at(k + side, -480), at(k + side * 0.62, -900), joint], levels([150, 40], [1500, 84]))
    climb([joint, [turned * 2700, turned * 40], [turned * 2100, 0]], levels([0, 84], [560, 104]))
  }
  for (const [k, turned] of [[4, 1], [12, -1]] as const) {
    const joint: Place = [turned * 60, turned * 1500]
    for (const side of [-1, 1]) climb([at(k + side, 0), at(k + side * 1.03, -460), at(k + side * 0.74, -880), at(k + side * 0.4, -800), joint], levels([150, 40], [1500, 84]))
    climb([joint, [-turned * 160, turned * 1130], [turned * 60, turned * 560]], levels([0, 84], [760, 104]))
  }
  land.raise((x, y) => 30 * small(x, y) + 40 * Math.max(0, wide(x, y)) + 6, alps(7, { size: 900, wall: 36, reach: 300 }))
  land.wear(dice, 260000, at => land.far[at]! > 25)
  // A frozen brook along the valley, and the lake in the bowl: ice that carries everybody.
  const brook = Array.from({ length: 240 }, (_, k) => at(k / 15, -290 + 70 * Math.sin(k / 5.1)))
  const lake = make.from([420, 40]), shape = make.layers(5, 420, 2)
  land.brush(make.line(brook), 120, (i, far) => {
    if (land.far[i]! > 0) return
    land.height[i] = land.height[i]! - 4 * soft(75, 30, far)
    make.colour(i, far < 34 ? 'iceBlue' : far < 52 ? 'ice' : 'snowStones')
  })
  land.brush([make.place([420, 40])], 420, (i, _, _way, x, y) => {
    const far = lake(x, y) + 90 * shape(x, y)
    if (far > 330) return
    land.height[i] = land.height[i]! - 5 * soft(300, 240, far)
    make.colour(i, far < 215 + 40 * shape(x + 700, y) ? 'iceBlue' : far < 272 ? 'ice' : 'snowStones')
    make.taken[i] = Taken.field
  })

  // Goods.
  for (let k = 0; k < 16; k++) {
    const isLater = k % 2 === 1, alp = isLater ? k + 1 : k, side = isLater ? 1 : -1
    make.base(at(k + 0.5, 160), at(k + 0.5, -900), side)
    // Beside the mouth of the side valley, and up on the alp that two share.
    make.dock(make.place(at(k + 0.5 - side * 0.34, -330)), make.place(at(k + 0.5, 100)))
    make.derrick(make.place(at(k + 0.5 + side * 0.36, -150)))
    if (!isLater) {
      make.derrick(make.place(at(alp + 0.05, 1120)))
      make.piles(make.place(at(alp - 0.06, 960)), 3)
    }
  }
  const high = (x: number, y: number): Place => make.place([x, y])
  make.tech('TechHospital', high(-560, 260), 0.3)
  make.tech('TechOilRefinery', high(-620, -300), 2)
  for (const side of [-1, 1]) {
    make.tech('TechArtilleryPlatform', high(side * 1750, side * 330), side > 0 ? 0 : 3.1)
    make.derrick(high(side * 1500, side * -330))
    make.derrick(high(side * 900, side * 440))
    make.dock(high(side * 2050, side * -260), high(side * 1700, 0))
    make.piles(high(side * 60, side * 560), 4)
  }

  // Roads.
  const valley = Array.from({ length: 160 }, (_, k) => at(k / 10, -40 + 60 * Math.sin(k / 4.1)))
  make.road('GravelRoadSnow', make.line([...valley, valley[0]!]), { width: 40 })
  for (const line of passes) make.road('DirtRoadSnow', make.line(line), { width: 50, side: 60 })
  const main = curve([[-2100, 0], [-1500, -40], [-900, 20], [-300, -60], [60, -330], [560, -360], [1000, -120], [1500, 40], [2100, 0]], 40)
  make.road('DirtRoadSnow', make.line(main), { width: 50 })
  const lane = curve([[60, -330], [-60, 0], [60, 560]], 40)
  make.road('DirtRoadSnow', make.line(lane), { width: 50 })
  make.road('DirtRoadSnow', make.line([[60, -330], [60, -560]]), { width: 50 })
  for (let k = 0; k < 16; k++) make.road('DirtRoadSnow', make.line([at(k + 0.5, -40), at(k + 0.5, 90)]), { width: 50, worn: null })
  ups.forEach(up => make.road('DirtRoadSnow', make.line(up.slice(13)), { width: 50, worn: null, side: 60 }))

  // The town in the bowl, hamlets where the passes begin.
  make.build('GermanTownHall', high(-190, 150), 0, 49, 35)
  make.houses(make.line(main.slice(24, 62)), HOUSES.town, { gap: [5, 22], width: 60 })
  make.houses(make.line(lane), HOUSES.alpine, { gap: [8, 30], width: 60 })
  make.houses(make.line(main), HOUSES.alpine, { gap: [30, 160], width: 90, empty: 0.4 })
  for (let k = 1; k < 16; k += 2) make.houses(make.line(Array.from({ length: 12 }, (_, i) => at(k - 0.22 + i * 0.04, -40 + 60 * Math.sin((k - 0.22 + i * 0.04) / 0.41)))), HOUSES.alpine, { gap: [10, 50], width: 70, empty: 0.25 })
  make.houses(make.line(valley), HOUSES.alpine, { gap: [120, 420], width: 90, empty: 0.5 })

  cars(make, make.line(main), 420)
  cars(make, make.line(valley), 1300)
  sounds(make, ['Amb_WinterNatureWind', 'Amb_WinterNatureWindLoop', 'Amb_WinterNatureCrows', 'Amb_WinterNatureWoodpecker'], 1400)
  make.plant({ kinds: TREES.snow, apart: 140, density: (x, y) => (land.far[land.index(x, y)] === 0 ? 0.22 : 0) })
  const groves = make.layers(31, 600, 3)
  make.plant({ kinds: TREES.snow, apart: 40, density: (x, y) => {
    const i = land.index(x, y), far = land.far[i]!
    if (far > 900) return 0
    return far > 0 ? clamp(0.42 + groves(x, y) * 1.1 - (land.height[i]! > 124 ? 0.35 : 0), 0, 0.8) : clamp(groves(x, y) * 2 - 0.25 + (land.room[i]! < 120 ? 0.3 : 0), 0, 0.72)
  } }, { slope: 1 })
  make.plant({ kinds: TREES.bareSnow, apart: 70, density: (x, y) => clamp(0.12 - groves(x, y) * 0.2, 0, 0.2) * (land.far[land.index(x, y)]! > 0 ? 0 : 1) })
  make.plant({ kinds: STONES.snow, apart: 60, density: (x, y) => { const i = land.index(x, y); return land.far[i] === 0 && land.room[i]! < 50 ? 0.14 : land.far[i]! > 0 && land.far[i]! < 70 ? 0.06 : 0 } }, { slope: 0.9 })
  return make
}

const WINTER: Palette = {
  ground: 'snow', bed: 'iceBlue', shore: 'ice', bank: 'snowRough', scree: 'snowRocks', cliff: 'snowCliff', wild: 'snowStones', top: 'snowPeak', high: 126, worn: 'snowDirt', yard: 'snowDirt',
  patches: [{ ground: 'snowRough', size: 800, share: 0.42 }, { ground: 'snowGrass', size: 560, share: 0.24 }, { ground: 'snowMeadow', size: 420, share: 0.1 }, { ground: 'snowStones', size: 300, share: 0.1 }],
}

export const plan = {
  name: 'Whitehorn', players: 16, first: [2, 3, 6, 7, 10, 11, 14, 15], make,
  look: () => ({
    order: ['snow', 'snowRough', 'snowGrass', 'snowMeadow', 'snowStones', 'snowDirt', 'ice', 'iceBlue', 'snowRocks', 'snowCliff', 'snowPeak'], palette: () => WINTER,
    time: 1, isSnowing: false, lights: day([1, 0.94, 0.86], [0.42, 0.45, 0.55], [0.72, 0.4, -0.6], [0.2, 0.24, 0.34]),
  }),
} satisfies Plan
