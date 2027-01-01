// What is built of rust/ as WebAssembly, for whoever builds the page. rust/x wasm CRATE writes it into build/rust. Whoever has no Rust gets it from a branch that holds nothing else, and that git has fetched with the
// rest: main has the source alone. Without both the page has only what is written in TypeScript, and says so where it is built.
//
// Page and crate have to agree on what they say to each other. So a build goes by a number, a checksum over the source that settles it, and the page takes none but the one with the number of the source beside it. The
// branch keeps the builds of the last such numbers side by side, for whoever does not have the newest commit.
//
// main is some minutes ahead of its builds, since nobody who lands waits for one: a program beside builds the newest commit, whenever one has landed (docs/rust.md). Whoever takes a commit that is so young waits for it here.
// The branch `built` is the newest commit of main that has both.
//
//   node tools/rust/built.ts number CRATE FOLDER   the number of the source in this rust/
//   node tools/rust/built.ts behind [CRATE...]     behind a landing: builds what the commit here lacks, and puts it on its branch. `git config rust.builder PROGRAM`: it is built by PROGRAM FOLDER COMMAND, on
//                                                  another machine
//   node tools/rust/built.ts publish CRATE COMMIT  puts what lies in build/rust onto the branch, if it is from the source of this commit
//   node tools/rust/built.ts newest                the newest commit of origin/main for which all builds are on their branches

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
  drawpage: { branch: 'drawpage-built', files: ['drawpage.wasm'], source: null, most: 20, without: 'the crate that draws: all is drawn by the old code' },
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
function sourceOf(crate: Crate, read: (path: string) => string, isWhole = false): readonly string[] {
  const all: string[] = [crate]
  for (const each of all) for (const [, used] of read(`${each}/Cargo.toml`).matchAll(/path = "\.\.\/([^"]+)"/g)) if (!all.includes(used!)) all.push(used!)
  return !isWhole && CRATES[crate].source || all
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
const numberAt = (crate: Crate, commit: string, isWhole = false): string =>
  numberOf(must(['ls-tree', '-r', '--full-tree', commit, ...sourceOf(crate, path => must(['show', `${commit}:rust/${path}`]), isWhole).map(path => `rust/${path}`)]).split('\n').map(line => {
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
const fetchBranch = (from: string, ...branches: string[]): void =>
  void git(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', from, ...branches.map(branch => `+refs/heads/${branch}:refs/remotes/origin/${branch}`)])

/** So long after a commit of main its build is there, or none comes. */
const LATEST = 20 * 60_000, LOOK = 5_000
/** Does a build for the source here still come? Not when a later commit has one already: then it was passed over. */
const comes = (crate: Crate, number: string): boolean =>
  git(['merge-base', '--is-ancestor', 'HEAD', 'origin/main']) !== null && numberAt(crate, 'HEAD') === number && Date.now() < Number(must(['log', '-1', '--format=%ct'])) * 1000 + LATEST &&
  !listed(crate).some(each => git(['merge-base', '--is-ancestor', 'HEAD', each.commit]))

const missed = new Set<string>()
/** The files of the build that fits the source here, in the order of CRATES. Null if there is none, and then the console says so. */
export function built(crate: Crate): Uint8Array<ArrayBuffer>[] | null {
  const number = numberIn(crate)
  let files = own(crate, number) ?? kept(crate, number)
  if (!files && !missed.has(number)) {
    missed.add(number)
    // From where everybody can read it: a copy of the repository may be older than the build, or have main alone.
    const { repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }
    for (let isFirst = true; ; isFirst = false) {
      fetchBranch(repository, CRATES[crate].branch)
      files = kept(crate, number)
      // A test wants a page and does not ask for the engine: while this waits nobody gets a page either, since the server is in the same program.
      if (files || process.env.NODE_TEST_CONTEXT || !comes(crate, number)) break
      if (isFirst) console.warn(`This commit is so new that its build of ${crate} is still being made, and this waits for it: some minutes. Without waiting: git checkout built, the newest commit that has its builds.`)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, LOOK)
      fetchBranch(repository, 'main')
    }
  }
  if (!files) console.warn(`This page is without ${CRATES[crate].without}. No build fits the source in rust/ (${number}). With Rust FAST=1 rust/x wasm ${crate} makes one. Without: git fetch && git checkout built, the newest commit that has its builds (a ZIP of the repository has none, a clone does).`)
  return files?.map(file => new Uint8Array(file)) ?? null
}

/** What stands in list.json on the branch, the newest first. `source`: the number of all that the build is made of, `at`: when it was made, in seconds since 1970. */
interface Listed { number: string; commit: string; source?: string; at?: number }
const listed = (crate: Crate): Listed[] => JSON.parse(git(['show', `origin/${CRATES[crate].branch}:list.json`])?.toString() ?? '[]')
/** Whoever builds without FAST=1 has the folders of his machine in it. */
const isForAll = (file: Buffer): boolean => !/\/(home|Users)\/|\.debug_info/.test(file.toString('latin1'))

/** Puts the build of this commit's source onto the branch, before those of other numbers. It is one commit without a parent, so the repository does not grow with each. */
export function publish(crate: Crate, commit: string): void {
  const { branch, files, most } = CRATES[crate], number = numberAt(crate, commit), ref = `refs/heads/${branch}`
  fetchBranch('origin', CRATES[crate].branch)
  const tip = git(['rev-parse', '--verify', '--quiet', `origin/${branch}`])?.toString().trim() ?? '', others = listed(crate)
  const keep = (content: Uint8Array | string): string => must(['hash-object', '-w', '--stdin'], content)
  const folder = (lines: string[]): string => must(['mktree'], `${lines.join('\n')}\n`)
  const here = own(crate, number)
  if (here && !here.every(isForAll)) throw new Error(`${crate} knows a folder of the machine on which it was built. Was it built with FAST=1?`)
  const fresh = here && folder(here.map((file, at) => `100644 blob ${keep(file)}\t${files[at]}`))
  if (!fresh && !others.some(other => other.number === number)) throw new Error(`build/rust has no ${crate} from the source of ${commit}. FAST=1 rust/x wasm ${crate} makes one`)
  const list: Listed[] = [{ number, commit, source: numberAt(crate, commit, true), at: Math.floor(Date.now() / 1000) }, ...others.filter(other => other.number !== number)].slice(0, most)
  const about = `The crate ${crate} of rust/ as WebAssembly, for whoever has no Rust. Each folder has the number of the source that it fits (tools/rust/built.ts), and list.json says from which commit it is built.\nLICENSE.md and NOTICES.md hold for all.\n`
  const made = must(['commit-tree', folder([
    ...list.map((each, at) => `040000 tree ${at === 0 && fresh ? fresh : must(['rev-parse', `${tip}:${each.number}`])}\t${each.number}`),
    `100644 blob ${keep(`${JSON.stringify(list, null, 1)}\n`)}\tlist.json`, `100644 blob ${keep(about)}\tREADME.md`,
    ...['LICENSE.md', 'NOTICES.md'].map(name => `100644 blob ${must(['rev-parse', `${commit}:${name}`])}\t${name}`),
  ]), '-m', `Built from ${commit}`])
  must(['push', '--quiet', '--no-verify', `--force-with-lease=${ref}:${tip}`, 'origin', `${made}:${ref}`])
}

/** The rules of the game are no part of the number of `web`, and yet whoever has no Rust wants the newest ones: after so many seconds a build that fits is made anew. */
const OLD = 3600

/** Builds of the commit here what no build fits, or only an old one, and publishes it. */
function behind(crates: readonly Crate[]): void {
  const commit = must(['rev-parse', 'HEAD']), now = Math.floor(Date.now() / 1000)
  for (const crate of crates) {
    fetchBranch('origin', CRATES[crate].branch)
    const number = numberAt(crate, commit), there = listed(crate).find(each => each.number === number)
    if (there && (there.source === numberAt(crate, commit, true) || now - (there.at ?? 0) < OLD)) continue
    if (numberIn(crate) !== number) throw new Error(`rust/ here is not as in ${commit}`)
    const command = `FAST=1 rust/x wasm ${crate}`, builder = git(['config', '--get', 'rust.builder'])?.toString().trim()
    if (spawnSync(builder ?? 'bash', builder ? [root, command] : ['-c', command], { cwd: root, stdio: ['ignore', 2, 2] }).status !== 0) throw new Error(`${command} has failed for ${commit}`)
    publish(crate, commit)
    console.log(`${CRATES[crate].branch} has ${crate} for ${commit.slice(0, 8)} (${number})`)
  }
}

/** Not farther back than the builds that are kept. */
function newest(): string {
  const crates = Object.keys(CRATES) as Crate[], there = crates.map(crate => {
    fetchBranch('origin', CRATES[crate].branch)
    return new Set(listed(crate).map(each => each.number))
  })
  const found = must(['rev-list', '--first-parent', '-100', 'origin/main']).split('\n').find(commit => crates.every((crate, at) => there[at]!.has(numberAt(crate, commit))))
  if (!found) throw new Error('None of the last 100 commits of main has all its builds')
  return found
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...words] = process.argv.slice(2), [crate, folder] = words
  try {
    if (command === 'behind' && words.every(word => word in CRATES)) behind(words.length > 0 ? words as Crate[] : Object.keys(CRATES) as Crate[])
    else if (command === 'publish' && crate! in CRATES && folder) publish(crate as Crate, must(['rev-parse', folder]))
    else if (command === 'newest') console.log(newest())
    else if (command === 'number' && crate! in CRATES && folder) console.log(numberIn(crate as Crate, folder))
    else throw new Error('usage: node tools/rust/built.ts number CRATE FOLDER | behind [CRATE...] | publish CRATE COMMIT | newest')
  } catch (error) {
    console.error(`${(error as Error).message}.`)
    process.exitCode = 1
  }
}
