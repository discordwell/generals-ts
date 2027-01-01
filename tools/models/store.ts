// The store of our own models (docs/own-models.md): a branch that holds nothing else, `models-built`, one commit without a parent, each file under the sum of its content. main has the list of them, models/store.json, and pages fetch a file by its sum. So
// hundreds of houses weigh nothing in the history, in a clone's folder or in the download, and a version that is out finds its own files as long as it is out.
//
//   node tools/models/store.ts put GAME FILE...   looks at these files of models/ (check.ts, sizes, whose pictures they are), puts them onto the branch, and writes the list. GAME holds both games. Nothing is pushed when one of them is not right
//   node tools/models/store.ts get [FOLDER]       puts all that is in the list into a folder, models/ if none is named, for --models and for whoever makes more of them
//   node tools/models/store.ts tidy               takes from the branch what no version names any more that somebody may have. `put` does that too
//
// Several may put something there in the same minute, on any machine: whoever pushes says from which state of the branch he began, GitHub takes it only if that is still the one, and otherwise he begins anew with what the others have put there.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, posix, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type OwnTread, readOwnModel } from '../../src/formats/ownmodel.ts'
import { pictureSize, type PictureSize } from '../../src/formats/picturesize.ts'
import { fetchBranch, folderOf, git, keep, must, put, tipOf } from '../rust/built.ts'
import { picturesBeside } from './beside.ts'

const root = fileURLToPath(new URL('../..', import.meta.url)), models = join(root, 'models')
const BRANCH = 'models-built', FILES = 'files', LIST = 'models/store.json'

/** A file of the store, by its name below models/. What has no `replaces` is a picture, which the models of its folder share. */
export interface Stored {
  name: string
  /** SHA-256 */
  sum: string
  size: number
  /** The game's models in whose place it stands */
  replaces?: string[]
  /** The pictures beside it that it needs */
  pictures?: string[]
  isMan?: boolean
  treads?: OwnTread[]
}
export const readStore = (path = join(root, LIST)): Stored[] => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as Stored[] : [])
/** A line for each, so that two who add something do not get in each other's way. */
export const storeText = (list: readonly Stored[]): string => `[\n${[...list].sort((a, b) => (a.name < b.name ? -1 : 1)).map(one => JSON.stringify(one)).join(',\n')}\n]\n`
const fileOf = ({ name, sum }: Pick<Stored, 'name' | 'sum'>): string => `${sum}${extname(name).toLowerCase()}`
/** Where everybody can have it. Whoever hands out models of his own puts his address into package.json, with a / at its end. */
export function addressOf(one: Pick<Stored, 'name' | 'sum'>): string {
  const { models } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { models: string }
  return `${models}${FILES}/${fileOf(one)}`
}
/** The picture of this name that lies beside the model `of`. */
export function besideOf(list: readonly Stored[], of: string, picture: string): Stored {
  const name = posix.join(posix.dirname(of), picture), found = list.find(one => one.name === name)
  if (!found) throw new Error(`${of} needs ${name}, and the store has no such picture.`)
  return found
}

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
  return new Set(commits.flatMap(commit => JSON.parse(textAt(commit, LIST) ?? '[]') as Stored[]).map(fileOf))
}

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
  const about = 'Our own models that are not in the repository itself (docs/own-models.md). Each file of files/ has the SHA-256 of its content for a name; models/store.json on main says what it is (tools/models/store.ts).'
  put(BRANCH, tip, tipOf('main'), about, [[FILES, folderOf(list.map(({ file }) => lineOf.get(file)!))]], list)
}
/** What the list says of a file, as the branch has it */
function contentOf(one: Stored): Buffer {
  const content = git(['show', `origin/${BRANCH}:${FILES}/${fileOf(one)}`])
  if (!content || sumOf(content) !== one.sum) throw new Error(`The branch ${BRANCH} does not have ${one.name} as the list names it.`)
  return content
}
const sumOf = (content: Uint8Array): string => createHash('sha256').update(content).digest('hex')

// ---- What may go there

const MB = 1_000_000
/** A house in one of its states, a picture that many share, and how many points that has on a side. */
const MOST = { house: 250_000, picture: 1.5 * MB, points: 1024 }
/** The houses that stand on one map, with their pictures and in all their states */
const MOST_ON_A_MAP = 20 * MB

/** What it is, or why it cannot be one of the store. */
function look(name: string, content: Buffer): Stored {
  const one: Stored = { name, sum: sumOf(content), size: content.length }, isTown = name.startsWith('towns/'), limit = (most: number, what: string): void => {
    if (isTown && content.length > most) throw new Error(`it has ${(content.length / 1000).toFixed(0)} KB, and ${what} has ${most / 1000} at most`)
  }
  if (!/^[\w./-]+\.(glb|webp|png|jpg)$/.test(name)) throw new Error('only .glb, .webp, .png and .jpg go there, with letters, digits, - and _ in their names')
  if (!name.endsWith('.glb')) {
    limit(MOST.picture, 'a picture that houses share')
    const size = pictureSize(content)
    if (!size) throw new Error('this is no picture')
    if (size.type !== { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }[extname(name).slice(1)]) throw new Error(`inside it is ${size.type}`)
    if (isTown && Math.max(size.width, size.height) > MOST.points) throw new Error(`it has ${size.width} x ${size.height} points, and ${MOST.points} on a side are the most`)
    return one
  }
  limit(MOST.house, 'a house in one of its states')
  const model = readOwnModel(content, name), pictures = picturesBeside(model)
  return { ...one, replaces: model.replaces, ...(pictures.length && { pictures }), ...(model.carries && { isMan: true }), ...(model.treads.length && { treads: model.treads }) }
}

/** It is one, or has some in it. */
function picturesIn(content: Buffer, name: string): { bytes: Uint8Array; type: PictureSize['type'] }[] {
  const all: Uint8Array[] = name.endsWith('.glb') ? readOwnModel(content, name).pictures.flatMap(picture => ('beside' in picture ? [] : [picture.bytes])) : [content]
  return all.map(bytes => {
    const size = pictureSize(bytes)
    if (!size) throw new Error(`${name} has a picture that is no PNG, JPEG or WebP.`)
    return { bytes, type: size.type }
  })
}

/** The list with these in it, and what is wrong with it */
export function listWith(before: readonly Stored[], fresh: readonly Stored[]): { list: Stored[]; wrong: string[] } {
  const all = [...before.filter(({ name }) => !fresh.some(one => one.name === name)), ...fresh], wrong: string[] = [], needed = new Set<string>(), owner = new Map<string, string>()
  for (const { name, replaces = [], pictures = [] } of all) {
    for (const picture of pictures) {
      try {
        needed.add(besideOf(all, name, picture).name)
      } catch (error) {
        wrong.push((error as Error).message)
      }
    }
    for (const model of replaces) {
      if (owner.has(model)) wrong.push(`${name} and ${owner.get(model)} stand in the place of the same model of the game, ${model}.`)
      owner.set(model, name)
    }
  }
  for (const { name, replaces } of fresh) if (!replaces && !needed.has(name)) wrong.push(`${name}: no model names this picture.`)
  return { list: all.filter(({ name, replaces }) => replaces || needed.has(name)), wrong }
}

async function putAll(game: string, paths: readonly string[]): Promise<string[]> {
  const contents = new Map(paths.map(path => [relative(models, resolve(path)).replaceAll(sep, '/'), readFileSync(path)])), wrong: string[] = []
  fetchBranch('origin', BRANCH)
  const before = readStore(), fresh = [...contents].flatMap(([name, content]) => {
    try {
      if (name.startsWith('..')) throw new Error('it does not lie in models/')
      return [look(name, content)]
    } catch (error) {
      wrong.push(`${name}: ${(error as Error).message}.`)
      return []
    }
  }), { list, wrong: together } = listWith(before, fresh)
  if (wrong.push(...together) > 0) return wrong

  // Each as it lies there, with its pictures beside it, also those that the store has already.
  const place = mkdtempSync(join(tmpdir(), 'models-'))
  try {
    for (const one of fresh) for (const { name, sum } of [one, ...(one.pictures ?? []).map(picture => besideOf(list, one.name, picture))]) {
      const path = join(place, name)
      mkdirSync(dirname(path), { recursive: true })
      if (!existsSync(path)) writeFileSync(path, contents.get(name) ?? contentOf(before.find(one => one.sum === sum)!))
    }
    for (const { name } of fresh.filter(({ replaces }) => replaces)) {
      const { status, stdout, stderr } = spawnSync(process.execPath, [join(root, 'tools/models/check.ts'), join(place, name), game, '--words'], { cwd: root, encoding: 'utf8' })
      if (status !== 0) wrong.push(`${name}: ${(stdout.split('\n').filter(line => /WRONG|CANNOT/.test(line)).slice(0, 3).join(' ') || (stderr || stdout).trim().split('\n').at(-1)!).replaceAll(`${place}${sep}`, '')}`)
    }
  } finally {
    rmSync(place, { recursive: true, force: true })
  }
  if (wrong.length > 0) return wrong

  // Both bring the whole engine.
  const { weigh } = await import('./onmap.ts'), { whoseIs } = await import('./whose.ts')
  for (const { map, towns } of weigh(game, list)) if (towns > MOST_ON_A_MAP) wrong.push(`${map}: the houses that stand there have ${(towns / MB).toFixed(1)} MB then, and ${MOST_ON_A_MAP / MB} are the most.`)
  for (const { name } of fresh) for (const { bytes, type } of picturesIn(contents.get(name)!, name)) {
    const whose = whoseIs(bytes, type)
    if (whose) wrong.push(`${name}: a picture of it is ${whose} of the game.`)
  }
  if (wrong.length > 0) return wrong
  keepOnBranch(new Map(fresh.map(one => [fileOf(one), contents.get(one.name)!])))
  writeFileSync(join(root, LIST), storeText(list))
  return []
}

/** What lies there with the right sum already stays. */
function getAll(folder: string): void {
  fetchBranch('origin', BRANCH)
  let count = 0
  for (const one of readStore()) {
    const path = join(folder, one.name)
    if (existsSync(path) && sumOf(readFileSync(path)) === one.sum) continue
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
      console.log(wrong.length > 0 ? 'Nothing has been put there.' : `${files.length} files are on ${BRANCH}, and in ${LIST}.`)
      process.exit(wrong.length > 0 ? 1 : 0) // The engine would stay.
    } else if (command === 'get') getAll(resolve(first ?? models))
    else if (command === 'tidy') keepOnBranch(new Map())
    else throw new Error('usage: node tools/models/store.ts put GAME FILE... | get [FOLDER] | tidy')
  } catch (error) {
    console.error(`Error: ${(error as Error).message}`)
    process.exitCode = 1
  }
}
