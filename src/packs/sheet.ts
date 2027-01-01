// A file to begin with: all that one side can have, with the game's own numbers beside each name as comments. It is made on the player's machine out of his own copy and stays there, since these numbers are Electronic Arts'.

import { G, RTS, startsLocked, type ThingTemplate, withRulesOfFiles } from '../engine/all.ts'
import type { Cell } from './cells.ts'
import { cellsOfFound, type Found, Names } from './names.ts'

const quoted = (name: string): string => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) ? name : JSON.stringify(name))
function written({ field: { unit, row }, now }: Cell): string {
  const number = (n: number): string => (unit === '%' ? `"${Number((n * 100).toPrecision(4))}%"` : String(Number(n.toPrecision(4))))
  return row ? `[${now.map(number).join(', ')}]` : number(now[0]!)
}
/** Words of one thing, as a set says them: those of one weapon or block within brackets */
function linesOf(cells: readonly Cell[]): string[] {
  const groups = new Map<string, string[]>()
  for (const cell of cells) {
    if (cell.isLater) continue // It goes along.
    const [group, name] = cell.path.includes('.') ? cell.path.split('.') as [string, string] : ['', cell.path]
    // All of a hit gets through, or something has nothing of it: nobody has to read that.
    if (group === 'armor' ? cell.now[0] === 1 : name !== 'power' && cell.now.every(n => n === 0) || name === 'power' && cell.now[0] === 0) continue
    groups.set(group, [...groups.get(group) ?? [], `${quoted(name)}: ${written(cell)}`])
  }
  return [...groups].map(([group, words]) => (group === '' ? words.join(', ') : `${group}: { ${words.join(', ')} }`))
}

/** What a side can build, with what these things buy. `side` as the files call it: AmericaAirForceGeneral */
export const sheetOf = (side: string): string => withRulesOfFiles(() => sheetFor(side))
function sheetFor(side: string): string {
  const names = new Names(), title = names.titleOfSide(side) || side, things = names.all().filter(found => found.kind === 'Object' && found.side === side)
  const seen = new Set<string>(), lines: string[] = []
  const add = ({ title }: Found, cells: readonly Cell[], name: string): void => {
    if (seen.has(name)) return
    seen.add(name)
    const its = linesOf(cells)
    if (its.length > 0) lines.push(`  ${JSON.stringify(name)}: {${title !== name && !name.includes(':') ? `  // ${title}` : ''}`, ...its.map(line => `    // ${line},`), '  },')
  }
  const upgrades = new Set<string>()
  const buttonsOf = (thing: ThingTemplate): void => {
    for (const button of G.TheControlBar!.findCommandSet(thing.getFinalOverride().friend_getCommandSetString())?.getFinalOverride().m_command ?? []) {
      const upgrade = button?.getFinalOverride().getUpgradeTemplate()
      if (upgrade) upgrades.add(upgrade.getUpgradeName())
    }
  }
  for (const found of things) {
    add(found, cellsOfFound(found), `${title}: ${found.title}`)
    buttonsOf(G.TheThingFactory!.findTemplate(found.name, false)!)
  }
  for (const found of names.all()) if (found.kind === 'Upgrade' && upgrades.has(found.name)) add(found, cellsOfFound(found), found.title)
  return [
    `// ${title}: the game's own numbers, out of your copy. They are Electronic Arts', so keep this file for yourself.`,
    '// Take the // away before a word and write another number: seconds, or a share as "+25%", "-50%", "x2".', '// Delete what you do not change.',
    '{', `  name: "My set", version: 1, for: "${RTS.GENERALS ? 'Generals' : 'Zero Hour'}",`, '', ...lines, '}', '',
  ].join('\n')
}
export const playableSides = (): [name: string, side: string][] => G.ThePlayerTemplateStore!.m_playerTemplates.filter(side => side.isPlayableSide() && !startsLocked(side)).map(side => [side.getDisplayName(), side.getSide()])
