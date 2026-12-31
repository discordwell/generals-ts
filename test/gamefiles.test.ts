// The game's files of whoever hosts go to the browser on the same machine and to nobody else: tools/host/files.ts. One test for each way in that has to be shut.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { type OutgoingHttpHeaders, request } from 'node:http'
import { type AddressInfo, connect } from 'node:net'
import { networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { test, type TestContext } from 'node:test'
import type { GameFile } from '../src/browser/page/folders.ts'
import { type Share, shareFiles } from '../tools/host/files.ts'
import { Page, relayServer } from '../tools/relay/server.ts'

const PAGE = 'http://localhost:8080'
const RULES = 'the rules of the game'

interface Answer { status: number; body: string; headers: NodeJS.Dict<string | string[]> }
/** Not by fetch, which lets nobody choose Host and Origin, and puts a path in order before it sends it. */
const ask = (address: string, path: string, headers: OutgoingHttpHeaders = {}, method = 'GET'): Promise<Answer> => new Promise((resolve, reject) => {
  const { hostname, port } = new URL(address)
  request({ hostname, port, path, method, headers: { origin: PAGE, ...headers } }, response => void text(response).then(body => resolve({ status: response.statusCode!, body, headers: response.headers }), reject)).on('error', reject).end()
})
function assertNothing({ status, body, headers }: Answer, what: string): void {
  assert.deepEqual({ status, body }, { status: 404, body: '' }, what)
  assert.equal(headers['access-control-allow-origin'], undefined, what)
}

async function begin(context: TestContext): Promise<{ folder: string; share: Share; ticket: () => string; file: string }> {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'gamefiles-')))
  mkdirSync(join(folder, 'game'))
  writeFileSync(join(folder, 'game/INI.big'), RULES)
  writeFileSync(join(folder, 'secret.txt'), 'nothing of the game')
  const generals: GameFile[] = [{ path: 'INI.big', size: RULES.length, time: 0, source: join(folder, 'game/INI.big') }]
  const share = await shareFiles({ zeroHour: null, generals }, PAGE)
  context.after(() => {
    share.close()
    rmSync(folder, { recursive: true })
  })
  return { folder, share, ticket: () => share.ticket().split('.')[1]!, file: new URL(share.games.generals![0]!.source as string).pathname }
}

test('the page gets the list for its ticket, and with the key any part of a file', async context => {
  const { share, ticket, file } = await begin(context)
  const { status, body, headers } = await ask(share.address, `/${ticket()}`)
  assert.equal(status, 200)
  assert.equal(headers['access-control-allow-origin'], PAGE)
  const { key, games } = JSON.parse(body)
  assert.deepEqual(games, share.games)
  assert.doesNotMatch(body, /gamefiles-/, 'where the files lie on this machine is not for the page')
  assert.equal((await ask(share.address, `/${key}`)).body, body, 'the page is loaded again')
  assert.equal((await ask(share.address, `${file}?4-9`)).body, 'rules')
  const whole = await ask(share.address, `${file}?0-999`)
  assert.equal(whole.body, RULES)
  assert.equal(whole.headers['cache-control'], 'no-store', 'no browser keeps a copy')
})

test('a ticket is good once', async context => {
  const { share, ticket } = await begin(context)
  const word = ticket()
  assert.equal((await ask(share.address, `/${word}`)).status, 200)
  assertNothing(await ask(share.address, `/${word}`), 'the second page')
  assertNothing(await ask(share.address, `/${word}/0?0-9`), 'a ticket is no key')
})

test('without the key nobody gets anything, not even a word that there is something', async context => {
  const { share, file } = await begin(context)
  for (const path of ['/', '/0?0-9', '/index.json', '/games/INI.big', `/${'0'.repeat(64)}`, `/${'0'.repeat(64)}/0?0-9`, `${file.slice(0, 40)}/0?0-9`, `${file.replace(/^\/./, '/')}?0-9`]) assertNothing(await ask(share.address, path), path)
})

test('a name of somebody else that leads to this machine gets nothing', async context => {
  const { share, file } = await begin(context)
  const { port } = new URL(share.address)
  for (const host of [`games.example.org:${port}`, 'games.example.org', `127.0.0.1.example.org:${port}`, `localhost:${port}`, '127.0.0.1', '127.0.0.1:8080']) assertNothing(await ask(share.address, `${file}?0-9`, { host }), host)
})

test('no other page gets anything, nor whoever does not say where he comes from', async context => {
  const { share, file } = await begin(context)
  for (const origin of ['https://example.org', 'http://localhost', 'http://localhost:8081', 'http://localhost:80800', 'http://127.0.0.1:8080', 'https://localhost:8080', share.address, 'null', '']) assertNothing(await ask(share.address, `${file}?0-9`, { origin }), origin)
  const { hostname, port } = new URL(share.address)
  // As a script or a picture of another page asks.
  const socket = connect(Number(port), hostname)
  socket.end(`GET ${file}?0-9 HTTP/1.1\r\nhost: ${hostname}:${port}\r\nconnection: close\r\n\r\n`)
  assert.match(await text(socket), /^HTTP\/1.1 404 [^]*\r\n\r\n$/)
})

test('what a proxy or a visitor writes into the head changes nothing', async context => {
  const { share, file } = await begin(context)
  const { host } = new URL(share.address)
  for (const headers of [{ 'x-forwarded-host': host }, { forwarded: `host=${host}` }, { 'x-original-host': host }]) assertNothing(await ask(share.address, `${file}?0-9`, { host: 'play.example.org', ...headers }), JSON.stringify(headers))
})

test('nobody in the house can reach it', async context => {
  const { share } = await begin(context)
  const { hostname, port } = new URL(share.address)
  assert.equal(hostname, '127.0.0.1')
  const others = Object.values(networkInterfaces()).flat().filter(place => place && !place.internal && !place.address.startsWith('fe80'))
  for (const { address } of others as { address: string }[]) {
    await assert.rejects(new Promise((resolve, reject) => connect(Number(port), address, () => resolve(null)).on('error', reject)), /ECONNREFUSED/, address)
  }
})

test('a file that could not be opened for a moment is there again afterwards', async context => {
  const { share, file, folder } = await begin(context)
  renameSync(join(folder, 'game'), join(folder, 'moved'))
  assertNothing(await ask(share.address, `${file}?0-9`), 'gone')
  renameSync(join(folder, 'moved'), join(folder, 'game'))
  assert.equal((await ask(share.address, `${file}?0-999`)).body, RULES)
})

test('no path of whoever asks leads to a file', async context => {
  const { share, file, folder } = await begin(context)
  const key = file.slice(0, 65)
  const names = ['1?0-9', '-1?0-9', '00x?0-9', '../../secret.txt', '..%2f..%2fsecret.txt?0-9', `0/../../secret.txt?0-9`, `${folder}/secret.txt?0-9`, `%2e%2e/secret.txt?0-9`, 'secret.txt?0-9', 'INI.big?0-9', '0', '0?', '0?9-3', '0?0-0', '0?999-1000', '0?-5-9', '0?0-9&path=secret.txt', '__proto__?0-9']
  for (const name of names) assertNothing(await ask(share.address, `${key}/${name}`), name)
})

test('a link that has taken the place of a file leads nowhere', async context => {
  for (const what of ['game/INI.big', 'game']) {
    const { share, file, folder } = await begin(context)
    mkdirSync(join(folder, 'other'))
    writeFileSync(join(folder, 'other/INI.big'), 'nothing of the game')
    renameSync(join(folder, what), join(folder, 'moved'))
    symlinkSync(what === 'game' ? 'other' : '../secret.txt', join(folder, what))
    assertNothing(await ask(share.address, `${file}?0-9`), what)
  }
})

test('it only reads', async context => {
  const { share, file, folder } = await begin(context)
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']) assertNothing(await ask(share.address, `${file}?0-9`, {}, method), method)
  assert.equal(readFileSync(join(folder, 'game/INI.big'), 'utf8'), RULES)
})

test('the port of the rooms, which everybody reaches, has nothing of it, and names it to nobody but this machine', async context => {
  const { share, ticket, file } = await begin(context)
  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  context.after(() => rmSync(dist, { recursive: true }))
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  writeFileSync(join(dist, 'worker-01234567.js'), '')
  const page = new Page(dist, 'go')
  page.beside = share.address
  const { server } = relayServer(page, { sign: 'go', isProxied: true, hasList: true })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => server.close())
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  const start = await ask(address, '/')
  for (const path of [`${file}?0-9`, `/go${file}?0-9`, `/${ticket()}`, `/${ticket()}?0-9`, `${share.address}${file}?0-9`]) {
    for (const headers of [{}, { host: new URL(share.address).host }]) {
      const { status, body } = await ask(address, path, headers)
      assert.ok(status === 404 && body === '' || body === start.body, path)
    }
  }
  const policy = async (path: string, headers: OutgoingHttpHeaders): Promise<string> => String((await ask(address, path, headers)).headers['content-security-policy'])
  for (const path of ['/', '/go/worker-01234567.js']) {
    assert.ok((await policy(path, {})).includes(`connect-src 'self' ${share.address};`), 'the page of whoever hosts may ask there')
    // By the house or the router, and by the tunnel.
    for (const headers of [{ host: 'computer.house:8080' }, { host: 'play.example.org' }, { 'x-forwarded-for': [203, 0, 113, 7].join('.') }]) assert.ok((await policy(path, headers)).includes("connect-src 'self';"), JSON.stringify(headers))
  }
})
