/**
 * The absolute limit: what many computer players cost in the Rust engine, minute by minute, and whether it comes to the same everywhere. rust/limit plays them and has the words that can stand behind `--`.
 *
 *   node judge/limit.ts <folder of Zero Hour, with Generals in ZH_Generals> [--ways native,node,page] [--threads 1,8] [--again 1] [-- computers=64 map="Lantern City" minutes=5,10,20,30 steps=60 deep=1]
 *
 * `-- hackers=10000 armies=1000 seconds=10,40` measures thousands who sit and earn, and a battle beside them, in place of computers who build.
 *
 * Our own maps are laid beside the game's for it, in a folder of links. Each way plays with each number of threads, one after the other, and --again 3 does all of it three times, for a machine that has other work.
 */
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { loadavg, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals: [game, ...words] } = parseArgs({ allowPositionals: true, options: {
  ways: { type: 'string', default: 'native' }, threads: { type: 'string', default: '1,8' }, again: { type: 'string', default: '1' },
} })
if (!game) throw new Error('usage: node judge/limit.ts <folder of Zero Hour> [--ways native,node,page] [--threads 1,8] [-- NAME=VALUE...]')
const WAYS: Record<string, string> = { native: 'run', node: 'node', page: 'page' }
const root = resolve(import.meta.dirname, '..'), folder = mkdtempSync(join(tmpdir(), 'limit-'))
try {
  for (const name of readdirSync(game, { recursive: true, encoding: 'utf8' })) {
    const from = resolve(game, name)
    if (!statSync(from, { throwIfNoEntry: false })?.isFile()) continue
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    symlinkSync(from, join(folder, name))
  }
  cpSync(join(root, 'maps'), join(folder, 'Maps'), { recursive: true })
  const first = join(folder, 'ZH_Generals'), env = { ...process.env, FAST: process.env['FAST'] ?? '1', ZEROHOUR: folder, GENERALS: existsSync(first) ? first : '' }
  const sums = new Map<string, string>()
  for (let round = 1; round <= Number(values.again); round++) {
    for (const way of values.ways.split(',')) {
      for (const threads of values.threads.split(',')) {
        console.log(`\n=== ${way}, ${threads} threads; load ${loadavg()[0]!.toFixed(1)}`)
        const program = spawn(join(root, 'rust/x'), [WAYS[way]!, 'limit', ...words], { env: { ...env, THREADS: threads }, stdio: ['ignore', 'pipe', 'inherit'] })
        let said = ''
        program.stdout.setEncoding('utf8').on('data', (text: string) => {
          said += text
          process.stdout.write(text)
        })
        const status = await new Promise<number | null>(done => program.on('close', done))
        sums.set(`${way}, ${threads} threads, ${round}`, status === 0 ? said.trim().split('\n').at(-1)! : `ended with ${status}`)
      }
    }
  }
  console.log([...sums].map(([way, sum]) => `${way}: ${sum}`).join('\n'))
  const isSame = new Set(sums.values()).size === 1
  console.log(isSame ? 'All the same.' : 'NOT THE SAME')
  process.exitCode = isSame ? 0 : 1
} finally {
  rmSync(folder, { recursive: true, force: true })
}
