// The download for whoever wants to host games: the page and the rooms in one small folder, with a start file for each system. It lies on the branch `download`, which GitHub hands out as a ZIP.
//
//   node tools/host.ts build      checks this commit (types, tests, two invented players in a room of the built program), and writes build/host. --unchecked: only builds
//   node tools/host.ts publish    puts build/host onto the branch, in place of what was there. It has to be built from a commit of main, and checked

import { build } from 'esbuild'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { origin, type Origin, writeDist } from './page.ts'
import { tryPage } from './relay/trial.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const folder = join(root, 'build/host')
/** The commit from which the folder was built, when it has passed. */
const CHECKED = join(root, 'build/host-checked')
const BRANCH = 'download'

function run(program: string, words: string[], more: { env?: NodeJS.ProcessEnv; isShown?: boolean } = {}): string {
  const { status, stdout, error } = spawnSync(program, words, { cwd: root, encoding: 'utf8', env: { ...process.env, ...more.env }, stdio: ['ignore', more.isShown ? 'inherit' : 'pipe', 'inherit'] })
  if (status !== 0) throw error ?? new Error(`${program} ${words.join(' ')} has failed`)
  return (stdout ?? '').trim()
}
const git = (...words: string[]): string => run('git', words)

async function write(from: Origin): Promise<void> {
  const { commit, source } = from
  const program = join(folder, 'program')
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(program, { recursive: true })
  await writeDist(join(program, 'page'), true, from)
  await build({
    entryPoints: [join(root, 'tools/host/main.ts')], outfile: join(program, 'host.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node22', minify: true, legalComments: 'none', logLevel: 'warning',
    define: { COMMIT: JSON.stringify(commit) }, banner: { js: `// generals-ts, ${source}. GNU General Public License v3 with additional terms, without warranty: LICENSE.md` },
  })
  const text = (name: string): string => readFileSync(join(root, 'tools/host', name), 'utf8')
  // cmd.exe loses its place in a file without the line ends of Windows.
  writeFileSync(join(folder, 'host.cmd'), text('host.cmd').replaceAll('\n', '\r\n'))
  for (const name of ['host.sh', 'host.command']) {
    writeFileSync(join(folder, name), text(name))
    chmodSync(join(folder, name), 0o755)
  }
  writeFileSync(join(folder, 'README.md'), text('README.md').replace('%SOURCE%', source))
  writeFileSync(join(folder, '.gitattributes'), '* -text\n')
  for (const name of ['LICENSE.md', 'NOTICES.md']) cpSync(join(root, name), join(folder, name))
}

/** Starts it as a player does. The worker's script runs in this process at the end, so this comes last. */
async function tryOut(): Promise<void> {
  const child = spawn('sh', [join(folder, 'host.sh'), '--no-page', '--port', '18080'], { stdio: ['pipe', 'pipe', 'inherit'] })
  process.on('exit', () => child.kill())
  for await (const line of createInterface(child.stdout)) {
    const [link] = /http:\S+/.exec(line) ?? []
    if (link) return tryPage(link, join(folder, 'program/page'))
  }
  throw new Error('it does not start')
}

function publish(): void {
  const commit = existsSync(CHECKED) ? readFileSync(CHECKED, 'utf8') : ''
  if (commit === '' || !existsSync(folder)) throw new Error('node tools/host.ts build comes first')
  git('fetch', '--quiet', 'origin', 'main')
  git('merge-base', '--is-ancestor', commit, 'FETCH_HEAD')
  const index = join(tmpdir(), `host-${process.pid}`)
  const into = (...words: string[]): string => run('git', [`--work-tree=${folder}`, ...words], { env: { GIT_INDEX_FILE: index } })
  into('add', '--all', '--force', '.')
  const tree = into('write-tree')
  rmSync(index)
  // Without a parent, so that the repository does not grow.
  const made = git('commit-tree', tree, '-m', `Built from ${commit}`)
  git('push', '--force', 'origin', `${made}:refs/heads/${BRANCH}`)
  console.log(`${BRANCH}: ${commit}`)
}

const [command, option] = process.argv.slice(2)
if (command === 'build') {
  rmSync(CHECKED, { force: true })
  const isChecked = option !== '--unchecked'
  const from = origin(isChecked)
  if (isChecked) {
    if (!/^[0-9a-f]{40}$/.test(from.commit)) throw new Error('What is not committed has no source that the page could name.')
    run('npx', ['tsc', '--noEmit'], { isShown: true })
    run('pnpm', ['test'], { isShown: true })
  }
  await write(from)
  await tryOut()
  if (isChecked) writeFileSync(CHECKED, from.commit)
  process.exit()
} else if (command === 'publish') publish()
else throw new Error('usage: node tools/host.ts build [--unchecked] | publish')
