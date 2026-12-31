/**
 * Holds two dumps of the simulation against each other and names the first frame, block or object, and field that differ.
 *
 *   node judge/compare.ts <dump> <dump> [--program <the reference's program>]
 *
 * A dump is what tools/original/judge.patch writes with GENERALS_JUDGE, or the port. With --program the address of a field becomes file and line.
 * A dump that is empty, or shares no frame with the other, is FAILED and never the same.
 */
import { execFileSync } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'

interface Part { name: string; sum: string; fields: string[] }
interface Frame { head: string; number: number; parts: Part[] }

async function* frames(path: string): AsyncGenerator<Frame> {
  let frame: Frame | null = null
  let fields: string[] = []
  for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
    if (line.startsWith('. ')) fields.push(line)
    else if (line.startsWith('frame ')) {
      if (frame) yield frame
      frame = { head: line, number: Number(line.split(' ')[1]), parts: [] }
      fields = []
    } else if (frame && /^(block|object) /.test(line)) {
      const at = line.lastIndexOf(' ')
      frame.parts.push({ name: line.slice(0, at), sum: line.slice(at + 1), fields })
      fields = []
    }
  }
  if (frame) yield frame
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' } } })
const [one, two] = positionals
if (!one || !two) throw new Error('usage: node judge/compare.ts <dump> <dump> [--program <program>]')

/** A field as somebody reads it: where the C++ hands it over, its kind, and its value. */
function shown(line: string | undefined): string {
  if (!line) return 'nothing'
  const [, address, kind, hex = ''] = line.split(' ') as [string, string, string, string?]
  const bytes = Buffer.from(hex, 'hex')
  const every = (size: number, read: (at: number) => number): string => Array.from({ length: Math.floor(bytes.length / size) }, (_, i) => read(i * size)).join(' ')
  const value = kind === 'f32' ? every(4, at => bytes.readFloatLE(at)) : kind === 'i32' ? every(4, at => bytes.readInt32LE(at)) : kind === 'u32' ? every(4, at => bytes.readUInt32LE(at))
    : kind === 'ascii' ? JSON.stringify(bytes.toString('latin1')) : hex
  const place = values.program ? execFileSync('addr2line', ['-Cfe', values.program, `0x${address}`]).toString().trim().split('\n').join(' at ').replace(/\/work\//, '') : address
  return `${kind} ${value} (${place})`
}

const other = frames(two)
let compared = 0
for await (const a of frames(one)) {
  const got = await other.next()
  if (got.done) { console.log(`the second dump ends before frame ${a.number}`); break }
  const b = got.value
  if (a.number !== b.number) throw new Error(`FAILED: frame ${a.number} stands beside frame ${b.number}`)
  const wrong: string[] = []
  if (a.head !== b.head) wrong.push(`${a.head.slice(a.head.indexOf('draws'))}  |  ${b.head.slice(b.head.indexOf('draws'))}`)
  const names = new Map(b.parts.map(p => [p.name, p]))
  for (const p of a.parts) {
    const q = names.get(p.name)
    names.delete(p.name)
    if (!q) wrong.push(`${p.name}: only in the first`)
    else if (p.sum !== q.sum) {
      const at = p.fields.findIndex((f, i) => f.split(' ').slice(2).join(' ') !== q.fields[i]?.split(' ').slice(2).join(' '))
      wrong.push(`${p.name}: ${p.fields.length ? `field ${at + 1} of ${p.fields.length}: ${shown(p.fields[at])}  |  ${shown(q.fields[at])}` : 'differs'}`)
    }
  }
  for (const name of names.keys()) wrong.push(`${name}: only in the second`)
  if (wrong.length) {
    console.log(`DIFFERS first at frame ${a.number}, after ${compared} frames that are the same:\n  ${wrong.slice(0, 12).join('\n  ')}${wrong.length > 12 ? `\n  and ${wrong.length - 12} more` : ''}`)
    process.exit(1)
  }
  compared++
}
if (!compared) {
  console.log('FAILED: no frame to compare')
  process.exit(2)
}
console.log(`the same in all ${compared} frames`)
