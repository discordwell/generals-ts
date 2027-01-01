/**
 * Writes Rust from the TypeScript of the engine, in the shape of docs/rust.md, as a beginning to go on from by hand:
 *
 *   node tools/ts2rs.ts <GeneralsMD/Code> src/engine/<file>.ts [Class | Class.method | function]...
 *
 * It reads the syntax tree, the types of the checker, the headers of the C++ for what TypeScript does not know (which `number` is a Real, an Int or an UnsignedInt), and the functions that are in rust/
 * already, so that a call is written as it has to stand there. It goes statement by statement: `fround(a * b)` becomes an operation in f32, `| 0` one that wraps, `this` a row.
 *
 * - The first argument says what a function may do. Known from rust/, or: a deed of judge/deeds.ts gets `w: &mut Now`, what writes nothing `w: &W`, all else `w: &mut W`, a turn.
 * - A deed that is called in a turn stands in `w.then(rank::.., whom, move |w| ..)`. What the original goes on to ask of it afterwards has to go into `w.again` by hand.
 * - What it cannot do it leaves as `todo_ts!("why", r#"the text"#)`: there is no such macro, so nothing is lost in silence.
 *
 * On stderr stand how much was written and left, and which functions it calls that nobody has written yet. `--deed a,b` makes these methods deeds, `--turn a,b` turns. With several files it only counts.
 * The struct of a class comes from tools/rustfields.ts.
 */
import ts from 'typescript'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DEEDS } from '../judge/deeds.ts'

const words = process.argv.slice(2)
const option = (name: string): string[] => { const i = words.indexOf(name); return i < 0 ? [] : words.splice(i, 2)[1]?.split(',') ?? [] }
const asDeed = new Set(option('--deed')), asTurn = new Set(option('--turn'))
const [cpp, ...others] = words
const files = others.filter(a => a.endsWith('.ts')).map(a => resolve(a)), only = others.filter(a => !a.endsWith('.ts'))
if (!cpp || !files.length) throw new Error('usage: node tools/ts2rs.ts <GeneralsMD/Code> src/engine/<file>.ts [Class | Class.method | function]...')
const many = files.length > 1
const root = resolve(import.meta.dirname, '..')

const program = ts.createProgram(files, { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, allowImportingTsExtensions: true, noEmit: true, strict: true, skipLibCheck: true })
const checker = program.getTypeChecker()
let source = program.getSourceFile(files[0]!)!

// ---- What the C++ says of a field and of a function: Real, Int, UnsignedInt, Bool ----

type Kind = 'f32' | 'f64' | 'i32' | 'u32' | 'usize' | 'bool' | 'lit' | 'int?' | 'num?' | string
const CPP: Record<string, Kind> = {
  Real: 'f32', float: 'f32', double: 'f64', Int: 'i32', int: 'i32', UnsignedInt: 'u32', 'unsigned int': 'u32', DWORD: 'u32', Short: 'i16', UnsignedShort: 'u16', Byte: 'i8', UnsignedByte: 'u8', Char: 'i8',
  Bool: 'bool', bool: 'bool', AsciiString: 'AsciiString', UpdateSleepTime: 'SleepTime', StateReturnType: 'StateReturn', NameKeyType: 'NameKeyType',
}
const fields = new Map<string, Kind>()
interface Signature { params: Kind[]; result: Kind }
/** Class.method -> the functions of that name */
const methods = new Map<string, Signature[]>()
const kindOfCpp = (t: string): Kind => {
  const plain = t.replace(/\b(const|mutable|static|virtual|inline|volatile|enum|override)\b/g, '').replace(/[&]/g, '').trim()
  if (plain.endsWith('*')) return `*${plain.slice(0, -1).trim()}`
  return CPP[plain] ?? plain
}
for (const name of readdirSync(cpp, { recursive: true, encoding: 'latin1' })) {
  if (!/\.(h|cpp)$/i.test(name)) continue
  // What goes over several lines between brackets stands on one.
  const text = readFileSync(join(cpp, name), 'latin1').replaceAll('\r', '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '').replace(/\([^()]*\)/g, all => all.replace(/\s+/g, ' '))
  const current: string[] = [], at: number[] = []
  let depth = 0
  for (const line of text.split('\n')) {
    const c = /^\s*(?:class|struct)\s+(\w+)(?:\s*(?::|$|\{))/.exec(line)
    if (c && !line.includes(';')) { current.push(c[1]!); at.push(depth) }
    const inside = current.at(-1)
    if (inside) {
      const f = /^\s*([\w:<>, ]+?[\w>]\s*[*&]?)\s*\b(m_\w+)\s*(\[[^\]]*\])?\s*(?::\s*\d+)?\s*;/.exec(line)
      if (f) fields.set(`${inside}.${f[2]}`, f[3] ? `[${kindOfCpp(f[1]!)}]` : kindOfCpp(f[1]!))
      const m = /^\s*((?:virtual |static |inline |const )*[\w:]+(?:\s+const)?\s*[*&]?)\s*\b(\w+)\s*\(([^)]*)\)/.exec(line)
      if (m && !/^\s*(return|else|if|for|while)\b/.test(line)) {
        const list = m[3]!.trim(), params = list === '' || list === 'void' ? [] : list.split(',').map(p => kindOfCpp(p.replace(/=.*$/, '').replace(/\b\w+\s*$/, s => /^(const|int|Int|Real|Bool|UnsignedInt)$/.test(s.trim()) ? s : '').trim()))
        const key = `${inside}.${m[2]}`, all = methods.get(key) ?? []
        all.push({ params, result: kindOfCpp(m[1]!) })
        methods.set(key, all)
      }
    }
    for (const ch of line) {
      if (ch === '{') depth++
      else if (ch === '}') { depth--; if (at.length && depth === at.at(-1)) { at.pop(); current.pop() } }
    }
  }
}

// ---- What stands in Rust already: how a function is called there ----

/** row: a method of the row, `w[x].f()`. read, turn, deed: `T::f(w, x)` with a `&W`, a `&mut W`, a `&mut Now`. plain: neither. */
type Form = 'row' | 'read' | 'turn' | 'deed' | 'plain'
interface Known { form: Form; name: string; params: string[]; result: string }
/** Class.function -> how it is called */
const known = new Map<string, Known>()
/** Functions that a table of a class has (`virtuals!`, ModuleClass), by their names */
const virtual = new Map<string, Known>()
const inBrackets = (text: string, from: number, open = '(', close = ')'): number => { let depth = 0; for (let i = from; i < text.length; i++) if (text[i] === open) depth++; else if (text[i] === close && --depth === 0) return i; return text.length }
const atCommas = (text: string): string[] => { const all: string[] = []; let depth = 0, from = 0; for (let i = 0; i <= text.length; i++) { const c = text[i] ?? ','; if ('([{<'.includes(c)) depth++; else if (')]}>'.includes(c)) depth--; else if (c === ',' && (depth === 0 || i === text.length)) { const part = text.slice(from, i).trim(); if (part) all.push(part); from = i + 1 } } return all }
const formOf = (first: string): Form => /^(&(mut )?|mut )?self\b/.test(first) ? 'row' : /^\w+: &mut W\b/.test(first) ? 'turn' : /^\w+: &mut Now\b/.test(first) ? 'deed' : /^\w+: &W\b/.test(first) ? 'read' : 'plain'
for (const name of readdirSync(join(root, 'rust'), { recursive: true, encoding: 'utf8' })) {
  if (!/^(?!fight)\w+\/src\/.*\.rs$/.test(name)) continue
  const text = readFileSync(join(root, 'rust', name), 'utf8').replace(/\/\/.*/g, '')
  const read = (from: number, to: number, keep: (name: string, k: Known) => void): void => {
    const f = /\bfn (\w+)(?:<[^(]*>)?\(/g
    f.lastIndex = from
    for (let m = f.exec(text); m && m.index < to; m = f.exec(text)) {
      const open = f.lastIndex - 1, end = inBrackets(text, open), all = atCommas(text.slice(open + 1, end)), form = formOf(all[0] ?? '')
      keep(m[1]!, { form, name: m[1]!, params: all.slice(form === 'plain' ? 0 : 1).map(p => p.replace(/^[^:]*:\s*/, '')), result: /^\s*->\s*([^{;]*?)(?:\s*=[^;]*)?\s*(?:where[^{]*)?[{;]/.exec(text.slice(end + 1))?.[1]?.trim() ?? '' })
      f.lastIndex = end
    }
  }
  for (const m of text.matchAll(/^impl(?:<[^>]*>)? (\w+)(?:<[^>]*>)? \{/gm)) read(m.index, inBrackets(text, m.index, '{', '}'), (f, k) => { if (!known.has(`${m[1]}.${f}`)) known.set(`${m[1]}.${f}`, { ...k, name: `${m[1]}::${f}` }) })
  for (const m of text.matchAll(/^calls! \{/gm)) read(m.index, inBrackets(text, m.index, '{', '}'), (f, k) => known.set(f.replace(/^The(?=[A-Z])/, '').replace('_', '.'), k))
  for (const m of text.matchAll(/^virtuals! \{[^}]*?pub struct (\w+)/gm)) read(m.index, inBrackets(text, m.index, '{', '}'), (f, k) => virtual.set(f, { ...k, name: `${m[1]}::${f}` }))
  for (const m of text.matchAll(/^\s+pub (on\w+|update): Option<fn\((.*)\)(?: -> (\w+))?>,$/gm)) { const all = atCommas(m[2]!); virtual.set(m[1]!, { form: all[0] === '&mut Now' ? 'deed' : 'turn', name: '', params: all.slice(1), result: m[3] ?? '' }) }
}
/** Numbers with a name in rust/ */
const constants = new Map<string, Kind>()
for (const name of readdirSync(join(root, 'rust'), { recursive: true, encoding: 'utf8' })) if (/^(?!fight)\w+\/src\/.*\.rs$/.test(name)) for (const m of readFileSync(join(root, 'rust', name), 'utf8').matchAll(/^pub const (\w+): (f32|Real|f64|i32|Int|u32|usize|SleepTime) =/gm)) constants.set(m[1]!, ({ Real: 'f32', Int: 'i32', SleepTime: 'u32' } as Record<string, Kind>)[m[2]!] ?? m[2]!)
const store = readFileSync(join(root, 'rust/rules/src/lib.rs'), 'utf8')
/** The rank of what is a deed: docs/fast-order.md */
const RANKS: Record<string, string> = { damage: 'DAMAGE', heal: 'DAMAGE', destroy: 'DAMAGE', make: 'MAKE', order: 'ORDER', inside: 'CONTAIN', money: 'MONEY', player: 'COUNT', merit: 'COUNT', path: 'ORDER', touch: 'DAMAGE' }
const deeds = new Map(Object.entries(DEEDS).flatMap(([kind, names]) => names.trim().split(/\s+/).map(name => [name, RANKS[kind]!] as const)))
const rankOf = (owner: string, name: string): string | undefined => deeds.get(`${owner}.${name}`) ?? deeds.get(`*.${name}`)

/** Fields that the original reaches through a function */
const GETTERS: Record<string, string> = { getContainedBy: 'm_containedBy', getPhysics: 'm_physics', getAI: 'm_ai', getAIUpdateInterface: 'm_ai', getContain: 'm_contain', getBodyModule: 'm_body', getTeam: 'm_team', getContainedByFrame: 'm_containedByFrame', getLayer: 'm_layer', getProducerID: 'm_producerID', getStatusBits: 'm_status' }
/** Templates, and the store in which each lies. A pointer to one is a `Ref`. */
const STORES: Record<string, string> = { WeaponTemplate: 'TheWeaponStore', ThingTemplate: 'TheThingFactory', ArmorTemplate: 'TheArmorStore', LocomotorTemplate: 'TheLocomotorStore', UpgradeTemplate: 'TheUpgradeCenter', SpecialPowerTemplate: 'TheSpecialPowerStore', PlayerTemplate: 'ThePlayerTemplateStore', ObjectCreationList: 'TheObjectCreationListStore' }

// ---- Kinds of numbers ----

const kinds = new Map<ts.Symbol, Kind>()
const returns = new Map<ts.Symbol, Kind>()
const written = new Set<ts.Symbol>()
const isNumber = (t: ts.Type): boolean => (t.flags & (ts.TypeFlags.NumberLike)) !== 0 || (t.isUnion() && t.types.every(x => (x.flags & ts.TypeFlags.NumberLike) !== 0))
const isBoolean = (t: ts.Type): boolean => (t.flags & ts.TypeFlags.BooleanLike) !== 0
const symbolOf = (n: ts.Node): ts.Symbol | undefined => { const s = checker.getSymbolAtLocation(n); return s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s }
const plain = (e: ts.Expression): ts.Expression => { while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) e = e.expression; return e }
const isUnknown = (k: Kind | undefined): boolean => k === undefined || k === 'lit' || k === 'num?' || k === 'int?'
const ARRAYS: Record<string, Kind> = { Float32Array: 'f32', Float64Array: 'f64', Int32Array: 'i32', Uint32Array: 'u32', Int16Array: 'i16', Uint16Array: 'u16', Uint8Array: 'u8', Int8Array: 'i8' }
const elementOf = (t: ts.Type): Kind | undefined => ARRAYS[t.symbol?.name ?? '']

function className(n: ts.Node): string {
  for (let p: ts.Node | undefined = n; p; p = p.parent) if (ts.isClassDeclaration(p)) return p.name?.text ?? '?'
  return ''
}
const typeName = (t: ts.Type): string => {
  const u = checker.getNonNullableType(t)
  return u.symbol?.name && u.symbol.name !== '__type' ? u.symbol.name : u.aliasSymbol?.name ?? checker.typeToString(u)
}
function fieldKind(owner: ts.Type, name: string): Kind | undefined {
  const seen: ts.Type[] = [checker.getNonNullableType(owner)]
  while (seen.length) {
    const t = seen.shift()!
    const k = fields.get(`${t.symbol?.name}.${name}`) ?? fields.get(`${(t.symbol?.name ?? '').replace(/^.*_/, '')}.${name}`)
    if (k) return k
    seen.push(...(t.getBaseTypes?.() ?? []))
  }
  if (/^[xyz]$|^[XYZ]$/.test(name)) return /^I(Coord|Region)/.test(typeName(owner)) ? 'i32' : 'f32'
  return undefined
}
/** Of several with one name the one whose parameters the ending says (`fireWeapon_Object_Coord3D_ObjectID`), or that has as many. */
function signature(owner: string, name: string, count?: number): Signature | undefined {
  const all = methods.get(`${owner}.${name}`)
  if (all) return all.find(m => m.params.length === count) ?? all[0]
  const [first, ...ending] = name.split('_'), some = ending.length ? methods.get(`${owner}.${first}`) : undefined
  return some?.find(m => m.params.length === ending.length && m.params.every((p, i) => p.replace(/\W/g, '') === ending[i] || CPP[ending[i]!] === p)) ?? some?.find(m => m.params.length === count) ?? some?.[0]
}
function methodOf(owner: ts.Type, name: string, count?: number): Signature | undefined {
  const seen: ts.Type[] = [checker.getNonNullableType(owner)]
  while (seen.length) {
    const t = seen.shift()!
    const m = signature(t.symbol?.name ?? '', name, count)
    if (m) return m
    seen.push(...(t.getBaseTypes?.() ?? []))
  }
  return undefined
}

function kindOf(e: ts.Expression): Kind {
  e = plain(e)
  if (ts.isNumericLiteral(e)) return 'lit'
  if (e.kind === ts.SyntaxKind.TrueKeyword || e.kind === ts.SyntaxKind.FalseKeyword) return 'bool'
  if (ts.isIdentifier(e)) { const s = symbolOf(e); return (s && kinds.get(s)) ?? constants.get(e.text) ?? (e.text === 'NaN' || e.text === 'Infinity' ? 'lit' : 'num?') }
  if (ts.isPropertyAccessExpression(e)) {
    const owner = checker.getTypeAtLocation(e.expression)
    if (e.expression.getText() === 'Math') return 'f64'
    const t = checker.getTypeAtLocation(e)
    if (isNumber(t) && ts.isIdentifier(e.expression) && /^[A-Z]/.test(e.expression.text) && /^[A-Z]/.test(e.name.text)) return typeName(t) === 'number' ? 'lit' : 'enum'
    return fieldKind(owner, e.name.text) ?? (e.name.text === 'length' ? 'usize' : 'num?')
  }
  if (ts.isElementAccessExpression(e)) {
    const s = symbolOf(plain(e.expression))
    return elementOf(checker.getTypeAtLocation(e.expression)) ?? (s && kinds.get(s)?.replace(/^\[|\]$/g, '')) ?? (ts.isPropertyAccessExpression(plain(e.expression)) ? kindOf(e.expression).replace(/^\[|\]$/g, '') : 'num?')
  }
  if (ts.isPrefixUnaryExpression(e)) return e.operator === ts.SyntaxKind.ExclamationToken ? 'bool' : e.operator === ts.SyntaxKind.TildeToken ? intOr(kindOf(e.operand)) : kindOf(e.operand)
  if (ts.isPostfixUnaryExpression(e)) return kindOf(e.operand)
  if (ts.isConditionalExpression(e)) { const a = kindOf(e.whenTrue), b = kindOf(e.whenFalse); return isUnknown(a) ? b : a }
  if (ts.isCallExpression(e)) {
    const f = e.expression.getText()
    if (/(^|\.)fround$/.test(f)) return 'f32'
    if (f === 'toInt' || f === 'Math.imul' || f === 'Math.clz32') return 'i32'
    if (/^Math\.(abs|min|max|floor|ceil|trunc)$/.test(f)) { const all = e.arguments.map(kindOf); return all.find(k => !isUnknown(k)) ?? 'lit' }
    if (f === 'Math.sqrt') return 'f64'
    const s = symbolOf(ts.isPropertyAccessExpression(e.expression) ? e.expression.name : e.expression)
    if (s && returns.has(s)) return returns.get(s)!
    if (ts.isPropertyAccessExpression(e.expression)) { const m = methodOf(checker.getTypeAtLocation(e.expression.expression), e.expression.name.text, e.arguments.length); if (m) return m.result }
    if (/^(Sqrt|Sin|Cos|ACos|ATan2|sqr|sum2|sum3|GameLogicRandomValueReal)$/.test(f)) return 'f32'
    if (f === 'GameLogicRandomValue') return 'i32'
    return isBoolean(checker.getTypeAtLocation(e)) ? 'bool' : 'num?'
  }
  if (ts.isBinaryExpression(e)) {
    const op = e.operatorToken.kind, K = ts.SyntaxKind
    if (op === K.BarToken || op === K.AmpersandToken || op === K.CaretToken) { const a = kindOf(e.left), b = kindOf(e.right); return a === 'u32' && b === 'u32' ? 'u32' : e.right.getText() === '0' ? 'i32' : a === 'u32' || b === 'u32' ? 'u32' : 'i32' }
    if (op === K.LessThanLessThanToken || op === K.GreaterThanGreaterThanToken) return 'i32'
    if (op === K.GreaterThanGreaterThanGreaterThanToken) return 'u32'
    if ([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.LessThanToken, K.GreaterThanToken, K.LessThanEqualsToken, K.GreaterThanEqualsToken, K.AmpersandAmpersandToken, K.BarBarToken, K.InKeyword, K.InstanceOfKeyword].includes(op)) return 'bool'
    if (op === K.EqualsToken) return kindOf(e.right)
    if (op === K.QuestionQuestionToken) return kindOf(e.left)
    const a = kindOf(e.left), b = kindOf(e.right)
    if (a === 'f64' || b === 'f64') return 'f64'
    if (a === 'f32' || b === 'f32') return 'f64' // not rounded: double
    if (isUnknown(a)) return isUnknown(b) ? (a === 'lit' && b === 'lit' ? 'lit' : 'num?') : b
    return a
  }
  if (ts.isStringLiteral(e)) return 'str'
  return 'num?'
}
const intOr = (k: Kind): Kind => k === 'u32' ? 'u32' : 'i32'

/** Learns kinds from initialisers, assignments, returns and arguments, until nothing changes. */
function learn(): void {
  let changed = true
  const tell = (s: ts.Symbol | undefined, k: Kind): void => {
    if (!s || isUnknown(k) || k === 'enum') return
    const old = kinds.get(s)
    if (old === undefined || (old !== k && k === 'f64' && old === 'f32' && !fixed.has(s)) || (old === 'i32' && (k === 'f32' || k === 'f64') && !fixed.has(s))) { kinds.set(s, k); changed = true }
  }
  const fixed = new Set<ts.Symbol>()
  const wants = (e: ts.Expression, k: Kind): void => { e = plain(e); if (ts.isIdentifier(e)) { const s = symbolOf(e); if (s && !kinds.has(s)) tell(s, k) } }
  const visit = (n: ts.Node): void => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
      const s = symbolOf(n.name)
      if (n.initializer) {
        const t = checker.getTypeAtLocation(n.name)
        const el = elementOf(t)
        tell(s, el ? `[${el}]` : kindOf(n.initializer))
      }
    } else if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const left = plain(n.left)
      const s = ts.isIdentifier(left) ? symbolOf(left) : undefined
      if (s) { written.add(s); tell(s, kindOf(n.right)) } else { wants(n.right, kindOf(n.left)) }
      if (ts.isElementAccessExpression(left)) { const a = symbolOf(plain(left.expression)); if (a) written.add(a) }
      if (ts.isPropertyAccessExpression(left)) { let o: ts.Expression = left; while (ts.isPropertyAccessExpression(o)) o = plain(o.expression); const a = symbolOf(o); if (a) written.add(a) }
    } else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) {
      const o = plain(n.operand), s = symbolOf(ts.isElementAccessExpression(o) ? plain(o.expression) : o)
      if (s) { written.add(s); if (ts.isIdentifier(o)) tell(s, 'i32') }
    } else if (ts.isCallExpression(n)) {
      const f = n.expression.getText()
      if (/(^|\.)fround$/.test(f) && n.arguments.length === 1) {
        const a = plain(n.arguments[0]!)
        if (ts.isBinaryExpression(a)) { if (kindOf(a.left) !== 'f64' && kindOf(a.right) !== 'f64') { wants(a.left, 'f32'); wants(a.right, 'f32') } } else wants(a, 'f32')
      }
      const d = checker.getResolvedSignature(n)?.declaration
      if (d && ts.isFunctionLike(d)) n.arguments.forEach((a, i) => { const p = d.parameters[i]; if (p) { const s = symbolOf(p.name); if (s && !kinds.has(s)) tell(s, kindOf(a)); const pk = s && kinds.get(s); if (pk) wants(a, pk) } if (ts.isIdentifier(plain(a)) && elementOf(checker.getTypeAtLocation(a))) { const s = symbolOf(plain(a)); if (s) written.add(s) } })
    } else if (ts.isReturnStatement(n) && n.expression) {
      let p: ts.Node | undefined = n
      while (p && !ts.isFunctionLike(p)) p = p.parent
      const s = p && (p as ts.FunctionDeclaration).name && symbolOf((p as ts.FunctionDeclaration).name!)
      if (s) { const k = kindOf(n.expression); if (!isUnknown(k) && k !== 'enum' && !returns.has(s)) { returns.set(s, k); changed = true } }
    } else if (ts.isParameter(n) && ts.isIdentifier(n.name)) {
      const s = symbolOf(n.name)!
      if (!kinds.has(s)) {
        const el = elementOf(checker.getTypeAtLocation(n.name))
        if (el) { tell(s, `[${el}]`) }
        const f = n.parent
        if (ts.isMethodDeclaration(f)) { const m = signature(className(f), f.name.getText(), f.parameters.length); const k = m?.params[f.parameters.indexOf(n)]; if (k && isNumber(checker.getTypeAtLocation(n.name)) && !k.startsWith('*')) { tell(s, k); fixed.add(s) } }
        if (isBoolean(checker.getTypeAtLocation(n.name))) tell(s, 'bool')
      }
    } else if ((ts.isMethodDeclaration(n) || ts.isFunctionDeclaration(n)) && n.name) {
      const s = symbolOf(n.name)
      const m = ts.isMethodDeclaration(n) ? signature(className(n), n.name.getText(), n.parameters.length) : undefined
      if (s && m && !returns.has(s) && m.result && !m.result.startsWith('*')) { returns.set(s, m.result); changed = true }
    }
    ts.forEachChild(n, visit)
  }
  for (let round = 0; changed && round < 12; round++) { changed = false; visit(source) }
  // The generated mathematics: what F32[0] = x takes is a float, F64[0] = x a double.
  const memory = (n: ts.Node): void => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isElementAccessExpression(n.left)) { const el = elementOf(checker.getTypeAtLocation(n.left.expression)); const r = plain(n.right); if (el && ts.isIdentifier(r)) { const s = symbolOf(r); if (s && !kinds.has(s)) { kinds.set(s, el); changed = true } } }
    ts.forEachChild(n, memory)
  }
  memory(source)
  for (let round = 0; changed && round < 12; round++) { changed = false; visit(source) }
}

// ---- What a function may do ----

const VALUES = /^(Coord[23]D|Vector[234]|Matrix3D|ICoord\dD|DamageInfo\w*|I?Region\w*|WeaponBonus|GeometryInfo|Armor|RGBColor|AsciiString|UnicodeString|Array|Set|Map|Dict|BitFlags|\w+Mask(Type)?|ModelConditionFlags)$/
const declarationOf = (e: ts.CallExpression): ts.SignatureDeclaration | undefined => { const d = checker.getResolvedSignature(e)?.declaration; return d && !ts.isJSDocSignature(d) ? d : undefined }
const isRow = (t: ts.Type): boolean => { const u = checker.getNonNullableType(t), n = typeName(t); return !isNumber(t) && !isBoolean(t) && !(u.flags & ts.TypeFlags.StringLike) && !VALUES.test(n) && !STORES[n] && !/ModuleData$/.test(n) && !!u.symbol }
const rootOf = (e: ts.Expression): ts.Expression => { let o = plain(e); while (ts.isPropertyAccessExpression(o) || ts.isElementAccessExpression(o)) o = plain(o.expression); return o }
/** Whose field it is that stands in front: the row before the last fields that are only values. */
function holder(e: ts.Expression): ts.Expression { let o = plain(e); while ((ts.isPropertyAccessExpression(o) || ts.isElementAccessExpression(o)) && !isRow(checker.getTypeAtLocation(o))) o = plain(o.expression); return o }
interface Does { writesSelf: boolean; writesOthers: boolean; asks: boolean }
const does = new Map<ts.Node, Does>()
/** What a function does by its own text and by that of those it calls for itself. */
function whatDoes(f: ts.SignatureDeclaration): Does {
  const seen = does.get(f)
  if (seen) return seen
  const d: Does = { writesSelf: false, writesOthers: false, asks: false }
  does.set(f, d)
  const body = (f as ts.MethodDeclaration).body
  if (!body) { d.asks = true; return d }
  const writes = (target: ts.Expression): void => {
    const p = plain(target), h = ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p) ? holder(p.expression) : p
    changes(h, p)
  }
  const changes = (h: ts.Expression, target: ts.Expression): void => {
    if (h.kind === ts.SyntaxKind.ThisKeyword) d.writesSelf = true
    else if (ts.isIdentifier(h) && !isRow(checker.getTypeAtLocation(h))) { const s = symbolOf(h); if (s?.valueDeclaration && ts.isVariableDeclaration(s.valueDeclaration) && s.valueDeclaration.initializer) { const from = holder(s.valueDeclaration.initializer); if (from.kind === ts.SyntaxKind.ThisKeyword) d.writesSelf = true } } else if (target !== h) d.writesOthers = true
  }
  const look = (n: ts.Node): void => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) writes(n.left)
    else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) writes(n.operand)
    else if (ts.isPropertyAccessExpression(n) && n.expression.getText() === 'G') d.asks = true
    else if (ts.isPropertyAccessExpression(n) && !ts.isCallExpression(n.parent) && holder(n).kind !== ts.SyntaxKind.ThisKeyword && isRow(checker.getTypeAtLocation(holder(n))) && !/^[A-Z]/.test(rootOf(n).getText())) d.asks = true
    else if (ts.isCallExpression(n)) {
      const callee = n.expression
      if (/^GameLogicRandom/.test(callee.getText())) { d.asks = true; d.writesSelf = true } else if (ts.isPropertyAccessExpression(callee)) {
        const o = plain(callee.expression), t = checker.getTypeAtLocation(o), decl = declarationOf(n), name = callee.name.text
        if (o.kind === ts.SyntaxKind.ThisKeyword || o.kind === ts.SyntaxKind.SuperKeyword) {
          if (name === 'getObject' || /ModuleData$/.test(name)) d.asks = true
          else if (decl) { const it = whatDoes(decl); d.asks ||= it.asks; if (!rankOf(typeName(t), name)) { d.writesSelf ||= it.writesSelf; d.writesOthers ||= it.writesOthers } }
        } else if (VALUES.test(typeName(t))) { if (!pure(name) && !/^(length|clone|equals|slice|indexOf|includes|has|find\w*|filter|map|some|every|join)$/.test(name)) changes(holder(o), n) } else if (isRow(t) || /^G\./.test(o.getText())) { d.asks = true; const it = decl && isRow(t) && !/^G\./.test(o.getText()) ? whatDoes(decl) : undefined; if (rankOf(typeName(t), name) || it?.writesSelf || it?.writesOthers || (!it && !pure(name))) d.writesSelf = true }
      } else d.asks = true
    }
    ts.forEachChild(n, look)
  }
  look(body)
  return d
}
/** Classes that others look into in their turns: `class!(.., shared ..)` */
const shared = new Set<string>()
/** The function as rust/ has it, looked for in the class and in those above it. */
function find(owner: ts.Type, name: string): Known | undefined {
  const all: ts.Type[] = [checker.getNonNullableType(owner)]
  let isModule = false
  while (all.length) {
    const t = all.shift()!, n = t.symbol?.name ?? ''
    if (n === 'Module' || n === 'ContainModuleInterface') isModule = true
    const k = known.get(`${n.replace(/Interface$/, '')}.${name}`) ?? known.get(`${n}.${name}`)
    if (k) return k
    all.push(...(t.getBaseTypes?.() ?? []))
  }
  return isModule ? virtual.get(name) : undefined
}
function formOfFunction(owner: ts.Type, name: string, f: ts.SignatureDeclaration | undefined): Form {
  const k = find(owner, name)
  if (k) return k.form
  if (asDeed.has(name)) return 'deed'
  if (asTurn.has(name)) return 'turn'
  if (rankOf(typeName(owner), name)) return 'deed'
  if (!f) return pure(name) ? 'read' : 'turn'
  const d = whatDoes(f)
  if (d.writesOthers) return 'deed'
  return !d.asks && isRow(owner) ? 'row' : d.writesSelf ? 'turn' : 'read'
}

// ---- Writing ----

/** The function that is being written: what it may do, how it names itself, and what it calls that is not there. */
let here: { form: Form; self: string; mine: boolean; owner: boolean } = { form: 'plain', self: '', mine: false, owner: false }
const absent = new Map<string, number>()
/** Variables that hold a row of one's own, as a `Mine`; parameters that are references to a value */
const mines = new Set<ts.Symbol>(), references = new Set<ts.Symbol>()
const isMine = (e: ts.Expression): boolean => {
  const p = plain(e)
  if (here.form !== 'turn' && !(here.form === 'read' && here.mine)) return false
  if (p.kind === ts.SyntaxKind.ThisKeyword) return true
  if (ts.isIdentifier(p)) return mines.has(symbolOf(p)!)
  return ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression) && plain(p.expression.expression).kind === ts.SyntaxKind.ThisKeyword && /^(getObject|getMachineOwner)$/.test(p.expression.name.text)
}
/** My own AI, body, physics: `w[me].m_ai` is a reference, `w.mine` makes it one to write with. */
const isMyOwn = (e: ts.Expression): boolean => { const p = plain(e); return ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression) && /^get(Physics|AI|AIUpdateInterface|Contain|BodyModule|CurrentWeapon)$/.test(p.expression.name.text) && isMine(p.expression.expression) }
/** As a value for somebody who takes any row */
const asIdx = (e: ts.Expression, code: string): string => isMine(e) && isRow(checker.getTypeAtLocation(plain(e))) ? `${code}.idx()` : code
const bareOf = (code: string): string => code.replace(/^\*(?=[\w(])/, '')
/** A call whose answer nobody wants: there a deed can stand. */
let alone: ts.Node | undefined

let done = 0, left = 0, aliases = 0
/** Constants of the file whose names some function also gives to a variable: Rust does not let one hide the other. */
const hidden = new Set<ts.Symbol>()
function findHidden(): void {
  const locals = new Set<string>(), constants: ts.Symbol[] = []
  const look = (n: ts.Node): void => { if ((ts.isVariableDeclaration(n) || ts.isParameter(n)) && ts.isIdentifier(n.name)) { if (ts.isVariableDeclaration(n) && n.parent.parent?.parent === source) constants.push(symbolOf(n.name)!); else locals.add(n.name.text) } ts.forEachChild(n, look) }
  look(source)
  for (const c of constants) if (locals.has(c.name)) hidden.add(c)
}
const RESERVED = new Set(['type', 'move', 'match', 'ref', 'fn', 'in', 'loop', 'mod', 'use', 'where', 'box', 'final', 'override', 'self', 'impl', 'mut', 'pub', 'str', 'dyn', 'as', 'priv', 'yield', 'gen'])
const word = (s: string): string => RESERVED.has(s) ? `r#${s}` : s.replace(/\$/g, '_')
const rust = (k: Kind): string => {
  if (k === 'lit' || k === 'num?' || k === 'int?') return 'f64'
  if (k === 'f32') return 'Real'
  if (k.startsWith('[')) return `&mut [${rust(k.slice(1, -1))}]`
  if (k.startsWith('*')) return `Option<Idx<${k.slice(1)}>>`
  return k
}
const isFloat = (k: Kind) => k === 'f32' || k === 'f64'
const isInt = (k: Kind) => /^[iu](8|16|32|size)$/.test(k)
class Cannot extends Error {}

function literal(text: string, want: Kind): string {
  const v = Number(text)
  if (isFloat(want)) {
    const v32 = Math.fround(v), short = want === 'f32' ? [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => Number(v32.toPrecision(d))).find(x => Math.fround(x) === v32) ?? v : v
    if (short !== v) return literal(String(short), want)
    const s = Math.abs(v) >= 1e21 || (v !== 0 && Math.abs(v) < 1e-7) ? v.toExponential() : String(v); return /[.e]/.test(s) ? s : `${s}.0` }
  if (Number.isInteger(v)) return want === 'i32' && v > 2147483647 ? `${v}u32 as i32` : String(v)
  return String(v)
}
/** The value of `e` as a `want`. What is exact is converted, what rounds is left to fround. */
function as(e: ts.Expression, want: Kind): string {
  const p = plain(e)
  if (ts.isNumericLiteral(p)) return isUnknown(want) && !/[.e]/.test(p.text) ? p.text : literal(p.text, isUnknown(want) ? 'f64' : want)
  if (ts.isPrefixUnaryExpression(p) && p.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(plain(p.operand))) return isUnknown(want) && !/[.e]/.test(p.operand.getText()) ? p.getText() : `-${literal((plain(p.operand) as ts.NumericLiteral).text, isUnknown(want) ? 'f64' : want)}`
  if (ts.isConditionalExpression(p)) return `if ${bool(p.condition)} { ${as(p.whenTrue, want)} } else { ${as(p.whenFalse, want)} }`
  const k = kindOf(p)
  if (isFloat(want) && (isFloat(k) || k === 'lit') && k !== want && ts.isBinaryExpression(p)) return `(${expression(p)}) as ${want}`
  const code = expression(p, want)
  if (k === want || isUnknown(want) || k === 'num?' || k === 'enum' || want === 'enum') return code
  if (k === 'lit') return ts.isIdentifier(p) || ts.isPropertyAccessExpression(p) ? `(${code} as ${want})` : code
  if ((isFloat(k) || isInt(k)) && (isFloat(want) || isInt(want))) return `(${code} as ${want})`
  if (k === 'bool' && isInt(want)) return `(${code} as ${want})`
  return code
}
const isNullable = (t: ts.Type): boolean => t.isUnion() && t.types.some(x => (x.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)) !== 0)
function bool(e: ts.Expression): string {
  const p = plain(e)
  const t = checker.getTypeAtLocation(p)
  if (isBoolean(t)) return expression(p)
  if (isNumber(t)) return `${wrapped(p)} != ${literal('0', kindOf(p))}`
  return `${expression(p)}.is_some()`
}
const wrapped = (e: ts.Expression, want?: Kind): string => { const p = plain(e), c = want ? as(p, want) : expression(p); return ts.isBinaryExpression(p) || (ts.isConditionalExpression(p)) || / as \w+$/.test(c) && !c.startsWith('(') ? `(${c})` : c }
const COMPARE: Partial<Record<ts.SyntaxKind, string>> = { [ts.SyntaxKind.EqualsEqualsEqualsToken]: '==', [ts.SyntaxKind.ExclamationEqualsEqualsToken]: '!=', [ts.SyntaxKind.LessThanToken]: '<', [ts.SyntaxKind.GreaterThanToken]: '>', [ts.SyntaxKind.LessThanEqualsToken]: '<=', [ts.SyntaxKind.GreaterThanEqualsToken]: '>=' }
const ARITH: Partial<Record<ts.SyntaxKind, [string, string]>> = { [ts.SyntaxKind.PlusToken]: ['+', 'wrapping_add'], [ts.SyntaxKind.MinusToken]: ['-', 'wrapping_sub'], [ts.SyntaxKind.AsteriskToken]: ['*', 'wrapping_mul'], [ts.SyntaxKind.SlashToken]: ['/', '/'], [ts.SyntaxKind.PercentToken]: ['%', '%'] }

function arithmetic(e: ts.BinaryExpression, k: Kind): string {
  const a = ARITH[e.operatorToken.kind]!
  if (isInt(k) && k !== 'usize' && a[1] !== '/' && a[1] !== '%') {
    const l = plain(e.left), typed = ts.isNumericLiteral(l) ? `${l.text}_${k}` : ts.isBinaryExpression(l) && ts.isNumericLiteral(plain(l.left)) && !ARITH[l.operatorToken.kind] ? `(${expression(l)} as ${k})` : wrapped(l, k)
    return `${typed}.${a[1]}(${as(e.right, k)})`
  }
  return `${wrapped(e.left, k)} ${a[0]} ${wrapped(e.right, k)}`
}
function call(e: ts.CallExpression, want?: Kind): string {
  const f = e.expression.getText(), a = e.arguments
  if (/(^|\.)fround$/.test(f)) {
    const p = plain(a[0]!)
    if (ts.isCallExpression(p) && p.expression.getText() === 'Math.sqrt' && kindOf(p.arguments[0]!) !== 'f64') return `${wrapped(p.arguments[0]!, 'f32')}.sqrt()`
    if (ts.isBinaryExpression(p) && ARITH[p.operatorToken.kind]) {
      const l = kindOf(p.left), r = kindOf(p.right)
      const small = (k: Kind) => k === 'f32' || k === 'lit' || k === 'num?'
      if (small(l) && small(r)) return `(${arithmetic(p, 'f32')})`
      if ((small(l) && isInt(r)) || (isInt(l) && small(r))) return `(${arithmetic(p, 'f32')})` // exact below 2^24
      if (isInt(l) && isInt(r)) return `((${wrapped(p.left, 'f64')} ${ARITH[p.operatorToken.kind]![0]} ${wrapped(p.right, 'f64')}) as f32)`
      return `((${wrapped(p.left, 'f64')} ${ARITH[p.operatorToken.kind]![0]} ${wrapped(p.right, 'f64')}) as f32)`
    }
    return ts.isNumericLiteral(p) ? literal(String(Math.fround(Number(p.text))), 'f32') + (want === 'f64' ? 'f32' : '') : wrapped(p, 'f32')
  }
  if (f === 'toInt') return `(${as(a[0]!, kindOf(a[0]!) === 'f32' ? 'f32' : 'f64')}).to_int()`
  if (f === 'Math.abs') { const k = kindOf(a[0]!); return `${wrapped(a[0]!, isUnknown(k) ? 'f32' : k)}.abs()` }
  if (f === 'Math.sqrt') return `${wrapped(a[0]!, 'f64')}.sqrt()`
  if (/^Math\.(floor|ceil|trunc)$/.test(f)) return `${wrapped(a[0]!)}.${f.slice(5)}()`
  if (/^Math\.(min|max)$/.test(f)) { const k = kindOf(e), all = a.map(x => as(x, k)); return all.slice(1).reduce((l, r) => `${f.slice(5)}(${l}, ${r})`, all[0]!) }
  if (f === 'Math.imul') return `${ts.isNumericLiteral(plain(a[0]!)) ? `${plain(a[0]!).getText()}_i32` : wrapped(a[0]!, 'i32')}.wrapping_mul(${as(a[1]!, 'i32')})`
  if (f === 'Number.isNaN') return `${wrapped(a[0]!)}.is_nan()`
  if (f === 'FXList.doFXObj') return `effectOn(w, ${expression(a[0]!)}, ${asIdx(a[1]!, expression(a[1]!))})`
  if (f === 'FXList.doFXPos') return `effectAt(w, ${expression(a[0]!)}, ${reference(expression(a[1]!))})`
  if (MASKS[f]) return `${MASKS[f]![0]}::of(${listed(e)})`
  if (ts.isPropertyAccessExpression(e.expression) && /^find\w*Module$/.test(e.expression.name.text)) {
    // Its key is the name of a class: `findUpdateModule(key_StickyBombUpdate.key())`.
    const key = plain(a[0]!), made = ts.isCallExpression(key) && ts.isPropertyAccessExpression(key.expression) ? madeOf(key.expression.expression) : undefined, name = made && ts.isNewExpression(made) ? made.arguments?.[0] : undefined
    if (name && ts.isStringLiteral(name)) return `Object::findModule::<${name.text}>(w, ${asIdx(e.expression.expression, expression(e.expression.expression))})`
  }
  const d = declarationOf(e)
  const m = ts.isPropertyAccessExpression(e.expression) ? methodOf(checker.getTypeAtLocation(e.expression.expression), e.expression.name.text, a.length) : undefined
  const parameters = a.map((x, i) => {
    const p = d?.parameters[i], s = p && symbolOf(p.name)
    const k = (s && kinds.get(s)) ?? m?.params[i] ?? 'num?'
    if (k.startsWith('[')) { const v = plain(x), sy = ts.isIdentifier(v) ? symbolOf(v) : undefined; return sy?.valueDeclaration && ts.isParameter(sy.valueDeclaration) ? expression(x) : `&mut ${expression(x)}` }
    const wants = p ? checker.getTypeAtLocation(p.name) : undefined
    const has = checker.getTypeAtLocation(plain(x))
    if (plain(x).kind === ts.SyntaxKind.NullKeyword) return 'None'
    const code = asIdx(x, as(x, k))
    return wants && isNullable(wants) && !isNullable(has) && !isNumber(has) ? `Some(${code})` : code
  })
  /** As the function of rust/ takes them: `Option`, `&`, `&mut`, and the frame, which it cannot ask for itself. */
  const fit = (k: Known | undefined, from: number): string[] => {
    const all = parameters.map((x, i) => {
      const t = k?.params[i + from], has = checker.getTypeAtLocation(plain(a[i]!)), inner = x.startsWith('Some(') ? x.slice(5, -1) : x
      if (t === undefined) return VALUES.test(typeName(has)) && !k ? reference(inner) : k ? x : inner
      const n = inner !== x || x === 'None' || (isNullable(has) && !isNumber(has)), one = t.startsWith('Option<') ? t.slice(7, -1) : t
      const fitted = one.startsWith('&mut ') ? (inner.startsWith('&') || references.has(symbolOf(plain(a[i]!))!) ? bareOf(inner) : `&mut ${inner}`) : one.startsWith('&') ? reference(inner) : /^Mine</.test(one) ? inner.replace(/\.idx\(\)$/, '') : inner
      return t.startsWith('Option<') ? (n && inner === x ? x : `Some(${fitted})`) : fitted
    })
    if (k && k.params.length === from + a.length + 1 && k.params.at(-1) === 'u32') all.push('w.getFrame()')
    return all
  }
  /** The world is lent to one at a time: what has to be asked for an argument is asked before. */
  const make = (f: string, all: string[], everything = false): string => {
    const before: string[] = []
    const those = all.map((x, i) => i > 0 && (/\bw[.[(,)]/.test(x) || (everything && !/^&?(mut )?[\w.:]+$/.test(x))) && !/^w\.me\(\)$/.test(x) ? (before.push(`let ${/^&mut /.test(x) ? 'mut ' : ''}a${i} = ${x.replace(/^&(mut )?/, '')}; `), `${/^&(mut )?/.exec(x)?.[0] ?? ''}a${i}`) : x)
    return before.length ? `{ ${before.join('')}${f}(${those.join(', ')}) }` : `${f}(${all.join(', ')})`
  }
  /** `whom.f(..)` as the one who runs it may do it. */
  const does = (k: Known | undefined, form: Form, f: string, it: string, mine: boolean, rank: string, from: number): string => {
    const args = fit(k, from)
    if (form === 'read') return make(f, ['w', ...(from ? [mine && !/^Mine</.test(k?.params[0] ?? '') ? `${it}.idx()` : it] : []), ...args])
    const him = mine && (form === 'deed' || !from) && !it.endsWith('.idx()') ? `${it}.idx()` : it
    if (form === 'deed' && here.form !== 'turn') return make(f, ['w', ...(from ? [him] : []), ...args])
    if (form === 'turn' && mine) return make(f, ['w', ...(from ? [it] : []), ...args])
    if (here.form === 'turn' && alone !== e) throw new Cannot(form === 'deed' ? 'what a deed answers: go on in w.again' : 'what somebody else answers after he has changed himself')
    // It is done later, or by somebody else: what has to be asked of the world is asked now.
    const before: string[] = [], keep = (x: string, name: string): string => {
      const inner = x.replace(/^&(mut )?/, ''), sign = x.slice(0, x.length - inner.length)
      if (!/\bw[.[(,)]|^me$/.test(inner) && !(sign && references.has(symbolOf(plain(a[Number(name.slice(1))] ?? e))!)) && !inner.startsWith('*')) return x
      before.push(`let ${sign === '&mut ' ? 'mut ' : ''}${name} = ${sign && !/\bw[.[(,)]/.test(inner) ? '*' : ''}${inner}; `)
      return sign + name
    }
    const whom = keep(him, 'whom'), those = args.map((x, i) => keep(x, `a${i}`)).map(x => `, ${x}`).join('')
    const does = form === 'deed' ? `w.then(rank::${rank}, ${whom}, move |w| ${f}(w${from ? `, ${whom}` : ''}${those}))` : here.form === 'turn' ? (from ? `w.tell(rank::ORDER, ${whom}, move |w| { let it = w.mine(${whom}); ${f}(w, it${those}) })` : `w.tell(rank::ORDER, ${whom}, move |w| ${f}(w${those}))`)
      : from ? `{ let mut him = w.be(${whom}); let it = him.mine(${whom}); ${f}(&mut him, it${those}) }` : `${f}(&mut w.be(${whom})${those})`
    return before.length ? `{ ${before.join('')}${does} }` : does
  }
  if (ts.isPropertyAccessExpression(e.expression)) {
    const o = e.expression.expression, name = word(e.expression.name.text), p = plain(o), t = checker.getTypeAtLocation(o), isThis = p.kind === ts.SyntaxKind.ThisKeyword
    const known_ = (k: Known): string => (k.result.startsWith('&') && VALUES.test(k.result.replace(/^&('\w+ )?(mut )?/, '')) ? '*' : '')
    if (isThis && /^(getObject|getMachineOwner)$/.test(name)) return here.form === 'turn' || (here.form === 'read' && here.mine) ? 'w.me()' : 'me'
    if (/ModuleData$/.test(name) && /^get/.test(name)) return `data::<${typeName(checker.getTypeAtLocation(e))}>(w, ${isMine(o) ? `${expression(o)}.idx()` : expression(o)})`
    if (isThis && name === 'setWakeFrame') return `w.awaken(this, w.getFrame() + ${as(a[1]!, 'u32')})`
    const isObject = typeName(t) === 'Object'
    if (isObject && GETTERS[name]) return `w[${expression(o)}].${GETTERS[name]}`
    if (isObject && name === 'getID') return `w.getID(${asIdx(o, expression(o))})`
    if (/^G\.The(Writable)?\w+$/.test(p.getText())) {
      const the = p.getText().slice(2).replace('TheWritable', 'The'), k = known.get(`${the.slice(3)}.${name}`)
      if (the === 'TheGameLogic' && name === 'getFrame') return 'w.getFrame()'
      if (the === 'TheGameLogic' && name === 'findObjectByID') return `w.findObjectByID(${parameters[0]})`
      if (/^The(Audio|Eva|InGameUI|GameClient|TacticalView|Radar|Display|FXListStore|ParticleSystemManager)$/.test(the)) throw new Cannot('what is seen or heard leaves the logic as a row')
      if (k) {
        // A deed is that of the thing that it is about.
        if (k.form === 'deed' && here.form === 'turn') return does(k, 'deed', k.name, /^Obj$|^Idx</.test(k.params[0] ?? '') ? fit(k, 0)[0]! : 'w.me().idx()', false, rankOf(the.slice(3), name) ?? 'MAKE', 0)
        return make(k.name, ['w', ...fit(k, 0)])
      }
      if (new RegExp(`pub ${the}: `).test(store)) return `rules(w).${the}.${name}(${fit(k, 0).join(', ')})`
      absent.set(`${the}.${name}`, (absent.get(`${the}.${name}`) ?? 0) + 1)
      return `w.the::<${the.slice(3)}>().${name}(${fit(k, 0).join(', ')})`
    }
    const k = find(t, name), n = typeName(t)
    if (VALUES.test(n)) {
      if (name === 'set' && a.length === 1) return `${bareOf(expression(o))} = ${parameters[0]}`
      if (name === 'clone') return expression(o)
      if (n === 'Array' && name === 'includes') return `${expression(o)}.contains(&${parameters[0]})`
      return `${bareOf(expression(o))}.${name}(${(k ? fit(k, 0) : parameters.map((x, i) => VALUES.test(typeName(checker.getTypeAtLocation(plain(a[i]!)))) && n !== 'Array' ? reference(x) : x)).filter(x => !/^&?(mut )?returned$/.test(x)).join(', ')})`
    }
    if (!k && STORES[n] && !isThis) return `rules(w).${STORES[n]}[${expression(o)}].${name}(${fit(k, 0).join(', ')})`
    if (ts.isIdentifier(p) && /^[A-Z]/.test(p.text) && !(symbolOf(p)!.flags & ts.SymbolFlags.Variable)) { const form = k?.form ?? (d && /\bG\.|\bGameLogicRandom/.test(d.getText()) ? 'read' : 'plain'); return make(k?.name ?? `${p.text}::${name}`, [...(form === 'plain' ? [] : ['w']), ...fit(k, 0)]) }
    const isSuper = p.kind === ts.SyntaxKind.SuperKeyword, form = formOfFunction(t, name, d), mine = isSuper ? here.mine : isMine(o), it = isSuper ? 'this' : expression(o)
    if (!k) { const c = isThis || isSuper ? '' : `${n}.${name}`; if (c) absent.set(c, (absent.get(c) ?? 0) + 1) }
    if (form === 'row') {
      const call = (row: string): string => `${row}.${name}(${fit(k, 0).join(', ')})`
      if (isThis && here.form === 'row') return call(here.self)
      const writes = k ? false : !!d && whatDoes(d).writesSelf
      if (writes && !mine && here.form === 'turn') { if (alone !== e) throw new Cannot('what somebody else answers after he has changed himself'); return `{ let whom = ${it}; w.tell(rank::ORDER, whom, move |w| { let it = w.mine(whom); w[it].${name}(${fit(k, 0).join(', ')}) }) }` }
      return `${k ? known_(k) : ''}${call(`w[${it}]`)}`
    }
    const f = k?.name || `${isThis ? 'Self' : isSuper ? 'Super' : n.replace(/Interface$/, m2 => n === 'AIUpdateInterface' ? m2 : '')}::${name}`
    // A function of a class takes the row as its second argument, unless it is only for the one whose turn it is.
    const from = k && k.params.length === a.length ? 0 : 1
    return `${k ? known_(k) : ''}${does(k, form, f, it, mine, rankOf(n, name) ?? 'ORDER', from)}`
  }
  if (ts.isIdentifier(e.expression)) {
    if (f === 'GameLogicRandomValue') return `w.int(${as(a[0]!, 'i32')}, ${as(a[1]!, 'i32')})`
    if (f === 'GameLogicRandomValueReal') return `w.real(${as(a[0]!, 'f32')}, ${as(a[1]!, 'f32')})`
    if (f === 'UPDATE_SLEEP') return as(a[0]!, 'u32')
    if (f === 'STATE_SLEEP') return `Sleep(${as(a[0]!, 'u32')})`
    if (f === 'Sqrt') return `Sqrt(${as(a[0]!, 'f32')})`
    if (f === 'sum2') return `(${wrapped(a[0]!, 'f32')} * ${wrapped(a[1]!, 'f32')} + ${wrapped(a[2]!, 'f32')} * ${wrapped(a[3]!, 'f32')})`
    if (f === 'sum3') return `(${[0, 2, 4].map(i => `${wrapped(a[i]!, 'f32')} * ${wrapped(a[i + 1]!, 'f32')}`).join(' + ')})`
    if (d && ts.isFunctionDeclaration(d) && !!d.body && takesWorld(d)) return make(word(f), ['w', ...fit(undefined, 0)])
    return `${word(f)}(${fit(undefined, 0).join(', ')})`
  }
  throw new Cannot('a call through a value')
}
const reference = (x: string): string => x.startsWith('&') || x === 'None' ? x : x.startsWith('*') ? x.slice(1) : `&${x}`
const takesWorld = (f: ts.FunctionDeclaration): boolean => { const d = whatDoes(f); return d.asks && has(f, n => (ts.isPropertyAccessExpression(n) && n.expression.getText() === 'G') || (ts.isCallExpression(n) && /^GameLogicRandom/.test(n.expression.getText())) || (ts.isParameter(n) && isRow(checker.getTypeAtLocation(n.name)))) }
/** Functions that only read take the world as it is. The original names them so; those that do not keep to it stand here. */
const pure = (name: string): boolean => /^(get|is|has|can|test|find|calc|should|was|are|would|estimate|compute[A-Z]|perps|r#)/.test(name) && !/^(getStateMachine|canSomething|getPui)$/.test(name)
/** Variables that stand unwrapped here: `if let Some(x) = x` or `let Some(x) = x else`. */
const bare = new Set<ts.Symbol>()
const declared = (s: ts.Symbol | undefined): ts.Type | undefined => s?.valueDeclaration && (ts.isVariableDeclaration(s.valueDeclaration) || ts.isParameter(s.valueDeclaration)) ? checker.getTypeOfSymbolAtLocation(s, s.valueDeclaration) : undefined
const optional = (e: ts.Expression): boolean => { const p = plain(e); if (ts.isIdentifier(p)) { const s = symbolOf(p), t = declared(s); if (t) return isNullable(t) && !bare.has(s!) } return isNullable(checker.getTypeAtLocation(p)) }
const STRUCTS = /^(Coord[23]D|Vector3|Matrix3D|ICoord\dD|DamageInfo\w*|Region\w*|WeaponBonus|GeometryInfo|Armor)$/
/** Files that keep a scratch struct at the top for a function: there it is a variable of its own. */
const scratchStruct = (s: ts.Symbol | undefined): boolean => !!s?.valueDeclaration && ts.isVariableDeclaration(s.valueDeclaration) && s.valueDeclaration.parent.parent.parent === source && !!s.valueDeclaration.initializer && ts.isNewExpression(s.valueDeclaration.initializer) && STRUCTS.test(typeName(checker.getTypeAtLocation(s.valueDeclaration)))
/** Condition with `x &&` as `let Some(x) = x &&`: the names that it unwraps are added to `bare` until `done` is called. */
const assignedIn = (n: ts.Node, s: ts.Symbol): boolean => has(n, x => ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(plain(x.left)) && symbolOf(plain(x.left)) === s)
function condition(e: ts.Expression, body: ts.Node | undefined, names: ts.Symbol[]): string {
  const p = plain(e), K = ts.SyntaxKind
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === K.AmpersandAmpersandToken) { const l = condition(p.left, body, names); return `${l} && ${condition(p.right, body, names)}` }
  const x = ts.isBinaryExpression(p) && p.operatorToken.kind === K.ExclamationEqualsEqualsToken && plain(p.right).kind === K.NullKeyword ? plain(p.left) : p
  if (ts.isIdentifier(x) && !isNumber(checker.getTypeAtLocation(x)) && !isBoolean(checker.getTypeAtLocation(x))) {
    const s = symbolOf(x)!
    if (optional(x) && !(body && assignedIn(body, s))) { bare.add(s); names.push(s); return `let Some(${word(x.text)}) = ${word(x.text)}` }
  }
  const c = bool(p)
  return ts.isBinaryExpression(p) && p.operatorToken.kind === K.BarBarToken ? `(${c})` : c
}
const isMemory = (e: ts.Expression) => /^(F32|F64|U32)$/.test(e.getText())
/** MAKE_KINDOF_MASK(..) is `KindOfMaskType::of([..])`. A constant of a file is the list alone, for `of` is no function for constants. */
const MASKS: Record<string, [string, string]> = {
  MAKE_KINDOF_MASK: ['KindOfMaskType', 'KindOfType'], MAKE_MODELCONDITION_MASK: ['ModelConditionFlags', 'ModelConditionFlagType'], MAKE_OBJECT_STATUS_MASK: ['ObjectStatusMaskType', 'ObjectStatusTypes'],
  MAKE_DISABLED_MASK: ['DisabledMaskType', 'DisabledType'], MAKE_SPECIALPOWER_MASK: ['SpecialPowerMaskType', 'SpecialPowerType'],
}
const maskOf = (e: ts.Node | undefined): ts.CallExpression | undefined => e && ts.isCallExpression(e) && MASKS[e.expression.getText()] ? e : undefined
const madeOf = (e: ts.Expression): ts.Expression | undefined => { const d = symbolOf(e)?.valueDeclaration; return d && ts.isVariableDeclaration(d) && ts.isVariableStatement(d.parent.parent) && ts.isSourceFile(d.parent.parent.parent) && d.initializer ? plain(d.initializer) : undefined }
const listed = (e: ts.CallExpression): string => `[${e.arguments.map(x => expression(x)).join(', ')}]`
function expression(e: ts.Expression, want?: Kind): string {
  const K = ts.SyntaxKind
  if (ts.isParenthesizedExpression(e)) return `(${expression(e.expression, want)})`
  if (ts.isNonNullExpression(e) && ts.isIdentifier(plain(e))) return expression(plain(e), want)
  if (ts.isNonNullExpression(e)) { const inner = expression(e.expression, want), t = checker.getTypeAtLocation(e.expression); return isNullable(t) && !isNumber(checker.getNonNullableType(t)) && !/^&?w\[|^w\.me|^me$/.test(inner) ? `${inner}.unwrap()` : inner }
  if (ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) return expression(e.expression, want)
  if (ts.isNumericLiteral(e)) return literal(e.text, want ?? 'lit')
  if (e.kind === K.TrueKeyword) return 'true'
  if (e.kind === K.FalseKeyword) return 'false'
  if (e.kind === K.NullKeyword) return 'None'
  if (e.kind === K.ThisKeyword) return here.self
  if (ts.isStringLiteral(e)) return JSON.stringify(e.text)
  if (ts.isIdentifier(e) && maskOf(madeOf(e))) return `${MASKS[maskOf(madeOf(e))!.expression.getText()]![0]}::of(${e.text})`
  if (ts.isIdentifier(e) && here.form !== 'row' && here.form !== 'plain') {
    // A game has 30 or 60 steps a second. What a file says in frames is in steps already.
    if (e.text === 'LOGICFRAMES_PER_SECOND') return '(w.steps() as i32)'
    if (e.text === 'SECONDS_PER_LOGICFRAME_REAL') return '(1.0 / w.steps() as f32)'
    if (e.text === 'MSEC_PER_LOGICFRAME_REAL') return '(1000.0 / w.steps() as f32)'
    if (/\bLOGICFRAMES_PER_SECOND\b/.test(madeOf(e)?.getText() ?? '') && isNumber(checker.getTypeAtLocation(e))) return `(frames(w, ${e.text}) as i32)`
  }
  if (ts.isArrayLiteralExpression(e)) {
    const all = e.elements.map(x => { if (ts.isSpreadElement(x)) throw new Cannot('ArrayLiteralExpression'); return expression(x) }).join(', '), t = checker.getContextualType(e)
    return t && checker.isTupleType(t) ? `(${all})` : `vec![${all}]`
  }
  if (ts.isTemplateExpression(e)) {
    const quoted = (x: string) => JSON.stringify(x.replace(/[{}]/g, '$&$&')).slice(1, -1)
    const isText = (x: ts.Expression) => (checker.getTypeAtLocation(x).flags & ts.TypeFlags.StringLike) !== 0
    return `AsciiString::from(format!("${quoted(e.head.text)}${e.templateSpans.map(x => `{}${quoted(x.literal.text)}`).join('')}", ${e.templateSpans.map(x => isText(x.expression) ? `shown(&${expression(x.expression)})` : expression(x.expression)).join(', ')}).as_str())`
  }
  if (ts.isIdentifier(e)) return references.has(symbolOf(e)!) ? `*${word(e.text)}` : e.text === 'NaN' ? 'f64::NAN' : e.text === 'Infinity' ? 'f64::INFINITY' : e.text === 'undefined' ? 'None' : hidden.has(symbolOf(e)!) ? `${e.text}_const` : optional(e) && !isNullable(checker.getTypeAtLocation(e)) && !isNumber(checker.getTypeAtLocation(e)) ? `${word(e.text)}.unwrap()` : word(e.text)
  if (ts.isPropertyAccessExpression(e)) {
    const o = plain(e.expression), name = e.name.text === 'in' ? 'in_' : word(e.name.text)
    if (/^G\.The(Writable)?GlobalData$/.test(o.getText())) return `rules(w).TheGlobalData.${name}`
    if (/^G\.TheAI!?\.getAiData\(\)$/.test(o.getText())) return `rules(w).TheAIData.${name}`
    if (/^(UpdateSleepTime|StateReturnType)$/.test(o.getText())) return ({ STATE_CONTINUE: 'Continue', STATE_SUCCESS: 'Success', STATE_FAILURE: 'Failure' } as Record<string, string>)[name] ?? name
    const s = symbolOf(o), t = checker.getTypeAtLocation(e.expression)
    if (ts.isIdentifier(o) && s && !(s.flags & ts.SymbolFlags.Variable && !checker.getTypeAtLocation(e).isNumberLiteral()) || (ts.isIdentifier(o) && /^[A-Z]\w+$/.test(o.text) && /^[A-Z]/.test(name))) return `${o.getText()}::${name}`
    if (name === 'length') return `${expression(e.expression)}.len()`
    if (o.kind === K.ThisKeyword) return here.self === 'self' || here.self === 'it' ? `${here.self}.${name}` : here.self === 'template' ? `rules(w).${STORES[className(e)]}[this].${name}` : `w[this].${name}`
    const n = typeName(t)
    if (STORES[n] && !/getTemplate\(\)!?$/.test(o.getText())) return `rules(w).${STORES[n]}[${expression(e.expression)}].${name}`
    return VALUES.test(n) || /ModuleData$/.test(n) || STORES[n] ? `${bareOf(expression(e.expression))}.${name}` : `w[${expression(e.expression)}].${name}`
  }
  if (ts.isElementAccessExpression(e)) {
    const i = plain(e.argumentExpression)
    const index = ts.isNumericLiteral(i) ? i.text : `${wrapped(e.argumentExpression, 'i32')} as usize`
    if (isMemory(e.expression)) return `memory.${e.expression.getText()}(${index})`
    return `${expression(e.expression)}[${index}]`
  }
  if (ts.isPrefixUnaryExpression(e)) {
    if (e.operator === K.ExclamationToken) { const t = checker.getTypeAtLocation(plain(e.operand)); return isBoolean(t) ? `!${wrapped(e.operand)}` : isNumber(t) ? `${wrapped(e.operand)} == ${literal('0', kindOf(e.operand))}` : `${expression(e.operand)}.is_none()` }
    if (e.operator === K.MinusToken) { const k = kindOf(e.operand); return isInt(k) ? `${wrapped(e.operand)}.wrapping_neg()` : `-${wrapped(e.operand, isUnknown(k) && want ? want : k)}` }
    if (e.operator === K.TildeToken) return `!${number(e.operand, kindOf(e.operand))}`
    throw new Cannot('++ inside an expression')
  }
  if (ts.isConditionalExpression(e)) { const k = want ?? kindOf(e); return `if ${bool(e.condition)} { ${as(e.whenTrue, k)} } else { ${as(e.whenFalse, k)} }` }
  if (ts.isCallExpression(e)) return call(e, want)
  if (ts.isNewExpression(e)) {
    const n = e.expression.getText(), a = e.arguments ?? []
    if (STRUCTS.test(n)) return a.length ? `${n}::new(${a.map(x => as(x, 'f32')).join(', ')})` : `${n}::default()`
    throw new Cannot(`new ${n}`)
  }
  if (ts.isBinaryExpression(e)) {
    const op = e.operatorToken.kind
    if (op === K.BarToken && e.right.getText() === '0') {
      const p = plain(e.left), k = kindOf(p)
      if (ts.isBinaryExpression(p) && ARITH[p.operatorToken.kind] && !isFloat(kindOf(p.left)) && !isFloat(kindOf(p.right))) return `(${arithmetic(p, 'i32')})`
      if (isFloat(k)) return `${wrapped(p)}.to_int_js()`
      return k === 'i32' ? expression(p) : `(${wrapped(p, 'i32')})`
    }
    if (op === K.GreaterThanGreaterThanGreaterThanToken) {
      const p = plain(e.left)
      if (e.right.getText() === '0') return ts.isBinaryExpression(p) && ARITH[p.operatorToken.kind] ? `(${arithmetic(p, 'u32')})` : ts.isBinaryExpression(p) ? `(${bits(p, 'u32')})` : `(${wrapped(p, 'u32')})`
      return `(${wrapped(p, 'u32')} >> ${as(e.right, 'u32')})`
    }
    if (op === K.LessThanLessThanToken) return `(${ts.isNumericLiteral(plain(e.left)) ? `${plain(e.left).getText()}_i32` : wrapped(e.left, 'i32')} << ${wrapped(e.right, 'i32')})`
    if (op === K.GreaterThanGreaterThanToken) return `(${wrapped(e.left, 'i32')} >> ${wrapped(e.right, 'i32')})`
    if (op === K.AmpersandToken || op === K.BarToken || op === K.CaretToken) return `(${bits(e, kindOf(e))})`
    if (COMPARE[op]) {
      const l = plain(e.left), r = plain(e.right)
      if (r.kind === K.NullKeyword || r.getText() === 'undefined') return `${expression(l)}.${op === K.EqualsEqualsEqualsToken ? 'is_none' : 'is_some'}()`
      const lt = checker.getTypeAtLocation(l), a = kindOf(l), b = kindOf(r)
      if (!isNumber(lt)) { const rt = checker.getTypeAtLocation(r), ln = isNullable(lt) && optional(l), rn = isNullable(rt) && optional(r), le = asIdx(l, expression(l)), re = asIdx(r, expression(r)); return `${ln || !rn ? le : `Some(${le})`} ${COMPARE[op]} ${rn || !ln ? re : `Some(${re})`}` }
      let k = isUnknown(a) ? b : isUnknown(b) ? a : a === b ? a : isFloat(a) || isFloat(b) ? 'f64' : a === 'enum' || b === 'enum' ? 'enum' : 'i32'
      if ((k === 'i32' || k === 'u32') && [l, r].some(x => ts.isNumericLiteral(x) && !Number.isInteger(Number(x.text)))) k = 'f64'
      return `${wrapped(l, k)} ${COMPARE[op]} ${wrapped(r, k)}`
    }
    if (op === K.AmpersandAmpersandToken || op === K.BarBarToken) {
      const side = (x: ts.Expression) => { const c = bool(x), p = plain(x); return ts.isBinaryExpression(p) && p.operatorToken.kind !== op && [K.AmpersandAmpersandToken, K.BarBarToken].includes(p.operatorToken.kind) ? `(${c})` : c }
      return `${side(e.left)} ${op === K.BarBarToken ? '||' : '&&'} ${side(e.right)}`
    }
    if (ARITH[op]) { let k = kindOf(e); if (isUnknown(k)) k = want && !isUnknown(want) ? want : 'f64'; return arithmetic(e, k) }
    if (op === K.EqualsToken) throw new Cannot('an assignment inside an expression')
    if (op === K.QuestionQuestionToken) { const l = expression(e.left), r = plain(e.right); return r.kind === K.NullKeyword ? l : `${l}.unwrap_or(${as(r, kindOf(e.left))})` }
  }
  throw new Cannot(ts.SyntaxKind[e.kind]!)
}
/** An enum is a number in a struct of its own. */
const isEnum = (e: ts.Expression): boolean => { const p = plain(e), k = kindOf(p); return k === 'enum' || (/^[A-Z]\w+$/.test(k) && k !== 'SleepTime' && k !== 'StateReturn' && isNumber(checker.getTypeAtLocation(p))) || (ts.isIdentifier(p) && isEnumConstant(symbolOf(p))) }
const isEnumConstant = (s: ts.Symbol | undefined): boolean => { const d = s?.valueDeclaration; return !!d && (ts.isBindingElement(d) ? /^[A-Z]/.test((d.parent.parent as ts.VariableDeclaration).initializer?.getText() ?? '') : ts.isVariableDeclaration(d) && !!d.initializer && ts.isPropertyAccessExpression(plain(d.initializer)) && kindOf(d.initializer) === 'enum') }
const number = (e: ts.Expression, k: Kind): string => isEnum(e) ? `${wrapped(e)}.0` : wrapped(e, k)
const bits = (e: ts.BinaryExpression, k: Kind): string => `${number(e.left, k)} ${e.operatorToken.getText()} ${number(e.right, k)}`

function assignment(e: ts.BinaryExpression): string {
  const K = ts.SyntaxKind, l = plain(e.left), op = e.operatorToken.kind
  const k = kindOf(l)
  if (ts.isElementAccessExpression(l) && isMemory(l.expression)) return `memory.set_${l.expression.getText()}(${l.argumentExpression.getText()}, ${as(e.right, elementOf(checker.getTypeAtLocation(l.expression))!)});`
  const target = expression(l)
  if (op === K.EqualsToken) {
    const r = plain(e.right)
    if (ts.isBinaryExpression(r) && r.operatorToken.kind === K.EqualsToken) return `${assignment(r)} ${target} = ${expression(r.left)};`
    // x = fround(x + y) is x += y
    if (k === 'f32' && ts.isCallExpression(r) && /fround$/.test(r.expression.getText())) { const b = plain(r.arguments[0]!); if (ts.isBinaryExpression(b) && ARITH[b.operatorToken.kind] && b.left.getText() === e.left.getText() && kindOf(b.right) !== 'f64') return `${target} ${ARITH[b.operatorToken.kind]![0]}= ${as(b.right, 'f32')};` }
    const nullable = isNullable(checker.getTypeAtLocation(e.left)), has = checker.getTypeAtLocation(r)
    return `${target} = ${nullable && !isNullable(has) && r.kind !== K.NullKeyword && !isNumber(has) ? `Some(${as(r, k)})` : as(r, k)};`
  }
  const text = e.operatorToken.getText()
  if (text === '&=' || text === '|=' || text === '^=') return `${target} ${text} ${isEnum(e.right) && !isEnum(e.left) ? number(e.right, k) : as(e.right, k)};`
  if ((text === '+=' || text === '-=' || text === '*=') && isInt(k)) return `${target} = ${target}.${{ '+=': 'wrapping_add', '-=': 'wrapping_sub', '*=': 'wrapping_mul' }[text]}(${as(e.right, k)});`
  if (/^[-+*/]=$/.test(text)) return `${target} ${text} ${as(e.right, k)};`
  if (text === '>>=' || text === '<<=') return `${target} ${text} ${as(e.right, 'i32')};`
  throw new Cannot(text)
}

/** a = 1, b = 2, i++ */
const parts = (e: ts.Expression): ts.Expression[] => { const p = plain(e); return ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.CommaToken ? [...parts(p.left), ...parts(p.right)] : [p] }
/** Where only a value cannot be written, the rest of its statement can. */
function attempt(e: ts.Expression, write: () => string): string {
  try { return write() } catch (x) { if (!(x instanceof Cannot)) throw x; left++; return `todo_ts!(${JSON.stringify(x.message)}, r#"${e.getText()}"#)` }
}
function effect(x: ts.Expression): string {
  const e = plain(x), K = ts.SyntaxKind
  if (ts.isBinaryExpression(e) && e.operatorToken.kind >= K.FirstAssignment && e.operatorToken.kind <= K.LastAssignment) return assignment(e)
  if ((ts.isPrefixUnaryExpression(e) || ts.isPostfixUnaryExpression(e)) && (e.operator === K.PlusPlusToken || e.operator === K.MinusMinusToken)) return `${expression(e.operand)} ${e.operator === K.PlusPlusToken ? '+' : '-'}= ${isFloat(kindOf(e.operand)) ? '1.0' : '1'};`
  alone = e
  try { return `${expression(e)};`.replace(/\};$/, '}') } finally { alone = undefined }
}
const out: string[] = []
let depth = 0
/** Without brackets around a whole value, which Rust does not want. */
function tidy(s: string): string {
  if (s.startsWith('todo_ts!')) return s
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '(' || !/(?:^|[(,=] ?|\breturn |\bif |\bwhile |&& let .*= )$/.test(s.slice(0, i)) || /\b(fn|Fn|FnOnce) ?$/.test(s.slice(0, i))) continue
    const end = inBrackets(s, i), after = s.slice(end + 1)
    if (/^(;|,|\)| \{|$)/.test(after) && !/^\s*$/.test(s.slice(i + 1, end)) && atCommas(s.slice(i + 1, end).replace(/[<>]|->/g, ' ')).length === 1 && !/(==|!=|<=|>=) $/.test(s.slice(0, i))) { s = s.slice(0, i) + s.slice(i + 1, end) + after; i-- }
  }
  return s
}
const put = (s: string): void => { out.push(s === '' ? '' : '    '.repeat(depth) + (/^\/\//.test(s) ? s : tidy(s))) }
function comments(n: ts.Node, sign = '//'): void {
  const all = source.getFullText()
  for (const c of ts.getLeadingCommentRanges(all, n.getFullStart()) ?? []) for (const line of all.slice(c.pos, c.end).replace(/^\/\*\*?|\*\/$/g, '').split('\n')) { const t = line.replace(/^\s*(\/\/|\*)?\s?/, '').trimEnd(); if (t) put(`${sign} ${t}`) }
}
function block(s: ts.Statement): void {
  depth++
  if (ts.isBlock(s)) s.statements.forEach(statement); else statement(s)
  depth--
}
const ends = (s: ts.Statement | undefined): boolean => !!s && (ts.isBreakStatement(s) || ts.isReturnStatement(s) || ts.isContinueStatement(s) || ts.isThrowStatement(s) || (ts.isBlock(s) && ends(s.statements.at(-1))) || (ts.isIfStatement(s) && !!s.elseStatement && ends(s.thenStatement) && ends(s.elseStatement)))
function statement(s: ts.Statement): void {
  const K = ts.SyntaxKind
  comments(s)
  const mark = out.length, at = depth, inLoops = loops.length, inSwitches = switches.length
  try {
    if (ts.isBlock(s)) { put('{'); block(s); put('}') } else if (ts.isExpressionStatement(s)) {
      parts(s.expression).map(effect).forEach(put)
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isObjectBindingPattern(d.name) && d.initializer && ts.isIdentifier(d.initializer) && /^[A-Z]/.test(d.initializer.text)) { for (const b of d.name.elements) put(`const ${b.name.getText()}: ${d.initializer.text} = ${d.initializer.text}::${(b.propertyName ?? b.name).getText()};`); continue }
        if (!ts.isIdentifier(d.name)) throw new Cannot('taking apart')
        const v = symbolOf(d.name)!, k = kinds.get(v) ?? (d.initializer ? kindOf(d.initializer) : 'num?'), mut = written.has(v) || (s.declarationList.flags & ts.NodeFlags.Const) === 0 ? 'mut ' : ''
        const numeric = isNumber(checker.getTypeAtLocation(d.name))
        const init = d.initializer && plain(d.initializer)
        const from = init && ts.isCallExpression(init) && ts.isPropertyAccessExpression(init.expression) && init.expression.name.text === 'set' ? plain(init.expression.expression) : init
        if (from && ts.isIdentifier(from) && scratchStruct(symbolOf(from))) { put(`let mut ${word(d.name.text)} = ${init !== from ? expression((init as ts.CallExpression).arguments[0]!) : `${typeName(checker.getTypeAtLocation(from))}::default()`};`); continue }
        if (init && STRUCTS.test(typeName(checker.getTypeAtLocation(d.name))) && ts.isCallExpression(init) && !isNullable(checker.getTypeAtLocation(d.name))) {
          // In TypeScript this is the struct itself and here a copy: whoever changes the original in between has to be looked at.
          let f: ts.Node = s
          while (!ts.isFunctionLike(f)) f = f.parent
          let last = 0, changes = false
          const look = (n: ts.Node): void => { if (ts.isIdentifier(n) && n !== d.name && symbolOf(n) === v) last = n.pos; ts.forEachChild(n, look) }
          look(f)
          const calls = (n: ts.Node): void => { if (n.pos > s.end && n.pos < last && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && !pure(n.expression.name.text) && !STRUCTS.test(typeName(checker.getTypeAtLocation(n.expression.expression)))) changes = true; ts.forEachChild(n, calls) }
          calls(f)
          if (changes) { aliases++; put('// ALIAS: a copy here, the thing itself in the TypeScript') }
        }
        if (init && isMine(init)) mines.add(v)
        if (init && isMyOwn(init) && here.form === 'turn') { mines.add(v); put(`let ${mut}${word(d.name.text)} = ${expression(init)}.map(|it| w.mine(it))${isNullable(checker.getTypeAtLocation(plain(d.initializer!))) && !ts.isNonNullExpression(d.initializer!) ? '' : '.unwrap()'};`); continue }
        put(`let ${mut}${word(d.name.text)}${numeric && !isUnknown(k) && k !== 'enum' ? `: ${rust(k)}` : ''}${d.initializer ? ` = ${attempt(d.initializer, () => as(d.initializer!, k))}` : ''};`)
      }
    } else if (ts.isIfStatement(s)) {
      // if (!x) return: from here on x is there
      const c = plain(s.expression)
      const absent = !s.elseStatement && ends(s.thenStatement) ? ts.isPrefixUnaryExpression(c) && c.operator === K.ExclamationToken ? plain(c.operand) : ts.isBinaryExpression(c) && c.operatorToken.kind === K.EqualsEqualsEqualsToken && plain(c.right).kind === K.NullKeyword ? plain(c.left) : undefined : undefined
      const sym = absent && ts.isIdentifier(absent) ? symbolOf(absent) : undefined
      if (sym && ts.isIdentifier(absent!) && optional(absent!) && !isBoolean(checker.getTypeAtLocation(absent!)) && !isNumber(checker.getTypeAtLocation(absent!)) && !assignedIn(s.parent, sym)) {
        put(`let Some(${word(absent!.text)}) = ${word(absent!.text)} else {`); block(s.thenStatement); put('};')
        bare.add(sym)
      } else {
        let i: ts.IfStatement = s, head = ''
        for (;;) {
          const names: ts.Symbol[] = []
          const test = i.expression
          put(`${head}if ${attempt(test, () => condition(test, i.thenStatement, names))} {`); block(i.thenStatement)
          for (const n of names) bare.delete(n)
          if (i.elseStatement && ts.isIfStatement(i.elseStatement)) { i = i.elseStatement; head = '} else '; continue }
          if (i.elseStatement) { put('} else {'); block(i.elseStatement) }
          put('}'); break
        }
      }
    } else if (ts.isReturnStatement(s)) {
      let p: ts.Node = s
      while (!ts.isFunctionLike(p)) p = p.parent
      const f = (p as ts.FunctionDeclaration).name && symbolOf((p as ts.FunctionDeclaration).name!)
      const t = s.expression && checker.getTypeAtLocation(plain(s.expression)), wants = (p as ts.FunctionDeclaration).type && checker.getTypeFromTypeNode((p as ts.FunctionDeclaration).type!)
      const code = s.expression ? attempt(s.expression, () => as(s.expression!, (f && returns.get(f)) ?? 'num?')) : ''
      put(s.expression ? `return ${wants && isNullable(wants) && t && !isNullable(t) && code !== 'None' && !code.startsWith('todo_ts!') ? `Some(${code})` : code};` : 'return;')
    } else if (ts.isWhileStatement(s)) { put(`${loop(s, false)}while ${attempt(s.expression, () => bool(s.expression))} {`); block(s.statement); loops.pop(); put('}') } else if (ts.isDoStatement(s)) { if (has(s.statement, n => ts.isContinueStatement(n))) throw new Cannot('a continue in do'); put(`${loop(s, false)}loop {`); block(s.statement); loops.pop(); depth++; put(`if !(${bool(s.expression)}) { break }`); depth--; put('}') } else if (ts.isForStatement(s) && s.initializer && ts.isVariableDeclarationList(s.initializer) && /\.first\(\)$/.test(s.initializer.declarations[0]?.initializer?.getText() ?? '') && /\.next\(\)$/.test(s.incrementor?.getText() ?? '')) {
      const d = s.initializer.declarations[0]!, v = symbolOf(d.name)
      if (v) bare.add(v)
      put(`${loop(s, false)}for ${word(d.name.getText())} in ${expression(((d.initializer as ts.CallExpression).expression as ts.PropertyAccessExpression).expression)} {`); block(s.statement); loops.pop(); put('}')
    } else if (ts.isForStatement(s)) {
      put('{'); depth++
      if (s.initializer) { if (ts.isVariableDeclarationList(s.initializer)) for (const d of s.initializer.declarations) { const v = symbolOf(d.name)!, k = kinds.get(v) ?? 'i32'; put(`let mut ${word(d.name.getText())}${isNumber(checker.getTypeAtLocation(d.name)) ? `: ${rust(k)}` : ''}${d.initializer ? ` = ${as(d.initializer, k)}` : ''};`) } else parts(s.initializer).map(effect).forEach(put) }
      const step = (): void => { if (s.incrementor) parts(s.incrementor).map(effect).forEach(put) }
      const round = !!s.incrementor && has(s.statement, n => ts.isContinueStatement(n)), l = loop(s, round)
      put(`${l}while ${s.condition ? bool(s.condition) : 'true'} {`.replace('while true', 'loop'))
      if (round) { depth++; put(`'round${loops.length}: {`); block(s.statement); put('}'); step(); depth-- } else { block(s.statement); depth++; step(); depth-- }
      loops.pop()
      put('}'); depth--; put('}')
    } else if (ts.isForOfStatement(s)) {
      const d = ts.isVariableDeclarationList(s.initializer) ? s.initializer.declarations[0] : undefined
      if (!d) throw new Cannot('a loop over a variable that is there')
      put(`${loop(s, false)}for ${word(d.name.getText())} in ${expression(s.expression)}.clone() {`); block(s.statement); loops.pop(); put('}')
    } else if (ts.isSwitchStatement(s)) {
      const clauses = s.caseBlock.clauses
      let labels: string[] = [], hasDefault = false
      const last = clauses.length - 1
      for (const [i, c] of clauses.entries()) if (c.statements.length && i !== last && !ends(c.statements.at(-1))) throw new Cannot('a case that runs into the next one')
      const k = kindOf(s.expression)
      const left = leaves(s)
      switches.push(s)
      if (left) { put(`'switch${switches.length}: {`); depth++ }
      put(`match ${as(s.expression, k)} {`); depth++
      for (const c of clauses) {
        if (ts.isCaseClause(c)) labels.push(as(c.expression, k)); else { hasDefault = true; labels = ['_'] }
        if (!c.statements.length && c !== clauses.at(-1)) continue
        put(`${labels.includes('_') ? '_' : labels.join(' | ')} => {`); depth++
        c.statements.filter((x, i) => !(ts.isBreakStatement(x) && i === c.statements.length - 1)).forEach(x => { if (ts.isBlock(x)) x.statements.filter((y, i) => !(ts.isBreakStatement(y) && i === x.statements.length - 1)).forEach(statement); else statement(x) })
        depth--; put('}')
        labels = []
      }
      if (!hasDefault) put('_ => {}')
      depth--; put('}')
      if (left) { depth--; put('}') }
      switches.pop()
    } else if (ts.isBreakStatement(s)) {
      let p: ts.Node = s.parent
      while (!ts.isIterationStatement(p, false) && !ts.isSwitchStatement(p) && !ts.isFunctionLike(p)) p = p.parent
      if (!s.label && ts.isSwitchStatement(p)) put(`break 'switch${switches.length};`)
      else put(s.label ? `break '${s.label.text};` : loops.at(-1)!.round ? `break ${loops.at(-1)!.label};` : 'break;')
    } else if (ts.isContinueStatement(s)) {
      const l = s.label ? loops.find(x => x.label === `'${s.label!.text}`) : loops.at(-1)
      if (!l) throw new Cannot('continue')
      put(l.round ? `break 'round${loops.indexOf(l) + 1};` : s.label ? `continue '${s.label.text};` : 'continue;')
    } else if (ts.isLabeledStatement(s)) { if (ts.isIterationStatement(s.statement, false)) { label = s.label.text; statement(s.statement) } else { put(`'${s.label.text}: {`); block(s.statement); put('}') } } else if (ts.isThrowStatement(s)) put(`panic!(${JSON.stringify(s.expression.getText())});`)
    else if (ts.isEmptyStatement(s)) { /* nothing */ } else throw new Cannot(K[s.kind]!)
    if (!ts.isBlock(s)) done++
  } catch (x) {
    if (!(x instanceof Cannot)) throw x
    out.length = mark; depth = at; loops.length = inLoops; switches.length = inSwitches; label = ''
    left++
    put(`todo_ts!(${JSON.stringify(x.message)}, r#"${s.getText()}"#);`)
  }
}
const loops: { label: string, round: boolean }[] = []
const switches: ts.Node[] = []
let label = ''
const has = (n: ts.Node, what: (n: ts.Node) => boolean): boolean => what(n) || !!ts.forEachChild(n, c => has(c, what) || undefined)
/** Begins a loop and gives what stands before it. */
function loop(s: ts.Node, round: boolean): string {
  const name = label ? `'${label}` : `'loop${loops.length + 1}`, needed = label !== '' || round
  label = ''
  loops.push({ label: name, round })
  return needed ? `${name}: ` : ''
}
/** A break that leaves the switch and is not the last word of its case */
const leaves = (s: ts.SwitchStatement): boolean => s.caseBlock.clauses.some(c => c.statements.some((x, i) => { const look = (n: ts.Node, last: boolean): boolean => ts.isBreakStatement(n) && !n.label ? !last : ts.isIterationStatement(n, false) || ts.isSwitchStatement(n) || ts.isFunctionLike(n) ? false : ts.isBlock(n) && last ? n.statements.some((y, j) => look(y, j === n.statements.length - 1)) : !!ts.forEachChild(n, z => look(z, false) || undefined); return look(x, i === c.statements.length - 1) }))

/** Module variables of the mathematics that one function uses as its scratch. */
const scratch = new Map<ts.Symbol, string>()
const CLASSES: Record<string, string> = { Object: 'Obj' }
const NUMBERS: Record<string, string> = { UpdateSleepTime: 'SleepTime', StateReturnType: 'StateReturn', number: '' }
function rustType(t: ts.Type, node: ts.TypeNode | undefined, k: Kind | undefined, isParameter: boolean): string {
  const inner = node && ts.isUnionTypeNode(node) ? node.types.find(x => x.getText() !== 'null') : node, text = inner?.getText() ?? ''
  if (isNumber(t)) return (/^[A-Z]\w+$/.test(text) ? NUMBERS[text] ?? text : '') || rust(k ?? 'num?')
  if (isBoolean(t)) return 'bool'
  const el = elementOf(t)
  if (el) return `&mut [${el}]`
  if (t.flags & ts.TypeFlags.Void) return ''
  const n = typeName(t)
  if (n === 'string') return isParameter ? '&AsciiString' : 'AsciiString'
  if (/ModuleData$/.test(n)) return `&${n}`
  if (STORES[n]) return n.endsWith('Template') ? `${n}Ref` : `Ref<${n}>`
  if (n === 'Array') return `${isParameter ? '&' : ''}Vec<${rustType(checker.getTypeArguments(checker.getNonNullableType(t) as ts.TypeReference)[0]!, inner && ts.isArrayTypeNode(inner) ? inner.elementType : undefined, undefined, false)}>`
  if (VALUES.test(n)) return isParameter ? `&${n}` : n
  return CLASSES[n] ?? `Idx<${n}>`
}
/** Does the function ask whether it is there? */
const asked = (v: ts.Symbol, f: ts.Node): boolean => has(f, n => ts.isIdentifier(n) && n.parent !== v.valueDeclaration && symbolOf(n) === v && ((): boolean => {
  let p: ts.Node = n.parent
  while (ts.isParenthesizedExpression(p)) p = p.parent
  if (ts.isBinaryExpression(p)) return /^(&&|\|\||\?\?)$/.test(p.operatorToken.getText()) || (/^[!=]==$/.test(p.operatorToken.getText()) && /^(null|undefined)$/.test((p.left.getText() === n.text ? p.right : p.left).getText()))
  return (ts.isIfStatement(p) || ts.isPrefixUnaryExpression(p) || (ts.isConditionalExpression(p) && p.condition === n))
})())
/** What is made from tables in Rust, or by `fields!` */
const TABLES = /^(getModuleNameKey|friend_\w+|buildFieldParse|getInterfaceMask|crc|xfer|loadPostProcess|getUpdatePhase|get\w*ModuleData)$/
function functionLike(f: ts.FunctionDeclaration | ts.MethodDeclaration | ts.ConstructorDeclaration, owner: ts.ClassDeclaration | null): void {
  if (!f.body) return
  const name = f.name ? word(f.name.getText()) : 'new', type = owner && checker.getTypeAtLocation(owner), self = owner?.name?.text ?? ''
  const isStatic = ts.canHaveModifiers(f) && !!ts.getModifiers(f)?.some(m => m.kind === ts.SyntaxKind.StaticKeyword), isNew = ts.isConstructorDeclaration(f)
  const d = whatDoes(f), isTemplate = !!STORES[self], isValue = isTemplate || VALUES.test(self) || /ModuleData$/.test(self), k = type ? find(type, name) : known.get(name)
  let form: Form = isNew ? 'row' : !type || isStatic ? (takesWorld(f as ts.FunctionDeclaration) ? (d.writesOthers || asDeed.has(name) ? 'deed' : d.writesSelf || !pure(name) ? 'turn' : 'read') : 'plain') : isValue ? (d.asks ? (d.writesOthers ? 'deed' : 'read') : 'row') : formOfFunction(type, name, f)
  if (form === 'plain' && type && !isStatic) form = 'row'
  const row = CLASSES[self] ?? (isTemplate ? `${self}Ref` : `Idx<${self}>`), mine = form === 'turn' || (form === 'read' && !shared.has(self) && !isTemplate)
  here = { form, self: isNew ? 'it' : form === 'row' ? 'self' : isTemplate ? 'template' : 'this', mine, owner: false }
  bare.clear(); mines.clear(); references.clear()
  const parameters = f.parameters.map(p => {
    const v = symbolOf(p.name)!, t = checker.getTypeAtLocation(p.name), base = rustType(t, p.type, kinds.get(v), true), isWritten = written.has(v), nullable = isNullable(t) && !isNumber(t) && asked(v, f.body!)
    if (isNullable(t) && !nullable) bare.add(v)
    if (base.startsWith('&') && VALUES.test(typeName(t))) references.add(v)
    const typed = base.startsWith('&') && isWritten && !base.startsWith('&mut') ? `&mut ${base.slice(1)}` : base
    return `${isWritten && !base.startsWith('&') ? 'mut ' : ''}${word(p.name.getText())}: ${nullable ? `Option<${typed}>` : typed}`
  })
  const rt = f.type && checker.getTypeFromTypeNode(f.type), s = f.name && symbolOf(f.name), plainResult = rt ? rustType(rt, f.type, s && returns.get(s), false) : ''
  const result = isNew ? 'Self' : plainResult && rt && isNullable(rt) && !isNumber(rt) && !STORES[typeName(rt)] ? `Option<${plainResult}>` : plainResult
  const first = form === 'row' ? (isNew ? [] : [d.writesSelf ? '&mut self' : '&self']) : form === 'plain' ? [] : [`w: ${{ read: '&W', turn: '&mut W', deed: '&mut Now' }[form]}`, ...(type && !isStatic ? [`this: ${mine ? `Mine<${self}>` : row}`] : [])]
  comments(f, '///')
  if (k?.name && !many) put('// (rust/ has a function of this name)')
  put(`${owner && !/ModuleClass/.test(name) ? 'pub ' : ''}fn ${name}(${[...first, ...parameters].join(', ')})${result ? ` -> ${result}` : ''} {`)
  depth++
  if (isNew) put('let mut it = Self::default();')
  if (type && !mine && form !== 'row' && !isTemplate && has(f.body, n => ts.isCallExpression(n) && /^this\.(getObject|getMachineOwner)$/.test(n.expression.getText()))) put(result ? 'let me: Obj = w.owner(this).unwrap();' : 'let Some(me) = w.owner::<_, Object>(this) else { return };')
  if (/\b[FU](32|64)\[/.test(f.body.getText())) put('let mut memory = Memory::default();')
  for (const [v, init] of scratch) if (has(f.body, n => ts.isIdentifier(n) && symbolOf(n) === v)) put(`let mut ${v.name} = ${init};`)
  f.body.statements.filter(x => !(isNew && /^super\(/.test(x.getText()))).forEach(statement)
  if (isNew) put('it')
  const lastLine = out.at(-1) ?? ''
  if (/^\s*return .*;$/.test(lastLine) && lastLine.search(/\S/) === 4 * depth) out[out.length - 1] = lastLine.replace('return ', '').slice(0, -1)
  depth--; put('}'); put('')
}
/** The table of a class of modules, from the functions that it has itself */
function table(c: ts.ClassDeclaration): void {
  for (let t: ts.Type | undefined = checker.getTypeAtLocation(c); t?.symbol?.name !== 'Module'; t = t.getBaseTypes?.()?.[0]) if (!t) return
  const entries = c.members.filter(ts.isMethodDeclaration).flatMap(m => {
    const name = m.name.getText(), v = virtual.get(name)
    if (!v || v.name) return []
    const more = v.params.slice(1).map((_, i) => `, a${i}`).join('')
    return [`${name}: Some(|w, this${more}| ${/^Mine/.test(v.params[0] ?? '') ? `Self::${name}(w, this.cast()${more})` : `if let Some(this) = w.down(this) { Self::${name}(w, this${more}) }`}),`]
  })
  if (!entries.length) return
  put('pub const MODULE: ModuleClass = ModuleClass {'); depth++
  for (const e of entries) put(e)
  put(`..ModuleClass::of::<${c.name!.text}>()`); depth--; put('};'); put('')
}
function constant(d: ts.VariableDeclaration): void {
  here = { form: 'plain', self: '', mine: false, owner: false }
  const i = d.initializer
  if (i && ts.isObjectBindingPattern(d.name) && ts.isIdentifier(i) && /^[A-Z]/.test(i.text)) {
    for (const b of d.name.elements) { put(`const ${b.name.getText()}: ${i.text} = ${i.text}::${(b.propertyName ?? b.name).getText()};`); done++ }
    return
  }
  const name = ts.isIdentifier(d.name) && hidden.has(symbolOf(d.name)!) ? `${d.name.text}_const` : d.name.getText()
  if (/^(fround|F32|F64|U32|toInt)$/.test(name) || !i || !ts.isIdentifier(d.name)) return
  const v = symbolOf(d.name)!, el = elementOf(checker.getTypeAtLocation(d.name)), p = plain(i)
  if (scratchStruct(v) || /FieldParse/.test(d.type?.getText() ?? '')) return
  try {
    if (el && ts.isNewExpression(p)) {
      const a = p.arguments![0]!
      if (ts.isArrayLiteralExpression(a)) put(`const ${name}: [${el}; ${a.elements.length}] = [${a.elements.map(x => as(x, el)).join(', ')}];`); else scratch.set(v, `[${literal('0', el)}; ${a.getText()}]`)
      return
    }
    if (isNumber(checker.getTypeAtLocation(d.name))) {
      const k = kinds.get(v) ?? kindOf(i)
      if (k === 'enum' && ts.isPropertyAccessExpression(p)) put(`const ${name}: ${p.expression.getText()} = ${expression(p)};`); else put(`const ${name}: ${rust(k)} = ${as(i, k)};`)
      done++
      return
    }
    if (maskOf(p)) { const all = maskOf(p)!; put(`const ${name}: [${MASKS[all.expression.getText()]![1]}; ${all.arguments.length}] = ${listed(all)};`); done++; return }
    if (ts.isNewExpression(p) && p.expression.getText() === 'StaticNameKey') { done++; return } // Whoever looks for it names the class.
    throw new Cannot('a value of the module')
  } catch (x) { if (!(x instanceof Cannot)) throw x; left++; put(`todo_ts!(${JSON.stringify(x.message)}, r#"${d.getText().slice(0, 400)}"#);`) }
}
/** Numbers of the module that stand as they are: whole ones are Int, others Real where they are rounded and double where not. */
function learnConstants(): void {
  for (const s of source.statements) if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) {
    const p = d.initializer && plain(d.initializer), v = symbolOf(d.name)
    if (p && v && ts.isNumericLiteral(p)) kinds.set(v, Number.isInteger(Number(p.text)) && !/[.e]/.test(p.text) ? (Number(p.text) > 0x7fffffff ? 'u32' : 'i32') : Math.fround(Number(p.text)) === Number(p.text) ? 'f32' : 'f64')
  }
}

for (const name of readdirSync(join(root, 'rust'), { recursive: true, encoding: 'utf8' })) if (/^\w+\/src\/.*\.rs$/.test(name)) for (const m of readFileSync(join(root, 'rust', name), 'utf8').matchAll(/^class!\((\w+) = [\w:]+, shared/gm)) shared.add(m[1]!)

/** Why statements were left, over all files */
const why = new Map<string, number>()
let allDone = 0, allLeft = 0
for (const file of files) {
  source = program.getSourceFile(file)!
  out.length = 0; depth = 0; done = 0; left = 0; aliases = 0; label = ''
  scratch.clear(); hidden.clear(); loops.length = 0; switches.length = 0
  const wanted = (name: string): boolean => !only.length || only.includes(name)
  try {
    learnConstants()
    learn()
    findHidden()
    const notice = /^\/\*[\s\S]*?\*\//.exec(source.getFullText())?.[0]
    if (!only.length && notice) out.push(notice, '', ...(/^\/\/ Translated to TypeScript and changed: .*$/m.exec(source.getFullText())?.[0].replace('// Translated to TypeScript', '//! Translated to Rust') ?? '').split('\n'), '', 'use enums::*;', 'use math::basetype::Coord3D;', 'use members::members;', 'use object::*;', '')
    const tops: string[] = []
    for (const s of source.statements) {
      if (ts.isFunctionDeclaration(s) && wanted(s.name?.text ?? '')) functionLike(s, null)
      else if (ts.isVariableStatement(s) && !only.length) s.declarationList.declarations.forEach(constant)
      else if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach(d => { const from = out.length; constant(d); tops.push(...out.splice(from)) })
      else if (ts.isClassDeclaration(s)) {
        const name = s.name!.text, whole = wanted(name), these = s.members.filter((m): m is ts.MethodDeclaration | ts.ConstructorDeclaration => (ts.isMethodDeclaration(m) || ts.isConstructorDeclaration(m)) && !TABLES.test(m.name?.getText() ?? '') && !/^\{\s*return this\s*\}$/.test(m.body?.getText() ?? '') && (whole || only.includes(`${name}.${m.name?.getText() ?? 'new'}`)))
        if (!these.length) continue
        comments(s, '///')
        put('#[members]'); put(`impl ${name} {`); depth++
        if (whole) table(s)
        these.forEach(m => functionLike(m, s))
        depth--; put('}'); put('')
      }
    }
    if (only.length) {
      const text = out.join('\n')
      out.unshift(...tops.filter(line => { const name = /^const (\w+)/.exec(line)?.[1]; return name !== undefined && new RegExp(`\\b${name}\\b`).test(text) }), '')
      for (const line of tops) { const name = /^todo_ts!.*?r#"(\w+)/.exec(line)?.[1]; if (name && new RegExp(`\\b${name}\\b`).test(text)) out.unshift(line) }
    }
  } catch (x) { console.error(`${file.split('/').at(-1)}: ${(x as Error).stack?.split('\n').slice(0, many ? 1 : 6).join('\n')}`); continue }
  allDone += done; allLeft += left
  for (const l of out) { const m = /todo_ts!\("([^"]*)"/.exec(l); if (m) why.set(m[1]!, (why.get(m[1]!) ?? 0) + 1) }
  if (!many) console.log(out.join('\n'))
  if (done + left) console.error(`${file.split('/').at(-1)}: ${done} statements and constants written, ${left} left (${(100 * done / (done + left)).toFixed(1)} of 100), ${aliases} copies to look at`)
}
if (many) {
  console.log(`${files.length} files: ${allDone} statements and constants written, ${allLeft} left (${(100 * allDone / (allDone + allLeft)).toFixed(1)} of 100)`)
  for (const [w, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(String(n).padStart(6), w)
} else if (absent.size) console.error(`called, and not in rust/ yet: ${[...absent].sort((a, b) => b[1] - a[1]).map(([name, n]) => n > 1 ? `${name} (${n})` : name).join(', ')}`)
