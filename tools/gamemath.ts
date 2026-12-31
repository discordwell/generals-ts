/**
 * Translates the reference's mathematics (github.com/TheSuperHackers/GameMath, derived from FreeBSD's msun and Sun's FDLIBM) into TypeScript.
 *
 * clang says of each operation which type it has, so no rounding is left to the eye: an operation in float is rounded with Math.fround, one in
 * double is not, and integers wrap at 32 bits.
 *
 *   node tools/gamemath.ts <folder of GameMath> > src/engine/gamemath.ts
 */
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

interface Node {
  id: string
  kind: string
  name?: string
  opcode?: string
  isPostfix?: boolean
  castKind?: string
  value?: string
  init?: string
  storageClass?: string
  targetLabelDeclId?: string
  declId?: string
  argType?: { qualType: string }
  type?: { qualType: string; desugaredQualType?: string }
  computeLHSType?: { qualType: string; desugaredQualType?: string }
  computeResultType?: { qualType: string; desugaredQualType?: string }
  referencedDecl?: Node
  inner?: Node[]
}

/** What the engine calls, by way of wwmath.h and BaseFunctions.h. */
const ROOTS = [
  'gm_sinf', 'gm_cosf', 'gm_tanf', 'gm_asinf', 'gm_acosf', 'gm_atanf', 'gm_atan2f', 'gm_powf', 'gm_expf', 'gm_logf', 'gm_log10f', 'gm_sinhf', 'gm_coshf',
  'gm_tanhf', 'gm_sin', 'gm_cos', 'gm_tan', 'gm_asin', 'gm_acos', 'gm_exp', 'gm_log', 'gm_log10', 'gm_sinh', 'gm_cosh', 'gm_tanh',
]

/** Exact by definition in both languages. judge/numbers.ts compares these too. */
const NATIVE: Record<string, (a: string[]) => string> = {
  gm_sqrtf: a => `fround(Math.sqrt(${a[0]}))`,
  gm_sqrt: a => `Math.sqrt(${a[0]})`,
  gm_fabsf: a => `Math.abs(${a[0]})`,
  gm_fabs: a => `Math.abs(${a[0]})`,
  gm_floorf: a => `Math.floor(${a[0]})`,
  gm_floor: a => `Math.floor(${a[0]})`,
}

type Type = 'float' | 'double' | 'int' | 'uint' | 'other'

function typeOf(t: Node['type']): Type {
  const q = (t?.desugaredQualType ?? t?.qualType ?? '').replace(/\b(const|volatile|static)\b/g, '').trim()
  if (q === 'float' || q === 'double') return q
  if (q === 'int' || q === 'int32_t' || q === '__int32_t' || q === 'short' || q === 'char') return 'int'
  if (q === 'unsigned int' || q === 'uint32_t' || q === '__uint32_t' || q === 'u_int32_t') return 'uint'
  return 'other'
}

const elementType = (t: Node['type']): Type => {
  const q = t?.desugaredQualType ?? t?.qualType ?? ''
  return typeOf({ qualType: q.replace(/\[\d*\]|\*/g, '').trim() })
}
const isArray = (t: Node['type']): boolean => /\[\d*\]/.test(t?.qualType ?? '')
const isPointer = (t: Node['type']): boolean => /\*/.test(t?.qualType ?? '')
const ARRAY: Record<Type, string> = { float: 'Float32Array', double: 'Float64Array', int: 'Int32Array', uint: 'Uint32Array', other: '?' }

const folder = process.argv[2]
if (!folder) throw new Error('usage: node tools/gamemath.ts <folder of GameMath>')

const functions = new Map<string, Node>()
const globals = new Map<string, Node>()
for (const part of ['float', 'double']) {
  for (const file of readdirSync(join(folder, part)).filter(f => f.endsWith('.c')).sort()) {
    const flags = ['-I', join(folder, 'include'), '-I', join(folder, 'common'), '-ffp-contract=off', '-fsyntax-only', '-Xclang', '-ast-dump=json']
    const out = execFileSync('clang', [...flags, join(folder, part, file)], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] })
    for (const node of (JSON.parse(out.toString()) as Node).inner ?? []) {
      // An id is an address inside one run of clang: make it unique across files.
      const stamp = (n: Node): void => {
        if (n.id) n.id = `${part}/${file}:${n.id}`
        if (n.referencedDecl) stamp(n.referencedDecl)
        n.inner?.forEach(stamp)
      }
      stamp(node)
      if (node.kind === 'FunctionDecl' && node.name && node.inner?.some(c => c.kind === 'CompoundStmt') && !functions.has(node.name)) functions.set(node.name, node)
      if (node.kind === 'VarDecl') globals.set(node.id, node)
    }
  }
}

const constants = new Map<string, string>() // name in the output -> its declaration
const globalNames = new Map<string, string>()
const wanted: string[] = []
const scratch: string[] = []
let local = new Map<string, string>()
let current = ''

const fail = (n: Node, why: string): never => {
  throw new Error(`${current}: ${why}: ${n.kind} ${n.opcode ?? n.castKind ?? n.name ?? ''} ${n.type?.qualType ?? ''}`)
}
const strip = (n: Node): Node => (n.kind === 'ParenExpr' || n.kind === 'ConstantExpr' ? strip(n.inner![0]!) : n)

function globalName(decl: Node): string {
  const known = globalNames.get(decl.id)
  if (known) return known
  const node = globals.get(decl.id) ?? fail(decl, 'unknown name')
  const init = node.inner?.find(c => !c.kind.endsWith('Attr'))
  let text: string
  if (isArray(node.type)) {
    const list = init ? strip(init) : fail(node, 'array without values')
    text = `new ${ARRAY[elementType(node.type)]}([${(list.inner ?? []).map(expr).join(', ')}])`
  } else text = init ? expr(init) : '0'
  // Many files name a constant alike. The same value shares a name, another value gets a number.
  for (let i = 0; ; i++) {
    const name = i === 0 ? node.name! : `${node.name}_${i}`
    if (functions.has(name)) continue
    const had = constants.get(name)
    if (had !== undefined && had !== text) continue
    constants.set(name, text)
    globalNames.set(decl.id, name)
    return name
  }
}

function convert(text: string, from: Type, to: Type): string {
  if (from === to) return text
  if (to === 'float') return `fround(${text})`
  if (to === 'double') return text
  if (to === 'int') return from === 'uint' ? `(${text} | 0)` : `toInt(${text})`
  if (to === 'uint') return from === 'int' ? `(${text} >>> 0)` : `(toInt(${text}) >>> 0)`
  return text
}

function binary(op: string, type: Type, a: string, b: string, left: Type): string {
  if (type === 'float') return `fround(${a} ${op} ${b})`
  if (type === 'double') return `(${a} ${op} ${b})`
  const wrap = type === 'uint' ? '>>> 0' : '| 0'
  if (op === '*') return type === 'uint' ? `(Math.imul(${a}, ${b}) >>> 0)` : `Math.imul(${a}, ${b})`
  if (op === '>>') return left === 'uint' ? `(${a} >>> ${b})` : `(${a} >> ${b})`
  return `((${a} ${op} ${b}) ${wrap})`
}

const SIZE: Record<string, number> = { float: 4, double: 8, 'long double': 16 }

/** `sizeof(a) > sizeof(b)`, with which the C asks for excess precision: known here, and null for any other condition. */
function known(node: Node): boolean | null {
  const n = strip(node)
  if (n.kind !== 'BinaryOperator' || (n.opcode !== '>' && n.opcode !== '>=')) return null
  const sizes = n.inner!.map(k => strip(k)).map(k => (k.kind === 'UnaryExprOrTypeTraitExpr' ? SIZE[(k.argType?.qualType ?? '').replace('volatile ', '')] : undefined))
  return sizes[0] === undefined || sizes[1] === undefined ? null : n.opcode === '>' ? sizes[0] > sizes[1] : sizes[0] >= sizes[1]
}

const COMPARE = new Set(['<', '>', '<=', '>=', '==', '!='])

/** A condition, as a JavaScript boolean. */
function cond(node: Node): string {
  const n = strip(node)
  if (n.kind === 'ImplicitCastExpr' && (n.castKind === 'IntegralToBoolean' || n.castKind === 'FloatingToBoolean')) return cond(n.inner![0]!)
  if (n.kind === 'BinaryOperator') {
    const [a, b] = n.inner as [Node, Node]
    if (n.opcode === '&&' || n.opcode === '||') return `(${cond(a)} ${n.opcode} ${cond(b)})`
    if (COMPARE.has(n.opcode!)) return `(${expr(a)} ${n.opcode === '==' ? '===' : n.opcode === '!=' ? '!==' : n.opcode} ${expr(b)})`
  }
  if (n.kind === 'UnaryOperator' && n.opcode === '!') return `!${cond(n.inner![0]!)}`
  return `(${expr(n)} !== 0)`
}

/** The unions of math_private.h, through which a number is seen as its bits. Each use writes one and reads it at once, so one place is enough. */
function unionMember(n: Node): string | null {
  const path: string[] = []
  let at = n
  while (at.kind === 'MemberExpr') {
    path.unshift(at.name!)
    at = strip(at.inner![0]!)
  }
  if (at.kind !== 'DeclRefExpr') return null
  const wide = /double/.test(at.type?.desugaredQualType ?? at.type?.qualType ?? '')
  const key = path.filter(Boolean).join('.')
  if (key === 'value') return wide ? 'F64[0]' : 'F32[0]'
  if (key === 'word') return typeOf(n.type) === 'int' ? 'I32[0]' : 'U32[0]'
  if (key === 'parts.msw') return 'U32[1]'
  if (key === 'parts.lsw') return 'U32[0]'
  return fail(n, `member ${key}`)
}

function expr(node: Node): string {
  const n = strip(node)
  const kids = n.inner ?? []
  const type = typeOf(n.type)
  switch (n.kind) {
    case 'IntegerLiteral': return n.value!
    case 'CharacterLiteral': return String(n.value)
    case 'FloatingLiteral': return type === 'float' ? floatText(n.value!) : String(Number(n.value))
    case 'DeclRefExpr': {
      const decl = n.referencedDecl!
      if (decl.kind === 'FunctionDecl') return decl.name!
      return local.get(decl.id) ?? globalName(decl)
    }
    case 'MemberExpr': return unionMember(n) ?? fail(n, 'member')
    case 'ArraySubscriptExpr': return `${expr(kids[0]!)}[${expr(kids[1]!)}]!`
    case 'ConditionalOperator': return `(${cond(kids[0]!)} ? ${expr(kids[1]!)} : ${expr(kids[2]!)})`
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
      if (n.opcode === '-') return type === 'int' ? `(-${expr(inner)} | 0)` : type === 'uint' ? `(-${expr(inner)} >>> 0)` : `(-${expr(inner)})`
      if (n.opcode === '+') return expr(inner)
      if (n.opcode === '~') return type === 'uint' ? `(~${expr(inner)} >>> 0)` : `(~${expr(inner)})`
      if (n.opcode === '!') return `(${cond(inner)} ? 0 : 1)`
      if (n.opcode === '&') {
        const text = expr(inner)
        return text.endsWith('[0]!') ? text.slice(0, -4) : fail(n, 'address')
      }
      if (n.opcode === '++' || n.opcode === '--') return n.isPostfix ? `${expr(inner)}${n.opcode}` : `${n.opcode}${expr(inner)}`
      if (n.opcode === '*') {
        // `*(volatile float *)&(v)` only drops excess precision, and there is none here. `*p` is the first element.
        let at = strip(inner)
        while (/Cast/.test(at.kind)) at = strip(at.inner![0]!)
        return at.kind === 'UnaryOperator' && at.opcode === '&' ? expr(at.inner![0]!) : `${expr(inner)}[0]!`
      }
      return fail(n, 'operator')
    }
    case 'BinaryOperator': {
      const [a, b] = kids as [Node, Node]
      if (n.opcode === '=') return `${expr(a).replace(/!$/, '')} = ${expr(b)}`
      if (n.opcode === ',') return `(${expr(a)}, ${expr(b)})`
      if (COMPARE.has(n.opcode!) || n.opcode === '&&' || n.opcode === '||') return `(${cond(n)} ? 1 : 0)`
      if (type === 'other') return fail(n, 'type')
      return binary(n.opcode!, type, assignable(a), assignable(b), typeOf(a.type))
    }
    case 'CompoundAssignOperator': {
      const [a, b] = kids as [Node, Node]
      const compute = typeOf(n.computeResultType)
      const left = typeOf(n.computeLHSType)
      const place = expr(a)
      const value = binary(n.opcode!.slice(0, -1), compute, convert(place, type, left), assignable(b), left)
      return `${place.replace(/!$/, '')} = ${convert(value, compute, type)}`
    }
    case 'CallExpr': {
      const name = expr(kids[0]!)
      const args = kids.slice(1).map(expr)
      if (NATIVE[name]) return NATIVE[name](args)
      if (!functions.has(name)) return fail(n, `call of ${name}`)
      if (!wanted.includes(name)) wanted.push(name)
      return `${name}(${args.join(', ')})`
    }
    default: return fail(n, 'expression')
  }
}

/** An assignment inside an expression needs parentheses. */
function assignable(n: Node): string {
  const s = strip(n)
  const text = expr(n)
  return s.kind === 'CompoundAssignOperator' || (s.kind === 'BinaryOperator' && s.opcode === '=') ? `(${text})` : text
}

/** The shortest decimal number that is this float. */
function floatText(value: string): string {
  const f = Math.fround(Number(value))
  for (let digits = 1; digits <= 9; digits++) {
    const short = Number(f.toPrecision(digits))
    if (Math.fround(short) === f) return short === f ? String(short) : `fround(${short})`
  }
  return String(f)
}

function block(n: Node | undefined, pad: string): string {
  if (!n || !n.kind) return `${pad}{}\n`
  const body = n.kind === 'CompoundStmt' ? statements(n.inner ?? [], `${pad}  `) : statement(n, `${pad}  `)
  return `${pad}{\n${body}${pad}}\n`
}

function statements(list: Node[], pad: string): string {
  let out = ''
  for (let i = 0; i < list.length; i++) {
    const n = list[i]!
    if (n.kind === 'LabelStmt') {
      // The one kind of goto in here jumps back to a label of the function's own block.
      const rest = [...(n.inner ?? []), ...list.slice(i + 1)]
      return `${out}${pad}${n.name}: for (;;) {\n${statements(rest, `${pad}  `)}${pad}  break\n${pad}}\n`
    }
    out += statement(n, pad)
  }
  return out
}

let labels = new Map<string, string>()
/** Locals whose address goes to another function. Each lives in an array of one element. */
let addressed = new Set<string>()

function findAddressed(n: Node): void {
  if (n.kind === 'CallExpr') {
    for (const argument of n.inner!.slice(1).map(strip)) {
      const target = argument.kind === 'UnaryOperator' && argument.opcode === '&' ? strip(argument.inner![0]!) : null
      if (target?.kind === 'DeclRefExpr') addressed.add(target.referencedDecl!.id)
    }
  }
  n.inner?.forEach(findAddressed)
}

function statement(n: Node, pad: string): string {
  const kids = n.inner ?? []
  switch (n.kind) {
    case 'NullStmt': return ''
    case 'CompoundStmt': return block(n, pad)
    case 'ReturnStmt': return kids.length ? `${pad}return ${assignable(kids[0]!)}\n` : `${pad}return\n`
    case 'BreakStmt': return `${pad}break\n`
    case 'ContinueStmt': return `${pad}continue\n`
    case 'GotoStmt': {
      const label = labels.get(n.targetLabelDeclId!) ?? fail(n, 'label')
      return label === forward ? `${pad}to_${label} = true\n${pad}break ${label}\n` : `${pad}continue ${label}\n`
    }
    case 'DeclStmt': return kids.map(v => declare(v, pad)).join('')
    case 'IfStmt': {
      const first = kids[1]?.inner?.[0]
      if (forward && first?.kind === 'LabelStmt' && first.name === forward) {
        const body = [...(first.inner ?? []), ...kids[1]!.inner!.slice(1)]
        return `${pad}if (to_${forward} || ${cond(kids[0]!)})\n${pad}{\n${statements(body, `${pad}  `)}${pad}}\n`
      }
      const decided = known(kids[0]!)
      if (decided !== null) return decided ? statement(kids[1]!, pad) : kids[2] ? statement(kids[2], pad) : ''
      return `${pad}if ${cond(kids[0]!)}\n${block(kids[1], pad)}${kids[2] ? `${pad}else\n${block(kids[2], pad)}` : ''}`
    }
    case 'WhileStmt': return `${pad}while ${cond(kids[0]!)}\n${block(kids[1], pad)}`
    case 'DoStmt': {
      const test = strip(kids[1]!)
      return test.kind === 'IntegerLiteral' && test.value === '0' ? block(kids[0], pad) : `${pad}do\n${block(kids[0], pad)}${pad}while ${cond(kids[1]!)}\n`
    }
    case 'ForStmt': {
      const [init, , test, step, body] = kids as [Node, Node, Node, Node, Node]
      return `${pad}for (${init.kind ? expr(init) : ''}; ${test.kind ? cond(test) : ''}; ${step.kind ? expr(step) : ''})\n${block(body, pad)}`
    }
    case 'SwitchStmt': return `${pad}switch (${expr(kids[0]!)}) {\n${statements(kids[1]!.inner ?? [], `${pad}  `)}${pad}}\n`
    case 'CaseStmt': return `${pad}case ${expr(kids[0]!)}:\n${kids[1] ? statement(kids[1], `${pad}  `) : ''}`
    case 'DefaultStmt': return `${pad}default:\n${kids[0] ? statement(kids[0], `${pad}  `) : ''}`
    default: return `${pad};${expr(n)}\n`.replace(/^(\s*);(?![([])/, '$1')
  }
}

/** The label, if any, that begins a later `if` block and is jumped to from before it. */
let forward: string | null = null

/** A function's own block. What stands before a block with such a label becomes a labelled block, which the jump leaves. */
function body(list: Node[]): string {
  const at = list.findIndex(n => n.kind === 'IfStmt' && n.inner?.[1]?.inner?.[0]?.kind === 'LabelStmt')
  if (at < 0) return statements(list, '  ')
  forward = list[at]!.inner![1]!.inner![0]!.name!
  const start = list.findIndex(n => n.kind !== 'DeclStmt')
  const text = `${statements(list.slice(0, start), '  ')}  let to_${forward} = false
  ${forward}: {
${statements(list.slice(start, at), '    ')}  }
${statements(list.slice(at), '  ')}`
  forward = null
  return text
}

function declare(v: Node, pad: string): string {
  if (v.kind !== 'VarDecl') return ''
  const init = v.inner?.find(c => !c.kind.endsWith('Attr'))
  if (isArray(v.type)) {
    // No function here calls itself, so an array of its own is made once and kept.
    const name = `${v.name}_${current.replace(/^_+/, '')}`
    local.set(v.id, name)
    scratch.push(`const ${name} = new ${ARRAY[elementType(v.type)]}(${/\[(\d+)\]/.exec(v.type!.qualType)![1]})`)
    return init ? fail(v, 'array with values') : ''
  }
  if (typeOf(v.type) === 'other' && !isPointer(v.type)) return '' // a union
  if (addressed.has(v.id)) {
    const name = `${v.name}_${current.replace(/^_+/, '')}`
    local.set(v.id, `${name}[0]!`)
    scratch.push(`const ${name} = new ${ARRAY[typeOf(v.type)]}(1)`)
    return init ? `${pad}${name}[0] = ${expr(init)}\n` : ''
  }
  local.set(v.id, v.name!)
  if (v.storageClass === 'static') return fail(v, 'static local')
  return `${pad}let ${v.name} = ${init ? expr(init) : '0'}\n`
}

function translate(name: string): string {
  const n = functions.get(name)!
  current = name
  local = new Map()
  labels = new Map()
  const findLabels = (x: Node): void => {
    if (x.kind === 'LabelStmt' && x.declId) labels.set(x.declId, x.name!)
    x.inner?.forEach(findLabels)
  }
  findLabels(n)
  addressed = new Set()
  findAddressed(n)
  const params = (n.inner ?? []).filter(c => c.kind === 'ParmVarDecl')
  params.forEach(p => local.set(p.id, p.name!))
  const list = params.map(p => `${p.name}: ${isPointer(p.type) || isArray(p.type) ? ARRAY[elementType(p.type)] : 'number'}`)
  const text = body(n.inner!.find(c => c.kind === 'CompoundStmt')!.inner ?? [])
  const returns = /^void/.test(n.type!.qualType) ? 'void' : 'number'
  return `${name.startsWith('gm_') ? 'export ' : ''}function ${name}(${list.join(', ')}): ${returns} {\n${text}}\n`
}

wanted.push(...ROOTS)
const bodies: string[] = []
for (let i = 0; i < wanted.length; i++) {
  if (!functions.has(wanted[i]!)) throw new Error(`no function ${wanted[i]}`)
  bodies.push(translate(wanted[i]!))
}

process.stdout.write(`/*
 * ====================================================
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunPro, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 * ====================================================
 *
 * Changes by Ian Lance Taylor, Bruce D. Evans, Steven G. Kargl and the FreeBSD Project,
 * Copyright 1992-2018 The FreeBSD Project, all rights reserved. Its conditions are in NOTICES.md.
 *
 * __ldexp_expf, __ldexp_exp, __frexp_expf and __frexp_exp:
 * Copyright (c) 2011 David Schultz <das@FreeBSD.ORG>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE AUTHOR AND CONTRIBUTORS \`\`AS IS'' AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED.  IN NO EVENT SHALL THE AUTHOR OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
 * OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
 * HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
 * LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
 * OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
 * SUCH DAMAGE.
 */

// Translated to TypeScript and changed by tools/gamemath.ts: github.com/TheSuperHackers/GameMath. Do not edit by hand.

const fround = Math.fround
const F64 = new Float64Array(1)
const F32 = new Float32Array(F64.buffer)
${bodies.some(body => body.includes('I32[')) ? 'const I32 = new Int32Array(F64.buffer)\n' : ''}const U32 = new Uint32Array(F64.buffer)

/** Conversion of a float to an int as the processor does it: cut off, and the smallest int for what does not fit. */
const toInt = (x: number): number => (x > -2147483649 && x < 2147483648 ? x | 0 : -2147483648)

${[...constants].map(([name, text]) => `const ${name} = ${text}`).join('\n')}
${scratch.join('\n')}

${bodies.join('\n')}`)
