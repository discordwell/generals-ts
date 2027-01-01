/**
 * Games that people have played on the original program: does this engine calculate the same? A recording of a game over a network holds the checksum of each player's whole simulation in every hundredth frame, made by the program that was sold.
 * Each recording of a folder is played, and all its checksums are compared with ours.
 *
 *   node judge/retail.ts <folder of Zero Hour, with Generals in ZH_Generals> <folder of recordings> [--as-sold] [--maps <folder>] [--jobs 4] [--only 01,05] [--on] [--results <file>]
 *   --as-sold plays them in a copy of the engine that calculates as the program that was sold: judge/retail/arithmetic.ts. Without it every game differs at the first checksum, as in the reference.
 *   --heads only says what each recording is.
 *   --maps has the players' own maps in zerohour/NAME/NAME.map and generals/NAME/NAME.map.
 *   --engine 'COMMAND' plays them in another engine: it gets the recording as its last argument and writes a line "frame checksum" for each, as judge/port.ts --sums does.
 *   --on goes on behind the first checksum that differs.
 *
 * Recordings are of real people. This program only prints the names of the files, so give them numbers for names, and keep them out of the repository.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { checksumsOf, readRecording, type Recording } from './recording.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { maps: { type: 'string' }, jobs: { type: 'string' }, only: { type: 'string' }, on: { type: 'boolean' }, heads: { type: 'boolean' }, 'as-sold': { type: 'boolean' }, engine: { type: 'string' }, results: { type: 'string' } } })
const [game, folder] = positionals
if (!game || !folder) throw new Error('usage: node judge/retail.ts <folder of Zero Hour> <folder of recordings> [--maps folder] [--jobs 4]')

const copy = values['as-sold'] && !values.heads ? join(mkdtempSync(join(tmpdir(), 'as-sold-')), 'engine') : undefined
if (copy) {
  (await import('./retail/arithmetic.ts')).copyEngine(copy)
  process.on('exit', () => rmSync(join(copy, '..'), { recursive: true, force: true }))
}

interface Outcome { sums: number; same: number; differs?: number; note?: string; seconds: number }

/** Only Zero Hour writes down whether statistics are kept. */
const isGenerals = (recording: Recording): boolean => !recording.options.startsWith('US=')

function headOf(recording: Recording): string {
  const slots = recording.options.slice(recording.options.indexOf(';S=') + 3).split(':')
  const people = slots.filter(slot => slot.startsWith('H')).length, computers = slots.filter(slot => slot.startsWith('C')).length
  const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0')
  return [isGenerals(recording) ? 'Generals' : 'Zero Hour', `${recording.version.replace(/^\D*/, '')} of ${recording.built}`, `program ${hex(recording.program)}`, `rules ${hex(recording.rules)}`, `${people} people, ${computers} computers`,
    `${recording.frames} frames`, ...recording.lostStep ? ['lost its step'] : []].join(', ')
}

async function play(path: string, recording: Recording): Promise<Outcome> {
  const theirs = checksumsOf(recording), generals = isGenerals(recording), began = performance.now()
  const port = ['node', join(copy ? join(copy, 'judge') : import.meta.dirname, 'port.ts'), ...generals ? ['--generals', join(game!, 'ZH_Generals')] : [game!], ...values.maps ? ['--user-maps', join(resolve(values.maps), generals ? 'generals' : 'zerohour')] : [], '--sums', '-']
  const [program, ...rest] = [...values.engine ? values.engine.split(' ') : port, path]
  const engine = spawn(program!, rest, { stdio: ['ignore', 'pipe', 'pipe'] })
  let same = 0, differs: number | undefined, note = ''
  engine.stderr.on('data', (piece: Buffer) => note = (note + piece.toString()).slice(-2000))
  const ended = new Promise<number | null>(done => engine.on('close', done))
  for await (const line of createInterface(engine.stdout)) {
    const [, frame, sum] = /^(\d+) ([0-9a-f]+)$/.exec(line) ?? []
    const wanted = frame === undefined ? undefined : theirs.get(Number(frame))
    if (wanted === undefined) continue
    if (wanted === parseInt(sum!, 16)) ++same
    else {
      differs ??= Number(frame)
      if (!values.on) engine.kill('SIGKILL')
    }
  }
  const code = await ended
  const failed = differs === undefined && (code !== 0 || same < theirs.size)
  return { sums: theirs.size, same, differs, ...failed ? { note: note.split('\n').find(line => /Error/.test(line)) ?? `ended with ${code}` } : {}, seconds: Math.round((performance.now() - began) / 1000) }
}

const only = values.only?.split(',')
const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => /\.rep$/i.test(name) && (!only || only.some(o => name.includes(o)))).sort()
const outcomes: Record<string, Outcome> = {}
const queue = files.values()
async function lane(): Promise<void> {
  for (const file of queue) {
    const recording = readRecording(readFileSync(join(folder!, file)))
    if (values.heads) {
      console.log(`${file}: ${headOf(recording)}, ${checksumsOf(recording).size} checksums`)
      continue
    }
    const o = outcomes[file] = await play(join(folder!, file), recording)
    console.log(`${file}: ${o.note ? `FAILED, ${o.note}, ` : ''}${o.differs === undefined ? '' : `differs first at frame ${o.differs}, `}${o.same} of ${o.sums} checksums the same, ${o.seconds} s`)
  }
}
await Promise.all(Array.from({ length: values.heads ? 1 : Number(values.jobs ?? Math.max(1, availableParallelism() >> 1)) }, lane))
if (values.results) writeFileSync(values.results, `${JSON.stringify(outcomes, null, 1)}\n`)
