// Starts what lies beside it in a browser without a window.
//
//   node tools/draw/run.ts compare FOLDER --map NAME [--size 1024x768] [--out build/rust-draw]
//        ten kinds of units drawn by the TypeScript engine and by the crate: NAME-engine.png, NAME-crate.png and NAME-difference.png, and how much they differ
//        --ground            also the ground below them
//        --shadows volumes   and their shadows
//        --enhance 213       what of the better graphics is on in the crate's: src/rust/enhance.ts. For field too
//        --kinds buildings   ten kinds of these, or of what flies: air. names:A,B has the kinds with these names
//        --hour night        morning, afternoon, evening or night in place of the map's own
//        --lights 6          so many lights of explosions among them
//        --shroud            only a circle around the middle is not dark
//        --looks             the ways in which a unit can be seen, one after the other: chosen, half seen, by its heat, behind a building, and behind one by its heat
//   node tools/draw/run.ts effects FOLDER [--map NAME] [--of lists] [--only 12,40] [--frames 5,20] [--ground] [--size 512x384] [--out build/rust-draw]
//        every particle system of the game alone, or --of lists every list of effects that it starts for a shot, a hit or a death, or --of beams its lasers and what bullets draw behind them, drawn by both, and how much they differ: the ones that differ most, by their numbers. With --only pictures of these, engine and crate side by side
//   node tools/draw/run.ts field FOLDER [--map NAME] [--size 1440x900] [--units 1000,4000,8000] [--idle-card] [--out build/rust-draw]
//        thousands of units of ten kinds that march: how long a frame of the logic takes to be taken in, a picture to be said, and the card to draw it, without shadows and with them. Pictures of it in --out
//        --pictures 120      so many for each line of the table; --shadows none only without them
//        --idle-card         a card that draws nothing and counts: what our own code costs
//        --serve             only serves the page, for whoever wants to see it. Its last line says what the address may ask for
//   node tools/draw/run.ts colours FOLDER --map NAME [--of NAME,NAME] [--hour night] [--enhance 213] [--colours FILE] [--distance 330] [--wash 0.3] [--size 960x600] [--out build/rust-draw]
//        units of these kinds, or of twenty, in the colours of 64 players, a picture for each kind. --colours has others: a list of [red, green, blue] as JSON. --distance is how far away the camera stands: 330 is the usual, 700 is high above, 90 is near by. --wash is how much of the colour lies on all of a unit
//        --measure           the same unit once in each colour, and what reaches the screen: how far the colours are apart there, and from the ground. All of it is in colours.json
//
// FOLDER holds Zero Hour and Generals, wherever they lie in it. The crate comes from FAST=1 rust/x wasm drawpage, or for whoever has no
// Rust from a branch that git has fetched.

import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, type Page } from 'playwright'
import { writePng } from '../../judge/png.ts'
import { findGames } from '../../src/browser/page/folders.ts'
import { SHADOWS } from '../../src/rust/drawing.ts'
import { enhanceFrom } from '../../src/rust/enhance.ts'
import { shareFiles } from '../host/files.ts'
import { filesIn, serve } from '../page.ts'
import { apart } from '../../src/engine/manycolours.ts'
import { built } from '../rust/built.ts'
import type { ColoursOrder, Field, Reaching } from './colours.ts'
import type { Compared, CompareOrder } from './compare.ts'
import type { EffectCompared, EffectsOrder } from './effects.ts'
import type { Measured, Scene } from './field-draw.ts'

const here = fileURLToPath(new URL('.', import.meta.url))

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { units: { type: 'string', default: '1000,4000,8000' }, 'idle-card': { type: 'boolean', default: false }, serve: { type: 'boolean', default: false }, ground: { type: 'boolean', default: false }, looks: { type: 'boolean', default: false }, kinds: { type: 'string', default: 'units' }, hour: { type: 'string' }, lights: { type: 'string', default: '0' }, shroud: { type: 'boolean', default: false }, shadows: { type: 'string' }, colours: { type: 'string' }, distance: { type: 'string', default: '330' }, wash: { type: 'string', default: '0' }, measure: { type: 'boolean', default: false }, pictures: { type: 'string', default: '120' }, map: { type: 'string' }, enhance: { type: 'string', default: '000' }, only: { type: 'string' }, of: { type: 'string', default: 'systems' }, frames: { type: 'string', default: '5,20' }, size: { type: 'string' }, out: { type: 'string', default: 'build/rust-draw' } },
})
const [command, folder] = positionals
if (!folder || ((command === 'compare' || command === 'colours') && !values.map)) throw new Error('usage: node tools/draw/run.ts compare FOLDER --map NAME | field FOLDER')
const [width, height] = (values.size ?? (command === 'field' ? '1440x900' : command === 'effects' ? '512x384' : command === 'colours' ? (values.measure ? '400x300' : '1280x800') : '1024x768')).split('x').map(Number) as [number, number]
mkdirSync(values.out, { recursive: true })

async function bundle(name: string): Promise<string> {
  const { outputFiles } = await build({ entryPoints: [join(here, name)], bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning' })
  return outputFiles[0]!.text
}

/** A page that gets the games as tools/page.ts hands them out. */
async function open(): Promise<{ page: Page; address: string; games: { zeroHour: object[]; generals: object[] }; close: () => Promise<void> }> {
  const { address, games, server } = await serve(0, resolve(folder!))
  const { zeroHour, generals } = games!
  if (!zeroHour || !generals) throw new Error('Both games have to lie in the folder.')
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('console', message => console.log(message.text()))
  page.on('pageerror', error => console.log(String(error)))
  await page.goto(`${address}LICENSE.md`)
  return { page, address, games: { zeroHour, generals }, close: async () => { await browser.close(); server.close() } }
}

const LOOKS = ['plain', 'chosen', 'dark', 'hiding', 'found', 'heat', 'clear', 'behind', 'sought'] as const satisfies CompareOrder['shots'][number]['deed'][]

const wasm = Buffer.from((built('drawpage') ?? process.exit(1))[0]!)

async function compare(): Promise<void> {
  const { page, games, close } = await open()
  const wide = values.kinds === 'units' ? 1 : 2.2
  const order: Omit<CompareOrder, 'wasm'> = {
    ...(games as unknown as Pick<CompareOrder, 'zeroHour' | 'generals'>), map: values.map!, width, height, isWhole: values.ground, shadows: (values.shadows ?? 'none') as CompareOrder['shadows'], enhance: enhanceFrom(values.enhance),
    kinds: values.kinds as CompareOrder['kinds'], hour: values.hour ? 1 + ['morning', 'afternoon', 'evening', 'night'].indexOf(values.hour) as CompareOrder['hour'] : null, lights: Number(values.lights), isShrouded: values.shroud,
    shots: values.looks ? LOOKS.map((deed, i) => ({ rounds: deed === 'dark' ? 40 : i ? 3 : 20, distance: 260 * wide, pitch: 38, angle: 0, deed })) : [{ rounds: 40, distance: 260 * wide, pitch: 38, angle: 0 }, { rounds: 5, distance: 130 * wide, pitch: 30, angle: 60 }, { rounds: 5, distance: 420 * wide, pitch: 60, angle: 200 }],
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
  }, { code: await bundle('compare.ts'), order, wasm: wasm.toString('base64') })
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
    console.log(`${number + 1}${order.shots[number]!.deed ? ` ${order.shots[number]!.deed}` : ''}: ${units} units on ${drawn} points; largest difference of a colour in a point, on average ${(sum / drawn).toFixed(2)} of 255; differ by more than 2: ${part(near)}, by more than 32: ${part(far)}`)
  })
  await close()
}

/** The page of the field. It gets the games for the ticket. */
async function serveField(): Promise<{ address: string; ticket: string; close: () => void }> {
  const made: Record<string, string | Uint8Array> = { 'index.html': '<!doctype html><title>A field</title><style>body{margin:0;background:#222;color:#ddd;font:14px sans-serif}p{margin:8px}</style><script type="module" src="field-page.js"></script>', 'draw.wasm': wasm }
  for (const name of ['field-page', 'field-models', 'field-draw']) made[`${name}.js`] = await bundle(`${name}.ts`)
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname).slice(1) || 'index.html'
    const type = { html: 'text/html', js: 'text/javascript', wasm: 'application/wasm' }[path.split('.').at(-1)!]
    if (made[path] !== undefined) response.writeHead(200, { 'content-type': type! }).end(made[path])
    else response.writeHead(404).end()
  })
  await new Promise<void>(resolve => server.listen(values.serve ? 8001 : 0, '127.0.0.1', resolve))
  const origin = `http://localhost:${(server.address() as AddressInfo).port}`
  const share = await shareFiles(findGames(filesIn(folder!)), origin)
  return { address: `${origin}/`, ticket: share.ticket(true), close: () => { server.close(); share.close() } }
}

declare const measure: (scene: Scene) => Promise<Measured>
declare const renderer: string | undefined
declare const failure: string | undefined

async function field(): Promise<void> {
  const { address, ticket, close } = await serveField()
  if (values.serve) return console.log(`${address}#${ticket}`)
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width, height: height + 40 } })
  page.on('console', message => console.log(message.text()))
  page.on('pageerror', error => console.log(String(error)))
  const words = new URLSearchParams({ measure: '', size: `${width}x${height}`, enhance: values.enhance, ...(values.map && { map: values.map }), ...(values['idle-card'] && { idle: '' }) })
  await page.goto(`${address}?${words}#${ticket}`)
  await page.waitForFunction(() => (typeof renderer !== 'undefined') || (typeof failure !== 'undefined'), null, { timeout: 300_000 })
  const failed = await page.evaluate(() => (typeof failure === 'undefined' ? null : failure))
  if (failed) throw new Error(failed)
  console.log(`${await page.evaluate(() => renderer)}, ${width}x${height}. Milliseconds in the middle / for 95 of 100`)
  console.log(`${'units'.padStart(6)}  ${'view'.padEnd(5)}${'shadows'.padEnd(9)}${'in it'.padStart(6)}${'take a frame'.padStart(15)}${'say a picture'.padStart(15)}${'until drawn'.padStart(15)}${'KB a frame'.padStart(12)}${values['idle-card'] ? `${'calls'.padStart(7)}${'draws'.padStart(7)}${'triangles'.padStart(11)}${'KB sent'.padStart(9)}` : ''}`)
  const two = ([middle, most]: [number, number]): string => `${middle.toFixed(2)} / ${most.toFixed(2)}`.padStart(15)
  for (const units of values.units.split(',').map(Number)) for (const view of ['all', 'near'] as const) for (const shadows of SHADOWS) {
    if (values.shadows && shadows !== values.shadows) continue
    const measured = await page.evaluate(scene => measure(scene), { units, view, shadows, pictures: Number(values.pictures) })
    const { drawn, take, say, card, counts, handed } = measured
    console.log(`${String(units).padStart(6)}  ${view.padEnd(5)}${shadows.padEnd(9)}${String(drawn).padStart(6)}${two(take)}${two(say)}${values['idle-card'] ? '-'.padStart(15) : two(card)}${handed.toFixed(0).padStart(12)}${counts ? `${String(counts.calls).padStart(7)}${String(counts.draws).padStart(7)}${String(counts.triangles).padStart(11)}${counts.kilobytes.toFixed(0).padStart(9)}` : ''}`)
    if (!values['idle-card'] && shadows !== 'none') await page.locator('canvas').screenshot({ path: join(values.out, `field-${units}-${view}-${shadows}.png`) })
  }
  await browser.close()
  close()
}

async function effects(): Promise<void> {
  const { page, games, close } = await open()
  const only = values.only?.split(',').map(Number) ?? []
  const order: Omit<EffectsOrder, 'wasm'> = { ...(games as unknown as Pick<EffectsOrder, 'zeroHour' | 'generals'>), map: values.map, width, height, only, kind: values.of as EffectsOrder['kind'], frames: values.frames.split(',').map(Number), hasGround: values.ground }
  const answers: (Omit<EffectCompared, 'engine' | 'crate'> & { engine?: string; crate?: string })[] = await page.evaluate(async ({ code, order, wasm }) => {
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' })
    const compared: EffectCompared[] = []
    await new Promise<void>((resolve, reject) => {
      worker.onerror = event => reject(new Error(event.message))
      worker.addEventListener('message', ({ data }) => (data === 'done' ? resolve() : data.error ? reject(new Error(data.error)) : compared.push(data)))
      worker.postMessage({ ...order, wasm: Uint8Array.from(atob(wasm), letter => letter.charCodeAt(0)).buffer })
    })
    const text = (picture: Uint8Array): string => {
      let all = ''
      for (let at = 0; at < picture.length; at += 0x8000) all += String.fromCharCode(...picture.subarray(at, at + 0x8000))
      return btoa(all)
    }
    return compared.map(({ engine, crate, ...more }) => ({ ...more, ...(engine && crate && { engine: text(engine), crate: text(crate) }) }))
  }, { code: await bundle('effects.ts'), order, wasm: wasm.toString('base64') })
  const seen = answers.filter(({ drawn }) => drawn > 0)
  const middle = (list: number[]): string => { list.sort((a, b) => a - b); return [0.5, 0.95, 1].map(part => list[Math.ceil(part * list.length) - 1]?.toFixed(2)).join(' / ') }
  console.log(`${answers.length} pictures with particles, ${seen.length} with something to see. How far a point is off at most in one of its colours, mean of a picture, in the middle / for 95 of 100 / the worst: ${middle(seen.map(({ mean }) => mean))} of 255`)
  console.log(`Points that are off by more than 8, in 100: ${middle(seen.map(({ far, drawn }) => (100 * far) / drawn))}`)
  for (const { number, frame, particles, drawn, mean, far, engine, crate } of seen.sort((a, b) => b.mean * b.drawn - a.mean * a.drawn).slice(0, only.length || 25)) {
    console.log(`${String(number).padStart(5)} frame ${String(frame).padStart(3)}: ${String(particles).padStart(4)} particles, ${String(drawn).padStart(6)} points, off by ${mean.toFixed(2)}, ${((100 * far) / drawn).toFixed(1)} in 100 by more than 8`)
    if (!engine || !crate) continue
    const [left, right] = [Buffer.from(engine, 'base64'), Buffer.from(crate, 'base64')]
    const rgb = Buffer.alloc(6 * width * height)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let k = 0; k < 3; k++) {
      const from = 4 * ((height - 1 - y) * width + x) + k
      rgb[3 * (2 * y * width + x) + k] = left[from]!
      rgb[3 * ((2 * y + 1) * width + x) + k] = right[from]!
    }
    writeFileSync(join(values.out, `effect-${number}-${frame}.png`), writePng({ width: 2 * width, height, rgb }))
  }
  await close()
}

async function colours(): Promise<void> {
  const { page, address, games, close } = await open()
  await page.request.get(address) // It makes the page, and with it the list of our maps.
  const order: Omit<ColoursOrder, 'wasm'> = {
    ...(games as unknown as Pick<ColoursOrder, 'zeroHour' | 'generals'>), map: values.map!, address, width, height, enhance: enhanceFrom(values.enhance), kinds: values.of === 'systems' ? [] : values.of.split(','), isField: !values.measure, wash: Number(values.wash),
    colours: values.colours ? (JSON.parse(readFileSync(values.colours, 'utf8')) as number[][]).map(parts => parts.reduce((sum, part) => sum << 8 | part, 0)) : null,
    hour: values.hour ? 1 + ['morning', 'afternoon', 'evening', 'night'].indexOf(values.hour) as ColoursOrder['hour'] : null, shots: [{ distance: Number(values.distance), pitch: Number(values.distance) > 500 ? 50 : 40 }],
  }
  const { colours, fields, reaching } = await page.evaluate(async ({ code, order, wasm }) => {
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' })
    const { fields, ...more } = await new Promise<{ colours: number[]; fields: Field[]; reaching: Reaching[] }>((resolve, reject) => {
      worker.onerror = event => reject(new Error(event.message))
      worker.addEventListener('message', ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data)))
      worker.postMessage({ ...order, wasm: Uint8Array.from(atob(wasm), letter => letter.charCodeAt(0)).buffer })
    })
    const text = (picture: Uint8Array): string => {
      let all = ''
      for (let at = 0; at < picture.length; at += 0x8000) all += String.fromCharCode(...picture.subarray(at, at + 0x8000))
      return btoa(all)
    }
    return { ...more, fields: fields.map(({ picture, ...more }) => ({ ...more, text: text(picture) })) }
  }, { code: await bundle('colours.ts'), order, wasm: wasm.toString('base64') })
  for (const { name, text } of fields) {
    const from = Buffer.from(text, 'base64'), rgb = Buffer.from(Uint8Array.from({ length: 3 * width * height }, (_, i) => from[4 * ((height - 1 - Math.floor(i / 3 / width)) * width + (Math.floor(i / 3) % width)) + (i % 3)]!))
    writeFileSync(join(values.out, `colours-${name}.png`), writePng({ width, height, rgb }))
  }
  if (values.measure) writeFileSync(join(values.out, 'colours.json'), JSON.stringify({ colours, reaching }))
  for (const { name, points, seen, ground } of reaching) {
    const pairs = seen.flatMap((one, a) => seen.slice(a + 1).map((other, b) => ({ a, b: a + 1 + b, far: apart(one, other) }))).sort((one, other) => one.far - other.far)
    const [nearest] = seen.map((one, a) => ({ a, far: apart(one, ground) })).sort((one, other) => one.far - other.far)
    console.log(`${name.padEnd(40)}${String(points).padStart(6)} points show it. The nearest: ${pairs.slice(0, 4).map(({ a, b, far }) => `${a + 1} and ${b + 1} ${far.toFixed(3)}`).join(', ')}; in the middle ${pairs[pairs.length >> 1]?.far.toFixed(3)}. To the ground ${nearest!.a + 1} ${nearest!.far.toFixed(3)}`)
  }
  await close()
}

if (command === 'compare') await compare()
else if (command === 'colours') await colours()
else if (command === 'effects') await effects()
else if (command === 'field') await field()
else throw new Error(`What is ${command}?`)
