/**
 * The computer of a player plays the match for all (docs/hosted.md, "The computer of a player"): the program of rust/host as WebAssembly with the relay's end of it, each page of the room as a program of its own in Node, and guests that rust/host makes. The one that plays is killed or
 * goes, and another one has to go on.
 *
 *   node judge/pagehost.ts <folder of Zero Hour, with Generals in ZH_Generals> [--people 2] [--computers 0] [--pages 2] [--seconds 90] [--kill 40,70] [--goes 60] [--map Meridian] [--threads 2]
 *
 * --pages 3     so many pages of the room can play
 * --kill 40     in these seconds the program of the page that plays is killed, as when somebody closes his tab
 * --goes 60     in these it says goodbye
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { setFlagsFromString } from 'node:v8'
import { HostMachine } from '../src/host/machine.ts'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { fromMachine, type FromMachine, settingsOf, toMachine } from '../src/net/machines.ts'
import { Pages } from '../tools/relay/pages.ts'
import { WebSocketLine } from '../tools/relay/websocket.ts'
import { aroundInNode } from '../tools/rust/node-host.ts'
import { withOurMaps } from './ourmaps.ts'

const root = resolve(import.meta.dirname, '..'), CODE = 'abcd', NAME = `${CODE}-1`, now = (): number => performance.now()
if (process.argv[2] === 'page') {
  setFlagsFromString('--no-wasm-loop-unrolling')
  const [, , , address, token, folder, threads, number] = process.argv as string[], folders = [folder!, join(folder!, 'ZH_Generals')].filter(existsSync), say = (what: string): void => console.log(`[page ${number}] ${what}`)
  const module = new WebAssembly.Module(readFileSync(join(root, 'build/rust/hostpage-threads.wasm')))
  const machine = new HostMachine(aroundInNode(address!, module, folders, Number(threads), say), { code: CODE, token: new Uint8Array(Buffer.from(token!, 'hex')), threads: Number(threads) })
  process.on('message', () => machine.close())
} else await judge()

async function judge(): Promise<void> {
  const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
    people: { type: 'string', default: '2' }, computers: { type: 'string', default: '0' }, pages: { type: 'string', default: '2' }, seconds: { type: 'string', default: '90' }, kill: { type: 'string', default: '' }, goes: { type: 'string', default: '' },
    map: { type: 'string', default: 'meridian' }, threads: { type: 'string', default: '2' }, level: { type: 'string', default: 'medium' }, orders: { type: 'string', default: '300' },
  } })
  if (!given) throw new Error('usage: node judge/pagehost.ts <folder of Zero Hour>, see the head of this file')
  const folder = withOurMaps(given), people = Number(values.people), computers = Number(values.computers), sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
  const times = (text: string): number[] => text.split(',').filter(Boolean).map(Number), children: ChildProcess[] = []
  process.on('exit', () => children.forEach(child => child.kill('SIGKILL')))
  const env = { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals') }
  const program = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).stdout.trim().split('\n').at(-1)!

  let said: FromMachine | null = null, saidAt = 0
  const pages = new Pages(code => code === CODE), match = pages.match(CODE, [], {
    said(bytes) {
      const what = fromBytes(fromMachine, bytes)
      if (what.kind === 'cannot') throw new Error('it cannot play it')
      if (what.kind === 'state') [said, saidAt] = [what, now()]
    },
    gone() { said = null },
  })
  const server = createServer()
  server.on('upgrade', (request, socket, head) => {
    const [, kind, name] = /^\/(host|play)\/(?:abcd-1\/)?([0-9a-f]{33})$/.exec(request.url!) ?? []
    if (kind === 'host') pages.comes(new WebSocketLine(request, socket as never, head, 1 << 24, now()))
    else if (kind === 'play') match.lead(socket as never, null, request, head, name)
    else socket.destroy()
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo, of = new Map<string, { child: ChildProcess; number: number }>()
  for (let number = 0; number < Number(values.pages); ++number) {
    const token = randomBytes(16).toString('hex'), child = spawn(process.execPath, [import.meta.filename, 'page', `ws://127.0.0.1:${port}`, token, folder, values.threads, String(number)], { env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
    children.push(child)
    of.set(token, { child, number })
  }
  while (pages.of(CODE).length < of.size) await sleep(50)

  const tickets = Array.from({ length: people }, () => new Uint8Array(randomBytes(16)))
  const seats = Array.from({ length: people + computers }, (_, slot) => ({ place: slot, kind: slot < people ? 'player' : 'computer', name: '', values: new Map([['level', values.level]]) })) as unknown as Parameters<typeof settingsOf>[0]['seats']
  const room = new Map([['map', `maps\\${values.map}\\${values.map}.map`], ['cash', '10000'], ['rules', '1']])
  const beganAt = now()
  match.say(toBytes(toMachine, { kind: 'begin', absent: [], setup: {
    name: NAME, number: 1, settings: settingsOf({ seats, values: room }, 77), steps: 60, patience: 20, strength: 1, watchDelay: 0, gathering: 60, host: tickets[0]!, map: new Uint8Array(0), seats: tickets.map((ticket, slot) => ({ ticket, slot, name: `N${slot}` })),
  } }))
  const place = join(root, 'build/pagehost')
  mkdirSync(place, { recursive: true })
  writeFileSync(join(place, 'tickets'), tickets.map((ticket, slot) => `ticket ${slot} ${Buffer.from(ticket).toString('hex')}\n`).join(''))
  const guests = spawn(program, ['guests', `at=127.0.0.1:${port}/${NAME}`, `tickets=${join(place, 'tickets')}`, `seconds=${values.seconds}`, `orders=${values.orders}`], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  children.push(guests)
  let told = ''
  guests.stdout.setEncoding('utf8').on('data', (more: string) => { told += more })
  const stands = (): Extract<FromMachine, { kind: 'state' }> | null => (said?.kind === 'state' && said.match === NAME && now() - saidAt < 2500 ? said : null)
  while ((stands()?.seconds ?? 0) < 1) {
    if (now() - beganAt > 90_000) throw new Error('the match does not begin')
    await sleep(20)
  }
  console.log(`the match goes ${((now() - beganAt) / 1000).toFixed(1)} s after the word of the relay`)
  const does = [...times(values.kill).map(at => ({ at, isKilled: true })), ...times(values.goes).map(at => ({ at, isKilled: false }))].sort((a, b) => a.at - b.at)
  for (const { at, isKilled } of does) {
    while ((stands()?.seconds ?? 0) < at) await sleep(20)
    const { page } = match, { child, number } = of.get(page!.token)!, before = stands()!.seconds
    console.log(`second ${before}: page ${number} ${isKilled ? 'is killed' : 'says goodbye'}; ${Math.round(match.size / 1000)} kB lie at the relay`)
    const from = now()
    if (isKilled) child.kill('SIGKILL')
    else child.send('goes')
    while (match.page === page) await sleep(5)
    const next = now()
    while ((stands()?.seconds ?? 0) < before) await sleep(5)
    console.log(`  another one has it after ${Math.round(next - from)} ms, and it is as far again after ${Math.round(now() - from)} ms`)
  }
  await new Promise(done => guests.once('exit', done))
  console.log(told.trim())
  console.log(`at the end: second ${stands()?.seconds}, here ${stands()?.here}, ${Math.round(match.size / 1000)} kB at the relay`)
  process.exit(0)
}
