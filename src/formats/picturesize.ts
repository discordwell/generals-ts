// How large a picture is, read from the head of its file and before anybody unpacks it: one of a few kilobytes can have a billion points.

export interface PictureSize { type: 'image/png' | 'image/jpeg' | 'image/webp'; width: number; height: number }

const starts = (bytes: Uint8Array, at: number, letters: string): boolean => [...letters].every((letter, i) => bytes[at + i] === letter.charCodeAt(0))

/** Null when it is no PNG, JPEG or WebP. What moves in it is not looked at: nobody here shows more than the first picture. */
export function pictureSize(bytes: Uint8Array): PictureSize | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (bytes.length >= 30 && starts(bytes, 0, '\x89PNG\r\n\x1a\n') && starts(bytes, 12, 'IHDR')) return { type: 'image/png', width: view.getUint32(16), height: view.getUint32(20) }
  if (bytes.length >= 30 && starts(bytes, 0, 'RIFF') && starts(bytes, 8, 'WEBP')) {
    const three = (at: number): number => view.getUint16(at, true) | bytes[at + 2]! << 16
    if (starts(bytes, 12, 'VP8X')) return { type: 'image/webp', width: three(24) + 1, height: three(27) + 1 }
    if (starts(bytes, 12, 'VP8L')) return { type: 'image/webp', width: (view.getUint32(21, true) & 0x3fff) + 1, height: (view.getUint32(21, true) >>> 14 & 0x3fff) + 1 }
    if (starts(bytes, 12, 'VP8 ')) return { type: 'image/webp', width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff }
    return null
  }
  if (bytes.length < 4 || view.getUint16(0) !== 0xffd8) return null
  for (let at = 2; at + 9 <= bytes.length && bytes[at] === 0xff;) {
    const kind = bytes[at + 1]!
    if (kind === 0xff) at++ // Filled up
    else if (kind >= 0xc0 && kind <= 0xcf && kind !== 0xc4 && kind !== 0xc8 && kind !== 0xcc) return { type: 'image/jpeg', width: view.getUint16(at + 7), height: view.getUint16(at + 5) }
    else at += 2 + view.getUint16(at + 2)
  }
  return null
}
