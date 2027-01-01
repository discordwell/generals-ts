// SHA-256 (FIPS 180-4) as 64 letters: the same sum that `sha256sum` and GitHub say. The browser's own is there only with https, and a page may come from a friend's machine without it.

const PRIMES = Array.from({ length: 400 }, (_, n) => n).filter(n => n > 1 && Array.from({ length: n }, (_, i) => i).every(i => i < 2 || n % i !== 0)).slice(0, 64)
/** The first 32 bits behind the point of a root */
const behindPoint = (root: number): number => Math.floor((root % 1) * 0x100000000) | 0
const K = Int32Array.from(PRIMES, n => behindPoint(Math.cbrt(n)))
const H = Int32Array.from(PRIMES.slice(0, 8), n => behindPoint(Math.sqrt(n)))

export function sha256(bytes: Uint8Array): string {
  const h = Int32Array.from(H), w = new Int32Array(64), last = new Uint8Array(128)
  const whole = bytes.length & ~63, rest = bytes.length - whole, end = rest < 56 ? 64 : 128
  last.set(bytes.subarray(whole))
  last[rest] = 0x80
  const length = new DataView(last.buffer)
  length.setUint32(end - 8, Math.floor(bytes.length / 0x20000000))
  length.setUint32(end - 4, (bytes.length * 8) >>> 0)
  const blocks = (from: Uint8Array, until: number): void => {
    for (let at = 0; at < until; at += 64) {
      for (let i = 0; i < 16; i++) w[i] = from[at + 4 * i]! << 24 | from[at + 4 * i + 1]! << 16 | from[at + 4 * i + 2]! << 8 | from[at + 4 * i + 3]!
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15]!, b = w[i - 2]!
        w[i] = w[i - 16]! + w[i - 7]! + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10)
      }
      let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!, e = h[4]!, f = h[5]!, g = h[6]!, last = h[7]!
      for (let i = 0; i < 64; i++) {
        const one = last + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i]! + w[i]! | 0
        const two = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0
        last = g, g = f, f = e, e = d + one | 0, d = c, c = b, b = a, a = one + two | 0
      }
      for (const [i, n] of [a, b, c, d, e, f, g, last].entries()) h[i] = h[i]! + n
    }
  }
  blocks(bytes, whole)
  blocks(last, end)
  return Array.from(h, n => (n >>> 0).toString(16).padStart(8, '0')).join('')
}
