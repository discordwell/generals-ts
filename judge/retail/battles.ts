/**
 * Battles of computer players and missions, which no recording of people shows: does the engine, in the copy of judge/retail/arithmetic.ts, calculate them as the program that was sold? TheSuperHackers' build for Visual C++ plays each
 * and judge/retail/words.ts compares every hundredth checksum, word by word.
 *
 *   node judge/retail/battles.ts <folder of Zero Hour, with Generals in ZH_Generals> --program <folder with generalszh.exe> [--missions] [--battles 0-185] [--last 9000] [--jobs 4] [--keep <folder>]
 *
 * The numbers are those of judge/battles.ts. With --missions 0 to 145 are all missions while nobody plays, 146 to 291 the same with somebody who gives orders by chance. --keep has the recordings there afterwards: none of them goes into the repository.
 */
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { copyEngine } from './arithmetic.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' }, missions: { type: 'boolean', default: false }, battles: { type: 'string' }, last: { type: 'string', default: '9000' }, jobs: { type: 'string' }, keep: { type: 'string' } } })
if (!positionals[0] || !values.program) throw new Error('usage: node judge/retail/battles.ts <folder of Zero Hour> --program <folder with generalszh.exe> [--missions] [--battles 0-185] [--last 9000] [--jobs 4]')
const game = resolve(positionals[0]), program = resolve(values.program), { last } = values

const work = mkdtempSync(join(tmpdir(), 'battles-')), recordings = join(work, 'recordings'), copy = join(work, 'engine')
process.on('exit', () => rmSync(work, { recursive: true, force: true }))
mkdirSync(recordings)
copyEngine(copy)

const battles = (...what: string[]): string => execFileSync(process.execPath, [join(import.meta.dirname, '../battles.ts'), join(work, 'results'), '--game', game, '--program', join(program, 'generalszh.exe'), '--libraries', work,
  '--battles', values.battles ?? (values.missions ? '0-291' : '0-185'), ...values.missions ? ['--missions'] : [], '--last', last, ...what], { encoding: 'utf8', maxBuffer: 2 ** 26 })
const all = [...battles('--list').matchAll(/^(\d+): map \d+ \((.*?)\), (?:orders (\d+))?/gm)].map(([, number, begin, orders]) => ({ number: number!, begin: begin!, orders: Number(orders ?? 0) }))
if (!values.missions) battles('--recordings', recordings)

const run = promisify(execFile), node = async (...args: string[]): Promise<string> => (await run(process.execPath, args, { maxBuffer: 2 ** 26 })).stdout
async function play({ number, begin, orders }: typeof all[number]): Promise<string> {
  const recording = join(recordings, `${number}.rep`), given = join(recordings, `${number}.orders`)
  if (orders) await node(join(copy, 'judge/orders.ts'), game, given, begin.replace(/^mission /, ''), '--mission', '--seed', number, '--last', last, '--pace', '0.3')
  if (values.missions) await node(join(copy, 'judge/port.ts'), game, '--start', begin, '--last', last, '--record', recording, ...orders ? ['--orders', given] : [])
  return await node(join(import.meta.dirname, 'words.ts'), game, recording, '100', last, '--program', program, '--hundredth', '--copy', copy)
}

let same = 0
const queue = all.values()
async function lane(): Promise<void> {
  for (const battle of queue) {
    const said = await play(battle).catch((error: Error & { stdout?: string; stderr?: string }) => /^differs /m.test(error.stdout ?? '') ? error.stdout! : `FAILED, ${error.stderr?.split('\n').find(line => /Error/.test(line)) ?? error.message}`)
    if (/^all \d+ /m.test(said)) ++same
    console.log(`${values.missions ? 'mission' : 'battle'} ${battle.number}: ${said.trimEnd()}`)
  }
}
await Promise.all(Array.from({ length: Number(values.jobs ?? Math.max(1, availableParallelism() >> 2)) }, lane))
console.log(`${same} of ${all.length} are the same`)
if (values.keep) cpSync(recordings, resolve(values.keep), { recursive: true })
if (same < all.length) process.exitCode = 1
