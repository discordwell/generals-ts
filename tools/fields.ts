/**
 * Writes `declare` before each class field that has no value where it is declared: `x: Real` becomes `declare x: Real`. The constructor gives it one.
 *
 *   node tools/fields.ts <files or folders>
 *
 * Without it the field exists with `undefined` before the constructor writes to it. The engine then takes it for a field that holds anything, and each number that is written
 * to it later becomes an object of its own: garbage for every coordinate that moves. With `declare` the field begins with its first number and stays one.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

const files = (path: string): string[] => (statSync(path).isDirectory() ? readdirSync(path).flatMap(name => files(join(path, name))) : path.endsWith('.ts') ? [path] : [])

let changed = 0
for (const file of process.argv.slice(2).flatMap(files)) {
  const text = readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.ESNext, true)
  const places: { at: number; mark: ts.Node | undefined }[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyDeclaration(node) && !node.initializer && !node.questionToken && ts.isIdentifier(node.name)) {
      const kinds = new Set<ts.SyntaxKind>(ts.getModifiers(node)?.map(m => m.kind))
      if (kinds.has(ts.SyntaxKind.OverrideKeyword)) console.log(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: give this one a value, override and declare do not go together`)
      else if (![ts.SyntaxKind.DeclareKeyword, ts.SyntaxKind.AbstractKeyword, ts.SyntaxKind.StaticKeyword].some(k => kinds.has(k))) {
        // behind public, protected or private, before readonly
        const readonly = ts.getModifiers(node)?.find(m => m.kind === ts.SyntaxKind.ReadonlyKeyword)
        places.push({ at: (readonly ?? node.name).getStart(source), mark: node.exclamationToken })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!places.length) continue
  let result = text
  for (const { at, mark } of places.reverse()) result = `${result.slice(0, at)}declare ${mark ? result.slice(at, mark.getStart(source)) + result.slice(mark.end) : result.slice(at)}`
  writeFileSync(file, result)
  changed += places.length
}
console.log(`${changed} fields`)
