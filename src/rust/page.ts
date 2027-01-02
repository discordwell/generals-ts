// The worker in which the engine in Rust runs. It has the same letters with the page as the one with the engine in TypeScript, src/browser/page/worker.ts: the page does not know which one it has.
// Rust gets a letter as lines NAME=VALUE (rust/engine/src/lib.rs, Words) and writes its own as JSON.

import { filesFolder } from '../browser/disk.ts'
import { linkTo } from '../browser/link.ts'
import { drawsHere } from '../browser/page/candraw.ts'
import type { Failure, Start, Tick, Times } from '../browser/page/worker.ts'
import { pageFunctions, type Letter } from './functions.ts'
import { glImports } from './gl.ts'
import { fromFor, helperFrom, mayShare } from './helper.ts'
import { initialize, isThreaded, load, type Program } from './program.ts'
import type { Share } from './worker.ts'

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
/** Where tools/page.ts has put the program for one thread, the one for several, and the script of a helper. */
declare const RUST: { one: string; several: string; helper: string }

/** More threads than that found no work that is worth it yet. */
const MOST_THREADS = 8
/** Those of the game are for the page and the browser itself, the picture and the logic. */
const threadsHere = (): number => Math.min(Math.max(navigator.hardwareConcurrency - 2, 1), MOST_THREADS)

const link = linkTo(self as unknown as Worker)
void drawsHere().then(is => is || link.send('unable', 'pictures'))
const times: Times = { ready: 0, frames: [], logic: [], pictures: [] }
/** The last lines that the program has printed as errors: a panic says there what it is. */
const complaints: string[] = []
const print = (line: string, isError: boolean): void => {
  ;(isError ? console.error : console.log)(line)
  if (isError && complaints.push(line) > 20) complaints.shift()
}

const wanted = Number(new URLSearchParams(self.location.search).get('threads')) || threadsHere()
const threads = mayShare() ? wanted : 1
const compiled = WebAssembly.compileStreaming(fetch(new URL(threads > 1 ? RUST.several : RUST.one, self.location.href)))
compiled.catch(() => {}) // start() tells it.

interface Exports {
  room(size: number): number
  start(): void
  hear(kindSize: number): void
  picture(now: number, step: number): number
}
/** Null until it has started, and when it has failed. */
let engine: { program: Program; exports: Exports; canvas: OffscreenCanvas } | null = null

type Value = string | number | boolean
const linesOf = (values: Record<string, Value | undefined>): string => Object.entries(values).filter(([, value]) => value !== undefined).map(([name, value]) => `${name}=${value}\n`).join('')
/** Writes these behind each other where Rust reads them, and says how long the first is. */
function put({ program, exports }: Pick<NonNullable<typeof engine>, 'program' | 'exports'>, ...texts: string[]): number {
  const pieces = texts.map(text => new TextEncoder().encode(text))
  let at = exports.room(pieces.reduce((sum, { length }) => sum + length, 0))
  for (const piece of pieces) {
    new Uint8Array(program.memory.buffer).set(piece, at)
    at += piece.length
  }
  return pieces[0]!.length
}
function tell(kind: string, text: string): void {
  if (engine) engine.exports.hear(put(engine, kind, text))
}

function heard([kind, data]: Letter): void {
  const text = new TextDecoder().decode(data)
  if (kind === 'answer') return link.send('answer', { id: questions.shift(), value: text })
  link.send(kind, text === '' ? undefined : JSON.parse(text))
}
/** Rust answers one after the other. */
const questions: number[] = []

function failed(error: unknown): void {
  if (engine) engine.program.end()
  engine = null
  console.error(error)
  const [message, stack] = error instanceof Error ? [error.message, error.stack ?? ''] : [String(error), '']
  link.send('failed', { message: complaints.join('\n') || message, stack, file: null, at: null } satisfies Failure)
}
/** With each call into Rust: when it fails the engine is of no use any more. */
const guarded = <T>(act: (data: T) => void) => (data: T): void => {
  try {
    act(data)
  } catch (error) {
    failed(error)
  }
}

async function start({ isGenerals = false, zeroHour, generals, width, height, words }: Start): Promise<void> {
  const began = performance.now()
  const canvas = new OffscreenCanvas(width, height)
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, stencil: true, powerPreference: 'high-performance' })!
  gl.getExtension('WEBGL_compressed_texture_s3tc')

  const module = await compiled
  const share: Share = isGenerals ? [generals, []] : [zeroHour, generals]
  // The logic has a thread of its own, and the picture stays on this one.
  const helpers = isThreaded(module) ? Array.from({ length: threads }, () => helperFrom(new URL(RUST.helper, self.location.href).href)) : []
  const program = await load(module, { words: ['engine'], print }, helpers, {
    from: fromFor(new URL(RUST.several, self.location.href)), share, functions: memory => ({ ...pageFunctions(share.map(files => filesFolder(files)), memory, heard), gl: glImports(gl, memory) }), onSaid: letter => heard(letter as Letter), onFailed: failed,
  })
  const exports = program.exports as unknown as Exports
  initialize(program)
  put({ program, exports }, linesOf({ threads, isGenerals, width, height }) + words.map(word => `word=${word}\n`).join(''))
  exports.start()
  engine = { program, exports, canvas }
  times.ready = performance.now() - began
}
link.on<Start>('start', data => void start(data).catch(failed))
/** The page waits for the answer before it sends the next, also while the engine is not there yet. */
link.on<Tick>('tick', guarded(({ time, step }) => {
  if (engine?.exports.picture(time, step)) {
    const picture = engine.canvas.transferToImageBitmap()
    link.send('picture', picture, [picture])
  }
  link.send('ticked', null)
}))
for (const kind of ['focus', 'hidden']) link.on<boolean>(kind, guarded(is => tell(kind, linesOf({ is }))))
for (const kind of ['input', 'size']) link.on<Record<string, Value>>(kind, guarded(values => tell(kind, linesOf(values))))
if (DEVELOPMENT) {
  // For tools/play.ts. Here a question is a word that the logic knows (rust/engine/src/lib.rs, answer).
  link.on<{ id: number; code: string }>('ask', guarded(({ id, code }) => {
    if (code === 'times') return link.send('answer', { id, value: times })
    questions.push(id)
    tell('ask', code)
  }))
}
