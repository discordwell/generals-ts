// The port that the program of whoever hosts opens in his router: for how long it stays open. The program itself runs here, beside an invented router.

import assert from 'node:assert/strict'
import { type ChildProcess, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { after, before, test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { build } from 'esbuild'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { ownAddresses } from '../tools/host/machine.ts'

const PORT = 18_431
const folder = mkdtempSync(join(tmpdir(), 'hostport-'))
/** The ports that the router has open. */
const open = new Set<string>()
const [house] = await ownAddresses()
const skip = house === undefined

const router = createServer(async (request, response) => {
  const asked = await text(request), action = String(request.headers.soapaction)
  const outer = /<NewExternalPort>(\d+)</.exec(asked)?.[1] ?? ''
  if (action.includes('AddPortMapping')) open.add(outer)
  if (action.includes('DeletePortMapping')) open.delete(outer)
  response.end(request.method === 'GET' ? '<service><serviceType>urn:schemas-upnp-org:service:WANIPConnection:1</serviceType><controlURL>/control</controlURL></service>' : `<NewExternalIPAddress>${[203, 0, 113, 7].join('.')}</NewExternalIPAddress>`)
})
const caller = createSocket({ type: 'udp4', reuseAddr: true })
let host: ChildProcess | null = null
const started: ChildProcess[] = []

before(async () => {
  if (!house) return
  await new Promise<void>(resolve => router.listen(0, house.address, resolve))
  caller.on('message', (_, { port, address }) => caller.send(`HTTP/1.1 200 OK\r\nLOCATION: http://${house.address}:${(router.address() as AddressInfo).port}/\r\n\r\n`, port, address))
  await new Promise<void>(resolve => caller.bind(1900, resolve))
  caller.addMembership([239, 255, 255, 250].join('.'), house.address)
  mkdirSync(join(folder, 'page'))
  writeFileSync(join(folder, 'page/index.html'), '<meta charset="utf-8">')
  await build({ entryPoints: [join(import.meta.dirname, '../tools/host/main.ts')], outfile: join(folder, 'host.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'error', define: { COMMIT: '""' } })
})
after(() => {
  for (const host of started) host.kill('SIGKILL')
  router.close()
  router.closeAllConnections()
  caller.close()
  rmSync(folder, { recursive: true, force: true })
})

/** Gives the code of its room. */
async function start(): Promise<string> {
  if (host?.exitCode === null && host.signalCode === null) await end('SIGKILL')
  host = spawn(process.execPath, [join(folder, 'host.mjs'), '--no-page', '--port', String(PORT)], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, HOME: folder } })
  started.push(host)
  for await (const piece of host.stdout!.setEncoding('utf8').iterator({ destroyOnReturn: false })) {
    const [, code] = /:\d+\/(\w+)/.exec(piece as string) ?? []
    if (code) return host.stdout!.resume(), code
  }
  throw new Error('it does not start')
}
async function end(signal: NodeJS.Signals): Promise<void> {
  const ended = once(host!, 'exit')
  host!.kill(signal)
  await ended
}
async function until(what: string, is: () => boolean): Promise<void> {
  for (const end = Date.now() + 12_000; !is(); await pause(50)) if (Date.now() > end) assert.fail(`not ${what}: ${[...open]}`)
}

test('a port that was open when the program broke off is closed at its next start, where no game goes on', { skip }, async () => {
  await start()
  host!.stdin!.write('r')
  await until('open', () => open.has(`${PORT}`))
  await end('SIGKILL')
  assert.ok(open.has(`${PORT}`))
  await start()
  await until('closed', () => open.size === 0)
  await end('SIGTERM')
})

test('a port is closed with the window also when people are in the room, and open again when they go on', { skip }, async context => {
  const code = await start()
  const players = ['a', 'b'].map(name => new Client({ connect: abreast(`ws://127.0.0.1:${PORT}/go/line`), code, token: randomBytes(16), name }))
  const timer = setInterval(() => players.forEach(player => player.step()), 10)
  context.after(() => {
    clearInterval(timer)
    for (const player of players) player.quit()
  })
  await until('in the room', () => players.every(({ room }) => room?.seats.filter(({ isHere }) => isHere).length === 2))
  host!.stdin!.write('r')
  await until('open', () => open.has(`${PORT}`))
  await pause(1500) // The window hears once a second who is there.
  await end('SIGTERM')
  assert.deepEqual([...open], [])
  assert.equal(await start(), code)
  await until('open again', () => open.has(`${PORT}`))
  await end('SIGTERM')
  assert.deepEqual([...open], [])
})
