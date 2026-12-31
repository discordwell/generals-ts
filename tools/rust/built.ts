// What is built of rust/ as WebAssembly, for whoever builds the page. rust/x wasm CRATE writes it into build/rust. Whoever has no Rust gets it from a branch that holds nothing else, and that git has fetched with the
// rest: main has the source alone. Without both the page has only what is written in TypeScript, and says so where it is built.
//
// Page and crate have to agree on what they say to each other. So a build goes by a number, a checksum over the source that settles it, and the page takes none but the one with the number of the source beside it. The
// branch keeps the builds of the last such numbers side by side, for whoever does not have the newest commit.
//
//   node tools/rust/built.ts number CRATE FOLDER   the number of the source in this rust/
//   node tools/rust/built.ts landing               git's hook pre-push where work lands (docs/rust.md): what main is about to get is built and on its branch before. `git config rust.builder PROGRAM`: it is built
//                                                  by PROGRAM FOLDER COMMAND, on another machine

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))

interface Kind {
  branch: string
  files: readonly string[]
  /** What settles the number, below rust/. Null: all that the crate is made of. */
  source: readonly string[] | null
  /** So many builds are on the branch. */
  most: number
  without: string
}
export const CRATES = {
  /** Nobody has to think of which of its files the page depends on. */
  drawpage: { branch: 'drawpage-built', files: ['drawpage.wasm'], source: null, most: 20, without: 'the crate that draws: with ?draw=new all is drawn by the old code' },
  /** For one thread, and for several. The rules of the game change with every other commit, and the page does not see them: these are what it calls, what calls it, and the letters. */
  web: { branch: 'engine-built', files: ['web.wasm', 'web-threads.wasm'], source: ['web', 'page', 'engine', 'threads', 'draw/src/gl.rs'], most: 4, without: 'the engine in Rust: the page has the one in TypeScript alone, also with ?rust' },
} as const satisfies Record<string, Kind>
export type Crate = keyof typeof CRATES

/** Of this folder's own repository, not of one around it. */
const git = (words: string[], input?: Uint8Array | string): Buffer | null => {
  const { status, stdout } = spawnSync('git', ['-C', root, ...words], { maxBuffer: 1 << 28, timeout: 60_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CEILING_DIRECTORIES: dirname(resolve(root)) }, ...(input !== undefined && { input }) })
  return status === 0 ? stdout : null
}
const must = (words: string[], input?: Uint8Array | string): string => {
  const said = git(words, input)
  if (said === null) throw new Error(`git ${words[0]} has failed`)
  return said.toString().trim()
}

/** The crate, those it uses, and those that these use. */
function sourceOf(crate: Crate, read: (path: string) => string): readonly string[] {
  const all: string[] = [crate]
  for (const each of all) for (const [, used] of read(`${each}/Cargo.toml`).matchAll(/path = "\.\.\/([^"]+)"/g)) if (!all.includes(used!)) all.push(used!)
  return CRATES[crate].source ?? all
}
/** Of files with git's own checksums. */
const numberOf = (files: [path: string, checksum: string][]): string =>
  createHash('sha256').update(files.filter(([path]) => /(^|\/)(Cargo\.toml|src\/.+)$/.test(path)).map(file => file.join(' ')).sort().join('\n')).digest('hex').slice(0, 12)

export function numberIn(crate: Crate, folder = join(root, 'rust')): string {
  const files = sourceOf(crate, path => readFileSync(join(folder, path), 'utf8')).flatMap(path => {
    const place = join(folder, path)
    return statSync(place).isFile() ? [place] : readdirSync(place, { recursive: true, withFileTypes: true }).filter(file => file.isFile()).map(file => join(file.parentPath, file.name))
  })
  return numberOf(files.map(file => {
    const content = Buffer.from(readFileSync(file, 'latin1').replaceAll('\r\n', '\n'), 'latin1') // As git keeps it, also where it writes the ends of lines as Windows has them.
    return [relative(folder, file).replaceAll(sep, '/'), createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex')]
  }))
}
const numberAt = (crate: Crate, commit: string): string =>
  numberOf(must(['ls-tree', '-r', '--full-tree', commit, ...sourceOf(crate, path => must(['show', `${commit}:rust/${path}`])).map(path => `rust/${path}`)]).split('\n').map(line => {
    const [, checksum, path] = /^\d+ blob (\w+)\trust\/(.*)$/.exec(line)!
    return [path!, checksum!]
  }))

/** The files of this number that rust/x wasm has written here. */
function own(crate: Crate, number: string): Buffer[] | null {
  const files = CRATES[crate].files.map(name => join(root, 'build/rust', name)), numbers = files.map(file => file.replace(/wasm$/, 'number'))
  return numbers.every(file => existsSync(file) && readFileSync(file, 'utf8').trim() === number) ? files.map(file => readFileSync(file)) : null
}
function kept(crate: Crate, number: string): Buffer[] | null {
  const files = CRATES[crate].files.map(name => git(['show', `origin/${CRATES[crate].branch}:${number}/${name}`]))
  return files.every(file => file !== null) ? files : null
}
const fetchBranch = (crate: Crate, from: string): void => void git(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', from, `+refs/heads/${CRATES[crate].branch}:refs/remotes/origin/${CRATES[crate].branch}`])

const missed = new Set<string>()
/** The files of the build that fits the source here, in the order of CRATES. Null if there is none, and then the console says so. */
export function built(crate: Crate): Uint8Array<ArrayBuffer>[] | null {
  const number = numberIn(crate)
  let files = own(crate, number) ?? kept(crate, number)
  if (!files && !missed.has(number)) {
    missed.add(number)
    // From where everybody can read it: a copy of the repository may be older than the build, or have main alone.
    fetchBranch(crate, (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }).repository)
    files = kept(crate, number)
  }
  if (!files) console.warn(`This page is without ${CRATES[crate].without}. No build fits the source in rust/ (${number}). FAST=1 rust/x wasm ${crate} makes one. Without Rust: git fetch (a ZIP of the repository has none, a clone does), and rust/ as a commit of main has it.`)
  return files?.map(file => new Uint8Array(file)) ?? null
}

/** What stands in list.json on the branch, the newest first. */
interface Listed { number: string; commit: string }
const listed = (crate: Crate): Listed[] => JSON.parse(git(['show', `origin/${CRATES[crate].branch}:list.json`])?.toString() ?? '[]')
/** Whoever builds without FAST=1 has the folders of his machine in it. */
const isForAll = (file: Buffer): boolean => !/\/(home|Users)\/|\.debug_info/.test(file.toString('latin1'))

/** Puts the build of this commit's source onto the branch, before those of other numbers. It is one commit without a parent, so the repository does not grow with each. */
export function publish(crate: Crate, commit: string): void {
  const { branch, files, most } = CRATES[crate], number = numberAt(crate, commit), ref = `refs/heads/${branch}`
  fetchBranch(crate, 'origin')
  const tip = git(['rev-parse', '--verify', '--quiet', `origin/${branch}`])?.toString().trim() ?? '', others = listed(crate)
  const keep = (content: Uint8Array | string): string => must(['hash-object', '-w', '--stdin'], content)
  const folder = (lines: string[]): string => must(['mktree'], `${lines.join('\n')}\n`)
  const here = own(crate, number)
  if (here && !here.every(isForAll)) throw new Error(`${crate} knows a folder of the machine on which it was built. Was it built with FAST=1?`)
  const fresh = here && folder(here.map((file, at) => `100644 blob ${keep(file)}\t${files[at]}`))
  if (!fresh && !others.some(other => other.number === number)) throw new Error(`build/rust has no ${crate} from the source of ${commit}. FAST=1 rust/x wasm ${crate} makes one`)
  const list = [{ number, commit }, ...others.filter(other => other.number !== number)].slice(0, most)
  const about = `The crate ${crate} of rust/ as WebAssembly, for whoever has no Rust. Each folder has the number of the source that it fits (tools/rust/built.ts), and list.json says from which commit it is built.\nLICENSE.md and NOTICES.md hold for all.\n`
  const made = must(['commit-tree', folder([
    ...list.map((each, at) => `040000 tree ${at === 0 && fresh ? fresh : must(['rev-parse', `${tip}:${each.number}`])}\t${each.number}`),
    `100644 blob ${keep(`${JSON.stringify(list, null, 1)}\n`)}\tlist.json`, `100644 blob ${keep(about)}\tREADME.md`,
    ...['LICENSE.md', 'NOTICES.md'].map(name => `100644 blob ${must(['rev-parse', `${commit}:${name}`])}\t${name}`),
  ]), '-m', `Built from ${commit}`])
  must(['push', '--quiet', '--no-verify', `--force-with-lease=${ref}:${tip}`, 'origin', `${made}:${ref}`])
}

function build(crates: Crate[]): void {
  const command = crates.map(crate => `FAST=1 rust/x wasm ${crate}`).join(' && '), builder = git(['config', '--get', 'rust.builder'])?.toString().trim()
  console.error(`What ${crates.join(' and ')} and the page say to each other has changed, and no build for it is published. Now: ${command}`)
  const { status } = spawnSync(builder ?? 'bash', builder ? [root, command] : ['-c', command], { cwd: root, stdio: ['ignore', 2, 2] })
  if (status !== 0) throw new Error(`${command} has failed`)
}

/** `pushes` are the lines that git gives its hook: what is pushed, its commit, the branch there, the commit there. */
function land(pushes: string): void {
  for (const line of pushes.split('\n')) {
    const [, commit = '', branch] = line.split(' ')
    if (branch !== 'refs/heads/main' || /^0+$/.test(commit)) continue
    const isNewest = (crate: Crate): boolean => listed(crate)[0]?.number === numberAt(crate, commit)
    const late = (Object.keys(CRATES) as Crate[]).filter(crate => {
      if (!isNewest(crate)) fetchBranch(crate, 'origin')
      return !isNewest(crate)
    })
    const missing = late.filter(crate => {
      const number = numberAt(crate, commit)
      return !listed(crate).some(each => each.number === number) && !own(crate, number)?.every(isForAll)
    })
    for (const crate of missing) {
      if (numberIn(crate) !== numberAt(crate, commit)) throw new Error(`rust/ here is not as in ${commit}, so ${crate} cannot be built for it. Commit what is changed there, or put it away`)
    }
    if (missing.length > 0) build(missing)
    for (const crate of late) {
      publish(crate, commit)
      console.error(`${CRATES[crate].branch} has ${crate} for ${commit.slice(0, 8)} (${numberAt(crate, commit)})`)
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, crate, folder] = process.argv.slice(2)
  try {
    if (command === 'landing') land(readFileSync(0, 'utf8'))
    else if (command === 'number' && crate! in CRATES && folder) console.log(numberIn(crate as Crate, folder))
    else throw new Error('usage: node tools/rust/built.ts number CRATE FOLDER | landing')
  } catch (error) {
    console.error(`${command === 'landing' ? 'Not pushed. ' : ''}${(error as Error).message}.`)
    process.exitCode = 1
  }
}
