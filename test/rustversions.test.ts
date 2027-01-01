// With ?rust the engine in TypeScript makes a game and hands it over as a saved one. So whatever version a class writes, by any rules and in both games, Rust has to read.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = fileURLToPath(new URL('..', import.meta.url))
const filesIn = (folder: string, ending: string): string[] =>
  readdirSync(root + folder, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith(ending) && !file.includes('target/')).map(file => readFileSync(`${root}${folder}/${file}`, 'utf8'))

/** The highest version that each class of src/engine writes: of `RTS.GENERALS ? 2 : 3` and `Pro.repairs ? 2 : 1` the larger one. */
function written(): Map<string, number> {
  const versions = new Map<string, number>()
  for (const text of filesIn('src/engine', '.ts')) {
    if (!text.includes('xferVersion(')) continue
    const highest = (node: ts.Node, method: ts.Node): number => {
      if (ts.isNumericLiteral(node)) return Number(node.text)
      if (ts.isConditionalExpression(node)) return Math.max(highest(node.whenTrue, method), highest(node.whenFalse, method))
      if (!ts.isIdentifier(node)) return NaN
      let value = NaN
      const look = (it: ts.Node): void => {
        if (ts.isVariableDeclaration(it) && ts.isIdentifier(it.name) && it.name.text === node.text && it.initializer) value = highest(it.initializer, method)
        else ts.forEachChild(it, look)
      }
      look(method)
      return value
    }
    const visit = (node: ts.Node, name: string, method: ts.Node): void => {
      if (ts.isClassDeclaration(node) && node.name) name = node.name.text
      if (ts.isMethodDeclaration(node)) method = node
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'xferVersion') {
        const version = highest(node.arguments[1]!, method)
        if (version > (versions.get(name) ?? 0)) versions.set(name, version)
      }
      ts.forEachChild(node, it => visit(it, name, method))
    }
    const source = ts.createSourceFile('', text, ts.ScriptTarget.Latest)
    visit(source, '', source)
  }
  return versions
}

/** The newest version that each class of rust/ reads: `struct Name : Base, version 2 {`, or what its own `impl Snapshot` asks for. */
function read(): Map<string, number> {
  const versions = new Map<string, number>()
  for (const text of filesIn('rust', '.rs')) {
    for (const [, name, version] of text.matchAll(/\bstruct (\w+)[^{;]*?,\s*version (\d+)\s*\{/g)) versions.set(name!, Number(version))
    for (const [, name, body] of text.matchAll(/^impl (?:xfer::)?Snapshot for (\w+) \{\n(.*?)^\}/gms)) {
      const version = /\bxferVersion\(xfer, (\d+)\)|\bxferVersionOf\(xfer, .*, (\d+)\)\?/.exec(body!)
      if (version) versions.set(name!, Number(version[1] ?? version[2]))
    }
  }
  return versions
}

test('Rust reads every version of a class that TypeScript writes', () => {
  const ours = written(), theirs = read()
  const both = [...ours].filter(([name]) => theirs.has(name))
  assert.ok(both.length > 150, `only ${both.length} classes were found in both`)
  assert.deepEqual(both.filter(([name, version]) => version > theirs.get(name)!).map(([name, version]) => `${name}: TypeScript writes ${version}, Rust reads up to ${theirs.get(name)}`), [])
})
