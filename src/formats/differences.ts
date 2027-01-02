// A file in which rows of numbers are written as differences, so that it gets smaller when it is packed (tools/models/differences.ts). A head says which rows those are, and behind it comes the file with these rows changed in their places. A file without
// that head is as it always was.
//
// The head: 'ROWS', how many there are, and for each of them where it begins in the file, how many numbers it has, how many bytes a number has, `by`, whether it lies apart, and an empty byte. They follow each other, and none lies on another.
// Each number is the difference from the one `by` before it, with the sign in its lowest bit: 0, -1, 1, -2. Apart means that first come numbers 0, `by`, 2 * `by`, then 1, `by` + 1 and so on, and of all of them the lowest byte first.

export const ROWS = 0x53574f52, HEAD = 8, ROW = 12
export interface Row { at: number; count: number; size: number; by: number; isApart: boolean }
const KINDS: Record<number, { new (buffer: ArrayBuffer, at: number, count: number): Uint8Array | Uint16Array | Uint32Array }> = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }

/** The file itself. Throws when the head makes no sense. */
export function addedUp(written: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const head = new DataView(written.buffer, written.byteOffset, written.length)
  if (written.length < HEAD || head.getUint32(0, true) !== ROWS) return written
  const begins = HEAD + ROW * head.getUint32(4, true), from = written.subarray(begins), file = from.slice()
  for (let row = HEAD, end = 0; row < begins; row += ROW) {
    const at = head.getUint32(row, true), count = head.getUint32(row + 4, true), size = head.getUint8(row + 8), by = head.getUint8(row + 9), isApart = head.getUint8(row + 10) === 1, Kind = KINDS[size]
    if (!Kind || by === 0 || at < end || at + count * size > file.length) throw new Error('its rows of numbers are not as its head says')
    end = at + count * size
    const numbers = new Kind(file.buffer, at, count), step = isApart ? count : 1
    for (let first = 0, next = 0; first < by; first++) {
      for (let i = first, sum = 0; i < count; i += by) {
        const place = at + (isApart ? next++ : i * size)
        let number = from[place]!
        if (size > 1) number |= from[place + step]! << 8
        if (size > 2) number |= (from[place + 2 * step]! << 16) | (from[place + 3 * step]! << 24)
        numbers[i] = sum = (sum + ((number >>> 1) ^ -(number & 1))) | 0
      }
    }
  }
  return file
}
