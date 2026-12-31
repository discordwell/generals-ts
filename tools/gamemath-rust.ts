/**
 * Translates the reference's mathematics (github.com/TheSuperHackers/GameMath, derived from FreeBSD's msun and Sun's FDLIBM) into Rust,
 * from the same syntax tree of clang's as tools/gamemath.ts does into TypeScript.
 *
 *   node tools/gamemath-rust.ts <folder of GameMath> > rust/math/src/gamemath.rs
 *
 * Each function has the constants that it uses inside of it. Integers wrap, an index is an i32 as in the C.
 */
import { addressed, COMPARE, elementType, isArray, isPointer, known, type Node, NOTICE, readGameMath, ROOTS, shortest, strip, type Type, typeOf } from './gamemathtree.ts'

/** Exact by definition in both languages. */
const NATIVE: Record<string, string> = { gm_sqrtf: 'sqrt', gm_sqrt: 'sqrt', gm_fabsf: 'abs', gm_fabs: 'abs', gm_floorf: 'floor', gm_floor: 'floor' }
const RUST: Record<Type, string> = { float: 'f32', double: 'f64', int: 'i32', uint: 'u32', other: '?' }
const ZERO: Record<Type, string> = { float: '0.0', double: '0.0', int: '0', uint: '0', other: '?' }

const folder = process.argv[2]
if (!folder) throw new Error('usage: node tools/gamemath-rust.ts <folder of GameMath>')
const { functions, globals } = readGameMath(folder)

const wanted = [...ROOTS]
let current = ''
/** The constants of the current function: name -> declaration. */
let constants = new Map<string, string>()
let local = new Map<string, string>()
let labels = new Map<string, string>()
/** Locals whose address goes to another function. Each is an array of one element. */
let inArrays = new Set<string>()
/** The parameters that are pointers. */
let pointers = new Set<string>()
/** The unions of math_private.h, through which a number is seen as its bits: id -> is it a double's. Each is a variable that holds the bits. */
let unions = new Map<string, boolean>()

const fail = (n: Node, why: string): never => {
  throw new Error(`${current}: ${why}: ${n.kind} ${n.opcode ?? n.castKind ?? n.name ?? ''} ${n.type?.qualType ?? ''}`)
}

/** Without the parentheses around the whole. */
function bare(text: string): string {
  if (!text.startsWith('(') || !text.endsWith(')')) return text
  for (let i = 0, depth = 0; i < text.length - 1; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) return text
  }
  return text.slice(1, -1)
}
/** Without its parentheses where its operators bind as strongly as `allowed` says, so that they change nothing. */
function loose(text: string, allowed: string): string {
  const inside = bare(text)
  if (inside === text) return text
  let depth = 0
  for (const word of inside.split(' ')) {
    if (depth === 0 && /^(\W+|as|if)$/.test(word) && word !== '(' && !allowed.includes(word)) return text
    for (const c of word) depth += c === '(' || c === '[' || c === '{' ? 1 : c === ')' || c === ']' || c === '}' ? -1 : 0
  }
  return inside
}
const isLiteral = (text: string): boolean => /^-?[\d_]+$/.test(text)
/** Something of which a method can be called. */
const receiver = (text: string): string => (/^-|^\d[\d.e+-]*$/.test(text) ? `(${text})` : text)

function float(value: number, type: 'float' | 'double'): string {
  const text = String(type === 'float' ? shortest(Math.fround(value)) : value)
  return `${/[.e]/.test(text) ? text : `${text}.0`}${type === 'float' ? '_f32' : '_f64'}`
}

function constant(decl: Node): string {
  const node = globals.get(decl.id) ?? fail(decl, 'unknown name')
  const init = node.inner?.find(c => !c.kind.endsWith('Attr'))
  const name = node.name!
  let text: string
  if (isArray(node.type)) {
    const list = (init ? strip(init) : fail(node, 'array without values')).inner ?? []
    text = `static ${name}: [${RUST[elementType(node.type)]}; ${list.length}] = [${list.map(k => bare(expr(k)).replace(/_f(32|64)$/, '')).join(', ')}];`
  } else text = `const ${name}: ${RUST[typeOf(node.type)]} = ${init ? bare(expr(init)).replace(/_f(32|64)$/, '') : ZERO[typeOf(node.type)]};`
  const had = constants.get(name)
  if (had !== undefined && had !== text) fail(node, 'two constants of one name')
  constants.set(name, text)
  return name
}

function convert(text: string, from: Type, to: Type): string {
  if (from === to) return text
  const wide = /^(-?[\d.e+-]+)_f64$/.exec(text)
  if (wide && to === 'float') return float(Number(wide[1]), to)
  const whole = /^-?\d+$/.test(text)
  if (whole && (to === 'float' || to === 'double')) return float(Number(text), to)
  if (whole) return `${text}_${RUST[to]}`
  if ((from === 'float' || from === 'double') && (to === 'int' || to === 'uint')) return to === 'int' ? `toInt(${bare(text)})` : `(toInt(${bare(text)}) as u32)`
  return `(${text} as ${RUST[to]})`
}

const WRAPPING: Record<string, string> = { '+': 'wrapping_add', '-': 'wrapping_sub', '*': 'wrapping_mul', '/': 'wrapping_div', '%': 'wrapping_rem' }

function binary(n: Node, op: string, type: Type, a: string, b: string): string {
  if (type === 'float' || type === 'double') return op === '*' || op === '/' ? `(${loose(a, '*/')} ${op} ${b})` : `(${loose(a, '*/+-')} ${op} ${loose(b, '*/')})`
  const typed = isLiteral(a) ? `${a}_${RUST[type]}` : receiver(a)
  if (op === '<<' || op === '>>') {
    if (/^\d+$/.test(b) && Number(b) < 32) return `(${typed} ${op} ${b})`
    return `${typed}.${op === '<<' ? 'wrapping_shl' : 'wrapping_shr'}(${b} as u32)`
  }
  const method = WRAPPING[op]
  if (method) return `${typed}.${method}(${bare(b)})`
  return /^[&|^]$/.test(op) ? `(${a} ${op} ${b})` : fail(n, 'operator')
}

/** A condition, as a bool. */
function cond(node: Node): string {
  const n = strip(node)
  if (n.kind === 'ImplicitCastExpr' && (n.castKind === 'IntegralToBoolean' || n.castKind === 'FloatingToBoolean')) return cond(n.inner![0]!)
  if (n.kind === 'BinaryOperator') {
    const [a, b] = n.inner as [Node, Node]
    if (n.opcode === '&&' || n.opcode === '||') return `(${loose(cond(a), '< > <= >= == !=')} ${n.opcode} ${loose(cond(b), '< > <= >= == !=')})`
    if (COMPARE.has(n.opcode!)) return `(${loose(expr(a), '*/+-&')} ${n.opcode} ${loose(expr(b), '*/+-&')})`
  }
  if (n.kind === 'UnaryOperator' && n.opcode === '!') return `!${cond(n.inner![0]!)}`
  return `(${expr(n)} != ${ZERO[typeOf(n.type)]})`
}

/** A member of a union: the variable and the part of it. */
function member(n: Node): { name: string; wide: boolean; part: string } | null {
  const path: string[] = []
  let at = n
  while (at.kind === 'MemberExpr') {
    path.unshift(at.name!)
    at = strip(at.inner![0]!)
  }
  if (at.kind !== 'DeclRefExpr') return null
  const wide = unions.get(at.referencedDecl!.id)
  if (wide === undefined) return null
  return { name: local.get(at.referencedDecl!.id)!, wide, part: path.filter(Boolean).join('.') }
}

function readMember(n: Node): string {
  const m = member(n) ?? fail(n, 'member')
  if (m.part === 'value') return `${m.wide ? 'f64' : 'f32'}::from_bits(${m.name})`
  if (m.part === 'word') return typeOf(n.type) === 'int' ? `(${m.name} as i32)` : m.name
  if (m.part === 'parts.msw') return `((${m.name} >> 32) as u32)`
  if (m.part === 'parts.lsw') return `(${m.name} as u32)`
  return fail(n, `member ${m.part}`)
}

function writeMember(n: Node, value: string): string {
  const m = member(n) ?? fail(n, 'member')
  if (m.part === 'value') return `${m.name} = ${receiver(value)}.to_bits()`
  if (m.part === 'word') return `${m.name} = ${typeOf(n.type) === 'int' ? `${value} as u32` : bare(value)}`
  if (m.part === 'parts.msw') return `${m.name} = (${value} as u64) << 32 | ${m.name} & 0xffffffff`
  if (m.part === 'parts.lsw') return `${m.name} = ${m.name} >> 32 << 32 | ${value} as u64`
  return fail(n, `member ${m.part}`)
}

/** `a = b` as a statement without its end. */
function assign(n: Node): string {
  const [a, b] = n.inner as [Node, Node]
  if (n.kind === 'CompoundAssignOperator') {
    const type = typeOf(a.type)
    const compute = typeOf(n.computeResultType)
    const left = typeOf(n.computeLHSType)
    const place = expr(a)
    return `${place} = ${bare(convert(binary(n, n.opcode!.slice(0, -1), compute, convert(place, type, left), expr(b)), compute, type))}`
  }
  if (strip(b).kind === 'BinaryOperator' && strip(b).opcode === '=') return `${assign(strip(b))}; ${expr(a)} = ${expr(strip(b).inner![0]!)}`
  return strip(a).kind === 'MemberExpr' ? writeMember(strip(a), expr(b)) : `${expr(a)} = ${bare(expr(b))}`
}

const isAssignment = (n: Node): boolean => n.kind === 'CompoundAssignOperator' || (n.kind === 'BinaryOperator' && n.opcode === '=')
/** A literal needs its type only where a method is called of it. */
const plain = (text: string): string => text.replace(/(?<![\w.])(\d[\d.]*(?:e[+-]?\d+)?)_f(?:32|64)\b(?!\)?\.[a-z])/g, '$1')
const isStep = (n: Node): boolean => n.kind === 'UnaryOperator' && (n.opcode === '++' || n.opcode === '--')

function step(n: Node): string {
  const place = expr(n.inner![0]!)
  return `${place} = ${place}.${n.opcode === '++' ? 'wrapping_add' : 'wrapping_sub'}(1)`
}

function expr(node: Node): string {
  const n = strip(node)
  const kids = n.inner ?? []
  const type = typeOf(n.type)
  if (isAssignment(n)) return `{ ${assign(n)}; ${expr(kids[0]!)} }`
  if (isStep(n)) return n.isPostfix ? `{ let was = ${expr(kids[0]!)}; ${step(n)}; was }` : `{ ${step(n)}; ${expr(kids[0]!)} }`
  switch (n.kind) {
    case 'IntegerLiteral': return n.value!
    case 'CharacterLiteral': return String(n.value)
    case 'FloatingLiteral': return float(Number(n.value), type as 'float' | 'double')
    case 'DeclRefExpr': {
      const decl = n.referencedDecl!
      if (decl.kind === 'FunctionDecl') return decl.name!
      return local.get(decl.id) ?? constant(decl)
    }
    case 'MemberExpr': return readMember(n)
    case 'ArraySubscriptExpr': {
      const at = bare(expr(kids[1]!))
      return `${expr(kids[0]!)}[${isLiteral(at) ? at : /^\w+$/.test(at) ? `${at} as usize` : `${receiver(at)} as usize`}]`
    }
    case 'ConditionalOperator': return `(if ${bare(cond(kids[0]!))} { ${bare(expr(kids[1]!))} } else { ${bare(expr(kids[2]!))} })`
    case 'ImplicitCastExpr':
    case 'CStyleCastExpr': {
      const inner = kids[0]!
      switch (n.castKind) {
        case 'LValueToRValue': case 'NoOp': case 'ArrayToPointerDecay': case 'FunctionToPointerDecay': case 'ToVoid': return expr(inner)
        case 'IntegralCast': case 'IntegralToFloating': case 'FloatingToIntegral': case 'FloatingCast':
          return convert(expr(inner), typeOf(inner.type), type)
        default: return fail(n, 'cast')
      }
    }
    case 'UnaryOperator': {
      const inner = kids[0]!
      if (n.opcode === '-') {
        const text = expr(inner)
        return type === 'int' || type === 'uint' ? (isLiteral(text) ? `-${text}` : `${receiver(text)}.wrapping_neg()`) : `-${text}`
      }
      if (n.opcode === '+') return expr(inner)
      if (n.opcode === '~') return `!${expr(inner)}`
      if (n.opcode === '!') return `(!${cond(inner)} as i32)`
      if (n.opcode === '&') {
        const text = expr(inner)
        return text.endsWith('[0]') ? text.slice(0, -3) : fail(n, 'address')
      }
      if (n.opcode === '*') {
        // `*(volatile float *)&(v)` only drops excess precision, and there is none here. `*p` is the first element.
        let at = strip(inner)
        while (/Cast/.test(at.kind)) at = strip(at.inner![0]!)
        return at.kind === 'UnaryOperator' && at.opcode === '&' ? expr(at.inner![0]!) : `${expr(inner)}[0]`
      }
      return fail(n, 'operator')
    }
    case 'BinaryOperator': {
      const [a, b] = kids as [Node, Node]
      if (COMPARE.has(n.opcode!) || n.opcode === '&&' || n.opcode === '||') return `(${cond(n)} as i32)`
      if (type === 'other') return fail(n, 'type')
      return binary(n, n.opcode!, type, expr(a), expr(b))
    }
    case 'CallExpr': {
      const name = expr(kids[0]!)
      const args = kids.slice(1)
      if (NATIVE[name]) return `${receiver(expr(args[0]!))}.${NATIVE[name]}()`
      const target = functions.get(name) ?? fail(n, `call of ${name}`)
      if (!wanted.includes(name)) wanted.push(name)
      const takes = parameters(target)
      const argument = (k: Node, i: number): string => {
        const text = bare(expr(k))
        return isPointer(takes[i]!.type) && !pointers.has(text) ? `&mut ${text}` : text
      }
      return `${name}(${args.map(argument).join(', ')})`
    }
    default: return fail(n, 'expression')
  }
}

const parameters = (n: Node): Node[] => (n.inner ?? []).filter(c => c.kind === 'ParmVarDecl')

/** GET_FLOAT_WORD and its like: a union that is written once and read once needs no variable. */
function peephole(text: string): string {
  const lines = text.split('\n').map(l => l.trim())
  const m = /^let mut (\w+)(: u32|: u64) = 0;$/.exec(lines[1] ?? '')
  if (lines[0] !== '{' || !m || lines.at(-1) !== '' || lines.at(-2) !== '}') return text
  const [first, ...rest] = lines.slice(2, -2)
  const value = first?.startsWith(`${m[1]} = `) ? first.slice(m[1]!.length + 3, -1) : ''
  const times = rest.join('\n').split(m[1]!).length - 1
  if (!value || value.includes(m[1]!) || times !== rest.length || rest.some(l => l.startsWith(m[1]!))) return text
  const pad = /^ */.exec(text)![0]
  if (rest.length === 1) return `${pad}${rest[0]!.replace(new RegExp(`\\b${m[1]}\\b`), /[ ]/.test(value) && !/^\w+::from_bits\(\w+\)/.test(rest[0]!.split(' = ')[1]!) ? `(${value})` : value)}\n`
  return `${pad}let bits = ${value};\n${rest.map(l => `${pad}${l.replace(new RegExp(`\\b${m[1]}\\b`), 'bits')}\n`).join('')}`
}

const block = (n: Node | undefined, pad: string): string => {
  const body = !n || !n.kind ? '' : n.kind === 'CompoundStmt' ? statements(n.inner ?? [], `${pad}    `) : statement(n, `${pad}    `)
  return body ? `{\n${body}${pad}}` : '{}'
}

function statements(list: Node[], pad: string): string {
  let out = ''
  for (let i = 0; i < list.length; i++) {
    const n = list[i]!
    if (n.kind === 'LabelStmt') {
      // The one kind of goto in here jumps back to a label of the function's own block.
      const rest = [...(n.inner ?? []), ...list.slice(i + 1)]
      return `${out}${pad}'${n.name}: loop {\n${statements(rest, `${pad}    `)}${rest.at(-1)?.kind === 'ReturnStmt' ? '' : `${pad}    break;\n`}${pad}}\n`
    }
    out += statement(n, pad)
  }
  return out
}

/** The arms of a switch. Each ends with a break or a return, or it is the last. */
function arms(n: Node, pad: string): string {
  let out = ''
  let values: string[] = []
  let body: Node[] = []
  let other = false
  const close = (last: boolean): void => {
    if (!values.length) return
    const end = body.at(-1)
    if (end?.kind === 'BreakStmt') body.pop()
    else if (end?.kind !== 'ReturnStmt' && !last) fail(n, 'a case that runs on')
    const text = statements(body, `${pad}        `)
    out += `${pad}    ${values.join(' | ')} => ${text ? `{\n${text}${pad}    }` : '{}'}\n`
    values = []
    body = []
  }
  for (const statement of n.inner![1]!.inner ?? []) {
    let at = statement
    if (at.kind === 'CaseStmt' || at.kind === 'DefaultStmt') close(false)
    while (at.kind === 'CaseStmt' || at.kind === 'DefaultStmt') {
      values.push(at.kind === 'CaseStmt' ? expr(at.inner![0]!) : '_')
      other ||= at.kind === 'DefaultStmt'
      at = at.inner!.at(-1)!
    }
    body.push(at)
  }
  close(true)
  return other ? out : `${out}${pad}    _ => {}\n`
}

/** The label, if any, that begins a later `if` block and is jumped to from before it. */
let forward: string | null = null

/** What stands on one line and ends with a semicolon. */
function simple(n: Node, pad: string): string {
  const s = strip(n)
  if (s.kind === 'BinaryOperator' && s.opcode === ',') return simple(s.inner![0]!, pad) + simple(s.inner![1]!, pad)
  if (/Cast/.test(s.kind) && s.castKind === 'ToVoid') return simple(s.inner![0]!, pad)
  // `fw = *(volatile float *)&fw` clips excess precision, and there is none.
  if (isAssignment(s) && /^(\w+) = \1$/.test(assign(s))) return ''
  return isAssignment(s) ? `${pad}${assign(s)};\n` : isStep(s) ? `${pad}${step(s)};\n` : fail(s, 'statement')
}

const contains = (n: Node, kind: string): boolean => n.kind === kind || !!n.inner?.some(k => contains(k, kind))

function statement(n: Node, pad: string): string {
  const kids = n.inner ?? []
  switch (n.kind) {
    case 'NullStmt': return ''
    case 'CompoundStmt': return peephole(`${pad}${block(n, pad)}\n`)
    case 'ReturnStmt': return kids.length ? `${pad}return ${bare(expr(kids[0]!))};\n` : `${pad}return;\n`
    case 'BreakStmt': return `${pad}break;\n`
    case 'GotoStmt': {
      const label = labels.get(n.targetLabelDeclId!) ?? fail(n, 'label')
      return label === forward ? `${pad}to_${label} = true;\n${pad}break '${label};\n` : `${pad}continue '${label};\n`
    }
    case 'DeclStmt': return kids.map(v => declare(v, pad)).join('')
    case 'IfStmt': {
      const first = kids[1]?.inner?.[0]
      if (forward && first?.kind === 'LabelStmt' && first.name === forward) {
        const body = [...(first.inner ?? []), ...kids[1]!.inner!.slice(1)]
        return `${pad}if to_${forward} || ${bare(cond(kids[0]!))} {\n${statements(body, `${pad}    `)}${pad}}\n`
      }
      const decided = known(kids[0]!)
      if (decided !== null) return decided ? statement(kids[1]!, pad) : kids[2] ? statement(kids[2], pad) : ''
      const otherwise = !kids[2] ? '' : kids[2].kind === 'IfStmt' && known(kids[2].inner![0]!) === null ? ` else ${statement(kids[2], pad).trimStart().trimEnd()}` : ` else ${block(kids[2], pad)}`
      return `${pad}if ${bare(cond(kids[0]!))} ${block(kids[1], pad)}${otherwise}\n`
    }
    case 'WhileStmt': return `${pad}while ${bare(cond(kids[0]!))} ${block(kids[1], pad)}\n`
    case 'DoStmt': {
      const test = strip(kids[1]!)
      return test.kind === 'IntegerLiteral' && test.value === '0' ? statement(kids[0]!, pad) : fail(n, 'do')
    }
    case 'ForStmt': {
      const [init, , test, step, body] = kids as [Node, Node, Node, Node, Node]
      if (contains(body, 'ContinueStmt')) fail(n, 'continue')
      const inside = (body.kind === 'CompoundStmt' ? statements(body.inner ?? [], `${pad}    `) : statement(body, `${pad}    `)) + (step.kind ? simple(step, `${pad}    `) : '')
      return `${init.kind ? simple(init, pad) : ''}${pad}while ${test.kind ? bare(cond(test)) : 'true'} {\n${inside}${pad}}\n`
    }
    case 'SwitchStmt': return `${pad}match ${bare(expr(kids[0]!))} {\n${arms(n, pad)}${pad}}\n`
    default: return simple(n, pad)
  }
}

/** A function's own block. What stands before a block with such a label becomes a labelled block, which the jump leaves. */
function body(list: Node[]): string {
  const at = list.findIndex(n => n.kind === 'IfStmt' && n.inner?.[1]?.inner?.[0]?.kind === 'LabelStmt')
  if (at < 0) return statements(list, '    ')
  forward = list[at]!.inner![1]!.inner![0]!.name!
  const start = list.findIndex(n => n.kind !== 'DeclStmt')
  const text = `${statements(list.slice(0, start), '    ')}    let mut to_${forward} = false;
    '${forward}: {
${statements(list.slice(start, at), '        ')}    }
${statements(list.slice(at), '    ')}`
  forward = null
  return text
}

function declare(v: Node, pad: string): string {
  if (v.kind !== 'VarDecl') return ''
  const init = v.inner?.find(c => !c.kind.endsWith('Attr'))
  if (v.storageClass === 'static') return fail(v, 'static local')
  const name = v.name === 'fn' ? 'fn_' : v.name!
  local.set(v.id, name)
  if (isArray(v.type)) {
    const type = elementType(v.type)
    return init ? fail(v, 'array with values') : `${pad}let mut ${v.name} = [${ZERO[type]}_${RUST[type]}; ${/\[(\d+)\]/.exec(v.type!.qualType)![1]}];\n`
  }
  const type = typeOf(v.type)
  if (type === 'other' && !isPointer(v.type)) {
    const wide = /double/.test(v.type?.desugaredQualType ?? v.type?.qualType ?? '')
    unions.set(v.id, wide)
    return `${pad}let mut ${v.name}: ${wide ? 'u64' : 'u32'} = 0;\n`
  }
  if (inArrays.has(v.id)) {
    local.set(v.id, `${v.name}[0]`)
    return `${pad}let mut ${v.name} = [${init ? expr(init) : ZERO[type]}_${RUST[type]}; 1];\n`
  }
  return `${pad}let mut ${name}: ${RUST[type]} = ${init ? bare(expr(init)) : ZERO[type]};\n`
}

function translate(name: string): string {
  const n = functions.get(name)!
  current = name
  constants = new Map()
  local = new Map()
  labels = new Map()
  unions = new Map()
  const findLabels = (x: Node): void => {
    if (x.kind === 'LabelStmt' && x.declId) labels.set(x.declId, x.name!)
    x.inner?.forEach(findLabels)
  }
  findLabels(n)
  inArrays = addressed(n)
  const params = parameters(n)
  params.forEach(p => local.set(p.id, p.name!))
  pointers = new Set(params.filter(p => isPointer(p.type)).map(p => p.name!))
  const list = params.map(p => (isPointer(p.type) || isArray(p.type) ? `${p.name}: &mut [${RUST[elementType(p.type)]}]` : `mut ${p.name}: ${RUST[typeOf(p.type)]}`))
  const text = body(n.inner!.find(c => c.kind === 'CompoundStmt')!.inner ?? [])
  const returns = /^void/.test(n.type!.qualType) ? '' : ` -> ${RUST[typeOf({ qualType: n.type!.qualType.replace(/\(.*/, '').trim() })]}`
  const own = [...constants.values()].map(c => `    ${c}\n`).join('')
  return plain(`${name.startsWith('gm_') ? 'pub ' : ''}fn ${name}(${list.join(', ')})${returns} {\n${own}${own ? '\n' : ''}${text}}\n`)
}

const bodies: string[] = []
for (let i = 0; i < wanted.length; i++) {
  if (!functions.has(wanted[i]!)) throw new Error(`no function ${wanted[i]}`)
  bodies.push(translate(wanted[i]!))
}

process.stdout.write(`${NOTICE}
// Translated to Rust and changed by tools/gamemath-rust.ts: github.com/TheSuperHackers/GameMath. Do not edit by hand.

#![allow(non_upper_case_globals, unused_mut, unused_variables, unused_assignments, unused_parens)]

use crate::real::toInt;

${bodies.join('\n')}`)
