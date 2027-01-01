import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { createServer, get } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import test, { type TestContext } from 'node:test'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { packFiles } from '../tools/relay/packed.ts'
import { Page } from '../tools/relay/server.ts'

function folder(context: TestContext, files: { [name: string]: string } = {}): string {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  context.after(() => rmSync(dist, { recursive: true }))
  for (const [name, content] of Object.entries({ 'index.html': '<meta charset="utf-8">', ...files })) writeFileSync(join(dist, name), content)
  return dist
}

// Each process of a relay read the whole page as it started and packed most of it, all at once: 2 GB, which ended the rooms of a small machine.
test('a process that hands out a page does not take its files into memory before somebody asks for them', context => {
  const dist = folder(context)
  for (let i = 0; i < 12; ++i) {
    const path = join(dist, `map-${i}-01234567.map`)
    for (const end of ['', '.br', '.gz']) {
      writeFileSync(path + end, '')
      truncateSync(path + end, 16 << 20)
    }
  }
  const program = `import { Page } from ${JSON.stringify(new URL('../tools/relay/server.ts', import.meta.url).href)}
    const before = process.resourceUsage().maxRSS
    new Page(${JSON.stringify(dist)}, 'a')
    setTimeout(() => console.log((process.resourceUsage().maxRSS - before) / 1024), 300)`
  const { stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '--eval', program], { encoding: 'utf8' })
  assert.ok(Number(stdout || NaN) < 60, `${stdout} MB more for a page of 576 MB. ${stderr}`)
})

test('what was packed with the page goes out to whoever can read it, and all others get the file as it is', async context => {
  const text = 'let a = 1\n'.repeat(1000), dist = folder(context, { 'page-01234567.js': text, 'NOTICES.md': text })
  await packFiles(dist)
  const page = new Page(dist, 'a'), server = createServer((request, response) => page.answer(request, response))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => server.close())
  const ask = (path: string, accepted: string): Promise<[coding: string | undefined, body: Buffer]> => new Promise((resolve, reject) => {
    get({ port: (server.address() as AddressInfo).port, path, headers: { 'accept-encoding': accepted } }, response => void buffer(response).then(body => resolve([response.headers['content-encoding'], body]), reject)).on('error', reject)
  })
  for (const path of ['/a/page-01234567.js', '/a/NOTICES.md']) {
    for (const [accepted, coding, unpack] of [['gzip, deflate, br', 'br', brotliDecompressSync], ['gzip', 'gzip', gunzipSync], ['identity', undefined, (body: Buffer) => body]] as const) {
      const [said, body] = await ask(path, accepted)
      assert.equal(said, coding)
      assert.equal(unpack(body).toString(), text)
    }
  }
})

test('nobody from outside gets our models here when they lie elsewhere too, and what is packed already stays', async context => {
  const dist = folder(context, { 'model-a-01234567.glb': 'glTF', 'models.json': '{"models":[{"address":"model-a-01234567.glb https://example.com/a.glb"}]}', 'page-01234567.js': 'a', 'page-01234567.js.br': 'before' })
  await packFiles(dist)
  assert.deepEqual(readdirSync(dist).filter(name => /\.(br|gz)$/.test(name)).sort(), ['models.json.br', 'models.json.gz', 'page-01234567.js.br', 'page-01234567.js.gz'])
  assert.equal(readFileSync(join(dist, 'page-01234567.js.br'), 'utf8'), 'before')
})
