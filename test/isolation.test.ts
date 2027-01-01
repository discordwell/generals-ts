import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, get } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { serve } from '../tools/page.ts'
import { Page } from '../tools/relay/server.ts'

const headersOf = (address: string): Promise<{ [name: string]: unknown }> => new Promise((resolve, reject) => get(address, response => {
  response.resume()
  resolve(response.headers)
}).on('error', reject))

/** Without these two a browser gives a page no shared memory, and the engine in Rust runs on one thread without a word. The script of a worker needs them as well as the page. */
function assertAlone(headers: { [name: string]: unknown }): void {
  assert.equal(headers['cross-origin-opener-policy'], 'same-origin')
  assert.equal(headers['cross-origin-embedder-policy'], 'require-corp')
}

test('the page may share memory between its workers, from pnpm start and from a relay', async context => {
  const { address, server } = await serve(0)
  context.after(() => server.close())
  assertAlone(await headersOf(address))
  assertAlone(await headersOf(`${address}worker.js`))

  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  context.after(() => rmSync(dist, { recursive: true }))
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  writeFileSync(join(dist, 'engine-01234567.wasm'), '')
  writeFileSync(join(dist, 'textures-01234567.net'), 'net')
  const files = new Page(dist, 'a')
  const relay = createServer((request, response) => files.answer(request, response))
  await new Promise<void>(resolve => relay.listen(0, '127.0.0.1', resolve))
  context.after(() => relay.close())
  const { port } = relay.address() as AddressInfo
  assertAlone(await headersOf(`http://127.0.0.1:${port}/`))
  const program = await headersOf(`http://127.0.0.1:${port}/a/engine-01234567.wasm`)
  assertAlone(program)
  assert.equal(program['content-type'], 'application/wasm', 'else the browser compiles it only when it is whole')
  assert.match(String(program['content-security-policy']), /'wasm-unsafe-eval'/)
  assert.equal((await headersOf(`http://127.0.0.1:${port}/a/textures-01234567.net`))['content-length'], '3', 'whatever the page was built with is handed out')
})
