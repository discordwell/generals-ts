// Lantern City, for 64. A capital at night, at a river that bends through it. Around it sixteen boroughs of four bases each: villages, woods, railways, works. All ways lead into the city.

import { cars, fields, sounds, yards } from '../../tools/maps/scape/dress.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import { day } from '../../tools/maps/scape/lights.ts'
import type { Plan } from '../../tools/maps/scape/making.ts'
import type { Palette } from '../../tools/maps/scape/paint.ts'
import { rough } from '../../tools/maps/scape/rises.ts'
import { type House, Scene, Taken } from '../../tools/maps/scape/scene.ts'
import { beside, clamp, curve, lengthOf, type Place, polar, soft, turn } from '../../tools/maps/scape/shape.ts'

const FRONT = 6150, BACK = 7800, WATER = 14, STREET = 30, RINGS = [860, 1750, 2750, 3900] as const, HIGHWAY = 5200, VILLAGE = 6970

const house = (name: string, long: number, deep: number): House => ({ name, long, deep })
/** The quarters of the city by the compass, each with its own houses. */
const QUARTERS: { heart: House[]; streets: House[] }[] = [
  { heart: [house('EuroHighrise', 43, 36), house('EuroHighrise2', 15, 21), house('CivilianHighrise01', 29, 18), house('CivilianHighrise02', 31, 29), house('StanHotel01', 37, 29)], streets: [...HOUSES.town, house('EuropeanParkingGarage', 46, 24), house('ConvienceStore', 20, 22), house('EuroHighrise2', 15, 21)] },
  { heart: [house('AsianOffice01', 29, 19), house('AsianOffice02', 42, 42), house('AsianHotel01', 24, 20), house('AsianBank', 50, 35), house('AsianSkyScraper01', 43, 43)], streets: [house('AsianRetailStore01', 23, 16), house('AsianRetailStore02', 15, 15), house('AsiaApartment02', 27, 27), house('AsianApartment01', 21, 18), house('AsianApartmentUnit', 21, 13), house('ChinaRetail01', 32, 20), house('ChinaRetail02', 25, 20), house('AsianArcade', 20, 14), house('AsianElectricRetail', 28, 28)] },
  { heart: [house('SovietBuilding', 51, 36), house('SovietGovernmentBuildingSmall', 43, 16), house('StanApartment01', 50, 25), house('CivilianHighrise01', 29, 18)], streets: [house('StanApartment01', 50, 25), house('StanApartmentSingle01', 46, 24), house('StanApartment02', 26, 22), house('StanSmallRetail01', 18, 20), house('StanSmallRetail02', 24, 20), house('StanConvenienceStore01', 15, 15), house('StanRestaurant01', 20, 25)] },
  { heart: [house('CivilianHighrise02', 31, 29), house('CivilianHighrise01', 29, 18), house('EuroHighrise', 43, 36)], streets: [...HOUSES.town, ...HOUSES.works, house('StanSmallRetail03', 18, 20)] },
]

function make(): Scene {
  const make = new Scene(6464, { across: 17900, up: 17900 }, 160, 6400)
  const { land, dice } = make
  const small = make.layers(1, 300, 3), hills = make.layers(4, 1200, 2), r = make.from([0, 0])
  land.field(() => 500, (x, y) => STREET + 7 * hills(x, y))
  land.field((x, y) => HIGHWAY + 100 - r(x, y), () => STREET, { firm: 4 })
  const bases: { front: Place; back: Place; at: (far: number, degrees: number) => Place; side: number }[] = []
  for (let k = 0; k < 16; k++) {
    for (const isMirrored of [false, true]) {
      const turned = turn(k * 22.5 + 11.25, isMirrored), at = (far: number, degrees: number): Place => turned(polar(far, degrees)), front = at(FRONT, 5.6), back = at(BACK, 5.7)
      bases.push({ front, back, at, side: isMirrored ? -1 : 1 })
      make.start(front, [[at(4700, 1), at(HIGHWAY, 3), front], [at(VILLAGE, 0), at(VILLAGE, 5), front], [at(VILLAGE, 16), at(VILLAGE, 11), front]])
      make.start(back, [[at(VILLAGE, 0), at(VILLAGE, 5), back], [at(VILLAGE, 16), at(VILLAGE, 11), back], [at(8600, 0), at(8500, 5), back]])
    }
  }
  // Woods on heaps between the boroughs, with a gap in the middle, and lower ones inside each.
  for (let k = 0; k < 16; k++) {
    const edge = turn(k * 22.5), own = turn(k * 22.5 + 11.25)
    for (const [from, to] of [[5480, 6720], [7240, 9300]] as const) make.ridge(curve([from, from * 0.75 + to * 0.25, (from + to) / 2, from * 0.25 + to * 0.75, to].map(far => edge(polar(far, dice.from(-1.1, 1.1)))), 40), way => 210 + 80 * Math.sin(way / 130 + k * 2))
    for (const [from, to] of [[-8.8, -7.2], [-3.7, -2.7], [2.7, 3.7], [7.2, 8.8]] as const) make.ridge(curve([from, (from + to) / 2, to].map(degrees => own(polar(VILLAGE + dice.from(-60, 60), degrees))), 40), way => 100 + 40 * Math.sin(way / 90 + k))
    make.ridge(curve([5480, 5850, 6250, 6600].map(far => own(polar(far, dice.from(-0.6, 0.6)))), 40), way => 140 + 40 * Math.sin(way / 90 + k))
    make.ridge(curve([7360, 7800, 8330].map(far => own(polar(far, dice.from(-0.6, 0.6)))), 40), way => 140 + 40 * Math.sin(way / 90 + k))
  }
  // No heap reaches into a base.
  for (const { front, back } of bases) {
    make.floor([front], { width: 880, level: STREET, blend: 80, firm: 6 })
    make.floor([back], { width: 880, level: STREET + 6, blend: 80, firm: 6 })
  }
  land.raise((x, y) => 25 * small(x, y), rough(3, { wall: 24, more: 34, slow: 0.25 }))
  // The river leaves the city between two boroughs on each side, narrower there, and parts around an island in the middle.
  const half: Place[] = [[0, 0], [520, 0], [1050, 330], [1700, 420], [2350, -160], [3000, -620], [3800, -560], [4600, -60], [5400, 0], [6200, 60], [7000, -60], [7900, 40], [8800, 0], [9900, 160], [11600, -100], [13500, 0]]
  const river = curve([...half.slice(1).map(([x, y]): Place => [-x, -y]).reverse(), ...half], 40).map(turn(45)), length = lengthOf(river)
  const isle = (way: number): number => soft(760, 420, Math.abs(way - length / 2))
  for (const side of [-1, 1]) land.flood(make.line(beside(river, part => side * 300 * isle(part * length))), way => 280 + 40 * Math.sin(way / 500) - 90 * isle(way) - 130 * soft(5200, 5700, Math.abs(way - length / 2)), WATER, { bank: 40, beach: 9, edge: (x, y) => 6 * small(x, y) })
  make.waters.push({ name: 'River', level: WATER, points: [[-900, -900], [make.across + 900, -900], [make.across + 900, make.up + 900], [-900, make.up + 900]] })

  // No street of a grown city is drawn with a compass: up to the ring road all of them sway a little, and together.
  const swayX = make.layers(61, 1700, 2), swayY = make.layers(62, 1700, 2)
  const town = (far: number, degrees: number): Place => {
    const [x, y] = polar(far, degrees), share = soft(HIGHWAY - 100, RINGS[3] - 200, far) * soft(200, 900, far)
    return [x + 230 * share * swayX(x + 9000, y + 9000), y + 230 * share * swayY(x + 9000, y + 9000)]
  }
  // The streets: four rings and sixteen avenues that meet at their corners, smaller streets between them.
  const spoke = (k: number): number => k * 22.5 + 11.25
  const ring = (far: number, step = 5.625): Place[] => make.line(Array.from({ length: Math.round(360 / step) + 1 }, (_, i) => town(far, i * step)))
  // Tech at the squares of the city, one kind for each fourth borough. Streets end at them.
  for (let k = 0; k < 16; k++) make.tech(['TechHospital', 'TechArtilleryPlatform', 'TechOilRefinery', 'TechReinforcementPad', 'TechHospital', 'TechRepairbay', 'TechOilRefinery', 'TechRepairbay'][k % 8]!, make.place(town(3330, spoke(k) + (k % 2 ? 5.6 : -5.6))), (spoke(k) * Math.PI) / 180, 45, 45)
  const heartOf = (far: number, degrees: number): Place => make.place(town(far, 45 + degrees))
  make.tech('TechOilRefinery', heartOf(400, 0), 0.8)
  make.tech('TechArtilleryPlatform', heartOf(400, 180), 0.8)
  const nodes = [...RINGS, HIGHWAY].flatMap(far => Array.from({ length: 16 }, (_, k) => make.place(town(far, spoke(k)))))
  const isWater = (far: number, degrees: number, about = 260): boolean => { const [x, y] = make.place(town(far, degrees)); return land.shore[land.index(x, y)]! < about }
  for (const far of RINGS) make.road('TwoLaneDark', ring(far), { width: 46, worn: 'concrete', shoulder: 26, nodes, bridge: 'EuropeanBridgeFourLane', off: 7 })
  make.road('FourLane', ring(HIGHWAY), { width: 66, worn: 'worn', shoulder: 14, nodes, bridge: 'EuropeanBridgeFourLane', off: 7 })
  const streets: { line: Place[]; far: number; degrees: number; isSmall: boolean }[] = []
  for (let k = 0; k < 16; k++) {
    const line = make.line(Array.from({ length: 24 }, (_, i) => town(RINGS[0] + ((RINGS[3] - RINGS[0]) * i) / 23, spoke(k))))
    make.road('TwoLaneDark', line, { width: 46, worn: 'concrete', shoulder: 26, nodes, off: 7 })
    make.road('TwoLaneDark', make.line([town(RINGS[3], spoke(k)), town(HIGHWAY, spoke(k))]), { width: 46, worn: 'worn', nodes })
    for (let b = 0; b < 3; b++) {
      const [low, high] = [RINGS[b]!, RINGS[b + 1]!]
      streets.push({ line: make.line([town(low, spoke(k)), town(high, spoke(k))]), far: (low + high) / 2, degrees: spoke(k), isSmall: false })
      // Quarters are cut by a street across, and further out by one along as well.
      const middle = (low + high) / 2, cross = Array.from({ length: 5 }, (_, i) => town(middle, spoke(k) + i * 5.625))
      if (!isWater(middle, spoke(k) + 11.25, 330)) {
        const street = make.line(cross)
        make.road('TwoLaneDark', street, { width: 40, worn: 'concrete', shoulder: 20, off: 7 })
        streets.push({ line: street, far: middle, degrees: spoke(k) + 11.25, isSmall: true })
        if (b > 0) {
          const along = make.line([town(low, spoke(k) + 11.25), town(high, spoke(k) + 11.25)])
          make.road('TwoLaneDark', along, { width: 40, worn: 'concrete', shoulder: 20, off: 7 })
          streets.push({ line: along, far: middle, degrees: spoke(k) + 11.25, isSmall: true })
        }
      }
    }
    for (const far of RINGS) streets.push({ line: make.line(Array.from({ length: 5 }, (_, i) => town(far, spoke(k) + i * 5.625))), far, degrees: spoke(k) + 11.25, isSmall: false })
  }
  // Pavements along the great streets.
  for (const { line, far, isSmall } of streets) if (!isSmall && far < 2300) for (const by of [-29, 29]) make.pavement(beside(line, by), far < 1300 ? 'Sidewalk' : 'Sidewalk2')
  // Two more bridges for the heart, over the island.
  const heart: Place[] = [town(RINGS[0], 135), town(420, 135), [0, 0], town(420, 315), town(RINGS[0], 315)]
  make.road('Cobblestone', make.line(heart), { width: 36, worn: 'cobbles', shoulder: 30, bridge: 'EuropeanBridgeWide' })

  // Goods. In each borough a village with oil between the four.
  make.suppliesSide = 225
  bases.forEach(({ front, back, at, side }) => {
    const place = (far: number, degrees: number): Place => make.place(at(far, degrees))
    make.base(front, [0, 0], side, { dock: 360 })
    make.base(back, [0, 0], side, { dock: 360 })
    make.dock(place(5520, 8), make.place(front))
    make.dock(place(8620, 3.6), make.place(back))
    make.derrick(place(4620, 5))
    // Oil of its own between each base and the village, and nothing else to capture as near.
    make.derrick(place(6710, 3.9))
    make.derrick(place(7240, 4.1))
  })

  // Lanes through the boroughs.
  for (const { at } of bases) {
    const lane = (points: [number, number][]): void => make.road('DirtRoad2', make.line(curve(points.map(([far, degrees]) => at(far, degrees)), 40)), { width: 50, worn: null })
    lane([[HIGHWAY, 5.6], [FRONT - 70, 5.6]])
    lane([[FRONT + 70, 5.5], [FRONT + 400, 5.3], [VILLAGE, 5.4], [BACK - 70, 5.6]])
  }
  for (let k = 0; k < 16; k++) {
    // One lane across each borough, one behind it, and two over to the next.
    const lane = (points: [number, number][]): void => make.road('DirtRoad2', make.line(curve(points.map(([far, degrees]) => polar(far, spoke(k) + degrees)), 40)), { width: 50, worn: null })
    lane([[VILLAGE, 5.4], [VILLAGE + 40, 2.6], [VILLAGE + 80, 0], [VILLAGE + 60, -2.6], [VILLAGE, -5.4]])
    lane([[BACK + 70, 5.7], [8300, 5.7], [8560, 4.8], [8660, 0], [8560, -4.8], [8300, -5.7], [BACK + 70, -5.7]])
    lane([[VILLAGE, 5.4], [VILLAGE + 30, 8.6], [VILLAGE, 11.25], [VILLAGE + 30, 13.9], [VILLAGE, 17.1]])
  }
  // A railway around the city, with trains that wait.
  const rails = ring(4420)
  make.road('TrainTrack', rails, { width: 36, worn: 'cinders', shoulder: 5, bridge: 'EuropeanBridgeWide' })
  for (let k = 0; k < 16; k += 2) for (let car = 0; car < 5; car++) {
    const p = make.place(town(4420, spoke(k) + 5 + car * 0.78)), q = make.place(town(4420, spoke(k) + 5.5 + car * 0.78))
    if (land.shore[land.index(...p)]! > 60) make.thing(['TrainCar02', 'TrainCar03', 'TrainTank', 'TrainCar04', 'TrainCoal'][(k / 2 + car) % 5]!, p, Math.atan2(q[1] - p[1], q[0] - p[0]))
  }

  // What stands alone and needs room comes before the houses.
  const alone = (name: string, far: number, degrees: number, long: number, deep: number): void => { make.build(name, make.place(town(far, degrees)), (degrees * Math.PI) / 180 + Math.PI, long, deep, { margin: 14 }) }
  const lane = [heartOf(330, 180), heartOf(170, 180), heartOf(0, 0), heartOf(170, 0), heartOf(330, 0)]
  make.road('Cobblestone', lane, { width: 36, worn: 'cobbles', shoulder: 24 })
  make.build('GermanTownHall', [heartOf(200, 0)[0] - 62, heartOf(200, 0)[1] + 62], 0.8, 49, 35, { margin: 3, slope: 40 })
  make.houses(lane, HOUSES.town, { width: 44, gap: [3, 8], empty: 0.05, ends: 20 })
  alone('StanTownHall01', 1280, 90, 75, 60)
  alone('MidEastCathedral02', 1300, 270, 45, 65)
  alone('InternationalHotel01', 1290, 180, 82, 72)
  alone('AsianMegaMall01', 2240, 101, 42, 66)
  alone('TempleOfHeavenMainTemple', 2240, 79, 31, 31)
  alone('AsianTrainStation02', 4240, 124, 35, 40)
  alone('AsianTrainStation', 4240, 304, 47, 21)
  alone('SovietRadioBuilding', 2250, 214, 61, 26)
  alone('OceanConventionCenter', 4750, 0, 115, 166)
  alone('WaterPlant', 4780, 169, 95, 76)
  alone('GasStorageFacility', 4800, 281, 75, 96)
  // Parks: trees, paths, a fountain.
  const parks: [number, number, number][] = [[2010, 5.6, 170], [2010, 163, 180], [2010, 197, 170], [3020, 73, 190], [3020, 259, 200], [3020, 343, 190], [3590, 118, 160], [3590, 298, 160], [1300, 0, 190]]
  for (const [far, degrees, size] of parks) {
    const p = make.place(town(far, degrees)), below = make.near([p], size).filter(at => make.taken[at] === 0)
    for (const at of below) make.colour(at, 'grassDeep')
    make.stripe([[p[0] - size, p[1] - 20], p, [p[0] + size * 0.9, p[1] + 40]], 24, 'earth')
    make.stripe([[p[0] + 30, p[1] - size], p, [p[0] - 20, p[1] + size * 0.9]], 24, 'earth')
    make.build('Fountain1', p, 0, 14, 14)
    for (let k = 0; k < 6; k++) make.build('ParkBench', [p[0] + 40 * Math.cos(k * 1.05), p[1] + 40 * Math.sin(k * 1.05)], k * 1.05, 5, 5, { margin: 1 })
    make.plant({ kinds: [...TREES.green, ...TREES.bushes], apart: 36, density: (x, y) => { const away = Math.hypot(x - p[0], y - p[1]); return away < size && away > 60 ? 0.62 : 0 } })
    make.claim(below, Taken.field)
  }
  // Houses along all streets, high ones in the heart.
  const quarter = (degrees: number): number => Math.floor((((degrees + 360) % 360) + 45) / 90) % 4
  for (const { line, far, degrees, isSmall } of streets) {
    const { heart, streets: common } = QUARTERS[quarter(degrees)]!
    make.houses(line, far < 1400 ? heart : far < 1900 ? [...heart, ...common] : common, { width: (isSmall ? 40 : 46) + 34, gap: far < 1900 ? [5, 16] : [6, 34], empty: far < 1900 ? 0.05 : far < 3000 ? 0.12 : 0.3, ends: 34, back: 3 })
    if (far < 3000) cars(make, line, far < 1900 ? 190 : 420)
    if (!isSmall) make.row(line, 120, [quarter(degrees) === 1 ? 'AsianStreetLight' : 'StreetLamp03'], { by: 33, but: Taken.house })
  }
  // Suburbs on both sides of the railway: works in the south and east, gardens elsewhere.
  for (let k = 0; k < 16; k++) for (const [far, isWorks] of [[4180, k % 4 === 3], [4760, k % 4 === 1]] as const) {
    const line = make.line(Array.from({ length: 5 }, (_, i) => town(far, spoke(k) + 2.5 + i * 4.4)))
    make.road(isWorks ? 'TwoLaneOld2' : 'DirtRoad4', line, { width: 40, worn: isWorks ? 'concreteWorn' : 'worn' })
    make.houses(line, isWorks ? HOUSES.works : HOUSES.village, { width: 56, gap: isWorks ? [16, 60] : [24, 80], empty: 0.25 })
    if (isWorks) for (let i = 0; i < 5; i++) make.build(['TallSmokeStack', 'OilStorageTank01', 'GasStorageTank01', 'ShippingContainer01', 'WaterStorageTank01'][i]!, make.place(town(far + 130, spoke(k) + 5 + i * 3)), dice.from(0, 6), 30, 30)
  }
  // The villages.
  for (let k = 0; k < 16; k++) {
    const at = (far: number, degrees: number): Place => make.place(town(far, spoke(k) + degrees))
    const lane = [at(VILLAGE + 60, -1.9), at(VILLAGE + 80, 0), at(VILLAGE + 50, 1.9)]
    make.houses(lane, HOUSES.village, { width: 60, gap: [6, 30], empty: 0.15, ends: 10 })
    make.houses([at(VILLAGE - 420, 1), at(VILLAGE + 420, -1)], HOUSES.village, { width: 60, gap: [10, 50], empty: 0.3 })
    if (k % 2) make.build('BarnShed', at(VILLAGE + 300, 2), 0.4, 22, 26)
    else make.build('GermanWindMill01', at(VILLAGE - 330, -2), 0.4, 29, 29)
  }

  // Fields and farms between the bases and beyond them.
  for (let k = 0; k < 16; k++) for (const degrees of [-9.4, -1.7, 1.7, 9.4]) for (const far of [6330, 7600, 8300]) fields(make, make.place(polar(far + dice.from(-90, 90), spoke(k) + degrees)), dice.from(0, 3))
  for (let k = 0; k < 40; k++) {
    const far = dice.from(9000, 9900), degrees = k * 9 + dice.from(-3, 3), p = make.place(polar(far, degrees))
    fields(make, p, dice.from(0, 3))
    if (k % 3 === 0) make.houses([p, [p[0] + 260, p[1] + dice.from(-60, 60)]], HOUSES.village, { gap: [20, 60], empty: 0.2 })
  }
  // What stands in the yards.
  yards(make, [{ name: 'TreeDogwood3', long: 6, deep: 6 }, { name: 'TreeMaple1', long: 6, deep: 6 }, { name: 'CarCompact', long: 10, deep: 6 }, { name: 'TrashDumpster', long: 9, deep: 7 }, { name: 'TruckWork', long: 14, deep: 7 }, { name: 'Shack', long: 12, deep: 16 }, { name: 'StackedBoxes', long: 8, deep: 8 },
    { name: 'TreeDogwood1', long: 6, deep: 6 }, { name: 'MarketVender02', long: 12, deep: 12 }, { name: 'WaterTower02', long: 12, deep: 12 }], 95, (x, y) => { const out = r(x, y); return out < 2900 && land.shore[land.index(x, y)]! > 60 ? 0.26 : 0 })
  sounds(make, ['Amb_UrbanCityAmbientLoop', 'Amb_UrbanCityAmbientLoop2', 'Amb_TemperateTownDayAmbientLoop'], 900, (x, y) => (r(x, y) < 3600 ? 1 : 0))
  sounds(make, ['Amb_TemperateNightOwl', 'Amb_TemperateForestTreesLoop'], 1500, (x, y) => (r(x, y) > HIGHWAY && r(x, y) < 9500 ? 1 : 0))

  const groves = make.layers(31, 640, 3)
  make.plant({ kinds: [...TREES.pines, ...TREES.green], apart: 40, density: (x, y) => {
    const at = land.index(x, y), out = r(x, y)
    if (out < HIGHWAY - 80) return out > RINGS[3] ? clamp(groves(x, y) * 1.8 - 0.3, 0, 0.6) : 0.05
    if (out > 8900) return clamp(groves(x, y) * 2.4 + 0.1, 0, 0.75) * soft(11500, 10200, out)
    return land.far[at]! > 0 ? 0.8 : clamp(groves(x, y) * 2 - 0.35, 0, 0.66)
  } }, { slope: 1 })
  make.plant({ kinds: TREES.water, apart: 60, density: (x, y) => { const shore = land.shore[land.index(x, y)]!; return shore > 16 && shore < 70 ? 0.35 : 0 } })
  make.plant({ kinds: STONES.grey, apart: 80, density: (x, y) => { const at = land.index(x, y); return land.far[at] === 0 && land.room[at]! < 45 ? 0.08 : 0 } }, { slope: 0.9 })
  return make
}

const LAND_: Palette = {
  ground: 'grassDark', bed: 'bedDark', shore: 'mud', bank: 'grassDeep', scree: 'grassStones', cliff: 'greenCliff', wild: 'grassDark', top: 'grassDark', high: 200, worn: 'earth', yard: 'concreteWorn',
  patches: [{ ground: 'grass', size: 900, share: 0.4 }, { ground: 'grassDry', size: 620, share: 0.24 }, { ground: 'grassOlive', size: 400, share: 0.14 }],
}
const TOWN: Palette = { ...LAND_, ground: 'slabs', bank: 'concreteWorn', patches: [{ ground: 'concreteWorn', size: 420, share: 0.42 }, { ground: 'cobbles', size: 520, share: 0.2 }, { ground: 'grassDark', size: 260, share: 0.12 }] }
const GARDENS: Palette = { ...LAND_, patches: [{ ground: 'grass', size: 500, share: 0.4 }, { ground: 'concreteWorn', size: 300, share: 0.12 }, { ground: 'grassMown', size: 380, share: 0.16 }] }

export const plan = {
  name: 'Lantern City', players: 64, first: [2, 16, 18, 32, 34, 48, 50, 64], make,
  look: scene => {
    const r = scene.from([0, 0]), rag = scene.layers(55, 260, 3)
    return {
      order: ['bedDark', 'grassDark', 'grass', 'grassDry', 'grassOlive', 'grassMown', 'grassDeep', 'grassStones', 'stubble', 'plough', 'crops', 'mud', 'earth', 'slabs', 'concreteWorn', 'cobbles', 'concrete', 'cinders', 'greenCliff'],
      palette: (_at, x, y) => { const out = r(x, y) + 160 * rag(x, y); return out < 2850 ? TOWN : out < HIGHWAY ? GARDENS : LAND_ },
      time: 4, lights: day([0.42, 0.44, 0.66], [0.26, 0.27, 0.44], [-0.5, 0.4, -0.76], [0.14, 0.14, 0.26], [0.1, 0.09, 0.1]),
    }
  },
} satisfies Plan
