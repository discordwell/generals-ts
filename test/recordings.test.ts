import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Relay } from '../src/net/relay.ts'
import { Recordings } from '../tools/host/recordings.ts'

test('a game of many players with long names in other letters is recorded, and its name says who has won', async context => {
  const folder = mkdtempSync(join(tmpdir(), 'recordings-'))
  context.after(() => rmSync(folder, { recursive: true }))
  const players = Array.from({ length: 16 }, (_, i) => `Полководец${String(i).padStart(2, '0')}`)
  const relay = { list: [{ code: 'room', phase: 'playing', game: 1, seconds: 0, players, watchers: [] }], tokensOf: () => ['me'] } as unknown as Relay
  const recordings = new Recordings(folder, relay, () => {})
  recordings.look()
  const server = createServer((request, response) => void recordings.answer(request.url!.slice(1), request, response).catch(() => response.destroy()))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => server.close())
  const recording = Buffer.alloc(100)
  recording.write('GENREP')
  recording.writeUInt32LE(5000, 14)
  const place = `http://127.0.0.1:${(server.address() as AddressInfo).port}/room/1`
  assert.equal((await fetch(place, { headers: { seat: 'me' } })).status, 204, 'nobody has sent one yet')
  const answer = await fetch(place, { method: 'POST', headers: { seat: 'me', winners: encodeURIComponent(players[15]!) }, body: gzipSync(recording) })
  assert.equal(answer.status, 204)
  const [name, ...others] = readdirSync(folder)
  assert.deepEqual(others, [])
  assert.match(name!, /Полководец15 \(won\), .* \+\d+\.rep$/)
  // Somebody who came in the middle of it gets it from here, and nobody else.
  const whole = await fetch(place, { headers: { seat: 'me' } })
  assert.deepEqual(gunzipSync(Buffer.from(await whole.arrayBuffer())), recording)
  assert.equal((await fetch(place, { headers: { seat: 'another' } })).status, 404)
})
