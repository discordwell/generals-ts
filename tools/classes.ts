/**
 * The classes of Electronic Arts' headers as clang sees them, cut down to what a skeleton needs. Reading takes 20 seconds, so the result is kept
 * in build/clang/classes.json until this file, tools/clang.ts or the stand-in header changes.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build, declarations, drawing, electronicArts, including, type Node } from './clang.ts'

export interface Method {
  name: string
  /** What it returns, and its parameters, as they are written in the C++. */
  returns: string
  params: { name: string; type: string; hasDefault: boolean }[]
  kind: 'method' | 'constructor' | 'destructor'
  isStatic: boolean
  isVirtual: boolean
  isPure: boolean
  isConst: boolean
  /** The function's text stands in the header. */
  isInline: boolean
}
export interface Class {
  name: string
  /** The header, from the folder of the source on. */
  file: string
  bases: string[]
  fields: { name: string; type: string; plainType: string; isStatic: boolean }[]
  methods: Method[]
}
export interface Classes {
  classes: Class[]
  functions: (Method & { file: string })[]
  typedefs: Record<string, string>
  /** `extern` in a header. */
  variables: { name: string; type: string; file: string }[]
}

type Raw = Omit<Node, 'type' | 'inner'> & {
  type?: { qualType: string; desugaredQualType?: string }; storageClass?: string; inner?: Raw[]
  bases?: { type: { qualType: string } }[]; completeDefinition?: boolean; isImplicit?: boolean; virtual?: boolean; pure?: boolean; tagUsed?: string
  loc?: { file?: string; expansionLoc?: { file?: string } }
}
const KINDS: Record<string, Method['kind']> = { CXXMethodDecl: 'method', FunctionDecl: 'method', CXXConstructorDecl: 'constructor', CXXDestructorDecl: 'destructor' }

/** The memory pools' part of each class, which JavaScript does not need. */
const POOLS = /^(operator (new|delete)(\[\])?|getObjectMemoryPool|getClassMemoryPool|deleteInstance)$/

function method(n: Raw): Method {
  const type = n.type?.qualType ?? ''
  const params = (n.inner ?? []).filter(c => c.kind === 'ParmVarDecl') as (Raw & { init?: string })[]
  return {
    name: n.name ?? '',
    returns: type.slice(0, type.indexOf('(')).trim(),
    params: params.map((p, i) => ({ name: p.name ?? `arg${i}`, type: p.type?.qualType ?? '', hasDefault: p.init !== undefined })),
    kind: KINDS[n.kind]!,
    isStatic: n.storageClass === 'static',
    isVirtual: n.virtual === true,
    isPure: n.pure === true,
    isConst: /\)\s*const\b/.test(type),
    isInline: (n.inner ?? []).some(c => c.kind === 'CompoundStmt'),
  }
}

/** With the folder that has DXVK's d3d8.h the classes that draw are read too. */
export async function classesOf(code: string, direct3d?: string): Promise<Classes> {
  const cache = join(build, direct3d ? 'drawing.json' : 'classes.json')
  const made = (f: string): number => statSync(f).mtimeMs
  if (existsSync(cache) && ['tools/classes.ts', 'tools/clang.ts', 'tools/original/absent.h'].every(f => made(f) < made(cache))) return JSON.parse(readFileSync(cache, 'utf8')) as Classes

  const source = electronicArts(direct3d ? 'drawing' : 'classes', code)
  if (direct3d) {
    source.headers.push(...drawing(code))
    source.flags.push(`-I${direct3d}`)
  }
  const all: Classes = { classes: [], functions: [], typedefs: {}, variables: [] }
  const add = (n: Raw, scope: string, file: string): void => {
    if (n.isImplicit || !n.name) return
    const name = scope ? `${scope}::${n.name}` : n.name
    if (n.kind === 'TypedefDecl') all.typedefs[name] = n.type?.desugaredQualType ?? n.type?.qualType ?? ''
    if (n.kind === 'VarDecl' && !scope && n.storageClass === 'extern') all.variables.push({ name, type: n.type?.qualType ?? '', file })
    if (n.kind === 'FunctionDecl') all.functions.push({ ...method(n), file })
    if (n.kind !== 'CXXRecordDecl' || !n.completeDefinition) return
    const inner = (n.inner ?? []) as Raw[]
    all.classes.push({
      name, file,
      bases: (n.bases ?? []).map(b => b.type.qualType),
      fields: inner.filter(c => (c.kind === 'FieldDecl' || c.kind === 'VarDecl') && c.name)
        .map(c => ({ name: c.name!, type: c.type?.qualType ?? '', plainType: c.type?.desugaredQualType ?? c.type?.qualType ?? '', isStatic: c.kind === 'VarDecl' })),
      methods: inner.filter(c => KINDS[c.kind] && !c.isImplicit && !POOLS.test(c.name ?? '')).map(method),
    })
    for (const c of inner) add(c, name, file)
  }
  for await (const { node, file } of declarations(source, [including(source.name, source.headers)])) {
    const own = (node as unknown as Raw).loc?.file ?? (node as unknown as Raw).loc?.expansionLoc?.file ?? file
    if (own.startsWith(source.root[0])) add(node as unknown as Raw, '', own.slice(source.root[0].length + 1))
  }
  writeFileSync(cache, JSON.stringify(all))
  return all
}
