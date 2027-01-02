/**
 * Makes a pack (docs/packs.md) out of a mod for the old program: for whoever has made that mod.
 *
 *   node tools/modpack.ts MOD OUT --game GAME [--name "My Mod"] [--author somebody] [--army "My Army"] [--generals]
 *
 * --army takes the new things of one army alone, as it is called in the menu: one of a large mod fills a pack.
 *
 * MOD is the mod as its maker has it: a .big, or the folder with all that he puts into the folder of Zero Hour. It is read only, and nothing in it is run. GAME is his own copy of Zero Hour, without the mod.
 * OUT is a new folder: pack.json5, rules/, assets/, maps/ and text/. Beside it OUT.missing.txt says what the mod has and a pack cannot say yet, by the names of the files and with numbers.
 *
 * A pack holds only what its author has made or may hand on. What lies in the game's own files stays out, byte for byte the same under whatever name. The program cannot know who has made the rest.
 *
 * How: one engine reads the game, another one the game with the mod. What differs becomes words of a pack (modpack/rules.ts). A line that the reader of packs refuses goes out again and is told. At the end the pack is done to the game, and each number of each
 * of its things is held against the mod's.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { applyChanges } from '../src/engine/all.ts'
import { MOST } from '../src/engine/changes.ts'
import { compile } from '../src/packs/compile.ts'
import { LARGEST, openPack, sumOf, whereIs } from '../src/packs/pack.ts'
import { Theirs, filesIn } from './modpack/files.ts'
import { looksOf } from './modpack/looks.ts'
import { type Cell, read, type Reading, reading } from './modpack/read.ts'
import { convert, type Entry, type Missing, textOf } from './modpack/rules.ts'

/** The first line of a thing in a file of rules */
const THING = /^ {2}[^\s}].*\{/
const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text)
/** Room for the head of each file */
const ROOM = LARGEST.text - 1024

function readOther(game: string, mod: string, isGenerals: boolean): Reading {
  const folder = mkdtempSync(join(tmpdir(), 'modpack-')), out = join(folder, 'mod.json')
  try {
    const { status, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, 'modpack/read.ts'), resolve(game), out, resolve(mod), isGenerals ? 'generals' : ''], { encoding: 'utf8', stdio: ['ignore', 'inherit', 'pipe'], maxBuffer: 1 << 28 })
    if (status !== 0) throw new Error(`The engine cannot read this mod:\n${stderr.split('\n').filter(line => /Error|LINE/.test(line)).slice(0, 6).join('\n')}`)
    return JSON.parse(readFileSync(out, 'utf8')) as Reading
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

const fileOf = (entries: readonly Entry[], what: string): string => `// ${what}\n{\n${entries.map(textOf).join('\n')}\n}\n`
/** As many as there is room for, those first that stand first */
function fitting(entries: readonly Entry[], size: number): { kept: Entry[]; left: Entry[] } {
  const kept: Entry[] = [], left: Entry[] = []
  for (const entry of entries) {
    const more = utf8(textOf(entry)).length + 1
    if (size + more > ROOM) left.push(entry)
    else {
      size += more
      kept.push(entry)
    }
  }
  return { kept, left }
}

/** Nobody builds or needs what has found no room. */
function without(entries: readonly Entry[], gone: ReadonlySet<string>): void {
  for (const { words } of entries) for (const word of words) if (word[0] === 'builds' || word[0] === 'needs') word[1] = JSON.stringify((JSON.parse(word[1]) as string[]).filter(name => !gone.has(name)))
}

/** What a reader of packs refuses goes out, line by line, until he takes the rest. */
function settle(files: Map<string, Uint8Array<ArrayBuffer>>, missing: Missing, left: string[]): string {
  for (let round = 0; round < 200; round++) {
    const { pack, mistakes } = openPack(files)
    if (!pack) throw new Error(mistakes.map(({ file, line, text }) => `${file}:${line}: ${text}`).join('\n'))
    const set = compile(pack.set, { mark: { address: '', version: pack.version, sum: sumOf(files) }, files: new Set(pack.assets.keys()) })
    if (set.mistakes.length === 0) return set.list
    if (set.mistakes.some(({ line }) => whereIs(pack.set, line).file === 'pack.json5')) {
      // All of it together is too much for the list that goes to everybody in a room. The last ones stay out, some at a time.
      const last = ['rules/changed.json5', 'rules/new.json5'].find(path => files.has(path))
      if (last === undefined) throw new Error(set.mistakes.map(({ text }) => text).join('\n'))
      const lines = new TextDecoder().decode(files.get(last)!).split('\n'), begins = lines.flatMap((line, i) => (THING.test(line) ? [i] : [])), from = begins[begins.length - Math.max(1, Math.ceil(begins.length / 20))]!
      left.push(...begins.filter(i => i >= from).map(i => lines[i]!.trim().replace(/: \{.*$/, '').replace(/^"(.*)"$/, '$1')))
      if (from === begins[0]) files.delete(last)
      else files.set(last, utf8([...lines.slice(0, from), '}', ''].join('\n')))
      continue
    }
    const gone = new Map<string, Set<number>>()
    for (const { line, text } of set.mistakes) {
      const at = whereIs(pack.set, line), lines = new TextDecoder().decode(files.get(at.file)!).split('\n'), number = at.line - 1
      if (/^\s*(like|\}|\{)/.test(lines[number] ?? '}') || THING.test(lines[number] ?? '')) {
        // The whole thing has to go: from its first line to its bracket.
        let from = number
        while (from > 0 && !THING.test(lines[from]!)) from--
        for (let i = from; i < lines.length; i++) {
          gone.set(at.file, (gone.get(at.file) ?? new Set()).add(i))
          if (lines[i] === '  },') break
        }
        missing.add(`a whole thing: ${text}`, lines[from]?.trim().replace(/: \{.*$/, '') ?? '')
      } else {
        gone.set(at.file, (gone.get(at.file) ?? new Set()).add(number))
        missing.add(`refused: ${text.replace(/"[^"]*"/g, '"…"')}`, lines[number]!.trim())
      }
    }
    for (const [file, numbers] of gone) files.set(file, utf8(new TextDecoder().decode(files.get(file)!).split('\n').filter((_, i) => !numbers.has(i)).join('\n')))
  }
  throw new Error('This pack does not come to rest. That is a fault of this program.')
}

/** The pack over the game: how many of the mod's numbers it has come to, and where not */
function prove(list: string, entries: readonly Entry[], after: Reading): { same: number; all: number; other: string[] } {
  applyChanges(list)
  const now = reading(), wanted = new Map([...after.things, ...after.others].map(thing => [thing.name, thing])), byName = new Map([...now.things, ...now.others].map(thing => [thing.name, thing]))
  const made = new Map(now.things.filter(({ name }) => name.startsWith('Pack_')).map(thing => [thing.title, thing])), other: string[] = []
  applyChanges('')
  let same = 0, all = 0
  for (const entry of entries) {
    const mine = entry.like === null ? byName.get(entry.name) : made.get(entry.key), its = new Map(mine?.cells.map((cell): [string, Cell] => [`${cell.path} ${cell.isLater}`, cell]))
    for (const { path, now, isLater } of wanted.get(entry.name)!.cells) {
      all++
      const has = its.get(`${path} ${isLater}`)
      if (has && now.every((n, i) => Math.abs(n - has.now[i]!) <= 1e-3 * Math.max(1, Math.abs(n)))) same++
      else other.push(`${entry.key}: ${path}${isLater ? ' (later)' : ''} ${has ? `is ${has.now.join(' ')}` : 'is not there'}, in the mod ${now.join(' ')}`)
    }
  }
  return { same, all, other }
}

function main(): void {
  const { values: { game, name, author, army, generals }, positionals: [mod, out] } = parseArgs({ allowPositionals: true, options: { game: { type: 'string' }, name: { type: 'string' }, author: { type: 'string', default: 'somebody' }, army: { type: 'string' }, generals: { type: 'boolean', default: false } } })
  if (!mod || !out || !game) throw new Error('usage: node tools/modpack.ts MOD OUT --game GAME [--name "My Mod"] [--author somebody]')
  if (existsSync(out)) throw new Error(`${out} is there already`)
  console.log('A pack holds only what you have made, or may hand on. What lies in the game stays out by itself; what somebody else has made you have to take out.')
  const title = name ?? basename(mod).replace(/\.big$/i, '').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim()
  const after = readOther(game, mod, generals), before = read(game, undefined, generals)
  const side = army === undefined ? undefined : after.sides.find(([title, side]) => [title, side].some(name => name.toLowerCase() === army.toLowerCase()))?.[1]
  if (army !== undefined && side === undefined) throw new Error(`The mod has no army ${army}: ${after.sides.map(([title]) => title).join(', ')}`)
  const { entries, ban, missing } = convert(before, after, side)
  const looks = looksOf(filesIn(resolve(mod)), new Theirs(resolve(game)), before, after, entries, missing)

  const gone = ban.length === 0 ? '' : `// What nobody builds any more\nban: [\n${ban.map(name => `  ${JSON.stringify(name)},`).join('\n')}\n],\n`
  const { kept, left } = fitting(entries, utf8(gone).length), fresh = kept.filter(({ like }) => like !== null), changed = kept.filter(({ like }) => like === null)
  without(kept, new Set(left.map(({ key }) => key)))
  // What only things without room had needs none either.
  const words = kept.flatMap(({ words }) => words.map(([, value]) => value)).join('\n'), files = new Map([...looks.files].filter(([path]) => !path.startsWith('assets/') || words.includes(JSON.stringify(path.slice('assets/'.length)))))
  // An army of its own begins with its builder, and he comes out of a building of the game.
  const first = fresh.find(({ words }) => ['at', 'builds'].every(word => words.some(([name]) => name === word))), its = before.things.find(({ name }) => name === first?.like)
  const says = first && its ? `Play ${before.sides.find(([, side]) => side === its.side)?.[0] ?? its.side}: ${before.things.find(({ name }) => JSON.stringify(name) === first.words.find(([word]) => word === 'at')![1])?.title ?? 'your first building'} trains ${first.key}, and that builds the rest.` : `${title}, made from the mod of that name.`
  files.set('pack.json5', utf8(`{\n  name: ${JSON.stringify(title)}, author: ${JSON.stringify(author)}, version: 1, for: ${JSON.stringify(generals ? 'Generals' : 'Zero Hour')},\n  says: ${JSON.stringify(says)},\n}\n`))
  if (fresh.length > 0) files.set('rules/new.json5', utf8(fileOf(fresh, 'What is new')))
  if (changed.length > 0) files.set('rules/changed.json5', utf8(fileOf(changed, 'What the game has too, with the numbers of the mod')))
  if (gone !== '') files.set('rules/gone.json5', utf8(gone))
  const noRoom = left.map(({ key }) => key), list = settle(files, missing, noRoom), inPack = new Set([...files.keys()].filter(path => path.startsWith('rules/')).flatMap(path => new TextDecoder().decode(files.get(path)!).split('\n').flatMap(line => /^ {2}(?:"((?:[^"\\]|\\.)*)"|(\w+)): \{/.exec(line)?.slice(1).filter(Boolean) ?? [])))
  const there = kept.filter(({ key }) => inPack.has(key)), proof = prove(list, there, after)
  for (const [path, bytes] of files) {
    const at = join(out, path)
    mkdirSync(dirname(at), { recursive: true })
    writeFileSync(at, bytes)
  }

  const count = (is: (entry: Entry) => boolean): number => there.filter(is).length, most = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`
  const said = [
    `${title}: ${most(count(({ like }) => like !== null), 'new thing')}, ${most(count(({ like }) => like === null), 'changed thing')}, ${most(ban.length, 'thing')} that nobody builds any more, ${most(looks.models, 'model')}, ${most(looks.pictures, 'picture')}, ${most(looks.sounds, 'sound')}, ${most(looks.maps, 'map')}`,
    `${proof.same} of ${proof.all} numbers of these things are as in the mod`,
  ]
  const told = missing.told(), rest = [
    ...said, '', ...(noRoom.length > 0 ? [`There is no room for ${most(noRoom.length, 'thing')}: rules have ${LARGEST.text >> 10} KB at most, and what they make of the game ${MOST.changes} changes. ${noRoom.join(', ')}`, ''] : []),
    'What the mod has and a pack cannot say yet, with how many of its things have it:', '',
    ...told.map(({ what, who }) => `${String(who.length).padStart(6)}  ${what}: ${who.slice(0, 5).join(', ')}${who.length > 5 ? ', …' : ''}`),
    ...(proof.other.length > 0 ? ['', 'Numbers that came out otherwise:', '', ...proof.other.slice(0, 200)] : []),
  ]
  writeFileSync(`${out}.missing.txt`, `${rest.join('\n')}\n`)
  for (const line of said) console.log(line)
  console.log(told.length === 0 && noRoom.length === 0 ? `All of it is in the pack. Try it: ?pack=mine behind the address of the page, and the folder ${out}` : `${most(told.length, 'kind')} of things are not in it: ${out}.missing.txt`)
}
if (process.argv[1] === import.meta.filename) main()
