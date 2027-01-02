/**
 * For authors of packs (docs/packs.md): looks at the folder of one, and makes one file of it or a folder of that again.
 *
 *   node tools/pack.ts check FOLDER|FILE [GAME]      what is wrong with it, by file and line. With GAME, the folder of the player's own copy of Zero Hour, also what its rules and events say, and what they make different. --generals: GAME is Generals
 *   node tools/pack.ts pack FOLDER [FILE]            one file, FOLDER.zip if nobody says another name. The same folder gives the same bytes on each machine
 *   node tools/pack.ts put FOLDER REPOSITORY         what an author puts out: the file of this version, its logo and title picture, and versions.json with what it weighs, into the folder of his repository. What goes to
 *                                                    github.com/author/pack from there is the game ?pack=author/pack. Versions that were there stay, so running games and recordings keep theirs
 *                                                    pack and put with --game GAME write into the file what the names in rules and events mean: then whoever has the game in another language can play it too
 *   node tools/pack.ts unpack FILE FOLDER            the folder again, which must not be there yet
 */
import { existsSync, lstatSync, mkdirSync, openAsBlob, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { readOwnModel } from '../src/formats/ownmodel.ts'
import { sha256 } from '../src/formats/sha256.ts'
import type { Drawn } from '../src/formats/traits.ts'
import { checkTable, readTraitsTable } from '../src/formats/traitstable.ts'
import { readShelf, SHELF, shelve, weightOf } from '../src/packs/address.ts'
import { isAsset } from '../src/packs/assets.ts'
import { brandIn } from '../src/packs/brand.ts'
import { TheirMaps, printOf } from '../src/editor/alike.ts'
import { readMap } from '../src/formats/map.ts'
import { printArchive, theirsIn, theirSounds } from '../src/browser/page/edit/theirprints.ts'
import type { GameFile } from '../src/browser/page/folders.ts'
import { type Files, LARGEST, NAMES, namesFile, openPack, type Pack, packFile, type Said, sumOf, TRAITS, unpackFile, whereIs } from '../src/packs/pack.ts'

/** What lies in a folder, by its path with / in it. A link is no file of it, wherever that leads. */
export function filesOf(folder: string): Map<string, Uint8Array<ArrayBuffer>> {
  const files = new Map<string, Uint8Array<ArrayBuffer>>()
  let left: number = LARGEST.pack
  const walk = (inside: string, depth: number): void => {
    for (const name of readdirSync(join(folder, inside)).sort()) {
      if (name.startsWith('.')) continue
      const path = inside === '' ? name : `${inside}/${name}`, at = join(folder, path), it = lstatSync(at)
      if (it.isDirectory() && depth < 6) walk(path, depth + 1)
      if (!it.isFile()) continue
      left -= it.size
      if (left < 0 || files.size > LARGEST.files) throw new Error(`${folder} is no pack: a pack has ${LARGEST.pack >> 20} MB and ${LARGEST.files} files at most`)
      files.set(path, new Uint8Array(readFileSync(at)))
    }
  }
  walk('', 0)
  return files
}
/** Of a folder or of one file */
export const filesAt = async (path: string): Promise<Files> => (statSync(path).isDirectory() ? filesOf(path) : unpackFile(new Uint8Array(readFileSync(path))))

/** With names.json5: what the names in it mean, in the player's own copy and his language. Null when something is wrong, which is told. */
async function withNames(files: Files, game: string, generals: boolean): Promise<Map<string, Uint8Array<ArrayBuffer>> | null> {
  const own = new Map([...files].filter(([path]) => path !== NAMES)), { pack } = openPack(own)
  if (!pack) return null
  const [{ rulesOf }, { compile }] = await Promise.all([import('../judge/battles-rules.ts'), import('../src/packs/compile.ts')])
  rulesOf(game, generals)
  const { mistakes, names } = compile(pack.set, { mark: { address: '', version: pack.version, sum: sumOf(own) }, files: new Set(pack.assets.keys()) })
  for (const { line, text } of mistakes) console.error(shown({ ...whereIs(pack.set, line), text }))
  return mistakes.length > 0 ? null : own.set(NAMES, namesFile(names))
}

/** The maps and sounds in it that are the game's: nobody gives those to others (docs/campaigns.md). */
async function whose(files: Files, game: string): Promise<Said[]> {
  const { pack } = openPack(files)
  if (!pack) return []
  const { maps, assets } = pack, paths = readdirSync(game, { recursive: true, encoding: 'utf8' }).filter(path => /\.big$/i.test(path))
  const archives = await Promise.all(paths.map(async (path): Promise<GameFile> => ({ path: path.replaceAll(sep, '/'), size: statSync(join(game, path)).size, time: 0, source: await openAsBlob(join(game, path)) as File })))
  const sounds = await theirSounds(new Map([...assets].map(([file, bytes]) => [`assets/${file}`, bytes])), [archives])
  if (![...maps.keys()].some(path => /\.map$/i.test(path))) return sounds
  const prints = await Promise.all(archives.filter(({ path }) => /(^|\/)maps(zh)?\.big$/i.test(path)).map(archive => printArchive(archive, /zh\.big$/i.test(archive.path) ? 'zeroHour' : 'generals')))
  const theirs = new TheirMaps(prints.flat())
  return [...sounds, ...await theirsIn(maps, async map => theirs.behind(printOf(readMap(map))))]
}

/** What does not fit in its table of traits. With it the game goes by the names of the meshes, or nobody ever has something. */
function wrongTraits(files: Files, { assets }: Pack): Said[] {
  const own = files.get(TRAITS), said: Said[] = [], models = new Map<string, readonly Drawn[]>()
  if (!own) return []
  for (const [name, bytes] of assets) if (isAsset(name, 'model')) {
    try {
      models.set(name, readOwnModel(bytes, name).traits)
    } catch (error) {
      said.push({ file: `assets/${name}`, line: 1, text: (error as Error).message })
    }
  }
  return said.length > 0 ? said : checkTable(readTraitsTable(new TextDecoder().decode(own)).table, models).map(word => ({ file: TRAITS, ...word }))
}

const shown = ({ file, line, text }: Said, kind = ''): string => `${file}:${line}: ${kind}${text}`

async function check(path: string, game: string | undefined, generals: boolean): Promise<boolean> {
  const files = await filesAt(path), { pack, mistakes, notes } = openPack(files)
  for (const said of mistakes) console.error(shown(said))
  for (const said of notes) console.error(shown(said, 'note: '))
  if (!pack) return false
  console.log(`${pack.name} ${pack.version} by ${pack.author}, for ${pack.for}: ${pack.assets.size} models, pictures and sounds, ${new Set([...pack.maps.keys()].map(name => name.split('/')[0])).size} maps, ${pack.texts.size} more languages, ${(packFile(files).length / 1024).toFixed(0)} KB, ${sumOf(files)}`)
  const wrong = wrongTraits(files, pack)
  for (const said of wrong) console.error(shown(said))
  if (wrong.length > 0) return false
  if (game === undefined) {
    console.log('With the folder of the game behind it this looks at the rules and events too.')
    return true
  }
  // They bring the whole engine with them.
  const [{ rulesOf }, { compile }, { whyNot }, { differences }] = await Promise.all([import('../judge/battles-rules.ts'), import('../src/packs/compile.ts'), import('../src/packs/check.ts'), import('../src/packs/differences.ts')])
  rulesOf(game, generals)
  const mark = { address: '', version: pack.version, sum: sumOf(files) }, set = compile(pack.set, { mark, files: new Set(pack.assets.keys()), names: pack.names }), inFile = ({ line, text }: { line: number; text: string }): Said => ({ ...whereIs(pack.set, line), text })
  for (const word of set.mistakes) console.error(shown(inFile(word)))
  for (const word of set.notes) console.error(shown(inFile(word), 'note: '))
  const kept = await whose(files, game)
  for (const said of kept) console.error(shown(said))
  if (set.mistakes.length > 0 || kept.length > 0) return false
  const refused = set.list === '' ? null : whyNot(set.list)
  if (refused !== null) throw new Error(`nobody else would take it: ${refused}`)
  for (const { title, sides, what } of differences(set.list || 'B1**')) console.log(`  ${title}${sides.length === 0 ? '' : ` (${sides.join(', ')})`}: ${what.join(', ')}`)
  return true
}

async function main(): Promise<void> {
  const { values: { generals, game }, positionals: [what, from, to] } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false }, game: { type: 'string' } } })
  if (game === undefined && (what === 'pack' || what === 'put')) console.error('note: without --game GAME only those can play it who have the game in your language, but for guests in a room')
  const end = (isFine: boolean): void => void (process.exitCode = isFine ? 0 : 1)
  if (what === 'check' && from) end(await check(from, to, generals))
  else if (what === 'pack' && from) {
    const all = filesOf(from), { mistakes: wrong } = openPack(all), mistakes = [...wrong, ...game === undefined ? [] : await whose(all, game)], files = game === undefined || mistakes.length > 0 ? all : await withNames(all, game, generals)
    for (const said of mistakes) console.error(shown(said))
    if (files === null) return void end(false)
    if (mistakes.length === 0) {
      const file = to ?? `${basename(resolve(from))}.zip`, bytes = packFile(files)
      writeFileSync(file, bytes)
      console.log(`${file}: ${(bytes.length / 1024).toFixed(0)} KB, ${sumOf(files)}`)
    }
    end(mistakes.length === 0)
  } else if (what === 'put' && from && to) {
    const all = filesOf(from), { pack, mistakes } = openPack(all), said: Said[] = [...mistakes, ...game === undefined ? [] : await whose(all, game)], at = join(to, SHELF), files = game === undefined || !pack ? all : await withNames(all, game, generals)
    if (files === null) return void end(false)
    const brand = pack && brandIn(pack.head, ({ line, message }) => void said.push({ file: 'pack.json5', line, text: message }))
    for (const one of said) console.error(shown(one))
    if (pack && brand && said.length === 0) for (const [name, bytes] of shelve({ ...pack, brand }, packFile(files), sha256, existsSync(at) ? readShelf(readFileSync(at, 'utf8')) : null)) {
      writeFileSync(join(to, name), bytes)
      console.log(`${name}: ${weightOf(bytes.length)}`)
    }
    end(said.length === 0)
  } else if (what === 'unpack' && from && to) {
    if (existsSync(to)) throw new Error(`${to} is there already`)
    const files = await unpackFile(new Uint8Array(readFileSync(from))), { mistakes } = openPack(files)
    for (const said of mistakes) console.error(shown(said))
    // What openPack finds fine has no path that leads out of the folder.
    if (mistakes.length === 0) for (const [path, bytes] of await unpackFile(packFile(files))) {
      const at = resolve(to, path)
      if (!at.startsWith(resolve(to) + sep)) throw new Error(`${path} leads out of the folder`)
      mkdirSync(dirname(at), { recursive: true })
      writeFileSync(at, bytes)
    }
    end(mistakes.length === 0)
  } else {
    console.error('usage: node tools/pack.ts check FOLDER|FILE [GAME] | pack FOLDER [FILE] | put FOLDER REPOSITORY | unpack FILE FOLDER')
    end(false)
  }
}
if (process.argv[1] === import.meta.filename) await main()
