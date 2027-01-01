// A program in Rust for several threads (src/rust/program.ts): the first one waits for what the others are at, and hears no messages meanwhile.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from '../src/rust/program.ts'
import { nodeHelper } from '../tools/rust.ts'

const sized = (bytes: number[]): number[] => [bytes.length, ...bytes]
const text = (words: string): number[] => sized([...Buffer.from(words)])
const section = (kind: number, bytes: number[]): number[] => [kind, ...sized(bytes)]
const I32 = 0x7f, FUNCTION = 0

/** `go` starts a thread, which fails at once, and waits as Rust's library does. It looks a hundred million times and goes on then, so that nobody waits for ever when the test fails. */
const program = Uint8Array.from([
  0, 97, 115, 109, 1, 0, 0, 0,
  ...section(1, [4, 0x60, 0, 1, I32, 0x60, 2, I32, I32, 0, 0x60, 0, 0, 0x60, 1, I32, 1, I32]),
  ...section(2, [3,
    ...text('env'), ...text('memory'), 2, 3, 1, 0x80, 0x80, 4, // 1 to 65536 pages, shared
    ...text('wasi_snapshot_preview1'), ...text('sched_yield'), FUNCTION, 0,
    ...text('wasi'), ...text('thread-spawn'), FUNCTION, 3]),
  ...section(3, [2, 1, 2]),
  ...section(7, [2, ...text('wasi_thread_start'), FUNCTION, 2, ...text('go'), FUNCTION, 3]),
  ...section(10, [2,
    ...sized([0, 0x00, 0x0b]), // unreachable
    ...sized([1, 1, I32, 0x41, 0, 0x10, 1, 0x1a, // spawn(0)
      0x03, 0x40, 0x10, 0, 0x1a, // loop: sched_yield()
      0x20, 0, 0x41, 1, 0x6a, 0x22, 0, 0x41, 0x80, 0xc2, 0xd7, 0x2f, 0x48, 0x0d, 0, 0x0b, 0x0b])]),
])

test('whoever waits for a thread that has failed hears of it', async () => {
  const helper = nodeHelper()
  try {
    const { exports } = await load(new WebAssembly.Module(program), { words: ['test'], print: () => {} }, [helper], { share: [] })
    assert.throws(() => (exports['go'] as () => void)(), /unreachable/)
  } finally {
    helper.end()
  }
})
