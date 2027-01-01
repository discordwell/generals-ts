import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { type ClientRequest, createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Relay } from '../src/net/relay.ts'
import { Recordings } from '../tools/host/recordings.ts'

/** One that says it has so many frames. */
function recordingOf(frames: number, mark = '', size = 100): Buffer {
  const recording = Buffer.alloc(size)
  recording.write('GENREP')
  recording.writeUInt32LE(frames, 14)
  recording.write(mark, 20)
  return recording
}
interface Sent { game?: number; seat?: string; frames?: number; winner?: string; isHere?: boolean }
/** The server of somebody who hosts a room, in which so many games have been played for so many seconds. */
async function begin(context: TestContext, { seconds = 200, games = 1, players = ['A', 'B'], codes = ['room'] }: { seconds?: number; games?: number; players?: string[]; codes?: string[] } = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'recordings-'))
  const list = [{ code: 'room', phase: 'playing', game: 1, seconds, players, watchers: [] }]
  const recordings = new Recordings(folder, { list, codes, tokensOf: () => ['me', 'you', 'one', 'two', 'three'] } as unknown as Relay, () => {})
  for (; list[0]!.game <= games; ++list[0]!.game) recordings.look()
  const server = createServer((request, response) => void recordings.answer(request.url!.slice(1), request, response, request.headers.here === 'yes').catch(() => response.destroy()))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  context.after(() => {
    server.close()
    server.closeAllConnections()
    rmSync(folder, { recursive: true })
  })
  const place = `http://127.0.0.1:${(server.address() as AddressInfo).port}/room/`
  const headersOf = ({ seat = 'me', winner = '', isHere = false }: Sent): Record<string, string> => ({ seat, winners: encodeURIComponent(winner), here: isHere ? 'yes' : 'no' })
  return {
    place, names: () => readdirSync(folder), read: (name: string) => readFileSync(join(folder, name)),
    /** As a page does it, or without the question before. */
    async send(recording: Buffer, sent: Sent = {}, packed = gzipSync(recording)): Promise<number> {
      const { game = 1, frames } = sent, headers = headersOf(sent)
      if (frames !== undefined && (await fetch(`${place}${game}?frames=${frames}`, { headers })).status !== 200) return 0
      return fetch(`${place}${game}`, { method: 'POST', headers, body: packed }).then(({ status }) => status, () => 0)
    },
    /** One that never comes to its end. */
    async hang(seat: string, frames: number): Promise<ClientRequest> {
      assert.equal((await fetch(`${place}1?frames=${frames}`, { headers: headersOf({ seat }) })).status, 200)
      const sending = request(`${place}1`, { method: 'POST', headers: { ...headersOf({ seat }), 'content-length': 1000 } }).on('error', () => {})
      sending.write('a')
      context.after(() => sending.destroy())
      await new Promise(resolve => setTimeout(resolve, 50))
      return sending
    },
  }
}

test('a game of many players with long names in other letters is recorded, and its name says who has won', async context => {
  const players = Array.from({ length: 16 }, (_, i) => `Полководец${String(i).padStart(2, '0')}`)
  const { place, names, send } = await begin(context, { players })
  assert.equal((await fetch(`${place}1`, { headers: { seat: 'me' } })).status, 204, 'nobody has sent one yet')
  const recording = recordingOf(5000)
  assert.equal(await send(recording, { winner: players[15]! }), 204)
  const [name, ...others] = names()
  assert.deepEqual(others, [])
  assert.match(name!, /Полководец15 \(won\), .* \+\d+\.rep$/)
  // Somebody who came in the middle of it gets it from here, and nobody else.
  const whole = await fetch(`${place}1`, { headers: { seat: 'me' } })
  assert.deepEqual(gunzipSync(Buffer.from(await whole.arrayBuffer())), recording)
  assert.equal((await fetch(`${place}1`, { headers: { seat: 'another' } })).status, 404)
})

test('the longest one stays, and one that is longer than the game was is none', async context => {
  const { names, read, send } = await begin(context)
  await send(recordingOf(3000, 'short'), { seat: 'me', frames: 3000 })
  await send(recordingOf(4_000_000_000, 'false'), { seat: 'you' })
  await send(recordingOf(5000, 'long'), { seat: 'one', frames: 5000 })
  await send(recordingOf(4000, 'middle'), { seat: 'two' })
  assert.deepEqual(names().map(name => read(name).toString('latin1', 20, 24)), ['long'])
})

test('nobody puts anything in the place of what the page of the host has sent, and a longer one lies beside it', async context => {
  const { names, read, send } = await begin(context)
  const marks = (): string[] => names().map(name => read(name).toString('latin1', 20, 23)).sort()
  await send(recordingOf(6010, 'bad'), { seat: 'you' })
  await send(recordingOf(6000, 'own'), { isHere: true, frames: 6000 })
  assert.deepEqual(marks(), ['own'])
  await send(recordingOf(6020, 'bad'), { seat: 'you' })
  assert.deepEqual(marks(), ['own'])
  await send(recordingOf(9000, 'one'), { seat: 'one', frames: 9000 })
  assert.deepEqual(marks(), ['one', 'own'])
})

test('what is no recording takes no room away from those that are', async context => {
  const { names, send } = await begin(context, { games: 10 })
  const empty = Buffer.alloc(32 << 20), packed = gzipSync(empty)
  for (let time = 0; time < 70; ++time) await send(empty, { seat: 'you', game: 1 + time % 9 }, packed)
  assert.deepEqual(names(), [])
  await send(recordingOf(5000), { game: 10, frames: 5000 })
  assert.equal(names().length, 1)
})

test('many that come slowly at once do not fill the memory, and keep neither a longer one away nor that of the host', async context => {
  const { names, send, hang } = await begin(context)
  for (const seat of ['one', 'two', 'three']) await hang(seat, 5000)
  assert.equal(await send(recordingOf(5000), { seat: 'you', frames: 5000 }), 0, 'three are enough')
  assert.equal(await send(recordingOf(6000), { seat: 'you', frames: 6000 }), 204)
  assert.equal(names().length, 1)
  assert.equal(await send(recordingOf(5900), { isHere: true, frames: 5900 }), 204)
  assert.equal(names().length, 1)
})

test('games in rooms that players have made for themselves leave room for those of the host', async context => {
  const folder = mkdtempSync(join(tmpdir(), 'recordings-'))
  context.after(() => rmSync(folder, { recursive: true }))
  const now = { code: 'theirs', phase: 'playing', game: 1, seconds: 200, players: ['A'], watchers: [] }
  const recordings = new Recordings(folder, { list: [now], codes: ['ours'], tokensOf: () => ['me'] } as unknown as Relay, () => {})
  for (; now.game <= 2000; ++now.game) recordings.look()
  Object.assign(now, { code: 'ours', game: 1 })
  recordings.look()
  let status = 0
  const response = { writeHead: (is: number) => (status = is, { end() {} }) }
  await recordings.answer('ours/1?frames=5000', { method: 'GET', headers: { seat: 'me' } } as never, response as never)
  assert.equal(status, 200)
})
