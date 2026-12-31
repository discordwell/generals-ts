// The hosting program keeps the enlarged pictures for the browsers of its house, and gives none of them away over the host's line.

import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, get } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { INDEX, nameOf, pathOf, writeIndex, writePack } from '../src/browser/artform.ts'
import { checksum } from '../src/browser/checksum.ts'
import { Pictures } from '../tools/host/pictures.ts'

test('a pack comes over the line once, a broken one is not kept, and nobody from outside gets one', async () => {
  const packs = [1, 2].map(n => writePack([{ sum: [n, n], width: 4, height: 4, colour: new Uint8Array([n]), cover: null }])), entries = packs.map(pack => ({ sum: checksum(pack), bytes: pack.length }))
  const [good, broken] = entries.map(({ sum }) => pathOf(nameOf(sum))) as [string, string]
  const files = new Map([[INDEX, writeIndex(entries, [])], [good, packs[0]!], [broken, packs[1]!.slice(1)]]), asked: string[] = []
  const set = createServer(({ url }, response) => {
    asked.push(url!.slice(1))
    const file = files.get(url!.slice(1))
    response.writeHead(file ? 200 : 404).end(file)
  })
  const folder = mkdtempSync(join(tmpdir(), 'pictures-'))
  await new Promise<void>(resolve => set.listen(0, '127.0.0.1', resolve))
  const pictures = new Pictures(join(folder, 'kept'), ['http://127.0.0.1:1/', `http://127.0.0.1:${(set.address() as AddressInfo).port}/`])
  let isNear = true
  const host = createServer(({ url }, response) => void pictures.answer(url!.slice(1), isNear, response))
  await new Promise<void>(resolve => host.listen(0, '127.0.0.1', resolve))
  const ask = (path: string): Promise<[status: number, bytes: Uint8Array]> => new Promise(resolve => get({ port: (host.address() as AddressInfo).port, path: `/${path}`, agent: false }, async answer => {
    const parts: Buffer[] = []
    for await (const part of answer) parts.push(part as Buffer)
    resolve([answer.statusCode!, new Uint8Array(Buffer.concat(parts))])
  }))
  try {
    assert.deepEqual(await ask(INDEX), [200, files.get(INDEX)])
    assert.deepEqual(await Promise.all([ask(good), ask(good)]), [[200, packs[0]], [200, packs[0]]])
    assert.deepEqual(await ask(good), [200, packs[0]])
    assert.equal(asked.filter(path => path === good).length, 1)
    assert.equal((await ask(broken))[0], 404)
    assert.ok(!existsSync(join(folder, 'kept', broken)))
    assert.equal((await ask('../kept/index'))[0], 404)
    isNear = false
    assert.equal((await ask(good))[0], 404)
    assert.equal((await ask(INDEX))[0], 404)
    assert.deepEqual(readdirSync(join(folder, 'kept')).sort(), [good.slice(0, 2), INDEX].sort())
  } finally {
    for (const server of [set, host]) server.close()
    rmSync(folder, { recursive: true })
  }
})
