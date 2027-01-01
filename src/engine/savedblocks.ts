// Ours and not translated: a saved game as its blocks, without loading it.

/** Of a game that the engine in Rust has saved: how many steps a second it has. All frames in its blocks are such steps. */
export const STEPS_BLOCK_STRING = 'CHUNK_RustSteps'

/** The blocks of a saved game by their names. Of a file that is cut off those that are there: whoever loads it says then what is wrong with it. */
export function blocksOf(bytes: Uint8Array): Map<string, Uint8Array> {
  const blocks = new Map<string, Uint8Array>(), view = new DataView(bytes.buffer, bytes.byteOffset)
  for (let at = 0; at < bytes.length;) {
    const length = bytes[at]!, name = String.fromCharCode(...bytes.subarray(at + 1, at + 1 + length))
    at += 1 + length
    if (name === 'SG_EOF' || at + 4 > bytes.length) break
    const size = view.getInt32(at, true)
    if (size < 0) break
    blocks.set(name, bytes.subarray(at + 4, at + 4 + size))
    at += 4 + size
  }
  return blocks
}

/** 0: the engine in TypeScript has written it, or the original. */
export const stepsOfFile = (file: Uint8Array): number => blocksOf(file).get(STEPS_BLOCK_STRING)?.[0] ?? 0
