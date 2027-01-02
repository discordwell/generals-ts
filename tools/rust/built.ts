// What is built of rust/ as WebAssembly, for whoever builds the page. rust/x wasm CRATE writes it into build/rust. Whoever has no Rust gets it from a branch that holds nothing else, and that git has fetched with the
// rest: main has the source alone. Without both the page has only what is written in TypeScript, and says so where it is built.
//
// Page and crate have to agree on what they say to each other. So a build goes by a number, a checksum over the source that settles it, and the page takes none but the one with the number of the source beside it. The
// branch keeps the builds of the last such numbers side by side, for whoever does not have the newest commit.
//
// main is some minutes ahead of its builds, since nobody who lands waits for one: a program beside builds the newest commit, whenever one has landed (docs/rust.md). Whoever takes a commit that is so young waits for it here.
// The branch `built` is the newest commit of main that has both.
//
// The download is made from the branch `stable`, also a week later, when no build with its number is left, or one with newer rules. So the last commits of `stable` have their builds on a branch of their own, by commit and not by number.
//
// `FAST=1 rust/x wasm web` asks here first (take): most who call it have changed nothing in rust/, and what they would compile for minutes is on the branch already. They get it when nothing that the crate is made of has
// changed between their commit of main and the one that was built, or when the two are not far from each other: the build an hour newer at most, or three quarters of an hour older. The page has always taken such a one.
// EXACT=1 in place of that builds it from just this source: for whoever looks for what the newest commits have changed, or holds the two engines against each other.
//
//   node tools/rust/built.ts take CRATE            writes that into build/rust and says from which commit it is. Ends with 3 when there is none
//   node tools/rust/built.ts number CRATE FOLDER   the number of the source in this rust/
//   node tools/rust/built.ts publish CRATE COMMIT  puts what lies in build/rust onto the branch, if it is from the source of this commit
//   node tools/rust/built.ts stable COMMIT         puts what lies in build/rust, both crates built from just this commit, onto the branch stable-built. Then `stable` can go there
//   node tools/rust/built.ts newest                the newest commit of origin/main for which all builds are on their branches

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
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
  /**
   * For one thread, and for several. The rules of the game change with every other commit, and the page does not see them: these are what it calls, what calls it, the letters, what it hands over of a game that begins
   * (`handed.rs`), and what both have to understand of the line of settings: `start`, the number of the repairs, the names of the pro rules, and what a balance set can say. A page that wrote the repairs 5 to an engine that knew 4
   * began no game at all. Of `host` and `seen`, for a page that plays the match of its room for all: what it says to the program and hears of it, and the form of the letters, which the pages of the others read.
   */
  web: {
    branch: 'engine-built', files: ['web.wasm', 'web-threads.wasm'], most: 6,
    source: ['web', 'page', 'engine', 'threads', 'start', 'line/src/handed.rs', 'rules/src/filerepairs.rs', 'object/src/prorules.rs', 'rules/src/changes.rs', 'rules/src/ends.rs', 'draw/src/gl.rs', 'host/src/pagenet.rs', 'host/src/inpage.rs', 'host/src/disk.rs', 'host/src/ours.rs', 'host/src/form.rs', 'host/src/setup.rs', 'seen/src/bits.rs', 'seen/src/kinds.rs', 'seen/src/letter.rs', 'seen/src/row.rs', 'seen/src/words.rs'],
    without: 'the engine in Rust: the page has the one in TypeScript alone, also with ?rust',
  },
} as const satisfies Record<string, Kind>
export type Crate = keyof typeof CRATES

/** Of this folder's own repository, not of one around it. */
export const git = (words: string[], input?: Uint8Array | string, patience = 60_000): Buffer | null => {
  const { status, stdout } = spawnSync('git', ['-C', root, ...words], { maxBuffer: 1 << 28, timeout: patience, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CEILING_DIRECTORIES: dirname(resolve(root)) }, ...(input !== undefined && { input }) })
  return status === 0 ? stdout : null
}
export const must = (words: string[], input?: Uint8Array | string, patience?: number): string => {
  const said = git(words, input, patience)
  if (said === null) throw new Error(`git ${words[0]} has failed`)
  return said.toString().trim()
}

/** The crate, those it uses, and those that these use. */
function allOf(crate: Crate, read: (path: string) => string): readonly string[] {
  const all: string[] = [crate]
  for (const each of all) for (const [, used] of read(`${each}/Cargo.toml`).matchAll(/path = "\.\.\/([^"]+)"/g)) if (!all.includes(used!)) all.push(used!)
  return all
}
const sourceOf = (crate: Crate, read: (path: string) => string): readonly string[] => CRATES[crate].source ?? allOf(crate, read)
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
/** So many commits of `stable` keep their builds. */
const STABLE = 'stable-built', STABLES = 3
/** Of a commit that is or was `stable`, when rust/ here is as it was there. */
function ofStable(crate: Crate, number: string): Buffer[] | null {
  const commit = git(['rev-parse', 'HEAD'])?.toString().trim()
  const files = CRATES[crate].files.map(name => git(['show', `origin/${STABLE}:${commit}/${name}`]))
  return files.every(file => file !== null) && numberAt(crate, commit!) === number ? files : null
}
export const fetchBranch = (from: string, ...branches: string[]): void =>
  void git(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', from, ...branches.map(branch => `+refs/heads/${branch}:refs/remotes/origin/${branch}`)])

/** So long after a commit of main its build is there, or none comes. */
const LATEST = 20 * 60_000, LOOK = 5_000
/** Does a build for the source here still come? Not when a later commit has one already: then it was passed over. */
const comes = (crate: Crate, number: string): boolean =>
  git(['merge-base', '--is-ancestor', 'HEAD', 'origin/main']) !== null && numberAt(crate, 'HEAD') === number && Date.now() < Number(must(['log', '-1', '--format=%ct'])) * 1000 + LATEST &&
  !listed(crate).some(each => git(['merge-base', '--is-ancestor', 'HEAD', each.commit]))

const missed = new Set<string>(), told = new Set<string>()
/** The files of the build that fits the source here, in the order of CRATES. Null if there is none, and then the console says so. */
export function built(crate: Crate): Uint8Array<ArrayBuffer>[] | null {
  const number = numberIn(crate), taken = existsSync(takenOf(crate)) ? readFileSync(takenOf(crate), 'utf8').trim() : ''
  // rust/x has said so, but that lies in some file by now.
  if (taken.includes(':') && !told.has(crate)) console.warn(`${crate} of this page is that of ${taken}. EXACT=1 FAST=1 rust/x wasm ${crate} compiles this one.`)
  told.add(crate)
  let files = own(crate, number) ?? ofStable(crate, number) ?? kept(crate, number)
  if (!files && !missed.has(number)) {
    missed.add(number)
    // From where everybody can read it: a copy of the repository may be older than the build, or have main alone.
    const { repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }
    fetchBranch(repository, STABLE)
    for (let isFirst = true; ; isFirst = false) {
      fetchBranch(repository, CRATES[crate].branch)
      files = ofStable(crate, number) ?? kept(crate, number)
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

/** What stands in list.json on the branch, the newest first. */
interface Listed { number: string; commit: string; /** rust/ there, as git calls a folder by what is in it */ rust?: string }
/** What main has had in rust/, the newest first: each commit that changed something there, its second, and the folders and files of rust/ that it changed. So a copy without main's past can tell where it stands. */
interface Past { rust: string; commit: string; at: number; changed: string[] }
const PAST = 'past.json', PASTS = 400, NEWER = 60 * 60, OLDER = 45 * 60
function pastOf(commit: string): Past[] {
  const commits = must(['log', '--first-parent', `-${PASTS}`, '--no-renames', '--name-only', '--format=@%H %ct', commit, '--', 'rust']).split('@').slice(1).map(text => {
    const [head, ...files] = text.split('\n').filter(Boolean), [commit, at] = head!.split(' ')
    return { commit: commit!, at: Number(at), changed: [...new Set(files.map(file => file.split('/')[1]!))] }
  })
  const trees = must(['cat-file', '--batch-check=%(objectname)'], commits.map(({ commit }) => `${commit}:rust\n`).join('')).split('\n')
  return commits.map((each, at) => ({ rust: trees[at]!, ...each }))
}
/** rust/ as it lies here, with what is not committed. */
function rustHere(): string {
  const folder = mkdtempSync(join(tmpdir(), 'rust-here-')), index = join(folder, 'index')
  try {
    const own = must(['rev-parse', '--path-format=absolute', '--git-path', 'index'])
    if (existsSync(own)) copyFileSync(own, index)
    const words = { ...process.env, GIT_INDEX_FILE: index }
    for (const command of [['add', '-A', 'rust'], ['write-tree', '--prefix=rust/']]) {
      const { status, stdout } = spawnSync('git', ['-C', root, ...command], { env: words, encoding: 'utf8' })
      if (status !== 0) return ''
      if (command[0] === 'write-tree') return stdout.trim()
    }
    return ''
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
/** The commit of main whose rust/ lies here, when that is newer than all that the branch knows of. Only the names and seconds of main's commits are fetched for it. */
function newerMain(repository: string, here: string): { at: number; of: Map<string, number> } | null {
  const folder = mkdtempSync(join(tmpdir(), 'main-'))
  try {
    const run = (...words: string[]): string => spawnSync('git', ['-C', folder, ...words], { encoding: 'utf8', timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).stdout
    run('init', '--quiet', '--bare')
    run('fetch', '--quiet', '--no-tags', '--depth=200', '--filter=tree:0', repository, '+main:refs/heads/main')
    const of = new Map(run('log', '--format=%H %ct', 'main').trim().split('\n').map(line => { const [commit, at] = line.split(' '); return [commit!, Number(at)] as const }))
    const own = git(['rev-list', '--max-count=60', 'HEAD'])?.toString().trim().split('\n') ?? [], mine = own.find(commit => of.has(commit))
    return mine && git(['rev-parse', `${mine}:rust`])?.toString().trim() === here ? { at: of.get(mine)!, of } : null
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
/** That a build was not made here but taken, and from where: such a one is not handed out as this commit's own. */
const takenOf = (crate: Crate): string => join(root, 'build/rust', `${crate}.taken`)

/** For rust/x wasm: the build on the branch that is as good as one's own. Says what it does. `patience`: milliseconds for which it waits for one that is being made at this moment, about as long as it takes to compile it. */
function take(crate: Crate, patience = 240_000): boolean {
  const { repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }, { branch, files } = CRATES[crate]
  rmSync(takenOf(crate), { force: true })
  fetchBranch(repository, branch)
  const number = numberIn(crate), build = listed(crate).find(each => each.number === number), here = rustHere(), past = JSON.parse(git(['show', `origin/${branch}:${PAST}`])?.toString() ?? '[]') as Past[]
  const say = (text: string): void => console.error(`rust/x: ${text}`), mine = past.findIndex(({ rust }) => rust === here)
  const its = past.findIndex(({ rust }) => rust === build?.rust), isWhole = CRATES[crate].source === null && build // Then the number says all.
  const clock = (at: number): string => `${new Date(at * 1000).toISOString().slice(11, 16)}Z`, compiled = `${crate} is compiled. Nobody needs that who changes nothing in rust/: git rebase origin/built, and the page takes the build by itself`
  let about = ''
  const newer = past.length > 0 && !isWhole && (mine < 0 || !build) ? newerMain(repository, here) : null
  if (newer && !build && patience > 0 && Date.now() / 1000 - newer.at < LATEST / 1000) {
    say(`rust/ here is main's of ${clock(newer.at)}, whose ${crate} is being built for all at this moment: this waits for it`)
    for (const end = Date.now() + patience; Date.now() < end && !listed(crate).some(each => each.number === number); fetchBranch(repository, branch)) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2 * LOOK)
    return take(crate, 0)
  }
  if (!isWhole && mine < 0) {
    const at = build && newer?.of.get(build.commit)
    if (!newer || at === undefined || newer.at - at > OLDER) {
      if (past.length > 0) say(newer ? `rust/ here is main's of ${clock(newer.at)}, and no build near it fits: ${compiled}` : `rust/ here is not main's, so ${crate} is compiled`)
      return false
    }
    about = `: what came into rust/ from ${clock(at)} to ${clock(newer.at)} is not in it yet`
  } else if (!isWhole) {
    const among = new Set(allOf(crate, path => readFileSync(join(root, 'rust', path), 'utf8'))), isNewer = its <= mine
    const changed = its < 0 ? [] : past.slice(Math.min(its, mine), Math.max(its, mine)).filter(({ changed }) => changed.some(each => among.has(each) || /^(Cargo\.toml|rust-toolchain\.toml|\.cargo)$/.test(each)))
    if (its < 0 || (changed.length > 0 && Math.abs(past[its]!.at - past[mine]!.at) > (isNewer ? NEWER : OLDER))) {
      say(`rust/ here is main's of ${clock(past[mine]!.at)}, and ${its < 0 ? 'no build fits it' : `the build is of ${clock(past[its]!.at)}`}: ${compiled}`)
      return false
    }
    if (changed.length > 0) about = `: ${changed.length} commits to its rules are ${isNewer ? 'in it that are newer than yours' : 'not in it yet'}`
  }
  const made = kept(crate, number)
  if (!made) return false
  mkdirSync(join(root, 'build/rust'), { recursive: true })
  for (const [at, name] of files.entries()) {
    writeFileSync(join(root, 'build/rust', name), made[at]!)
    writeFileSync(join(root, 'build/rust', name.replace(/wasm$/, 'number')), `${number}\n`)
  }
  const from = (past[its]?.commit ?? build!.commit).slice(0, 9)
  writeFileSync(takenOf(crate), `main at ${from}${about}\n`)
  say(`${crate} is built already, from main at ${from}${about}. Your own: EXACT=1`)
  return true
}
const listed = (crate: Crate): Listed[] => JSON.parse(git(['show', `origin/${CRATES[crate].branch}:list.json`])?.toString() ?? '[]')
/** Whoever builds without FAST=1 has the folders of his machine in it. */
const isForAll = (file: Buffer): boolean => !/\/(home|Users)\/|\.debug_info/.test(file.toString('latin1'))

export const keep = (content: Uint8Array | string): string => must(['hash-object', '-w', '--stdin'], content)
export const folderOf = (lines: string[]): string => must(['mktree'], `${lines.join('\n')}\n`)
/** What rust/x wasm has written here for this number, to be handed out. */
function ownForAll(crate: Crate, number: string): Buffer[] | null {
  if (existsSync(takenOf(crate))) throw new Error(`${crate} in build/rust was taken from the branch and not built here. EXACT=1 FAST=1 rust/x wasm ${crate} builds it`)
  const here = own(crate, number)
  if (here && !here.every(isForAll)) throw new Error(`${crate} knows a folder of the machine on which it was built. Was it built with FAST=1?`)
  return here
}
const linesOf = (crate: Crate, files: Buffer[]): string[] => files.map((file, at) => `100644 blob ${keep(file)}\t${CRATES[crate].files[at]}`)
export const tipOf = (branch: string): string => git(['rev-parse', '--verify', '--quiet', `origin/${branch}`])?.toString().trim() ?? ''
/** These folders are all that the branch has from now on. It is one commit without a parent, so the repository does not grow with each. */
export function put(branch: string, tip: string, commit: string, about: string, folders: [name: string, tree: string][], list: unknown, more: [name: string, content: string][] = []): void {
  const made = must(['commit-tree', folderOf([
    ...folders.map(([name, tree]) => `040000 tree ${tree}\t${name}`),
    ...more.map(([name, content]) => `100644 blob ${keep(content)}\t${name}`),
    `100644 blob ${keep(`${JSON.stringify(list, null, 1)}\n`)}\tlist.json`, `100644 blob ${keep(`${about}\nLICENSE.md and NOTICES.md hold for all.\n`)}\tREADME.md`,
    ...['LICENSE.md', 'NOTICES.md'].map(name => `100644 blob ${must(['rev-parse', `${commit}:${name}`])}\t${name}`),
  ]), '-m', `Built from ${commit}`]), ref = `refs/heads/${branch}`
  must(['push', '--quiet', '--no-verify', `--force-with-lease=${ref}:${tip}`, 'origin', `${made}:${ref}`], undefined, 600_000) // Many models are many megabytes.
}

/** Puts the build of this commit's source onto the branch, before those of other numbers. */
function publish(crate: Crate, commit: string): void {
  const { branch, most } = CRATES[crate], number = numberAt(crate, commit)
  fetchBranch('origin', branch)
  const tip = tipOf(branch), others = listed(crate), here = ownForAll(crate, number), fresh = here && folderOf(linesOf(crate, here))
  if (!fresh && !others.some(other => other.number === number)) throw new Error(`build/rust has no ${crate} from the source of ${commit}. FAST=1 rust/x wasm ${crate} makes one`)
  const source = fresh ? must(['rev-parse', `${commit}:rust`]) : others.find(other => other.number === number)?.rust, list: Listed[] = [{ number, commit, ...(source && { rust: source }) }, ...others.filter(other => other.number !== number)].slice(0, most)
  const about = `The crate ${crate} of rust/ as WebAssembly, for whoever has no Rust. Each folder has the number of the source that it fits (tools/rust/built.ts), and list.json says from which commit it is built.`
  put(branch, tip, commit, about, list.map((each, at) => [each.number, at === 0 && fresh ? fresh : must(['rev-parse', `${tip}:${each.number}`])]), list, [[PAST, `${JSON.stringify(pastOf(commit))}\n`]])
}

function publishStable(commit: string): void {
  fetchBranch('origin', STABLE)
  const tip = tipOf(STABLE), before = JSON.parse(git(['show', `origin/${STABLE}:list.json`])?.toString() ?? '[]') as string[]
  const lines = (Object.keys(CRATES) as Crate[]).flatMap(crate => {
    const here = ownForAll(crate, numberAt(crate, commit))
    if (!here) throw new Error(`build/rust has no ${crate} from the source of ${commit}. FAST=1 rust/x wasm ${crate} makes one`)
    return linesOf(crate, here)
  })
  const list = [commit, ...before.filter(other => other !== commit)].slice(0, STABLES)
  put(STABLE, tip, commit, 'The crates of rust/ as WebAssembly for the last commits of the branch stable, each built from just that commit (tools/rust/built.ts).', list.map((each, at) => [each, at === 0 ? folderOf(lines) : must(['rev-parse', `${tip}:${each}`])]), list)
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
    if (command === 'take' && crate! in CRATES) process.exitCode = take(crate as Crate) ? 0 : 3
    else if (command === 'publish' && crate! in CRATES && folder) publish(crate as Crate, must(['rev-parse', folder]))
    else if (command === 'stable' && crate) publishStable(must(['rev-parse', crate]))
    else if (command === 'newest') console.log(newest())
    else if (command === 'number' && crate! in CRATES && folder) console.log(numberIn(crate as Crate, folder))
    else throw new Error('usage: node tools/rust/built.ts take CRATE | number CRATE FOLDER | publish CRATE COMMIT | stable COMMIT | newest')
  } catch (error) {
    console.error(`${(error as Error).message}.`)
    process.exitCode = 1
  }
}
