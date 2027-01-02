// Changes one thing in a text of json5.ts and leaves all else as somebody has written it: his comments, his order, his empty lines. So a form beside the text needs no file of its own (form.ts): whatever one does in it is a stroke of this pen.

import { type Entry, type Node, readJson5, type Spans } from './json5.ts'

/** The names from the outermost group to what is meant */
export type Path = readonly string[]
type Group = Extract<Node, { is: 'group' }>
type Holder = Extract<Node, { is: 'group' | 'list' }>

/** Names of things stand in quotes, and our own words without. */
const quoted = (name: string): string => (/^[a-z][A-Za-z\d]*$/.test(name) ? name : JSON.stringify(name))
/** What stands behind the entries of things: a new one comes before it. */
const LAST = new Set(['ban', 'limit', 'pro', 'events', 'counters', 'places', 'show', 'beaten', 'army'])

const open = (text: string): { all: Group; spans: Spans } => {
  const spans: Spans = new Map(), all = readJson5(text, spans)
  if (all.is !== 'group') throw new Error('a set stands in { }')
  return { all, spans }
}
/** What stands at this path, and the groups and entries that lead there as far as there are any */
function follow(all: Group, path: Path): { groups: Group[]; entries: Entry[] } {
  const groups = [all], entries: Entry[] = []
  for (const name of path) {
    const entry = groups.at(-1)!.all.find(it => it.name === name)
    if (!entry) break
    entries.push(entry)
    if (entry.value.is !== 'group') break
    groups.push(entry.value)
  }
  return { groups, entries }
}
export function nodeAt(text: string, path: Path): Node | null {
  const { entries } = follow(open(text).all, path)
  return entries.length === path.length ? entries.at(-1)!.value : null
}

/** Behind blanks and comments the next letter that means something. `newLine`: the end of the line from which it came, when that is before it */
function onward(text: string, from: number): { at: number; newLine: number } {
  let at = from, newLine = -1
  for (;;) {
    if (text[at] === '\n' && newLine < 0) newLine = at
    if (/[\s\uFEFF]/.test(text[at] ?? '')) at++
    else if (text.startsWith('//', at)) at = text.indexOf('\n', at) < 0 ? text.length : text.indexOf('\n', at)
    else if (text.startsWith('/*', at)) at = text.indexOf('*/', at) + 2
    else return { at, newLine }
  }
}
/** Nothing stands there but comments. */
export const isEmpty = (text: string): boolean => onward(text, 0).at >= text.length
/** Whoever begins with nothing has the brackets. */
const begun = (text: string): string => (!isEmpty(text) ? text : `${text}${text === '' || text.endsWith('\n') ? '' : '\n'}{\n}\n`)
const indentAt = (text: string, at: number): string => /^[^\S\n]*/.exec(text.slice(text.lastIndexOf('\n', at - 1) + 1))![0]
const splice = (text: string, from: number, to: number, by: string): string => text.slice(0, from) + by + text.slice(to)

/** One more in a group or a list: behind `last`, or the first one. In lines where the others have lines */
function add(text: string, holder: Holder, spans: Spans, last: Node | Entry | undefined, written: string): string {
  const [begins, ends] = spans.get(holder)!, from = begins + 1, to = Math.min(ends - 1, text.length)
  if (!last) {
    const inside = text.slice(from, to)
    if (inside.trim() === '') return splice(text, from, to, begins < 0 ? `${inside}${written},\n` : inside.includes('\n') ? `\n${indentAt(text, from)}  ${written},\n${indentAt(text, from)}` : holder.is === 'list' ? written : ` ${written} `)
    // Only comments stand there. They stay above it.
    const end = text.lastIndexOf('\n', to - 1)
    if (begins >= 0 && end < from) return splice(text, to, to, `${written} `)
    const at = begins < 0 ? to : end, before = text.lastIndexOf('\n', at - 1)
    return splice(text, at, at, `${text[at - 1] === '\n' ? '' : '\n'}${text.slice(before + 1, at).trim() === '' ? '  ' : indentAt(text, at)}${written},${begins < 0 ? '\n' : ''}`)
  }
  const end = spans.get(last)![1], next = onward(text, end), hasComma = text[next.at] === ',', behind = hasComma ? next.at + 1 : end, line = onward(text, behind)
  const first = spans.get(holder.all[0]!)![0], isInLines = text.slice(Math.max(from, 0), first).includes('\n') || begins < 0
  if (!isInLines || line.newLine < 0 && line.at < text.length) return splice(text, behind, behind, `${hasComma ? '' : ','} ${written}${hasComma && line.at < to ? ',' : ''}`)
  const at = line.newLine < 0 ? text.length : line.newLine, more = `\n${indentAt(text, spans.get(last)![0])}${written},${line.newLine < 0 ? '\n' : ''}`
  return splice(splice(text, at, at, more), behind, behind, hasComma ? '' : ',')
}
/** Without this one. Its line goes too, when nothing else stands on it. */
function drop(text: string, holder: Holder, spans: Spans, it: Node | Entry): string {
  const [from, to] = spans.get(it)!, next = onward(text, to), hasComma = text[next.at] === ',', behind = hasComma ? next.at + 1 : to
  const [begins, ends] = spans.get(holder)!
  if (holder.all.length === 1 && begins >= 0 && /^[\s,]*$/.test(text.slice(begins + 1, from) + text.slice(to, ends - 1)) && !text.slice(begins, ends).includes('\n')) return splice(text, begins + 1, ends - 1, '')
  const line = text.lastIndexOf('\n', from - 1) + 1, rest = /^[^\S\n]*(\n|$)?/.exec(text.slice(behind))!, kept = text.slice(to, behind - Number(hasComma)).trim()
  if (text.slice(line, from).trim() === '') {
    if (rest[1] !== undefined && kept === '') return splice(text, line, behind + rest[0].length, '')
    return splice(text, from, behind + rest[0].length - (rest[1]?.length ?? 0), kept)
  }
  if (hasComma) return splice(text, from, behind + (rest[1] === undefined ? rest[0].length : 0), kept)
  const before = holder.all[(holder.all as readonly (Node | Entry)[]).indexOf(it) - 1], end = before && spans.get(before)![1]
  return splice(text, end !== undefined && /^\s*,\s*$/.test(text.slice(end, from)) ? end : from, to, '')
}

/** From now on this stands there, written as in the file. */
export function put(before: string, path: Path, written: string): string {
  const text = begun(before)
  const { all, spans } = open(text), { groups, entries } = follow(all, path)
  if (entries.length === path.length) {
    const [from, to] = spans.get(entries.at(-1)!.value)!
    return splice(text, from, to, written)
  }
  const missing = path.slice(groups.length - 1), group = groups.at(-1)!
  const whole = missing.slice(1).reduceRight((inner, name) => `{ ${quoted(name)}: ${inner} }`, written)
  const last = groups.length > 1 || LAST.has(missing[0]!) ? group.all.at(-1) : group.all.findLast(({ name }) => !LAST.has(name)) ?? group.all.at(-1)
  return add(text, group, spans, last, `${quoted(missing[0]!)}: ${whole}`)
}
/** What is not there any more. A group that is empty then goes with it, but not one in which somebody has written something. */
export function take(text: string, path: Path): string {
  if (isEmpty(text)) return text
  const { all, spans } = open(text), { groups, entries } = follow(all, path)
  if (entries.length < path.length) return text
  const without = drop(text, groups[path.length - 1]!, spans, entries.at(-1)!)
  if (path.length === 1) return without
  const above = path.slice(0, -1), now = open(without), { entries: left } = follow(now.all, above), group = left.at(-1)!.value
  if (group.is !== 'group' || group.all.length > 0 || without.slice(now.spans.get(group)![0] + 1, now.spans.get(group)![1] - 1).trim() !== '') return without
  return above.length === 1 && LAST.has(above[0]!) ? without : take(without, above)
}
/** To the end of its group, with all that is written inside of it: what is said later counts. */
export function last(text: string, path: Path): string {
  const { all, spans } = open(text), { entries } = follow(all, path)
  if (entries.length < path.length) return text
  const [from, to] = spans.get(entries.at(-1)!)!, { groups } = follow(all, path.slice(0, -1)), without = drop(text, groups.at(-1)!, spans, entries.at(-1)!)
  const then = open(without), group = follow(then.all, path.slice(0, -1)).groups.at(-1)!
  return add(without, group, then.spans, path.length > 1 ? group.all.at(-1) : group.all.findLast(({ name }) => !LAST.has(name)) ?? group.all.at(-1), text.slice(from, to))
}
/** One text more in a list, which begins with it if there is none */
export function list(before: string, path: Path, one: string): string {
  const text = begun(before)
  const { all, spans } = open(text), { entries } = follow(all, path), node = entries.length === path.length ? entries.at(-1)!.value : null
  if (node?.is !== 'list') return put(text, path, `[${JSON.stringify(one)}]`)
  if (node.all.some(it => it.is === 'text' && it.text === one)) return text
  return add(text, node, spans, node.all.at(-1), JSON.stringify(one))
}
export function unlist(text: string, path: Path, one: string): string {
  if (isEmpty(text)) return text
  const { all, spans } = open(text), { entries } = follow(all, path), node = entries.length === path.length ? entries.at(-1)!.value : null
  const it = node?.is === 'list' ? node.all.find(it => it.is === 'text' && it.text === one) : undefined
  return it ? drop(text, node as Holder, spans, it) : text
}
