// The other side of an evening for many, on a machine of its own (tools/streamer.ts): the relay with the page, the program that plays the match for all (docs/hosted.md), the many who have no page (tools/crowd.ts), and one more real page that plays.
//
//   node tools/streamer/there.ts FOLDER --program FILE [--port 9400] [--people 62]
//
// FOLDER holds Zero Hour and Generals, FILE is rust/host. The port behind that of the page is for tools/streamer.ts: /come?CODE brings them all into that room, and /state says how it stands here.

import { type ChildProcess, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createServer as createSink } from 'node:net'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../../judge/ourmaps.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { serve } from '../page.ts'
import { openGame } from '../play.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' }, port: { type: 'string', default: '9400' }, people: { type: 'string', default: '62' }, out: { type: 'string', default: '.audit/streamer-there' } } })
if (!given || !values.program) throw new Error('usage: node tools/streamer/there.ts <folder of Zero Hour> --program FILE')
declare const Engine: typeof import('../../src/engine/all.ts')
const folder = withOurMaps(resolve(given)), out = resolve(values.out), port = Number(values.port), key = randomBytes(32).toString('hex'), sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'key'), key)
const log = join(out, 'log.txt'), say = (text: string): void => {
  console.log(text)
  appendFileSync(log, `${new Date().toISOString().slice(11, 19)} ${text}\n`)
}
const children: ChildProcess[] = [], said: string[] = []
function run(name: string, words: string[], env: Record<string, string> = {}): void {
  const child = spawn(words[0]!, words.slice(1), { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(child)
  for (const stream of [child.stdout!, child.stderr!]) createInterface(stream).on('line', line => {
    said.push(`[${name}] ${line.slice(0, 400)}`)
    say(said.at(-1)!)
  })
}
// With LASTING a computer leads the army of each beside him, so there is a war though nobody of the many does anything.
run('machine', [resolve(values.program), 'stand', `port=${port + 2}`, `key=${join(out, 'key')}`, `save=${join(out, 'host')}`], { ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals'), LASTING: 'yes', THREADS: '8' })
Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port + 2}`, MACHINES_KEY: key })
const { address, ticket } = await serve(port, folder)

/** One who plays with a page as everybody has, and looks at his base. */
async function comes(code: string): Promise<void> {
  const game = await openGame(folder, { width: 1024, height: 768, link: `${address}${code}#${ticket}`, words: ['-noshellmap', '-quickstart'], settings: { ...BEST, graphics: 'original' }, isCardIdle: true, isAsPlayed: true, onMessage: text => { if (!/swiftshader|GPU stall/i.test(text)) say(`[the other page] ${text.slice(0, 300)}`) } })
  for (let tries = 0; tries < 600 && !(await game.page.locator('.many').isVisible().catch(() => false)); tries++) await sleep(200)
  await sleep(2000)
  await game.ask(() => void Engine.G.TheLAN!.RequestAccept())
  say('the other page is ready')
}
const taken = (): number[] => readFileSync('/proc/stat', 'utf8').split('\n')[0]!.trim().split(/\s+/).slice(1, 9).map(Number)
createServer((request, response) => {
  const { pathname, search } = new URL(request.url!, 'http://localhost')
  if (pathname === '/come') {
    run('the others', [process.execPath, join(import.meta.dirname, '../crowd.ts'), `${address}${search.slice(1)}`, '--people', values.people, '--within', '30', '--minutes', '0', '--orders', '4', '--every', '2'])
    void comes(search.slice(1)).catch(error => say(`the other page: ${String(error).slice(0, 300)}`))
  }
  response.end(JSON.stringify({ stat: taken(), said: said.filter(line => line.startsWith('[machine]')).slice(-3) }))
}).listen(port + 1, '127.0.0.1')
// Where a stream goes: it is counted and thrown away.
createSink(line => void line.on('error', () => {}).resume()).listen(port + 3, '127.0.0.1')
console.log(`stands at ${address}`)
process.on('exit', () => children.forEach(child => child.kill('SIGKILL')))
for (const name of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(name, () => process.exit())
