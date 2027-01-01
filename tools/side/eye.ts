// Looks at one of the four machines of an evening from within, and says each second in a line of JSON how it stands. tools/side/there.ts sends this file over ssh in the command itself, so nothing of it lies there, and it needs no room on
// the disk. It imports nothing of this repository but what the relay on that machine has. It changes nothing either: what is to be done comes as another command.
//
// At a relay it also listens at the port to which that leads /side/ (tools/relay.ts), and hands each question on to whoever watches: so the page of the person beside the host has the address of the evening.

import { existsSync, openSync, readdirSync, readFileSync, readlinkSync, readSync, closeSync, statfsSync, statSync } from 'node:fs'
import { createServer, get, type ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import type { RelaySeen } from '../relay.ts'

export interface EyeOptions {
  is: 'relay' | 'machine'
  /** In the home folder: all that is ours there. */
  place: string
  /** At which the program answers on its own machine. */
  port: number
  /** Where a machine finds the other one: ADDRESS:PORT */
  other?: string
  /** The port for /side/. */
  side?: number
}
export type Part = 'keeper' | 'program' | 'tunnel' | 'child' | 'other'
export interface Beat {
  /** The clock there. */
  at: number
  /** What of ours runs, and for how many seconds, but for what plays matches beside a large one. */
  programs: { pid: number; part: Part; age: number }[]
  /** Milliseconds until the program has answered, or null: it has not, for `silent` seconds. */
  answers: number | null
  silent: number
  /** Of a relay. */
  relay?: RelaySeen
  /** Of a machine: it leads a match, the other one answers from here, and seconds since something was last written down of a match. */
  machine?: { leads: boolean; hasOther: boolean | null; wrote: number | null }
  /** New lines of its log. */
  log: string[]
  /** Megabytes. */
  disk: { free: number; all: number }
  memory: { free: number; all: number }
  /** Percent of the last ten seconds in which some work waited for a processor. */
  waits: number
}
/** A question of somebody's browser, and what it gets. */
export interface Asked { ask: number; method: string; path: string; body: string }
export interface Answer { answer: number; status: number; headers: { [name: string]: string }; body: string }

/** By this word in its command an eye knows another one. */
export const MARK = 'evening-eye'
const EACH = 1000
/** So long a program may take to answer, and the watcher to answer a browser. */
const PATIENCE = 3000
const LONGEST_BODY = 4000
/** Of a log that grows faster than it can be read. */
const MOST_LOG = 20_000

const read = (file: string): string => {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return '' // It has just ended, or this system has no such file.
  }
}
/** By the words of its command. */
export function partOf(words: readonly string[]): Part {
  const all = words.join(' ')
  if (/\brun\.sh\b|\bhost keep\b/.test(all)) return 'keeper'
  if (/\bhost stand\b|\btools\/relay\.ts \d/.test(all)) return 'program'
  if (/\b(tunnel|calls)\.(mjs|sh)\b/.test(all)) return 'tunnel'
  return /\brelay\/version\.ts serve\b/.test(all) ? 'child' : 'other'
}

function look(options: EyeOptions): void {
  const { is, port, other } = options, place = join(homedir(), options.place), log = join(place, 'log')
  const up = (): number => Number(read('/proc/uptime').split(' ')[0])
  const all = (): { pid: number; words: string[]; where: string; age: number }[] => readdirSync('/proc').filter(name => /^\d+$/.test(name)).flatMap(pid => {
    try {
      const where = readlinkSync(`/proc/${pid}/cwd`), words = read(`/proc/${pid}/cmdline`).split('\0')
      return [{ pid: Number(pid), words, where, age: Math.round(up() - Number(read(`/proc/${pid}/stat`).split(') ').at(-1)!.split(' ')[19]) / 100) }]
    } catch {
      return [] // Not one of this user's.
    }
  })
  // One that has lost its line may not know it yet, and holds the port.
  for (const { pid, words } of all()) if (pid !== process.pid && pid !== process.ppid && words.includes(MARK) && words.some(word => word.includes(`"place":"${options.place}"`))) process.kill(pid)

  let logAt = existsSync(log) ? statSync(log).size : 0
  const newLines = (): string[] => {
    try {
      const { size } = statSync(log)
      if (size < logAt) logAt = 0 // It has been emptied.
      const from = Math.max(logAt, size - MOST_LOG), piece = Buffer.alloc(size - from), file = openSync(log, 'r')
      try {
        readSync(file, piece, 0, piece.length, from)
      } finally {
        closeSync(file)
      }
      const end = piece.lastIndexOf(10) + 1
      logAt = from + end
      return piece.subarray(0, end).toString().split('\n').filter(Boolean).map(line => line.slice(0, 500))
    } catch {
      return []
    }
  }
  const ask = (address: string): Promise<{ status: number; text: string } | null> => new Promise(done => {
    const asked = get(address, { timeout: PATIENCE }, answer => {
      let text = ''
      answer.on('data', piece => (text += String(piece))).on('end', () => done({ status: answer.statusCode ?? 0, text })).on('error', () => done(null))
    }).on('error', () => done(null)).on('timeout', () => asked.destroy())
  })
  const health = async (): Promise<Pick<Beat, 'relay' | 'machine'> | null> => {
    if (is === 'machine') {
      const own = await ask(`http://127.0.0.1:${port}/health`)
      if (!own) return null
      const written = statSync(join(place, 'save/match'), { throwIfNoEntry: false })
      return { machine: { leads: own.status === 200, hasOther: null, wrote: written ? Math.round((Date.now() - written.mtimeMs) / 1000) : null } }
    }
    const { tell } = await import(pathToFileURL(join(place, 'page/tools/relay/door.ts')).href) as typeof import('../relay/door.ts')
    const said = await tell(join(place, 'page'), 'look')
    return said === null ? null : { relay: JSON.parse(said) as RelaySeen }
  }

  // Whoever does not answer is not asked a second time before he has. The beat goes on.
  let asked: Promise<void> | null = null, last: Pick<Beat, 'relay' | 'machine'> | null = null, took = 0, heardAt = -Infinity, hasOther: boolean | null = null
  const began = performance.now()
  const beat = async (): Promise<void> => {
    const from = performance.now()
    asked ??= health().catch(() => null).then(found => {
      if (found) [last, took, heardAt] = [found, performance.now() - from, performance.now()]
      asked = null
    })
    if (other) void ask(`http://${other}/health`).then(answer => void (hasOther = answer !== null))
    await Promise.race([asked, new Promise(done => setTimeout(done, EACH * 0.8))])
    const now = performance.now(), isFresh = heardAt >= from, { bavail, blocks, bsize } = statfsSync(existsSync(place) ? place : homedir())
    const memory = (name: string): number => Math.round(Number(new RegExp(`^${name}: +(\\d+)`, 'm').exec(read('/proc/meminfo'))?.[1] ?? 0) / 1000)
    const line: Beat = {
      at: Date.now(), programs: all().flatMap(({ pid, words, where, age }) => (where === place || where.startsWith(`${place}/`)) && where !== join(place, 'beside') && !words.includes(MARK) ? [{ pid, part: partOf(words), age }] : []),
      answers: isFresh ? Math.round(took) : null, silent: isFresh ? 0 : Math.round((now - Math.max(began, heardAt)) / 1000),
      ...(isFresh && last?.relay && { relay: last.relay }), ...(isFresh && last?.machine && { machine: { ...last.machine, hasOther } }),
      log: newLines(), disk: { free: Math.round(bavail * bsize / 1e6), all: Math.round(blocks * bsize / 1e6) }, memory: { free: memory('MemAvailable'), all: memory('MemTotal') },
      waits: Math.round(Number(/^some avg10=([\d.]+)/.exec(read('/proc/pressure/cpu'))?.[1] ?? 0)),
    }
    process.stdout.write(`${JSON.stringify(line)}\n`)
    setTimeout(() => void beat(), Math.max(50, EACH - (performance.now() - from)))
  }
  void beat()
}

/** Hands the questions of browsers on, and the answers back. */
function listen(port: number): void {
  const waiting = new Map<number, ServerResponse>()
  let count = 0
  const answer = ({ answer: number, status, headers, body }: Answer): void => {
    waiting.get(number)?.writeHead(status, headers).end(body)
    waiting.delete(number)
  }
  const server = createServer((request, response) => {
    const number = ++count
    let body = ''
    request.on('data', piece => {
      body += String(piece)
      if (body.length > LONGEST_BODY) request.destroy()
    }).on('end', () => {
      waiting.set(number, response)
      process.stdout.write(`${JSON.stringify({ ask: number, method: request.method ?? '', path: request.url ?? '', body } satisfies Asked)}\n`)
      setTimeout(() => answer({ answer: number, status: 504, headers: { 'content-type': 'text/plain' }, body: 'Nobody watches here now.' }), PATIENCE)
    })
  })
  server.maxConnections = 100
  server.maxRequestsPerSocket = 1
  // The one before this may need a moment to let go.
  server.on('error', () => setTimeout(() => server.listen(port, '127.0.0.1'), 1000))
  server.listen(port, '127.0.0.1')
  createInterface(process.stdin).on('line', line => answer(JSON.parse(line) as Answer))
}

if (process.argv.includes(MARK)) {
  const options = JSON.parse(process.argv.at(-1)!) as EyeOptions
  // With the line it ends.
  process.stdin.on('end', () => process.exit()).resume()
  process.stdout.on('error', () => process.exit())
  look(options)
  if (options.side) listen(options.side)
}
