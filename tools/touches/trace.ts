/**
 * What the units of a running game do to each other within one frame. Writes the engine once more as JavaScript in which each access to a field of a unit, a player, a team or the world says so,
 * and runs one of the judge's programs with it.
 *
 *   node tools/touches/trace.ts build <folder>                                    writes the program there, a minute
 *   TRACE=<out.json> TRACE_FROM=1 node --import <folder>/trace-runtime.js <folder>/judge/port.js <game> <recording.rep> --last 740
 *
 * A turn is one call of a module's update(), or one of the parts of a frame that stand before and after them. For each field of each object it is known which turn wrote it last and which read it last. That gives:
 *   flow    a turn reads what another turn of the same frame has written: who comes first matters
 *   stale   a turn writes what another turn of the same frame has read already: the other way round it would have seen the new value
 *   again   a turn reads what it has written itself, of somebody else than its own unit
 *   after   the same, but what is read was written by a deed (judge/deeds.ts) and is read outside of any
 *   seen    what a turn's own code, outside of deeds, reads of others
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import ts from 'typescript'
import { type Place, readCalls } from './calls.ts'
import { Effects, Fields } from './effects.ts'
import { lineOf, load, ROOT } from './program.ts'

const [command, folder] = process.argv.slice(2)
if (command !== 'build' || !folder) throw new Error('usage: node tools/touches/trace.ts build <folder>')
const out = resolve(folder)
const engine = load([join(ROOT, 'judge/port.ts'), join(ROOT, 'judge/many.ts')], out)
const { funcs, fields, fieldKinds } = readCalls(engine)
const effects = new Effects(funcs, new Fields(fields, fieldKinds))

type How = 'read' | 'write' | 'both'
const plan = new Map<ts.Node, { field: number; how: How; site: number }>(), draws = new Map<ts.Node, number>()
const sites: { field: number; file: string; line: number; func: string }[] = []
const counts = (field: number): boolean => ['unit', 'player', 'team', 'group', 'world'].includes(fieldKinds[field]!)
const placed = (n: ts.Node, field: number, how: How, file: string, func: string): void => {
  const known = plan.get(n)
  if (known) { if (known.how !== how) known.how = 'both'; return }
  plan.set(n, { field, how, site: sites.length })
  sites.push({ field, file, line: lineOf(n), func })
}
for (const f of funcs) {
  for (const t of f.touches) if (counts(t.field) && ts.isPropertyAccessExpression(t.node)) {
    // A coordinate of a field is written: what changes is the field, whose own access stands further inside.
    const own = accessOf(t.node, t.field)
    if (own) placed(own, t.field, t.write ? 'write' : 'read', f.file, f.name)
  }
  for (const c of f.calls) {
    const changed = (place: Place | null | undefined, root: 'this' | 'p0' | 'p1' | 'p2' | 'p3' | 'p4' | 'p5', at: ts.Node | undefined): void => {
      if (!place || place.via < 0 || !at || !counts(place.via) || !c.to.some(g => effects.list(effects.all[g.id]!, 1, [root]).includes(1))) return
      const own = accessOf(at, place.via)
      if (own) placed(own, place.via, 'both', f.file, f.name)
    }
    if (ts.isCallExpression(c.node)) {
      if (ts.isPropertyAccessExpression(c.node.expression)) changed(c.self, 'this', c.node.expression.expression)
      c.args.forEach((a, i) => changed(a, `p${i}` as 'p0', (c.node as ts.CallExpression).arguments[i]))
    }
    if (ts.isCallExpression(c.node) && /GameLogicRandomValue/.test(c.name)) { draws.set(c.node, sites.length); sites.push({ field: -1, file: f.file, line: lineOf(c.node), func: f.name }) }
  }
}
/** The access to this field in a chain such as this.m_goal.x or (a.m_list)!.first */
function accessOf(n: ts.Node, field: number): ts.PropertyAccessExpression | null {
  for (let at: ts.Node = n; ;) {
    if (ts.isPropertyAccessExpression(at)) {
      const d = engine.checker.getSymbolAtLocation(at.name)?.valueDeclaration
      if (d && ts.isClassDeclaration(d.parent) && fields[field] === `${d.parent.name?.text}.${at.name.text}`) return at
      at = at.expression
    } else if (ts.isParenthesizedExpression(at) || ts.isNonNullExpression(at) || ts.isAsExpression(at) || ts.isElementAccessExpression(at) || ts.isCallExpression(at)) at = at.expression
    else return null
  }
}

const F = ts.factory, setters = new Map<number, string>()
const run = (name: string, ...args: ts.Expression[]): ts.Expression => F.createCallExpression(F.createIdentifier(name), undefined, args)
const marks: ts.TransformerFactory<ts.SourceFile> = context => source => {
  const visit = (n: ts.Node): ts.Node => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left)) {
      const it = plan.get(n.left)
      if (it?.how === 'write' && fieldNameOf(it.field) === n.left.name.text) {
        setters.set(it.field, n.left.name.text)
        return run(`$s${it.field}`, ts.visitNode(n.left.expression, visit) as ts.Expression, F.createNumericLiteral(it.site), ts.visitNode(n.right, visit) as ts.Expression)
      }
    }
    if (ts.isPropertyAccessExpression(n)) {
      const it = plan.get(n)
      if (it && n.expression.kind !== ts.SyntaxKind.SuperKeyword) {
        const inner = run(it.how === 'read' ? '$r' : it.how === 'write' ? '$w' : '$b', ts.visitNode(n.expression, visit) as ts.Expression, F.createNumericLiteral(it.site))
        return n.questionDotToken ? F.createPropertyAccessChain(inner, n.questionDotToken, n.name) : F.createPropertyAccessExpression(inner, n.name)
      }
    }
    if (ts.isCallExpression(n) && draws.has(n)) return F.createParenthesizedExpression(F.createComma(run('$d', F.createNumericLiteral(draws.get(n)!)), ts.visitEachChild(n, visit, context)))
    return ts.visitEachChild(n, visit, context)
  }
  return ts.visitNode(source, visit) as ts.SourceFile
}
const fieldNameOf = (field: number): string => fields[field]!.slice(fields[field]!.indexOf('.') + 1)

mkdirSync(out, { recursive: true })
const result = engine.program.emit(undefined, undefined, undefined, false, { before: [marks] })
writeFileSync(join(out, 'package.json'), '{ "type": "module" }')
writeFileSync(join(out, 'sites.json'), JSON.stringify({ fields, kinds: fieldKinds, sites, setters: [...setters] }))
copyFileSync(join(import.meta.dirname, 'trace-runtime.js'), join(out, 'trace-runtime.js'))
console.log(`${sites.length} places in ${new Set(sites.map(s => s.file)).size} files, ${setters.size} fields, ${result.diagnostics.length} complaints, ${basename(out)}`)
