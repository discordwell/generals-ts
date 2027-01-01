/**
 * Where does the port leave the program that was sold? TheSuperHackers' build for Visual C++ (tools/original/visualc) and the port, in the copy of judge/retail/arithmetic.ts, play a recording of Zero Hour, both make their checksum, and each word
 * that it is made of is compared: the first frame that differs, and in it each object with the numbers of its matrix, its health and its weapons.
 *
 *   node judge/retail/words.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> <first frame> <last frame> --program <folder with generalszh.exe> [--maps <folder>] [--show 12] [--hundredth] [--copy <folder that judge/retail/arithmetic.ts has made>]
 *
 * In every frame, or with --hundredth in each hundredth, and where one of those differs in the frames before it: so a whole game takes some minutes. The recording need not come from the program that was sold, since nothing in it is believed but the orders:
 * those of judge/orders.ts, where people press every button by chance, and the battles and missions of judge/retail/battles.ts say what no recording of a person does.
 * One difference is none: who is told to cancel a unit and makes none keeps his group in Electronic Arts' code and here, and TheSuperHackers' build gives it back.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import type { Object as GameObject, Snapshot } from '../../src/engine/all.ts'
import { copyEngine } from './arithmetic.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' }, maps: { type: 'string' }, show: { type: 'string', default: '12' }, hundredth: { type: 'boolean', default: false }, copy: { type: 'string' } } })
const [game, recording, first, last] = positionals
if (!game || !recording || !last || !values.program) throw new Error('usage: node judge/retail/words.ts <folder of Zero Hour> <recording.rep> <first frame> <last frame> --program <folder with generalszh.exe>')

const work = mkdtempSync(join(tmpdir(), 'words-'))
process.on('exit', () => rmSync(work, { recursive: true, force: true }))

// C is the number of frames from one checksum to the next.
const bytes = readFileSync(recording), settings = bytes.indexOf(';C=100;')
if (settings < 0) throw new Error('this recording has no checksum in every hundredth frame')
/** The same with a checksum in every frame. */
const everyFrame = join(work, 'every-frame.rep')
writeFileSync(everyFrame, Buffer.concat([bytes.subarray(0, settings), Buffer.from(';C=1;'), bytes.subarray(settings + 7)]))

const maps = values.maps ? resolve(values.maps) : undefined

/** One to three bytes are a word as well. */
function wordsOf(data: Uint8Array, size: number, to: number[]): void {
  for (let i = 0; i < size; i += 4) {
    let word = 0
    for (let k = 0; k < 4 && i + k < size; ++k) word |= data[i + k]! << 8 * k
    to.push(word >>> 0)
  }
}

/** What their checksums of these frames are made of. In the file each frame begins with -1 and its number, and each piece with its size. */
function* theirs(played: string, first: number, last: number): Generator<{ frame: number; words: number[] }> {
  const path = join(work, 'words.bin')
  execFileSync(join(import.meta.dirname, '../../tools/original/visualc/play.sh'), [values.program!, game!, played, ...maps ? ['--maps', maps] : [], '--words', String(first), String(last), path], { stdio: ['ignore', 'ignore', 'inherit'] })
  const file = readFileSync(path)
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

const copy = resolve(values.copy ?? join(work, 'engine'))
if (!values.copy) copyEngine(copy)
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

/** The words of one of our checksums, and from which word on they are whose. */
interface Made { frame: number; words: Uint32Array; pieces: { from: number; name: string }[] }
const isObject = (snapshot: Snapshot | null): snapshot is GameObject => snapshot !== null && 'getTemplate' in snapshot && 'getID' in snapshot
const nameOf = (snapshot: Snapshot | null): string => isObject(snapshot) ? `object ${snapshot.getID()} ${snapshot.getTemplate()!.getName()}` : snapshot?.constructor.name ?? 'the whole'
let ours: number[] | null = null, pieces: Made['pieces'] = [], current: Snapshot | null = null, whose: Snapshot | null = null
const checksum = XferCRC.prototype as unknown as { xferImplementation(data: Uint8Array, size: number): void; xferSnapshot(snapshot: Snapshot | null): void }
const { xferImplementation, xferSnapshot } = checksum
checksum.xferImplementation = function (data, size) {
  if (ours) {
    if (!pieces.length || whose !== current) pieces.push({ from: ours.length, name: nameOf(whose = current) })
    wordsOf(data, size, ours)
  }
  xferImplementation.call(this, data, size)
}
checksum.xferSnapshot = function (snapshot) {
  const before = current
  current = snapshot
  xferSnapshot.call(this, snapshot)
  current = before
}
/** Plays one frame. */
function step(isKept: boolean): Made | undefined {
  const frame = G.TheGameLogic!.getFrame(), words: number[] = []
  ours = isKept ? words : null
  pieces = []
  G.TheGameClient!.updateHeadless()
  G.TheGameLogic!.UPDATE()
  ours = null
  return isKept ? { frame, words: Uint32Array.from(words), pieces } : undefined
}
const view = new DataView(new ArrayBuffer(4))
function shown(word: number | undefined): string {
  if (word === undefined) return 'nothing'
  view.setUint32(0, word)
  return word < 100000 ? String(word) : `${view.getFloat32(0).toPrecision(9)} (${word.toString(16)})`
}
const areSame = (mine: Made, words: number[]): boolean => mine.words.length === words.length && mine.words.every((word, i) => word === words[i])
function say({ frame, words, pieces }: Made, others: number[], same: number): void {
  console.log(`differs first at frame ${frame}, after ${same} that are the same${words.length === others.length ? '' : `: ${words.length} words, theirs ${others.length}`}`)
  const wrong = Array.from({ length: Math.max(words.length, others.length) }, (_, i) => i).filter(i => words[i] !== others[i])
  for (const i of wrong.slice(0, Number(values.show))) {
    const piece = pieces.findLast(({ from }) => from <= i)!
    console.log(`  ${piece.name}, word ${i - piece.from}: ${shown(words[i])}, theirs ${shown(others[i])}`)
  }
  console.log(`  ${wrong.length} words in all`)
}

/** The frames since the last checksum, where only each hundredth is compared. */
const between: Made[] = []
let same = 0
for (const { frame, words } of theirs(values.hundredth ? recording : everyFrame, Number(first), Number(last))) {
  between.length = 0
  let mine: Made | undefined
  while (G.TheGameLogic!.getFrame() <= frame) {
    mine = step(values.hundredth || G.TheGameLogic!.getFrame() === frame)
    if (mine && frame - mine.frame < 100) between.push(mine)
  }
  if (areSame(mine!, words)) {
    ++same
    continue
  }
  if (values.hundredth) {
    for (const other of theirs(everyFrame, between[0]!.frame, frame)) {
      const own = between.find(made => made.frame === other.frame)
      if (!own || areSame(own, other.words)) continue
      say(own, other.words, same)
      process.exit(1)
    }
  }
  say(mine!, words, same)
  process.exit(1)
}
console.log(`all ${same} ${values.hundredth ? 'checksums' : 'frames'} are the same`)
process.exit(0)
