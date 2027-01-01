// Which conditions and actions of the original's scripts the events of a pack may come to (src/packs/events.ts), and what may stand in each of their places. From here the check of a list that comes from somebody else goes, in the page (check.ts)
// and in the engine in Rust (rust/rules/src/deeds.rs, written by tools/packs.ts). A deed that is not here no pack can do.

import type { EventLine } from '../engine/all.ts'

/** A name; or a number with its ends */
export type Place = 'side' | 'team' | 'counter' | 'flag' | 'script' | 'thing' | 'way' | 'path' | 'area' | 'label' | 'name' | readonly [least: number, most: number]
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
  SKIRMISH_PLAYER_HAS_UNITS_IN_AREA: ['side', 'area'],
  SKIRMISH_PLAYER_IS_OUTSIDE_AREA: ['side', 'area'],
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
  SET_RANDOM_TIMER: ['counter', TURNS, TURNS],
  STOP_TIMER: ['counter'],
  ENABLE_SCRIPT: ['script'],
  DISABLE_SCRIPT: ['script'],
  CALL_SUBROUTINE: ['script'],
  OBJECTLIST_ADDOBJECTTYPE: ['name', 'thing'],
  CREATE_REINFORCEMENT_TEAM: ['team', 'way'],
  TEAM_FOLLOW_WAYPOINTS: ['team', 'path', YES],
  MOVE_TEAM_TO: ['team', 'way'],
  TEAM_ATTACK_AREA: ['team', 'area'],
  TEAM_GUARD_AREA: ['team', 'area'],
  TEAM_HUNT: ['team'],
  TEAM_SET_STATE: ['team', 'name'],
  TEAM_DELETE: ['team'],
  TEAM_KILL: ['team'],
  PLAYER_GIVE_MONEY: ['side', MONEY],
  PLAYER_SET_MONEY: ['side', [0, 1000000]],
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
  HIDE_COUNTER: ['counter'],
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
  side: new RegExp(`^(?:player${ANYBODY}|PackArmy)$`), team: new RegExp(`${OWN.source}|^<This Team>$|^<(?:me|enemy|ally|player) team>$`), counter: OWN, flag: OWN, script: OWN, path: OWN, area: OWN,
  thing: /^[\w.\-]{1,120}$/, name: /^[\w.\-]{1,120}$/, way: new RegExp(`${OWN.source.slice(0, -1)} \\d{1,3}$`), label: /^PACK:\w{1,40}(?: \w{1,40}=[\w.]{1,100}){0,20}$/,
}
const SCRIPT = /^(?:Pack\.[\w.]{1,80}(?:\.<me>)?)?$/, WHOSE = ['', 'player', 'human', 'computer', 'alone'], WHERE = /^(?:way:[^<>]{1,100}|area:[^<>]{1,100}|at:\d{1,5}:\d{1,5}|map:\d{1,3}:\d{1,3}|(?:way|front:\d{1,4}|edge):(?:Player_<start>_Start|[^<>:]{1,100}))$/
const isNumber = (word: string, [least, most]: readonly [number, number]): boolean => /^-?\d{1,9}$/.test(word) && Number(word) >= least && Number(word) <= most
function fits(place: Place, word: string): boolean {
  if (typeof place !== 'string') return isNumber(word.replace(/\*<players>$/, ''), place)
  return PATTERNS[place].test(place === 'label' ? word.replaceAll(WHO, 'x') : word)
}
const isDeed = (table: Record<string, readonly Place[]>, [name, ...words]: readonly string[]): boolean => Object.hasOwn(table, name!) && table[name!]!.length === words.length && table[name!]!.every((place, i) => fits(place, words[i]!))

/** More than this of a kind nobody gets by events, so that no game drowns in them. */
const CROWD = 500
/** null when events could say all of these lines, or the first one that they could not. Their order counts: what belongs to a script stands behind it. */
export function noEvents(lines: readonly EventLine[]): EventLine | null {
  let isInScript = false, hasRoom = false, army = 0, made = 0
  const is = (line: EventLine): boolean => {
    const { does, words } = line, [name = '', a = '', b = '', ...more] = words
    if (['if', 'or', 'do', 'else'].includes(does) ? !isInScript : false) return false
    if (!['if', 'or', 'do', 'else'].includes(does)) isInScript = false
    switch (does) {
      case 'event': return name.length >= 1 && name.length <= 60
      case 'army': return name.length >= 1 && name.length <= 60 && /^[\da-f]{6}$/i.test(a) && ++army === 1
      case 'beaten': return ['buildings', 'units', 'all', 'events'].includes(name)
      case 'place': return OWN.test(name) && WHERE.test(a) && isNumber(b, [1, 100]) && more.every(text => /^-?\d{1,4},-?\d{1,4}$/.test(text))
      case 'area': return OWN.test(name) && WHERE.test(a) && isNumber(b, [1, 5000])
      case 'way': return OWN.test(name) && [a, b, ...more].every(where => WHERE.test(where))
      case 'team': return SCRIPT.test(name) && name !== '' && ['', 'player'].includes(a) && (b === 'PackArmy' || (b === 'player<me>' && a === 'player')) && /^[\w.\-]{1,120}(?: [\w.\-]{1,120}){0,60}$/.test(more[0]!) && /^[01]$/.test(more[1]!) && more.slice(2).every(script => SCRIPT.test(script))
      case 'script':
        ;[isInScript, hasRoom] = [true, false]
        return SCRIPT.test(name) && name !== '' && WHOSE.includes(a) && ['once', 'again', 'called'].includes(b)
      case 'if':
        // Who makes somebody asks first how many there are.
        hasRoom ||= name === 'PLAYER_HAS_OBJECT_COMPARISON' && b === '0' && Number(more[0]!.replace(/\*<players>$/, '')) <= CROWD
        return isDeed(CONDITIONS, words)
      case 'or':
        // Then the other way has to ask it too: no set says that.
        if (hasRoom) return false
        return true
      case 'do': case 'else': return isDeed(ACTIONS, words) && (name !== 'CREATE_REINFORCEMENT_TEAM' || (does === 'do' && hasRoom && ++made <= 3000))
    }
  }
  return lines.find(line => !is(line)) ?? (lines.length > 0 && army !== 1 ? lines[0]! : null)
}
