// JSON as people write it: comments, no quotes where none are needed, a comma too many or one too few at the end of a line does no harm. Everything knows its line, so that whoever made a mistake hears where. Nothing in it runs, and since it may come from somebody
// else its size and depth have ends.

/** What is wrong, in a line of the file from 1 on. */
export class Mistake extends Error {
  readonly line: number
  constructor(line: number, what: string) {
    super(what)
    this.line = line
  }
}

export interface Entry { name: string; line: number; value: Node }
export type Node = { line: number } & (
  | { is: 'group'; all: Entry[] }
  | { is: 'list'; all: Node[] }
  | { is: 'text'; text: string }
  | { is: 'number'; number: number }
  | { is: 'yes'; yes: boolean }
)

const DEEPEST = 9
const SPACE = /[\s\uFEFF]*/y
const WORD = /[\p{L}_$][\p{L}\p{N}_$]*/uy
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\p{L}\p{N}_%$])/uy
const ESCAPED: Record<string, string> = { n: '\n', t: '\t', r: '', '\n': '' }

/** Where in the text something stands, from its first letter to behind its last one: of an entry its name too. For whoever changes the text, as pen.ts does */
export type Spans = Map<Node | Entry, readonly [from: number, to: number]>

export function readJson5(text: string, spans?: Spans): Node {
  let at = 0, line = 1, added = 0
  const wrong = (what: string): never => { throw new Mistake(line, what) }
  const take = (pattern: RegExp): string => {
    pattern.lastIndex = at
    const found = pattern.exec(text)?.[0] ?? ''
    at += found.length
    for (const c of found) if (c === '\n') line++
    return found
  }
  const shown = (): string => (at >= text.length ? 'the end of the file' : `"${text.slice(at, at + 20).split('\n')[0]}"`)
  /** To the next thing that means something */
  function next(): string {
    for (;;) {
      take(SPACE)
      if (text.startsWith('//', at)) take(/[^\n]*/y)
      else if (text.startsWith('/*', at)) take(/\/\*[^]*?\*\//y) || wrong('a comment that does not end: */ is missing')
      else return text[at] ?? ''
    }
  }
  function quoted(): string {
    const quote = text[at++]!, begun = line
    let out = ''
    for (;;) {
      const c = text[at++]
      if (c === undefined || c === '\n') throw new Mistake(begun, `a ${quote} is missing at the end`)
      if (c === quote) return out
      if (c !== '\\') {
        out += c
        continue
      }
      const after = text[at++] ?? wrong('a text that does not end')
      if (after === '\n') line++
      if (after === 'u') out += String.fromCharCode(parseInt(take(/[\da-fA-F]{4}/y) || wrong('\\u wants four digits'), 16))
      else out += ESCAPED[after] ?? after
    }
  }
  function name(): string {
    const c = next()
    return c === '"' || c === "'" ? quoted() : take(WORD) || wrong(`a name belongs here and not ${shown()}. One with spaces or digits in front stands in quotes`)
  }
  /** What stands between two brackets, with commas. A new line does as well. */
  function each(end: string, one: () => void): void {
    const begun = line
    at++
    for (;;) {
      if (next() === end) return void at++
      if (at >= text.length) throw new Mistake(begun, `the ${end} of this line is missing`)
      one()
      const before = line, c = next()
      if (c === ',') at++
      else if (c !== end && (line === before || at >= text.length)) wrong(at >= text.length ? `${end} is missing at the end` : `a comma or ${end} belongs before ${shown()}`)
    }
  }
  function value(depth: number): Node {
    next()
    const from = at, node = valueAt(depth)
    spans?.set(node, [from - added, at - added])
    return node
  }
  function valueAt(depth: number): Node {
    const c = next(), begun = line
    if (depth > DEEPEST) wrong('too many brackets in each other')
    if (c === '{') {
      const all: Entry[] = [], names = new Set<string>()
      each('}', () => {
        next()
        const its = line, from = at, word = name()
        if (names.has(word)) wrong(`"${word}" stands here twice`)
        names.add(word)
        if (next() !== ':') wrong(`a : belongs behind ${word}`)
        at++
        const entry = { name: word, line: its, value: value(depth + 1) }
        spans?.set(entry, [from - added, at - added])
        all.push(entry)
      })
      return { line: begun, is: 'group', all }
    }
    if (c === '[') {
      const all: Node[] = []
      each(']', () => void all.push(value(depth + 1)))
      return { line: begun, is: 'list', all }
    }
    if (c === '"' || c === "'") return { line: begun, is: 'text', text: quoted() }
    const number = take(NUMBER)
    if (number !== '') return { line: begun, is: 'number', number: Number(number) }
    const word = take(WORD)
    if (word === 'true' || word === 'false') return { line: begun, is: 'yes', yes: word === 'true' }
    if (word !== '') return wrong(`"${word}" has to stand in quotes`)
    return wrong(/^[+-]?[\d.]/.test(text.slice(at)) ? `${/^[^\s,}\]]*/.exec(text.slice(at))![0]} has to stand in quotes` : `a value belongs here and not ${shown()}`)
  }
  // Files of Windows
  text = text.replaceAll('\r\n', '\n').replaceAll('\r', '\n')
  if (next() === '') wrong('there is nothing in it')
  // Whoever leaves the outermost brackets away means the same.
  if (text[at] !== '{') [text, at, line, added] = [`{${text}\n}`, 0, 1, 1]
  const all = value(0)
  if (next() !== '') wrong(`behind the last } stands ${shown()}`)
  return all
}

/** So many letters have to be changed, or `enough` when it is more. */
export function distance(a: string, b: string, enough: number): number {
  if (Math.abs(a.length - b.length) >= enough) return enough
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1])))
    row = next
  }
  return Math.min(row[b.length]!, enough)
}
