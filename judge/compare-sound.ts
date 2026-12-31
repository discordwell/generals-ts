/**
 * Holds two lists of calls to the Miles Sound System against each other: the reference's (tools/original/sound.ts) and the port's (judge/sound.ts).
 *
 *   node judge/compare-sound.ts <reference> <port>
 */
import { readFileSync } from 'node:fs'

const [reference, port] = process.argv.slice(2)
if (!reference || !port) throw new Error('usage: node judge/compare-sound.ts <reference> <port>')
const [a, b] = [reference, port].map(file => readFileSync(file, 'utf8').trimEnd().split('\n')) as [string[], string[]]

/** Floats stand there with their bits. */
const bits = new DataView(new ArrayBuffer(4))
const legible = (line = '(end)'): string => line.replace(/(?<= )[0-9a-f]{8}\b/g, digits => {
  bits.setUint32(0, parseInt(digits, 16))
  return String(Number(bits.getFloat32(0).toPrecision(7)))
})

const longest = Math.max(a.length, b.length)
let same = 0
while (same < longest && a[same] === b[same]) same++
if (same === longest) {
  const starts = a.filter(line => /^\d+ AIL_start_/.test(line)).length
  console.log(`the same: ${a.length} calls until frame ${a.at(-1)!.split(' ')[0]}, ${starts} sounds started`)
} else {
  console.log(`DIFFERS at call ${same + 1} of ${a.length} and ${b.length}`)
  for (let i = Math.max(0, same - 5); i < Math.min(same + 10, longest); i++) console.log(`${a[i] === b[i] ? ' ' : '!'} ${legible(a[i]).slice(0, 100).padEnd(100)} | ${legible(b[i]).slice(0, 100)}`)
}
