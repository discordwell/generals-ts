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
import { parseArgs } from 'node:util'

export interface Part { name: string; sum: string; fields: string[] }
/** draws: who drew which random number since the frame before. Only a dump with all fields has them. */
export interface Frame { head: string; number: number; draws: string[]; clientDraws: string[]; parts: Part[] }
/** What is in one of the two only has no line on the other side. */
export interface Difference { part: string; first?: string; second?: string; place?: string }

/** The text of each frame of a dump. */
export async function* frameTexts(dump: AsyncIterable<Buffer>): AsyncGenerator<string> {
  let rest = ''
  for await (const piece of dump) {
    let from = Math.max(rest.length - 6, 0)
    rest += piece.toString('latin1')
    for (let at; (at = rest.indexOf('\nframe ', from)) !== -1; from = 0) {
      yield rest.slice(0, at + 1)
      rest = rest.slice(at + 1)
    }
  }
  if (rest.startsWith('frame ')) yield rest
}

export function parseFrame(text: string): Frame {
  const [head, ...lines] = text.split('\n') as [string, ...string[]]
  const frame: Frame = { head, number: Number(head.split(' ')[1]), draws: [], clientDraws: [], parts: [] }
  let fields: string[] = []
  for (const line of lines) {
    if (line.startsWith('. ')) fields.push(line)
    else if (line.startsWith('draw ')) (/ client-/.test(line) ? frame.clientDraws : frame.draws).push(line)
    // How many numbers the client has drawn: in both dumps or in none.
    else if (line.startsWith('client ')) frame.head += ` ${line}`
    else if (/^(block|object) /.test(line)) {
      const at = line.lastIndexOf(' ')
      frame.parts.push({ name: line.slice(0, at), sum: line.slice(at + 1), fields })
      fields = []
    }
  }
  return frame
}

export function differences(a: Frame, b: Frame): Difference[] {
  const wrong: Difference[] = []
  if (a.head !== b.head) wrong.push({ part: 'random numbers', first: a.head.slice(a.head.indexOf('draws')), second: b.head.slice(b.head.indexOf('draws')) })
  // The bounds and the number: nine digits in the reference's dump, all of them in the port's.
  const numbers = (draw: string | undefined): string | undefined => draw?.split(' ').slice(3).map(n => Math.fround(Number(n))).join(' ')
  for (const [one, two, whose] of [[a.draws, b.draws, ''], [a.clientDraws, b.clientDraws, ' of the client']] as const) {
    const at = Array.from({ length: Math.max(one.length, two.length) }, (_, i) => i).find(i => numbers(one[i]) !== numbers(two[i]))
    if (at !== undefined) wrong.push({ part: 'random numbers', place: `draw ${at + 1}${whose} in this frame`, first: one[at], second: two[at] })
  }
  const bytes = (field: string): string => field.slice(field.lastIndexOf(' ') + 1)
  const names = new Map(b.parts.map(p => [p.name, p]))
  for (const p of a.parts) {
    const q = names.get(p.name)
    names.delete(p.name)
    if (!q) wrong.push({ part: p.name, first: p.sum })
    else if (p.sum !== q.sum) {
      // The two may hand the same bytes over in pieces of another size, so the first byte that differs decides.
      let i = 0, j = 0, x = '', y = ''
      while (i < p.fields.length && j < q.fields.length) {
        x ||= bytes(p.fields[i]!)
        y ||= bytes(q.fields[j]!)
        const both = Math.min(x.length, y.length)
        if (x.slice(0, both) !== y.slice(0, both)) break
        x = x.slice(both)
        y = y.slice(both)
        if (!x) i++
        if (!y) j++
      }
      wrong.push(!p.fields.length || !q.fields.length ? { part: p.name, first: p.sum, second: q.sum } : { part: p.name, place: `field ${i + 1} of ${p.fields.length}`, first: p.fields[i], second: q.fields[j] })
    }
  }
  for (const [name, q] of names) wrong.push({ part: name, second: q.sum })
  return wrong
}

/** Function, file and line of an address in the reference's program. */
export const placeOf = (program: string, address: string): string => execFileSync('addr2line', ['-Cfe', program, `0x${address}`]).toString().trim().split('\n').join(' at ').replace(/\/work\//, '')

/** A field as somebody reads it: its kind, its value, and where the C++ hands it over. */
export function fieldText(line: string | undefined, program?: string, as?: string): string {
  if (!line) return 'nothing'
  if (!line.startsWith('. ')) return line
  const [, address, own, hex = ''] = line.split(' ') as [string, string, string, string?]
  // The port knows bytes only. The field beside it says what they are.
  const kind = own === 'raw' ? as ?? own : own
  const bytes = Buffer.from(hex, 'hex')
  const every = (size: number, read: (at: number) => number): string => Array.from({ length: Math.floor(bytes.length / size) }, (_, i) => read(i * size)).join(' ')
  const value = kind === 'f32' ? every(4, at => bytes.readFloatLE(at)) : kind === 'i32' ? every(4, at => bytes.readInt32LE(at)) : kind === 'u32' ? every(4, at => bytes.readUInt32LE(at))
    : kind === 'ascii' ? JSON.stringify(bytes.toString('latin1')) : hex
  return `${kind} ${value} (${program && /^[0-9a-f]+$/.test(address) ? placeOf(program, address) : address})`
}

export function differenceText(d: Difference, program?: string): string {
  if (d.second === undefined) return d.part === 'random numbers' ? `${d.part}: ${d.place}: ${d.first}  |  nothing` : `${d.part}: only in the first`
  if (d.first === undefined) return d.part === 'random numbers' ? `${d.part}: ${d.place}: nothing  |  ${d.second}` : `${d.part}: only in the second`
  if (d.part === 'random numbers' && !d.place) return `${d.first}  |  ${d.second}`
  return d.place ? `${d.part}: ${d.place}: ${fieldText(d.first, program)}  |  ${fieldText(d.second, program, d.first.split(' ')[2])}` : `${d.part}: differs`
}

if (process.argv[1] === import.meta.filename) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' } } })
  const [one, two] = positionals
  if (!one || !two) throw new Error('usage: node judge/compare.ts <dump> <dump> [--program <program>]')
  const other = frameTexts(createReadStream(two))
  let compared = 0
  for await (const text of frameTexts(createReadStream(one))) {
    const got = await other.next()
    if (got.done) { console.log(`the second dump ends before ${text.slice(0, text.indexOf(' draws'))}`); break }
    if (text !== got.value) {
      const a = parseFrame(text), b = parseFrame(got.value)
      if (a.number !== b.number) throw new Error(`FAILED: frame ${a.number} stands beside frame ${b.number}`)
      const wrong = differences(a, b)
      if (wrong.length) {
        console.log(`DIFFERS first at frame ${a.number}, after ${compared} frames that are the same:\n  ${wrong.slice(0, 12).map(d => differenceText(d, values.program)).join('\n  ')}${wrong.length > 12 ? `\n  and ${wrong.length - 12} more` : ''}`)
        process.exit(1)
      }
    }
    compared++
  }
  if (!compared) {
    console.log('FAILED: no frame to compare')
    process.exit(2)
  }
  console.log(`the same in all ${compared} frames`)
}
