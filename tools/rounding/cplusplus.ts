/** Reads the C++ of the reference with clang, and gives the steps of its functions. See ../rounding.ts. */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, extname, join, relative, resolve } from 'node:path'
import { convert, DEEPEST, EXACT, LONGEST, maths, sameName, Steps, type Names, type Operand, type Step, type Type } from './steps.ts'

interface Loc { offset?: number; file?: string; line?: number; tokLen?: number; isMacroArgExpansion?: boolean; spellingLoc?: Loc; expansionLoc?: Loc }
interface CType { qualType: string; desugaredQualType?: string }
interface Node {
  id: string
  kind: string
  name?: string
  opcode?: string
  castKind?: string
  value?: string | number | boolean
  loc?: Loc
  range?: { begin: Loc; end: Loc }
  type?: CType
  ctorType?: CType
  computeLHSType?: CType
  computeResultType?: CType
  parentDeclContextId?: string
  previousDecl?: string
  referencedDecl?: Node
  referencedMemberDecl?: string
  anyInit?: Node
  isBitfield?: boolean
  inner?: Node[]
}

/** A function, a constant, or as 'fields' the values that a class gives its fields. */
export interface Cpp {
  /** The class, or ''. */
  owner: string
  name: string
  constant: boolean
  params: { id: string; type: string }[]
  /** What a function gives. */
  gives: Type
  body: Node[]
  /** The declaration, and the one before it. */
  ids: (string | undefined)[]
}

/** Filled from the casts out of an enum, since clang's tree does not say of a type that it is one. */
const ENUMS = new Set<string>()

function typeOf(t: CType | undefined): Type {
  const q = (t?.desugaredQualType ?? t?.qualType ?? '').replace(/\b(const|volatile)\b|&/g, '').trim()
  switch (q) {
    case 'float': case 'double': case 'bool': return q
    case 'long double': return 'double'
    case 'char': case 'signed char': return 'i8'
    case 'unsigned char': return 'u8'
    case 'short': return 'i16'
    case 'unsigned short': case 'char16_t': return 'u16'
    case 'int': case 'wchar_t': return 'i32'
    case 'unsigned int': return 'u32'
    case 'long': case 'unsigned long': case 'long long': case 'unsigned long long': return 'wide'
  }
  return ENUMS.has(q) ? 'enum' : 'other'
}

const isPointer = (t: CType | undefined): boolean => /[*\]]/.test(t?.desugaredQualType ?? t?.qualType ?? '')

const TRANSPARENT = new Set(['ParenExpr', 'ExprWithCleanups', 'MaterializeTemporaryExpr', 'CXXBindTemporaryExpr', 'ConstantExpr', 'SubstNonTypeTemplateParmExpr'])
const isCast = (n: Node): boolean => n.kind.endsWith('CastExpr')
const strip = (n: Node): Node => (n.inner?.[0] && (TRANSPARENT.has(n.kind) || (isCast(n) && /^(LValueToRValue|NoOp)$/.test(n.castKind!))) ? strip(n.inner[0]) : n)
const real = (n: Node): boolean => Boolean(n.kind) && !n.kind.endsWith('Attr') && n.kind !== 'FullComment'

/** The reference as it was built, with the options of each file. */
export class Reference {
  readonly root: string
  readonly recorded: string
  private readonly entries: { file: string; args: string[] }[]
  private readonly overlay = mkdtempSync(join(tmpdir(), 'rounding-'))
  private readonly texts = new Map<string, Buffer>()
  private mains = 0

  /** `folder` is the reference's own, or that of one of its builds. */
  constructor(folder: string) {
    const builds = existsSync(join(folder, 'build')) ? readdirSync(join(folder, 'build')).map(b => join(folder, 'build', b)) : []
    const build = [folder, join(folder, 'build'), ...builds].find(b => existsSync(join(b, 'compile_commands.json')))
    if (!build) throw new Error(`${folder} is not built: there is no compile_commands.json`)
    const cache = readFileSync(join(build, 'CMakeCache.txt'), 'utf8')
    const entry = (name: string): string => new RegExp(`^${name}:INTERNAL=(.*)$`, 'm').exec(cache)![1]!
    this.recorded = entry('CMAKE_HOME_DIRECTORY')
    this.root = resolve(build, relative(entry('CMAKE_CACHEFILE_DIR'), this.recorded))
    // The reference may have been built inside a container, under another path. clang gets to see it there.
    writeFileSync(join(this.overlay, 'map.yaml'), JSON.stringify({ version: 0, roots: [{ type: 'directory-remap', name: this.recorded, 'external-contents': this.root }], 'use-external-names': false }))
    const commands = JSON.parse(readFileSync(join(build, 'compile_commands.json'), 'utf8')) as { command: string; file: string }[]
    this.entries = commands.filter(c => !/RTS_GENERALS=1/.test(c.command) && !/\/(Tools|Tests|Benchmarks)\//.test(c.file)).map(c => ({ file: c.file, args: this.options(c.command) }))
  }

  close(): void {
    rmSync(this.overlay, { recursive: true })
  }

  private options(command: string): string[] {
    const words = [...command.matchAll(/(?:[^\s"'\\]|\\.|"(?:[^"\\]|\\.)*"|'[^']*')+/g)].map(m => m[0].replace(/\\(.)|["']/g, '$1'))
    const out = this.root === this.recorded ? [] : ['-ivfsoverlay', join(this.overlay, 'map.yaml')]
    for (let i = 1; i < words.length; i++) {
      const w = words[i]!
      if (w === '-o') i++
      else if (/^-(I|D|U|std=|isystem|include|f|m)/.test(w) && !/^-f(no-)?(lto|fat-lto|lifetime-dse)/.test(w)) out.push(w, ...(/^-(I|D|U|isystem|include)$/.test(w) ? [words[++i]!] : []))
    }
    return out
  }

  /** The C++ files that a translated file can come from: those of its name, or else the headers of its name. */
  sources(name: string): string[] {
    const found = (list: string[]): string[] => list.filter(f => basename(f, extname(f)).toLowerCase() === name.toLowerCase())
    const sources = found(this.entries.map(e => e.file))
    return [...new Set(sources.length ? sources : found(this.headers()))]
  }

  named(path: string): string | undefined {
    return [...this.entries.map(e => e.file), ...this.headers()].find(f => f.endsWith(`/${path}`))
  }

  private headers(): string[] {
    return ['Core/GameEngine', 'Core/Libraries', 'GeneralsMD/Code/GameEngine', 'GeneralsMD/Code/Libraries', 'Dependencies/Utility'].filter(top => existsSync(join(this.root, top)))
      .flatMap(top => (readdirSync(join(this.root, top), { recursive: true }) as string[]).filter(f => /\.(h|inl)$/i.test(f)).map(f => join(this.recorded, top, f)))
  }

  /** A piece of the C++ source. */
  text(file: string, from: number, to: number): string {
    let buffer = this.texts.get(file)
    if (!buffer) this.texts.set(file, (buffer = readFileSync(file.startsWith(`${this.recorded}/`) ? join(this.root, file.slice(this.recorded.length)) : file)))
    return buffer.toString('latin1', from, to)
  }

  /** Is this a file that only `read` has made? */
  made(file: string): boolean {
    return file.startsWith(this.overlay)
  }

  /** Reads one C++ file. `macros` are names that may be macros in it, with their parameters if they have some. */
  async read(file: string, macros: Map<string, string[]>): Promise<Unit> {
    // A header has the options of the C++ file that lies nearest.
    const near = (a: string): number => {
      let i = 0
      while (i < a.length && a[i] === file[i]) i++
      return i
    }
    const { args } = this.entries.find(e => e.file === file) ?? this.entries.reduce((a, b) => (near(b.file) > near(a.file) ? b : a))
    const main = join(this.overlay, `${this.mains++}.cpp`)
    writeFileSync(main, `${/\.cpp$/i.test(file) ? '' : '#if __has_include("PreRTS.h")\n#include "PreRTS.h"\n#endif\n'}#include "${file}"\n`
      + [...macros].map(([m, p]) => `#ifdef ${m}\nstatic ${p.length ? `auto rounding_${m}(${p.map(q => `float ${q}`).join(', ')}) { return ${m}(${p.join(', ')}); }` : `const auto rounding_${m} = ${m};`}\n#endif\n`).join(''))
    const clang = spawn('clang++', [...args, '-w', '-ferror-limit=0', '-fsyntax-only', '-Xclang', '-ast-dump=json', main])
    const failed = new Promise<never>((_, no) => clang.on('error', no))
    let errors = ''
    clang.stderr.on('data', d => (errors += d))
    const unit = new Unit(this)
    await Promise.race([failed, (async () => { for await (const chunk of clang.stdout) unit.push(chunk as Buffer) })()])
    if (!unit.seen || /fatal error/.test(errors)) throw new Error(`clang could not read ${file}:\n${errors.slice(0, 2000)}`)
    // clang is not the compiler of the reference. What it does not understand in the file itself would be missing without a word.
    const lines = errors.split('\n').filter(l => l.startsWith(`${file}:`) && l.includes('error: '))
    if (lines.length) console.log(`clang does not understand all of it:\n${lines.join('\n')}`)
    return unit
  }
}

/** A declaration as clang wrote it, with the place where the one before it ended. */
interface Raw { kind: string; name: string; id: string; parent: string; file: string; start: { file: string; line: number }; text: Buffer }

/** One C++ file with all that it includes. clang writes near a gigabyte about it. What is not the system's is kept, and parsed when somebody asks for its name. */
export class Unit {
  seen = false
  readonly raws: Raw[] = []
  private readonly reference: Reference
  private parts: Buffer[] = []
  private before: Buffer[] = []
  private file = ''
  private line = 0
  private readonly classes = new Map<string, string>()
  private readonly known = new Map<string, Cpp[]>()
  /** The parameters with a default value, by the declaration that gives it. */
  private readonly defaults = new Map<string, Node[]>()
  /** The width of each bit field. */
  private readonly bits = new Map<string, number>()
  /** What stands in a namespace or in `extern "C"`. */
  private readonly deeper: Cpp[] = []

  constructor(reference: Reference) {
    this.reference = reference
  }

  /** Each declaration of the file itself ends with a brace that stands four blanks in. */
  push(chunk: Buffer): void {
    const END = '\n    }'
    const last = this.parts.at(-1)
    if (last) {
      const tail = last.subarray(-END.length + 1)
      const at = Buffer.concat([tail, chunk.subarray(0, END.length - 1)]).indexOf(END)
      if (at >= 0) {
        const used = at + END.length - tail.length
        this.parts.push(chunk.subarray(0, used))
        this.finish()
        chunk = chunk.subarray(used)
      }
    }
    for (let at; (at = chunk.indexOf(END)) >= 0; chunk = chunk.subarray(at + END.length)) {
      this.parts.push(chunk.subarray(0, at + END.length))
      this.finish()
    }
    if (chunk.length) this.parts.push(chunk)
  }

  private finish(): void {
    const parts = this.parts
    this.parts = []
    this.seen = true
    let size = 0
    const head = Buffer.concat(parts.slice(0, parts.findIndex(p => (size += p.length) > 8192) + 1 || undefined)).toString('latin1', 0, 8192)
    const word = (key: string): string => new RegExp(`\\n {6}"${key}": "([^"]*)"`).exec(head)?.[1] ?? ''
    const [kind, name, id] = [word('kind'), word('name'), word('id')]
    // clang names a file or a line only where it differs from the one before, which may stand in the declaration before.
    const named = /"offset": \d+,\s*"file": "([^"\n]*)"/.exec(head.slice(0, head.indexOf('"range"')))?.[1]
    const start = { file: named ?? this.lastFile(), line: this.line }
    this.before = parts
    this.file = start.file
    const end = parts.at(-1)!
    const at = end.lastIndexOf('"line": ')
    if (at >= 0) this.line = parseInt(end.toString('latin1', at + 8, at + 18))
    if (/^(\/usr|<)/.test(start.file)) return
    if (/Record|ClassTemplate/.test(kind)) this.classes.set(id, name)
    if (!/^(Function|CXX|Class|Var|Namespace|LinkageSpec)/.test(kind)) return
    const raw = { kind, name, id, parent: word('parentDeclContextId'), file: start.file, start, text: Buffer.concat(parts) }
    if (/^(Namespace|LinkageSpec)/.test(kind)) this.parse(raw, this.deeper)
    else this.raws.push(raw)
  }

  /** The last file that the declaration before this one names, or else the one it began in. `"includedFrom": {"file": ...}` is something else. */
  private lastFile(): string {
    for (let i = this.before.length - 1; i >= 0; i--) {
      const next = this.before[i + 1]
      const part = next ? Buffer.concat([this.before[i]!, next.subarray(0, 512)]) : this.before[i]!
      for (let at = part.length; (at = part.lastIndexOf('"file": "', at - 1)) > 0; ) {
        let k = at - 1
        while (part[k] === 32 || part[k] === 10) k--
        if (part[k] === 44 && part.indexOf('"', at + 9) > 0) return part.toString('latin1', at + 9, part.indexOf('"', at + 9))
      }
    }
    return this.file
  }

  private parse(raw: Raw, out: Cpp[]): void {
    const place = { ...raw.start }
    const node = JSON.parse(raw.text.toString('latin1', raw.text.indexOf('\n    {'))) as Node
    // Every place is written in the order of the text, also those outside `inner`.
    const locate = (n: Node & Loc): void => {
      if (n.offset !== undefined) {
        n.file = place.file = n.file ?? place.file
        n.line = place.line = n.line ?? place.line
        return
      }
      if (n.kind === 'ImplicitCastExpr' && n.castKind === 'IntegralCast') {
        const q = (n.inner![0]!.type?.desugaredQualType ?? n.inner![0]!.type?.qualType ?? '').replace(/\bconst\b/, '').trim()
        if (/^[A-Z_][\w:]*$/.test(q)) ENUMS.add(q)
      }
      for (const v of Object.values(n)) if (typeof v === 'object' && v !== null) locate(v as Node)
    }
    locate(node)
    this.collect(node, '', out)
  }

  private collect(n: Node, owner: string, out: Cpp[]): void {
    const inner = (n.inner ?? []).filter(real)
    // A macro that is something else than a number.
    if (n.name?.startsWith('rounding_') && JSON.stringify(inner).includes('"RecoveryExpr"')) return
    const outer = owner || (this.classes.get(n.parentDeclContextId ?? '') ?? '')
    const params = inner.filter(c => c.kind === 'ParmVarDecl').map(p => ({ id: p.id, type: p.type!.qualType.replace(/\b(const|struct|class|enum)\b|[&*\s]/g, '') }))
    const ids = [n.id, n.previousDecl]
    switch (n.kind) {
      case 'NamespaceDecl': case 'LinkageSpecDecl': return inner.forEach(c => this.collect(c, owner, out))
      case 'ClassTemplateDecl': return inner.forEach(c => /^(CXXRecord|ClassTemplateSpec)/.test(c.kind) && this.collect(c, owner, out))
      case 'CXXRecordDecl': case 'ClassTemplateSpecializationDecl': {
        const name = n.name || owner
        this.classes.set(n.id, name)
        inner.forEach(c => this.collect(c, name, out))
        for (const c of inner) if (c.isBitfield && typeOf(c.type) !== 'bool') this.bits.set(c.id, Number(c.inner?.[0]?.value))
        const body = inner.filter(c => c.kind === 'FieldDecl' && !c.isBitfield && c.inner?.some(i => /Expr|Literal/.test(i.kind)))
        if (body.length) out.push({ owner: name, name: 'fields', constant: false, params: [], gives: 'other', body, ids })
        return
      }
      case 'FunctionTemplateDecl': {
        // First comes the template itself, which has no types, and then what was made from it.
        const all = inner.filter(c => /^(Function|CXX\w+)Decl$/.test(c.kind))
        const made = all.slice(1).map(c => JSON.stringify(c))
        // One that this file only needs for double is needed for float elsewhere.
        const double = made.find(c => c.includes('"double (double'))
        const float = double && !made.some(c => c.includes('"float (float')) ? [JSON.parse(double.replaceAll('double', 'float')) as Node] : []
        return [...(made.length ? all.slice(1) : all), ...float].forEach(c => this.collect(c, owner, out))
      }
      case 'FunctionDecl': case 'CXXMethodDecl': case 'CXXConstructorDecl': case 'CXXDestructorDecl': case 'CXXConversionDecl': {
        this.defaults.set(n.id, inner.filter(c => c.kind === 'ParmVarDecl' && c.inner?.some(real)))
        const body = inner.filter(c => c.kind === 'CompoundStmt' || c.kind === 'CXXCtorInitializer')
        if (body.some(c => c.kind === 'CompoundStmt')) out.push({ owner: outer, name: n.name!.replace(/^rounding_/, ''), constant: false, params, gives: typeOf({ qualType: (n.type!.desugaredQualType ?? n.type!.qualType).split(' (')[0]! }), body, ids })
        return
      }
      case 'VarDecl': if (inner.length) out.push({ owner: outer, name: n.name!.replace(/^rounding_/, ''), constant: true, params, gives: 'other', body: inner, ids })
    }
  }

  /** All that is declared under a name. For a class it is all that stands inside it. */
  find(name: string): Cpp[] {
    let found = this.known.get(name)
    if (!found) {
      found = this.deeper.filter(c => c.name === name || c.owner === name)
      for (const raw of this.raws) if (raw.name === name || raw.name === `rounding_${name}`) this.parse(raw, found)
      this.known.set(name, found)
    }
    return found
  }

  /** What a function does: with the default values of its parameters in front, which often stand in the header. */
  whole(cpp: Cpp): Node[] {
    return [...cpp.ids.flatMap(id => this.defaults.get(id ?? '') ?? []), ...cpp.body]
  }

  /** The function that a call means. It is found under its own name or inside a class, and `types` says which that can be. */
  callee(id: string | undefined, name: string, types: string): Cpp | undefined {
    if (!id) return undefined
    for (const n of new Set([name, ...(types.match(/[A-Z]\w+/g) ?? [])])) {
      const found = this.find(n).find(c => c.name === name && c.ids.includes(id))
      if (found) return found
    }
    return undefined
  }

  /** The functions of the files with this name. */
  functions(name: string): Cpp[] {
    const names = new Set(this.raws.filter(r => r.kind !== 'VarDecl' && basename(r.file, extname(r.file)).toLowerCase() === name.toLowerCase()).map(r => r.name))
    return [...new Set([...names].flatMap(n => this.find(n)))].filter(c => {
      const begin = c.body[0]?.range?.begin
      const file = (begin?.expansionLoc ?? begin)?.file ?? ''
      // Not what a macro adds to many classes.
      return !begin?.expansionLoc && basename(file, extname(file)).toLowerCase() === name.toLowerCase() && c.body.at(-1)?.kind === 'CompoundStmt' && c.body.at(-1)!.inner?.length
    })
  }

  /**
   * The steps of a function. `known` are the names in its translation. A macro whose name is there is one step, any other is what it expands to.
   * In the same way a function whose name is not there is looked into, and so is one of the mathematics.
   */
  steps(body: Node[], known: Names): Step[] {
    const steps = new Steps()
    const mentioned = (name: string, names: Set<string>): boolean => names.has(name) || [...names].some(k => sameName(name, k))

    // ---- places in the source

    const place = (n: Node): Pick<Step, 'text' | 'at' | 'id'> => {
      const begin = n.range?.begin ?? {}
      const end = n.range?.end ?? {}
      const from = begin.expansionLoc ?? begin
      const to = end.expansionLoc ?? end
      if (from.offset === undefined || to.offset === undefined) return { text: '', at: '', id: '' }
      const text = from.file === to.file ? this.reference.text(from.file!, from.offset, to.offset + to.tokLen!).replace(/\s+/g, ' ') : ''
      return {
        text: text.length > 60 ? `${text.slice(0, 57)}...` : text,
        at: this.reference.made(from.file!) ? 'a macro' : `${basename(from.file!)}:${from.line}`,
        id: `${from.file}:${from.offset}:${(begin.spellingLoc ?? begin).offset}:${(end.spellingLoc ?? end).offset}`,
      }
    }

    // ---- functions that are looked into

    /** What was written for the parameters and for `this` where a function was called, and in which function that was. */
    interface Frame { bound: Map<string, Written>; self: Written | null }
    interface Written { node: Node; frame: Frame; used: boolean }
    let frame: Frame = { bound: new Map(), self: null }
    const returns: { to: Type[]; names: string[]; count: number }[] = []

    /** Goes back to where an argument was written, since the names mean something else there. */
    const outside = <T>(b: Written, run: (n: Node) => T): T => {
      const here = frame
      frame = b.frame
      b.used = true
      const result = run(b.node)
      frame = here
      return result
    }

    const look = (n: Node, callee: Cpp | undefined, object: Node | null, args: Node[], to: Type[]): string[] | null => {
      const [first, end] = [callee?.body[0]?.range?.begin, callee?.body.at(-1)?.range?.end].map(l => l?.expansionLoc ?? l)
      if (!callee || returns.length >= DEEPEST || (end?.offset ?? 0) - (first?.offset ?? 0) > LONGEST) return null
      const outer = frame
      const mine = callee.params.flatMap((p, i) => (args[i] && args[i].kind !== 'CXXDefaultArgExpr' ? [[p.id, { node: args[i], frame: outer, used: false }] as const] : []))
      frame = { bound: new Map(mine), self: object && { node: object, frame: outer, used: false } }
      returns.push({ to, names: [], count: 0 })
      steps.look(place(n).at, () => callee.body.forEach(k => walk(k, [])))
      const { names, count } = returns.pop()!
      frame = outer
      const unused = mine.filter(([, b]) => !b.used)
      for (const [, b] of unused) walk(b.node, [])
      if (count !== 1 || unused.length) steps.oneOfSeveral()
      return names
    }

    // ---- macros

    const open = new Set<string>()
    const done = new Set<string>()

    /** The arguments of a macro: where each begins and ends in the source. */
    const macroArguments = (file: string, from: number): [number, number][] => {
      const text = this.reference.text(file, from, from + 4000)
      const out: [number, number][] = []
      let depth = 0
      let start = 0
      for (let i = text.search(/\S/); i >= 0 && i < text.length; i++) {
        const c = text[i]!
        if (depth === 0 && c !== '(') return []
        if ('([{'.includes(c) && ++depth === 1) start = i + 1
        if ((c === ',' && depth === 1) || (')]}'.includes(c) && --depth === 0)) {
          out.push([from + start, from + i])
          start = i + 1
          if (depth === 0) return out
        }
      }
      return []
    }

    /** If `n` is all that a macro expands to, and the translation knows the macro, this is its step. */
    const macro = (n: Node, to: Type[]): string[] | null => {
      const [begin, end] = [n.range?.begin.expansionLoc, n.range?.end.expansionLoc]
      // A conversion that nobody wrote is not of the macro, but of the place where that stands.
      if (n.kind === 'ImplicitCastExpr' || !begin || !end || begin.offset !== end.offset || begin.file !== end.file) return null
      const key = `${begin.file}:${begin.offset}`
      if (open.has(key)) return done.has(key) ? [] : null
      if (begin.isMacroArgExpansion && end.isMacroArgExpansion) return null
      const name = this.reference.text(begin.file!, begin.offset!, begin.offset! + begin.tokLen!)
      open.add(key)
      if (!mentioned(maths(name) ?? name, known.all)) {
        const names = walk(n, to)
        open.delete(key)
        return names
      }
      const spans = macroArguments(begin.file!, begin.offset! + begin.tokLen!)
      const found: (Node | undefined)[] = spans.map(() => undefined)
      const search = (k: Node): void => {
        const [a, b] = [k.range?.begin, k.range?.end]
        const i = a?.expansionLoc?.isMacroArgExpansion && b?.expansionLoc?.isMacroArgExpansion ? spans.findIndex(([s, e]) => a.spellingLoc!.offset! >= s && b.spellingLoc!.offset! < e) : -1
        if (i >= 0) found[i] ??= k
        else k.inner?.forEach(c => c.kind && search(c))
      }
      search(n)
      const parts = operands(found.filter(k => k !== undefined))
      // It stays open: what else the same macro expands to belongs to this step.
      done.add(key)
      return spans.length ? call(name, typeOf(n.type), to, parts, n) : steps.add({ what: 'value', name, from: typeOf(n.type), to, ...place(n) })
    }

    // ---- expressions

    /** What a call calls: the expression that names it, and the name. */
    const called = (n: Node): { target: Node; name: string } => {
      const callee = strip(n.inner![0]!)
      const target = isCast(callee) ? strip(callee.inner![0]!) : callee
      return { target, name: target.referencedDecl?.name ?? target.name ?? '' }
    }

    /** A variable, field or element: its name as a path, and the steps to reach it. */
    const path = (node: Node): string => {
      const n = strip(node)
      const kids = n.inner ?? []
      switch (n.kind) {
        case 'DeclRefExpr': {
          const b = frame.bound.get(n.referencedDecl?.id ?? '')
          return b ? outside(b, path) : (n.referencedDecl?.name ?? '')
        }
        case 'CXXThisExpr': return frame.self ? outside(frame.self, path) : ''
        case 'MemberExpr': {
          const base = kids[0] ? path(kids[0]) : ''
          return base && n.name ? `${base}.${n.name}` : n.name || base
        }
        case 'UnaryOperator': if (n.opcode === '*' || n.opcode === '&') return path(kids[0]!)
          break
        case 'ArraySubscriptExpr': return `${path(kids[0]!)}[${index(kids[1]!)}]`
        case 'CXXMemberCallExpr': if (/^operator [a-z]/.test(kids[0]!.name ?? '')) return path(kids[0]!.inner![0]!)
          break
        case 'CXXOperatorCallExpr': {
          const { name } = called(n)
          if (name === 'operator[]') return `${path(kids[1]!)}[${index(kids[2]!)}]`
          if (name === 'operator->' || (name === 'operator*' && kids.length === 2)) return path(kids[1]!)
          break
        }
        default: if (isCast(n) && !/^(Integral|Floating)/.test(n.castKind!)) return path(kids[0]!)
      }
      return `${walk(n, [])[0] ?? ''}()`
    }
    /** Walks an index. Only its operations matter. */
    const index = (n: Node): string => {
      steps.index++
      walk(n, [])
      steps.index--
      return ''
    }

    const operands = (list: Node[]): Pick<Step, 'args' | 'inside'> => {
      const all = list.map(k => steps.operand(() => walk(k, [])))
      return { args: all.map(a => a.arg), inside: all.map(a => a.inside) }
    }

    const literal = (n: Node): number | null => {
      let s = strip(n)
      while (isCast(s)) s = strip(s.inner![0]!)
      return s.kind === 'IntegerLiteral' || s.kind === 'CharacterLiteral' ? Number(s.value) : null
    }

    const binary = (n: Node, op: string, left: Operand, b: Node, type: Type, to: Type[]): string[] => {
      const right = steps.operand(() => walk(b, []))
      const value = literal(b)
      const mask = op === '&' && value === 0xff ? 'u8' : op === '&' && value === 0xffff ? 'u16' : value === 0 && (op === '<<' || op === '>>') ? type : null
      if (mask && left.arg >= 0) {
        // `x & 0xff` is the conversion to a byte, and `x >> 0` changes nothing.
        steps.list.length = left.arg + 1
        steps.list.at(-1)!.to.push(mask, ...to)
        return left.inside
      }
      const wide = type === 'wide' && op !== '/'
      return steps.binary({ what: 'op', name: op, from: wide ? 'wide' : 'raw', to: [...(wide ? [] : [type === 'wide' ? 'i32' : type]), ...to], signless: /^u(8|16)$/.test(steps.list[left.arg]?.from ?? ''), ...place(n) }, left, right)
    }

    const call = (name: string, type: Type, to: Type[], parts: Pick<Step, 'args' | 'inside'>, n: Node, argument?: Type): string[] => {
      const function_ = maths(name)
      if (!function_) return steps.add({ what: 'call', name, from: type, to, ...parts, ...place(n) })
      return EXACT.has(function_)
        ? steps.add({ what: 'op', name: function_, from: argument ?? type, to, ...parts, ...place(n) })
        : steps.add({ what: 'op', name: function_, to: [type, ...to], ...parts, ...place(n) })
    }

    /** The type of a value before it became a double: a float that is only passed through one stays a float. */
    const before = (node: Node): Type => {
      const n = strip(node)
      return isCast(n) && /^(FloatingCast|IntegralToFloating)$/.test(n.castKind!) && typeOf(n.type) === 'double' ? before(n.inner![0]!) : typeOf(n.type)
    }

    const number = (n: Node, value: number, to: Type[]): string[] =>
      steps.add({ what: 'number', name: '', value: convert(value, [typeOf(n.type), ...to]), ...place(n) })

    const assign = (n: Node, target: Node, rest: () => string[]): string[] => {
      const { arg, inside } = steps.operand(rest)
      const name = path(target)
      const t = strip(target)
      if (t.kind === 'DeclRefExpr') frame.bound.delete(t.referencedDecl!.id)
      this.find((t.inner?.[0]?.type?.desugaredQualType ?? t.inner?.[0]?.type?.qualType ?? '').replace(/\b(const|struct|class)\b|[&*\s]/g, ''))
      const bits = this.bits.get(t.referencedMemberDecl ?? '')
      const value = steps.list[arg]
      if (value && (bits === 8 || bits === 16)) value.to.push(`u${bits}`)
      const fits = !value || value.what === 'number' || value.from === 'enum' || value.from === 'bool'
      return steps.add({ what: 'set', name, args: [arg], inside: [inside], bits: fits || bits === 8 || bits === 16 ? undefined : bits, ...place(n) })
    }

    const callExpression = (n: Node, to: Type[]): string[] => {
      const kids = n.inner!
      const type = typeOf(n.type)
      const { target, name } = called(n)
      const declared = target.referencedDecl
      const operator = n.kind === 'CXXOperatorCallExpr'
      if ((/^operator [a-z]/.test(name) && target.inner?.[0]) || (operator && (/^operator(\[\]|->)$/.test(name) || (name === 'operator*' && kids.length === 2)))) {
        // It is written like a call, but is a variable.
        const { inside } = steps.operand(() => [path(n)])
        return type === 'other' ? inside : steps.add({ what: 'value', name: inside[0]!, from: type, to, ...place(n) })
      }
      const list = kids.slice(1)
      const object = target.kind === 'MemberExpr' ? (target.inner?.[0] ?? null) : operator && declared?.kind === 'CXXMethodDecl' ? list.shift()! : null
      const args = list.filter(k => k.kind !== 'CXXDefaultArgExpr')
      if (maths(name) || !mentioned(name, known.called)) {
        const names = look(n, this.callee(declared?.id ?? target.referencedMemberDecl, name, [object, ...args].map(k => k?.type?.qualType).join()), object, list, to)
        if (names) return names
      }
      const parts = operands(args)
      if (object) parts.inside.push([path(object)].filter(Boolean))
      return call(name, type, to, parts, n, args[0] && before(args[0]))
    }

    /** Adds the steps of `n`, whose value then goes through the conversions `to`. Gives all names inside it, its own first. */
    const walk = (n: Node, to: Type[]): string[] => {
      if (!n.kind) return []
      const kids = n.inner ?? []
      const type = typeOf(n.type)
      const whole = macro(n, to)
      if (whole) return whole
      if (TRANSPARENT.has(n.kind)) return kids[0] ? walk(kids[0], to) : []
      if (isCast(n)) {
        switch (n.castKind) {
          case 'IntegralCast': case 'FloatingCast': case 'IntegralToFloating': case 'FloatingToIntegral': case 'BooleanToSignedIntegral': return walk(kids[0]!, [type, ...to])
          case 'IntegralToBoolean': case 'FloatingToBoolean': case 'PointerToBoolean': return walk(kids[0]!, [])
          default: return walk(kids[0]!, to)
        }
      }
      switch (n.kind) {
        case 'IntegerLiteral': case 'FloatingLiteral': case 'CharacterLiteral': return number(n, Number(n.value), to)
        case 'DeclRefExpr': case 'MemberExpr': case 'ArraySubscriptExpr': {
          const b = frame.bound.get(n.referencedDecl?.id ?? '')
          if (b) return outside(b, k => walk(k, to))
          const { arg, inside } = steps.operand(() => [path(n)])
          const one = n.referencedDecl?.kind === 'EnumConstantDecl' ? 'enum' : type
          const constant = n.referencedDecl?.kind === 'VarDecl' && /^const (Real|float|double|Int|int)$/.test(n.referencedDecl.type!.qualType) && !mentioned(inside[0]!, known.all)
            ? this.callee(n.referencedDecl.id, inside[0]!, '') : undefined
          if (constant?.body[0]) return walk(constant.body[0], to)
          return one === 'other' ? inside : steps.add({ what: 'value', name: inside[0]!, from: one, to, args: [arg], ...place(n) })
        }
        case 'UnaryOperator': {
          const inner = kids[0]!
          if (n.opcode === '-') {
            const bare = strip(inner)
            if (bare.kind === 'IntegerLiteral' || bare.kind === 'FloatingLiteral') return number(n, -Number(bare.value), to)
            const parts = operands([inner])
            return steps.add({ what: 'op', name: 'negative', ...(type === 'u32' ? { to: ['u32', ...to] } : { from: before(inner), to }), ...parts, ...place(n) })
          }
          if (n.opcode === '~') return steps.add({ what: 'op', name: '~', to: [type, ...to], ...operands([inner]), ...place(n) })
          if (n.opcode === '++' || n.opcode === '--') {
            if (isPointer(n.type)) return [path(inner)]
            const name = path(inner)
            const one = steps.add({ what: 'number', name: '', value: 1, ...place(n) })
            return steps.add({ what: 'op', name: n.opcode[0]!, to: type === 'wide' ? to : [type, ...to], args: [-1, steps.list.length - 1], inside: [[name], one], spare: true, ...place(n) })
          }
          if (n.opcode === '*') {
            const { inside } = steps.operand(() => [path(inner)])
            return type === 'other' ? inside : steps.add({ what: 'value', name: inside[0]!, from: type, to, ...place(n) })
          }
          return walk(inner, n.opcode === '+' ? to : [])
        }
        case 'BinaryOperator': {
          const [a, b] = kids as [Node, Node]
          const op = n.opcode!
          if (op === '=') return assign(n, a, () => walk(b, []))
          if (op === ',') {
            walk(a, [])
            return walk(b, to)
          }
          if (/^([<>]=?|[=!]=|&&|\|\|)$/.test(op) || isPointer(n.type) || isPointer(a.type)) {
            const { args, inside } = operands([a, b])
            if (!/^(&&|\|\|)$/.test(op)) for (const i of args) if (i >= 0) steps.list[i]!.signCounts = true
            return inside.flat()
          }
          return binary(n, op, steps.operand(() => walk(a, [])), b, type, to)
        }
        case 'CompoundAssignOperator': {
          const [a, b] = kids as [Node, Node]
          if (isPointer(n.type)) return operands([a, b]).inside.flat()
          return assign(n, a, () => {
            const old = steps.operand(() => (frame.bound.has(strip(a).referencedDecl?.id ?? '') ? walk(a, [typeOf(n.computeLHSType)]) : steps.add({ what: 'value', name: path(a), from: type, to: [typeOf(n.computeLHSType)], ...place(a) })))
            return binary(n, n.opcode!.slice(0, -1), old, b, typeOf(n.computeResultType), [type, ...to])
          })
        }
        case 'ConditionalOperator': {
          const names = [...walk(kids[0]!, []), ...walk(kids[1]!, to), ...walk(kids[2]!, to)]
          steps.oneOfSeveral()
          return names
        }
        case 'CallExpr': case 'CXXMemberCallExpr': case 'CXXOperatorCallExpr': return callExpression(n, to)
        case 'CXXConstructExpr': case 'CXXTemporaryObjectExpr': {
          const list = kids.filter(k => k.kind !== 'CXXDefaultArgExpr')
          if (list.length === 1 && /^void \((const )?[\w:<>, ]+ &&?\)/.test(n.ctorType?.qualType ?? '')) return walk(list[0]!, to)
          return steps.add({ what: 'call', name: n.type!.qualType.replace(/\bconst\b|\s/g, ''), from: 'other', ...operands(list), ...place(n) })
        }
        case 'ReturnStmt': {
          if (!kids[0]) return []
          const into = returns.at(-1)
          if (into && ++into.count) return (into.names = walk(kids[0], into.to))
          return steps.add({ what: 'return', name: 'return', ...operands([kids[0]]), ...place(n) })
        }
        case 'FieldDecl': case 'VarDecl': case 'ParmVarDecl': {
          const init = kids.find(real)
          return init ? steps.add({ what: 'set', name: n.name!.replace(/^rounding_/, ''), ...operands([init]), ...place(n) }) : []
        }
        case 'CXXCtorInitializer': return kids[0] ? steps.add({ what: 'set', name: n.anyInit?.name ?? '', ...operands([kids[0]]), ...place(kids[0]) }) : []
        case 'ForStmt':
          for (const [i, k] of kids.entries()) {
            if (i === 3) steps.index++
            walk(k, [])
            if (i === 3) steps.index--
          }
          return []
        case 'CXXForRangeStmt': {
          const range = kids[1]?.inner?.[0]?.inner?.[0]
          if (range) walk(range, [])
          return walk(kids.at(-1)!, [])
        }
        case 'RecoveryExpr': throw new Error(`clang does not understand ${place(n).at}: ${place(n).text}`)
        case 'FunctionDecl': case 'CXXRecordDecl': case 'TypedefDecl': case 'UnaryExprOrTypeTraitExpr': case 'CXXThisExpr': case 'StringLiteral': case 'CXXBoolLiteralExpr': return []
      }
      kids.forEach(k => k.kind && walk(k, []))
      return []
    }
    for (const n of body) walk(n, [])
    return steps.list
  }
}
