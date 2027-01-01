// What anybody can do with lines to the page and the rooms: tools/relay/server.ts and limits.ts.

import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import type { IncomingMessage } from 'node:http'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { type AddressInfo, connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { Unread } from '../tools/relay/limits.ts'
import { Page, relayServer, type ServerOptions } from '../tools/relay/server.ts'
import { WebSocketLine } from '../tools/relay/websocket.ts'

/** Of the range that is kept for examples. */
const example = (last: number): string => [203, 0, 113, last].join('.')
const lineWith = (...heads: string[]): string => ['GET /go/line HTTP/1.1', 'upgrade: websocket', 'connection: upgrade', 'sec-websocket-version: 13', 'sec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==', ...heads, '', ''].join('\r\n')

async function begin(context: TestContext, options: Partial<ServerOptions> = {}) {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  const { server } = relayServer(new Page(dist, 'go'), { sign: 'go', isProxied: true, hasList: true, ...options })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const open = new Set<Socket>()
  context.after(() => {
    for (const socket of open) socket.destroy()
    server.close()
    rmSync(dist, { recursive: true })
  })
  /** The line, and the first line of what it has heard, at least so many milliseconds later. */
  const say = async (text: string, wait = 0): Promise<{ socket: Socket; status: string; said: string }> => {
    const socket = connect((server.address() as AddressInfo).port, '127.0.0.1').on('error', () => {})
    open.add(socket)
    let said = ''
    socket.on('data', piece => (said += piece))
    await once(socket, 'connect')
    if (text) socket.write(text)
    for (const end = Date.now() + 10_000; text && !said.includes('\r\n\r\n') && !socket.destroyed && Date.now() < end;) await pause(5)
    await pause(wait)
    return { socket, status: /^HTTP\/1.1 (\d+)/.exec(said)?.[1] ?? '', said }
  }
  return { server, say }
}

test('lines that say nothing are kept for a while, but not all of them, and keep nobody out', async context => {
  const { server, say } = await begin(context)
  for (let i = 0; i < 15; ++i) await Promise.all(Array.from({ length: 100 }, () => say('', 0)))
  const { status } = await say(`GET / HTTP/1.1\r\nhost: play.example.org\r\n\r\n`, 300)
  assert.equal(status, '200')
  const count = await new Promise<number>(resolve => server.getConnections((_, count) => resolve(count)))
  assert.ok(count <= 1001, `${count}`)
})

test('of one address the oldest line that says nothing goes, and of nobody else', () => {
  const unread = new Unread(), gone: string[] = []
  const line = (name: string): Socket => ({ once() {}, destroy: () => gone.push(name) }) as unknown as Socket
  const said = line('said')
  unread.comes(said, 'a')
  unread.said(said)
  unread.comes(line('other'), 'b')
  for (let i = 0; i < 202; ++i) unread.comes(line(`${i}`), 'a')
  assert.deepEqual(gone, ['0', '1'])
})

test('whoever sits at the machine gets in when all lines are taken, and nobody else does', async context => {
  const { say } = await begin(context, { connections: 3 })
  for (let i = 1; i <= 3; ++i) assert.equal((await say(lineWith('host: play.example.org', `x-forwarded-for: ${example(i)}`))).status, '101')
  assert.equal((await say(lineWith('host: play.example.org', `x-forwarded-for: ${example(4)}`))).status, '429')
  assert.equal((await say(lineWith('host: localhost:8080'))).status, '101')
  // Who has opened a link and does not get in reads why, and his browser comes again.
  const { status, said } = await say(['GET /goabcdef HTTP/1.1', 'host: play.example.org', `x-forwarded-for: ${example(4)}`, '', ''].join('\r\n'))
  assert.ok(status === '429' && /^refresh: 30\r$/im.test(said) && said.includes('Too many visitors at once.'), said)
})

test('behind a proxy that carries few lines no address has all of them', async context => {
  const { say } = await begin(context, { linesBehindProxy: 2 })
  const from = async (last: number): Promise<string> => (await say(lineWith('host: play.example.org', `x-forwarded-for: ${example(last)}`))).status
  assert.deepEqual([await from(1), await from(1), await from(1), await from(2)], ['101', '101', '429', '101'])
})

test('a line has one question, and what stands behind it costs nothing and is no word in the window of whoever hosts', async context => {
  const { say } = await begin(context)
  const warnings: Error[] = []
  const hear = (warning: Error): void => void warnings.push(warning)
  process.on('warning', hear)
  context.after(() => process.off('warning', hear))
  const question = 'GET / HTTP/1.1\r\nhost: play.example.org\r\n\r\n'
  const { said } = await say(question.repeat(400), 300)
  assert.equal(said.match(/^HTTP\/1.1 200/gm)?.length, 1)
  assert.deepEqual(warnings, [])
  assert.equal((await say(question)).status, '200')
})

test('a line that answers and takes nothing is given up, and until then little waits for it', context => {
  const ends: string[] = []
  let now = 0
  context.mock.method(performance, 'now', () => now)
  const lineOf = (name: string): { line: WebSocketLine; socket: { writableLength: number; bytesWritten: number }; answer(): void } => {
    const socket = Object.assign(new EventEmitter(), {
      writableLength: 0, bytesWritten: 0, setTimeout() {}, setNoDelay() {}, resume() {}, pause() {}, end() {},
      write(bytes: Uint8Array | string) { socket.writableLength += bytes.length; socket.bytesWritten += bytes.length },
      destroy() { ends.push(name) },
    })
    const line = new WebSocketLine({ headers: {} } as IncomingMessage, socket as unknown as Socket, Buffer.alloc(0), 1000, now)
    return { line, socket, answer: () => void socket.emit('data', Buffer.from([0x82, 0x81, 0, 0, 0, 0, 1])) }
  }
  const dead = lineOf('takes nothing'), slow = lineOf('is slow'), large = lineOf('gets too much')
  for (const { line, answer } of [dead, slow]) {
    answer()
    line.send(new Uint8Array(100_000))
  }
  for (; now < 30_000; now += 2000) {
    for (const { line, answer } of [dead, slow]) {
      answer()
      line.look(now)
    }
    slow.socket.writableLength -= 1000
  }
  assert.deepEqual([...new Set(ends)], ['takes nothing'])
  ends.length = 0
  for (let i = 0; i < 20; ++i) large.line.send(new Uint8Array(1 << 16))
  assert.ok(ends.includes('gets too much'))
})

test('a page of somebody else gets no line, also not one that a visitor of his has opened on the machine of the host', async context => {
  const { say } = await begin(context, { pages: ['https://first.example.org'] })
  const from = async (host: string, origin: string): Promise<string> => (await say(lineWith(`host: ${host}`, `origin: ${origin}`))).status
  assert.deepEqual([await from('localhost:8080', 'http://localhost:8080'), await from('play.example.org', 'https://play.example.org')], ['101', '101'])
  for (const origin of ['https://other.example.org', 'http://localhost:3000', 'null', 'https://localhost:8080.example.org']) assert.equal(await from('localhost:8080', origin), '403', origin)
  // That of the relay for which this one stands by may come, or of the name that leads here, and no other.
  assert.deepEqual([await from('second.example.org', 'https://first.example.org'), await from('second.example.org', 'http://first.example.org')], ['101', '403'])
})
