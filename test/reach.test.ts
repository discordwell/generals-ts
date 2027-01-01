// A dead relay behind a proxy that says neither yes nor no to a WebSocket: src/net/reach.ts.

import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import type { Connect, Transport } from '../src/net/client.ts'
import { reached } from '../src/net/reach.ts'

const listen = async (server: Server): Promise<number> => {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  return (server.address() as AddressInfo).port
}
/** What becomes of a try by this way. */
const tried = (connect: Connect): Promise<'opened' | 'closed'> => new Promise(done => void connect({ opened: () => done('opened'), closed: () => done('closed'), packet() {} }))

test('a line is opened only to a relay that answers, where there is another one', async context => {
  let isDead = false
  const asked: string[] = [], opened: string[] = []
  // As the proxy of whoever rents out machines: a plain question gets its no at once.
  const server = createServer((request, response) => {
    asked.push(request.url!)
    response.writeHead(isDead ? 502 : 200).end()
  }), port = await listen(server)
  context.after(() => server.close())
  const opens = (address: string): Connect => events => {
    opened.push(address)
    setTimeout(events.opened)
    return { most: 1000, repeats: 2, send() {}, close() {} } satisfies Transport
  }
  const [first, second] = [`ws://127.0.0.1:${port}/go/line`, `ws://127.0.0.1:${port}/go/play/gocode-1`].map(reached(opens)) as [Connect, Connect]
  assert.equal(await tried(first), 'opened')
  assert.deepEqual(asked, [], 'the page has just come from there')
  isDead = true
  const began = Date.now()
  assert.deepEqual([await tried(first), await tried(second)], ['closed', 'closed'])
  assert.ok(Date.now() - began < 1000)
  assert.equal(opened.length, 1)
  isDead = false
  assert.equal(await tried(second), 'opened')
  assert.deepEqual(asked, ['/go/room/there', '/go/room/there', '/go/room/there'])
  // Where there is only one way nobody asks first.
  const [only] = [`ws://127.0.0.1:${port}/go/line`].map(reached(opens)) as [Connect]
  assert.deepEqual([await tried(only), await tried(only), asked.length], ['opened', 'opened', 3])
})
