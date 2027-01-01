/**
 * A battle from above: who has what where, with a colour for each player and his number over his base. One picture for each time that `start everybody things=FILE` has noted.
 *
 *   node tools/maps.ts meridian --check --picture FOLDER
 *   node judge/above.ts FOLDER/meridian.png THINGS WIDTH_OF_THE_MAP [--frame 1800] [--size 1200] --to FOLDER/battle
 *
 * The width is the map's in units of the world: what its MapCache.ini has as extentMax.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { type Picture, readPng, writePng } from './png.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { frame: { type: 'string' }, size: { type: 'string', default: '1200' }, to: { type: 'string', default: 'battle' } } })
const [ground, things, width] = positionals
if (!ground || !things || !width) throw new Error('usage: node judge/above.ts GROUND.png THINGS WIDTH_OF_THE_MAP [--frame 1800] --to OUT')

type Colour = [number, number, number]
/** Steps of the golden angle, in three kinds of light: neighbours in number are far apart in colour. */
function colourOf(player: number): Colour {
  const hue = (player * 137.508) % 360 / 60, [light, strong] = ([[1, 1], [1, 0.5], [0.72, 1]] as const)[player % 3]!
  const part = (n: number): number => {
    const k = (n + hue) % 6
    return Math.round(255 * light * (1 - strong * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return [part(5), part(3), part(1)]
}
/** The digits, three by five points */
const DIGITS = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 1, 1], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]]

const size = Number(values.size), scale = Number(width) / size
/** The ground a little darker, so that what stands on it is seen */
function background(): Picture {
  const from = readPng(readFileSync(ground!)), rgb = new Uint8Array(size * size * 3)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = (Math.floor(y * from.height / size) * from.width + Math.floor(x * from.width / size)) * 3
    for (let c = 0; c < 3; c++) rgb[(y * size + x) * 3 + c] = from.rgb[at + c]! * 0.55
  }
  return { width: size, height: size, rgb }
}
function box(to: Picture, x: number, y: number, half: number, colour: Colour): void {
  for (let j = Math.max(0, y - half); j <= Math.min(size - 1, y + half); j++) for (let i = Math.max(0, x - half); i <= Math.min(size - 1, x + half); i++) to.rgb.set(colour, (j * size + i) * 3)
}
function write(to: Picture, number: number, x: number, y: number, colour: Colour): void {
  const text = String(number), points: [number, number][] = []
  for (const [n, digit] of [...text].entries()) for (const [j, row] of DIGITS[Number(digit)]!.entries()) for (let i = 0; i < 3; i++) if (row & 4 >> i) points.push([x + (n * 4 + i) * 3 - text.length * 6, y + j * 3])
  for (const [i, j] of points) box(to, i, j, 2, [0, 0, 0])
  for (const [i, j] of points) box(to, i, j, 1, colour)
}

for (const part of readFileSync(things, 'utf8').split('frame ').slice(1)) {
  const [frame, ...lines] = part.trimEnd().split('\n')
  if (values.frame && values.frame !== frame) continue
  const all = lines.map(line => line.split(' ')).map(([player, kind, x, y]) => ({ player: Number(player), isBuilding: kind === 'b', x: Math.floor(Number(x) / scale), y: size - 1 - Math.floor(Number(y) / scale) })), picture = background()
  // Nobody's and the civilians' are grey: those are more than anybody's own, and of no computer.
  for (const { x, y, player } of all.filter(it => it.isBuilding)) {
    box(picture, x, y, 4, [0, 0, 0])
    box(picture, x, y, 3, player ? colourOf(player) : [110, 110, 110])
  }
  for (const { x, y, player } of all.filter(it => !it.isBuilding)) box(picture, x, y, 1, player ? colourOf(player) : [110, 110, 110])
  for (const player of new Set(all.map(it => it.player))) {
    const his = all.filter(it => it.player === player && it.isBuilding)
    if (player && his.length) write(picture, player, his[0]!.x, his[0]!.y - 26, [255, 255, 255])
  }
  writeFileSync(`${values.to}-${frame}.png`, writePng(picture))
  console.log(`${values.to}-${frame}.png: ${all.length} things of ${new Set(all.map(it => it.player)).size}`)
}
