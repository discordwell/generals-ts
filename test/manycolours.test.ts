import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { withColour } from '../src/browser/artpoints.ts'
import { allColours, apart, brightnessOf, colourEach, inEye, MORE_COLOURS, partsOf, readable } from '../src/engine/manycolours.ts'
import { washNow } from '../src/browser/cratelook.ts'
import { G, type GameLogic, MultiplayerSettings, type PlayerList, RGBColor } from '../src/engine/all.ts'
import { COLOUR_LEAST, COLOUR_MOST } from '../src/engine/w3dassetmanager.ts'

/** Eight of a game: red, green, blue and so on */
const OWN = [0xd0d010, 0xf01010, 0x4060f0, 0x30c030, 0xf09020, 0x30d0e0, 0x9010c0, 0xf090f0]
const ALL = allColours(OWN)
const near = (a: number, b: number, off: number): void => assert.ok(Math.abs(a - b) <= off, `${a} and ${b}`)

test('the roots that are the same in every browser are roots', () => {
  for (const colour of [0, 0xffffff, 0x123456, 0xff0000, 0x0a0a0a, ...ALL]) {
    const parts = partsOf(colour), [r, g, b] = parts.map(part => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
    const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), middle = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    near(inEye(parts)[0], 0.2104542553 * long + 0.793617785 * middle - 0.0040720468 * short, 1e-9)
  }
})

test('there are 64, no two alike, and the first ones are the most unlike', () => {
  assert.equal(ALL.length, 64)
  assert.equal(new Set(ALL).size, 64)
  const closest = (colours: readonly number[]): number => Math.min(...colours.flatMap((one, at) => colours.slice(at + 1).map(other => apart(partsOf(one), partsOf(other)))))
  const [all, half, quarter] = [64, 32, 16].map(count => closest(MORE_COLOURS.slice(0, count - 8))) as [number, number, number]
  assert.ok(all > 0.05 && half > all && quarter > half, `${all} ${half} ${quarter}`)
})

test('both engines have the same ones', () => {
  const rust = readFileSync(new URL('../rust/rules/src/multiplayersettings.rs', import.meta.url), 'utf8'), [list] = /MORE_COLORS[^=]*= \[[^\]]*\]/.exec(rust)!
  assert.deepEqual([...list.matchAll(/0x([0-9a-f]{2})_([0-9a-f]{4})/g)].map(([, high, low]) => parseInt(high! + low!, 16)), MORE_COLOURS)
  const settings = new MultiplayerSettings()
  for (const color of OWN) { const rgb = new RGBColor(), own = settings.newMultiplayerColorDefinition(String(color)); rgb.setFromInt(color); own.setColor(rgb) }
  settings.addColorsForMany()
  settings.addColorsForMany()
  assert.deepEqual(Array.from({ length: settings.getNumColors() }, (_, i) => settings.getColor(i)!.getColor() & 0xffffff), ALL)
})

test('the colour of a player lies on all of his unit in a battle of more than eight, and never in a mission, whose scripts have sides of their own', () => {
  const battle = (sides: number, isMission: boolean): number => {
    const was = [G.ThePlayerList, G.TheGameLogic] as const, side = { isPlayableSide: () => true, isPlayerObserver: () => false }
    G.ThePlayerList = { getPlayerCount: () => sides, getNthPlayer: () => side } as unknown as PlayerList
    G.TheGameLogic = { isInSinglePlayerGame: () => isMission, isInShellGame: () => false } as unknown as GameLogic
    try { return washNow() } finally { [G.ThePlayerList, G.TheGameLogic] = was }
  }
  assert.ok(battle(9, false) > 0)
  assert.equal(battle(8, false), 0)
  assert.equal(battle(12, true), 0)
})

test('a picture lies between its two layers in every colour', () => {
  const picture = [200, 40, 90, 0, 10, 220, 130, 0, 120, 120, 120, 0, 30, 60, 90, 255]
  const layer = (colour: number): Uint8ClampedArray => { const points = Uint8ClampedArray.from(picture); withColour(points, colour); return points }
  const most = layer(COLOUR_MOST), least = layer(COLOUR_LEAST)
  assert.deepEqual([3, 7, 11, 15].map(at => most[at]), [255, 255, 255, 0])
  for (const colour of OWN) {
    const wanted = layer(colour), parts = partsOf(colour), bright = Math.max(...parts)
    for (let i = 0; i < picture.length; i++) if (i % 4 < 3) near(least[i]! + (most[i]! - least[i]!) * parts[i % 4]! / bright, wanted[i]!, 1)
  }
})

test('the game’s own colours are as bright on a picture as ever, ours as bright as they are', () => {
  for (const colour of OWN) assert.equal(brightnessOf(colour), 1)
  for (const colour of MORE_COLOURS) assert.equal(brightnessOf(colour | 0xff000000), Math.max(...partsOf(colour)) / 255)
})

test('neighbours get colours that are far apart, whoever has chosen one keeps it, and every machine finds the same', () => {
  const places = Array.from({ length: 64 }, (_, i) => ({ x: 400 * (i % 8) + 90 * (i * 7 % 5), y: 400 * Math.floor(i / 8) + 90 * (i * 3 % 5) })), given = colourEach(places, ALL)
  assert.deepEqual(given.toSorted((a, b) => a - b), ALL.map((_, i) => i))
  const besides = places.flatMap((one, a) => places.slice(a + 1).flatMap((other, b) => (Math.hypot(one.x - other.x, one.y - other.y) < 700 ? [[a, a + 1 + b] as const] : [])))
  const least = (numbers: readonly number[]): number => Math.min(...besides.map(([a, b]) => apart(partsOf(ALL[numbers[a]!]!), partsOf(ALL[numbers[b]!]!))))
  const middle = (pairs: readonly (readonly [number, number])[]): number => pairs.reduce((sum, [a, b]) => sum + apart(partsOf(ALL[given[a]!]!), partsOf(ALL[given[b]!]!)), 0) / pairs.length
  const all = places.flatMap((_, a) => places.slice(a + 1).map((_, b) => [a, a + 1 + b] as const))
  // Twice as far as what one takes for the other, and better than chance. Of these places each has eight beside him.
  assert.ok(least(given) > 0.1 && middle(besides) > middle(all), `${least(given)}, in the middle ${middle(besides)}, and of all ${middle(all)}`)
  assert.deepEqual(colourEach(places, ALL), given)
  const chosen = places.map((_, at) => (at === 9 ? 1 : at === 30 ? 12 : null)), around = colourEach(places, ALL, chosen)
  assert.deepEqual([around[9], around[30], new Set(around).size], [1, 12, 64])
  assert.deepEqual(colourEach(places.slice(0, 5), ALL).toSorted(), [0, 1, 2, 3, 4])
  // More than there are colours: nobody beside one with his own.
  const many = Array.from({ length: 100 }, (_, i) => ({ x: i % 10, y: Math.floor(i / 10) })), twice = colourEach(many, ALL)
  assert.ok(many.every((one, a) => many.every((other, b) => a === b || twice[a] !== twice[b] || Math.hypot(one.x - other.x, one.y - other.y) > 3)))
})

test('a name in a dark color can be read on a dark bar, and a light one stays as it is', () => {
  const light = (color: number): number => 0.299 * (color >> 16 & 255) + 0.587 * (color >> 8 & 255) + 0.114 * (color & 255)
  for (const color of MORE_COLOURS) {
    const read = readable(color | 0xff000000)
    assert.equal(read >>> 24, 255)
    if (light(color) >= 130) assert.equal(read & 0xffffff, color)
    else assert.ok(Math.abs(light(read) - 130) < 2, color.toString(16))
  }
})
