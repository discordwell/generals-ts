/** FNV-1a of 64 bits, the lower half first. */
export function checksum(bytes: Uint8Array): [number, number] {
  let low = 0x84222325, high = 0xcbf29ce4
  for (let i = 0; i < bytes.length; i++) {
    low = (low ^ bytes[i]!) >>> 0
    const product = low * 0x1b3
    high = (high * 0x1b3 + Math.floor(product / 0x100000000) + low * 0x100) >>> 0
    low = product >>> 0
  }
  return [low, high]
}
