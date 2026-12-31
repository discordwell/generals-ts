// What a program in Rust asks of the machine below it, in a browser or in Node: words, clock, output, threads. The names are those of WASI, since Rust's standard library asks by them. docs/rust.md

export interface System {
  /** The first is the program's name. */
  words: string[]
  /** NAME=VALUE. */
  environment?: string[] | undefined
  /** What it prints, line by line. */
  print(line: string, isError: boolean): void
  /** Starts a thread with this number in a worker that is ready, or says that there is none. */
  spawn?(thread: number, start: number): boolean
}

/** The program has ended itself, or panicked. */
export class Exit extends Error {
  readonly code: number
  constructor(code: number) {
    super(`the program has ended with ${code}`)
    this.code = code
  }
}

const OK = 0
const BADF = 8
const NOSYS = 52
/** EAGAIN: std::thread::Builder::spawn gives an error then. */
const NO_THREAD = -6
/** WASI has 29 bits for the number of a thread. */
const THREADS = 1 << 29

type Imports = Record<string, Record<string, WebAssembly.ImportValue>>
type Call = (...words: number[]) => number

/** `memory` is asked at each call: it grows, and what was seen of it before is empty then. */
export function systemFor(module: WebAssembly.Module, memory: () => WebAssembly.Memory, { words, environment = [], print, spawn }: System): Imports {
  const view = (): DataView => new DataView(memory().buffer)
  const encoded = (list: string[]): Uint8Array[] => list.map(word => new TextEncoder().encode(`${word}\0`))
  const sizes = (list: string[]): Call => (count, size) => {
    view().setUint32(count!, list.length, true)
    view().setUint32(size!, encoded(list).reduce((sum, word) => sum + word.length, 0), true)
    return OK
  }
  const texts = (list: string[]): Call => (pointers, bytes) => {
    for (const [at, word] of encoded(list).entries()) {
      view().setUint32(pointers! + at * 4, bytes!, true)
      new Uint8Array(memory().buffer).set(word, bytes)
      bytes! += word.length
    }
    return OK
  }
  const unfinished = ['', '']
  // The clock of the system may turn back, this one does not.
  const nanoseconds = (clock: number): bigint => BigInt(Math.round((clock === 0 ? Date.now() : performance.timeOrigin + performance.now()) * 1000)) * 1000n
  const write = (file: number, pieces: number, count: number, written: number): number => {
    if (file !== 1 && file !== 2) return BADF
    const now = view()
    let length = 0
    let text = unfinished[file - 1]!
    const decoder = new TextDecoder()
    for (let piece = 0; piece < count; piece++) {
      const start = now.getUint32(pieces + piece * 8, true)
      const size = now.getUint32(pieces + piece * 8 + 4, true)
      text += decoder.decode(new Uint8Array(now.buffer, start, size).slice(), { stream: true }) // Shared memory cannot be decoded in place.
      length += size
    }
    const lines = text.split('\n')
    unfinished[file - 1] = lines.pop()!
    for (const line of lines) print(line, file === 2)
    now.setUint32(written, length, true)
    return OK
  }
  const table: Record<string, Call> = {
    args_sizes_get: sizes(words),
    args_get: texts(words),
    environ_sizes_get: sizes(environment),
    environ_get: texts(environment),
    clock_time_get: ((clock: number, _precision: bigint, time: number) => {
      view().setBigUint64(time, nanoseconds(clock), true)
      return OK
    }) as unknown as Call,
    fd_write: write as Call,
    /** Always the same: nothing in the engine may hang on chance. */
    random_get(start, size) {
      new Uint8Array(memory().buffer, start, size).fill(4)
      return OK
    },
    sched_yield: () => OK,
    proc_exit(code) {
      throw new Exit(code!)
    },
    // There are no files but standard output: with BADF the library stops looking for folders.
    fd_prestat_get: () => BADF,
  }
  const imports: Imports = {
    wasi_snapshot_preview1: {},
    wasi: {
      'thread-spawn': (start: number) => {
        const next = nextThread
        if (!spawn?.(next, start)) return NO_THREAD
        nextThread = (nextThread % (THREADS - 1)) + 1
        return next
      },
    },
  }
  for (const { module: from, name } of WebAssembly.Module.imports(module)) if (from === 'wasi_snapshot_preview1') imports[from]![name] = table[name] ?? (() => NOSYS)
  return imports
}
let nextThread = 1
