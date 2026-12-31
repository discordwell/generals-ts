/**
 * What of the simulation no judged run has ever reached.
 *
 *   node judge/coverage.ts <folder of reached lines> --source <GeneralsMD/Code of Electronic Arts' release> [--part GameLogic] [--lines]
 *
 * judge/battles.ts --coverage <folder> writes one file for each slice into it, any other run of judge/port.ts can, too: NODE_V8_COVERAGE=<raw> node judge/port.ts ..., then
 * node judge/coverage.ts <folder> --add <raw>. The list has the functions that were never called, by file, and how many lines of the others were never reached; --lines names them.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

interface Raw { result: { url: string; functions: { functionName: string; ranges: { startOffset: number; endOffset: number; count: number }[] }[] }[] }
/** For each file of the engine its text's checksum and its lines, one character each: "1" where something ran. */
interface Reached { runs: number; files: Record<string, { text: string; lines: string }> }

const engine = resolve(import.meta.dirname, '../src/engine')
const checksum = (text: string): string => createHash('md5').update(text).digest('hex').slice(0, 8)

/** Adds what V8 has written into the folder `raw` to the file `name` of `folder`, and takes `raw` away. */
export function addCoverage(raw: string, folder: string, name: string): void {
  const path = join(folder, `${name}.json`)
  const all: Reached = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as Reached : { runs: 0, files: {} }
  all.runs++
  for (const file of readdirSync(raw)) {
    for (const { url, functions } of (JSON.parse(readFileSync(join(raw, file), 'utf8')) as Raw).result) {
      const at = /\/src\/engine\/(\w+\.ts)$/.exec(url)?.[1]
      if (!at) continue
      const text = readFileSync(join(engine, at), 'utf8')
      const ran = new Uint8Array(text.length)
      for (const f of functions) for (const r of f.ranges) ran.fill(r.count ? 1 : 0, r.startOffset, r.endOffset)
      let start = 0
      const lines = text.split('\n').map(line => {
        const first = start + line.search(/\S|$/)
        start += line.length + 1
        return ran[first] ? '1' : '0'
      }).join('')
      const before = all.files[at]?.text === checksum(text) ? all.files[at].lines : null
      all.files[at] = { text: checksum(text), lines: before ? [...lines].map((c, i) => c === '1' || before[i] === '1' ? '1' : '0').join('') : lines }
    }
  }
  mkdirSync(folder, { recursive: true })
  writeFileSync(path, JSON.stringify(all))
  rmSync(raw, { recursive: true })
}

interface Func { name: string; from: number; to: number }

/** Functions and methods with a body of their own, by the way the code is laid out: a head at the left or two blanks in, and the closing brace below it. */
function functionsOf(lines: string[]): Func[] {
  const found: Func[] = []
  let owner = ''
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    owner = /^(?:export )?(?:abstract )?class (\w+)/.exec(line)?.[1] ?? (/^\}/.test(line) ? '' : owner)
    const free = /^(?:export )?function (\w+)/.exec(line)?.[1]
    const method = /^ {2}(?:(?:private|protected|public|static|override|async|get|set|readonly) )*(\w+)(?:<[^>]*>)?\(.*[{}]\s*(?:\/\/.*)?$/.exec(line)?.[1]
    const name = free ?? (method && !/^(if|for|while|switch|return)$/.test(method) ? method : undefined)
    if (!name) continue
    let to = i
    if (!/\}\s*(?:\/\/.*)?$/.test(line)) while (to + 1 < lines.length && lines[to] !== (free ? '}' : '  }')) to++
    found.push({ name: free || !owner ? name : `${owner}::${name}`, from: i, to })
  }
  return found
}

function list(folder: string, source: string, part: string, showLines: boolean): void {
  const folders = new Map<string, string>()
  for (const f of readdirSync(source, { recursive: true, encoding: 'utf8' })) if (f.endsWith('.cpp')) folders.set(basename(f).toLowerCase(), f)
  const runs = readdirSync(folder).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(folder, f), 'utf8')) as Reached)
  let functions = 0, never = 0, total = 0, unreached = 0
  const text: string[] = []
  for (const file of readdirSync(engine).filter(f => f.endsWith('.ts')).sort()) {
    const content = readFileSync(join(engine, file), 'utf8'), lines = content.split('\n')
    const origin = /^\/\/ Translated to TypeScript and changed: .*?(\w+\.cpp)/m.exec(content)?.[1]
    const where = origin && folders.get(origin.toLowerCase())
    if (!where?.includes(part)) continue
    // A run of another version of the file counts nothing: its lines are others.
    const same = runs.flatMap(r => r.files[file]?.text === checksum(content) ? [r.files[file].lines] : [])
    const ran = lines.map((_, i) => same.some(l => l[i] === '1'))
    const missing: string[] = [], parts: string[] = []
    for (const f of functionsOf(lines)) {
      const own = Array.from({ length: f.to - f.from + 1 }, (_, i) => f.from + i).filter(i => /\w/.test(lines[i]!) && !/^\s*(\/\/|\/?\*)/.test(lines[i]!))
      const inside = own.length > 1 ? own.slice(1) : own
      const not = inside.filter(i => !ran[i])
      functions++
      total += inside.length
      unreached += not.length
      if (not.length === inside.length) {
        never++
        missing.push(f.name)
      } else if (not.length) parts.push(showLines ? `${f.name} (${ranges(not)})` : `${f.name} (${not.length} of ${inside.length})`)
    }
    if (missing.length || parts.length) text.push(`${where}`, ...missing.length ? [`  never: ${missing.join(', ')}`] : [], ...parts.length ? [`  lines: ${parts.join(', ')}`] : [])
  }
  console.log(`${never} of ${functions} functions were never called, ${unreached} of ${total} lines never reached, in ${runs.reduce((n, r) => n + r.runs, 0)} runs\n\n${text.join('\n')}`)
}

const ranges = (lines: number[]): string => {
  const out: [number, number][] = []
  for (const l of lines) { const last = out.at(-1); if (last && l <= last[1] + 1) last[1] = l; else out.push([l, l]) }
  return out.map(([a, b]) => a === b ? a + 1 : `${a + 1}-${b + 1}`).join(' ')
}

if (process.argv[1] === import.meta.filename) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { source: { type: 'string' }, part: { type: 'string', default: '' }, lines: { type: 'boolean', default: false }, add: { type: 'string' } } })
  if (!positionals[0]) throw new Error('usage: node judge/coverage.ts <folder> --source <GeneralsMD/Code>')
  if (values.add) addCoverage(values.add, positionals[0], String(Date.now()))
  else list(positionals[0], values.source ?? (() => { throw new Error('--source is missing') })(), values.part, values.lines)
}
