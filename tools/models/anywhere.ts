// Our own models (docs/own-models.md) in other browsers and on other cards, where there is no file of the game: does each come, is it seen, does it move, and does it look the same everywhere? What the page would
// say of the game's model is made up (alone.ts).
//
//   node tools/models/anywhere.ts [--browser chromium,webkit] [--only airngr,avleopard] [--folder models/towns] [--size 160] [--out .audit/anywhere]
//
// --folder: those that lie there, as the houses of the store when `store.ts get` has brought them. The first browser is the one with which the others are compared. In --out lies a sheet of all for each of them. `.github/workflows/models.yml` has it done by a Mac whenever a model is new.

import { build } from 'esbuild'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, firefox, type Page, webkit } from 'playwright'
import { type OwnModel, readOwnModel } from '../../src/formats/ownmodel.ts'
import { FrameWriter } from '../draw/intake.ts'
import { alone, ATTACKING, DYING, FIRING, MOVING, words } from './alone.ts'
import type { Cell, Shown, ShowOrder } from './show.ts'
import { tableIn, traitsFor } from './table.ts'
import { viewOf } from './view.ts'

const { values } = parseArgs({ options: { browser: { type: 'string', default: 'chromium' }, only: { type: 'string', default: '' }, folder: { type: 'string', default: '' }, size: { type: 'string', default: '160' }, out: { type: 'string', default: '.audit/anywhere' } } })
const SIZE = Number(values.size), root = resolve(import.meta.dirname, '../..'), folder = values.folder ? resolve(values.folder) : join(root, 'models')
/** So much of what it covers may be other than in the first browser. */
const APART = 0.03

interface Does { what: string; states?: number; seconds?: number; speed?: number; shot?: number; isNight?: boolean; isFar?: boolean }
const MAN: readonly Does[] = [{ what: 'stands' }, { what: 'runs', states: MOVING, seconds: 0.9, speed: 20 }, { what: 'a moment later', states: MOVING, seconds: 1.1, speed: 20 }, { what: 'fires', states: ATTACKING | FIRING, seconds: 1, shot: 0.07 }, { what: 'is dead', states: DYING, seconds: 4 }]
const THING: readonly Does[] = [{ what: 'stands' }, { what: 'drives', seconds: 0.5, speed: 12 }, { what: 'a moment later', seconds: 0.56, speed: 12 }, { what: 'where one plays', isFar: true }, { what: 'by night', isNight: true }]

function orderOf(file: string, own: OwnModel): ShowOrder {
  const { order, isMan, least, most } = alone(own, folder, file, traitsFor(table, file).traits), middle = least.map((value, k) => (value + most[k]!) / 2), near = 0.94 * SIZE / Math.hypot(...most.map((value, k) => value - least[k]!))
  const writer = new FrameWriter()
  const cell = ({ states = 0, seconds = 0, speed = 0, shot = -1, isNight = false, isFar = false }: Does, column: number): Cell => {
    // He begins to do it while he stands. In each column another one does it: how far his tracks have gone is counted from where he was first.
    const before = isMan ? 15 : 1, count = before + Math.round(30 * seconds) + 1
    const frames = Array.from({ length: count }, (_, number) => {
      const left = (count - 1 - number) / 30, fires = shot >= left
      writer.begin()
      writer.unit({ place: [-speed * left, 0, 0], turn: [0, 0, 0, 1], scale: 1, look: 1, animation: 0, frame: 0, hidden: fires ? 0 : 2, treads: [0, 0], house: 1, controls: [] }, 1 + column, 0, { set: isMan ? 1 : 0, ...(isMan && { did: { states: number < before ? 0 : states, shots: fires ? 1 : 0, lasts: 0, number: 7 } }) })
      return words(writer.end(number + 1, 1000 + Math.round(number * 1000 / 30)))
    })
    return { isOurs: true, isNight, frames, view: words(viewOf(middle, 0.6, 0.65, isFar ? Math.min(4, near) : near, SIZE)) }
  }
  const does = isMan ? MAN : THING
  return { ...order, size: SIZE, rows: [does.map(cell)], heads: does.map(({ what }) => what), names: [file.replace('.glb', '')] }
}

const { table } = tableIn(folder)
const files = readdirSync(folder).filter(name => name.endsWith('.glb') && values.only.split(',').some(part => name.includes(part))).sort()
const models = new Map(files.map(file => [file, readOwnModel(readFileSync(join(folder, file)), file)]))
const { outputFiles } = await build({ stdin: { contents: `import './show.ts'\nonmessage = ({ data }) => show(data).then(postMessage, error => postMessage(String(error.stack ?? error)))`, resolveDir: fileURLToPath(new URL('.', import.meta.url)), loader: 'ts' }, bundle: true, format: 'iife', target: 'es2022', write: false, logLevel: 'error' })
mkdirSync(values.out, { recursive: true })

/** Each in a worker of its own, which takes its card with it when it goes. */
const show = (page: Page, order: ShowOrder): Promise<Shown | string> => page.evaluate(order => new Promise<Shown | string>(resolve => {
  const worker = new Worker('/show.js')
  const end = (said: Shown | string): void => {
    worker.terminate()
    resolve(said)
  }
  worker.onmessage = ({ data }) => end(data as Shown | string)
  worker.onerror = event => end(event.message)
  worker.postMessage(order)
}), order)
/** All pictures below each other in four columns */
const sheetOf = (page: Page, pictures: string[]): Promise<string> => page.evaluate(async pictures => {
  const images = await Promise.all(pictures.map(async picture => { const image = new Image(); image.src = `data:image/png;base64,${picture}`; await image.decode(); return image })), { width, height } = images[0]!
  const canvas = Object.assign(document.createElement('canvas'), { width: 4 * width, height: height * Math.ceil(images.length / 4) }), paper = canvas.getContext('2d')!
  images.forEach((image, i) => paper.drawImage(image, (i % 4) * width, height * Math.floor(i / 4)))
  return canvas.toDataURL('image/jpeg', 0.7).split(',')[1]!
}, pictures)

const first = new Map<string, number[]>(), wrong: string[] = []
for (const [which, name] of values.browser.split(',').entries()) {
  const browser = await { chromium, firefox, webkit }[name as 'webkit'].launch({ args: name === 'chromium' ? ['--use-angle=default', '--ignore-gpu-blocklist'] : [] }), page = await browser.newPage(), pictures: string[] = [], begun = performance.now()
  page.on('console', message => { if (message.type() === 'error') console.log(`[${name}] ${message.text().slice(0, 1000)}`) })
  await page.route('http://localhost/**', route => route.fulfill(route.request().url().endsWith('.js') ? { contentType: 'text/javascript', body: outputFiles[0]!.text } : { contentType: 'text/html', body: '<!doctype html><title>models</title>' }))
  await page.goto('http://localhost/')
  const card = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'no WebGL 2'
  })
  console.log(`${name} ${browser.version()}, ${card}`)
  for (const [file, own] of models) {
    const shown = await show(page, orderOf(file, own)), says = (text: string): void => {
      wrong.push(`${name}: ${file}: ${text}`)
      console.log(`WRONG: ${wrong.at(-1)}`)
    }
    if (typeof shown === 'string') {
      says(shown.slice(0, 1500))
      continue
    }
    shown.said.forEach(says)
    pictures.push(shown.picture)
    const [cells] = shown.cells as [Shown['cells'][0]], covered = cells.map(({ covered }) => covered), [one, other] = [1, 2].map(k => Buffer.from(cells[k]!.points, 'base64')) as [Buffer, Buffer]
    let moved = 0
    for (let i = 0; i < one.length; i += 3) if (Math.abs(one[i]! - other[i]!) + Math.abs(one[i + 1]! - other[i + 1]!) + Math.abs(one[i + 2]! - other[i + 2]!) > 24) moved++
    console.log(`${file.padEnd(22)} covers ${covered.join(' ')}, ${moved} points are others a moment later`)
    // Of the stand-in hardly a point is seen.
    if (covered.some((points, k) => points < (k === 3 && own.carries === '' ? 20 : SIZE))) says('the game\'s model is there and not ours')
    if (covered.some(points => points > 0.95 * SIZE * SIZE)) says('there is no picture: not even the ground has its colour')
    if (moved === 0 && (own.carries !== '' || own.meshes.some(({ name }) => /_(left|right)$/i.test(name)))) says('it does not move')
    const before = first.get(file)
    if (which === 0) first.set(file, covered)
    else if (before?.some((points, k) => Math.abs(points - covered[k]!) > Math.max(12, APART * points))) says(`it covers other points than in the first browser: ${before.join(' ')}`)
  }
  if (pictures.length > 0) writeFileSync(join(values.out, `${name}.jpg`), Buffer.from(await sheetOf(page, pictures), 'base64'))
  console.log(`${name}: ${pictures.length} of ${models.size} shown in ${((performance.now() - begun) / 1000).toFixed(0)} s`)
  await browser.close()
}
console.log(wrong.length === 0 ? 'nothing is wrong' : `${wrong.length} things are wrong`)
process.exitCode = wrong.length === 0 ? 0 : 1
