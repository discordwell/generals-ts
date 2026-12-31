/** What a function does with all that it calls, and where it looks again at what it may have changed. */
import ts from 'typescript'
import { type Call, type Func, type Place, type Root, ROOTS } from './calls.ts'
import type { Kind } from './program.ts'

const R = Object.fromEntries(ROOTS.map((r, i) => [r, i])) as Record<Root, number>

/** Fields that count here: of units, players, teams, groups and the world. All of the client is one field, and so is what a coordinate or a list holds. */
export class Fields {
  readonly names: string[] = ['what is seen and heard', 'its own content']
  readonly kinds: Kind[] = ['client', 'value']
  readonly of: Int32Array
  constructor(names: string[], kinds: Kind[]) {
    this.of = new Int32Array(names.length)
    names.forEach((name, i) => {
      const kind = kinds[i]!
      if (kind === 'template') this.of[i] = -1
      else if (kind === 'client') this.of[i] = 0
      else if (kind === 'value') this.of[i] = 1
      else { this.of[i] = this.names.length; this.names.push(name); this.kinds.push(kind) }
    })
  }
  get words(): number { return (this.names.length + 31) >> 5 }
}

export class Effects {
  readonly fields: Fields
  readonly funcs: Func[]
  /** For each function: for reading and writing, for each root, a row of bits. */
  readonly all: Uint32Array[]
  /** The same as far as three calls reach. */
  readonly near: Uint32Array[]
  private readonly w: number
  constructor(funcs: Func[], fields: Fields) {
    this.fields = fields
    this.funcs = funcs
    this.w = fields.words
    const direct = funcs.map(f => {
      const e = new Uint32Array(this.w * 2 * ROOTS.length)
      for (const t of f.touches) {
        const field = fields.of[t.field]!
        if (field >= 0) this.set(e, t.write ? 1 : 0, t.place.root, field)
      }
      return e
    })
    this.near = direct.map(e => e.slice())
    for (let round = 0; round < 3; round++) {
      const before = this.near.map(e => e.slice())
      for (const f of funcs) for (const c of f.calls) for (const g of c.to) this.pour(before[g.id]!, c, this.near[f.id]!)
    }
    this.all = this.near.map(e => e.slice())
    for (let changed = true; changed;) {
      changed = false
      for (let i = funcs.length - 1; i >= 0; i--) for (const c of funcs[i]!.calls) for (const g of c.to) if (this.pour(this.all[g.id]!, c, this.all[i]!)) changed = true
    }
  }

  private row(rw: number, root: Root): number { return (rw * ROOTS.length + R[root]) * this.w }
  private set(e: Uint32Array, rw: number, root: Root, field: number): void { e[this.row(rw, root) + (field >> 5)]! |= 1 << (field & 31) }

  /** Adds what a callee does to what its caller does, with the caller's names for whose state it is. */
  private pour(from: Uint32Array, c: Call, to: Uint32Array): boolean {
    let changed = false
    for (let rw = 0; rw < 2; rw++) for (const root of ROOTS) {
      const place: Place | null = root === 'this' ? c.self : root[0] === 'p' ? c.args[Number(root[1])] ?? null : { root, kind: 'value', via: -1 }
      const a = this.row(rw, root), name: Root = place?.root ?? 'other', b = this.row(rw, name)
      for (let i = 0; i < this.w; i++) {
        let bits = from[a + i]!
        if (i === 0 && bits & 2) {
          bits &= ~2
          // A coordinate that changes is a field that changes.
          const via = place && place.via >= 0 ? this.fields.of[place.via]! : place && (place.root === 'this' || place.root[0] === 'p') ? 1 : -1
          if (via >= 0) { const at = b + (via >> 5), bit = 1 << (via & 31); if (!(to[at]! & bit)) { to[at]! |= bit; changed = true } }
        }
        const more = bits & ~to[b + i]!
        if (more) { to[b + i]! |= more; changed = true }
      }
    }
    return changed
  }

  /** What one call does, with the caller's names. */
  ofCall(c: Call, near = false): Uint32Array {
    const e = new Uint32Array(this.w * 2 * ROOTS.length)
    for (const g of c.to) this.pour((near ? this.near : this.all)[g.id]!, c, e)
    return e
  }
  has(e: Uint32Array, rw: 0 | 1, roots: readonly Root[], except: readonly number[] = []): boolean {
    for (const root of roots) for (let i = 0, a = this.row(rw, root); i < this.w; i++) if (e[a + i]! & ~(i === 0 ? except.reduce((m, f) => m | 1 << f, 0) : 0)) return true
    return false
  }
  list(e: Uint32Array, rw: 0 | 1, roots: readonly Root[]): number[] {
    const found = new Set<number>()
    for (const root of roots) for (let i = 0, a = this.row(rw, root); i < this.w; i++) for (let bits = e[a + i]!; bits; bits &= bits - 1) found.add(i * 32 + 31 - Math.clz32(bits & -bits))
    return [...found].sort((x, y) => x - y)
  }
  /** Fields that the first writes and the second reads. */
  both(written: Uint32Array, writers: readonly Root[], read: Uint32Array, readers: readonly Root[]): number[] {
    const found: number[] = []
    for (let i = 0; i < this.w; i++) {
      let a = 0, b = 0
      for (const r of writers) a |= written[this.row(1, r) + i]!
      for (const r of readers) b |= read[this.row(0, r) + i]!
      for (let bits = a & b & (i === 0 ? ~3 : ~0); bits; bits &= bits - 1) found.push(i * 32 + 31 - Math.clz32(bits & -bits))
    }
    return found
  }
  one(place: Place, field: number, write: boolean): Uint32Array {
    const e = new Uint32Array(this.w * 2 * ROOTS.length)
    if (this.fields.of[field]! >= 0) this.set(e, write ? 1 : 0, place.root, this.fields.of[field]!)
    return e
  }
}

export const FOREIGN: readonly Root[] = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'other', 'shared']

/**
 * A place where something is done to others, and one behind it that reads what may be different now. `self`: it is the unit's own state that is read.
 * `near` are the fields that the deed writes within three calls. When there are none, and little is read, they are those that it writes at any depth, and `deep` says so.
 */
export interface Again { func: Func; deed: string; deedLine: number; asks: string; asksLine: number; near: string[]; far: number; self: boolean; deep: boolean }

interface Deed { name: string; line: number; near: Uint32Array; all: Uint32Array }

/** Follows the statements of a function, each branch and each loop, and lists what is read behind a deed. */
export function readsAgain(f: Func, effects: Effects): Again[] {
  const calls = new Map<ts.Node, Call[]>(), touches = new Map<ts.Node, typeof f.touches>()
  for (const c of f.calls) calls.set(c.node, [...calls.get(c.node) ?? [], c])
  for (const t of f.touches) touches.set(t.node, [...touches.get(t.node) ?? [], t])
  const line = (n: ts.Node): number => n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1
  const deeds: Deed[] = [], deedOf = new Map<Call | object, number>(), found = new Map<string, Again>()
  const kept = new Map<Call, [Uint32Array, Uint32Array]>()
  const ofCall = (c: Call): [Uint32Array, Uint32Array] => { let e = kept.get(c); if (!e) kept.set(c, e = [effects.ofCall(c, true), effects.ofCall(c)]); return e }
  type Done = Set<number>
  let breaks: Done[] | null = null, continues: Done[] | null = null
  const ask = (n: ts.Node, name: string, read: Uint32Array, done: Done): void => {
    for (const d of done) for (const self of [false, true]) {
      const readers: Root[] = self ? ['this'] : [...FOREIGN]
      const writers: readonly Root[] = self ? ['other', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5'] : FOREIGN
      const deed = deeds[d]!, far = effects.both(deed.all, writers, read, readers)
      if (!far.length) continue
      let near = effects.both(deed.near, writers, read, readers)
      const deep = near.length === 0 && effects.list(read, 0, readers).length <= 6
      if (deep) near = far
      const key = `${d} ${line(n)} ${name} ${self}`
      if (!found.has(key)) found.set(key, { func: f, deed: deed.name, deedLine: deed.line, asks: name, asksLine: line(n), near: near.map(i => effects.fields.names[i]!), far: far.length, self, deep })
    }
  }
  const deed = (key: object, name: string, n: ts.Node, near: Uint32Array, all: Uint32Array, done: Done): Done => {
    let i = deedOf.get(key)
    if (i === undefined) { deedOf.set(key, i = deeds.length); deeds.push({ name, line: line(n), near, all }) }
    return done.has(i) ? done : new Set(done).add(i)
  }
  const atoms = (n: ts.Node, done: Done): Done => {
    for (const t of touches.get(n) ?? []) {
      if (effects.fields.of[t.field]! < 2) continue
      const e = effects.one(t.place, t.field, t.write)
      if (!t.write) ask(n, n.getText().slice(0, 60), e, done)
      else if (FOREIGN.includes(t.place.root)) done = deed(t, `${n.getText().slice(0, 60)} =`, n, e, e, done)
    }
    for (const c of calls.get(n) ?? []) {
      const [near, all] = ofCall(c)
      const does = effects.has(all, 1, FOREIGN, [0, 1])
      if (!does || !effects.has(near, 1, FOREIGN, [0, 1])) ask(n, c.name, all, done)
      if (does) done = deed(c, c.name, n, near, all, done)
    }
    return done
  }
  const union = (...sets: (Done | null)[]): Done | null => { const real = sets.filter(s => s !== null); return real.length ? new Set(real.flatMap(s => [...s])) : null }
  const walk = (n: ts.Node | undefined, done: Done | null): Done | null => {
    if (!n || !done) return done
    if (ts.isIfStatement(n) || ts.isConditionalExpression(n)) {
      const [test, yes, no] = ts.isIfStatement(n) ? [n.expression, n.thenStatement, n.elseStatement] : [n.condition, n.whenTrue, n.whenFalse]
      const d = walk(test, done)
      return union(walk(yes, d), walk(no, d))
    }
    if (ts.isIterationStatement(n, false)) {
      const [b, c] = [breaks, continues], ends: Done[] = [], again: Done[] = []
      breaks = ends; continues = again
      let d: Done | null = done
      if (ts.isForStatement(n)) d = walk(n.initializer, d)
      if (ts.isForOfStatement(n) || ts.isForInStatement(n)) d = walk(n.expression, d)
      let out: Done | null = d
      for (let round = 0; round < 2; round++) {
        let at = d
        if (ts.isForStatement(n)) at = walk(n.condition, at)
        if (ts.isWhileStatement(n)) at = walk(n.expression, at)
        out = union(out, at)
        at = union(walk(n.statement, at), ...again)
        if (ts.isForStatement(n)) at = walk(n.incrementor, at)
        if (ts.isDoStatement(n)) at = walk(n.expression, at)
        out = union(out, at)
        d = union(d, at)
      }
      breaks = b; continues = c
      return union(out, ...ends)
    }
    if (ts.isSwitchStatement(n)) {
      const b = breaks, ends: Done[] = []
      breaks = ends
      const d = walk(n.expression, done)
      let at: Done | null = null
      for (const clause of n.caseBlock.clauses) { at = union(at, d); for (const s of clause.statements) at = walk(s, at) }
      breaks = b
      return union(at, n.caseBlock.clauses.some(ts.isDefaultClause) ? null : d, ...ends)
    }
    if (ts.isReturnStatement(n) || ts.isThrowStatement(n)) { walk(n.expression, done); return null }
    if (ts.isBreakStatement(n)) { breaks?.push(done); return null }
    if (ts.isContinueStatement(n)) { continues?.push(done); return null }
    if (ts.isTryStatement(n)) return walk(n.finallyBlock, union(walk(n.tryBlock, done), n.catchClause ? walk(n.catchClause, done) : null) ?? done)
    // The right side of an assignment comes before the field is written.
    let d: Done | null = done
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      d = walk(n.right, d)
      return walk(n.left, d)
    }
    if (ts.isFunctionLike(n) && n !== f.node) { ts.forEachChild(n, child => { walk(child, d) }); return d }
    ts.forEachChild(n, child => { d = walk(child, d) })
    return d && atoms(n, d)
  }
  walk((f.node as { body?: ts.Node }).body, new Set())
  return [...found.values()]
}
