// What a balance set changes, for everybody who is asked to play with it: "Raptor: reload 12 s → 4 s". It is not read from the set: the set is done to the rules, both are looked at, and it is taken back. So nothing in it can
// stay unsaid, and whoever gets the list from somebody else reads the same as he who wrote it.

import { applyChanges, type Changes, G, readChanges, type ThingTemplate, withRulesOfFiles } from '../engine/all.ts'
import { isLook, LOOKS } from './assets.ts'
import type { Cell } from './cells.ts'
import { say } from './compile.ts'
import { cellsOfFound, type Found, Names } from './names.ts'
import { eventsTold } from './told.ts'

export interface Difference {
  title: string
  /** The sides that have it so, where it is not the same for all that have one. */
  sides: string[]
  /** "reload 12 s → 4 s" */
  what: string[]
}

/** What of a thing is no number */
function wordsOfThing(thing: ThingTemplate): [name: string, value: string][] {
  const it = thing.getFinalOverride(), names = it.m_prereqInfo.map(need => [...new Set([...need.m_prereqUnits.map(({ unit }) => unit?.getFinalOverride().getDisplayName() ?? ''), ...need.m_prereqSciences.map(science => G.TheScienceStore!.findScienceInfo(science)?.m_name ?? '')])].join(' or '))
  return [['needs', names.join(', ') || 'nothing']]
}
const label = ({ path, isLater }: Cell): string => `${path.replace('.', ' ')}${isLater ? ' (later)' : ''}`

interface Sheet { found: Found; cells: Cell[]; words: [string, string][] }
function sheets(names: Names): Map<string, Sheet> {
  const all = new Map<string, Sheet>()
  for (const found of names.all()) {
    const words = found.kind === 'Object' ? wordsOfThing(G.TheThingFactory!.findTemplate(found.name, false)!) : []
    all.set(`${found.kind} ${found.name}`, { found, cells: cellsOfFound(found), words })
  }
  return all
}
function between(before: Sheet, after: Sheet): string[] {
  const what: string[] = []
  // Who has one weapon needs no word for which.
  const slots = new Set(after.cells.map(({ path }) => /^(primary|secondary|tertiary)\./.exec(path)?.[1]).filter(slot => slot !== undefined))
  const short = (text: string): string => (slots.size === 1 ? text.replace(/^(primary|secondary|tertiary) /, '') : text)
  after.cells.forEach((cell, i) => {
    const old = before.cells[i], { unit } = cell.field, numbers = (it: Cell): string => it.now.map(n => say(n, unit)).join(', ')
    if (old?.path === cell.path && old.now.every((n, i) => n === cell.now[i])) return
    what.push(`${short(label(cell))} ${old?.path === cell.path ? `${numbers(old)} → ` : ''}${numbers(cell)}`)
  })
  after.words.forEach(([name, value], i) => { if (before.words[i]![1] !== value) what.push(`${name} ${before.words[i]![1]} → ${value}`) })
  return what
}

/** In the order in which the game has its things. An error says that the list cannot be: one from somebody else may be anything. */
export const differences = (list: string): Difference[] => withRulesOfFiles(() => differencesOf(list))
function differencesOf(list: string): Difference[] {
  const changes = readChanges(list)
  if (!changes) throw new Error('a set that this program does not know')
  const names = new Names(), before = sheets(names)
  try {
    applyChanges(list)
    const now = new Names()
    return [...eventsTold(now, changes.all), ...newOnes(now, before, changes), ...numbersOf(names, before), ...looksOf(now, changes), ...bansOf(now, changes)]
  } finally {
    applyChanges('')
  }
}
/** What nobody had before, with a few of its numbers, its spells and what it builds */
function newOnes(names: Names, before: Map<string, Sheet>, { all: changes }: Changes): Difference[] {
  const bars = new Set(changes.flatMap(change => (change.does === '+' && change.kind === 'CommandSet' ? [change.name] : [])))
  const all = new Map<string, Difference>()
  for (const found of names.all()) {
    if (before.has(`${found.kind} ${found.name}`) || found.kind !== 'Object') continue
    const side = names.titleOfSide(found.side), its = all.get(found.title)
    if (its) {
      if (side !== '' && !its.sides.includes(side)) its.sides.push(side)
      continue
    }
    const shown = cellsOfFound(found).filter(({ path, isLater, now }) => !isLater && now[0] !== 0 && /^(price|time|health|speed|primary\.(damage|range|reload))$|^(earns|heals|hides|detects)\./.test(path))
    const bar = G.TheThingFactory!.findTemplate(found.name, false)!.friend_getCommandSetString(), buttons = G.TheControlBar!.findCommandSet(bar)?.m_command.filter(button => button !== null) ?? []
    const spells = buttons.filter(button => button.getSpecialPowerTemplate() && button.getTextLabel().startsWith('PACK:')).map(button => G.TheGameText!.fetch(button.getTextLabel()))
    const builds = bars.has(bar) ? buttons.flatMap(button => button.getThingTemplate()?.getFinalOverride().getDisplayName() ?? []) : []
    all.set(found.title, { title: found.title, sides: side === '' ? [] : [side], what: ['new', ...shown.map(cell => `${label(cell)} ${cell.now.map(n => say(n, cell.field.unit)).join(', ')}`), ...(spells.length === 0 ? [] : [`spells: ${spells.join(', ')}`]), ...(builds.length === 0 ? [] : [`builds: ${builds.join(', ')}`])] })
  }
  // The newest template is the first in the game's row.
  return [...all.values()].reverse().map(it => ({ ...it, sides: it.sides.length === names.countOfSides ? [] : it.sides }))
}
/** Things of one name with the same changes are one line. */
function numbersOf(names: Names, before: Map<string, Sheet>): Difference[] {
  const lines = new Map<string, { title: string; sides: Set<string>; what: string[] }>(), withTitle = new Map<string, Set<string>>()
  for (const [key, old] of before) {
    const { found } = old, what = between(old, { found, cells: cellsOfFound(found), words: found.kind === 'Object' ? wordsOfThing(G.TheThingFactory!.findTemplate(found.name, false)!) : [] })
    withTitle.set(found.title, (withTitle.get(found.title) ?? new Set()).add(key))
    if (what.length === 0) continue
    const line = JSON.stringify([found.title, what]), its = lines.get(line) ?? { title: found.title, sides: new Set<string>(), what }
    lines.set(line, its)
    its.sides.add(names.titleOfSide(found.side))
  }
  const sidesWith = (title: string): number => new Set([...withTitle.get(title) ?? []].map(key => before.get(key)!.found.side)).size
  return [...lines.values()].map(({ title, sides, what }) => ({ title, sides: sides.size === sidesWith(title) ? [] : [...sides].filter(Boolean), what }))
}
/** Things of the game that look or sound otherwise. Of a new one nobody expects anything. */
function looksOf(names: Names, { all }: Changes): Difference[] {
  const fresh = new Set(all.flatMap(change => (change.does === '+' ? [change.name] : []))), out = new Map<string, Set<string>>()
  for (const change of all) if (change.does === '^' && !fresh.has(change.name) && isLook(change.what)) {
    const title = names.titleOf(change.kind, change.name), sort = { model: 'looks otherwise', picture: 'has another picture', sound: 'sounds otherwise' }[LOOKS[change.what].sort]
    out.set(title, (out.get(title) ?? new Set()).add(sort))
  }
  return [...out].map(([title, what]) => ({ title, sides: [], what: [...what] }))
}
function bansOf(names: Names, { all }: Changes): Difference[] {
  const out = new Map<string, Difference>()
  const say = (title: string, what: string): void => void out.set(`${what} ${title}`, { title, sides: [], what: [what] })
  for (const change of all) {
    if (change.does === '-') say(names.titleOf(change.kind, change.name), 'banned')
    else if (change.does === '<') for (const name of change.things) say(names.titleOf('Object', name), `${change.most} at most`)
  }
  return [...out.values()]
}
