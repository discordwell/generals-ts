import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchRecording } from '../src/browser/page/recording.ts'

const packed = async (...pieces: Uint8Array<ArrayBuffer>[]): Promise<Blob> => new Response(new Blob(pieces).stream().pipeThrough(new CompressionStream('gzip'))).blob()

test('the recording that another player has sent is unpacked up to a size and no further', async t => {
  t.mock.method(console, 'warn', () => {})
  const rooms = { address: 'ws://localhost/', token: [1] } as unknown as Parameters<typeof fetchRecording>[0]
  const answer = async (body: Blob): Promise<Uint8Array | null> => {
    t.mock.method(globalThis, 'fetch', async () => new Response(body))
    return fetchRecording(rooms, 'A 1')
  }
  assert.deepEqual(await answer(await packed(Uint8Array.of(1, 2, 3))), Uint8Array.of(1, 2, 3))
  assert.equal(await answer(new Blob(['none'])), null)
  const million = new Uint8Array(1 << 20)
  assert.equal(await answer(await packed(...Array.from({ length: 300 }, () => million))), null)
})
