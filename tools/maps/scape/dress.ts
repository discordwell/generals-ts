// Small things that make a place look lived in. None of them costs or gives anything.

import { type Scene, Taken } from './scene.ts'
import { type Line, type Noise, pieces, type Place } from './shape.ts'

const CARS = ['CarSedan01', 'CarCompact', 'CarSUV01', 'CarLuxury01', 'CarLuxury02', 'CarAsian1', 'CarTaxiCab01', 'TruckWork', 'CarSport01', 'CarBug1', 'CarEuroVan1']

/** Cars at both curbs of a street. */
export function cars(scene: Scene, line: Line, each: number, by = 17): void {
  const all = pieces(line, 12), { dice } = scene
  for (let k = 3 + Math.floor(dice.from(0, each / 12)); k < all.length - 3; k += Math.max(3, Math.round(dice.from(0.5, 1.6) * (each / 12)))) {
    const a = all[k - 1]!, b = all[k + 1]!, p = all[k]!, way = Math.atan2(b[1] - a[1], b[0] - a[0]), side = dice.isTrue(0.5) ? 1 : -1
    const place: Place = [p[0] - Math.sin(way) * by * side, p[1] + Math.cos(way) * by * side], at = scene.land.index(...place)
    if (!(scene.taken[at]! & (Taken.house | Taken.goods | Taken.base)) && scene.land.shore[at]! > 45) scene.thing(dice.pick(CARS), place, side > 0 ? way + Math.PI : way)
  }
}

/** Three fields beside each other, with a hedge along one side. */
export function fields(scene: Scene, [x, y]: Place, angle: number, kinds: readonly ('crops' | 'stubble' | 'plough')[] = ['crops', 'stubble', 'plough', 'crops'], hedge: string | null = 'Hedge1'): void {
  const { land, dice } = scene, c = Math.cos(angle), s = Math.sin(angle), at = (a: number, b: number): Place => [x + a * c - b * s, y + a * s + b * c]
  let from = -170
  for (let k = 0; k < 3; k++) {
    const wide = dice.from(80, 150), below = scene.under(at(from + wide / 2, 0), angle, wide / 2 - 4, dice.from(70, 120)).filter(i => scene.taken[i] === 0 && land.shore[i]! > 40 && land.far[i] === 0 && land.room[i]! > 30), kind = dice.pick(kinds)
    for (const i of below) scene.colour(i, kind)
    scene.claim(below, Taken.field)
    from += wide
  }
  if (hedge) scene.row([at(-180, -128), at(from, -128)], 21, [hedge], { but: Taken.road | Taken.house | Taken.goods | Taken.base })
}

/** Sounds that belong to a country, here and there. */
export function sounds(scene: Scene, names: readonly string[], apart: number, where: Noise = () => 1): void {
  const { dice, border } = scene
  for (let y = border * 10 + apart / 2; y < scene.up - border * 10; y += apart) for (let x = border * 10 + apart / 2; x < scene.across - border * 10; x += apart) {
    const place: Place = [x + dice.from(-0.4, 0.4) * apart, y + dice.from(-0.4, 0.4) * apart]
    if (where(...place) > 0) scene.thing(dice.pick(names), place)
  }
}

/** What stands in the yards behind the houses, on what is still free. */
export function yards(scene: Scene, kinds: readonly { name: string; long: number; deep: number }[], apart: number, density: Noise): void {
  const { dice } = scene
  for (let y = apart / 2; y < scene.up; y += apart) for (let x = apart / 2; x < scene.across; x += apart) {
    const place: Place = [x + dice.from(-0.45, 0.45) * apart, y + dice.from(-0.45, 0.45) * apart]
    if (dice.next() >= density(...place)) continue
    const { name, long, deep } = dice.pick(kinds)
    scene.build(name, place, dice.from(0, 6.28), long, deep, { margin: 2 })
  }
}
