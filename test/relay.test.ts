import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { type AddressInfo, connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after, before } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { Front } from '../tools/relay.ts'

/** A version that says its sign and nothing else, and breaks off when it is asked for /SIGN/end. */
const VERSION = `
const sign = process.argv[3]
process.on('disconnect', () => process.exit())
let isFull = false
process.on('message', ({ kind, head, is }, socket) => {
  if (kind === 'full') isFull = is
  if (kind === 'look') process.send({ kind: 'seen', seen: { rooms: [], machines: [null], hasSecond: true } })
  if (kind !== 'visit') return
  if (head.includes('/end')) process.exit(1)
  if (head.includes('/shared')) process.send({ kind: 'shared', why: 'Everybody comes from one address.' })
  const [, people] = /\\/people=(\\d+)/.exec(head) ?? []
  if (people) process.send({ kind: 'count', count: { rooms: 1, players: Number(people), watchers: 1, memory: 0, processor: 0, up: 0, down: 0 } })
  if (head.includes('/isfull')) return socket.end('HTTP/1.1 200 OK\\r\\nconnection: close\\r\\n\\r\\n' + isFull)
  socket.end('HTTP/1.1 200 OK\\r\\ncontent-length: 2\\r\\nconnection: close\\r\\n\\r\\n' + sign)
})
process.send({ kind: 'ready' })
`
const folder = realpathSync(mkdtempSync(join(tmpdir(), 'relay-')))
/** The page of another program on this machine. */
const side = createServer((request, response) => request.on('data', piece => response.write(piece)).on('end', () => response.end(`${request.method} ${request.url}`)))
await new Promise<void>(resolve => side.listen(0, '127.0.0.1', resolve))
const front = new Front([`--side=${(side.address() as AddressInfo).port}`, '--people=9'], () => folder)
const line = (): Socket => connect((front.server.address() as AddressInfo).port, '127.0.0.1').on('error', () => {})
const ask = (path: string): Promise<string> => new Promise(resolve => {
  let said = ''
  line().on('data', piece => (said += piece)).on('close', () => resolve(said)).write(`GET ${path} HTTP/1.1\r\n\r\n`)
})

before(async () => {
  mkdirSync(join(folder, 'tools/relay'), { recursive: true })
  writeFileSync(join(folder, 'tools/relay/version.ts'), VERSION)
  await front.start('0'.repeat(40))
  await new Promise<void>(resolve => front.server.listen(0, '127.0.0.1', resolve))
})
after(() => {
  rmSync(folder, { recursive: true })
  setTimeout(() => process.exit(), 100) // With it go the processes of the version.
})

test('the pages of a process that has broken off wait until it is there again, and hear nothing from another one', async () => {
  const sign = (await ask('/')).slice(-2)
  await ask(`/${sign}/end`)
  await pause(200)
  assert.match(await ask(`/${sign}/line`), /^HTTP\/1.1 503 /)
  for (const end = Date.now() + 10_000; Date.now() < end && !(await ask(`/${sign}/line`)).endsWith(sign);) await pause(100)
  assert.ok((await ask(`/${sign}/line`)).endsWith(sign))
})

test('connections that never say what they want keep nobody else out', async () => {
  const silent = Array.from({ length: 1500 }, line)
  for (const socket of silent) socket.write('GET / HT')
  await pause(500)
  assert.match(await ask('/'), /^HTTP\/1.1 200 /)
  for (const socket of silent) socket.destroy()
})

test('a machine that calls the relay hears which processes there are, and each of them is its own address', async () => {
  const signs = JSON.parse((await ask('/machines')).split('\r\n\r\n')[1]!) as string[]
  assert.ok(signs.length > 0 && new Set(signs).size === signs.length)
  for (const sign of signs) assert.ok((await ask(`/${sign}/machine`)).endsWith(sign))
})

test('whoever looks how the relay stands reads what he has to put right', async () => {
  assert.doesNotMatch(await ask('/health'), /warning/)
  await ask('/shared')
  await pause(100)
  assert.match(await ask('/health'), /"warning":"Everybody comes from one address\."/)
})

test('at the door of the machine the relay says what each of its processes has', async () => {
  const { processes, missing } = await front.seen()
  assert.equal(missing, 0)
  assert.ok(processes.length > 0)
  for (const { seen } of processes) assert.deepEqual(seen, { rooms: [], machines: [null], hasSecond: true })
})

test('a proxy that asks over the same connection again does not ask the program beside the relay for what is not its own', async () => {
  const asked: string[] = [], heard = (request: { url?: string }): void => void asked.push(request.url!)
  side.on('request', heard)
  const socket = line(), said = new Promise<string>(resolve => {
    let said = ''
    socket.on('data', piece => {
      said += piece
      if (said.endsWith('GET /side/abc/now')) socket.write('GET /health HTTP/1.1\r\nhost: a\r\n\r\n')
    }).on('close', () => resolve(said))
  })
  socket.write('GET /side/abc/now HTTP/1.1\r\nhost: a\r\nconnection: keep-alive\r\n\r\n')
  assert.match(await said, /^HTTP\/1.1 200 [^]*connection: close/i)
  assert.deepEqual(asked, ['/side/abc/now'])
  side.off('request', heard)
})

test('with as many people as it may have a relay makes no new rooms, and it does again when some have gone', async () => {
  const [sign] = JSON.parse((await ask('/machines')).split('\r\n\r\n')[1]!) as string[]
  for (const [people, isFull] of [[7, 'false'], [8, 'true'], [2, 'false']] as const) {
    await ask(`/${sign}/people=${people}`)
    await pause(50)
    front.look()
    await pause(50)
    assert.match(await ask(`/${sign}/isfull`), new RegExp(`${isFull}$`), `${people} who play, and one who watches`)
  }
})

test('what begins with /side/ goes to the program beside the relay, as it came, and nobody reads a page of the game where that one is gone', async () => {
  const say = (head: string, body = ''): Promise<string> => new Promise(resolve => {
    let said = ''
    line().on('data', piece => (said += piece)).on('close', () => resolve(said)).write(`${head} HTTP/1.1\r\nhost: a\r\nconnection: close\r\ncontent-length: ${body.length}\r\n\r\n${body}`)
  })
  assert.match(await say('GET /side/abc/now'), /GET \/side\/abc\/now/)
  assert.match(await say('POST /side/abc/press', 'hello'), /hello[^]*POST \/side\/abc\/press/)
  assert.doesNotMatch(await say('GET /sidereal'), /sidereal/)
  await new Promise(resolve => side.close(resolve))
  assert.match(await say('GET /side/abc/now'), /^HTTP\/1.1 503 [^]*Nobody watches/)
})
