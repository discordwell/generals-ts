/**
 * Every function of the engine with what it reads, writes and calls, and whose state that is: its own unit's (`this`), that of an argument, of another unit, or one that many share.
 * Two rules keep it simple: a variable stands for all that is ever put into it, and of a container only that it is read or changed is known.
 */
import { basename } from 'node:path'
import ts from 'typescript'
import { ancestors, type Class, classOf, heirs, type Kind, lineOf, type load } from './program.ts'

/** `this`, the arguments 0 to 5, another unit, something that has just been made, and what many share. */
export type Root = 'this' | 'p0' | 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'other' | 'new' | 'shared'
export const ROOTS: Root[] = ['this', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'other', 'new', 'shared']
/** What an expression stands for: whose it is, and for a coordinate or a list the field that holds it. */
export interface Place { root: Root; kind: Kind; via: number }

/** `site` is the place in the text; `answer` says that somebody looks at what comes back. */
export interface Call { to: Func[]; name: string; node: ts.Node; site: number; self: Place | null; args: (Place | null)[]; answer: boolean; own: boolean }
export interface Touch { node: ts.Node; place: Place; field: number; write: boolean }
export interface Func { id: number; name: string; file: string; line: number; lines: number; cls: Class | null; node: ts.FunctionLikeDeclaration; calls: Call[]; touches: Touch[]; draws: number }

const BACK = new Set(['getObject', 'm_object', 'getMachineOwner', 'getOwner', 'm_owner', 'm_parent', 'friend_getObject', 'asObjectMeth', 'm_obj', 'asObject'])
const CHANGES = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'set', 'add', 'delete', 'clear', 'copyWithin'])
const DRAWS = /^(GameLogicRandomValue|GetGameLogicRandomValue)/

export function readCalls({ checker, sources, classes }: ReturnType<typeof load>): { funcs: Func[]; fields: string[]; fieldKinds: Kind[]; entry: Map<ts.Node, Func> } {
  const fields: string[] = [], fieldKinds: Kind[] = [], fieldIds = new Map<string, number>()
  const fieldId = (cls: string, name: string, kind: Kind): number => {
    const key = `${cls}.${name}`
    let id = fieldIds.get(key)
    if (id === undefined) { fieldIds.set(key, id = fields.length); fields.push(key); fieldKinds.push(kind) }
    return id
  }
  const funcs: Func[] = [], entry = new Map<ts.Node, Func>()
  const isFunc = (n: ts.Node): n is ts.FunctionLikeDeclaration => (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isAccessor(n)) && !!n.body
    || (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && !inside(n)
  /** Whether a function stands in another one: it then counts as a part of it. */
  function inside(n: ts.Node): boolean {
    for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p) && 'body' in p && p.body) return true
    return false
  }
  const classAt = (n: ts.Node): Class | null => { for (let p = n.parent; p; p = p.parent) if (ts.isClassDeclaration(p)) return classes.get(p) ?? null; return null }
  const nameOf = (n: ts.FunctionLikeDeclaration): string => ts.isConstructorDeclaration(n) ? 'constructor' : n.name && !ts.isComputedPropertyName(n.name) ? n.name.getText()
    : ts.isVariableDeclaration(n.parent) || ts.isPropertyDeclaration(n.parent) || ts.isPropertyAssignment(n.parent) ? n.parent.name.getText() : `at ${lineOf(n)}`
  for (const s of sources) {
    const visit = (n: ts.Node): void => {
      if (ts.isNewExpression(n)) { const c = classOf(checker.getTypeAtLocation(n), classes); if (c) c.made = true }
      if (isFunc(n)) {
        const cls = classAt(n), last = s.getLineAndCharacterOfPosition(n.end).line + 1, line = lineOf(n)
        const f: Func = { id: funcs.length, name: cls ? `${cls.name}.${nameOf(n)}` : nameOf(n), file: basename(s.fileName), line, lines: last - line + 1, cls, node: n, calls: [], touches: [], draws: 0 }
        funcs.push(f)
        entry.set(n, f)
      }
      ts.forEachChild(n, visit)
    }
    visit(s)
  }

  const isUsed = (c: Class): boolean => c.made || c.kind === 'client'
  const member = (c: Class, name: string, isStatic: boolean): Func | null => {
    for (const m of c.node.members) if (m.name && m.name.getText() === name && isFunc(m) && !!(ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static) === isStatic) return entry.get(m) ?? null
    return null
  }
  /** The body that a call on an object of this class runs. */
  const found = (c: Class, name: string): Func | null => { for (const a of ancestors(c)) { const f = member(a, name, false); if (f) return f } return null }
  const cache = new Map<string, Func[]>()
  const bodies = (c: Class, name: string): Func[] => {
    const key = `${c.file}:${c.line}.${name}`
    let known = cache.get(key)
    if (!known) cache.set(key, known = [...new Set(heirs(c).filter(isUsed).map(h => found(h, name)).filter(f => f !== null))])
    return known
  }
  const constructorsOf = (c: Class): Func[] => { for (const a of ancestors(c)) for (const m of a.node.members) if (ts.isConstructorDeclaration(m) && m.body) return [entry.get(m)!]; return [] }

  for (const f of funcs) {
    const parameters = f.node.parameters, places = new Map<ts.Symbol, Place | null>()
    const put = new Map<ts.Symbol, ts.Expression[]>()
    const collect = (n: ts.Node): void => {
      const into = (name: ts.Node, value: ts.Expression): void => {
        const symbol = ts.isIdentifier(name) && checker.getSymbolAtLocation(name)
        if (symbol) put.set(symbol, [...put.get(symbol) ?? [], value])
      }
      if (ts.isVariableDeclaration(n)) {
        if (n.initializer) into(n.name, n.initializer)
        else if (ts.isVariableDeclarationList(n.parent) && ts.isForOfStatement(n.parent.parent)) into(n.name, n.parent.parent.expression)
      } else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) into(n.left, n.right)
      ts.forEachChild(n, collect)
    }
    collect(f.node)

    const kindOf = (n: ts.Node): { kind: Kind; cls: Class | null } => { const cls = classOf(checker.getNonNullableType(checker.getTypeAtLocation(n)), classes); return { kind: cls?.kind ?? 'value', cls } }
    /** The class of what is in a list. */
    const kindIn = (n: ts.Node): { kind: Kind; cls: Class | null } => {
      const own = kindOf(n)
      if (own.cls) return own
      const type = checker.getNonNullableType(checker.getTypeAtLocation(n))
      const inner = checker.getIndexTypeOfType(type, ts.IndexKind.Number) ?? (checker.isArrayType(type) || type.flags & ts.TypeFlags.Object ? checker.getTypeArguments(type as ts.TypeReference).at(-1) : undefined)
      const cls = inner ? classOf(checker.getNonNullableType(inner), classes) : null
      return { kind: cls?.kind ?? 'value', cls }
    }
    const step = (base: Place, to: { kind: Kind; cls: Class | null }, name: string, field: number): Place => {
      const { kind, cls } = to
      if (kind === 'value') return { root: base.root, kind: base.kind, via: base.via >= 0 ? base.via : field }
      if (base.root === 'new') return { root: 'new', kind, via: -1 }
      if (kind === 'unit') {
        const isObject = cls?.name === 'Object' || cls?.name === 'Thing'
        if (base.kind === 'unit' && (!isObject || BACK.has(name))) return { root: base.root, kind, via: -1 }
        return { root: base.kind === 'value' && base.root !== 'shared' && BACK.has(name) ? base.root : 'other', kind, via: -1 }
      }
      return { root: base.kind === kind ? base.root : 'shared', kind, via: -1 }
    }
    const join = (a: Place | null, b: Place | null): Place | null => {
      if (!a || !b) return a ?? b
      const rank: Root[] = ['other', 'shared', 'new', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'this']
      return rank.indexOf(a.root) <= rank.indexOf(b.root) ? a : b
    }
    const variable = (symbol: ts.Symbol): Place | null => {
      const known = places.get(symbol)
      if (known !== undefined) return known
      places.set(symbol, null)
      let place: Place | null = null
      const d = symbol.valueDeclaration
      if (d && ts.isParameter(d)) {
        const i = parameters.indexOf(d), kind = kindIn(d).kind
        place = i >= 0 && i < 6 ? { root: `p${i}` as Root, kind, via: -1 } : { root: kind === 'unit' ? 'other' : kind === 'value' ? 'new' : 'shared', kind, via: -1 }
      } else if (d && !put.has(symbol)) {
        const kind = kindIn(d).kind
        place = { root: kind === 'unit' ? 'other' : kind === 'value' ? 'new' : 'shared', kind, via: -1 }
      }
      for (const e of put.get(symbol) ?? []) place = join(place, placeOf(e))
      places.set(symbol, place)
      return place
    }
    const isOfNumber = (n: ts.Node): boolean => !!(checker.getTypeAtLocation(n).flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.StringLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.Null | ts.TypeFlags.Undefined))
    function placeOf(e: ts.Expression): Place | null {
      if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) return placeOf(e.expression)
      if (e.kind === ts.SyntaxKind.ThisKeyword) return { root: 'this', kind: f.cls?.kind ?? 'value', via: -1 }
      if (e.kind === ts.SyntaxKind.SuperKeyword) return { root: 'this', kind: f.cls?.kind ?? 'value', via: -1 }
      if (ts.isIdentifier(e)) {
        const symbol = checker.getSymbolAtLocation(e)
        if (!symbol) return null
        const d = symbol.valueDeclaration
        if (d && (ts.isParameter(d) || ts.isVariableDeclaration(d)) && within(d, f.node)) return variable(symbol)
        const kind = kindIn(e).kind
        return { root: kind === 'unit' ? 'other' : 'shared', kind, via: -1 }
      }
      if (ts.isConditionalExpression(e)) return join(placeOf(e.whenTrue), placeOf(e.whenFalse))
      if (ts.isBinaryExpression(e)) return [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionEqualsToken].includes(e.operatorToken.kind) ? join(placeOf(e.left), placeOf(e.right))
        : [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.EqualsToken, ts.SyntaxKind.CommaToken].includes(e.operatorToken.kind) ? placeOf(e.right) : null
      if (ts.isNewExpression(e)) return { root: 'new', kind: kindOf(e).kind, via: -1 }
      if (ts.isElementAccessExpression(e)) {
        const base = placeOf(e.expression)
        return base && step(base, kindOf(e), '', -1)
      }
      if (ts.isPropertyAccessExpression(e)) {
        const to = kindIn(e)
        if (ts.isIdentifier(e.expression) && e.expression.text === 'G') return { root: to.kind === 'unit' ? 'other' : 'shared', kind: to.kind, via: -1 }
        const base = placeOf(e.expression)
        return base && step(base, to, e.name.text, fieldOf(e))
      }
      if (ts.isCallExpression(e)) {
        if (isOfNumber(e)) return null
        const to = kindIn(e), callee = e.expression
        if (/^(newObject|friend_createObject|newDrawable)$/.test(ts.isPropertyAccessExpression(callee) ? callee.name.text : '')) return { root: 'new', kind: to.kind, via: -1 }
        if (ts.isPropertyAccessExpression(callee)) {
          const base = placeOf(callee.expression)
          return base && step(base, to, callee.name.text, -1)
        }
        // A free function gives something of its first argument, as AsObject does, or something of its own.
        const first = e.arguments[0] && placeOf(e.arguments[0])
        return first && to.kind === first.kind ? first : { root: to.kind === 'unit' ? 'other' : to.kind === 'value' ? 'new' : 'shared', kind: to.kind, via: -1 }
      }
      return null
    }
    function fieldOf(e: ts.PropertyAccessExpression): number {
      const symbol = checker.getSymbolAtLocation(e.name), d = symbol?.valueDeclaration
      if (!d || !(ts.isPropertyDeclaration(d) || ts.isParameter(d)) || !ts.isClassDeclaration(d.parent)) return -1
      if (ts.getCombinedModifierFlags(d) & ts.ModifierFlags.Static) return -1
      const c = classes.get(d.parent)
      return c ? fieldId(c.name, d.name.getText(), c.kind) : -1
    }
    const isWritten = (e: ts.Node): 'no' | 'yes' | 'both' => {
      let at = e
      while (ts.isParenthesizedExpression(at.parent) || ts.isNonNullExpression(at.parent) || ts.isAsExpression(at.parent)) at = at.parent
      const p = at.parent
      if (ts.isBinaryExpression(p) && p.left === at) {
        if (p.operatorToken.kind === ts.SyntaxKind.EqualsToken) return 'yes'
        if (p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment) return 'both'
      }
      if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)) return 'both'
      if (ts.isElementAccessExpression(p) && p.expression === at) return isWritten(p)
      if (ts.isPropertyAccessExpression(p) && p.expression === at) {
        if (p.name.text === 'length') return isWritten(p) === 'no' ? 'no' : 'both'
        if (ts.isCallExpression(p.parent) && p.parent.expression === p && CHANGES.has(p.name.text) && !kindOf(at).cls) return 'both'
        // A coordinate of a field: the field changes.
        if (kindOf(at).cls?.kind === 'value' && fieldOf(p) >= 0 && fieldKinds[fieldOf(p)] === 'value') return isWritten(p)
      }
      return 'no'
    }
    const touch = (node: ts.Node, place: Place, field: number, write: boolean): void => { f.touches.push({ node, place, field, write }) }
    const call = (node: ts.Node, name: string, to: Func[], self: Place | null, args: (Place | null)[], own: boolean): void => {
      const p = node.parent
      f.calls.push({ to, name, node, site: node.getStart(), self, args, answer: !(ts.isExpressionStatement(p) || ts.isVoidExpression(p)), own })
    }
    const visit = (n: ts.Node): void => {
      if (n !== f.node && entry.has(n)) return // a class in a function, or a function of an object literal outside
      if (ts.isPropertyAccessExpression(n)) {
        const field = fieldOf(n)
        if (field >= 0) {
          const base = placeOf(n.expression)
          if (base) {
            const how = isWritten(n), via = fieldKinds[field] === 'value' && base.via >= 0 ? base.via : field
            const place = { root: base.root, kind: base.kind, via: -1 }
            if (how !== 'yes') touch(n, place, via, false)
            if (how !== 'no') touch(n, place, via, true)
          }
        } else {
          const symbol = checker.getSymbolAtLocation(n.name)
          for (const d of symbol?.declarations ?? []) if (ts.isAccessor(d) && ts.isClassDeclaration(d.parent)) {
            const wanted = isWritten(n) === 'yes' ? ts.isSetAccessor : ts.isGetAccessor
            if (wanted(d) && entry.has(d)) call(n, entry.get(d)!.name, [entry.get(d)!], placeOf(n.expression), [], n.expression.kind === ts.SyntaxKind.ThisKeyword)
          }
        }
      }
      if (ts.isCallExpression(n)) {
        let callee: ts.Expression = n.expression, args = n.arguments as readonly ts.Expression[]
        while (ts.isNonNullExpression(callee) || ts.isParenthesizedExpression(callee)) callee = callee.expression
        let self: Place | null = null, to: Func[] = [], own = false, owner = ''
        if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'call' && ts.isPropertyAccessExpression(callee.expression)) {
          const d = checker.getSymbolAtLocation(callee.expression.name)?.valueDeclaration
          if (d && entry.has(d)) { to = [entry.get(d)!]; self = args[0] ? placeOf(args[0]) : null; args = args.slice(1); own = true }
        } else if (ts.isPropertyAccessExpression(callee)) {
          const symbol = checker.getSymbolAtLocation(callee.name), d = symbol?.valueDeclaration
          self = placeOf(callee.expression)
          own = callee.expression.kind === ts.SyntaxKind.ThisKeyword || callee.expression.kind === ts.SyntaxKind.SuperKeyword
          if (callee.expression.kind === ts.SyntaxKind.SuperKeyword || d && ts.getCombinedModifierFlags(d as ts.Declaration) & ts.ModifierFlags.Static) { if (d && entry.has(d)) to = [entry.get(d)!] }
          else {
            const { cls } = kindOf(callee.expression)
            owner = cls ? `${cls.name}.` : ''
            if (cls) to = bodies(cls, callee.name.text)
            if (!to.length && d && entry.has(d)) to = [entry.get(d)!]
            if (!to.length && cls?.kind === 'value' && cls.name === 'Ref') self = null
          }
        } else if (ts.isIdentifier(callee)) {
          let symbol = checker.getSymbolAtLocation(callee)
          if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
          const d = symbol?.valueDeclaration
          if (d && DRAWS.test(callee.text)) f.draws++
          if (d && entry.has(d)) to = [entry.get(d)!]
          else if (d && ts.isVariableDeclaration(d) && d.initializer && entry.has(d.initializer)) to = [entry.get(d.initializer)!]
        } else if (callee.kind === ts.SyntaxKind.SuperKeyword && f.cls?.bases[0]) {
          to = constructorsOf(f.cls.bases[0])
          self = { root: 'this', kind: f.cls.kind, via: -1 }
          own = true
        }
        if (to.length) call(n, owner ? owner + (callee as ts.PropertyAccessExpression).name.text : to[0]!.name, to, self, args.slice(0, 6).map(a => placeOf(a)), own)
      }
      if (ts.isNewExpression(n)) {
        const c = classOf(checker.getTypeAtLocation(n), classes)
        if (c) call(n, `new ${c.name}`, constructorsOf(c), { root: 'new', kind: c.kind, via: -1 }, (n.arguments ?? []).slice(0, 6).map(a => placeOf(a)), false)
      }
      // A function that is handed on: whoever gets it calls it with units that nobody knows here.
      if ((ts.isIdentifier(n) || ts.isPropertyAccessExpression(n)) && !(ts.isCallExpression(n.parent) && n.parent.expression === n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !ts.isPropertyAccessExpression(n.parent)) {
        let symbol = checker.getSymbolAtLocation(ts.isIdentifier(n) ? n : n.name)
        if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
        const d = symbol?.valueDeclaration, g = d && (entry.get(d) ?? (ts.isVariableDeclaration(d) && d.initializer ? entry.get(d.initializer) : undefined))
        if (g && g !== f && d.parent !== n.parent) {
          const kinds = g.node.parameters.map(p => kindIn(p).kind)
          call(n, g.name, [g], null, kinds.slice(0, 6).map(kind => ({ root: kind === 'unit' ? 'other' : kind === 'value' ? 'new' : 'shared', kind, via: -1 } as Place)), false)
        }
      }
      ts.forEachChild(n, visit)
    }
    ts.forEachChild(f.node, visit)
  }
  return { funcs, fields, fieldKinds, entry }
}

const within = (n: ts.Node, outer: ts.Node): boolean => { for (let p: ts.Node = n; p; p = p.parent) if (p === outer) return true; return false }
