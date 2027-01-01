/**
 * Lets both engines go on from the same saved game, whole or with the same parts missing, and says which objects then stand differently, and in which field.
 *
 *   node judge/rustframes.ts <folder of Zero Hour, with Generals in ZH_Generals> <file.sav> --last 6010 [--turns PhysicsBehavior] [--parts touch] [--holes damage,make] [--show 510,511]
 *
 *   node judge/rustframes.ts <folder> --start "SETTINGS" --last 30       both begin this skirmish themselves, by the settings as judge/start.ts has them: the Rust engine by its crate start
 *
 * --turns, --parts and --holes are those of judge/holes.ts. Without them everything runs: what the Rust engine does not have yet it names at the end. Of the last frame each object is compared field by field; --show has what stands
 * around the first difference of these objects, or says that they are the same. A saved game comes from judge/port.ts, --save 100 --to <folder>, out of a recording too.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { last: { type: 'string' }, turns: { type: 'string', default: 'all' }, parts: { type: 'string', default: 'all' }, holes: { type: 'string', default: '' }, show: { type: 'string' }, start: { type: 'string' } } })
const [game, file] = positionals
if (!game || !(file || values.start) || !values.last) throw new Error('usage: node judge/rustframes.ts <folder of Zero Hour> <file.sav> --last <frame>')
const last = Number(values.last), shown = new Set(values.show?.split(','))
const out = mkdtempSync(join(tmpdir(), 'rustframes-'))
const root = resolve(import.meta.dirname, '..')

/** A field: who wrote it, its bytes as hexadecimal digits, and where they begin among those of the object. */
interface Field { name: string; bytes: string; at: number }
interface Thing { template: string; sum: string; fields: Field[]; bytes: string }
interface Frame { head: string; things: Map<string, Thing> }
function read(path: string): Map<number, Frame> {
  const frames = new Map<number, Frame>()
  let frame: Frame | null = null
  let fields: Field[] = [], bytes = ''
  for (const line of readFileSync(path, 'latin1').split('\n')) {
    const words = line.split(' ')
    if (line.startsWith('frame ')) frames.set(Number(words[1]), frame = { head: line, things: new Map() })
    else if (line.startsWith('. ')) {
      // What GameLogic writes between two objects is its own.
      if (line.includes('@gamelogic.ts')) continue
      const piece = line.slice(line.lastIndexOf(' ') + 1)
      fields.push({ name: words[1]!, bytes: piece, at: bytes.length })
      bytes += piece
    } else if (line.startsWith('object ') || line.startsWith('block ')) {
      if (line.startsWith('object ')) frame!.things.set(words[1]!, { template: words[2]!, sum: words.at(-1)!, fields, bytes })
      fields = []
      bytes = ''
    }
  }
  return frames
}

try {
  const [theirs, ours, beside] = [join(out, 'ts.txt'), join(out, 'rust.txt'), join(out, 'beside')]
  const detail = `${last}-${last}`
  execFileSync(process.execPath, [join(root, 'judge/port.ts'), game, '--start', values.start ? `skirmish ${values.start}` : `load ${resolve(file!)}`, '--last', `${last}`, '--detail', detail, '--dump', theirs, '--beside', beside, '--turns', values.turns, '--parts', values.parts, '--holes', values.holes], { stdio: ['ignore', 'ignore', 'inherit'] })
  const a = read(theirs)
  const loaded = [...a.values()][0]!
  const generals = resolve(game, 'ZH_Generals')
  // While it loads, this engine draws random numbers: the other one draws as many.
  const said = execFileSync(join(root, 'rust/x'), [...values.start ? ['run', 'start', values.start] : ['run', 'saves', 'frames', resolve(file!), `beside=${beside}`, `turns=${values.turns}`, `parts=${values.parts}`, `holes=${values.holes}`, `draws=${loaded.head.split(' ')[3]}`], `last=${last}`, `detail=${detail}`, `dump=${ours}`],
    { env: { ...process.env, ZEROHOUR: resolve(game), GENERALS: existsSync(generals) ? generals : '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  const b = read(ours)
  for (const [number, { head, things }] of b) {
    const other = a.get(number)
    if (!other) continue
    const wrong = [...things].filter(([id, it]) => other.things.get(id)?.sum !== it.sum).length + [...other.things.keys()].filter(id => !things.has(id)).length
    console.log(`frame ${number}: ${things.size - wrong} of ${other.things.size} objects the same${head === other.head ? '' : `, other random numbers: ${other.head} | ${head}`}`)
  }
  const kinds = new Map<string, string[]>()
  const around = (it: Thing, at: number): number => it.fields.findLastIndex(field => field.at <= at)
  for (const [id, one] of a.get(last)!.things) {
    const two = b.get(last)?.things.get(id)
    if (!two) { console.log(`  only in TypeScript: ${id} ${one.template}`); continue }
    const isShown = shown.has(id)
    if (one.bytes === two.bytes) {
      if (isShown) console.log(`  the same: ${id} ${one.template}`)
      continue
    }
    let at = 0
    while (one.bytes[at] === two.bytes[at]) at++
    const [i, j] = [around(one, at), around(two, at)]
    const key = `${one.fields[i]!.name} | ${two.fields[j]!.name}`
    kinds.set(key, [...kinds.get(key) ?? [], `${id} ${one.template}: ${one.fields[i]!.bytes.slice(0, 48)} | ${two.fields[j]!.bytes.slice(0, 48)}`])
    if (isShown) console.log(`  not the same: ${id} ${one.template}`)
    if (isShown) for (const [it, k] of [[one, i], [two, j]] as const) console.log(it.fields.slice(Math.max(k - 8, 0), k + 8).map(field => `    ${field.name} ${field.bytes.slice(0, 96)}`).join('\n'), '\n')
  }
  for (const id of b.get(last)?.things.keys() ?? []) if (!a.get(last)!.things.has(id)) console.log(`  only in Rust: ${id}`)
  for (const [key, which] of [...kinds].sort((x, y) => y[1].length - x[1].length)) console.log(`  ${which.length} differ first in ${key}, as ${which[0]}`)
  console.log(said.trim())
} finally { rmSync(out, { recursive: true, force: true }) }
