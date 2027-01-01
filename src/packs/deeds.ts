// Which conditions and actions of the original's scripts the events of a pack may come to (src/packs/events.ts), and what may stand in each of their places. From here the check of a list that comes from somebody else goes, in the page (check.ts)
// and in the engine in Rust (rust/rules/src/deeds.rs, written by tools/packs.ts). A deed that is not here no pack can do.

import type { EventLine } from '../engine/all.ts'

/** A name; or a number with its ends */
export type Place = 'side' | 'team' | 'counter' | 'flag' | 'script' | 'list' | 'thing' | 'way' | 'path' | 'area' | 'label' | 'kind' | 'name' | readonly [least: number, most: number]
const COUNT = [-1000000, 1000000] as const, YES = [0, 1] as const, HOW = [0, 5] as const, TURNS = [0, 108000] as const, MONEY = [-1000000, 1000000] as const

/** HOW: 0 less than, 1 at most, 2 as many, 3 at least, 4 more than, 5 not so many. TURNS: 30 a second */
export const CONDITIONS = {
  CONDITION_TRUE: [],
  COUNTER: ['counter', HOW, COUNT],
  FLAG: ['flag', YES],
  TIMER_EXPIRED: ['counter'],
  PLAYER_ALL_DESTROYED: ['side'],
  PLAYER_HAS_CREDITS: [MONEY, HOW, 'side'],
  PLAYER_HAS_OBJECT_COMPARISON: ['side', HOW, [0, 100000], 'thing'],
  PLAYER_LOST_OBJECT_TYPE: ['side', 'thing'],
  PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS: ['side', [0, 1000]],
  PLAYER_HAS_POWER: ['side'],
  PLAYER_HAS_NO_POWER: ['side'],
  PLAYER_ACQUIRED_SCIENCE: ['side', 'name'],
  PLAYER_BUILT_UPGRADE: ['side', 'name'],
  PLAYER_TRIGGERED_SPECIAL_POWER: ['side', 'name'],
  PLAYER_HAS_SCIENCEPURCHASEPOINTS: ['side', [0, 1000]],
  PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA: ['side', HOW, [0, 1000], 'thing', 'area'],
  PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA: ['side', HOW, [0, 1000], 'kind', 'area'],
  SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS: ['side', HOW, [0, 1000]],
  SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED: ['side', HOW, [0, 1000]],
  TEAM_ENTERED_AREA_PARTIALLY: ['team', 'area', [1, 3]],
  TEAM_STATE_IS: ['team', 'name'],
  TEAM_ATTACKED_BY_PLAYER: ['team', 'side'],
} as const satisfies Record<string, readonly Place[]>
export const ACTIONS = {
  SET_FLAG: ['flag', YES],
  SET_COUNTER: ['counter', COUNT],
  INCREMENT_COUNTER: [COUNT, 'counter'],
  SET_TIMER: ['counter', TURNS],
  STOP_TIMER: ['counter'],
  CALL_SUBROUTINE: ['script'],
  OBJECTLIST_ADDOBJECTTYPE: ['list', 'thing'],
  CREATE_REINFORCEMENT_TEAM: ['team', 'way'],
  TEAM_FOLLOW_WAYPOINTS: ['team', 'path', YES],
  MOVE_TEAM_TO: ['team', 'way'],
  TEAM_ATTACK_AREA: ['team', 'area'],
  TEAM_GUARD_AREA: ['team', 'area'],
  TEAM_HUNT: ['team'],
  TEAM_SET_STATE: ['team', 'name'],
  TEAM_DELETE: ['team'],
  PLAYER_GIVE_MONEY: ['side', MONEY],
  PLAYER_GRANT_SCIENCE: ['side', 'name'],
  PLAYER_RECEIVE_UPGRADE: ['side', 'name'],
  PLAYER_ADD_SKILLPOINTS: ['side', [0, 100000]],
  PLAYER_KILL: ['side'],
  PLAYER_ENABLE_BASE_CONSTRUCTION: ['side'],
  PLAYER_DISABLE_BASE_CONSTRUCTION: ['side'],
  PLAYER_ENABLE_UNIT_CONSTRUCTION: ['side'],
  PLAYER_DISABLE_UNIT_CONSTRUCTION: ['side'],
  MAP_REVEAL_ALL: ['side'],
  MAP_REVEAL_AT_WAYPOINT: ['way', [1, 5000], 'side'],
  VICTORY: [],
  DEFEAT: [],
  DISPLAY_TEXT: ['label'],
  DISPLAY_COUNTER: ['counter', 'label'],
  DISPLAY_COUNTDOWN_TIMER: ['counter', 'label'],
  HIDE_COUNTDOWN_TIMER: ['counter'],
  PLAY_SOUND_EFFECT: ['name'],
} as const satisfies Record<string, readonly Place[]>
export type ConditionName = keyof typeof CONDITIONS
export type ActionName = keyof typeof ACTIONS

// ---- A list that somebody else has made: could events say it?

/** Whoever is meant, by the place where it stands: src/engine/events.ts */
const WHO = /<(?:me|enemy|ally|player)(?: start| team)?>/g
const ANYBODY = '<(?:me|enemy|ally|player)>', START = '<(?:(?:me|enemy|ally|player) )?start>'
/** All names of packs begin so: no line can speak of a counter, a script or a team of the map or of a computer. */
const OWN = new RegExp(`^Pack\\.[\\w.]{1,80}(?:\\.${ANYBODY}|\\.${START})?$`)
const PATTERNS: Record<Extract<Place, string>, RegExp> = {
  side: new RegExp(`^(?:player${ANYBODY}|PackArmy)$`), list: /^Pack\.list\d{1,4}$/, team: new RegExp(`${OWN.source}|^<This Team>$|^<(?:me|enemy|ally|player) team>$`), counter: OWN, flag: OWN, script: OWN, path: OWN, area: OWN,
  kind: /^SELECTABLE$/, thing: /^[\w.\-]{1,120}$/, name: /^[\w.\-]{1,120}$/, way: new RegExp(`${OWN.source.slice(0, -1)} \\d{1,3}$`), label: /^PACK:\w{1,40}(?: \w{1,40}=[\w.]{1,100}){0,20}$/,
}
const SCRIPT = /^(?:Pack\.[\w.]{1,80}(?:\.<me>)?)?$/, WHOSE = ['', 'player', 'human', 'computer', 'alone'], WHERE = /^(?:way:[^<>]{1,100}|area:[^<>]{1,100}|at:\d{1,5}:\d{1,5}|map:\d{1,3}:\d{1,3}|(?:way|front:\d{1,4}|edge):(?:Player_<start>_Start|[^<>:]{1,100}))$/
const isNumber = (word: string, [least, most]: readonly [number, number]): boolean => /^-?\d{1,9}$/.test(word) && Number(word) >= least && Number(word) <= most
function fits(place: Place, word: string): boolean {
  if (typeof place !== 'string') return isNumber(word.replace(/\*<players>$/, ''), place)
  return PATTERNS[place].test(place === 'label' ? word.replaceAll(WHO, 'x') : word)
}
const isDeed = (table: Record<string, readonly Place[]>, [name, ...words]: readonly string[]): boolean => Object.hasOwn(table, name!) && table[name!]!.length === words.length && table[name!]!.every((place, i) => fits(place, words[i]!))

/** More than this of a kind nobody gets by events, so that no game drowns in them, and not more than this of all kinds together. */
const CROWD = 500, CROWDS = 20_000
/** So many lines that make somebody */
const MAKERS = 3000
/** With so many players everything has to go on that a list may say. */
const PLAYERS = 64
/** What all scripts together may ask and do in one turn, and how many way points and areas there may be, among so many players */
const DEEDS = 2_000_000, POINTS = 100_000, AREAS = 2000
/** Which of the other players a line stands for: it is there once for each of them. */
const others = (words: readonly string[]): string[] => [...new Set(words.flatMap(word => [...word.matchAll(/<(enemy|ally|player)(?: start| team)?>/g)].map(([, who]) => who!)))]
/** Of whomever it is: the name of a script, a team */
const anyones = (name: string): string => name.replace(/<(?:enemy|ally|player)>$/, '<me>')

interface Told { whose: string; how: string; lines: (readonly string[])[]; calls: string[] }
/** null when events could say all of these lines, or the first one that they could not. Their order counts: what belongs to a script stands behind it. */
export function noEvents(lines: readonly EventLine[]): EventLine | null {
  const teams = new Map<string, { owner: string; things: readonly string[]; born: string }>(), lists = new Map<string, Set<string>>(), scripts = new Map<string, Told>()
  let its: Told | null = null
  for (const { does, words } of lines) {
    const [name = '', a = '', b = '', c = '', , born = ''] = words
    if (does === 'team') teams.set(name, { owner: b, things: c.split(' '), born })
    else if (does === 'script') scripts.set(name, (its = { whose: a, how: b, lines: [], calls: [] }))
    else if (does === 'if' || does === 'do' || does === 'else') {
      its?.lines.push(words)
      if (name === 'CALL_SUBROUTINE') its?.calls.push(anyones(a))
      if (name === 'OBJECTLIST_ADDOBJECTTYPE') lists.set(a, (lists.get(a) ?? new Set()).add(b))
    }
  }
  const called = new Set([...scripts.values()].flatMap(({ calls }) => calls)), born = new Set([...teams.values()].map(({ born }) => born)), crowds = new Map<string, number>()
  const timesOf = (whose: string, words: readonly string[]): number => (whose === '' ? 1 : PLAYERS) * (others(words).length === 0 ? 1 : PLAYERS)
  const costOf = ({ whose, lines }: Told): number => lines.reduce((sum, words) => sum + timesOf(whose, words) * (words[0] === 'CALL_SUBROUTINE' ? 1 + (scripts.get(anyones(words[1]!))?.lines.length ?? 0) : 1), 0)
  const seen = new Set<string>()
  let script = '', ways: (readonly string[])[][] = [[]], army = 0, made = 0, deeds = 0, points = 0, areas = 0
  /** Who makes somebody asks first how many of these there are, and not of others, in each of the ways in which his script may hold. */
  const hasRoom = (team: string): boolean => {
    const it = teams.get(anyones(team)), owner = team.endsWith('>') ? `player${team.slice(team.lastIndexOf('<'))}` : it?.owner
    const isRoom = ([, side, how, , kind]: readonly string[]): boolean => side === owner && how === '0' && it!.things.every(thing => thing === kind || lists.get(kind!)?.has(thing))
    return it !== undefined && ways.every(way => {
      const room = way.find(isRoom), most = Number(room?.[3]!.replace(/\*<players>$/, '')), crowd = `${owner} ${room?.[4]}`
      crowds.set(crowd, Math.max(most, crowds.get(crowd) ?? 0))
      return most <= CROWD && [...crowds.values()].reduce((sum, count) => sum + count, 0) <= CROWDS
    })
  }
  const is = (line: EventLine): boolean => {
    const { does, words } = line, [name = '', a = '', b = '', ...more] = words
    if (['if', 'or', 'do', 'else'].includes(does) ? script === '' : false) return false
    if (!['if', 'or', 'do', 'else'].includes(does)) script = ''
    switch (does) {
      case 'event': return name.length >= 1 && name.length <= 60
      case 'army': return name.length >= 1 && name.length <= 60 && /^[\da-f]{6}$/i.test(a) && ++army === 1
      case 'beaten': return ['buildings', 'units', 'all', 'events'].includes(name)
      case 'place': return OWN.test(name) && WHERE.test(a) && isNumber(b, [1, 100]) && more.every(text => /^-?\d{1,4},-?\d{1,4}$/.test(text)) && (points += Number(b) * (name.includes('<') ? PLAYERS : 1)) <= POINTS
      case 'area': return OWN.test(name) && WHERE.test(a) && isNumber(b, [1, 5000]) && (areas += name.includes('<') ? PLAYERS : 1) <= AREAS
      case 'way': return OWN.test(name) && [a, b, ...more].every(where => WHERE.test(where)) && (points += words.length * (name.includes('<') ? PLAYERS : 1)) <= POINTS
      case 'team': return SCRIPT.test(name) && name !== '' && ['', 'player'].includes(a) && (b === 'PackArmy' || (b === 'player<me>' && a === 'player')) && /^[\w.\-]{1,120}(?: [\w.\-]{1,120}){0,60}$/.test(more[0]!) && /^[01]$/.test(more[1]!) && more.slice(2).every(script => SCRIPT.test(script))
      case 'script':
        ;[script, ways] = [name, [[]]]
        // A name that is there twice would hide the first one from all that is counted here.
        return SCRIPT.test(name) && name !== '' && WHOSE.includes(a) && ['once', 'again', 'called'].includes(b) && !seen.has(name) && seen.add(name).size > 0 && (deeds += costOf(scripts.get(name)!)) <= DEEDS
      case 'if':
        if (name === 'PLAYER_HAS_OBJECT_COMPARISON') ways.at(-1)!.push(words)
        return others(words).length <= 1 && isDeed(CONDITIONS, words)
      case 'or': return ways.push([]) > 0
      case 'do': case 'else':
        if (!isDeed(ACTIONS, words) || others(words).length > 1) return false
        // Whoever is called calls nobody: so no script goes round and round, or calls ten that call ten.
        if (name === 'CALL_SUBROUTINE') return !called.has(script) && scripts.get(anyones(a))?.how === 'called'
        return name !== 'CREATE_REINFORCEMENT_TEAM' || (does === 'do' && !born.has(script) && ++made <= MAKERS && hasRoom(a))
    }
  }
  return lines.find(line => !is(line)) ?? (lines.length > 0 && army !== 1 ? lines[0]! : null)
}
