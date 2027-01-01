/**
 * Makes a copy of the engine that calculates as the program that was sold. The engine itself and the reference calculate in doubles, with the sine of TheSuperHackers' GameMath. Electronic Arts' program was made with Visual C++ 6 for
 * the processor's old unit (x87), which the game keeps at 24 bits: single last bits differ, and with them after some seconds every battle. judge/retail.ts plays recordings of people in this copy.
 *
 *   node judge/retail/arithmetic.ts <new folder>
 *
 * 1. Each operation is rounded to a float, those of doubles too. The square root also. The processor's registers have the 24 bits of a float and a far larger exponent: what is calculated on is not rounded off for being as small as a float cannot be (x87real), only what is stored is.
 * 2. Sine, cosine, tangent and the angle of a vector come from the processor: the nearest float. Where the next operation takes them from the stack they are not rounded before it. They have 64 bits there, which a turning matrix needs once in a thousand million products (x87turn), and the difference of two angles that are almost the same more often (x87less). The arc cosine and the power of Microsoft's library round on the way.
 * 3. A division by a constant is a multiplication by its reciprocal, and the constants of a product are one.
 * 4. Of three numbers that are added or multiplied the first comes last: (a + b) + c is (b + c) + a. A number that lies in memory and stands last stays last. More in turned().
 * 5. Where the compiler had a number in a register already the order is another one. judge/retail/places.ts has these places, from the machine code of TheSuperHackers' build, which is in step with the program that was sold.
 * 6. One thing is no arithmetic: where soldiers sit in a transport that is gone the program reads what lies in its place by then. So the copy has the pool of objects too: judge/retail/pool.ts.
 */
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { places } from './places.ts'

const K = ts.SyntaxKind
const PLAIN = new Set(['gamemath.ts', 'crc.ts', 'all.ts', 'x87.ts', 'pool.ts'])

/** Runs in the copy. */
const X87 = `// The nearest float, and whole numbers as they are: where nobody says that a number is an int.
const fround = Math.fround
export function x87<T>(x: T): T { return typeof x === 'number' && !Number.isInteger(x) ? x87stored(x) as T : x }
/** The 24 bits of a float, in a register: also where it is smaller than 2 ** -126. */
export function x87real(x: number): number {
  const y = fround(x)
  if (y >= 1.1754943508222875e-38 || y <= -1.1754943508222875e-38 || x === 0) return y
  const scale = x > -1e-80 && x < 1e-80 ? 2 ** 380 : 2 ** 140
  return fround(x * scale) / scale
}
/** What is too small for a float is rounded twice: in the register, and where it is stored. */
export function x87stored(x: number): number {
  const y = fround(x)
  return y >= 1.1754943508222875e-38 || y <= -1.1754943508222875e-38 || x === 0 ? y : fround(x87real(x))
}
export function x87deep<T>(x: T): T { return typeof x === 'number' && !Number.isInteger(x) ? x87real(x) as T : x }
/** What the processor's functions gave last, for the few times when a double of it is not enough: the value, which function, and of what. */
const SINE = 0, COSINE = 1, ARCTAN = 2
const values = [0, 0, 0, 0], functions = [0, 0, 0, 0], ofs = [0, 0, 0, 0], ands = [0, 0, 0, 0]
let last = 0
function keep(value: number, which: number, of: number, and: number): number {
  last = last + 1 & 3
  values[last] = value
  functions[last] = which
  ofs[last] = of
  ands[last] = and
  return value
}
export const sine = (angle: number): number => keep(Math.sin(angle), SINE, angle, 0)
export const cosine = (angle: number): number => keep(Math.cos(angle), COSINE, angle, 0)
export const arctan = (y: number, x: number): number => keep(Math.atan2(y, x), ARCTAN, y, x)
/** A sine or a cosine and a float. The processor's functions have 64 bits and a double 53: where the product lies as near as that to the middle of two floats, the last bits decide. */
export function x87turn(a: number, b: number): number {
  const p = a * b
  if (fround(p * (1 + 2 ** -50)) === fround(p * (1 - 2 ** -50))) return x87real(p)
  const [n, e] = exact(b)
  return toFloat(inBits(a) * n, BITS + e)
}
/** a - b, where one of them is an angle that no float holds. The smaller the difference, the more of its 24 bits come from behind those of a double. */
export function x87less(a: number, b: number): number {
  const d = a - b, e = (Math.abs(a) + Math.abs(b)) * 2 ** -51
  return fround(d + e) === fround(d - e) ? fround(d) : fround(toFloat(inBits(a) - inBits(b), BITS))
}
/** Whole numbers of 2 ** -200. */
const BITS = 200n, PI66 = 0x3243f6a8885a308d3n << BITS - 64n
const toFloat = (x: bigint, bits: bigint): number => Number(roundedTo(x, 24n)) / 2 ** Number(BITS) / 2 ** Number(bits - BITS)
function exact(x: number): [bigint, bigint] {
  let e = 0n
  for (; !Number.isInteger(x); ++e) x *= 2
  return [BigInt(x), e]
}
function scaled(x: number): bigint {
  const [n, e] = exact(x)
  return e > BITS ? n >> e - BITS : n << BITS - e
}
function roundedTo(x: bigint, bits: bigint): bigint {
  const size = x < 0n ? -x : x, more = BigInt(size.toString(2).length) - bits
  if (more <= 0n) return x
  let y = size + (1n << more - 1n) >> more
  if (y & 1n && y << more === size + (1n << more - 1n)) --y
  return (x < 0n ? -y : y) << more
}
/** The sine of x, or the cosine. */
function series(x: bigint, isCosine: boolean): bigint {
  let term = isCosine ? 1n << BITS : x, sum = term
  for (let i = isCosine ? 1n : 2n; term !== 0n; i += 2n) sum += term = -(term * x >> BITS) * x / (i * (i + 1n)) >> BITS
  return sum
}
/** A value with the 64 bits that the processor gave it. It reduces the angle of a sine by a pi of 66 bits. */
function inBits(value: number): bigint {
  const i = values.findIndex(v => v === value || v === -value)
  if (i < 0) return scaled(value)
  let x: bigint
  if (functions[i] === ARCTAN) {
    const [y, ye] = exact(ofs[i]!), [z, ze] = exact(ands[i]!), e = ye > ze ? ye : ze, t = scaled(values[i]!), s = series(t, false), c = series(t, true)
    const up = y << e - ye, along = z << e - ze
    x = along * c + up * s === 0n ? t : t + ((up * c - along * s) << BITS) / (along * c + up * s)
  } else {
    const t = scaled(ofs[i]!), turns = ((t << 1n) + (PI66 >> 1n)) / PI66 - (t < -(PI66 >> 2n) ? 1n : 0n), rest = t - (turns * PI66 >> 1n), quarter = turns + BigInt(functions[i]!) & 3n
    x = series(rest, (quarter & 1n) === 1n)
    if (quarter & 2n) x = -x
  }
  return roundedTo(value === values[i] ? x : -x, 64n)
}
const other = (x: number): number => fround(Math.sqrt(fround(fround(1 + x) * fround(1 - x))))
export const acos = (x: number): number => Math.atan2(other(x), x)
export const asin = (x: number): number => Math.atan2(x, other(x))
export function pow(x: number, y: number): number {
  if (!(x > 0)) return fround(Math.pow(x, y))
  const t = y * Math.log2(x), n = Math.round(t)
  return fround(Math.pow(2, fround(t - n))) * 2 ** n
}
`

const isFround = (e: ts.Node): e is ts.CallExpression => ts.isCallExpression(e) && /(^|\.)fround$/.test(e.expression.getText())
/** What stands inside of brackets and roundings. */
function inner(e: ts.Expression): ts.Expression {
  for (;;) {
    if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression
    else if (isFround(e)) e = e.arguments[0]!
    else return e
  }
}
/** A rounding stands around it, so it is a float. */
function isFloat(e: ts.Node): boolean {
  while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression
  return isFround(e)
}
const isString = (node: ts.Node): boolean => ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)
const isText = (node: ts.Node): boolean => isString(node) || (ts.forEachChild(node, isText) ?? false)
/** It lies in memory. The rest is calculated. */
function isStored(e: ts.Expression): boolean {
  e = inner(e)
  return ts.isIdentifier(e) || ts.isNumericLiteral(e) || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isPrefixUnaryExpression(e) && isStored(e.operand)
}
const isNumber = (e: ts.Expression): boolean => (e = inner(e), ts.isNumericLiteral(e) || ts.isPrefixUnaryExpression(e) && isNumber(e.operand))
const chained = (e: ts.Expression): '+' | '*' | undefined => (e = inner(e), !ts.isBinaryExpression(e) ? undefined : e.operatorToken.kind === K.PlusToken ? '+' : e.operatorToken.kind === K.AsteriskToken ? '*' : undefined)

/** The text of a file with its sums and products of three and more in the order of Visual C++. KEEP(...) shields what places.ts has put in order. */
function turned(name: string, text: string): string {
  const file = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true)
  const inside = (node: ts.Node): string => {
    let out = '', at = node.getStart(file)
    ts.forEachChild(node, child => {
      if (child.getStart(file) < at) return
      out += text.slice(at, child.getStart(file)) + turn(child)
      at = child.end
    })
    return out + text.slice(at, node.end)
  }
  /** Puts the brackets and the roundings of `node` around its new inside. */
  const around = (node: ts.Node, inside: string): string =>
    ts.isParenthesizedExpression(node) ? `(${around(node.expression, inside)})` : ts.isNonNullExpression(node) ? around(node.expression, inside) : isFround(node) ? `Math.fround(${around(node.arguments[0]!, inside)})` : inside
  const turn = (node: ts.Node): string => {
    if (ts.isCallExpression(node)) {
      const f = node.expression.getText(file)
      if (f === 'KEEP') return node.arguments[0]!.getText(file)
      if (f === 'sum3' || f === 'sum4') {
        const all = node.arguments.map(turn), [a, b, c, d] = [0, 2, 4, 6].map(i => all.slice(i, i + 2))
        return `${f}(${[...b!, ...c!, ...a!, ...d!].join(', ')})`
      }
    }
    const e = ts.isExpression(node) ? inner(node) : node
    if (!ts.isExpression(e) || !ts.isBinaryExpression(e)) return inside(node)
    const op = chained(e), { left, right } = e
    if (!op || isText(e)) return inside(node)
    const first = inner(left), second = inner(right)
    if (chained(left) === op && ts.isBinaryExpression(first) && (isFloat(node) || isFloat(left)) && chained(first.left) !== op) {
      const [a, b, c] = [first.left, first.right, right]
      if (isStored(b) && isStored(c) && !isStored(a) || op === '*' && isNumber(c) || op === '+' && isStored(c) && !(isStored(a) && isStored(b))) return around(node, `${turn(left)} ${op} ${turn(right)}`)
      return around(node, `Math.fround(${turn(b)} ${op} ${turn(c)}) ${op} ${turn(a)}`)
    }
    if (op === '*' && chained(right) === op && chained(left) !== op && ts.isBinaryExpression(second) && (isFloat(node) || isFloat(right)) && chained(second.left) !== op && isStored(left) && isStored(second.left) && !isStored(second.right)) {
      return around(node, `Math.fround(${turn(second.right)} * ${turn(left)}) * ${turn(second.left)}`)
    }
    return inside(node)
  }
  return text.slice(0, file.getStart(file)) + inside(file)
}

/** Which names stand for numbers that the compiler knows. */
function constantsOf(files: Map<string, ts.SourceFile>): (e: ts.Expression) => boolean {
  const known = new Set<string>()
  const isConstant = (e: ts.Expression): boolean => ts.isNumericLiteral(e) || ts.isIdentifier(e) && known.has(e.text) || ts.isParenthesizedExpression(e) && isConstant(e.expression) || ts.isPrefixUnaryExpression(e) && isConstant(e.operand)
    || ts.isBinaryExpression(e) && [K.PlusToken, K.MinusToken, K.AsteriskToken, K.SlashToken].includes(e.operatorToken.kind) && isConstant(e.left) && isConstant(e.right) || isFround(e) && e.arguments.every(isConstant)
  for (let before = -1; before !== known.size;) {
    before = known.size
    for (const file of files.values()) for (const s of file.statements) {
      if (!ts.isVariableStatement(s) || !(s.declarationList.flags & ts.NodeFlags.Const)) continue
      for (const { name, initializer } of s.declarationList.declarations) if (ts.isIdentifier(name) && initializer && isConstant(initializer)) known.add(name.text)
    }
  }
  return isConstant
}

/** A name inside of functions is a constant when it is nothing else in the file, and a name of the modules is none where a function has another thing of that name. */
function constantsIn(file: ts.SourceFile, everywhere: (e: ts.Expression) => boolean): (e: ts.Expression) => boolean {
  const all = new Map<string, (ts.VariableDeclaration | ts.ParameterDeclaration)[]>()
  const look = (node: ts.Node): void => {
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node)) && ts.isIdentifier(node.name)) all.set(node.name.text, [...all.get(node.name.text) ?? [], node])
    ts.forEachChild(node, look)
  }
  look(file)
  const answers = new Map<string, boolean>()
  const isConstant = (e: ts.Expression): boolean => {
    if (ts.isIdentifier(e) && all.has(e.text)) {
      if (!answers.has(e.text)) {
        answers.set(e.text, false)
        answers.set(e.text, all.get(e.text)!.every(d => ts.isVariableDeclaration(d) && d.initializer !== undefined && (d.parent.flags & ts.NodeFlags.Const) !== 0 && isConstant(d.initializer)))
      }
      return answers.get(e.text)!
    }
    if (ts.isParenthesizedExpression(e)) return isConstant(e.expression)
    if (ts.isPrefixUnaryExpression(e)) return isConstant(e.operand)
    if (ts.isBinaryExpression(e)) return everywhere(e) || [K.PlusToken, K.MinusToken, K.AsteriskToken, K.SlashToken].includes(e.operatorToken.kind) && isConstant(e.left) && isConstant(e.right)
    return isFround(e) ? e.arguments.every(isConstant) : everywhere(e)
  }
  return isConstant
}

const OPERATORS = new Map<ts.SyntaxKind, string>([[K.PlusToken, '+'], [K.MinusToken, '-'], [K.AsteriskToken, '*'], [K.SlashToken, '/']])
const ASSIGNMENTS = new Map<ts.SyntaxKind, string>([[K.PlusEqualsToken, '+'], [K.MinusEqualsToken, '-'], [K.AsteriskEqualsToken, '*'], [K.SlashEqualsToken, '/']])
const OF_INTS = new Set([K.BarToken, K.AmpersandToken, K.LessThanLessThanToken, K.GreaterThanGreaterThanToken, K.GreaterThanGreaterThanGreaterThanToken])

/** The text of a file whose operations are all rounded. */
function rounded(file: ts.SourceFile, isConstant: (e: ts.Expression) => boolean): string {
  const text = file.text, before = new Map<number, string>(), after = new Map<number, string>(), instead = new Map<number, [number, string]>()
  const put = (node: ts.Node, open: string): void => {
    before.set(node.getStart(file), (before.get(node.getStart(file)) ?? '') + open)
    after.set(node.end, `)${after.get(node.end) ?? ''}`)
  }
  const outside = (node: ts.Node): ts.Node => { let p = node.parent; while (ts.isParenthesizedExpression(p)) p = p.parent; return p }
  const inside = (e: ts.Expression): ts.Expression => { while (ts.isParenthesizedExpression(e)) e = e.expression; return e }
  /** The next operation takes it from the register. */
  const goesOn = (node: ts.Node): boolean => {
    let p = outside(node)
    while (ts.isPrefixUnaryExpression(p) || isFround(p)) p = outside(p)
    return ts.isBinaryExpression(p) && OPERATORS.has(p.operatorToken.kind)
  }
  const isOfInts = (node: ts.Node): boolean => ts.isBinaryExpression(node) && OF_INTS.has(node.operatorToken.kind)
  const visit = (node: ts.Node): void => {
    if (ts.isBinaryExpression(node)) {
      const { left, right, operatorToken } = node, around = outside(node), assigns = ASSIGNMENTS.get(operatorToken.kind)
      if (isString(left) || isString(right)) return void ts.forEachChild(node, visit)
      const divided = operatorToken.kind === K.SlashToken && isConstant(right) && !isConstant(left) && !isOfInts(around) && !(ts.isCallExpression(around) && /^Math\.(trunc|floor)$/.test(around.expression.getText(file)))
      if (divided) instead.set(operatorToken.getStart(file), [node.end, `* Math.fround(1 / ${right.getText(file)})`])
      if (OPERATORS.has(operatorToken.kind) && !isConstant(node) && !isFround(around) && !isOfInts(around) && !ts.isElementAccessExpression(around)) put(node, goesOn(node) ? 'x87deep(' : 'x87(')
      if (assigns && /^[\w.!\[\]$]+$/.test(left.getText(file))) {
        instead.set(operatorToken.getStart(file), [operatorToken.end, `= x87(${left.getText(file)} ${assigns} (`])
        after.set(node.end, `))${after.get(node.end) ?? ''}`)
      }
      if (divided) return visit(left)
    } else if (ts.isCallExpression(node)) {
      const f = node.expression.getText(file)
      if (isFround(node) && goesOn(node)) instead.set(node.getStart(file), [node.expression.end, 'x87real'])
      else if (isFround(node) && ts.isBinaryExpression(inside(node.arguments[0]!))) instead.set(node.getStart(file), [node.expression.end, 'x87stored'])
      if (/^Math\.(sin|cos|atan2)$/.test(f)) instead.set(node.getStart(file), [node.expression.end, { sin: 'sine', cos: 'cosine', atan2: 'arctan' }[f.slice(5)]!])
      if (f === 'Math.sqrt' && !isFround(outside(node))) put(node, 'x87(')
      if (/^(Sin|Cos|Tan|ACos|ASin)$|^WWMath\.(Sin|Cos)f?$/.test(f)) {
        let p = outside(node)
        while (isFround(p) || ts.isPrefixUnaryExpression(p)) p = outside(p)
        if (!(ts.isBinaryExpression(p) && OPERATORS.has(p.operatorToken.kind))) put(node, 'Math.fround(')
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (!before.size && !instead.size && !text.includes('x87less(')) return text
  let out = "import { arctan, cosine, sine, x87, x87deep, x87less, x87real, x87stored, x87turn } from './x87.ts'\n"
  for (let at = 0; at <= text.length;) {
    out += (after.get(at) ?? '') + (before.get(at) ?? '')
    const other = instead.get(at)
    if (other) {
      out += other[1]
      at = other[0]
      instead.delete(at)
    } else out += text[at++] ?? ''
  }
  return out
}

export function copyEngine(to: string): void {
  if (existsSync(to)) throw new Error(`${to} is there already`)
  const from = resolve(import.meta.dirname, '../..'), engine = join(to, 'src/engine')
  for (const name of ['src', 'judge', 'package.json']) cpSync(join(from, name), join(to, name), { recursive: true })
  const change = (name: string, how: (text: string) => string): void => {
    const path = join(engine, name), text = readFileSync(path, 'utf8'), changed = how(text)
    if (changed === text) throw new Error(`${name} has changed: a place of judge/retail/places.ts is no longer there`)
    writeFileSync(path, changed)
  }
  for (const [name, was, is] of places) change(name, text => text.replace(was, is))
  writeFileSync(join(engine, 'x87.ts'), X87)
  cpSync(join(import.meta.dirname, 'pool.ts'), join(engine, 'pool.ts'))
  const names = readdirSync(engine).filter(name => name.endsWith('.ts') && !PLAIN.has(name))
  const files = new Map(names.map(name => {
    const text = readFileSync(join(engine, name), 'utf8'), inOrder = name === 'wwmath.ts' ? text : turned(name, text)
    return [name, ts.createSourceFile(name, inOrder, ts.ScriptTarget.Latest, true)] as const
  }))
  const isConstant = constantsOf(files)
  for (const [name, file] of files) writeFileSync(join(engine, name), rounded(file, constantsIn(file, isConstant)))
}

if (process.argv[1] === import.meta.filename) copyEngine(resolve(process.argv[2] ?? (() => { throw new Error('usage: node judge/retail/arithmetic.ts <new folder>') })()))
