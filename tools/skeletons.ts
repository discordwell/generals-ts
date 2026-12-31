/**
 * Writes a skeleton for each class of the engine's headers: its fields, and each function throwing `Untranslated` with its C++ name.
 *
 *   node tools/skeletons.ts <GeneralsMD/Code of Electronic Arts> [<folder with DXVK's d3d8.h>]
 *
 * It writes only files that are not there, and leaves out what another file of src/engine exports already. So it can run again at any time. src/engine/all.ts is
 * written anew: each class behind its bases. With the second folder it writes the classes that draw, WW3D2 and the device layer, and puts them behind all others in src/engine/all.ts.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { classesOf, type Class, type Method } from './classes.ts'

const [code, direct3d] = process.argv.slice(2)
if (!code) throw new Error('usage: node tools/skeletons.ts <GeneralsMD/Code>')
const OUT = 'src/engine'
const all = await classesOf(code, direct3d)
const notice = readFileSync(join(code, 'GameEngine/Include/Common/KindOf.h'), 'latin1').split('*/')[0]!.replaceAll('\r', '')
/** Left out: memory pools, CDs, threads, dumps, and QuickTrig.h, which nobody calls. randomvalue.ts has the three headers of random numbers. */
const LEFT_OUT = /\/(CDCheck|CDManager|CriticalSection|GameMemory|OSDisplay|QuickTrig|ScopedMutex|StackDump|(Audio|Client|Logic)RandomValue)\.h$/
/** Of what draws, nobody in the game calls these: tools of the artists, statistics, other ways to print a text, threads of the loader, what replaced the window of 2003. */
const NOT_DRAWN = /\/(animatedsoundmgr|assetstatus|bitmaphandler|bmp2d|bw_?render|dx8rendererdebugger|font3d|h?cmorph\w*|hmorphanim|meshbuild|motchan|HAnim|h\w*anim\w*|htree\w*|snappts|soundlibrarybridge|sr_util|stripoptimizer|textdraw|txt|visrasterizer|w3d_file|w3d_obsolete|w3d_util|W3DMirror|W3DGameLogic|W3DTerrainLogic|W3D\w*Draw|WorldHeightMap|W3DThingFactory|W3DModuleFactory|W3DDebugDisplay)\.h$/i
const inEngine = (file: string): boolean => direct3d
  ? /^(Libraries\/Source\/WWVegas\/WW3D2|GameEngineDevice\/Include)\//.test(file) && !NOT_DRAWN.test(file)
  : /^GameEngine\/Include\/(Common|GameLogic|GameClient)\//.test(file) && !LEFT_OUT.test(file)
const fileOf = (header: string): string => `${basename(header, '.h').toLowerCase()}.ts`

/** What is written by hand already, or by another tool. */
const present = new Map<string, string>()
const byHand = new Set<string>()
/** Names that stand only for a type: they are imported as one, and nothing can be made of them. */
const onlyType = new Set<string>(['Ref'])
for (const f of readdirSync(OUT).filter(f => f.endsWith('.ts') && f !== 'all.ts')) {
  const text = readFileSync(join(OUT, f), 'utf8')
  if (!text.includes('// Skeleton written by tools/skeletons.ts')) byHand.add(f)
  const values = new Set([...text.matchAll(/^export (?:abstract )?(?:const|class|function|let) (\w+)/gm)].map(m => m[1]!))
  for (const m of text.matchAll(/^export (?:abstract )?(?:const|class|function|interface|type|let) (\w+)/gm)) {
    present.set(m[1]!, f)
    if (!values.has(m[1]!)) onlyType.add(m[1]!)
  }
}

const classes = new Map(all.classes.map(c => [c.name, c]))
const ts = (name: string): string => name.replaceAll('::', '_')
const wanted = all.classes.filter(c => inEngine(c.file) && !present.has(ts(c.name)) && !/^(DLINK|DLList|OVERRIDE|MemoryPool|GameMemory|AsciiString|UnicodeString|Bucket$|Dict::)/.test(c.name))
const written = new Set(wanted.map(c => c.name))

const NUMBER = /^(Real|float|double|Int|int|UnsignedInt|unsigned int|unsigned|Short|short|UnsignedShort|unsigned short|Byte|UnsignedByte|unsigned char|Int64|UnsignedInt64|long|unsigned long|DWORD|UINT|LONG|HRESULT|WPARAM|LPARAM|size_t|time_t|WideChar|wchar_t|Char|zoneStorageType|XferVersion|Color|AudioHandle)$/
const clean = (t: string): string => t.replace(/\b(const|volatile|struct|class|enum|typename)\b/g, '').replace(/\s+/g, ' ').trim()

/** Splits `K, V<A, B>` at its outer commas. */
function parts(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '<' || text[i] === '(') depth++
    else if (text[i] === '>' || text[i] === ')') depth--
    else if (text[i] === ',' && depth === 0) { out.push(text.slice(from, i)); from = i + 1 }
  }
  return [...out, text.slice(from)].map(p => p.trim())
}

/** C++ types without a counterpart, for the report at the end. */
const unknown = new Map<string, number>()
interface Mapped { type: string; initial: string; isScalar: boolean }
const scalar = (type: string, initial: string): Mapped => ({ type, initial, isScalar: true })

const made0 = (name: string, c?: Class): string => {
  const needs = c?.methods.filter(m => m.kind === 'constructor')[0]?.params.some(p => !p.hasDefault)
  return onlyType.has(name) || needs || !c ? `null as unknown as ${name}` : `blank(() => new ${name}())`
}

function mapped(cpp: string, scope: string, depth = 0): Mapped {
  let t = clean(cpp)
  if (depth > 12) return scalar('unknown', 'null')
  const array = /^(.*?)\s*\[(\d*)\]((?:\[\d*\])*)$/.exec(t)
  if (array) {
    const inner = mapped(array[1]! + array[3]!, scope, depth + 1)
    if (/^(char|Char|WideChar)$/.test(array[1]!) && !array[3]) return scalar('string', "''")
    const count = array[2] || '0'
    return { type: `(${inner.type})[]`, initial: `Array.from({ length: ${count} }, () => ${inner.initial.startsWith('{') ? `(${inner.initial})` : inner.initial})`, isScalar: false }
  }
  if (/\(\s*(__\w+\s*)?\*/.test(t) || /\)$/.test(t)) return scalar('((...args: any[]) => any) | null', 'null')
  t = t.replace(/&$/, '').trim()
  if (/^(char|Char|WideChar) ?\*$/.test(t)) return scalar('string | null', 'null')
  if (/\*$/.test(t)) {
    const inner = mapped(t.slice(0, -1), scope, depth + 1)
    return scalar(/\| null$/.test(inner.type) || inner.type === 'unknown' ? inner.type : `${inner.type} | null`, 'null')
  }
  if (t === 'void') return scalar('void', 'undefined')
  if (NUMBER.test(t)) return scalar('number', '0')
  if (t === 'Bool' || t === 'bool') return scalar('boolean', 'false')
  if (/^(AsciiString|UnicodeString|std::string)$/.test(t)) return scalar('string', "''")
  const template = /^(?:std::|_STL::|__gnu_cxx::)?(\w+)\s*<(.*)>(::\w+)?$/.exec(t)
  if (template) {
    if (template[3]) return scalar('number', '0')
    const args = parts(template[2]!)
    const one = (i: number): string => mapped(args[i] ?? 'void', scope, depth + 1).type
    if (/^(vector|list|deque|slist)$/.test(template[1]!)) return { type: `(${one(0)})[]`, initial: '[]', isScalar: false }
    if (/map$/.test(template[1]!)) return { type: `Map<${one(0)}, ${one(1)}>`, initial: 'new Map()', isScalar: false }
    if (/set$/.test(template[1]!)) return { type: `Set<${one(0)}>`, initial: 'new Set()', isScalar: false }
    if (template[1] === '__normal_iterator') return scalar('number', '0')
    if (template[1] === 'pair') return { type: `[${one(0)}, ${one(1)}]`, initial: `[${mapped(args[0]!, scope, depth + 1).initial}, ${mapped(args[1]!, scope, depth + 1).initial}]`, isScalar: false }
    if (template[1] === 'OVERRIDE') return scalar(`${one(0)} | null`, 'null')
  }
  const scopes = scope.split('::')
  for (let i = scopes.length; i >= 0; i--) {
    const name = [...scopes.slice(0, i), t].filter(Boolean).join('::')
    if (written.has(name) || (classes.has(name) && present.has(ts(name)))) return { type: ts(name), initial: made0(ts(name), classes.get(name)), isScalar: false }
    if (present.has(ts(name))) {
      const f = present.get(ts(name))!
      return f === 'enums.ts' ? scalar(ts(name), `0 as ${ts(name)}`) : { type: ts(name), initial: made0(ts(name), classes.get(name)), isScalar: false }
    }
    const typedef = all.typedefs[name]
    if (typedef !== undefined && clean(typedef) !== t) return mapped(typedef, [...scopes.slice(0, i)].join('::'), depth + 1)
  }
  // A type that a base class declares.
  for (const b of classes.get(scope)?.bases ?? []) {
    const m = classes.has(b) ? mapped(cpp, b, depth + 1) : null
    if (m && m.type !== 'unknown') return m
  }
  unknown.set(t, (unknown.get(t) ?? 0) + 1)
  return scalar('unknown', 'null')
}

/** The parameter as TypeScript takes it: a scalar that the C++ writes to through a reference is a Ref. */
function parameter(p: Method['params'][number], scope: string): string {
  const m = mapped(p.type, scope)
  const name = /^(function|var|in|new|delete|this|default|with|export|import|arguments|eval|enum|package|interface|let)$/.test(p.name) ? `${p.name}_` : p.name
  const isRef = m.isScalar && /&$/.test(p.type.trim()) && !/^const /.test(p.type)
  const isOut = m.isScalar && !isRef && /^(Real|Int|UnsignedInt|Bool|Short|UnsignedShort|Byte|UnsignedByte|int|float) ?\*$/.test(p.type)
  return `${name}${p.hasDefault ? '?' : ''}: ${isRef ? `Ref<${m.type}>` : isOut ? `Ref<${m.type.replace(/ \| null$/, '')}> | null` : m.type}`
}

const signature = (m: Method): string => m.params.map(p => clean(p.type)).join(', ')
const ending = (m: Method): string => m.params.map(p => clean(p.type).replace(/[*&\s]|\[.*?\]/g, '').replace(/<.*>/g, '').replaceAll('::', '_')).join('_') || 'void'
const OPERATORS: Record<string, string> = {
  '=': 'set', '==': 'equals', '!=': 'notEquals', '+': 'plus', '-': 'minus', '*': 'times', '/': 'over', '+=': 'plusEquals', '-=': 'minusEquals', '*=': 'timesEquals', '/=': 'overEquals',
  '[]': 'at', '()': 'call', '<': 'less', '>': 'greater', '<=': 'lessEquals', '>=': 'greaterEquals', '++': 'increment', '--': 'decrement', '->': 'arrow', '!': 'not',
}
function plainName(m: Method): string {
  if (m.kind === 'destructor') return 'destroy'
  const operator = /^operator\s*(\W+)$/.exec(m.name)
  return operator ? OPERATORS[operator[1]!] ?? 'operator_' : m.name.replace(/\W/g, '_')
}

const lacking: [path: string, text: string, imports: Set<string>][] = []
/** For each class the names of its functions by their C++ name and parameters, those of its bases included. A function that overrides keeps the name that its base gave it. */
const named = new Map<string, Map<string, string>>()
function names(c: Class): Map<string, string> {
  const done = named.get(c.name)
  if (done) return done
  const own = new Map<string, string>()
  named.set(c.name, own)
  for (const b of c.bases) for (const [k, v] of classes.has(b) ? names(classes.get(b)!) : []) if (!own.has(k)) own.set(k, v)
  for (const m of c.methods) {
    if (m.kind === 'constructor') continue
    const key = `${plainName(m)}(${signature(m)})`
    if (own.has(key)) continue
    const taken = new Set(own.values())
    const name = plainName(m)
    own.set(key, !taken.has(name) ? name : !taken.has(`${name}_${ending(m)}`) ? `${name}_${ending(m)}` : `${name}_${ending(m)}_${ts(c.name)}`)
  }
  return own
}

const isInterface = (c: Class): boolean => c.fields.every(f => f.isStatic) && c.methods.every(m => m.isPure || m.kind !== 'method')
const basesOf = (c: Class): string[] => c.bases.filter(b => classes.has(b) && (written.has(b) || present.has(ts(b))))
/** Every member of a class and of all that it is made of, by its name in TypeScript. */
const memberSets = new Map<string, Set<string>>()
function members(c: Class): Set<string> {
  const done = memberSets.get(c.name)
  if (done) return done
  const set = new Set<string>(basesOf(c).flatMap(b => [...members(classes.get(b)!)]))
  memberSets.set(c.name, set)
  for (const f of c.fields) set.add(`${f.isStatic ? 'static ' : ''}${f.name}`)
  for (const m of c.methods) if (m.kind !== 'constructor') set.add(`${m.isStatic ? 'static ' : ''}${names(c).get(`${plainName(m)}(${signature(m)})`)}`)
  return set
}
const inherits = (c: Class, name: string, isStatic: boolean): boolean => {
  const first = basesOf(c)[0]
  return first !== undefined && members(classes.get(first)!).has(`${isStatic ? 'static ' : ''}${name}`)
}

function skeleton(c: Class): string {
  const [first, ...further] = basesOf(c)
  const name = ts(c.name)
  const lines: string[] = []
  const seen = new Set<string>()
  for (const f of c.fields) {
    if (seen.has(f.name)) continue
    seen.add(f.name)
    const m = mapped(f.type, c.name)
    // A field that has the name of one in a base class is a second field in the C++. Here it would be the same one, so it gets its class as an ending.
    const own = inherits(c, f.name, f.isStatic) ? `${f.name}_${name}` : f.name
    if (own !== f.name) console.error(`a second field of the same name: ${c.name}::${f.name}`)
    lines.push(`  ${f.isStatic ? 'static ' : ''}${own}: ${m.type} = ${m.initial}`)
  }
  const constructors = c.methods.filter(m => m.kind === 'constructor')
  const made = constructors[0]
  if (made) {
    const others = constructors.slice(1).map(m => `(${m.params.map(p => p.type).join(', ')})`)
    if (others.length) lines.push(`  /** The C++ has others: ${others.join(' and ')} */`)
    const args = first ? `super(...([] as unknown as ConstructorParameters<typeof ${ts(first)}>)); ` : ''
    lines.push(`  constructor(${made.params.map(p => parameter(p, c.name)).join(', ')}) { ${args}${made.params.length ? `untranslated('${c.name}::${c.name}')` : ''} }`)
  }
  for (const m of c.methods) {
    if (m.kind === 'constructor') continue
    const key = names(c).get(`${plainName(m)}(${signature(m)})`)!
    if (seen.has(key)) continue // the same function once more, const
    seen.add(key)
    const returns = m.kind === 'destructor' ? 'void' : mapped(m.returns, c.name).type
    const cpp = `${c.name}::${m.name}${key !== plainName(m) ? `(${m.params.map(p => p.type).join(', ')})` : ''}`
    lines.push(`  ${m.isStatic ? 'static ' : ''}${inherits(c, key, m.isStatic) ? 'override ' : ''}${key}(${m.params.map(p => parameter(p, c.name)).join(', ')}): ${returns} { return untranslated('${cpp}${m.isPure ? ' = 0' : ''}') }`)
  }
  // What a further base asks for and neither the class nor its first base declares: the C++ leaves it to the heirs.
  for (const b of further.map(b => classes.get(b)!)) {
    for (const m of b.methods.filter(m => m.isPure && m.kind === 'method')) {
      const key = names(b).get(`${plainName(m)}(${signature(m)})`)!
      if (seen.has(key) || inherits(c, key, false)) continue
      seen.add(key)
      lines.push(`  ${key}(${m.params.map(p => parameter(p, b.name)).join(', ')}): ${mapped(m.returns, b.name).type} { return untranslated('${b.name}::${m.name} = 0') }`)
    }
  }
  const mixed = further.filter(b => !isInterface(classes.get(b)!))
  const head = `export class ${name}${first ? ` extends ${ts(first)}` : ''}${further.length ? ` implements ${further.map(ts).join(', ')}` : ''} {`
  const merged = mixed.length ? `export interface ${name} extends ${mixed.map(ts).join(', ')} {}\n` : ''
  return `${merged}${head}\n${lines.join('\n')}\n}\n${mixed.map(b => `mixin(${name}, ${ts(b)})\n`).join('')}`
}

/** What a class that is translated in part still lacks goes to its end. A function that another file or a base has under this name is left alone. */
if (direct3d) for (const f of byHand) {
  const path = join(OUT, f)
  const before = readFileSync(path, 'utf8')
  const imports = new Set<string>()
  const text = before.replace(/^export (?:abstract )?class (\w+)[^\n]*\{\n([\s\S]*?)^\}/gm, (body: string, name: string) => {
    const c = all.classes.find(c => ts(c.name) === name && inEngine(c.file))
    if (!c) return body
    const has = (line: string): boolean => new RegExp(`^  (?:(?:static|override|readonly|private|protected|abstract|declare|get|set) )*${/^ {2}(?:(?:static|override) )*(\w+)/.exec(line)![1]}\\b`, 'm').test(body)
    const lacks = skeleton(c).split('\n').filter(l => /^ {2}(?!constructor|\/\*\*)/.test(l) && /^ {2}(?:(?:static|override) )*\w+(\(|:)/.test(l) && !has(l))
    if (!lacks.length) return body
    for (const l of lacks) for (const [w] of l.matchAll(/\b[A-Z_]\w+\b/g)) imports.add(w)
    return `${body.slice(0, -1)}\n  // Not translated yet.\n${lacks.join('\n')}\n}`
  })
  if (text !== before) lacking.push([path, text, imports])
}

const files = new Map<string, { classes: Class[]; functions: Method[] }>()
/** Where a file is written by hand already, the classes that it lacks stand beside it. */
const beside = (f: string): string => (byHand.has(f) ? f.replace('.ts', '_rest.ts') : f)
const at = (f: string): { classes: Class[]; functions: Method[] } => files.get(f) ?? files.set(f, { classes: [], functions: [] }).get(f)!
for (const c of wanted) at(beside(fileOf(c.file))).classes.push(c)
const taken = new Set([...present.keys(), ...wanted.map(c => ts(c.name))])
for (const f of all.functions.filter(f => inEngine(f.file) && !/^operator/.test(f.name))) {
  const name = !taken.has(f.name) ? f.name : `${f.name}_${ending(f)}`
  if (taken.has(name) || byHand.has(fileOf(f.file))) continue
  taken.add(name)
  at(fileOf(f.file)).functions.push({ ...f, name })
}

/** A class stands behind its bases, inside a file and in all.ts. */
const placed = new Set<string>()
const order: string[] = []
const sorted: Class[] = []
/** What has to be there before a class can be made: its bases, and the classes of its static fields, which are made while the file loads. */
const needs = (c: Class): Class[] => [
  ...c.bases.filter(b => written.has(b)).map(b => classes.get(b)!),
  ...c.fields.filter(f => f.isStatic).flatMap(f => [...mapped(f.type, c.name).initial.matchAll(/new (\w+)\(/g)].flatMap(([, n]) => wanted.filter(w => ts(w.name) === n))),
]
const place = (c: Class): void => {
  if (placed.has(c.name)) return
  placed.add(c.name)
  needs(c).forEach(place)
  sorted.push(c)
}
wanted.forEach(place)
/** A file stands behind all files that any of its classes needs. */
const open: string[] = []
const placeFile = (f: string): void => {
  if (order.includes(f)) return
  if (open.includes(f)) { console.error(`files need each other: ${[...open.slice(open.indexOf(f)), f].join(' > ')}`); return }
  open.push(f)
  for (const c of files.get(f)!.classes) for (const n of needs(c)) if (beside(fileOf(n.file)) !== f) placeFile(beside(fileOf(n.file)))
  open.pop()
  order.push(f)
}
for (const f of files.keys()) placeFile(f)
let made = 0
for (const [f, { classes: list, functions }] of files) {
  const body = [...sorted.filter(c => list.includes(c)).map(skeleton),
    ...functions.map(m => `export function ${m.name}(${m.params.map(p => parameter(p, '')).join(', ')}): ${mapped(m.returns, '').type} { return untranslated('${m.name}') }\n`)].join('\n')
  const names = [...new Set([...present.keys(), ...wanted.map(c => ts(c.name))])].filter(n => new RegExp(`\\b${n}\\b`).test(body))
  const own = new Set([...list.map(c => ts(c.name)), ...functions.map(m => m.name)])
  const imported = names.filter(n => !own.has(n)).sort()
  writeFileSync(join(OUT, f), `${notice}*/\n\n// Skeleton written by tools/skeletons.ts from ${list[0]?.file ?? 'a header'}. Take this line away when the file is translated.\n
${imported.length ? `import { ${imported.map(n => (onlyType.has(n) ? `type ${n}` : n)).join(', ')} } from './all.ts'\n\n` : ''}${body}`)
  made++
}
for (const [path, text, words] of lacking) {
  const there = new Set([...text.matchAll(/^import[^']*from '/gm)].flatMap(m => [...m[0].matchAll(/\w+/g)].map(w => w[0])))
  const known = [...words, 'untranslated', 'blank'].filter(w => new RegExp(`\\b${w}\\b`).test(text) && !there.has(w) && (present.has(w) || taken.has(w)) && !new RegExp(`^(export )?(abstract )?(class|const|interface|type|function) ${w}\\b`, 'm').test(text))
  const line = known.length ? `import { ${known.sort().map(w => (onlyType.has(w) ? `type ${w}` : w)).join(', ')} } from './all.ts'\n` : ''
  writeFileSync(path, /^import /m.test(text) ? text.replace(/^import /m, `${line}import `) : text.replace(/^export /m, `${line}\nexport `))
}
const added = [...order, ...[...files.keys()].filter(f => !order.includes(f))].map(f => `export * from './${f}'\n`).join('')
if (direct3d) writeFileSync(join(OUT, 'all.ts'), readFileSync(join(OUT, 'all.ts'), 'utf8').replace(/export \* from '\.\/globals\.ts'\n/, m => added + m))
const first = [...byHand].filter(f => f !== 'globals.ts').sort()
if (!direct3d) writeFileSync(join(OUT, 'all.ts'), `// Written by tools/skeletons.ts. Files with classes of the game import from here only: each class stands behind its bases.\n
${[...first, ...order, ...[...files.keys()].filter(f => !order.includes(f)), 'globals.ts'].filter((f, i, l) => l.indexOf(f) === i && !(f !== 'globals.ts' && i < 0)).map(f => `export * from './${f}'`).join('\n')}\n`)
console.error(`${made} files, ${wanted.length} classes, ${wanted.reduce((n, c) => n + c.methods.length, 0)} functions`)
console.error(`without a type: ${[...unknown].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ×${n}`).join(', ')}`)
