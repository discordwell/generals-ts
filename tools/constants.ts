/**
 * Writes the constants of the engine's headers, `#define` and `const`, that are a number or a text and that the code uses.
 *
 *   node tools/constants.ts <GeneralsMD/Code of Electronic Arts> > src/engine/constants.ts
 *
 * clang's preprocessor says which of them a release build has. An operation in float is rounded, one in double is not, and one in int cuts off.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { electronicArts, including, LOOSE, run, wordsOfCode } from './clang.ts'
import * as enums from '../src/engine/enums.ts'

const code = process.argv[2]
if (!code) throw new Error('usage: node tools/constants.ts <GeneralsMD/Code>')
const source = electronicArts('constants', code)
const { stdout } = await run('clang++', [...source.flags, ...LOOSE, '-E', '-dD', including('constants', source.headers)], { maxBuffer: 1 << 28 })

const present = new Set<string>()
for (const f of readdirSync('src/engine').filter(f => f.endsWith('.ts') && f !== 'constants.ts')) {
  for (const m of readFileSync(join('src/engine', f), 'utf8').matchAll(/^export (?:abstract )?(?:const|class|function|interface|type|let) (\w+)/gm)) present.add(m[1]!)
}

const found = new Map<string, { text: string; file: string }>()
let file = ''
let depth = 0
for (const line of stdout.split('\n')) {
  const marker = /^# \d+ "([^"]*)"/.exec(line)
  if (marker) { file = marker[1]!; continue }
  const mine = /\/GameEngine\/Include\/((Common|GameLogic|GameClient)\/|GameNetwork\/NetworkDefs\.h)|\/Lib\/BaseType\.h$/.test(file)
  const define = /^#define (\w+) (.+)$/.exec(line)
  const constant = depth === 0 ? /^\s*(?:static |extern )?const\s+(?:char ?\*\s*(?:const\s+)?|\w+\s+)(\w+)\s*=\s*([^;]+);/.exec(line) : null
  const hit = define ?? constant
  if (mine && hit) found.set(hit[1]!, { text: hit[2]!.replace(/\/\/.*|\/\*.*?\*\//g, '').trim(), file: file.replace(/.*\/Include\//, '') })
  if (!line.startsWith('#')) depth += (line.match(/\{/g)?.length ?? 0) - (line.match(/\}/g)?.length ?? 0)
}

type Value = { type: 'int' | 'uint' | 'float' | 'double' | 'text'; value: number | string }
const flat = new Map<string, number>()
for (const [name, value] of Object.entries(enums)) {
  if (typeof value === 'number') flat.set(name, value)
  else if (value && typeof value === 'object' && !Array.isArray(value)) for (const [k, v] of Object.entries(value)) if (typeof v === 'number') flat.set(k, v)
}

function evaluate(text: string, seen: string[] = []): Value | null {
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|0[xX][\da-fA-F]+[uUlL]*|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fFuUlL]*|\w+|<<|>>|[-+*/%()|&~]|\S/g) ?? []
  let at = 0
  const rank = { int: 0, uint: 1, float: 2, double: 3, text: 4 }
  const finish = (type: Value['type'], n: number): Value => ({ type, value: type === 'float' ? Math.fround(n) : type === 'int' ? n | 0 : type === 'uint' ? n >>> 0 : n })
  const atom = (): Value | null => {
    const t = tokens[at++]
    if (t === undefined) return null
    if (t[0] === '"') return { type: 'text', value: JSON.parse(t) as string }
    if (t === '(') {
      if (/^(Int|Real|UnsignedInt|int|float)$/.test(tokens[at] ?? '') && tokens[at + 1] === ')') {
        const type = tokens[at]!
        at += 2
        const v = atom()
        return v && typeof v.value === 'number' ? finish(/Real|float/.test(type) ? 'float' : type === 'UnsignedInt' ? 'uint' : 'int', Math.trunc(v.value) === v.value || /Real|float/.test(type) ? v.value : Math.trunc(v.value)) : null
      }
      const v = level(0)
      return tokens[at++] === ')' ? v : null
    }
    if (t === '-' || t === '~') {
      const v = atom()
      return v && typeof v.value === 'number' ? finish(v.type, t === '-' ? -v.value : ~v.value) : null
    }
    if (/^0[xX]/.test(t)) { const n = parseInt(t, 16); return finish(n > 0x7fffffff || /[uU]/.test(t) ? 'uint' : 'int', n) }
    if (/^[\d.]/.test(t)) return /[.eE]/.test(t) ? finish(/[fF]$/.test(t) ? 'float' : 'double', parseFloat(t)) : finish(/[uU]/.test(t) ? 'uint' : 'int', parseInt(t, 10))
    if (seen.includes(t)) return null
    if (found.has(t)) return evaluate(found.get(t)!.text, [...seen, t])
    return flat.has(t) ? finish('int', flat.get(t)!) : null
  }
  const LEVELS = [['|'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '%']]
  const level = (l: number): Value | null => {
    if (l === LEVELS.length) return atom()
    let a = level(l + 1)
    while (a && LEVELS[l]!.includes(tokens[at] ?? '')) {
      const op = tokens[at++]!
      const b = level(l + 1)
      if (!b || typeof a.value !== 'number' || typeof b.value !== 'number') return null
      const type = rank[a.type] > rank[b.type] ? a.type : b.type
      const [x, y] = [a.value, b.value]
      const n = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : op === '/' ? (rank[type] < 2 ? Math.trunc(x / y) : x / y) : op === '%' ? x % y : op === '|' ? x | y : op === '&' ? x & y : op === '<<' ? x << y : x >> y
      a = finish(type, n)
    }
    return a
  }
  const v = level(0)
  return at === tokens.length ? v : null
}

/** A float with as few digits as give the same float. */
function digits(f: number): string {
  for (let d = 1; d <= 9; d++) {
    const short = Number(f.toPrecision(d))
    if (Math.fround(short) === f) return short === f ? String(short) : `Math.fround(${short})`
  }
  return String(f)
}

const words = wordsOfCode('constants.ts')
const lines: string[] = []
const left: string[] = []
let head = ''
for (const [name, { text, file }] of [...found].sort((a, b) => (a[1].file < b[1].file ? -1 : a[1].file > b[1].file ? 1 : 0))) {
  if (present.has(name) || !words.has(name) || /^(DIK_|DEFINE_|_)/.test(name)) continue
  const v = evaluate(text)
  if (!v) { left.push(name); continue }
  if (file !== head) lines.push(`\n// ${head = file}`)
  lines.push(`export const ${name} = ${typeof v.value === 'string' ? `'${v.value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'` : v.type === 'float' ? digits(v.value) : v.value}`)
}
const notice = readFileSync(join(code, 'GameEngine/Include/Common/KindOf.h'), 'latin1').split('*/')[0]!.replaceAll('\r', '')
process.stdout.write(`${notice}*/\n\n// Translated to TypeScript and changed: the constants of the engine's headers, written by tools/constants.ts. Do not edit by hand.\n${lines.join('\n')}\n`)
console.error(`${lines.filter(l => l.startsWith('export')).length} constants; not a number or a text: ${left.join(' ')}`)
