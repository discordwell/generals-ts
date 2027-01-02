// The store hands out our own models packed (docs/own-models.md, The store). The worker that draws unpacks them with what the browser brings, and none of the three does it with the same program.

import { deepEqual, match } from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { type Gltf, GlbWriter } from '../../src/formats/glb.ts'
import { MOST } from '../../src/formats/ownmodel.ts'
import { asDifferences } from '../../tools/models/differences.ts'
import { gzipped } from '../../tools/models/gzip.ts'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')

/** A wall of so many triangles */
function house(count: number): Uint8Array {
  const json: Gltf = { asset: { version: '2.0' }, nodes: [{ name: 'root' }, { name: 'walls', mesh: 0, skin: 0 }], skins: [{ joints: [0] }], meshes: [], materials: [{ name: 'wall' }] }, glb = new GlbWriter(json), corners = 3 * count
  const attributes = {
    POSITION: glb.numbers(Float32Array.from({ length: 3 * corners }, (_, i) => [i % 50, (i * i) % 7, i % 11][i % 3]!), 'VEC3'), NORMAL: glb.numbers(Float32Array.from({ length: 3 * corners }, (_, i) => (i % 3 === 2 ? 1 : 0)), 'VEC3'),
    JOINTS_0: glb.numbers(new Uint8Array(4 * corners), 'VEC4'), WEIGHTS_0: glb.numbers(Float32Array.from({ length: 4 * corners }, (_, i) => (i % 4 === 0 ? 1 : 0)), 'VEC4'),
  }
  json.meshes!.push({ primitives: [{ attributes, indices: glb.numbers(Uint32Array.from({ length: corners }, (_, i) => i), 'SCALAR'), material: 0 }] })
  return glb.end()
}
/** The worker that draws, without a card: it says which of these models have come, how many numbers each has, and what was wrong with the others. */
const worker = `
  import { OwnModels } from ${JSON.stringify(fileURLToPath(new URL('../../src/browser/ownmodels.ts', import.meta.url)))}
  onmessage = async ({ data: { addresses, theirs } }) => {
    const models = new OwnModels({}, [0], 0), came = [], said = []
    console.warn = text => said.push(text)
    addresses.forEach((address, number) => models.want(number, { address, men: null, ...theirs }))
    for (const end = performance.now() + 60_000; came.length + said.length < addresses.length && performance.now() < end; await new Promise(resolve => setTimeout(resolve, 2))) models.look({ setOwn: (number, words) => came.push([number, words.reduce((sum, word) => (31 * sum + word) | 0, words.length)]) > 0 })
    postMessage({ came: came.sort(([a], [b]) => a - b), said: said.sort() })
  }`

for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  test(`the store's packed models in ${name}`, { timeout: 180_000 }, async context => {
    const plain = house(900), packed = gzipped(plain), damaged = gzipped(house(20)), large = gzipSync(new Uint8Array(MOST.bytes + 1)), rows = gzipped(asDifferences(plain))
    const files = new Map([[plain, '.glb'], [packed, '.glb.gz'], [damaged, '.glb.gz'], [large, '.glb.gz'], [rows, '.glb.gz']].map(([bytes, end]) => [`/files/${createHash('sha256').update(bytes as Uint8Array).digest('hex')}${end as string}`, bytes as Uint8Array]))
    const addresses = [...files.keys()], { outputFiles } = await build({ stdin: { contents: worker, resolveDir: '/' }, bundle: true, format: 'esm', target: 'es2023', write: false })
    files.set(addresses[2]!, damaged.map((byte, i) => (i === 40 ? byte ^ 4 : byte)))
    const server = createServer(({ url = '' }, response) => {
      const file = files.get(url)
      response.writeHead(200, { 'content-type': file ? 'application/octet-stream' : url === '/' ? 'text/html' : 'text/javascript' }).end(file ?? (url === '/' ? '<!doctype html><title>Store</title>' : outputFiles[0]!.contents))
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const browser = await startOrSkip(context, name, () => playwright[name].launch())
    try {
      if (!browser) return
      const page = await browser.newPage()
      await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`)
      const { came, said } = await page.evaluate(order => new Promise<{ came: [number, number][]; said: string[] }>(resolve => {
        const worker = new Worker('worker.js', { type: 'module' })
        worker.onmessage = ({ data }) => resolve(data as { came: [number, number][]; said: string[] })
        worker.postMessage(order)
      }), { addresses, theirs: { scale: 1, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }], parts: [] } })
      deepEqual(came.map(([number]) => number), [0, 1, 4], said.join('\n'))
      deepEqual(new Set(came.map(([, words]) => words)).size, 1, 'plain, packed and packed with its numbers as differences it is the same model')
      const why = (address: string): string => said.find(text => text.startsWith(address)) ?? ''
      match(why(addresses[2]!), /another file/)
      match(why(addresses[3]!), /too large/)
    } finally {
      await browser?.close()
      server.close()
    }
  })
}
