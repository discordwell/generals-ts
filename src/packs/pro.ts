// The part of a set that names rules of docs/pro-rules.md, and the ready sets in rules/, whose texts ready.ts has.

import { PRO_RULES, type ProRule, type ProRules, readProRules, RULES_OF_GENERALS, writeProRules } from '../engine/prorules.ts'
import { Mistake, type Node, readJson5 } from './json5.ts'
import { READY } from './ready.ts'

const KNOWN = Object.keys(PRO_RULES) as ProRule[]

/** As writeProRules has them. `tell` hears each mistake. */
export function readPro(node: Node, tell: (mistake: Mistake) => void): string {
  if (node.is !== 'group') throw new Mistake(node.line, 'pro has the names of pro rules, as { noAuroras: true, silos: 1 }')
  const rules: Partial<ProRules> = {}
  for (const { name, line, value } of node.all) {
    const rule = KNOWN.find(it => it === name)
    if (!rule) {
      const near = KNOWN.find(it => it.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(it.toLowerCase()))
      tell(new Mistake(line, `There is no pro rule "${name}"${near ? `: ${near}?` : ''}`))
      continue
    }
    const most: number = PRO_RULES[rule], n = value.is === 'yes' ? Number(value.yes) : value.is === 'number' ? value.number : NaN
    if (Number.isInteger(n) && n >= 0 && n <= most && !(most > 1 && value.is === 'yes' && value.yes)) rules[rule] = n
    else tell(new Mistake(value.line, most === 1 ? `${name} is true or false` : `${name} is a number from 1 to ${most}`))
  }
  return writeProRules(rules)
}

/** Ready sets, as people play them, and what they forbid as the settings of a game say it */
export const PRO_SETS: readonly (readonly [name: string, rules: string])[] = [['None', ''], ...READY.map(text => {
  const all = readJson5(text), entry = (name: string): Node => (all.is === 'group' ? all.all.find(it => it.name === name)?.value : undefined) ?? { line: 1, is: 'text', text: '' }
  const name = entry('name')
  return [name.is === 'text' ? name.text : '', readPro(entry('pro'), mistake => { throw mistake })] as const
})]

/** The first game has one China, and none of the generals. */
const setForGenerals = (rules: string): string => writeProRules(Object.fromEntries(Object.entries(readProRules(rules)!).filter(([rule]) => RULES_OF_GENERALS.has(rule))))
/** The names of the ready sets of a game by what they forbid. Of two that are the same in the first game it is the first. */
export function proSetsOf(isGenerals: boolean): Map<string, string> {
  const sets = new Map<string, string>()
  for (const [name, rules] of PRO_SETS) {
    const text = isGenerals ? setForGenerals(rules) : rules
    if (!sets.has(text)) sets.set(text, name)
  }
  return sets
}
/** The same rules with the limits of the map's places or without them: they go beside each set. */
export const withPlaces = (rules: string, is: boolean): string => writeProRules({ ...readProRules(rules), placedDefences: Number(is) })
/** Of the set of these rules, or '' without any. */
export function nameOfProRules(all: string, isGenerals: boolean): string {
  const rules = withPlaces(all, false)
  return rules === '' ? '' : proSetsOf(isGenerals).get(rules) ?? 'Own'
}
