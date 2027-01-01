// A page that somebody else has built, for a relay on a machine that has nothing to spare. A worker builds the page of a commit and tries it; what the commit itself does not have of it lies on the branch `page-built`, 8 to 10 MB, and a relay
// puts the two together. That takes some seconds and 150 MB, and to build it takes more than a minute and 800 MB.
//
// The branch is one commit without a parent, so the repository does not grow with each page. In it: list.json with the commits whose pages are there, and for each a folder with files.json, a list of all files of the page with their checksums.
// list.json has the checksum of that list. All of it comes from the repository from which the commit itself has come, and nothing is taken that has another checksum.
//
//   node tools/relay/ready.ts wanted                   the branches that are followed whose commit has no page yet, each with that commit
//   node tools/relay/ready.ts make FOLDER              writes there what has to be on page-built, of the page that `node tools/relay/version.ts build` has built here
//   node tools/relay/ready.ts publish BRANCH COMMIT FOLDER   puts that there as a page for whoever follows BRANCH, beside the last ones
//   node tools/relay/ready.ts take COMMIT              makes the page of this commit, which is checked out here, as if it had been built here

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync } from 'node:zlib'
import { fetchBranch, folderOf, keep, must, put, tipOf as tipHere } from '../rust/built.ts'
import { packFiles } from './packed.ts'

const BRANCH = 'page-built', LIST = 'list.json', FILES = 'files.json'
/** Relays follow these. So many pages of each stay: whoever asks may still have heard of the one before. */
const FOLLOWED = ['stable', 'built'], MOST = 2
const root = fileURLToPath(new URL('../..', import.meta.url)), dist = join(root, 'dist')

/** `branch`: for whoever follows that one. `sum` is the checksum of its list of files. */
export interface Ready { commit: string; branch: string; sum: string }
/** `from`: the commit has the same file there. Otherwise it lies on the branch, under its name or packed. */
interface File { name: string; sum: string; from?: string }

const sumOf = (content: Uint8Array): string => createHash('sha256').update(content).digest('hex')
function git(folder: string, ...words: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', ['-C', folder, ...words], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 300_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  if (status !== 0) throw new Error(`git ${words[0]}: ${stderr.trim() || 'it takes too long'}`)
  return stdout.trim()
}
const tipOf = (branch: string): string => /^[0-9a-f]{40}/.exec(git(root, 'ls-remote', 'origin', `refs/heads/${branch}`))?.[0] ?? ''

/** `work` gets a folder with the newest state of the branch, in which the files come only when they are asked for. It is a repository of its own, so that what is not needed any more stays in none. Null: there is no such branch. */
function withBranch<T>(work: (folder: string) => T): T | null {
  if (!tipOf(BRANCH)) return null
  const folder = mkdtempSync(join(tmpdir(), 'page-built-'))
  try {
    git(folder, 'clone', '--quiet', '--no-checkout', '--depth=1', '--filter=blob:none', '--single-branch', '--no-tags', `--branch=${BRANCH}`, git(root, 'remote', 'get-url', 'origin'), '.')
    return work(folder)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
const listIn = (folder: string): Ready[] => JSON.parse(git(folder, 'show', `HEAD:${LIST}`)) as Ready[]

/** Null where nobody builds any, as in a copy of this repository. */
export const readyPages = (): Ready[] | null => withBranch(listIn)

/** The page of this commit, whose files lie here. */
async function take(commit: string): Promise<void> {
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(dist)
  withBranch(folder => {
    const ready = listIn(folder).find(ready => ready.commit === commit)
    if (!ready) throw new Error(`The branch ${BRANCH} has no page of ${commit}`)
    git(folder, 'checkout', '--quiet', 'HEAD', '--', commit)
    const list = readFileSync(join(folder, commit, FILES))
    if (sumOf(list) !== ready.sum) throw new Error(`The list of files of ${commit} has another checksum than ${LIST} says`)
    for (const { name, sum, from } of JSON.parse(list.toString()) as File[]) {
      const path = join(dist, name), made = join(folder, commit, name), packed = `${made}.br`
      if (from !== undefined) copyFileSync(join(root, from), path)
      else if (existsSync(packed)) {
        copyFileSync(packed, `${path}.br`)
        writeFileSync(path, brotliDecompressSync(readFileSync(packed)))
      } else copyFileSync(made, path)
      if (sumOf(readFileSync(path)) !== sum) throw new Error(`${name} has another checksum than the page that was built`)
    }
  })
  await packFiles(dist)
}

function make(folder: string): void {
  const commit = git(root, 'rev-parse', 'HEAD')
  if (!readFileSync(join(dist, 'index.html'), 'utf8').includes(commit)) throw new Error(`The page in dist is not that of ${commit}`)
  // A page is built without them too when theirs is not there yet, and only a console says so.
  for (const program of ['engine', 'threads', 'drawing']) if (!readdirSync(dist).some(name => name.startsWith(`${program}-`) && name.endsWith('.wasm'))) throw new Error(`The page is without ${program}.wasm, of which there was no build`)
  const own = new Map(git(root, 'ls-tree', '-r', '--full-tree', '-z', commit).split('\0').filter(Boolean).map(line => {
    const [, blob, path] = /^\d+ \w+ (\w+)\t(.*)$/.exec(line)!
    return [blob!, path!]
  }))
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  const files = readdirSync(dist).filter(name => !/\.(br|gz)$/.test(name)).sort().map((name): File => {
    const path = join(dist, name), content = readFileSync(path), sum = sumOf(content)
    const from = own.get(createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex'))
    if (from === undefined) {
      const end = existsSync(`${path}.br`) ? '.br' : ''
      copyFileSync(path + end, join(folder, name + end))
    }
    return { name, sum, ...(from !== undefined && { from }) }
  })
  writeFileSync(join(folder, FILES), `${JSON.stringify(files, null, 1)}\n`)
}

function publish(branch: string, commit: string, folder: string): void {
  fetchBranch('origin', BRANCH)
  const tip = tipHere(BRANCH), before = tip ? JSON.parse(must(['show', `${tip}:${LIST}`])) as Ready[] : []
  const made = folderOf(readdirSync(folder).map(name => `100644 blob ${keep(readFileSync(join(folder, name)))}\t${name}`))
  const sum = sumOf(readFileSync(join(folder, FILES)))
  const all = [{ commit, branch, sum }, ...before.filter(ready => ready.commit !== commit || ready.branch !== branch).map(ready => (ready.commit === commit ? { ...ready, sum } : ready))]
  const list = FOLLOWED.flatMap(branch => all.filter(ready => ready.branch === branch).slice(0, MOST)), trees = new Map(list.map(ready => [ready.commit, ready.commit === commit ? made : must(['rev-parse', `${tip}:${ready.commit}`])]))
  put(BRANCH, tip, commit, 'The page of a relay (docs/relay.md), built elsewhere. Each folder has what the commit of that name does not have itself (tools/relay/ready.ts).', [...trees], list)
}

if (process.argv[1] === import.meta.filename) {
  const [command, ...words] = process.argv.slice(2), [first, commit, folder] = words
  try {
    if (command === 'wanted') {
      const ready = readyPages() ?? []
      for (const branch of FOLLOWED) {
        const tip = tipOf(branch)
        if (tip && !ready.some(ready => ready.commit === tip && ready.branch === branch)) console.log(branch, tip)
      }
    } else if (command === 'make' && first) make(first)
    else if (command === 'publish' && FOLLOWED.includes(first!) && folder) publish(first!, commit!, folder)
    else if (command === 'take' && first) await take(first)
    else throw new Error('usage: node tools/relay/ready.ts wanted | make FOLDER | publish BRANCH COMMIT FOLDER | take COMMIT')
  } catch (error) {
    console.error(`Error: ${(error as Error).message}`)
    process.exitCode = 1
  }
}
