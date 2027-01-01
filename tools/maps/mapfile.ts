// Writes the .map file of the game, chunk by chunk as Electronic Arts' map editor does (WHeightMapEdit.cpp, WorldBuilderDoc.cpp), but for the parts that they left out of their own files too.

import { DataChunkOutput } from '../../src/engine/datachunk.ts'
import { Dict } from '../../src/engine/dict.ts'
import { G } from '../../src/engine/globals.ts'
import { NAMEKEY, NameKeyGenerator } from '../../src/engine/namekeygenerator.ts'
import { CompressionManager, CompressionType } from '../../src/formats/compression.ts'
import { layCliffs } from './cliffs.ts'
import type { Point } from './shape.ts'
import { type Texture, layTiles } from './tiles.ts'

/** A whole number, a text of single bytes, yes or no, a text of Unicode, or a number with a fraction. */
export type Value = string | number | boolean | { text: string } | { real: number }

/** Something on the map: a thing by its name in the game's files, the end of a road, or a way point. Its place is in the game's units, ten for a cell, from the lower left corner of what is played on. */
export interface MapThing { name: string; x: number; y: number; angle: number; flags: number; properties: Record<string, Value> }

export interface MapArea { name: string; points: readonly (readonly [x: number, y: number, z: number])[]; isWater: boolean }

/** Colours from 0 to 1, and the way the light goes. */
export interface Light { ambient: readonly [number, number, number]; diffuse: readonly [number, number, number]; towards: readonly [number, number, number] }
export interface Lights { ground: readonly [Light, Light, Light]; things: readonly [Light, Light, Light] }

/** Where a player begins. `front` is what the base looks at: the way there is the one that enemies come along. Both in the game's units. */
export interface MapStart { number: number; at: Point; front: Point }

export interface MapFile {
  /** Corners in a row and in a column, and cells of the border. */
  width: number
  height: number
  border: number
  heights: Uint8Array
  /** The number of its texture for each corner. */
  kinds: Uint8Array
  textures: readonly Texture[]
  things: readonly MapThing[]
  areas: readonly MapArea[]
  starts: readonly MapStart[]
  /** Places where somebody goes though no way leads there from a start, as the road below the towers of a tower defence. All other ground without a way is closed. */
  apart?: readonly Point[]
  /** Which starts belong together when so many teams play. What is not said here goes by the numbers: of 32 starts and 4 teams the first eight are the first team. */
  teams?: Record<number, readonly (readonly number[])[]>
  /** Pairs of way points, from the first to the second. */
  links: readonly (readonly [from: number, to: number])[]
  world: Record<string, Value>
  /** 1 morning, 2 afternoon, 3 evening, 4 night. */
  timeOfDay: number
  /** One for each of these. */
  lights: readonly [Lights, Lights, Lights, Lights]
  shadow: number
}

/** Those whom the scripts for computer players in the game's files are written for. */
const GENERALS = ['America', 'China', 'GLA', 'AmericaAirForceGeneral', 'AmericaLaserGeneral', 'AmericaSuperWeaponGeneral', 'ChinaTankGeneral', 'ChinaNukeGeneral', 'ChinaInfantryGeneral',
  'GLADemolitionGeneral', 'GLAToxinGeneral', 'GLAStealthGeneral']
const SIDES = [['', '', 'Neutral'], ['PlyrCivilian', 'FactionCivilian', 'PlyrCivilian'], ...GENERALS.map(name => [`Skirmish${name}`, `Faction${name}`, `Skirmish${name}`])] as [name: string, faction: string, title: string][]

/** Whether a cell is too steep to drive over: more than 9.8 between its corners, of which a step is 10 / 16 (WorldHeightMap::setCellCliffFlagFromHeights). */
export function isCliff(heights: Uint8Array, width: number, k: number): boolean {
  const a = heights[k]!, b = heights[k + 1]!, c = heights[k + width]!, d = heights[k + width + 1]!
  return (Math.max(a, b, c, d) - Math.min(a, b, c, d)) * 0.625 > 9.8
}

/**
 * For each cell whether it is closed: too steep, or a hollow or a top among the mountains where nobody gets on the ground. Left open, those fall into thousands of pieces, which the path finder of the original has no numbers for
 * (it has 16,383, and room for 24,000 while it counts), and somebody could put a building there from the air that nobody gets to.
 */
function closedCells({ width, height, border, heights, starts, apart = [] }: MapFile): Uint8Array {
  const steep = new Uint8Array(width * height), wide = new Uint8Array(width * height).fill(1), closed = new Uint8Array(width * height).fill(1)
  const around = (k: number, reach: number, visit: (near: number) => void): void => {
    const i = k % width, j = (k - i) / width
    for (let y = Math.max(0, j - reach); y <= Math.min(height - 1, j + reach); y++) for (let x = Math.max(0, i - reach); x <= Math.min(width - 1, i + reach); x++) visit(y * width + x)
  }
  for (let j = 0; j < height - 1; j++) for (let i = 0; i < width - 1; i++) {
    const k = j * width + i
    if (!isCliff(heights, width, k)) continue
    steep[k] = 1
    around(k, 1, near => { wide[near] = 0 }) // Beside a cliff the path finder closes a cell more.
  }
  const way: number[] = []
  const reach = (k: number): void => {
    if (!wide[k]) return
    wide[k] = 0
    way.push(k)
  }
  for (const [x, y] of [...starts.map(({ at }) => at), ...apart]) reach((Math.floor(y / 10) + border) * width + Math.floor(x / 10) + border)
  for (let k = way.pop(); k !== undefined; k = way.pop()) {
    around(k, 2, near => { closed[near] = steep[near]! })
    if (k % width > 0) reach(k - 1)
    if (k % width < width - 1) reach(k + 1)
    if (k >= width) reach(k - width)
    if (k < width * (height - 1)) reach(k + width)
  }
  return closed
}

/** FLAG_VAL of WorldHeightMap.h, behind each blend. */
const FLAG_VAL = 0x7ada0000

function writeProperties(out: DataChunkOutput, properties: Record<string, Value>): void {
  const dict = new Dict()
  for (const [name, value] of Object.entries(properties)) {
    const key = NAMEKEY(name)
    if (typeof value === 'string') dict.setAsciiString(key, value)
    else if (typeof value === 'number') dict.setInt(key, value)
    else if (typeof value === 'boolean') dict.setBool(key, value)
    else if ('real' in value) dict.setReal(key, value.real)
    else dict.setUnicodeString(key, value.text)
  }
  out.writeDict(dict)
}

export function writeMap(map: MapFile): Uint8Array {
  G.TheNameKeyGenerator = new NameKeyGenerator()
  G.TheNameKeyGenerator.init()
  const parts: Uint8Array[] = []
  const out = new DataChunkOutput({ write: (data, length) => (parts.push(data.slice(0, length)), length) })
  const chunk = (name: string, version: number, content: () => void): void => {
    out.openDataChunk(name, version)
    content()
    out.closeDataChunk()
  }
  const { width, height, border, heights } = map, size = width * height

  chunk('HeightMapData', 4, () => {
    for (const value of [width, height, border, 1, width - 2 * border, height - 2 * border, size]) out.writeInt(value)
    out.writeArrayOfBytes(heights, size)
  })

  chunk('BlendTileData', 8, () => {
    const { tiles, blendOf, extraOf, blends, first, count } = layTiles(map.kinds, width, height, map.textures)
    const { cliffOf, cliffs } = layCliffs(heights, map.kinds, width, border, map.textures, k => extraOf[k] !== 0)
    const isClosed = new Uint8Array(height * ((width + 7) >> 3)), cells = closedCells(map)
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (cells[j * width + i]) isClosed[j * ((width + 7) >> 3) + (i >> 3)]! |= 1 << (i & 7)
    out.writeInt(size)
    for (const numbers of [tiles, blendOf, extraOf, cliffOf]) out.writeArrayOfBytes(new Uint8Array(numbers.buffer), size * 2)
    out.writeArrayOfBytes(isClosed, isClosed.length)
    for (const value of [count, blends.length, cliffs.length, map.textures.length]) out.writeInt(value)
    map.textures.forEach(({ name, tiles }, n) => {
      for (const value of [first[n]!, tiles * tiles, tiles, 0]) out.writeInt(value)
      out.writeAsciiString(name)
    })
    out.writeInt(0)
    out.writeInt(0)
    for (const { tile, shape } of blends.slice(1)) {
      out.writeInt(tile)
      for (const value of [shape.horiz, shape.vert, shape.right, shape.left, shape.inverted, shape.long]) out.writeByte(value)
      out.writeInt(-1)
      out.writeInt(FLAG_VAL)
    }
    for (const { kind, corners } of cliffs.slice(1)) {
      out.writeInt(first[kind]! << 2)
      for (const [u, v] of corners) {
        out.writeReal(u)
        out.writeReal(v)
      }
      out.writeByte(1)
      out.writeByte(0)
    }
  })

  // The original passes over what it does not know: teams2 is '1 2 3 4, 5 6 7 8' on a map for eight.
  const teams: Record<string, string> = {}, numbers = map.starts.map(({ number }) => number).sort((p, q) => p - q)
  for (let count = 2; count * 2 <= numbers.length; count *= 2) {
    const many = numbers.length / count, sides = map.teams?.[count] ?? Array.from({ length: count }, (_, n) => numbers.slice(n * many, (n + 1) * many))
    teams[`teams${count}`] = sides.map(side => side.join(' ')).join(', ')
  }
  chunk('WorldInfo', 1, () => writeProperties(out, { ...map.world, ...teams }))

  chunk('SidesList', 3, () => {
    out.writeInt(SIDES.length)
    for (const [playerName, playerFaction, playerDisplayName] of SIDES) {
      writeProperties(out, { playerName, playerIsHuman: false, playerDisplayName: { text: playerDisplayName }, playerFaction, playerAllies: '', playerEnemies: '' })
      out.writeInt(0)
    }
    out.writeInt(SIDES.length)
    for (const [name] of SIDES) writeProperties(out, { teamName: `team${name}`, teamOwner: name, teamIsSingleton: true })
    // Without scripts of its own a map gets those of the game's files for a skirmish.
    chunk('PlayerScriptsList', 1, () => SIDES.forEach(() => chunk('ScriptList', 1, () => {})))
  })

  chunk('ObjectsList', 3, () => {
    for (const { name, x, y, angle, flags, properties } of map.things) {
      chunk('Object', 3, () => {
        for (const value of [x, y, 0, angle]) out.writeReal(value)
        out.writeInt(flags)
        out.writeAsciiString(name)
        writeProperties(out, properties)
      })
    }
  })

  chunk('PolygonTriggers', 4, () => {
    out.writeInt(map.areas.length)
    map.areas.forEach(({ name, points, isWater }, n) => {
      out.writeAsciiString(name)
      out.writeAsciiString('')
      out.writeInt(n + 1)
      out.writeByte(Number(isWater))
      out.writeByte(0)
      out.writeInt(0)
      out.writeInt(points.length)
      for (const point of points) for (const value of point) out.writeInt(Math.round(value))
    })
  })

  chunk('GlobalLighting', 3, () => {
    out.writeInt(map.timeOfDay)
    const light = ({ ambient, diffuse, towards }: Light): void => [...ambient, ...diffuse, ...towards].forEach(value => out.writeReal(value))
    for (const { ground, things } of map.lights) [ground[0], ...things, ground[1], ground[2]].forEach(light)
    out.writeInt(map.shadow)
  })

  chunk('WaypointsList', 1, () => {
    out.writeInt(map.links.length)
    for (const [from, to] of map.links) {
      out.writeInt(from)
      out.writeInt(to)
    }
  })
  out.destroy()

  const plain = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  parts.reduce((at, part) => (plain.set(part, at), at + part.length), 0)
  const packed = new Uint8Array(plain.length + 1024)
  return packed.slice(0, CompressionManager.compressData(CompressionType.COMPRESSION_REFPACK, plain, plain.length, packed, packed.length))
}
