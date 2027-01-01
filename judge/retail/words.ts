/**
 * Where does the port leave the program that was sold? TheSuperHackers' build for Visual C++ (tools/original/visualc) and the port, in the copy of judge/retail/arithmetic.ts, play a recording of Zero Hour, both make their checksum in every frame, and each word
 * that it is made of is compared: the first frame that differs, and in it each object with the numbers of its matrix, its health and its weapons.
 *
 *   node judge/retail/words.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> <first frame> <last frame> --program <folder with generalszh.exe> [--maps <folder>] [--show 12]
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import type { Object as GameObject, Snapshot } from '../../src/engine/all.ts'
import { copyEngine } from './arithmetic.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' }, maps: { type: 'string' }, show: { type: 'string', default: '12' } } })
const [game, recording, first, last] = positionals
if (!game || !recording || !last || !values.program) throw new Error('usage: node judge/retail/words.ts <folder of Zero Hour> <recording.rep> <first frame> <last frame> --program <folder with generalszh.exe>')

const work = mkdtempSync(join(tmpdir(), 'words-'))
process.on('exit', () => rmSync(work, { recursive: true, force: true }))

// C is the number of frames from one checksum to the next.
const bytes = readFileSync(recording), settings = bytes.indexOf(';C=100;')
if (settings < 0) throw new Error('this recording has no checksum in every hundredth frame')
const everyFrame = join(work, 'every-frame.rep')
writeFileSync(everyFrame, Buffer.concat([bytes.subarray(0, settings), Buffer.from(';C=1;'), bytes.subarray(settings + 7)]))

const wordsOfTheirs = join(work, 'words.bin'), maps = values.maps ? resolve(values.maps) : undefined
execFileSync(join(import.meta.dirname, '../../tools/original/visualc/play.sh'), [values.program, game, everyFrame, ...maps ? ['--maps', maps] : [], '--words', first!, last, wordsOfTheirs], { stdio: ['ignore', 'ignore', 'inherit'] })

/** One to three bytes are a word as well. */
function wordsOf(data: Uint8Array, size: number, to: number[]): void {
  for (let i = 0; i < size; i += 4) {
    let word = 0
    for (let k = 0; k < 4 && i + k < size; ++k) word |= data[i + k]! << 8 * k
    to.push(word >>> 0)
  }
}

/** Frame by frame, from one piece: frame -1, then size and bytes. */
function* theirs(): Generator<{ frame: number; words: number[] }> {
  const file = readFileSync(wordsOfTheirs)
  let frame = -1, words: number[] = []
  for (let at = 0; at < file.length;) {
    const size = file.readInt32LE(at)
    if (size === -1) {
      if (frame >= 0) yield { frame, words }
      frame = file.readInt32LE(at + 4)
      words = []
      at += 8
    } else {
      wordsOf(file.subarray(at + 4, at + 4 + size), size, words)
      at += 4 + size
    }
  }
  if (frame >= 0) yield { frame, words }
}

const copy = join(work, 'engine')
copyEngine(copy)
const of = async <T>(path: string): Promise<T> => await import(pathToFileURL(join(copy, path)).href) as T
const { G, GlobalDataFile, HeadlessGameEngine, mountFolder, setStringInRegistry, Version, XferCRC } = await of<typeof import('../../src/engine/all.ts')>('src/engine/all.ts')
const { nodeFolder } = await of<typeof import('../disk.ts')>('judge/disk.ts')
const { start } = await of<typeof import('../start.ts')>('judge/start.ts')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
if (maps) mountFolder('C:\\Documents\\Command and Conquer Generals Zero Hour Data\\Maps', nodeFolder(maps))
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])
start(`replay ${everyFrame}`)
G.TheMessageStream!.propagateMessages()

let ours: number[] | null = null, whose: (Snapshot | null)[] = [], current: Snapshot | null = null
const checksum = XferCRC.prototype as unknown as { xferImplementation(data: Uint8Array, size: number): void; xferSnapshot(snapshot: Snapshot | null): void }
const { xferImplementation, xferSnapshot } = checksum
checksum.xferImplementation = function (data, size) {
  if (ours) {
    wordsOf(data, size, ours)
    while (whose.length < ours.length) whose.push(current)
  }
  xferImplementation.call(this, data, size)
}
checksum.xferSnapshot = function (snapshot) {
  const before = current
  current = snapshot
  xferSnapshot.call(this, snapshot)
  current = before
}
const step = (): void => {
  G.TheGameClient!.updateHeadless()
  G.TheGameLogic!.UPDATE()
}
const isObject = (snapshot: Snapshot | null): snapshot is GameObject => snapshot !== null && 'getTemplate' in snapshot && 'getID' in snapshot
const nameOf = (snapshot: Snapshot | null): string => isObject(snapshot) ? `object ${snapshot.getID()} ${snapshot.getTemplate()!.getName()}` : snapshot?.constructor.name ?? 'the whole'
const view = new DataView(new ArrayBuffer(4))
function shown(word: number | undefined): string {
  if (word === undefined) return 'nothing'
  view.setUint32(0, word)
  return word < 100000 ? String(word) : `${view.getFloat32(0).toPrecision(9)} (${word.toString(16)})`
}

let same = 0, differs = false
for (const { frame, words } of theirs()) {
  while (G.TheGameLogic!.getFrame() < frame) step()
  ours = []
  whose = []
  step()
  const mine: number[] = ours
  ours = null
  if (mine.length === words.length && mine.every((word, i) => word === words[i])) {
    ++same
    continue
  }
  differs = true
  console.log(`differs first at frame ${frame}, after ${same} that are the same${mine.length === words.length ? '' : `: ${mine.length} words, theirs ${words.length}`}`)
  const wrong = mine.flatMap((word, i) => word === words[i] ? [] : [i])
  for (const i of wrong.slice(0, Number(values.show))) console.log(`  ${nameOf(whose[i]!)}, word ${i - whose.indexOf(whose[i]!)}: ${shown(mine[i])}, theirs ${shown(words[i])}`)
  console.log(`  ${wrong.length} words in all`)
  break
}
if (!differs) console.log(`all ${same} frames are the same`)
process.exit(0)
