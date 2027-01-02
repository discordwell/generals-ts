// Our own models lay beside the scripts of the page, so each guest got all of them over the line of the host's home: some 4 MB then, and more with each new one.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, get } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { GlbWriter } from '../src/formats/glb.ts'
import { modelFiles } from '../tools/page.ts'
import type { Stored } from '../tools/models/list.ts'
import { Page } from '../tools/relay/server.ts'

/** What the page's server answers to somebody in the house, and to a guest who comes through the tunnel. */
async function answers(context: TestContext, addresses: string): Promise<(number | undefined)[]> {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  context.after(() => rmSync(dist, { recursive: true }))
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  writeFileSync(join(dist, 'model-a-01234567.glb'), 'glTF')
  writeFileSync(join(dist, 'models.json'), JSON.stringify({ models: [{ replaces: ['a'], address: addresses, isMan: false }], men: null }))
  const page = new Page(dist, 'go'), server = createServer((request, response) => page.answer(request, response))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => server.close())
  const ask = (headers: { [name: string]: string }): Promise<number | undefined> => new Promise((resolve, reject) => get(`http://127.0.0.1:${(server.address() as AddressInfo).port}/go/model-a-01234567.glb`, { headers }, response => {
    response.resume()
    resolve(response.statusCode)
  }).on('error', reject))
  return [await ask({}), await ask({ 'x-forwarded-for': 'a guest' })]
}

test('a guest is told where a model lies packed, and behind that where it lies as it is', context => {
  const folder = mkdtempSync(join(tmpdir(), 'models-')), glb = new GlbWriter({ asset: { version: '2.0' }, nodes: [{ name: 'body', mesh: 0 }], meshes: [] })
  context.after(() => rmSync(folder, { recursive: true }))
  glb.json.meshes!.push({ primitives: [{ attributes: { POSITION: glb.numbers(new Float32Array(9), 'VEC3'), NORMAL: glb.numbers(new Float32Array(9).fill(1), 'VEC3') } }] })
  writeFileSync(join(folder, 'tank.glb'), glb.end())
  const [blob] = spawnSync('git', ['hash-object', join(folder, 'tank.glb')], { encoding: 'utf8' }).stdout.split('\n') as [string], list = (elsewhere?: string): string => (JSON.parse(new TextDecoder().decode(modelFiles(folder, elsewhere).get('models.json'))) as { models: { address: string }[] }).models[0]!.address
  const [own, packed, plain] = list('https://example.com/models/').split(' ')
  assert.match(own!, /^model-tank-[0-9A-F]{8}\.glb$/)
  assert.ok(packed!.endsWith(`/files/${blob.slice(0, 16)}.glb.gz`), packed)
  assert.equal(plain, 'https://example.com/models/tank.glb')
  assert.equal(list(), own, 'a page that lies nowhere else has it beside itself alone')
})

test('a guest from outside gets our models from elsewhere, and who is in the house from the host', async context => {
  assert.deepEqual(await answers(context, 'model-a-01234567.glb https://example.com/models/a.glb'), [200, 404])
  assert.deepEqual(await answers(context, 'model-a-01234567.glb'), [200, 200], 'where they lie nowhere else everybody gets them here')
})

test('the page may fetch from where its list says that models lie', async context => {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'))
  context.after(() => rmSync(dist, { recursive: true }))
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  writeFileSync(join(dist, 'models.json'), JSON.stringify({ models: [{ replaces: ['a'], address: `https://models.example.com/files/${'0'.repeat(64)}.glb`, isMan: false }], men: null, pictures: [] }))
  const page = new Page(dist, 'go'), server = createServer((request, response) => page.answer(request, response))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => server.close())
  const policy = await new Promise<string>((resolve, reject) => get(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, response => {
    response.resume()
    resolve(String(response.headers['content-security-policy']))
  }).on('error', reject))
  assert.match(policy, /connect-src [^;]*https:\/\/models\.example\.com/)
})

// One file with nine materials among our models, and nobody got a page at all.
test('a model that cannot be read is left out, and the page comes with the others', context => {
  const folder = mkdtempSync(join(tmpdir(), 'models-')), before = console.warn, said: string[] = []
  context.after(() => rmSync(folder, { recursive: true }))
  writeFileSync(join(folder, 'broken.glb'), 'glTF')
  console.warn = (text: string) => void said.push(text)
  try {
    assert.deepEqual(JSON.parse(new TextDecoder().decode(modelFiles(folder).get('models.json'))), { models: [], men: null, pictures: [] })
  } finally {
    console.warn = before
  }
  assert.match(said.join(), /broken\.glb/)
})

test('a page lists the models of the store by their sums and carries none of them, and each finds the pictures that lie beside it', () => {
  const sums = ['a', 'b', 'c'].map(letter => letter.repeat(64)) as [string, string, string]
  const store: Stored[] = [
    { name: 'towns/barn.glb', sum: sums[0], size: 1, replaces: ['barn', 'barn_s'], pictures: ['walls.webp'] }, { name: 'towns/mill.glb', sum: sums[1], size: 1, replaces: ['mill'], pictures: ['walls.webp'] },
    { name: 'towns/walls.webp', sum: sums[2], size: 1 },
  ]
  const folder = mkdtempSync(join(tmpdir(), 'models-'))
  try {
    const files = modelFiles(folder, '', store), { models, pictures } = JSON.parse(new TextDecoder().decode(files.get('models.json'))) as { models: { address: string; pictures: Record<string, number> }[]; pictures: string[] }
    assert.deepEqual([...files.keys()], ['models.json'])
    assert.deepEqual([...models.map(({ address }) => address), ...pictures].map(address => address.split('/').at(-1)), [`${sums[0]}.glb`, `${sums[1]}.glb`, `${sums[2]}.webp`])
    assert.deepEqual(models.map(({ pictures }) => pictures), [{ 'walls.webp': 0 }, { 'walls.webp': 0 }])
    assert.throws(() => modelFiles(folder, '', store.slice(0, 2)), /walls\.webp/)
  } finally {
    rmSync(folder, { recursive: true })
  }
})
