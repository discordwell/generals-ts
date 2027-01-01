// What has a name on a map, and who uses it: areas, way points, units, groups, scripts, counters and all else that sentences speak of by its name. A new name goes everywhere at once.

import { BLANKS, blankOf, kindOf, type Named, valueOf } from './blanks.ts'
import { type Change, inOrder } from './doc.ts'
import { type Blank, FLAG, isWayPoint, type Lists, type MapData, type Props, type Sentence, type Thing, type Value } from './map.ts'

/** Where a name stands. `isMade`: this is what has the name, or the sentence that gives it, as one that sets a counter. */
export interface Use { readonly named: Named; readonly name: string; readonly isMade: boolean; readonly in: keyof Lists; readonly id: number }

/** In these sentences the name in a blank is given, and not asked for. */
const MAKES: Readonly<Record<string, number>> = {
  SET_FLAG: 0, SET_COUNTER: 0, INCREMENT_COUNTER: 1, DECREMENT_COUNTER: 1, SET_TIMER: 0, SET_MILLISECOND_TIMER: 0, SET_RANDOM_TIMER: 0, SET_RANDOM_MSEC_TIMER: 0,
  CREATE_NAMED_ON_TEAM_AT_WAYPOINT: 0, UNIT_SPAWN_NAMED_LOCATION_ORIENTATION: 0, SET_ATTACK_PRIORITY_THING: 0, SET_ATTACK_PRIORITY_KIND_OF: 0, SET_DEFAULT_ATTACK_PRIORITY: 0, OBJECTLIST_ADDOBJECTTYPE: 0,
  MAP_REVEAL_PERMANENTLY_AT_WAYPOINT: 3,
}
type Key = readonly [key: RegExp, named: Named, isMade?: boolean]
const OF_POINT: readonly Key[] = [[/^waypointName$/, 'way point', true], [/^waypointPathLabel[123]$/, 'way', true]]
const OF_THING: readonly Key[] = [[/^objectName$/, 'thing', true], [/^originalOwner$/, 'group'], [/^objectScriptAttachment$/, 'script']]
const OF_GROUP: readonly Key[] = [
  [/^teamName$/, 'group', true], [/^teamOwner$/, 'side'], [/^team(Home|ReinforcementOrigin)$/, 'way point'],
  [/^team(OnCreate|OnIdle|OnUnitDestroyed|OnDestroyed|EnemySighted|AllClear)Script$|^teamProductionCondition$|^teamGenericScriptHook\d+$/, 'script'],
]

/** Hears of each name, and gives the one that shall stand there. */
type See = (named: Named, name: string, isMade: boolean) => string
/** What the original puts in itself, as <This Team> and [Skirmish]MyInnerPerimeter, is no name of a map. */
const through = (see: See, named: Named, name: string, isMade = false): string => name === '' || /^[<[]/.test(name) ? name : see(named, name, isMade)

export const textOf = (value: Value | undefined): string => typeof value === 'string' ? value : typeof value === 'object' && 'text' in value ? value.text : ''
function seeProps(props: Props, keys: readonly Key[], see: See): Props {
  let is = props
  for (const [key, value] of Object.entries(props)) {
    const found = keys.find(([one]) => one.test(key)), old = textOf(value), name = found ? through(see, found[1], old, found[2]) : old
    if (name !== old) is = { ...is, [key]: name }
  }
  return is
}
/** The old one where nothing is different, so that who compares with === finds what is */
const or = <T extends object>(old: T, is: T): T => (Object.keys(is) as (keyof T)[]).every(key => is[key] === old[key]) ? old : is
function each<T>(old: readonly T[], make: (one: T) => T): readonly T[] {
  const all = old.map(make)
  return all.every((one, n) => one === old[n]) ? old : all
}

/** A bridge is a thing with a name: a sentence may call it the one or the other. */
const kindOfName = (named: Named): Named => named === 'bridge' ? 'thing' : named
function seeBlank(blank: Blank, isMade: boolean, see: See): Blank {
  const kind = kindOf(blank), named = kind && BLANKS[kind].named, value = valueOf(blank)
  if (!kind || !named || typeof value !== 'string') return blank
  const name = through(see, kindOfName(named), value, isMade)
  return name === value ? blank : blankOf(kind, name)
}
const seeSentence = (see: See) => (sentence: Sentence): Sentence => {
  const makes = MAKES[sentence.name]
  let n = 0
  return or(sentence, { ...sentence, blanks: each(sentence.blanks, blank => seeBlank(blank, n++ === makes, see)) })
}

/** All names in one thing of a map */
const SEE: { [K in keyof Lists]: (one: Lists[K], see: See) => Lists[K] } = {
  things: (one, see) => or(one, { ...one, props: seeProps(one.props, isWayPoint(one) ? OF_POINT : OF_THING, see) }),
  areas: (one, see) => or(one, { ...one, name: through(see, 'area', one.name, true) }),
  links: one => one,
  sides: (one, see) => {
    const allies = (key: 'playerAllies' | 'playerEnemies'): Props => {
      const old = textOf(one.props[key]), all = old.split(/(\s+)/).map(name => name.trim() === '' ? name : through(see, 'side', name)).join('')
      return all === old ? {} : { [key]: all }
    }
    const props = or(one.props, { ...seeProps(one.props, [[/^playerName$/, 'side', true]], see), ...allies('playerAllies'), ...allies('playerEnemies') })
    return or(one, { ...one, props, builds: each(one.builds, build => or(build, { ...build, name: through(see, 'thing', build.name, true), script: through(see, 'script', build.script) })) })
  },
  teams: (one, see) => or(one, { ...one, props: seeProps(one.props, OF_GROUP, see) }),
  // Who switches a script on or off may also mean a folder with all that is in it.
  folders: (one, see) => or(one, { ...one, name: through(see, 'script', one.name, true) }),
  scripts: (one, see) => {
    const say = seeSentence(see)
    return or(one, { ...one, name: through(see, 'script', one.name, true), when: each(one.when, all => each(all, say)), then: each(one.then, say), otherwise: each(one.otherwise, say) })
  },
  texts: (one, see) => or(one, { ...one, name: through(see, 'text', one.name, true) }),
}
const LISTS = Object.keys(SEE) as (keyof Lists)[]
const see = <K extends keyof Lists>(list: K, one: Lists[K], hears: See): Lists[K] => SEE[list](one, hears)

/** All names of a map, and who uses them */
export function usesOf(map: MapData): Use[] {
  const uses: Use[] = []
  for (const list of LISTS) for (const one of inOrder<Lists[typeof list]>(map[list])) {
    see(list, one, (named, name, isMade) => {
      uses.push({ named, name, isMade, in: list, id: one.id })
      return name
    })
  }
  return uses
}

/** The names that there are, each once, by the alphabet */
export function namesOf(map: MapData, named: Named, uses = usesOf(map)): string[] {
  const names = named === 'bridge' ? [...map.things.values()].filter(({ flags }) => (flags & FLAG.bridgeFrom) !== 0).map(({ props }) => textOf(props.objectName)) : uses.filter(use => use.isMade && use.named === named).map(({ name }) => name)
  return [...new Set(names)].filter(name => name !== '').sort((a, b) => a.localeCompare(b))
}

/** Gives a thing its new name, and everybody who speaks of it says the new one. */
export function rename(map: MapData, named: Named, from: string, wish: string): Change[] {
  const kind = kindOfName(named), changes: Change[] = [], to = kind === 'side' ? wish.replaceAll(' ', '') : wish // As in newSide
  for (const list of LISTS) for (const was of inOrder<Lists[typeof list]>(map[list])) {
    // Each side has a group of its own name, in which all is that is in no other.
    const is = see(list, was, (one, name) => one === kind && name === from ? to : kind === 'side' && one === 'group' && name === `team${from}` ? `team${to}` : name)
    if (is !== was) changes.push({ in: list, was, is } as Change)
  }
  return changes
}

/** All way points that hang together with this one: a way has its name on each of them. */
export function pointsOfWay(map: MapData, point: Thing): Thing[] {
  const points = new Map([...map.things.values()].filter(isWayPoint).map(thing => [Number(thing.props.waypointID), thing])), seen = new Set([Number(point.props.waypointID)])
  for (const at of seen) for (const { from, to } of map.links.values()) if (from === at || to === at) [from, to].forEach(one => seen.add(one))
  return [...seen].flatMap(at => points.get(at) ?? [])
}
/** What a way is called, or null where it has no name yet */
export const wayOf = (point: Thing): string | null => ['waypointPathLabel1', 'waypointPathLabel2', 'waypointPathLabel3'].map(key => textOf(point.props[key])).find(name => name !== '') ?? null
