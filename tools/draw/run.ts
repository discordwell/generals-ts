// Starts what lies beside it in a browser without a window.
//
//   node tools/draw/run.ts compare FOLDER --map NAME [--size 1024x768] [--out build/rust-draw]
//        ten kinds of units drawn by the TypeScript engine and by the crate: NAME-engine.png, NAME-crate.png and NAME-difference.png, and how much they differ
//        --ground            also the ground below them
//        --shadows map       and their shadows: none, map or volumes
//
// FOLDER holds Zero Hour and Generals, wherever they lie in it. Before it: rust/x wasm draw

import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, type Page } from 'playwright'
import { writePng } from '../../judge/png.ts'
import { findGames } from '../../src/browser/page/folders.ts'
import { serve } from '../page.ts'
import type { Compared, CompareOrder } from './compare.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const here = fileURLToPath(new URL('.', import.meta.url))

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { ground: { type: 'boolean', default: false }, shadows: { type: 'string', default: 'none' }, map: { type: 'string' }, size: { type: 'string', default: '1024x768' }, out: { type: 'string', default: 'build/rust-draw' } },
})
const [command, folder] = positionals
if (!folder || !values.map) throw new Error('usage: node tools/draw/run.ts compare FOLDER --map NAME')
const [width, height] = values.size.split('x').map(Number) as [number, number]
mkdirSync(values.out, { recursive: true })

async function bundle(name: string): Promise<string> {
  const { outputFiles } = await build({ entryPoints: [join(here, name)], bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning' })
  return outputFiles[0]!.text
}

/** A page with the games below games/, as tools/page.ts hands them out. */
async function open(): Promise<{ page: Page; games: { zeroHour: object[]; generals: object[] }; close: () => Promise<void> }> {
  const { address, server } = await serve(0, resolve(folder!))
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('console', message => console.log(message.text()))
  page.on('pageerror', error => console.log(String(error)))
  await page.goto(`${address}LICENSE.md`)
  const list = (await (await fetch(`${address}games/index.json`)).json()) as { path: string; size: number; time: number }[]
  const { zeroHour, generals } = findGames(list.map(file => ({ ...file, source: `${address}games/${file.path.split('/').map(encodeURIComponent).join('/')}` })))
  if (!zeroHour || !generals) throw new Error('Both games have to lie in the folder.')
  return { page, games: { zeroHour, generals }, close: async () => { await browser.close(); server.close() } }
}

const wasm = readFileSync(join(root, 'build/rust/draw.wasm')).toString('base64')

async function compare(): Promise<void> {
  const { page, games, close } = await open()
  const order: Omit<CompareOrder, 'wasm'> = {
    ...(games as unknown as Pick<CompareOrder, 'zeroHour' | 'generals'>), map: values.map!, width, height, isWhole: values.ground, shadows: values.shadows as CompareOrder['shadows'],
    shots: [{ rounds: 40, distance: 260, pitch: 38, angle: 0 }, { rounds: 5, distance: 130, pitch: 30, angle: 60 }, { rounds: 5, distance: 420, pitch: 60, angle: 200 }],
  }
  const answers = await page.evaluate(async ({ code, order, wasm }) => {
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' })
    const bytes = Uint8Array.from(atob(wasm), letter => letter.charCodeAt(0))
    const compared = await new Promise<Compared[]>((resolve, reject) => {
      worker.onerror = event => reject(new Error(event.message))
      worker.addEventListener('message', ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data)))
      worker.postMessage({ ...order, wasm: bytes.buffer })
    })
    const text = (picture: Uint8Array): string => {
      let all = ''
      for (let at = 0; at < picture.length; at += 0x8000) all += String.fromCharCode(...picture.subarray(at, at + 0x8000))
      return btoa(all)
    }
    return compared.map(({ engine, crate, ...more }) => ({ ...more, engine: text(engine), crate: text(crate) }))
  }, { code: await bundle('compare.ts'), order, wasm })
  answers.forEach(({ units, ...pictures }, number) => {
    const [engine, crate] = [pictures.engine, pictures.crate].map(text => Buffer.from(text, 'base64')) as [Buffer, Buffer]
    const at = (bytes: Buffer, i: number, k: number): number => bytes[4 * ((height - 1 - Math.floor(i / width)) * width + (i % width)) + k]!
    const difference = Buffer.alloc(3 * width * height)
    let [sum, drawn, far, near] = [0, 0, 0, 0]
    const isBackground = (i: number): boolean => [0, 1, 2].every(k => at(engine, i, k) === at(engine, 0, k) && at(crate, i, k) === at(crate, 0, k))
    for (let i = 0; i < width * height; i++) {
      let most = 0
      for (let k = 0; k < 3; k++) {
        const apart = Math.abs(at(engine, i, k) - at(crate, i, k))
        most = Math.max(most, apart)
        difference[3 * i + k] = Math.min(255, 8 * apart)
      }
      if (isBackground(i)) continue
      sum += most
      drawn++
      if (most > 32) far++
      if (most > 2) near++
    }
    const picture = (bytes: Buffer) => writePng({ width, height, rgb: Buffer.from(Uint8Array.from({ length: 3 * width * height }, (_, i) => at(bytes, Math.floor(i / 3), i % 3))) })
    writeFileSync(join(values.out, `${number + 1}-engine.png`), picture(engine))
    writeFileSync(join(values.out, `${number + 1}-crate.png`), picture(crate))
    writeFileSync(join(values.out, `${number + 1}-difference.png`), writePng({ width, height, rgb: difference }))
    const part = (count: number): string => `${((100 * count) / drawn).toFixed(2)} %`
    console.log(`${number + 1}: ${units} units on ${drawn} points; largest difference of a colour in a point, on average ${(sum / drawn).toFixed(2)} of 255; differ by more than 2: ${part(near)}, by more than 32: ${part(far)}`)
  })
  await close()
}

if (command === 'compare') await compare()
else throw new Error(`What is ${command}?`)
