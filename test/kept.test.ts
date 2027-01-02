import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Kept } from '../tools/kept.ts'
import { serve } from '../tools/page.ts'

test('larger pictures stay for the next page, but not those of a page that draws nothing, nor for another maker', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'kept-')), name = '6/0123456789abcdef-0-2-8e8c'
  const at = async (kept: Kept, lays?: string): Promise<string | null> => {
    const { address, server } = await serve(0, null, undefined, [], undefined, undefined, kept)
    try {
      if (lays) assert.equal((await fetch(new URL(`/kept/${name}`, address), { method: 'PUT', body: lays })).status, 204)
      const answer = await fetch(new URL(`/kept/${name}`, address))
      return answer.ok ? await answer.text() : null
    } finally {
      server.close()
    }
  }
  try {
    assert.equal(await at(new Kept(folder, { lays: false }), 'zeros'), null, 'what a page made of nothing lies there for all')
    assert.equal(await at(new Kept(folder), 'a picture'), 'a picture')
    assert.equal(await at(new Kept(folder)), 'a picture')
    assert.equal(await at(new Kept(folder, { lays: false }), 'zeros'), 'a picture', 'a page that draws nothing has laid over a good one')
    assert.equal(await at(new Kept(folder, { maker: 'aaaaaaaaaaaa' })), null, 'somebody who makes them otherwise got those of before')

    const old = new Date(Date.now() - 48 * 3600_000)
    for (const other of ['shown', '6']) {
      mkdirSync(join(folder, other))
      utimesSync(join(folder, other), old, old)
    }
    new Kept(folder, { maker: 'bbbbbbbbbbbb' }).lay(name, Buffer.from('another'))
    assert.ok(!existsSync(join(folder, '6')) && existsSync(join(folder, 'shown')))
    assert.equal(readdirSync(folder).length, 3)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
