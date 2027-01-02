// The store of our own models (docs/own-models.md): a branch that holds nothing else, `models-built`, one commit without a parent, each file under the sum of its content. main has the list of them, models/store.json, and pages fetch a file by its sum. So
// hundreds of houses weigh nothing in the history, in a clone's folder or in the download, and a version that is out finds its own files as long as it is out. Models lie there packed, and only this program and the page that fetches them know of it.
//
//   node tools/models/store.ts put GAME FILE...   looks at these files of models/ (sizes, words.ts, whose pictures they are, whether the table of traits fits on them), puts them onto the branch, and writes the list. GAME holds both games. Nothing is pushed when one of them is not right
//   node tools/models/store.ts get [FOLDER]       puts all that is in the list into a folder, models/ if none is named, for --models and for whoever makes more of them
//   node tools/models/store.ts pack               packs anew what does not lie there as `put` packs it today, and writes the list
//   node tools/models/store.ts armies             packs the models that main has in models/ itself, those that do not lie there yet: pages fetch them from there, and as they are in the commit where one is missing
//   node tools/models/store.ts tidy               takes from the branch what no version names any more that somebody may have. `put` does that too
//
// Several may put something there in the same minute, on any machine: whoever pushes says from which state of the branch he began, GitHub takes it only if that is still the one, and otherwise he begins anew with what the others have put there.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { readMen } from '../../src/formats/movements.ts'
import { addedUp } from '../../src/formats/differences.ts'
import { MOST as MOST_READ, readOwnModel } from '../../src/formats/ownmodel.ts'
import { pictureSize, type PictureSize } from '../../src/formats/picturesize.ts'
import { fetchBranch, folderOf, git, keep, must, put, tipOf } from '../rust/built.ts'
import { picturesBeside } from './beside.ts'
import { asDifferences } from './differences.ts'
import { gzipped } from './gzip.ts'
import { fileOf, FILES, LIST, listWith, packedName, readStore, type Stored, storeText } from './list.ts'

const root = fileURLToPath(new URL('../..', import.meta.url)), models = join(root, 'models')
const BRANCH = 'models-built'

// ---- The branch

/** What its list.json says of a file: when it was put there, or when a version that is out named it last. */
interface Kept { file: string; size: number; named: string }
/** So long it stays behind that: between the branch and main lies a landing, and a page that is open stays open for an evening. */
const STAYS = 24 * 3600_000
/** So often somebody else may have been quicker. */
const TRIES = 20

const textAt = (commit: string, path: string): string | null => git(['show', `${commit}:${path}`])?.toString() ?? null
/** The files that the versions name which people have: main, built, stable, the download, and the pages that relays take. Null: one of them cannot be read here, so nobody knows. */
function namedNow(): Set<string> | null {
  const branches = ['main', 'built', 'stable', 'download', 'page-built']
  for (const branch of branches) fetchBranch('origin', branch)
  if (!tipOf('main')) return null
  const pages = JSON.parse(textAt('origin/page-built', 'list.json') ?? '[]') as { commit: string }[], download = textAt('origin/download', 'README.md')
  const commits = [...['main', 'built', 'stable'].map(tipOf), ...pages.map(({ commit }) => commit), ...(download === null ? [] : [/\/tree\/([0-9a-f]{40})/.exec(download)?.[1] ?? 'unknown'])].filter(Boolean)
  if (commits.some(commit => git(['cat-file', '-e', `${commit}^{commit}`]) === null)) return null
  return new Set(commits.flatMap(commit => [...(JSON.parse(textAt(commit, LIST) ?? '[]') as Stored[]).map(fileOf), ...armiesIn(commit).keys()]))
}
/** The models that a commit has itself: what their packed forms are called, and git's numbers of them */
const armiesIn = (commit: string): Map<string, string> => new Map(must(['ls-tree', '-r', commit, 'models/']).split('\n').flatMap(line => {
  const [, blob] = /^\d+ blob (\w+)\t.*\.glb$/.exec(line) ?? []
  return blob ? [[packedName(blob), blob]] : []
}))

/** Puts these files there, by their names on the branch, and takes away what nobody needs. */
export function keepOnBranch(files: ReadonlyMap<string, Uint8Array>, now = Date.now()): void {
  for (let tries = 1; ; tries++) {
    try {
      return write(files, now)
    } catch (error) {
      if (tries === TRIES) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200 + 1000 * Math.random())
    }
  }
}
/** Throws when somebody else was quicker. */
function write(files: ReadonlyMap<string, Uint8Array>, now: number): void {
  const named = namedNow(), at = new Date(now).toISOString(), tip = must(['ls-remote', 'origin', `refs/heads/${BRANCH}`]).slice(0, 40)
  if (tip) fetchBranch('origin', BRANCH)
  const before = tip ? JSON.parse(must(['show', `${tip}:list.json`])) as Kept[] : []
  const list = [
    ...before.filter(({ file }) => !files.has(file)).map(one => (named?.has(one.file) ? { ...one, named: at } : one)).filter(one => !named || now - Date.parse(one.named) < STAYS),
    ...[...files].map(([file, { length }]): Kept => ({ file, size: length, named: at })),
  ].sort((a, b) => (a.file < b.file ? -1 : 1))
  const lineOf = new Map(before.length > 0 ? must(['ls-tree', `${tip}:${FILES}`]).split('\n').map(line => [line.split('\t')[1]!, line]) : [])
  for (const [file, content] of files) lineOf.set(file, `100644 blob ${keep(content)}\t${file}`)
  const about = 'Our own models that are not in the repository itself (docs/own-models.md). Each file of files/ has the SHA-256 of its content for a name, and those with .gz are packed; models/store.json on main says what it is (tools/models/store.ts). Those with 16 letters are the packed forms of models that lie in models/ on main, by the number that git has for them.'
  put(BRANCH, tip, tipOf('main'), about, list.length > 0 ? [[FILES, folderOf(list.map(({ file }) => lineOf.get(file)!))]] : [], list)
}
/** The file itself, as whoever made it has sent it */
function contentOf(one: Stored): Uint8Array {
  const lies = git(['show', `origin/${BRANCH}:${FILES}/${fileOf(one)}`])
  if (!lies || sumOf(lies) !== one.sum) throw new Error(`The branch ${BRANCH} does not have ${one.name} as the list names it.`)
  return one.packed ? unpacked(lies, one.packed) : lies
}
const sumOf = (content: Uint8Array): string => createHash('sha256').update(content).digest('hex')
const sumOfFile = ({ sum, packed = sum }: Stored): string => packed
function unpacked(lies: Uint8Array, sum: string): Uint8Array {
  const content = addedUp(new Uint8Array(gunzipSync(lies, { maxOutputLength: MOST_READ.bytes })))
  if (sumOf(content) !== sum) throw new Error('what comes out of it is not what was packed')
  return content
}
function packedForm(model: Uint8Array): Uint8Array {
  const lies = gzipped(asDifferences(model))
  unpacked(lies, sumOf(model))
  return lies
}
/** What lies there of a file, and what the list says of it then. Of a picture nothing would come off. */
function packed({ name, sum, size, ...more }: Stored, content: Uint8Array): { one: Stored; lies: Uint8Array } {
  if (!name.endsWith('.glb')) return { one: { name, sum, size, ...more }, lies: content }
  const lies = packedForm(content)
  return { one: { name, sum: sumOf(lies), size: lies.length, packed: sum, ...more }, lies }
}

// ---- What may go there

const MB = 1_000_000
/** A house in one of its states, a picture that many share, and how many points that has on a side. */
const MOST = { house: 500_000, picture: 1.5 * MB, points: 1024 }
/** The houses that stand on one map, with their pictures and in all their states */
const MOST_ON_A_MAP = 24 * MB

function known(bytes: Uint8Array): PictureSize & { bytes: Uint8Array } {
  const size = pictureSize(bytes)
  if (!size) throw new Error('this is no PNG, JPEG or WebP')
  return { ...size, bytes }
}
/** What it is, or why it cannot be one of the store. */
function look(name: string, content: Buffer): Stored {
  const one: Stored = { name, sum: sumOf(content), size: content.length }, isTown = name.startsWith('towns/'), limit = (most: number, what: string): void => {
    if (isTown && content.length > most) throw new Error(`it has ${(content.length / 1000).toFixed(0)} KB, and ${what} has ${most / 1000} at most`)
  }
  if (!/^[\w./-]+\.(glb|webp|png|jpg)$/.test(name)) throw new Error('only .glb, .webp, .png and .jpg go there, with letters, digits, - and _ in their names')
  if (!name.endsWith('.glb')) {
    limit(MOST.picture, 'a picture that houses share')
    const size = known(content)
    if (size.type !== { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }[extname(name).slice(1)]) throw new Error(`inside it is ${size.type}`)
    if (isTown && Math.max(size.width, size.height) > MOST.points) throw new Error(`it has ${size.width} x ${size.height} points, and ${MOST.points} on a side are the most`)
    return one
  }
  limit(MOST.house, 'a house in one of its states')
  const model = readOwnModel(content, name), pictures = picturesBeside(model)
  for (const picture of model.pictures) if (!('beside' in picture)) known(picture.bytes)
  const traits = model.traits.map(({ letter, number, shares: [share] }) => `${letter}:${number}${share === undefined ? '' : `/${Math.round(1 / share)}`}`)
  return { ...one, replaces: model.replaces, ...(pictures.length && { pictures }), ...(model.carries && { isMan: true }), ...(model.tree && { isTree: true }), ...(model.treads.length && { treads: model.treads }), ...(traits.length && { traits }) }
}

async function putAll(game: string, paths: readonly string[]): Promise<string[]> {
  const contents = new Map(paths.map(path => [relative(models, resolve(path)).replaceAll(sep, '/'), readFileSync(path)])), lying = new Map<string, Uint8Array>(), wrong: string[] = []
  fetchBranch('origin', BRANCH)
  const before = readStore(), fresh = [...contents].filter(([name, content]) => !before.some(one => one.name === name && sumOfFile(one) === sumOf(content))).flatMap(([name, content]) => {
    try {
      if (name.startsWith('..')) throw new Error('it does not lie in models/')
      const { one, lies } = packed(look(name, content), content)
      lying.set(fileOf(one), lies)
      return [one]
    } catch (error) {
      wrong.push(`${name}: ${(error as Error).message}.`)
      return []
    }
  }), { list, wrong: together } = listWith(before, fresh)
  if (wrong.push(...together) > 0 || fresh.length === 0) return wrong

  // All of these bring the whole engine.
  const [{ startGame }, { wordsOn }, { whoseIs }, { weigh }, { modelsIn, TABLE, tableIn }, { checkTable }] = await Promise.all([import('./game.ts'), import('./words.ts'), import('./whose.ts'), import('./onmap.ts'), import('./table.ts'), import('../../src/formats/traitstable.ts')])
  const { table, mistakes } = tableIn()
  for (const { line, text } of [...mistakes, ...checkTable(table, modelsIn(models, list))]) wrong.push(`${TABLE}, line ${line}: ${text}.`)
  startGame(game)
  for (const { name, isMan } of fresh) {
    const content = contents.get(name)!, own = name.endsWith('.glb') ? readOwnModel(content, name) : null
    if (own) wrong.push(...wordsOn(own, content, isMan ? readMen(readFileSync(join(models, 'men/movements.glb'))) : null).bad.map(text => `${name}: ${text}`))
    for (const { bytes, type } of own ? own.pictures.flatMap(picture => ('beside' in picture ? [] : [known(picture.bytes)])) : [known(content)]) {
      const whose = whoseIs(bytes, type)
      if (whose) wrong.push(`${name}: a picture of it is ${whose} of the game.`)
    }
  }
  for (const { map, towns } of weigh(game, list)) if (towns > MOST_ON_A_MAP) wrong.push(`${map}: the houses that stand there have ${(towns / MB).toFixed(1)} MB then, and ${MOST_ON_A_MAP / MB} are the most.`)
  if (wrong.length > 0) return wrong
  keepOnBranch(lying)
  writeFileSync(join(root, LIST), storeText(list))
  return []
}

function packAll(): void {
  fetchBranch('origin', BRANCH)
  const lying = new Map<string, Uint8Array>(), before = readStore(), list = before.map(was => {
    if (!was.name.endsWith('.glb')) return was
    const { one, lies } = packed({ ...was, sum: sumOfFile(was) }, contentOf(was))
    if (one.sum !== was.sum) lying.set(fileOf(one), lies)
    return one
  }), sizeOf = (list: readonly Stored[]): string => (list.reduce((sum, { size }) => sum + size, 0) / MB).toFixed(1)
  keepOnBranch(lying)
  writeFileSync(join(root, LIST), storeText(list))
  console.log(`${lying.size} models are packed now. What the list names had ${sizeOf(before)} MB, and has ${sizeOf(list)}.`)
}

/** So many go there at once, so that little is lost if it ends before its end. */
const AT_ONCE = 100
function packArmies(): void {
  fetchBranch('origin', BRANCH)
  fetchBranch('origin', 'main')
  const there = new Set((JSON.parse(textAt(`origin/${BRANCH}`, 'list.json') ?? '[]') as Kept[]).map(({ file }) => file)), missing = [...armiesIn(tipOf('main'))].filter(([file]) => !there.has(file))
  for (let i = 0; i < missing.length; i += AT_ONCE) keepOnBranch(new Map(missing.slice(i, i + AT_ONCE).map(([file, blob]) => [file, packedForm(git(['cat-file', 'blob', blob])!)])))
  console.log(`${missing.length} models of main are packed now that were not.`)
}

/** What lies there with the right sum already stays. */
function getAll(folder: string): void {
  fetchBranch('origin', BRANCH)
  let count = 0
  for (const one of readStore()) {
    const path = join(folder, one.name)
    if (existsSync(path) && sumOf(readFileSync(path)) === sumOfFile(one)) continue
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, contentOf(one))
    count++
  }
  console.log(`${count} files have come into ${folder}.`)
}

if (process.argv[1] === import.meta.filename) {
  const [command, first, ...files] = process.argv.slice(2)
  try {
    if (command === 'put' && first && files.length > 0) {
      const wrong = await putAll(first, files)
      for (const line of wrong) console.log(`WRONG: ${line}`)
      console.log(wrong.length > 0 ? 'Nothing has been put there.' : `All ${files.length} are on ${BRANCH}, and in ${LIST}.`)
      process.exit(wrong.length > 0 ? 1 : 0) // The engine would stay.
    } else if (command === 'get') getAll(resolve(first ?? models))
    else if (command === 'pack') packAll()
    else if (command === 'armies') packArmies()
    else if (command === 'tidy') keepOnBranch(new Map())
    else throw new Error('usage: node tools/models/store.ts put GAME FILE... | get [FOLDER] | pack | armies | tidy')
  } catch (error) {
    console.error(`Error: ${(error as Error).message}`)
    process.exitCode = 1
  }
}
