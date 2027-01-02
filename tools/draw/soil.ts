// Every ground of both games as rust/draw draws it, with the player's own tiles and without a game: all of them in some minutes.
//
//   node tools/draw/soil.ts FOLDER [NAME ...] [--enhance 000,324] [--zoom 1] [--time 20] [--size 720x450] [--out .audit/soil]
//        a picture of each ground for each of these numbers (src/rust/enhance.ts): NAME-324.png. --zoom 0.4 is near by. 200324, 400324 and 600324 are the three ways of `LIVELY` in rust/draw/src/enhance_ground.rs, --time are seconds, for the wind
//   node tools/draw/soil.ts FOLDER --count [NAME ...] [--enhance 000,324]
//        how much each ground is like itself moved by some way, from 0 to 1, and by which, in units of the map: a tile that lies beside itself has nearly 1 at its own width, and the eye sees rows. `middle` is that of all which nobody has laid or sown
//
// FOLDER holds Zero Hour and Generals, wherever they lie in it. The crate comes from FAST=1 rust/x wasm drawpage. The pictures hold the game's own: they are for whoever has made them.

import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { LAID, ownGrounds, WHOLE } from '../../src/browser/owngrounds.ts'
import { KINDS } from '../../src/browser/ownkinds.ts'
import { G, GDIFileStream, openTexClass, TEXTURE_WIDTH, TILE_PIXEL_EXTENT, TXTextureClass, WorldHeightMap, type TileData } from '../../src/engine/all.ts'
import { startGame } from '../models/game.ts'
import type { Atlas, Look, Soil } from './soil-page.ts'

const { values, positionals: [folder, ...names] } = parseArgs({
  allowPositionals: true,
  options: { enhance: { type: 'string', default: '000,324' }, zoom: { type: 'string', default: '1' }, time: { type: 'string', default: '20' }, size: { type: 'string', default: '720x450' }, out: { type: 'string', default: '.audit/soil' }, count: { type: 'boolean', default: false } },
})
if (!folder) throw new Error('usage: node tools/draw/soil.ts FOLDER [NAME ...] [--count]')
const numbers = values.enhance.split(','), [width, height] = values.count ? [512, 512] : (values.size.split('x').map(Number) as [number, number])

startGame(folder)
if (names.length === 0) for (let terrain = G.TheTerrainTypes!.m_terrainList; terrain; terrain = terrain.m_next) names.push(terrain.m_name)

interface Ground { name: string; isMade: boolean }
/** So many at once as surely find room in one texture */
const AT_ONCE = 12, RIM = 4
/** As terraintex.ts lays them, each with its own other side as its rim */
function atlasOf(names: string[]): { grounds: Ground[]; atlas: Atlas } {
  const classes: TXTextureClass[] = [], tiles: (TileData | null)[] = [], picture = Buffer.alloc(4 * TEXTURE_WIDTH ** 2)
  let [x, y, high] = [RIM, RIM, 0]
  for (const name of names) {
    const own = new TXTextureClass()
    own.name = name
    const file = openTexClass(own)
    if (!file) continue
    const stream = new GDIFileStream(file)
    own.firstTile = tiles.length
    own.numTiles = WorldHeightMap.countTiles(stream)
    own.width = Math.sqrt(own.numTiles)
    stream.rewind()
    if (own.numTiles > 0 && WorldHeightMap.readTiles(stream, tiles, own.width, own.firstTile)) {
      const size = own.width * TILE_PIXEL_EXTENT
      if (x + size + RIM > TEXTURE_WIDTH) [x, y, high] = [RIM, y + high + 2 * RIM, 0]
      own.positionInTexture.x = x
      own.positionInTexture.y = y
      for (let row = -RIM; row < size + RIM; row++) for (let column = -RIM; column < size + RIM; column++) {
        // The tiles begin below, the texture above.
        const [across, up] = [(column + size) % size, size - 1 - (row + size) % size], tile = tiles[own.firstTile + Math.floor(up / TILE_PIXEL_EXTENT) * own.width + Math.floor(across / TILE_PIXEL_EXTENT)]!
        const from = 4 * ((up % TILE_PIXEL_EXTENT) * TILE_PIXEL_EXTENT + across % TILE_PIXEL_EXTENT), to = 4 * ((y + row) * TEXTURE_WIDTH + x + column), points = tile.getDataPtr()
        picture.set([points[from + 2]!, points[from + 1]!, points[from]!, 255], to)
      }
      classes.push(own)
      x += size + 2 * RIM
      high = Math.max(high, size)
    }
    file.close()
  }
  if (y + high > TEXTURE_WIDTH) throw new Error('These are too many at once.')
  for (const own of classes) for (let i = 0; i < own.numTiles; i++) tiles[own.firstTile + i]!.updateMips()
  const words = ownGrounds({ m_textureClasses: classes, m_numTextureClasses: classes.length, getSourceTile: (tile: number) => tiles[tile] ?? null } as unknown as WorldHeightMap)
  const grounds = classes.map(({ name }, i): Ground => ({ name, isMade: words[12 * i + 3] === LAID || ![0, WHOLE].includes(words[12 * i + 3]! >>> 16) }))
  return { grounds, atlas: { words: [...words], picture: picture.toString('base64'), tiles: classes.map(({ positionInTexture: { x, y }, width }) => ({ x, y, size: width * TILE_PIXEL_EXTENT })) } }
}

const here = fileURLToPath(new URL('.', import.meta.url))
const { outputFiles } = await build({ entryPoints: [join(here, 'soil-page.ts')], bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning' })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const found = new Map<string, number[]>(numbers.map(number => [number, []]))
mkdirSync(values.out, { recursive: true })
try {
  const page = await browser.newPage()
  page.on('pageerror', error => console.log(String(error)))
  await page.setContent('<p>')
  await page.addScriptTag({ type: 'module', content: outputFiles[0]!.text })
  await page.waitForFunction(() => 'repeats' in window)
  const call = <Name extends keyof Soil>(name: Name, ...words: Parameters<Soil[Name]>): Promise<Awaited<ReturnType<Soil[Name]>>> =>
    page.evaluate(([name, words]) => (window as unknown as Record<string, (...words: unknown[]) => unknown>)[name]!(...words), [name, words] as const) as Promise<Awaited<ReturnType<Soil[Name]>>>
  await call('start', readFileSync('build/rust/drawpage.wasm').toString('base64'), KINDS.length, width, height)
  for (let first = 0; first < names.length; first += AT_ONCE) {
    const { grounds, atlas } = atlasOf(names.slice(first, first + AT_ONCE))
    if (grounds.length === 0) continue
    await call('take', atlas)
    for (const [which, { name, isMade }] of grounds.entries()) {
      const line: string[] = []
      for (const number of numbers) {
        const look: Look = { which, enhance: parseInt(number, 16), zoom: values.count ? 0 : Number(values.zoom), time: Number(values.time) }
        await call('draw', look)
        if (!values.count) {
          writeFileSync(join(values.out, `${name}-${number}.png`), Buffer.from(await call('picture'), 'base64'))
          continue
        }
        const { most, by } = await call('repeats')
        line.push(`${number} ${most.toFixed(2)} by ${by.map(k => k.toFixed(0)).join(', ')}`)
        if (!isMade) found.get(number)!.push(most)
      }
      if (values.count) console.log(`${name.padEnd(30)}${line.join('   ')}${isMade ? '   laid or sown' : ''}`)
    }
  }
} finally {
  await browser.close()
}
if (values.count) for (const [number, all] of found) console.log(`${number}: middle ${all.sort((a, b) => a - b)[all.length >> 1]?.toFixed(2)}, worst ${all.at(-1)?.toFixed(2)}, of ${all.length}`)
else console.log(`pictures of ${names.length} grounds in ${values.out}`)
process.exit()
