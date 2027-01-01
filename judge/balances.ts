// Balance sets for the tools that play: docs/balance.md.
import { readFileSync } from 'node:fs'
import { G, KINDS, proRulesID } from '../src/engine/all.ts'
import { ARMOR, type Field } from '../src/packs/fields.ts'
import { compile } from '../src/packs/compile.ts'
import { cellsOfFound, Names } from '../src/packs/names.ts'
import { whyNot } from '../src/packs/check.ts'
import { Dice } from './dice.ts'
import { eventsBy } from './spoils.ts'

/** What stands for a set behind the slots of a game, with the rules of the game that is loaded. A mistake in it ends the tool. */
export function listOfFile(file: string): string {
  const { list, pro, mistakes } = compile(readFileSync(file, 'utf8'))
  if (mistakes.length > 0) throw new Error(mistakes.map(({ line, text }) => `${file}:${line}: ${text}`).join('\n'))
  return `${pro === '' ? '' : `${proRulesID}${pro}:`}${list === '' ? '' : `${list}:`}`
}

/**
 * A set by chance, with `count` things that somebody can build, or upgrades, powers and sciences. Every third number is one of the ends, since these are what may break a game: no money, one point of health, a shot in each frame,
 * a range over the whole map.
 */
export function setByChance(dice: Dice, count: number): string {
  const names = new Names(), all = names.all(), lines: string[] = []
  const numberIn = ({ least, most, places, unit }: Field, now: number): string => {
    const n = dice.below(3) === 0 ? dice.one([least, most]) : dice.below(3) === 0 ? least + (most - least) * dice.below(1000) / 1000 : Math.min(most, Math.max(least, now * dice.one([0.1, 0.5, 0.9, 1.25, 2, 10])))
    const whole = places[0]?.form === 'whole' || places.length === 0 ? Math.round(n) : Number(n.toPrecision(3))
    return unit === '%' ? `"${Number((whole * 100).toPrecision(3))}%"` : String(Math.min(most, Math.max(least, whole)))
  }
  const seen = new Set<string>()
  for (let i = 0; i < count; i++) {
    const found = dice.one(all), cells = cellsOfFound(found).filter(({ isLater, field }) => !isLater && (field !== ARMOR || dice.below(20) === 0))
    if (cells.length === 0 || seen.has(found.name)) continue
    seen.add(found.name)
    const groups = new Map<string, string[]>()
    for (const cell of cells) {
      if (dice.below(3) !== 0) continue
      const [group, name] = cell.path.includes('.') ? cell.path.split('.') as [string, string] : ['', cell.path]
      if (groups.get(group)?.some(line => line.startsWith(`"${name}"`))) continue
      const value = cell.field.row ? `[${cell.now.map(now => numberIn(cell.field, now)).join(', ')}]` : numberIn(cell.field, cell.now[0]!)
      groups.set(group, [...groups.get(group) ?? [], `"${name}": ${value}`])
    }
    const words = [...groups].map(([group, its]) => (group === '' ? its.join(', ') : `${group}: { ${its.join(', ')} }`))
    if (found.kind === 'Object' && dice.below(6) === 0) words.push('needs: []')
    const more = dice.one(['earns: { cash: 100, every: 1 }', 'heals: { amount: 20, range: 200 }', 'hides: { after: 1 }', 'detects: { range: 300 }', 'lives: { for: 60 }'])
    if (found.kind === 'Object' && dice.below(8) === 0 && !groups.has(more.split(':')[0]!)) words.push(more)
    if (words.length > 0) lines.push(`  "${found.name}": { ${words.join(', ')} },`)
  }
  const things = all.filter(({ kind }) => kind === 'Object')
  lines.push(`  ban: ["${dice.one(all).name}", "${dice.one(all).name}"],`, `  limit: { "${dice.one(things).name}": ${1 + dice.below(4)} },`)
  return `{\n  name: "By chance", version: 1,\n${lines.join('\n')}\n}\n`
}

/** What somebody may put into a place of a list or of a text that is meant for something else */
const ODD = ['', '0', '-1', '-0', '1e9', '1e-9', 'nan', 'Infinity', '99999999999999999999', '50%', '-50%', '0 0 0 0', 'No', 'None', 'constructor', 'toString', '__proto__', '<b>x</b>', 'http://x', '..\\x', '\u202e', 'End', 'Object = x']
/** A list as nobody's set says it: `list` with some of its words changed, lines left out, twice, or in another place */
export function brokenList(dice: Dice, list: string): string {
  const lines = list.split('|').map(line => line.split('*')), classes = [...G.TheModuleFactory!.m_moduleTemplateMap.keys()].map(key => G.TheNameKeyGenerator!.keyToName(key).replace(/^\d+/, ''))
  const plain = (word: string): string => encodeURIComponent(word).replaceAll(/[*'~]/g, letter => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`)
  for (let i = 1 + dice.below(4); i > 0; i--) {
    const at = 1 + dice.below(lines.length - 1), line = lines[at]!, place = dice.below(line.length)
    switch (dice.below(8)) {
      case 0: lines.splice(at, 1); break
      case 1: lines.splice(1 + dice.below(lines.length), 0, [...line]); break
      case 2: line[place] = plain(dice.one(ODD)); break
      case 3: line[place] = dice.one(KINDS); break
      case 4: line[0] === '#' ? line[2] = dice.one(classes) : line.splice(place, 1); break
      case 5: lines.splice(1 + dice.below(lines.length), 0, ['#', dice.one(lines)[2] ?? '', dice.one(classes), 'Odd']); break
      default: line[place] = dice.one(lines)[place] ?? ''
    }
    if (lines.length < 3) break
  }
  return lines.map(words => words.join('*')).join('|')
}
/** The same for what somebody writes */
export function brokenText(dice: Dice, text: string): string {
  for (let i = 1 + dice.below(4); i > 0; i--) {
    const at = dice.below(text.length), to = at + dice.below(12)
    text = text.slice(0, at) + dice.one(['', '{', '}', '[', ']', ':', '"', '\\', '/*', ',', 'like: "Ranger"', 'shoots: "Ranger"', JSON.stringify(dice.one(ODD)), dice.one(ODD), text.slice(to, to + dice.below(60))]) + text.slice(dice.one([at, to]))
  }
  return text
}

/** By these names events by chance speak of them. */
const CALLED: Record<string, string> = { Soldier: 'USA: Ranger', Archer: 'GLA: Rebel', Hut: 'China: Barracks', Flag: 'Flashbang Grenades' }
/** The next one behind this seed that has no mistake */
export function eventsOf(seed: number): string {
  for (let more = 0; ; more++) {
    const text = eventsBy(new Dice(1000 * seed + more)).replace(/"(Soldier|Archer|Hut|Flag)"/g, (_, name: string) => JSON.stringify(CALLED[name]))
    if (compile(text).mistakes.length === 0) return text
  }
}
/** What stands behind the slots of a game with a set that follows from this number, every third time with events in it. All have to come to the same with it, whatever it makes of the game. */
export function listByChance(seed: number): string {
  for (let more = 0; ; more++) {
    const { list, mistakes } = compile(seed % 3 === 0 ? eventsOf(seed + more) : setByChance(new Dice(1000 * seed + more), 10))
    if (mistakes.length === 0 && list !== '' && whyNot(list) === null) return list
  }
}
