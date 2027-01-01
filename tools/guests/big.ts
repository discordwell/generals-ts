// Writes a .big archive, for copies of the game that are made up.

export interface Packed {
  name: string
  content: string | Uint8Array
}

export function writeBig(files: readonly Packed[]): Buffer {
  const packed = files.map(({ name, content }) => ({ name: Buffer.from(`${name}\0`, 'latin1'), content: typeof content === 'string' ? Buffer.from(content, 'latin1') : content }))
  const head = Buffer.alloc(packed.reduce((sum, { name }) => sum + 8 + name.length, 16))
  let at = 16, place = head.length
  for (const { name, content } of packed) {
    head.writeUInt32BE(place, at)
    head.writeUInt32BE(content.length, at + 4)
    name.copy(head, at + 8)
    at += 8 + name.length
    place += content.length
  }
  head.write('BIGF')
  head.writeUInt32LE(place, 4)
  head.writeUInt32BE(files.length, 8)
  head.writeUInt32BE(head.length, 12)
  return Buffer.concat([head, ...packed.map(({ content }) => content)])
}
