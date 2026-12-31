// Plays the same games in Node and in Chromium, Firefox and WebKit, and compares the whole state of the simulation: it has to be the same everywhere, or two people who play against each other
// soon see two games. The games are invented: eight people, or fewer, who give orders all the time (judge/orders.ts).
//
//   node tools/same.ts FOLDER [--games 4] [--last 3000] [--in node,chromium,firefox,webkit] [--like SUMS]
//
// FOLDER holds Zero Hour, and Generals in ZH_Generals.
//   --generals        FOLDER holds Generals, and that is played
//   --games 4         so many, each on another map and with other people. A list such as 2,5 picks single ones
//   --players 8       in each of them. Computers as well: --players 4+2
//   --like SUMS       compares with another machine too, such as one with another processor: SUMS is the file that this program has written there, build/same/sums.txt
//   --node COMMAND    another Node beside this one, such as "qemu-aarch64 -L /usr/aarch64-linux-gnu node-arm64"
//   --recording FILE  this one in place of invented games
//   --at-once 4       so many runs side by side
//
// It ends with 1 when anything differs, and says the first frame and what in it. Playwright's browsers: pnpm exec playwright install

import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { availableParallelism } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, firefox, webkit } from 'playwright'
import { differences, frameTexts, parseFrame } from '../judge/compare.ts'
import { textFile } from '../judge/disk.ts'
import type { Answer, Order } from '../judge/same-worker.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    generals: { type: 'boolean', default: false }, games: { type: 'string', default: '4' }, last: { type: 'string', default: '3000' }, in: { type: 'string', default: 'node,chromium,firefox,webkit' }, players: { type: 'string', default: '8' },
    like: { type: 'string' }, node: { type: 'string' }, recording: { type: 'string' }, 'at-once': { type: 'string', default: String(Math.max(1, Math.min(4, availableParallelism() >> 1))) }, every: { type: 'string', default: '30' },
  },
})
const folder = resolve(positionals[0] ?? '')
if (!positionals[0]) throw new Error('usage: node tools/same.ts FOLDER [--games 4] [--last 3000] [--in node,chromium,firefox,webkit] [--like SUMS]')
const out = join(root, 'build/same')
mkdirSync(out, { recursive: true })
const generals = values.generals ? ['--generals'] : []
const every = Number(values.every)

/** Runs a program of this repository, and gives what it said. */
function run(command: string[], words: string[]): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(command[0]!, [...command.slice(1), ...words], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
    let said = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', piece => void (said += piece))
    child.on('error', fail)
    child.on('close', code => (code === 0 ? done(said) : fail(new Error(said.slice(-2000)))))
  })
}

/** Plays a recording until its frame `last` and writes the dump to `file`. */
type Player = (recording: string, file: string, detail?: string) => Promise<string>

const inNode = (command: string[]): Player => async (recording, file, detail) => {
  const said = await run(command, ['judge/port.ts', folder, recording, ...generals, '--last', values.last, '--every', values.every, '--dump', file, ...(detail ? ['--detail', detail] : [])])
  return said.trim().split('\n').at(-1)!
}

const inBrowser = (name: 'chromium' | 'firefox' | 'webkit'): Player => async (recording, file, detail) => {
  const browser = await { chromium, firefox, webkit }[name].launch()
  try {
    const page = await browser.newPage()
    const write = textFile(file)
    await page.exposeFunction('write', write)
    await page.goto(await address())
    await page.locator('#folder').setInputFiles(folder)
    await page.locator('#recording').setInputFiles(recording)
    const answer = await page.evaluate(more => new Promise<Answer>(resolve => {
      const filesOf = (id: string): File[] => [...(document.getElementById(id) as HTMLInputElement).files!]
      const files = filesOf('folder').map(source => ({ path: source.webkitRelativePath.split('/').slice(1).join('/'), size: source.size, time: source.lastModified, source }))
      const worker = new Worker('worker.js', { type: 'module' })
      worker.onerror = event => resolve({ error: event.message })
      let written = Promise.resolve()
      worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        if ('text' in data) written = written.then(() => (window as unknown as { write(text: string): Promise<void> }).write(data.text))
        else void written.then(() => resolve(data))
      }
      worker.postMessage({ ...more, files, recording: filesOf('recording')[0]! } satisfies Order)
    }), { isGenerals: values.generals, last: Number(values.last), every, ...(detail && { detail }) })
    if (!('frames' in answer)) throw new Error('error' in answer ? answer.error : 'no answer')
    return `${answer.frames} frames in ${(answer.milliseconds / 1000).toFixed(1)} s`
  } finally {
    await browser.close()
  }
}

let served: Promise<string> | null = null
const server = createServer()
/** A page with nothing but the choice of the files. */
const address = (): Promise<string> => served ??= (async () => {
  const { outputFiles } = await build({ entryPoints: [join(root, 'judge/same-worker.ts')], bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning' })
  server.on('request', (request, response) => {
    if (request.url === '/worker.js') response.writeHead(200, { 'content-type': 'text/javascript' }).end(outputFiles[0]!.contents)
    else response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><input type="file" id="folder" webkitdirectory><input type="file" id="recording">')
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  return `http://localhost:${(server.address() as AddressInfo).port}/`
})()

const players = new Map<string, Player>()
for (const name of values.in.split(',')) {
  if (name === 'node') players.set(name, inNode([process.execPath]))
  else if (name === 'chromium' || name === 'firefox' || name === 'webkit') players.set(name, inBrowser(name))
  else throw new Error(`--in knows node, chromium, firefox and webkit, and not ${name}`)
}
if (values.node) players.set('the other node', inNode(values.node.split(' ')))

let free = Number(values['at-once'])
const waiting: (() => void)[] = []
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (free > 0) free--
  else await new Promise<void>(go => waiting.push(go))
  try {
    return await work()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else free++
  }
}

/** Frame and checksum of everything that the dump says of it. */
interface Sum { frame: number; sum: string }
async function sumsOf(dump: string): Promise<Sum[]> {
  const sums: Sum[] = []
  const all = createHash('sha256')
  for await (const text of frameTexts(createReadStream(dump))) {
    all.update(text)
    const frame = Number(text.split(' ', 2)[1])
    if (frame % every === 0) sums.push({ frame, sum: all.copy().digest('hex').slice(0, 16) })
  }
  return sums
}
const firstApart = (a: Sum[], b: Sum[]): number | null => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i]?.sum !== b[i]?.sum) return a[i]?.frame ?? b[i]!.frame
  return null
}

/** What differs first, field by field: both play once more and write everything down around that frame. */
async function explain(game: string, recording: string, [one, playOne]: [string, Player], [two, playTwo]: [string, Player], frame: number): Promise<void> {
  const range = `${Math.max(0, frame - every)}-${frame}`
  const files = [one, two].map(name => join(out, `${game}-${name}-detail.txt`)) as [string, string]
  await Promise.all([inTurn(() => playOne(recording, files[0], range)), inTurn(() => playTwo(recording, files[1], range))])
  const other = frameTexts(createReadStream(files[1]))
  for await (const text of frameTexts(createReadStream(files[0]))) {
    const { value } = await other.next()
    if (value === text) continue
    const a = parseFrame(text), b = parseFrame(value ?? '')
    const wrong = differences(a, b)
    if (wrong.length === 0) continue // The names of the places alone.
    console.log(`  frame ${a.number}, ${one} against ${two}:`)
    for (const { part, place, first, second } of wrong.slice(0, 8)) console.log(`    ${part}${place ? `, ${place}` : ''}: ${first ?? 'nothing'} | ${second ?? 'nothing'}`)
    return
  }
  console.log(`  played again with every field, ${one} and ${two} were the same`)
}

const told = new Map<string, Sum[]>()
if (values.like) {
  for (const line of readFileSync(values.like, 'utf8').trim().split('\n')) {
    const [game, frame, sum] = line.split(' ') as [string, string, string]
    if (!told.has(game)) told.set(game, [])
    told.get(game)!.push({ frame: Number(frame), sum })
  }
}

const numbers = values.recording ? [0] : values.games.includes(',') ? values.games.split(',').map(Number) : Array.from({ length: Number(values.games) }, (_, i) => i + 1)
const [people = 8, computers = 0] = values.players.split('+').map(Number)
let isDifferent = false
const written: string[] = []
await Promise.all(numbers.map(async number => {
  const game = `game${number}`
  const recording = values.recording ? resolve(values.recording) : join(out, `${game}.rep`)
  if (!values.recording) {
    const slots = [...new Array<string>(people).fill('H'), ...new Array<string>(computers).fill('CH')].join(':')
    await inTurn(() => run([process.execPath], ['judge/orders.ts', folder, recording, String(number), ...generals, '--seed', String(number), '--last', values.last, '--slots', slots, '--rank', '20000']))
  }
  // The recording belongs to it: when that is another one, so is the game.
  const orders = createHash('sha256').update(readFileSync(recording)).digest('hex').slice(0, 16)
  const results = await Promise.all([...players].map(async ([name, play]) => {
    const file = join(out, `${game}-${name.replaceAll(' ', '-')}.txt`)
    const how = await inTurn(() => play(recording, file)).catch((error: unknown) => {
      isDifferent = true
      return `FAILED: ${error instanceof Error ? error.message : String(error)}`
    })
    console.log(`${game} in ${name}: ${how}`)
    return { name, play, sums: how.startsWith('FAILED') ? [] : [{ frame: -1, sum: orders }, ...await sumsOf(file)] }
  }))
  const [first, ...others] = results
  for (const { name, play, sums } of others) {
    if (sums.length === 0 || first!.sums.length === 0) continue
    const apart = firstApart(first!.sums, sums)
    if (apart === null) continue
    isDifferent = true
    console.log(`${game}: ${name} DIFFERS from ${first!.name} at frame ${apart} or up to ${every - 1} before`)
    await explain(game, recording, [first!.name, first!.play], [name, play], apart)
  }
  const there = told.get(game)
  if (there) {
    const apart = firstApart(first!.sums, there)
    if (apart !== null) isDifferent = true
    console.log(apart === null ? `${game}: the same as on the other machine` : apart === -1 ? `${game}: the other machine has INVENTED ANOTHER GAME` : `${game}: DIFFERS from the other machine at frame ${apart} or up to ${every - 1} before`)
  }
  for (const { frame, sum } of first!.sums) written.push(`${game} ${frame} ${sum}`)
  const ends = new Set(results.map(({ sums }) => sums.at(-1)?.sum ?? 'none'))
  console.log(`${game}: ${ends.size === 1 ? 'the same in all' : 'NOT the same in all'}, ${[...ends].join(' ')}`)
}))
server.close()
writeFileSync(join(out, 'sums.txt'), written.map(line => `${line}\n`).join(''))
console.log(isDifferent ? 'DIFFERENT' : `The same everywhere. ${join('build/same', 'sums.txt')} is for --like on another machine.`)
process.exitCode = isDifferent ? 1 : 0
