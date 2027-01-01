// Who counts as whoever sits at the machine of the host: tools/host/here.ts. A tunnel of his own brings strangers from that machine too, and some say nothing of that.

import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { type IncomingHttpHeaders, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { test, type TestContext } from 'node:test'
import { addressHere, Here } from '../tools/host/here.ts'
import { isNear, Page, relayServer } from '../tools/relay/server.ts'

const WORD = 'ab'.repeat(32)
const PAGE = 'http://localhost:8080'
const STRANGER = { host: 'play.example.org:20145' }
const PATH = '/'

async function begin(context: TestContext) {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  const here = new Here(WORD)
  const { server } = relayServer(new Page(dist, 'go'), {
    sign: 'go', isProxied: true, hasList: true, isHere: here.is,
    answer: (request, response) => here.opens(request, response) || (response.end(`${here.is(request)} ${isNear(request)}`), true),
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => {
    server.close()
    rmSync(dist, { recursive: true })
  })
  return (path: string, headers: Record<string, string> = {}): Promise<{ status: number; body: string; headers: IncomingHttpHeaders }> => new Promise((resolve, reject) => {
    request({ port: (server.address() as AddressInfo).port, path, headers: { host: 'localhost:8080', ...headers } }, response => void text(response).then(body => resolve({ status: response.statusCode!, body, headers: response.headers }), reject)).on('error', reject).end()
  })
}
const opened = (path: string, word = WORD): string => addressHere(PAGE, word, path).slice(PAGE.length)

test('as long as nobody is led here whoever asks for localhost is he, also in a page that he has opened by hand', async context => {
  const ask = await begin(context)
  assert.equal((await ask(PATH)).body, 'true true')
  // A tunnel that says who comes.
  assert.equal((await ask(PATH, { ...STRANGER, 'x-forwarded-for': [203, 0, 113, 7].join('.') })).body, 'false false')
  assert.equal((await ask(PATH)).body, 'true true')
})

test('once strangers are led here from this machine, only the pages that his program has opened are his, whatever others say', async context => {
  const ask = await begin(context)
  assert.equal((await ask(PATH, STRANGER)).body, 'false false', 'nor is he in the same house')
  assert.match((await ask(PATH)).body, /^false /)
  assert.match((await ask(PATH, { cookie: `here=${'cd'.repeat(32)}` })).body, /^false /)
  const { status, headers } = await ask(opened('gocode?engine=rust'))
  assert.deepEqual([status, headers.location], [302, '/gocode?engine=rust'])
  const [cookie, ...rules] = headers['set-cookie']![0]!.split('; ')
  assert.deepEqual(rules, ['Path=/', 'HttpOnly', 'SameSite=Strict'])
  assert.match((await ask(PATH, { cookie: `a=b; ${cookie}` })).body, /^true /)
  assert.match((await ask(PATH, { ...STRANGER, cookie: cookie! })).body, /^false /)
})

test('the address that the program opens leads nowhere else, and only with its word', async context => {
  const ask = await begin(context)
  for (const path of [opened('/example.org'), opened('\\example.org'), opened('a/../..'), opened('', 'cd'.repeat(32)), opened('', WORD.slice(1))]) {
    const { status, headers } = await ask(path)
    assert.deepEqual([status, headers['set-cookie']], [200, undefined], path)
  }
  assert.equal((await ask(opened(''), STRANGER)).headers['set-cookie'], undefined)
})
