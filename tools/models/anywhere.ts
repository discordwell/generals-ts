// Our own models (docs/own-models.md) in other browsers and on other cards, where there is no file of the game: does each come, is it seen, does it move, and does it look the same everywhere? Of the game's model it makes up what the page
// would say of it: bones where ours has them, and a flash at the muzzle. The rest goes the way of the page, in a worker.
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
import { HOUSES } from '../../src/browser/cratemodels.ts'
import { type OwnModel, plainName, readOwnModel, type Theirs } from '../../src/formats/ownmodel.ts'
import { USUAL } from '../../src/rust/enhance.ts'
import { FrameWriter } from '../draw/intake.ts'
import { built } from '../rust/built.ts'
import { asAddresses } from './beside.ts'
import type { Cell, Shown, ShowOrder } from './show.ts'
import { viewOf } from './view.ts'

const { values } = parseArgs({ options: { browser: { type: 'string', default: 'chromium' }, only: { type: 'string', default: '' }, folder: { type: 'string', default: '' }, size: { type: 'string', default: '160' }, out: { type: 'string', default: '.audit/anywhere' } } })
const SIZE = Number(values.size), root = resolve(import.meta.dirname, '../..'), folder = values.folder ? resolve(values.folder) : join(root, 'models'), BACKGROUND: [number, number, number] = [0.44, 0.39, 0.31]
/** `state` of rust/draw/src/men_play.rs */
const MOVING = 1, DYING = 2, ATTACKING = 64, FIRING = 256
/** So much of what it covers may be other than in the first browser. */
const APART = 0.03
const words = (bytes: ArrayBufferView): string => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')

/** A model of the game's in the words of ModelParts::read (rust/draw/src/model.rs): in the place of its body a sliver that nobody sees, from one end of ours to the other, since nothing is drawn of a model whose own size lies beside the picture. And a flash on the last bone. */
function standIn(bones: readonly (readonly number[])[], least: readonly number[], most: readonly number[]): Uint32Array {
  const all: number[] = [], bits = new Uint32Array(1), float = new Float32Array(bits.buffer)
  const whole = (...list: number[]): void => void all.push(...list), real = (...list: number[]): void => { for (const value of list) { float[0] = value; all.push(bits[0]!) } }
  const SOLID = 3 | 1 << 3 | 1 << 10 | 1 << 14 | 1 << 16 | 1 << 19, ADDED = 3 | 1 << 5 | 1 << 10 | 1 << 14 | 1 << 16 | 1 << 19
  const mesh = (bone: number, places: readonly (readonly number[])[], shader: number): void => {
    const count = places.length
    whole(bone, 0, 0, count, 1, 1)
    places.forEach(place => real(...place))
    places.forEach(() => real(1, 0, 0))
    whole(0, 1, 2)
    real(...new Array<number>(4 * count).fill(0))
    whole(1)
    real(1, 1, 1, 1, 1, 1, 1, 0, 0, 0)
    whole(1, 0, 0, 0, 0, 0)
    real(0, 0, 0, 0)
    whole(...new Array<number>(count).fill(0), ...new Array<number>(count).fill(0xffffffff), 1, shader, 1, 0, 0)
  }
  whole(bones.length, 0xffffffff, ...bones.slice(1).map(() => 0), 2, 0, 0, 0, 0, 0)
  bones.forEach(([x, y, z]) => real(0, 0, 0, 1, x!, y!, z!, 1))
  whole(2)
  mesh(0, [least, most, least.map(value => value + 0.01)], SOLID)
  mesh(bones.length - 1, [[0, -1, -1], [0, 1, -1], [0, 0, 1]], ADDED)
  return Uint32Array.from(all)
}

/** An afternoon, as `weather` of src/browser/cratelook.ts says it of a map. By night the suns are weaker, and lamps shine. */
function weatherAt(isNight: boolean): Float32Array {
  const all = new Float32Array(4 * (3 * 7 + HOUSES + 3)), by = isNight ? 0.35 : 1
  for (let set = 0; set < 3; set++) all.set([-0.5, -0.4, 0.77, 0, 0.8, 0.3, 0.5, 0, 0, 0.9, 0.4, 0, 0.9 * by, 0.86 * by, 0.76 * by, 1, 0.25 * by, 0.25 * by, 0.3 * by, 1, 0, 0, 0, 0, 0.32 * by, 0.32 * by, 0.36 * by, isNight ? 1 : 0], 28 * set)
  all.set([0, 0, 0, 0, 0.16, 0.38, 1, 0.4], 4 * 21)
  all.set([0.6, 0.6, 0.6, 1, -1500, -1200, 2300, 1], 4 * (21 + HOUSES))
  return all
}

interface Does { what: string; states?: number; seconds?: number; speed?: number; shot?: number; isNight?: boolean; isFar?: boolean }
const MAN: readonly Does[] = [{ what: 'stands' }, { what: 'runs', states: MOVING, seconds: 0.9, speed: 20 }, { what: 'a moment later', states: MOVING, seconds: 1.1, speed: 20 }, { what: 'fires', states: ATTACKING | FIRING, seconds: 1, shot: 0.07 }, { what: 'is dead', states: DYING, seconds: 4 }]
const THING: readonly Does[] = [{ what: 'stands' }, { what: 'drives', seconds: 0.5, speed: 12 }, { what: 'a moment later', seconds: 0.56, speed: 12 }, { what: 'where one plays', isFar: true }, { what: 'by night', isNight: true }]

function orderOf(file: string, own: OwnModel, wasm: string, movements: string): ShowOrder {
  const isMan = own.carries !== '', muzzle = own.bones.find(({ name }) => name === 'muzzle')?.place ?? [0, 0, 0]
  // What hangs on no bone hangs on the root.
  const bones: { name: string; place: readonly number[] }[] = [{ name: 'ROOTTRANSFORM', place: [0, 0, 0] }, ...(isMan ? [] : own.bones), { name: 'MUZZLE01', place: muzzle }]
  const theirs: Theirs = {
    scale: 1, bones: bones.map(({ name, place }) => ({ name, place, turn: [0, 0, 0, 1] })),
    parts: [{ name: 'BODY', bone: 0, isSkin: true, isSeen: true, isSolid: true, size: 3 }, { name: 'MUZZLEFX01', bone: bones.length - 1, isSkin: false, isSeen: true, isSolid: false, size: 3 },
      // What hangs on no bone stands in the place of a part, and hangs where that does.
      ...own.meshes.filter(({ links, bone }) => !links && bone < 0).map(({ name }) => ({ name: plainName(name), bone: 0, isSkin: false, isSeen: true, isSolid: true, size: 3 }))],
  }
  const places = own.meshes.filter(({ name }) => !/^shadow/i.test(name)).flatMap(({ places }) => [0, 1, 2].map(axis => places.filter((_, i) => i % 3 === axis))), ends = (of: (...all: number[]) => number): number[] => [0, 1, 2].map(axis => places.filter((_, i) => i % 3 === axis).reduce((end, list) => list.reduce((end, value) => of(end, value), end), of()))
  const [least, most] = isMan ? [[-9, -9, 0], [9, 9, 14]] : [ends(Math.min), ends(Math.max)], middle = least.map((value, k) => (value + most[k]!) / 2), near = 0.94 * SIZE / Math.hypot(...most.map((value, k) => value - least[k]!))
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
  const does = isMan ? MAN : THING, white = { width: 1, height: 1, levels: 1, layers: 1, internal: 0x8058, format: 0x1908, type: 0x1401, minFilter: 0x2600, magFilter: 0x2600, wrapU: 0x2901, wrapV: 0x2901 }
  return {
    wasm, model: words(standIn(bones.map(({ place }) => place), least, most)), animations: [], skins: [{ ...white, number: 1, bytes: words(new Uint8Array([255, 220, 120, 255])) }], weather: words(weatherAt(false)), night: words(weatherAt(true)),
    file: readFileSync(join(folder, file)).toString('base64'), men: isMan ? movements : null, wish: { ...theirs, pictures: asAddresses(own, folder) }, enhance: USUAL, background: BACKGROUND, size: SIZE, rows: [does.map(cell)], heads: does.map(({ what }) => what), names: [file.replace('.glb', '')],
  }
}

const program = built('drawpage')
if (!program) throw new Error('the crate that draws is not built: rust/x wasm drawpage')
const wasm = Buffer.from(program[0]!).toString('base64'), movements = readFileSync(join(root, 'models/men/movements.glb')).toString('base64')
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
    const shown = await show(page, orderOf(file, own, wasm, movements)), says = (text: string): void => {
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
