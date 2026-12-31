/** Gives the steps of translated functions, with the TypeScript compiler's API. See ../rounding.ts. */
import { relative } from 'node:path'
import ts from 'typescript'
import { BITS, convert, DEEPEST, EXACT, FOREIGN, isInt, LONGEST, maths, sameName, Steps, type Int, type Names, type Step, type Type } from './steps.ts'

/** A function or constant of the translation, with the parameters that have a default value in front of its body. A constructor has the values of the fields in front; without a constructor they are 'fields'. */
export interface Here { owner: string; name: string; params: string[]; constant: boolean; body: ts.Node[] }

const ARRAYS: Record<string, Type> = {
  Float32Array: 'float', Float64Array: 'double', Int8Array: 'i8', Uint8Array: 'u8', Uint8ClampedArray: 'u8', Int16Array: 'i16', Uint16Array: 'u16', Int32Array: 'i32', Uint32Array: 'u32',
}

const bare = (n: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n) || ts.isTypeAssertionExpression(n) ? bare(n.expression) : n

export function functions(file: ts.SourceFile): Here[] {
  const out: Here[] = []
  const isFunction = (n: ts.Node | undefined): n is ts.ArrowFunction | ts.FunctionExpression => n !== undefined && (ts.isArrowFunction(n) || ts.isFunctionExpression(n))
  const add = (owner: string, name: string, body: ts.Node[], fn?: ts.SignatureDeclaration): void => void out.push({ owner, name, body, constant: !fn && name !== 'fields', params: fn?.parameters.map(p => p.name.getText()) ?? [] })
  const defaults = (fn: ts.SignatureDeclaration): ts.Node[] => fn.parameters.filter(p => p.initializer)
  const members = (owner: string, list: readonly ts.Node[]): void => {
    const fields: ts.Node[] = []
    for (const m of list) {
      const name = (m as ts.NamedDeclaration).name?.getText() ?? ''
      if ((ts.isMethodDeclaration(m) || ts.isGetAccessor(m) || ts.isSetAccessor(m)) && m.body) add(owner, name, [...defaults(m), m.body], m)
      else if ((ts.isPropertyDeclaration(m) || ts.isPropertyAssignment(m)) && m.initializer) {
        if (isFunction(m.initializer)) add(owner, name, [...defaults(m.initializer), m.initializer.body], m.initializer)
        else if (ts.isPropertyAssignment(m) || ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static) add(owner, name, [m])
        else fields.push(m)
      }
    }
    const made = list.filter(m => ts.isConstructorDeclaration(m)).filter(m => m.body)
    for (const m of made) add(owner, owner, [...defaults(m), ...fields, m.body!], m)
    if (fields.length && !made.length) add(owner, 'fields', fields)
  }
  for (const n of file.statements) {
    if (ts.isFunctionDeclaration(n) && n.body) add('', n.name!.text, [...defaults(n), n.body], n)
    else if (ts.isClassDeclaration(n)) members(n.name!.text, n.members)
    else if (ts.isVariableStatement(n)) {
      for (const d of n.declarationList.declarations) {
        const value = d.initializer && bare(d.initializer)
        const name = d.name.getText()
        if (isFunction(value)) add('', name, [...defaults(value), value.body], value)
        else if (value && ts.isClassExpression(value)) members(name, value.members)
        else if (value && ts.isObjectLiteralExpression(value)) members(name, value.properties)
        else if (value) add('', name, [d])
      }
    }
  }
  return out
}

/** Does a function only say that it is not translated, as in a skeleton? */
export const isUntranslated = (f: Here): boolean => {
  const last = f.body.at(-1)!
  const statement = ts.isBlock(last) ? last.statements.at(-1) : undefined
  const call = statement && (ts.isReturnStatement(statement) || ts.isExpressionStatement(statement)) ? statement.expression : undefined
  return call !== undefined && ts.isCallExpression(call) && call.expression.getText() === 'untranslated'
}

/** `Math.PI` and the like are numbers and not names. */
const constantOfMath = (n: ts.Node): number | null => {
  const value = ts.isPropertyAccessExpression(n) && n.expression.getText() === 'Math' ? (Math as unknown as Record<string, unknown>)[n.name.text] : null
  return typeof value === 'number' ? value : null
}

/** The names in a function without those that it declares, and those of the mathematics in their one form. */
export function names(body: ts.Node[]): Names {
  const out: Names = { called: new Set(), all: new Set() }
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n) && !((ts.isVariableDeclaration(n.parent) || ts.isPropertyDeclaration(n.parent) || ts.isParameter(n.parent)) && n.parent.name === n) && constantOfMath(n.parent) === null) {
      const call = ts.isPropertyAccessExpression(n.parent) && n.parent.name === n ? n.parent : n
      const called = (ts.isCallExpression(call.parent) || ts.isNewExpression(call.parent)) && call.parent.expression === call
      for (const set of called ? [out.all, out.called] : [out.all]) set.add(n.text).add(maths(n.text) ?? n.text)
    }
    n.forEachChild(visit)
  }
  body.forEach(visit)
  return out
}

/** The steps of a function. `known` are the names in the C++. A function whose name is not there is looked into, and so is one of the mathematics. */
export function steps(checker: ts.TypeChecker, body: ts.Node[], known: Names): Step[] {
  const steps = new Steps()
  const mentioned = (name: string, names: Set<string>): boolean => [...names].some(k => sameName(k, name))

  const place = (n: ts.Node): Pick<Step, 'text' | 'at' | 'id'> => {
    const file = n.getSourceFile()
    const { line, character } = file.getLineAndCharacterOfPosition(n.getStart())
    const text = n.getText().replace(/\s+/g, ' ')
    return { text: text.length > 60 ? `${text.slice(0, 57)}...` : text, at: `${relative(process.cwd(), file.fileName)}:${line + 1}:${character + 1}`, id: `${file.fileName}:${n.getStart()}:${n.end}` }
  }

  // ---- functions that are looked into

  /** What was written for the parameters and for `this` where a function was called, and in which function that was. */
  interface Frame { bound: Map<ts.Symbol, Written>; self: Written | null }
  interface Written { node: ts.Expression; frame: Frame; used: boolean }
  let frame: Frame = { bound: new Map(), self: null }
  const returns: { to: Type[]; names: string[]; count: number }[] = []
  const symbolOf = (n: ts.Node): ts.Symbol | undefined => checker.getSymbolAtLocation(n)

  const declaration = (n: ts.Node): ts.Declaration | undefined => {
    const symbol = symbolOf(n)
    return (symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)?.valueDeclaration
  }

  /** Goes back to where an argument was written, since the names mean something else there. */
  const outside = <T>(b: Written, run: (n: ts.Expression) => T): T => {
    const here = frame
    frame = b.frame
    b.used = true
    const result = run(b.node)
    frame = here
    return result
  }

  const look = (n: ts.Node, callee: ts.FunctionLikeDeclaration | undefined, object: ts.Expression | null, args: readonly ts.Expression[], to: Type[]): string[] | null => {
    if (!callee?.body || returns.length >= DEEPEST || callee.body.getWidth() > LONGEST || callee.getSourceFile().isDeclarationFile) return null
    const outer = frame
    const mine = callee.parameters.flatMap((p, i) => (args[i] && ts.isIdentifier(p.name) ? [[symbolOf(p.name)!, { node: args[i], frame: outer, used: false }] as const] : []))
    frame = { bound: new Map(mine), self: object && { node: object, frame: outer, used: false } }
    const into = { to, names: [] as string[], count: 0 }
    returns.push(into)
    steps.look(place(n).at, () => {
      if (ts.isBlock(callee.body!)) walk(callee.body, [])
      else if (++into.count) into.names = walk(callee.body!, to)
    })
    returns.pop()
    frame = outer
    const unused = mine.filter(([, b]) => !b.used)
    for (const [, b] of unused) walk(b.node, [])
    if (into.count !== 1 || unused.length) steps.oneOfSeveral()
    return into.names
  }

  // ---- expressions

  const literal = (node: ts.Expression): number | null => {
    const n = bare(node)
    if (ts.isNumericLiteral(n)) return Number(n.text)
    if (constantOfMath(n) !== null) return constantOfMath(n)
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken) {
      const value = literal(n.operand)
      return value === null ? null : -value
    }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AsteriskAsteriskToken && literal(n.left) === 2) return 2 ** (literal(n.right) ?? NaN)
    return null
  }
  const isNumber = (n: ts.Node): boolean => (checker.getTypeAtLocation(n).flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.Union)) !== 0
  /** A string or a number of any length: nothing is rounded there. */
  const isText = (n: ts.Node): boolean => (checker.getTypeAtLocation(n).flags & (ts.TypeFlags.StringLike | ts.TypeFlags.BigIntLike)) !== 0

  /** What an element of a typed array is converted to when it is stored. */
  const stored = (target: ts.Expression): Type[] => {
    const n = bare(target)
    const type = ts.isElementAccessExpression(n) ? ARRAYS[checker.getTypeAtLocation(n.expression).symbol?.name ?? ''] : undefined
    return type ? [type] : []
  }

  /** A variable, field or element: its name as a path, and the steps to reach it. */
  const path = (node: ts.Expression): string => {
    const n = bare(node)
    if (ts.isIdentifier(n)) {
      const b = frame.bound.get(symbolOf(n)!)
      return b ? outside(b, path) : n.text
    }
    if (n.kind === ts.SyntaxKind.ThisKeyword) return frame.self ? outside(frame.self, path) : ''
    if (n.kind === ts.SyntaxKind.SuperKeyword) return ''
    if (ts.isPropertyAccessExpression(n)) {
      const base = path(n.expression)
      return base === '' || base === 'G' ? n.name.text : n.name.text === 'value' ? base : `${base}.${n.name.text}`
    }
    if (ts.isElementAccessExpression(n)) {
      const base = path(n.expression)
      steps.index++
      walk(n.argumentExpression, [])
      steps.index--
      return `${base}[]`
    }
    return `${walk(n, [])[0] ?? ''}()`
  }

  const operands = (list: readonly ts.Expression[], to: Type[] = []): Pick<Step, 'args' | 'inside'> => {
    const all = list.map(k => steps.operand(() => walk(k, to)))
    return { args: all.map(a => a.arg), inside: all.map(a => a.inside) }
  }

  /** Is only a bit pattern taken from `n`, so that its sign makes no difference? */
  const signless = (n: ts.Node): boolean => {
    const p = n.parent
    if (ts.isParenthesizedExpression(p)) return signless(p)
    if (ts.isBinaryExpression(p)) {
      const op = ts.tokenToString(p.operatorToken.kind)!
      if (/^[!=]=/.test(op)) return literal(p.left === n ? p.right : p.left) === 0
      return /^([&|^]|<<|&&|\|\|)=?$/.test(op)
    }
    if (ts.isPrefixUnaryExpression(p)) return p.operator === ts.SyntaxKind.ExclamationToken || p.operator === ts.SyntaxKind.TildeToken
    return ts.isIfStatement(p) || ts.isWhileStatement(p) || (ts.isConditionalExpression(p) && p.condition === n)
  }

  /** Is what `n` shifts in from the left cut off again? */
  const shiftedOut = (n: ts.Node, by: number, to: Type | undefined): boolean => {
    if (isInt(to) && BITS[to] <= 32 - by) return true
    const p = n.parent
    if (ts.isParenthesizedExpression(p)) return shiftedOut(p, by, to)
    if (!ts.isBinaryExpression(p) || !/^[&|^]$/.test(ts.tokenToString(p.operatorToken.kind)!)) return signless(n)
    const mask = p.operatorToken.kind === ts.SyntaxKind.AmpersandToken ? literal(p.left === n ? p.right : p.left) : null
    return mask !== null && mask >= 0 && Math.clz32(mask) >= by
  }

  const operation = (n: ts.Node, op: string, left: () => string[], right: ts.Expression, to: Type[]): string[] => {
    const a = steps.operand(left)
    const b = steps.operand(() => walk(right, []))
    const natural: Type[] = op === '>>>' ? ['u32'] : /^([&|^]|<<|>>)$/.test(op) ? ['i32'] : []
    return steps.binary({ what: 'op', name: op === '>>>' ? '>>' : op, to: [...natural, ...to], signless: op.startsWith('>>') ? shiftedOut(n, literal(right) ?? 31, to[0]) : signless(n), imul: ts.isCallExpression(n), ...place(n) }, a, b)
  }

  /** `x | 0` and the like are conversions. */
  const conversion = (op: string, right: ts.Expression, left: ts.Expression): [ts.Expression, Type] | null => {
    const value = literal(right)
    if (value === 0 && /^(\||\^|>>|<<)$/.test(op)) return [left, 'i32']
    if (value === 0 && op === '>>>') return [left, 'u32']
    if (op === '&' && (value === 0xff || value === 0xffff)) return [left, value === 0xff ? 'u8' : 'u16']
    const inner = bare(left)
    if ((op === '>>' || op === '>>>') && (value === 16 || value === 24) && ts.isBinaryExpression(inner) && inner.operatorToken.kind === ts.SyntaxKind.LessThanLessThanToken && literal(inner.right) === value)
      return [inner.left, `${op === '>>' ? 'i' : 'u'}${32 - value}` as Int]
    return null
  }

  const callExpression = (n: ts.CallExpression, to: Type[]): string[] => {
    const callee = bare(n.expression)
    const args = n.arguments
    const object = ts.isPropertyAccessExpression(callee) ? callee.expression : null
    const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : ''
    const isMath = object?.getText() === 'Math'
    if (name === 'fround' && args.length === 1) return walk(args[0]!, ['float', ...to])
    if (isMath && name === 'trunc') return walk(args[0]!, ['cut', ...to])
    if (isMath && name === 'imul') return operation(n, '*', () => walk(args[0]!, []), args[1]!, ['i32', ...to])

    // Float32Array.of(...), and `fill` and `set` of an array.
    const element = object && (ARRAYS[object.getText()] ?? (name === 'fill' || name === 'set' ? ARRAYS[checker.getTypeAtLocation(object).symbol?.name ?? ''] : undefined))
    if (element) return [...operands(name === 'of' ? args : args.slice(0, 1), [element]).inside, ...operands(name === 'of' ? [] : args.slice(1)).inside].flat()

    const function_ = maths(name)
    if (!isMath && !name.startsWith('gm_') && (function_ || !mentioned(name, known.called))) {
      const declared = declaration(callee)
      const made = declared && (ts.isVariableDeclaration(declared) || ts.isPropertyDeclaration(declared) || ts.isPropertyAssignment(declared)) ? declared.initializer && bare(declared.initializer) : declared
      const names = look(n, made && ts.isFunctionLike(made) ? (made as ts.FunctionLikeDeclaration) : undefined, object, args, to)
      if (names) return names
    }
    const parts = operands(args)
    // The class of a static function has no name in clang's tree.
    if (object && !isMath) parts.inside.push([path(object)].filter(o => o && (!/^[A-Z]\w*$/.test(o) || known.all.has(o))))
    if (!function_ && !(isMath && FOREIGN.has(name))) return steps.add({ what: 'call', name, to, ...parts, ...place(n) })
    // How a function rounds that is only declared is not to be seen, so it is taken to be right: 'other'.
    const natural: Type[] = isMath || EXACT.has(function_ ?? '') ? [] : /^gm_\w+f$|_(Real|float)$/.test(name) ? ['float'] : /^gm_|_double$/.test(name) ? ['double'] : ['other']
    return steps.add({ what: 'op', name: function_ ?? name, to: [...natural, ...to], foreign: isMath && FOREIGN.has(name), ...parts, ...place(n) })
  }

  const assign = (n: ts.Node, target: ts.Expression, rest: () => string[]): string[] => {
    const start = steps.list.length
    const name = path(target)
    for (const s of steps.list.slice(start)) s.spare = true
    const { arg, inside } = steps.operand(rest)
    const t = bare(target)
    if (ts.isIdentifier(t)) frame.bound.delete(symbolOf(t)!)
    return steps.add({ what: 'set', name, args: [arg], inside: [inside], ...place(n) })
  }

  /** Adds the steps of `n`, whose value then goes through the conversions `to`. Gives all names inside it, its own first. */
  const walk = (n: ts.Node, to: Type[]): string[] => {
    if (ts.isTypeNode(n)) return []
    if (ts.isExpression(n)) {
      const inner = bare(n)
      if (inner !== n) return walk(inner, to)
      const value = literal(n)
      if (value !== null) return steps.add({ what: 'number', name: '', value: convert(value, to), foreign: constantOfMath(n) !== null, ...place(n) })
    }
    if (ts.isIdentifier(n)) {
      const b = frame.bound.get(symbolOf(n)!)
      if (b) return outside(b, k => walk(k, to))
    }
    if (ts.isIdentifier(n) || ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
      const { arg, inside } = steps.operand(() => [path(n)])
      if (!isNumber(n)) return inside
      const constant = ts.isIdentifier(n) && !mentioned(n.text, known.all) ? declaration(n) : undefined
      if (constant && ts.isVariableDeclaration(constant) && constant.initializer && ts.isSourceFile(constant.parent.parent.parent) && ts.getCombinedNodeFlags(constant) & ts.NodeFlags.Const) return walk(constant.initializer, to)
      const type = checker.getTypeAtLocation(n)
      return steps.add({ what: 'value', name: inside[0]!, to, args: [arg], value: type.isNumberLiteral() ? convert(type.value, to) : undefined, ...place(n) })
    }
    if (ts.isCallExpression(n)) return callExpression(n, to)
    if (ts.isNewExpression(n)) {
      const name = n.expression.getText()
      if (ARRAYS[name] && n.arguments?.[0]) return walk(n.arguments[0], ts.isArrayLiteralExpression(bare(n.arguments[0])) ? [ARRAYS[name]] : [])
      return steps.add({ what: 'call', name, ...operands(n.arguments ?? []), ...place(n) })
    }
    if (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) {
      const op = ts.tokenToString(n.operator)!
      if (op === '++' || op === '--') {
        const name = path(n.operand)
        const one = steps.add({ what: 'number', name: '', value: 1, ...place(n) })
        return steps.add({ what: 'op', name: op[0]!, to: [...stored(n.operand), ...to], args: [-1, steps.list.length - 1], inside: [[name], one], spare: true, ...place(n) })
      }
      if (op === '-' && !isText(n)) return steps.add({ what: 'op', name: 'negative', to, ...operands([n.operand]), ...place(n) })
      if (op === '~') {
        const inner = bare(n.operand)
        if (ts.isPrefixUnaryExpression(inner) && inner.operator === ts.SyntaxKind.TildeToken) return walk(inner.operand, ['i32', ...to])
        return steps.add({ what: 'op', name: '~', to: ['i32', ...to], signless: signless(n), ...operands([n.operand]), ...place(n) })
      }
      return walk(n.operand, op === '+' ? to : [])
    }
    if (ts.isBinaryExpression(n)) {
      const op = ts.tokenToString(n.operatorToken.kind)!
      if (op === '=') return assign(n, n.left, () => walk(n.right, stored(n.left)))
      if (op === ',') {
        walk(n.left, [])
        return walk(n.right, to)
      }
      if (/^([-+*/%&|^]|\*\*|<<|>>|>>>)=$/.test(op)) {
        if (isText(n.left)) return walk(n.right, [])
        const plain = op.slice(0, -1)
        const converted = conversion(plain, n.right, n.left)
        const old = (chain: Type[]): string[] => (frame.bound.has(symbolOf(n.left)!) ? walk(n.left, chain) : steps.add({ what: 'value', name: path(n.left), to: chain, ...place(n.left) }))
        return assign(n, n.left, () => (converted ? old([converted[1], ...stored(n.left)]) : operation(n, plain, () => old([]), n.right, stored(n.left))))
      }
      if (/^([-+*/%&|^]|<<|>>|>>>)$/.test(op)) {
        if (isText(n)) return operands([n.left, n.right]).inside.flat()
        const converted = conversion(op, n.right, n.left)
        return converted ? walk(converted[0], [converted[1], ...to]) : operation(n, op, () => walk(n.left, []), n.right, to)
      }
      if (op === '**' && !isText(n)) return steps.add({ what: 'op', name: 'pow', to, foreign: true, ...operands([n.left, n.right]), ...place(n) })
      if (op === '??' || op === '||') {
        const names = [...walk(n.left, to), ...walk(n.right, to)]
        steps.oneOfSeveral()
        return names
      }
      return operands([n.left, n.right]).inside.flat()
    }
    if (ts.isArrayLiteralExpression(n)) return operands(n.elements, to).inside.flat()
    if (ts.isConditionalExpression(n)) {
      const names = [...walk(n.condition, []), ...walk(n.whenTrue, to), ...walk(n.whenFalse, to)]
      steps.oneOfSeveral()
      return names
    }
    if (ts.isReturnStatement(n)) {
      if (!n.expression) return []
      const into = returns.at(-1)
      if (into && ++into.count) return (into.names = walk(n.expression, into.to))
      return steps.add({ what: 'return', name: 'return', ...operands([n.expression]), ...place(n) })
    }
    if (ts.isVariableDeclaration(n) || ts.isPropertyDeclaration(n) || ts.isPropertyAssignment(n) || ts.isParameter(n))
      return n.initializer ? steps.add({ what: 'set', name: n.name.getText(), ...operands([n.initializer]), ...place(n) }) : []
    if (ts.isForStatement(n)) {
      if (n.initializer) walk(n.initializer, [])
      if (n.condition) walk(n.condition, [])
      steps.index++
      if (n.incrementor) walk(n.incrementor, [])
      steps.index--
      return walk(n.statement, [])
    }
    if (ts.isFunctionLike(n)) {
      const inner = (n as ts.FunctionLikeDeclaration).body
      returns.push({ to: [], names: [], count: 0 })
      if (inner) walk(inner, [])
      returns.pop()
      return []
    }
    n.forEachChild(c => void walk(c, []))
    return []
  }

  for (const n of body) {
    if (ts.isExpression(n)) steps.add({ what: 'return', name: 'return', ...operands([n]), ...place(n) })
    else walk(n, [])
  }
  return steps.list
}
