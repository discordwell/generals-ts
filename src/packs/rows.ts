// Two rows of units against each other for the same money, for whoever wants to know what his balance set does: "For $5,000 against $5,000 the Raptors win 8 of 10." It is a game like any other, on a level field.
// Two computers without a base get a row each by events (docs/events.md), which go for each other, and a person looks on. So whoever counts such games without a picture (rust/line/src/rows.rs) and whoever watches one (src/browser/page/watchrows.ts) has the same.

import { applyChanges, G, KindOfType, readChanges, type ThingTemplate, withRulesOfFiles } from '../engine/all.ts'
import { readJson5 } from './json5.ts'
import { Names } from './names.ts'
import { FILE_IN_SET } from './pack.ts'
import { isEmpty, put, take } from './pen.ts'

/** The map, of our own: maps/hidden. The two whose rows they are begin in its west and in its east, and what stands in front of their bases is far enough from each other for every weapon. */
export const FIELD = { name: 'Level Field', west: [300, 800], east: [1300, 800] } as const
/** Nobody fights longer. */
export const SECONDS = 120
/** More of one kind than this stand in their own way, and everybody waits for them. */
const MOST = 60
/** Who fights, by inner names */
export interface Pair { one: string; other: string; money: number }
/** `isCut`: for his money there would be more. */
export interface Row { name: string; title: string; price: number; count: number; isCut: boolean }
/** What is asked of somebody's template while the set is in force */
interface Facts { name: string; title: string; side: string; price: number; airfield: { name: string; places: number } | null }

const templateOf = (name: string): ThingTemplate => G.TheThingFactory!.findTemplate(name, false)!.getFinalOverride()
function factsOf(names: Names, name: string): Facts {
  const bought = templateOf(name), thing = templateOf(bought.getBuildVariations()[0] ?? name), side = bought.getDefaultOwningSide()
  const modulesOf = <T>(thing: ThingTemplate, isIt: (data: Record<string, unknown>) => boolean): T | undefined => [...thing.getBehaviorModuleInfo().m_info.map(({ second }) => second), thing.friend_getAIModuleInfo()].find(data => data && isIt(data as unknown as Record<string, unknown>)) as T | undefined
  const airfield = modulesOf(thing, data => data['m_needsRunway'] === true) === undefined ? undefined : names.ofSide(side).flatMap(found => {
    const place = modulesOf<{ m_numRows: number; m_numCols: number }>(templateOf(found.name), data => data['m_numRows'] !== undefined)
    return place && templateOf(found.name).isKindOf(KindOfType.KINDOF_FS_AIRFIELD) ? [{ name: found.name, places: Math.max(1, place.m_numRows * place.m_numCols) }] : []
  })[0]
  return {
    name, title: names.titleOf('Object', name), side, price: bought.m_buildCost, airfield: airfield ?? null,
  }
}
const countFor = (money: number, { price }: Facts): number => Math.min(MOST, Math.max(1, price <= 0 ? MOST : Math.floor(money / price)))

/** The events that put both there */
function eventsFor(west: Facts, east: Facts, money: number): string {
  const rowOf = (row: number, facts: Facts): object => {
    const count = countFor(money, facts), { airfield } = facts
    return { for: 'each computer', at: 0.3, when: { row: `= ${row}` }, do: [
      // Who has shot all that he carries loads again there. It costs him nothing.
      ...(airfield ? [{ spawn: airfield.name, count: Math.ceil(count / airfield.places), at: 'his start', rows: true }] : []),
      { spawn: facts.name, count, at: 'in front of his base', rows: true, go: 'hunt for ever' },
    ] }
  }
  return JSON.stringify({
    beaten: 'events', counters: { row: { each: 'player', begins: 0 } }, places: { west: { at: FIELD.west, wide: 400 }, east: { at: FIELD.east, wide: 400 } },
    'In the west': { for: 'each computer', at: 0, when: { in: 'west', row: '= 0' }, set: { row: 1 } }, 'In the east': { for: 'each computer', at: 0, when: { in: 'east', row: '= 0' }, set: { row: 2 } },
    'Nothing else': { for: 'each player', at: 0.1, do: [{ remove: 'everything' }, { reveal: 'everything' }, { may: { build: false, train: false } }] },
    'One row': rowOf(1, west), 'The other': rowOf(2, east),
  })
}
/** The set without what would happen in a game of it */
function withoutEvents(text: string): string {
  if (isEmpty(text)) return ''
  const all = readJson5(text)
  for (const { name, value } of all.is === 'group' ? all.all : []) {
    if (name === 'events' || /(^|:)events\//.test(name)) text = take(text, [name])
    else if (FILE_IN_SET.test(name) && value.is === 'group' && value.all.some(it => it.name === 'events')) text = take(text, [name, 'events'])
  }
  return text
}

export interface Fight {
  /** By the game's own numbers, and not by those of the set */
  isOwn: boolean
  /** The one stands in the place of the other. In half of them he does, so that nobody gains by his place. */
  isTurned: boolean
  rows: readonly [one: Row, other: Row]
  /** A set for that game: src/browser/page/skirmish.ts */
  set: string
  /** The armies of the two, as the menus count them */
  sides: readonly [first: number, second: number]
}
/** `list`: what compile has made of the text. Four kinds of fights, or two where the text changes nothing */
export function fightsOf(text: string, list: string, { one, other, money }: Pair): Fight[] {
  const changes = list === '' ? [] : readChanges(list)!.all
  /** Of whom a new one is a copy, for the game's own numbers */
  const like = (name: string): string => changes.reduceRight((name, change) => (change.does === '+' && change.kind === 'Object' && change.name === name ? change.like : name), name)
  const look = (names: readonly string[]): Facts[] => (known => names.map(name => factsOf(known, name)))(new Names())
  return withRulesOfFiles(() => {
    const own = look([like(one), like(other)]), now = ((): Facts[] => {
      if (list === '') return own
      try {
        applyChanges(list)
        return look([one, other])
      } finally {
        applyChanges('')
      }
    })()
    const set = withoutEvents(text), rowOf = (facts: Facts): Row => ({ name: facts.name, title: facts.title, price: facts.price, count: countFor(money, facts), isCut: facts.price * (MOST + 1) <= money })
    return (list === '' ? [true] : [false, true]).flatMap(isOwn => [false, true].map((isTurned): Fight => {
      const [a, b] = (isOwn ? own : now) as [Facts, Facts], [his, theirs] = isTurned ? [b, a] : [a, b]
      return {
        isOwn, isTurned, rows: [rowOf(a), rowOf(b)], set: put(isOwn ? '' : set, ['events'], eventsFor(his, theirs, money)),
        sides: [his, theirs].map(({ side }) => Math.max(0, G.ThePlayerTemplateStore!.m_playerTemplates.findIndex(it => it.isPlayableSide() && it.getSide() === side))) as [number, number],
      }
    }))
  })
}
/** Who is left of the two places */
export interface Ended { isTurned: boolean; left: readonly [first: number, second: number] }
/** 1: the one has won, -1: the other, 0: both stand, or nobody */
export const winnerOf = ({ isTurned, left: [first, second] }: Ended): number => (Number(first > 0) - Number(second > 0)) * (isTurned ? -1 : 1)
export interface Counted { wins: number; draws: number; all: number }
export const count = (all: readonly Ended[]): Counted => ({ wins: all.filter(it => winnerOf(it) === 1).length, draws: all.filter(it => winnerOf(it) === 0).length, all: all.length })
