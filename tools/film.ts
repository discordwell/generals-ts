// A film out of matches that were played. A match can be played again bit by bit, so each picture of it can be taken, however long that takes: 60 a second with everything that the better graphics have, also on a machine without a graphics card.
//
//   node tools/film.ts moments GAME FILM.json MATCH [-- minutes=30 states=FOLDER]   where in this match the most fight and fall, natively (rust/film)
//   node tools/film.ts scout GAME FILM.json MATCH [--stills 12] [--only soldiers] [-- minutes=30]     the best of them as pictures, from the usual height and from the highest, FOLDER/MATCH-036000-high.jpg, and of a few soldiers from near by. --wears "ace, hat": only soldiers among whom one has such a thing (models/traits.json5). --only: those of the lists with this word in their names
//   node tools/film.ts states GAME FILM.json         how each match stood when a cut begins
//   node tools/film.ts shoot GAME FILM.json CUT [--part 1/4] [--stills 10] [--size 1920x1080] [--enhance 324] [--card] [--threads 4]    the pictures of a cut, or a part of them, as FOLDER/CUT-1of4.mp4, and what is heard as FOLDER/CUT.heard.json
//                                                    --patience 900: so many seconds the first picture waits for larger textures that the machine has to make itself
//                                                    --stills: only so many, from its beginning to its end, as FOLDER/CUT-0007.jpg, for whoever looks for a good moment
//                                                    --original: once more with the pictures of the original, FOLDER/CUT-original-1of1.mp4, for a cut with "sweep"
//   node tools/film.ts join GAME FILM.json [--megabytes 24] [--still 12] [--size 1280x720] [--rate 30] [--out FILM.mp4]    all parts and the sound one behind the other, as large as it may be, and beside it the picture at second 12, FILM.jpg, for where the film stands still
//   node tools/film.ts all GAME FILM.json               one after the other, for a machine that is quick enough: with --card on a Mac
//
// GAME holds Zero Hour, with Generals in it. FOLDER is that of FILM.json. Nothing of it goes into the repository: pictures of the game are the game's.
//
//   { "matches": { "one": { "map": "Meridian", "seed": 7, "cash": 10000, "slots": "CH,-1,-1,-1,0:CM,-1,-1,-1,1", "colours": ["2a5fd0", "c8281e"] } },
//     "cuts": [{ "name": "a", "match": "one", "from": 36000, "seconds": 7, "warm": 8, "camera": [{ "at": 0, "x": 1200, "y": 3400, "high": 1, "turn": 0 }, { "at": 7, "x": 1400, "y": 3500, "high": 1.5, "turn": 15 }] }] }
//   "show": [1.5, 5] takes only these seconds of a cut that is shot already, and "volume": 0.6 makes its sound softer. A cut may also be { "name": "m", "clip": "map.mp4", "from": 3, "seconds": 5, "speed": 15 }: a film that is there already, such as the map of a war by tools/warmap.ts.
//
// The slots are those of src/browser/page/skirmish.ts; colours, one for each team, need not be said. Where somebody has played beside the computers, MATCH.game beside FILM.json has what the page kept of it (RustLogic.history). `from` is a step of the match, 30 a second. `warm` are the seconds that the page plays before it: what smokes and lies around then comes from there. The camera: tools/film/way.ts.

import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { beginFilm, beginPictures, drawFilm, goOnFilm, type Heard, hearFilm, type Ordered, stepFilm } from './film/inside.ts'
import { settledSlots } from './film/slots.ts'
import { mix, RATE } from './film/sound.ts'
import { command, modelsOf, numbersOf, setStage, type Stage, standing, wornOf } from './film/stage.ts'
import { SWEEP, type Sweep } from './film/sweep.ts'
import { type Point, type View, viewAt } from './film/way.ts'
import { type Game, openGame } from './play.ts'

interface MatchOfFilm {
  map: string; seed: number; slots: string; cash: number
  /** One for each team, as 2a5fd0: then a viewer knows at once who is whose. Else everybody has his own. */
  colours?: string[]
}
interface Cut {
  name: string; match: string; from: number; seconds: number; warm?: number; camera: Point[]
  /** Only so much of it is in the film, from this second to that one. */
  show?: [from: number, to: number]
  /** How loud it is: 1, or less where it is so near that it drowns what comes before */
  volume?: number
  /** Nobody has played it: a scene that is set for the camera (tools/film/stage.ts). Then `from` is 0, and the camera's places are beside the middle of the scene. */
  stage?: Stage
  /** Shot a second time with --original, and a line goes over the picture that has the original on its left: [second of the cut, share of the picture on its left] */
  sweep?: Sweep
}
/** Something that is a film already, such as the map of a war (tools/warmap.ts): from this second of it on, so many times as fast. It has no sound but that of what follows, which is heard before it is seen. */
interface Clip { name: string; clip: string; from: number; seconds: number; speed?: number }
interface Film { matches: Record<string, MatchOfFilm>; cuts: (Cut | Clip)[] }
const isCut = (cut: Cut | Clip): cut is Cut => !('clip' in cut)
/** What of a cut is in the film */
const shownOf = (cut: Cut | Clip): { from: number; long: number } => (isCut(cut) && cut.show ? { from: cut.show[0], long: cut.show[1] - cut.show[0] } : { from: 0, long: cut.seconds })

const own = process.argv.indexOf('--'), passed = own < 0 ? [] : process.argv.slice(own + 1)
const { values: options, positionals: [what, folder, script, name] } = parseArgs({
  args: process.argv.slice(2, own < 0 ? undefined : own), allowPositionals: true, options: {
    part: { type: 'string', default: '1/1' }, stills: { type: 'string' }, size: { type: 'string', default: '1920x1080' }, enhance: { type: 'string', default: '324' }, card: { type: 'boolean', default: false }, threads: { type: 'string', default: '4' },
    original: { type: 'boolean', default: false }, art: { type: 'string' }, patience: { type: 'string', default: '900' }, megabytes: { type: 'string', default: '24' }, still: { type: 'string', default: '2' }, rate: { type: 'string', default: '60' }, only: { type: 'string', default: '' }, wears: { type: 'string', default: '' }, out: { type: 'string' },
  },
})
if (!what || !folder || !script) throw new Error('usage: node tools/film.ts moments | scout | states | shoot | join | all GAME FILM.json, see the head of this file')
if (options.original) options.enhance = '000'
const root = fileURLToPath(new URL('..', import.meta.url)), game = resolve(folder), home = dirname(resolve(script)), film = JSON.parse(readFileSync(script, 'utf8')) as Film
const [width, height] = options.size.split('x').map(Number) as [number, number]
const FRAMES = 30, PICTURES = 60, WARM = 8
const warmOf = ({ warm = WARM }: Cut): number => Math.round(warm * FRAMES)
/** A state belongs to the very engine that has written it: the number of its source, without the program that only looks for moments. */
const engine = createHash('sha256').update(readdirSync(join(root, 'rust'), { recursive: true, encoding: 'utf8' }).filter(path => /(^|\/)(Cargo\.toml|src\/.+\.rs)$/.test(path) && !path.startsWith('film/')).sort().map(path => path + readFileSync(join(root, 'rust', path), 'utf8')).join('\n')).digest('hex').slice(0, 12)
/**
 * The page goes on where the native match stands, so its engine has to be of just the same source: what rust/x takes for a page otherwise may be an hour older or newer. And the crate that draws: a page without it draws by the old code, and says so in a line.
 */
function build(isSet: boolean): void {
  const made = join(root, `build/rust/${isSet ? 'draw' : 'web'}.film`), taken = join(root, 'build/rust/web.taken')
  if (existsSync(made) && readFileSync(made, 'utf8') === engine) return
  const make = (crate: string, more: NodeJS.ProcessEnv = {}): void => {
    if (spawnSync(join(root, 'rust/x'), ['wasm', crate], { env: { ...process.env, FAST: '1', ...more }, stdio: ['ignore', 'ignore', 'inherit'] }).status !== 0) throw new Error(`${crate} cannot be built for the page`)
  }
  // Where the engine in TypeScript plays, as in a scene that is set, only the crate that draws has to fit.
  if (isSet) make('drawpage', { EXACT: '1' })
  else for (const crate of ['drawpage', 'web']) make(crate)
  // Behind a colon stands what its source has otherwise (tools/rust/built.ts).
  if (!isSet && existsSync(taken) && readFileSync(taken, 'utf8').includes(':')) make('web', { EXACT: '1' })
  writeFileSync(made, engine)
}
const stateOf = (cut: Cut): string => join(home, 'states', engine, cut.match, `${String(cut.from - warmOf(cut)).padStart(6, '0')}.state`)
/** A page has room for 8, or for 64 when that is asked for. */
const roomFor = (slots: string): number => (slots.split(':').length > 8 ? 64 : 8)
/** What rust/film plays */
function fileOf(name: string): string {
  const file = join(home, `${name}.game`), { map, seed, cash, slots } = film.matches[name]!
  if (!existsSync(file)) writeFileSync(join(home, `${name}.settings`), `US=1;SR=0;SC=${cash};O=N;M=07maps/${map};MC=0;MS=0;SD=${seed};C=100;S=${slots}${':X'.repeat(roomFor(slots) - slots.split(':').length)}:;`)
  return existsSync(file) ? file : join(home, `${name}.settings`)
}
/** What its pictures are called */
const shotOf = ({ name }: Cut, isOriginal = options.original): string => (isOriginal ? `${name}-original` : name)
const heardOf = (cut: Cut): string => join(home, `${cut.name}.heard.json`)
const cutsOf = (wanted = name): Cut[] => film.cuts.filter(isCut).filter(cut => !wanted || cut.name === wanted)
const { art } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { art: string[] }

/** `isSet`: the engine that plays is the one in TypeScript, which a tool can put things into. What is seen is the same. */
async function open(match: MatchOfFilm, size: { width: number; height: number }, isSet: boolean): Promise<Game> {
  const said = new Set<string>()
  const opened = await openGame(game, {
    ...size, held: true, isDrawn: true, rust: isSet ? '0' : options.threads, enhance: options.enhance, hasCard: options.card, art: options.art ?? art[0], settings: BEST,
    skirmish: { ...match, speed: FRAMES, rules: RULES_LARGE_BATTLES }, armies: null, ...(roomFor(match.slots) > 8 && { asked: { armies: '64' } }),
    onMessage: text => {
      // From then on the better graphics are off, and a film of them shows none.
      if (/draws by itself now|without the crate that draws/.test(text)) process.exitCode = 1
      if (said.size < 40 && !said.has(text)) {
        said.add(text)
        console.log(`[page] ${text.slice(0, 600)}`)
      }
    },
  })
  while (!(await opened.evaluate<boolean>('times.ready > 0'))) await new Promise(done => setTimeout(done, 200))
  return opened
}
/** Its map stands, and the engine in Rust has it. */
async function first(opened: Game, { slots, colours }: MatchOfFilm): Promise<void> {
  const of = slots.split(':').map(slot => parseInt(colours?.[Number(slot.split(',')[slot.startsWith('H') ? 7 : 4])] ?? '', 16))
  await opened.ask(beginFilm, { seed: 1000, colours: of.map(colour => (Number.isNaN(colour) ? null : colour)) })
  // One by one: a game begins when the worker that draws has said that its first picture is ready, and that letter comes between two steps.
  let frame = 0
  for (let i = 0; i < 600 && frame < 2; i++) {
    await opened.evaluate(`(() => { const middle = Engine.G.TheTacticalView.getPosition_void(); film.step({ x: middle.x, y: middle.y, high: 1, turn: 0, down: film.usualDown, above: 0 }) })()`)
    frame = await opened.frame()
  }
  if (frame < 2) throw new Error(`the match has not begun: frame ${frame}`)
}

/** What it prints, when `isAsked`. Else that is for whoever has called this tool. */
function native(isAsked: boolean, ...words: string[]): string {
  // The player's folder with our own maps in it, as the page has them
  const folder = mkdtempSync(join(tmpdir(), 'film-'))
  for (const name of readdirSync(game)) if (name.toLowerCase() !== 'maps') symlinkSync(join(game, name), join(folder, name))
  symlinkSync(join(root, 'maps'), join(folder, 'Maps'))
  const env = { ...process.env, FAST: '1', ZEROHOUR: folder, GENERALS: join(game, 'ZH_Generals') }
  const { status, stdout } = spawnSync(join(root, 'rust/x'), ['run', 'film', ...words, `threads=${options.threads}`], { env, stdio: ['inherit', isAsked ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8', maxBuffer: 1 << 30 })
  rmSync(folder, { recursive: true })
  if (status !== 0) process.exit(status ?? 1)
  return stdout ?? ''
}
/** The same match with the armies and places that the native one has */
const settled = (name: string): MatchOfFilm => ({ ...film.matches[name]!, slots: settledSlots(film.matches[name]!.slots, native(true, 'places', fileOf(name))) })
/** What people have ordered in these steps of it. Computers give no orders: what they do is in the state. */
function orderedIn(match: string, from: number, to: number): Ordered[] {
  const file = fileOf(match)
  if (!file.endsWith('.game')) return []
  return [...native(true, 'orders', file, String(from), String(to)).matchAll(/^(\d+) ([0-9a-f]+)$/gm)].map(([, step, bytes]) => ({ step: Number(step), bytes: bytes! }))
}
/** Steps of which a folder has the state */
const statesIn = (folder: string): number[] => readdirSync(folder).filter(file => file.endsWith('.state')).map(file => parseInt(file, 10)).sort((a, b) => a - b)
/** From the last state before it that is there, such as one of those that a scout has left. */
function states(): void {
  for (const cut of cutsOf('')) {
    if (cut.stage || existsSync(stateOf(cut))) continue
    const folder = dirname(stateOf(cut)), step = cut.from - warmOf(cut)
    mkdirSync(folder, { recursive: true })
    const before = statesIn(folder).findLast(it => it < step)
    native(false, 'states', fileOf(cut.match), folder, String(step), ...(before === undefined ? [] : [`from=${join(folder, `${String(before).padStart(6, '0')}.state`)}`]))
  }
}

/** One picture or sound after the other into a file. */
function encoder(...words: string[]): { take(bytes: Uint8Array): Promise<void>; end(): Promise<void> } {
  const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', ...words], { stdio: ['pipe', 'inherit', 'inherit'] })
  const ended = new Promise<void>((done, fail) => ffmpeg.once('close', code => (code === 0 ? done() : fail(new Error(`ffmpeg ends with ${code}`)))))
  ended.catch(() => {})
  return {
    take: bytes => new Promise((done, fail) => ffmpeg.stdin.write(bytes, error => (error ? fail(error) : done()))),
    end: () => { ffmpeg.stdin.end(); return ended },
  }
}
const COLOURS = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']

/** A page that shows this match from wherever it is asked to, and takes pictures of it. */
interface Camera {
  game: Game
  usualDown: number
  goOn(state: Uint8Array, step: number, ordered: Ordered[]): Promise<void>
  /** In the place of goOn */
  set(stage: Stage): Promise<void>
  /** Of the whole state as it is now, as rust/film says it */
  sum(): Promise<string>
  step(view: View): Promise<void>
  /** So many steps that nobody sees */
  pass(view: View, steps: number): Promise<void>
  /** `phase` of the way to this step. `missing`: larger textures that did not come within `patience` seconds */
  draw(phase: number, patience: number): Promise<{ picture: Buffer; missing: string[] }>
  /** What was heard since goOn, as JSON of Heard[] */
  heard(): Promise<Buffer>
  close(): Promise<void>
}
async function camera(match: MatchOfFilm, isSet = false): Promise<Camera> {
  build(isSet)
  // The page asks for the state here, and brings each picture.
  let state: Uint8Array = new Uint8Array(), brought = Buffer.alloc(0)
  const answer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const pieces: Buffer[] = []
    for await (const piece of request) pieces.push(piece as Buffer)
    if (request.method === 'POST') brought = Buffer.concat(pieces)
    response.writeHead(200, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'cross-origin-resource-policy': 'cross-origin' }).end(request.method === 'GET' ? state : undefined)
  }
  const server = createServer((request, response) => void answer(request, response).catch(error => response.writeHead(500).end(String(error))))
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const address = `http://localhost:${(server.address() as AddressInfo).port}/`, begun = performance.now(), game = await open(match, { width, height }, isSet)
  const close = async (): Promise<void> => {
    await game.close()
    server.close()
  }
  try {
    const opened = performance.now()
    await first(game, match)
    console.log(`the page is there after ${((opened - begun) / 1000).toFixed(0)} s, and its match after ${((performance.now() - opened) / 1000).toFixed(0)} s more`)
    const painter = game.screen()!, usualDown = await game.evaluate<number>('film.usualDown')
    await painter.evaluate(beginPictures, { enhance: parseInt(options.enhance, 16) })
    return {
      game, usualDown, close,
      async goOn(from, step, ordered) {
        state = from
        await game.ask(goOnFilm, { address, step, ordered })
        await game.evaluate('void film.heard()')
      },
      async set(stage) {
        const models = await game.ask(modelsOf, stage.troops.map(({ thing }) => thing))
        let last = Math.max(10_000, await game.evaluate<number>('Engine.G.TheGameLogic.m_nextObjID'))
        const numbers = stage.troops.map((troop, i) => {
          const own = numbersOf(troop, troop.thing, models[i]!, last)
          last = own.at(-1) ?? last
          return own
        })
        await game.ask(setStage, { ...stage, numbers })
        await game.evaluate('void film.heard()')
      },
      sum: () => game.evaluate<string>("(rust.exports.play_sum() >>> 0).toString(16).padStart(8, '0')"),
      async step(view) {
        await game.ask(stepFilm, { view, blind: 0 })
        await painter.evaluate('shootFilm.take()')
      },
      async pass(view, steps) { for (let left = steps; left > 0; left -= 30) await game.ask(stepFilm, { view, blind: Math.min(left, 30) }) },
      async draw(phase, patience) {
        const missing = await painter.evaluate(drawFilm, { phase, address, patience })
        return { picture: brought, missing }
      },
      async heard() {
        await game.ask(hearFilm, { address })
        return brought
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}
const RAW = ['-f', 'rawvideo', '-pix_fmt', 'bgr0', '-s', `${width}x${height}`, '-r', String(PICTURES), '-i', 'pipe:0']
async function still(picture: Uint8Array, file: string): Promise<void> {
  const into = encoder(...RAW, '-frames:v', '1', '-q:v', '2', join(home, file))
  await into.take(picture)
  await into.end()
}

/** Each of the best moments that `moments` has found, seen from the usual height and from the highest, for whoever chooses. */
async function scout(name: string): Promise<void> {
  const match = film.matches[name]!, folder = join(home, 'states', engine, name), list = join(folder, 'moments.jsonl')
  if (!existsSync(list)) {
    mkdirSync(folder, { recursive: true })
    native(false, 'moments', fileOf(name), `states=${folder}`, 'every=10', `out=${list}`, ...passed)
  }
  type Moment = Record<'from' | 'x' | 'y' | 'units' | 'others' | 'shots' | 'fallen' | 'value' | 'razed' | 'launched' | 'peak', number> & { what: string; men: [number: number, thing: string, rank: 0 | 1 | 2 | 3, x: number, y: number][] }
  const all = readFileSync(list, 'utf8').trim().split('\n').map(line => JSON.parse(line) as Moment).filter(({ what }) => what.includes(options.only)), it = await camera(settled(name)), states = statesIn(folder)
  // With --wears those in which there is somebody who has one of these things: one looks at him, and at each only once.
  const wanted = options.wears.split(',').map(word => word.trim()).filter(word => word !== ''), things = wanted.length === 0 ? [] : [...new Set(all.flatMap(({ men }) => men.map(([, thing]) => thing)))], models = await it.game.ask(modelsOf, things), met = new Set<number>()
  const chosen = wanted.length === 0 ? all : all.flatMap(moment => {
    for (const [number, thing, rank, x, y] of moment.men) {
      const has = met.has(number) ? [] : wornOf(number, thing, models[things.indexOf(thing)]!, rank).filter(name => wanted.includes(name))
      if (has.length === 0) continue
      met.add(number)
      return [{ ...moment, x, y, what: `${moment.what}, ${thing} ${number} with ${has.join(', ')}` }]
    }
    return []
  })
  if (wanted.length > 0) console.log(`${chosen.length} of ${all.length} moments have somebody with ${wanted.join(' or ')}`)
  try {
    for (const { what, from, x, y, men: _, ...counts } of chosen.slice(0, Number(options.stills ?? 12))) {
      const at = what.includes('superweapons') ? counts.peak + FRAMES : from + 5 * FRAMES, begins = states.findLast(state => state <= at - 3 * FRAMES)
      if (begins === undefined) continue
      const begun = performance.now(), passed = (): string => `${((performance.now() - begun) / 1000).toFixed(0)} s`, near: View = { x, y, high: 1, turn: 0, down: it.usualDown, above: 0 }
      await it.goOn(readFileSync(join(folder, `${String(begins).padStart(6, '0')}.state`)), begins, orderedIn(name, begins, at + FRAMES))
      // Three seconds are enough for smoke.
      await it.pass(near, at - 3 * FRAMES - begins)
      const blind = passed()
      for (let step = at - 3 * FRAMES; step < at; step++) await it.step(near)
      const stepped = passed()
      const views: [string, View][] = what.includes('soldiers') ? [['near', { ...near, high: 0.3, down: 28 }], ['usual', { ...near, high: 0.6 }]] : [['usual', near], ['high', { ...near, high: 1.5 }]]
      for (const [height, view] of views) {
        await it.step(view)
        const { picture, missing } = await it.draw(1, 20)
        await still(picture, `${name}-${String(from).padStart(6, '0')}-${height}.jpg`)
        console.log(`${name} ${from} at ${x},${y}, ${what}, ${height}: ${JSON.stringify(counts)}${missing.length > 0 ? `, ${missing.length} larger textures are not there` : ''}, after ${passed()} (${blind} for the ${at - 3 * FRAMES - begins} steps before, ${stepped} with the 90 that are drawn)`)
      }
      await it.game.check()
    }
  } finally { await it.close() }
}

async function shoot(cut: Cut): Promise<void> {
  const [part, parts] = options.part.split('/').map(Number) as [number, number], count = Math.round(cut.seconds * PICTURES)
  const stills = options.stills && new Set(Array.from({ length: Number(options.stills) }, (_, i) => Math.round(((count - 1) * i) / Math.max(1, Number(options.stills) - 1))))
  const from = Math.floor((count * (part - 1)) / parts), to = Math.floor((count * part) / parts), isWanted = (picture: number): boolean => picture >= from && picture < to && (!stills || stills.has(picture))
  const into = stills ? null : encoder(...RAW, ...COLOURS, ...CLOSE, join(home, `${shotOf(cut)}-${part}of${parts}.mp4`))
  const begun = performance.now(), passed = (): string => `${((performance.now() - begun) / 1000).toFixed(0)} s`, warm = warmOf(cut)
  const begins = cut.from - warm, ends = cut.from + Math.ceil(cut.seconds * FRAMES), ordered = cut.stage ? [] : orderedIn(cut.match, begins, ends)
  const way = cut.camera.map(point => (cut.stage ? { ...point, x: point.x + cut.stage.at[0], y: point.y + cut.stage.at[1] } : point))
  let next = from, drawn = 0, since = 0, last: Buffer | null = null, sum = ''
  /** From the state before the cut up to its end, with each picture from `next` on. */
  const run = async (): Promise<void> => {
    const it = await camera(cut.stage ? film.matches[cut.match]! : settled(cut.match), cut.stage !== undefined)
    try {
      if (cut.stage) await it.set(cut.stage)
      else await it.goOn(readFileSync(stateOf(cut)), begins, ordered)
      console.log(`${cut.name}: ${cut.stage ? 'the scene is set' : 'the state is there'} after ${passed()}`)
      let isFirst = true
      for (let frame = -warm; frame < cut.seconds * FRAMES && (2 * frame < to || part === parts); frame++) {
        for (const one of cut.stage?.commands ?? []) if (Math.round(one.at * FRAMES) === frame) await it.game.ask(command, one)
        await it.step(viewAt(way, (frame + 1) / FRAMES, it.usualDown))
        if (cut.stage && stills && frame % FRAMES === 0) console.log(`${cut.name}, second ${frame / FRAMES}: ${await it.game.ask(standing)}`)
        for (const half of [0, 1]) {
          // The first step that a page draws has not all of its light yet, so it is the one before the first that is wanted.
          const number = 2 * frame + half, isAhead = number < next && number >= next - 2, isAgain = last !== null && number === next - 1
          if (!isAhead && (number < next || !isWanted(number))) continue
          const { picture, missing } = await it.draw((half + 1) / 2, isFirst ? Number(options.patience) : 10)
          if (isFirst || missing.length > 0) console.log(`${cut.name} ${number}, after ${passed()}: ${missing.length} larger textures are not there${missing.length ? `: ${missing.slice(0, 20).join('; ')}` : ''}`)
          isFirst = false
          if (isAhead && !isAgain) continue
          if (isAgain) {
            let apart = 0
            for (let i = 0; i < picture.length; i++) apart += Math.abs(picture[i]! - last![i]!)
            console.log(`${cut.name}: on a new page picture ${number} differs by ${(apart / picture.length).toFixed(3)} of 255 from what it was`)
            continue
          }
          // The first one waits for all that is new to the page.
          since ||= performance.now()
          if (into) await into.take(picture)
          else await still(picture, `${shotOf(cut)}-${String(number).padStart(4, '0')}.jpg`)
          last = picture
          next = number + 1
          if (++drawn % 50 === 0) console.log(`${cut.name} ${options.part}: ${drawn} of ${to - from} pictures after ${passed()}`)
        }
        await it.game.check()
      }
      if (part === parts && !stills && !options.original) writeFileSync(heardOf(cut), await it.heard())
      if (part === parts && !cut.stage) sum = await it.sum()
    } finally { await it.close().catch(() => {}) }
  }
  // A browser that draws by the processor needs some gigabytes, and a full machine may take it away in the middle. All is as it was on a new page, and it goes on.
  for (let left = 5; ; left--) {
    try {
      await run()
      break
    } catch (error) {
      if (left === 0 || !/closed|crashed|event "worker"/.test(String(error))) throw error
      console.log(`${cut.name}: the browser is gone after ${drawn} pictures and ${passed()}, and comes again: ${String(error).split('\n')[0]}`)
    }
  }
  if (drawn > 1) console.log(`${cut.name} ${options.part}: ${drawn} pictures, ${((performance.now() - since) / (drawn - 1) / 1000).toFixed(2)} s each, ${passed()} in all`)
  await into?.end()
  if (part !== parts || cut.stage) return
  // A film shows what has happened in the match, or it is none of it.
  const [, its] = /^step \d+: (\w+)$/m.exec(native(true, 'sum', fileOf(cut.match), String(ends), `from=${stateOf(cut)}`)) ?? []
  if (sum === its) return console.log(`${cut.name}: behind step ${ends} the page stands where the match stands, ${sum}`)
  console.error(`${cut.name}: THIS IS NOT THE MATCH: behind step ${ends} the page has the sum ${sum}, and the match ${its}`)
  process.exitCode = 1
}

/** Seconds before its end from which the last picture goes dark */
const DARK = 1.2
/** So many seconds before it is seen one hears what follows on a clip. */
const AHEAD = 1.5
/** What all cuts sound like, one behind the other. Over a cut one sound passes into the next. */
function soundOf(cuts: readonly (Cut | Clip)[]): Float32Array {
  const OVER = 0.08, long = cuts.reduce((sum, cut) => sum + shownOf(cut).long, 0), all = new Float32Array(2 * Math.ceil(long * RATE))
  let begins = 0, isBehindClip = false
  for (const cut of cuts) {
    const shown = shownOf(cut)
    if (isCut(cut)) {
      const ahead = isBehindClip ? AHEAD : 0, heard = (JSON.parse(readFileSync(heardOf(cut), 'utf8')) as Heard[]).map(({ at, orders }) => ({ at: at - warmOf(cut) / FRAMES - shown.from + ahead, orders: { ...orders, orders: orders.orders.map(order => {
        if (order.do !== 'sound') return order
        const bytes = Buffer.from(order.samples as unknown as string, 'base64')
        return { ...order, samples: new Int16Array(new Uint8Array(bytes).buffer) }
      }) } }))
      const sound = mix(heard, ahead + shown.long + OVER), from = Math.round((begins - ahead) * RATE), count = Math.min(sound.length, all.length - 2 * from) / 2, last = sound.length / 2
      for (let i = 0; i < count; i++) {
        const open = Math.min(1, i / ((ahead || OVER) * RATE), (last - i) / (OVER * RATE)) * (cut.volume ?? 1)
        all[2 * (from + i)]! += sound[2 * i]! * open
        all[2 * (from + i) + 1]! += sound[2 * i + 1]! * open
      }
    }
    isBehindClip = !isCut(cut)
    begins += shown.long
  }
  return all
}

/** All parts of a cut that have been shot, in their order */
function partsOf(name: string): string[] {
  const files = readdirSync(home).filter(file => file.startsWith(`${name}-`) && /^\d+of\d+\.mp4$/.test(file.slice(name.length + 1))).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), many = Number(/of(\d+)\.mp4$/.exec(files[0] ?? '')?.[1])
  if (files.length === 0 || files.length !== many) throw new Error(`${name}: there are ${files.length} parts of ${many || 'none'}`)
  return files
}
const CLOSE = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '12']
async function joined(): Promise<void> {
  const cuts = film.cuts, parts = cuts.flatMap(cut => {
    if (!isCut(cut)) {
      const file = `${cut.name}-1of1.mp4`, speed = cut.speed ?? 1
      const words = ['-v', 'error', '-y', '-ss', String(cut.from), '-t', String(cut.seconds * speed), '-i', resolve(home, cut.clip), '-an', '-vf', `setpts=PTS/${speed},fps=${PICTURES},scale=${width}:${height},format=yuv420p`, '-t', String(cut.seconds), ...CLOSE, join(home, file)]
      if (spawnSync('ffmpeg', words, { stdio: 'inherit' }).status !== 0) throw new Error(`${cut.clip} cannot be read`)
      return [file]
    }
    const { name } = cut, files = partsOf(name)
    if (!cut.show && !cut.sweep) return files
    const { from, long } = shownOf(cut), file = `${name}-shown.mp4`, listed = (name: string): string[] => {
      const all = join(home, `${name}.txt`)
      writeFileSync(all, partsOf(name).map(file => `file '${join(home, file)}'\n`).join(''))
      return ['-f', 'concat', '-safe', '0', '-i', all]
    }
    const shown = `trim=${from}:${from + long},setpts=PTS-STARTPTS`
    const words = cut.sweep ? [...listed(name), ...listed(shotOf(cut, true)), '-filter_complex', SWEEP(cut.sweep, [width, height], PICTURES, shown)] : [...listed(name), '-vf', shown]
    if (spawnSync('ffmpeg', ['-v', 'error', '-y', ...words, ...CLOSE, join(home, file)], { stdio: 'inherit' }).status !== 0) throw new Error(`${name} cannot be cut`)
    return [file]
  })
  const long = cuts.reduce((sum, cut) => sum + shownOf(cut).long, 0), out = resolve(options.out ?? join(home, 'film.mp4')), list = join(home, 'parts.txt'), sound = join(home, 'sound.wav')
  writeFileSync(list, parts.map(file => `file '${join(home, file)}'\n`).join(''))
  const wave = encoder('-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', 'pipe:0', sound), samples = soundOf(cuts)
  await wave.take(new Uint8Array(samples.buffer))
  await wave.end()
  // H.264 with one layer of chroma for two by two points is what every browser plays. With 60 pictures a second of 3840 by 2160 it has to look back at no more than five of them, or only the newest cards unpack it. Twice over, so that the size is as said.
  const isSmall = Number(options.megabytes) < 15, SOUND = isSmall ? 96 : 160, kilobits = Math.floor((Number(options.megabytes) * 8000) / long - SOUND - 10)
  const picture = ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', sound, '-vf', `fps=${options.rate},scale=${width}:${height}:flags=lanczos,fade=in:st=0:d=0.5,fade=out:st=${long - DARK}:d=${DARK},format=yuv420p`, '-af', `afade=in:st=0:d=0.5,afade=out:st=${long - DARK}:d=${DARK}`,
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-profile:v', 'high', ...(width * height > 1920 * 1088 ? ['-refs', '5', '-level', '5.2'] : []), '-preset', 'veryslow', '-b:v', `${kilobits}k`, '-maxrate', `${2 * kilobits}k`, '-bufsize', `${4 * kilobits}k`, '-passlogfile', join(home, 'pass')]
  for (const words of [['-pass', '1', '-an', '-f', 'null', '/dev/null'], ['-pass', '2', '-c:a', 'aac', '-b:a', `${SOUND}k`, '-movflags', '+faststart', out]]) {
    if (spawnSync('ffmpeg', [...picture, ...words], { stdio: 'inherit' }).status !== 0) throw new Error('ffmpeg has failed')
  }
  if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-ss', options.still, '-frames:v', '1', '-q:v', '2', out.replace(/\.\w+$/, '.jpg')], { stdio: 'inherit' }).status !== 0) throw new Error(`there is no picture at second ${options.still}`)
  console.log(`${out}: ${long.toFixed(1)} s, ${(statSync(out).size / 1e6).toFixed(1)} MB, ${kilobits} kilobits a second`)
}

const acts: Record<string, () => Promise<void> | void> = {
  moments: () => void native(false, 'moments', fileOf(name!), ...passed),
  scout: () => scout(name!),
  states,
  async shoot() { for (const cut of cutsOf()) await shoot(cut) },
  join: joined,
  async all() {
    states()
    for (const cut of cutsOf()) await shoot(cut)
    await joined()
  },
}
const act = acts[what]
if (!act) throw new Error(`film.ts does not know ${what}`)
await act()
