/**
 * A recording leaves our copy of the program that was sold somewhere between two checksums, and there is no program to ask for the first number that differs. What does the engine do there that it has done nowhere before, where every checksum was right?
 * Blocks of its code that run between the two and never before them: most often a handful of lines, and one of them is the place that judge/retail/places.ts does not have yet.
 *
 *   node judge/retail/rare.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> <first frame> <last frame> [--maps <folder>] [--known <file>]
 *
 * The first frame is that of the last checksum that is right, the last one that of the first that is not. --known keeps what has run so far, for the next recording too: with 'whole' in place of the two frames a recording in which all
 * checksums are right only adds to it. A game of a quarter of an hour takes some twenty minutes. Nothing of the recording is said but lines of the engine.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { Session } from 'node:inspector/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { copyEngine } from './arithmetic.ts'

const { values, positionals: [game, recording, from, to] } = parseArgs({ allowPositionals: true, options: { maps: { type: 'string' }, known: { type: 'string' } } })
if (!game || !recording || !from || (from !== 'whole' && !to)) throw new Error('usage: node judge/retail/rare.ts <folder of Zero Hour> <recording.rep> <first frame> <last frame> [--maps folder] [--known file]')
const work = mkdtempSync(join(tmpdir(), 'rare-')), copy = join(work, 'engine')
process.on('exit', () => rmSync(work, { recursive: true, force: true }))
copyEngine(copy)
const of = async <T>(path: string): Promise<T> => await import(pathToFileURL(join(copy, path)).href) as T

const session = new Session()
session.connect()
await session.post('Profiler.enable')
// How often, and not only whether, though that takes twice as long: else V8 forgets what had run before.
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true })
/** Of each file of the engine, for each of its letters, whether it has run since the last time. */
async function hasRun(): Promise<Map<string, Uint8Array>> {
  const { result } = await session.post('Profiler.takePreciseCoverage'), all = new Map<string, Uint8Array>()
  for (const { url, functions } of result) {
    if (!url.startsWith('file:') || !fileURLToPath(url).startsWith(copy)) continue
    const path = fileURLToPath(url), ran = all.get(path) ?? new Uint8Array(readFileSync(path, 'utf8').length)
    all.set(path, ran)
    // The ranges of a function lie in each other, and the inner one counts. Those of a function within this one come later.
    for (const { ranges } of functions) for (const { startOffset, endOffset, count } of ranges) ran.fill(count > 0 ? 1 : 0, startOffset, endOffset)
  }
  return all
}
const known = new Map<string, Uint8Array>()
const learn = (all: Map<string, Uint8Array>): void => {
  for (const [path, ran] of all) {
    const had = known.get(path)
    if (had) ran.forEach((is, i) => { if (is) had[i] = 1 })
    else known.set(path, ran)
  }
}
if (values.known && existsSync(values.known)) for (const [name, ranges] of Object.entries(JSON.parse(readFileSync(values.known, 'utf8')) as Record<string, number[]>)) {
  const path = join(copy, name), ran = new Uint8Array(readFileSync(path, 'utf8').length)
  for (let i = 0; i < ranges.length; i += 2) ran.fill(1, ranges[i], ranges[i + 1])
  known.set(path, ran)
}

const { G, GlobalDataFile, HeadlessGameEngine, mountFolder, setStringInRegistry, Version } = await of<typeof import('../../src/engine/all.ts')>('src/engine/all.ts')
const { nodeFolder } = await of<typeof import('../disk.ts')>('judge/disk.ts'), { start } = await of<typeof import('../start.ts')>('judge/start.ts')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
if (values.maps) mountFolder('C:\\Documents\\Command and Conquer Generals Zero Hour Data\\Maps', nodeFolder(resolve(values.maps)))
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = G.TheGameEngine = new HeadlessGameEngine()
engine.init_int_char(2, ['port', '-headless'])
start(`replay ${resolve(recording)}`)
G.TheMessageStream!.propagateMessages()

const first = from === 'whole' ? Infinity : Number(from), last = from === 'whole' ? Infinity : Number(to)
const plays = (until: number): void => {
  for (let hasBegun = G.TheGameLogic!.isInGame(); G.TheGameLogic!.getFrame() <= until && (G.TheGameLogic!.isInGame() || !hasBegun); hasBegun ||= G.TheGameLogic!.isInGame()) {
    G.TheGameClient!.updateHeadless()
    G.TheGameLogic!.UPDATE()
  }
}
plays(first)
console.log(`frame ${G.TheGameLogic!.getFrame()}`)
learn(await hasRun())
if (Number.isFinite(last)) {
  plays(last)
  let count = 0
  for (const [path, ran] of await hasRun()) {
    const had = known.get(path), text = readFileSync(path, 'utf8'), lines = new Map<number, string>()
    let line = 1
    for (let i = 0, begin = 0; i < text.length; ++i) {
      if (ran[i] && !had?.[i] && !/[\s{}()]/.test(text[i]!) && !lines.has(line)) lines.set(line, text.slice(begin, text.indexOf('\n', begin)).trim())
      if (text[i] === '\n') [line, begin] = [line + 1, i + 1]
    }
    if (lines.size === 0) continue
    console.log(relative(copy, path))
    for (const [line, says] of lines) console.log(`  ${line}: ${says.slice(0, 220)}`)
    count += lines.size
  }
  console.log(`${count} lines run for the first time between ${first} and ${last}`)
}
if (values.known) writeFileSync(values.known, JSON.stringify(Object.fromEntries([...known].map(([path, ran]) => {
  const ranges: number[] = []
  for (let i = 0; i < ran.length; ++i) if (ran[i] !== (i > 0 ? ran[i - 1] : 0)) ranges.push(i)
  if (ranges.length % 2) ranges.push(ran.length)
  return [relative(copy, path), ranges]
}))))
process.exit(0)
