/**
 * One game on many machines: played again on one thread and on several, with every batch from its end, as WebAssembly in Node and in a page, and as the program of an ARM. All have to come to the same sums, on the way and at the end.
 *
 *   node judge/rustways.ts <folder of Zero Hour, with Generals in ZH_Generals> <game>... [--steps 3000] [--ways 1,2,3,8,8b,node1,node4,page1,page4,arm1] [--keep DIR] [--jobs 3]
 *
 * <game> is a file that a page or a robot has kept, the settings of a battle ("US=1;M=07maps/...;S=...") or numbers of games of people who press whatever is there (`wild:1-40`, rust/line/src/wild.rs).
 * A way is so many threads natively, `b` from the end of every batch, `node` and `page` with so many, `arm` by qemu (rust/x arm). What parts says in which step. The games are kept in DIR, and beside them what was said by a way that did not come to the end.
 */
import { execFile, execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'

const run = promisify(execFile)
const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  steps: { type: 'string', default: '3000' }, ways: { type: 'string', default: '1,2,3,8,8b,node1,node4,page1,page4' }, keep: { type: 'string' }, jobs: { type: 'string', default: '3' },
} })
const [game, ...whats] = positionals
if (!game || !whats.length) throw new Error('usage: node judge/rustways.ts <folder of Zero Hour> <game file | settings | wild:1-40>... [--steps 3000] [--ways 1,2,3,8,8b,node1,node4,page1,page4,arm1]')
const x = join(import.meta.dirname, '../rust/x'), folder = values.keep ? resolve(values.keep) : mkdtempSync(join(tmpdir(), 'rustways-')), generals = resolve(game, 'ZH_Generals')
const env = { ...process.env, FAST: '1', CARGO_PROFILE_FAST_PANIC: 'unwind', ZEROHOUR: resolve(game), GENERALS: existsSync(generals) ? generals : '' }
mkdirSync(folder, { recursive: true })

interface Said { isGood: boolean; text: string }
async function say(command: string[], words: string[], more: Record<string, string> = {}): Promise<Said> {
  const [program, ...before] = command as [string, ...string[]]
  try { return { isGood: true, text: (await run(program, [...before, ...words], { env: { ...env, ...more }, maxBuffer: 1 << 28 })).stdout } } catch (error) {
    const { stdout = '', stderr = '', signal } = error as { stdout?: string; stderr?: string; signal?: string }
    return { isGood: false, text: `${stdout}\n${stderr}${signal ? `\nended by ${signal}` : ''}` }
  }
}
const lastLine = (text: string): string => text.trim().split('\n').filter(line => !/^(note:|Node\.js v|\s+at |\s*$)/.test(line)).at(-1) ?? ''

const ways = values.ways.split(',').map(way => /^(node|page|arm|)(\d+)(b?)$/.exec(way) ?? (() => { throw new Error(`${way} is no way`) })())
/** Built once, and then run from where it lies: several builds at a time would each have a folder of their own. */
const where = (...command: string[]): string => execFileSync(x, [...command, 'line', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const wasm = join(import.meta.dirname, '../tools/rust.ts'), native = [where('run')]
if (ways.some(([, kind]) => kind === 'node' || kind === 'page')) execFileSync(x, ['wasm', 'line'], { env, stdio: ['ignore', 'ignore', 'inherit'] })
const programs: Record<string, string[]> = {
  '': native, node: [process.execPath, wasm, 'node', 'line'], page: [process.execPath, wasm, 'page', 'line'],
  arm: ways.some(([, kind]) => kind === 'arm') ? [process.env.QEMU ?? 'qemu-aarch64', where('arm')] : [],
}

const games: string[] = []
for (const what of whats) {
  const wild = /^wild:([\d-]+)$/.exec(what)
  if (wild) {
    const { text } = await say(native, ['wild', wild[1]!, `steps=${values.steps}`, 'all=yes', `keep=${folder}`])
    for (const line of text.split('\n')) if (/PARTED|NOT WHOLE|STOPPED/.test(line)) console.log(line.slice(0, 300))
    const [from, to = from] = wild[1]!.split('-').map(Number) as [number, number?]
    games.push(...readdirSync(folder).filter(file => file.endsWith('.game') && Number(file.slice(0, -5)) >= from && Number(file.slice(0, -5)) <= to!).sort((a, b) => parseInt(a) - parseInt(b)).map(file => join(folder, file)))
  } else if (what.includes('M=')) {
    const file = join(folder, `battle${games.length}.game`), { isGood, text } = await say(native, ['again', what, `steps=${values.steps}`, `keep=${file}`])
    if (isGood) games.push(file)
    else console.log(`${what}: ${lastLine(text)}`)
  } else games.push(resolve(what))
}

/** WebAssembly sees the player's two folders and nothing else, so for it the games lie beside Generals: in a folder with the same files under second names. */
function besideGenerals(): string {
  const all = mkdtempSync(join(homedir(), '.cache/rustways-'))
  const link = (from: string, to: string): void => {
    mkdirSync(to, { recursive: true })
    for (const entry of readdirSync(from, { withFileTypes: true })) (entry.isDirectory() ? link : linkSync)(join(from, entry.name), join(to, entry.name))
  }
  if (env.GENERALS) link(realpathSync(env.GENERALS), all)
  mkdirSync(join(all, 'ways'))
  games.forEach((file, i) => copyFileSync(file, join(all, `ways/${i}.game`)))
  return all
}
const shared = ways.some(([, kind]) => kind === 'node' || kind === 'page') ? besideGenerals() : ''

let bad = 0
const waiting = [...games]
await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
  for (let file = waiting.shift(); file; file = waiting.shift()) {
    const answers: string[] = []
    let first: string | undefined
    for (const [way, kind, threads, fromEnd] of ways) {
      // The sum, the frame and how many things there are: what comes behind them is how long it took.
      const isShared = kind === 'node' || kind === 'page'
      const words = ['again', isShared ? `ways/${games.indexOf(file)}.game` : file, `threads=${threads}`, ...fromEnd ? ['backwards=1'] : []]
      const { isGood, text } = await say(programs[kind!]!, words, { THREADS: threads!, ...isShared && { GENERALS: shared } })
      const line = lastLine(text), sum = isGood ? /^[\da-f]{8} behind frame \d+, \d+ things/.exec(line)?.[0] : undefined
      first ??= sum
      if (!sum || sum !== first) answers.push(`${way}: ${sum ?? line.slice(0, 300)}`)
      if (!sum) writeFileSync(join(folder, `${basename(file)}.${way}.txt`), text)
    }
    if (answers.length) bad++
    console.log(`${basename(file)}: ${first ?? 'nobody has come to the end'}${answers.length ? `, BUT ${answers.join('; ')}` : `, the same in ${ways.length} ways`}`)
  }
}))
console.log(`${games.length - bad} of ${games.length} the same in all ways${bad ? `; the games lie in ${folder}` : ''}`)
if (shared) rmSync(shared, { recursive: true })
if (!values.keep && !bad) rmSync(folder, { recursive: true })
process.exit(bad ? 1 : 0)
