// The program of whoever hosts as it runs, beside an invented router: for how long its port stays open, and what its window shows.

import assert from 'node:assert/strict'
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

let window = ''
/** Gives the code of its room. `isSeen`: in a real window. */
async function start(isSeen = false): Promise<string> {
  if (host?.exitCode === null && host.signalCode === null) await end('SIGKILL')
  const words = [process.execPath, join(folder, 'host.mjs'), '--no-page', '--port', String(PORT)]
  window = ''
  host = spawn(isSeen ? 'script' : words.shift()!, isSeen ? ['-qefc', words.map(word => `'${word}'`).join(' '), '/dev/null'] : words, { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, HOME: folder, PATH: `${folder}:${process.env.PATH}` } })
  started.push(host)
  host.stdout!.setEncoding('utf8').on('data', piece => (window += piece))
  const code = (): string | undefined => /:\d+\/(\w+)/.exec(window)?.[1]
  await until('started', () => code() !== undefined)
  return code()!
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

test('a key that would cut off people who are there, in a game or between two, asks once more', { skip }, async context => {
  const code = await start()
  const players = ['a', 'b'].map(name => new Client({ connect: abreast(`ws://127.0.0.1:${PORT}/go/line`), code, token: randomBytes(16), name }))
  const timer = setInterval(() => players.forEach(player => player.step()), 10)
  context.after(() => {
    clearInterval(timer)
    for (const player of players) player.quit()
  })
  host!.stdin!.write('r')
  await until('open', () => open.has(`${PORT}`))
  await until('in the room', () => players.every(({ room }) => room?.seats.filter(({ isHere }) => isHere).length === 2))
  await until('in the window', () => / a, b\b/.test(window))
  host!.stdin!.write('r')
  await until('asked', () => window.includes('[R] again'))
  assert.ok(open.has(`${PORT}`))
  // Another key is no answer to that.
  host!.stdin!.write('hq')
  await until('asked again', () => window.includes('People are in the room. [Q] again'))
  await pause(300)
  assert.equal(host!.exitCode, null)
  const ended = once(host!, 'exit')
  host!.stdin!.write('q')
  await ended
  assert.deepEqual([...open], [])
})

test('the page that the program opens is known as that of whoever hosts, and the address in it goes no further', { skip: process.platform !== 'linux' }, async () => {
  const opened = join(folder, 'opened')
  writeFileSync(join(folder, 'xdg-open'), `#!/bin/sh\necho "$1" >> '${opened}'\n`, { mode: 0o755 })
  const code = await start()
  host!.stdin!.write('1')
  await until('opened', () => existsSync(opened) || !host!.stdin!.write('x')) // Any key ends the search for the game.
  const { status, headers } = await fetch(readFileSync(opened, 'utf8').trim(), { redirect: 'manual' })
  assert.deepEqual([status, headers.get('location')], [302, `/${code}`])
  assert.match(headers.get('set-cookie')!, /^here=/)
  await end('SIGTERM')
})

test('a fault does not show the folders of this machine in the window', { skip: spawnSync('script', ['-V']).status !== 0 }, async () => {
  rmSync(join(folder, 'rooms'), { recursive: true, force: true })
  writeFileSync(join(folder, 'rooms'), '') // Where a folder should be.
  const code = await start(true)
  const player = new Client({ connect: abreast(`ws://127.0.0.1:${PORT}/go/line`), code, token: randomBytes(16), name: 'a' })
  const timer = setInterval(() => player.step(), 10)
  try {
    await until('in the window', () => / a\b/.test(window))
    await pause(200)
  } finally {
    clearInterval(timer)
    player.quit()
    await end('SIGTERM')
  }
  assert.ok(!window.includes(folder), window)
  assert.match(readFileSync(join(folder, 'faults.log'), 'utf8'), /E\w+: .*rooms/)
})
