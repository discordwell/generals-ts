// What the events of a set do, for everybody who is asked to play with it: when, and what somebody gets, loses or wins by it. It is read from the lines that the engines will follow (src/engine/events.ts) and not from the words of whoever
// has written them, so nothing in them can stay unsaid.

import { type Change, type EventLine, isEventWord, PACK_ARMY } from '../engine/all.ts'
import type { ActionName, ConditionName } from './deeds.ts'
import type { Difference } from './differences.ts'
import type { Names } from './names.ts'

const HOW = ['less than', 'at most', 'exactly', 'at least', 'more than', 'not'] as const
const seconds = (turns: string): string => `${Number((Number(turns) / 30).toPrecision(3))} s`

class Teller {
  private readonly names: Names
  private readonly army: string
  private readonly lists = new Map<string, string[]>()
  private readonly teams = new Map<string, string>()
  private readonly places = new Map<string, string>()
  constructor(names: Names, lines: readonly EventLine[]) {
    this.names = names
    this.army = lines.find(({ does }) => does === 'army')?.words[0] ?? ''
    for (const { does, words } of lines) {
      if (does === 'do' && words[0] === 'OBJECTLIST_ADDOBJECTTYPE') this.lists.set(words[1]!, [...this.lists.get(words[1]!) ?? [], words[2]!])
      else if (does === 'team') this.teams.set(words[0]!, words[3]!)
      else if (does === 'place' || does === 'area' || does === 'way') this.places.set(words[0]!, words.slice(1, does === 'way' ? undefined : 2).map(placeTold).join(', '))
    }
  }
  private who(side: string): string {
    return side === PACK_ARMY ? this.army : { '<me>': 'him', '<enemy>': 'each of his enemies', '<ally>': 'each of his allies', '<player>': 'everybody' }[side.replace('player', '')] ?? side
  }
  private things(all: string): string { return [...new Set(all.split(' ').flatMap(name => this.lists.get(name) ?? [name]).map(name => this.names.titleOf('Object', name)))].join(' or ') }
  private place(name: string): string { return this.places.get(name.replace(/<\w+ start>/, '<start>').replace(/ \d+$/, '')) ?? name }
  counter(name: string): string { return name.replace(/^Pack\.(c\.)?/, '').replace(/\.<\w+>$/, '') }

  /** null: only the scripts of the set know of each other by it. */
  asked([name, ...w]: readonly string[]): string | null {
    const [a = '', b = '', c = '', d = '', e = ''] = w
    switch (name as ConditionName) {
      case 'CONDITION_TRUE': case 'FLAG': case 'TIMER_EXPIRED': case 'TEAM_STATE_IS': return null
      case 'COUNTER': return a.startsWith('Pack.c.') ? `${this.counter(a)} ${HOW[Number(b)]} ${c}` : null
      case 'PLAYER_ALL_DESTROYED': return `${this.who(a)} ${a === PACK_ARMY ? 'is gone' : 'has nothing left'}`
      // The original asks whether the number is less than what he has.
      case 'PLAYER_HAS_CREDITS': return `money of ${this.who(c)} ${HOW[[4, 3, 2, 1, 0, 5][Number(b)]!]} $${a}`
      case 'PLAYER_HAS_OBJECT_COMPARISON': return `${this.who(a)} has ${HOW[Number(b)]} ${c.replace('*<players>', ' for each player')} ${this.things(d)}`
      case 'PLAYER_LOST_OBJECT_TYPE': return `${this.who(a)} loses ${this.things(b)}`
      case 'PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS': return `${this.who(a)} has ${b} buildings at most`
      case 'PLAYER_HAS_POWER': return `${this.who(a)} has power`
      case 'PLAYER_HAS_NO_POWER': return `${this.who(a)} has too little power`
      case 'PLAYER_ACQUIRED_SCIENCE': return `${this.who(a)} chooses ${this.names.titleOf('Science', b)}`
      case 'PLAYER_BUILT_UPGRADE': return `${this.who(a)} finishes ${this.names.titleOf('Upgrade', b)}`
      case 'PLAYER_TRIGGERED_SPECIAL_POWER': return `${this.who(a)} uses ${this.names.titleOf('SpecialPower', b)}`
      case 'PLAYER_HAS_SCIENCEPURCHASEPOINTS': return `${this.who(a)} has ${b} points to spend`
      case 'PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA': return `${this.who(a)} has ${HOW[Number(b)]} ${c} ${this.things(d)} at ${this.place(e)}`
      case 'PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA': return `${this.who(a)} is ${b === '2' && c === '0' ? 'not ' : b === '3' && c === '1' ? '' : `with ${HOW[Number(b)]} ${c} units `}at ${this.place(e)}`
      case 'SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS': return `${this.who(a)} has captured ${HOW[Number(b)]} ${c}`
      case 'SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED': return `${this.who(a)} holds ${HOW[Number(b)]} ${c} buildings with soldiers in them`
      case 'TEAM_ENTERED_AREA_PARTIALLY': return `${this.things(this.teams.get(a) ?? a)} comes to ${this.place(b)}`
      case 'TEAM_ATTACKED_BY_PLAYER': return 'he has killed it'
    }
    return [name, ...w].join(' ')
  }
  done([name, ...w]: readonly string[]): string | null {
    const [a = '', b = '', c = ''] = w
    switch (name as ActionName) {
      case 'SET_FLAG': case 'STOP_TIMER': case 'CALL_SUBROUTINE': case 'OBJECTLIST_ADDOBJECTTYPE': case 'TEAM_SET_STATE': case 'HIDE_COUNTDOWN_TIMER': case 'DISPLAY_COUNTER': case 'DISPLAY_COUNTDOWN_TIMER': return null
      case 'SET_TIMER': return /\.clock(\.<me>)?$/.test(a) && Number(b) > 1 ? `after ${seconds(b)}` : null
      case 'SET_COUNTER': return a.startsWith('Pack.c.') ? `${this.counter(a)} ${b}` : null
      case 'INCREMENT_COUNTER': return b.startsWith('Pack.c.') ? `${this.counter(b)} ${Number(a) < 0 ? '' : '+'}${a}` : null
      case 'CREATE_REINFORCEMENT_TEAM': return `${this.things(this.teams.get(a) ?? a)} at ${this.place(b)}`
      case 'TEAM_FOLLOW_WAYPOINTS': case 'MOVE_TEAM_TO': return `goes to ${this.place(b)}`
      case 'TEAM_ATTACK_AREA': return `attacks ${this.place(b)}`
      case 'TEAM_GUARD_AREA': return `guards ${this.place(b)}`
      case 'TEAM_HUNT': return 'looks for somebody to fight'
      case 'TEAM_DELETE': return a === '<This Team>' ? 'it goes' : 'all that he began with goes'
      case 'PLAYER_GIVE_MONEY': return `${b.startsWith('-') ? `-$${b.slice(1)}` : `$${b}`} for ${this.who(a)}`
      case 'PLAYER_GRANT_SCIENCE': return `${this.names.titleOf('Science', b)} for ${this.who(a)}`
      case 'PLAYER_RECEIVE_UPGRADE': return `${this.names.titleOf('Upgrade', b)} for ${this.who(a)}`
      case 'PLAYER_ADD_SKILLPOINTS': return `${b} experience for ${this.who(a)}`
      case 'PLAYER_KILL': return `${this.who(a)} loses everything`
      case 'PLAYER_ENABLE_BASE_CONSTRUCTION': return `${this.who(a)} may build`
      case 'PLAYER_DISABLE_BASE_CONSTRUCTION': return `${this.who(a)} may not build`
      case 'PLAYER_ENABLE_UNIT_CONSTRUCTION': return `${this.who(a)} may train`
      case 'PLAYER_DISABLE_UNIT_CONSTRUCTION': return `${this.who(a)} may not train`
      case 'MAP_REVEAL_ALL': return `${this.who(a)} sees the whole map`
      case 'MAP_REVEAL_AT_WAYPOINT': return `${this.who(c)} sees ${this.place(a)}`
      case 'VICTORY': return 'the game is won'
      case 'DEFEAT': return 'the game is lost for all'
      case 'DISPLAY_TEXT': return 'words on the screen'
      case 'PLAY_SOUND_EFFECT': return 'a sound'
    }
    return [name, ...w].join(' ')
  }
}
function placeTold(where: string): string {
  const [kind, a, b] = where.split(':'), name = where.slice(where.indexOf(':') + 1).replace(/^\d+:/, '').replace(/^Player_(?:<start>|\d+)_Start$/, 'his start')
  return kind === 'map' ? `${a}%, ${b}% of the map` : kind === 'at' ? `${a}, ${b}` : kind === 'front' ? `a place before ${name}` : kind === 'edge' ? `the edge near ${name}` : name
}

/** Whether the same counter is asked for more than two heights in the lines: somebody comes more often the higher it is. */
function isGrowing(lines: readonly EventLine[], [, counter, how]: readonly string[]): boolean {
  return new Set(lines.filter(({ does, words }) => does === 'if' && words[0] === 'COUNTER' && words[1] === counter && words[2] === how).map(({ words }) => words[3])).size > 2
}
const FOR: Record<string, string> = { '': '', player: 'for each player', human: 'for each person', computer: 'for each computer', alone: '' }
/** An event in a line, and what belongs to none of them in one of its own. So many of one kind stand as one with a number before it. */
export function eventsTold(names: Names, changes: readonly Change[]): Difference[] {
  const lines = changes.filter((change): change is EventLine => isEventWord(change.does)), teller = new Teller(names, lines), titles = lines.filter(({ does }) => does === 'event').map(({ words }) => words[0]!)
  const events = new Map<string, { whose: Set<string>; asks: Set<string>; grows: Set<string>; does: Map<string, number> }>()
  let its = { whose: new Set<string>(), asks: new Set<string>(), grows: new Set<string>(), does: new Map<string, number>() }
  let isAlone = false
  for (const { does, words } of lines) {
    if (does === 'script') {
      const number = /^Pack\.e(\d+)\./.exec(words[0]!)?.[1], title = (number && titles[Number(number) - 1]) ?? ''
      its = events.get(title) ?? { whose: new Set(), asks: new Set(), grows: new Set(), does: new Map() }
      events.set(title, its)
      isAlone = words[1] === 'alone'
      if (title !== '') its.whose.add(FOR[words[1]!] ?? words[1]!)
    } else if (does === 'if') {
      const asked = teller.asked(words)
      // Of a number that grows with a counter each step asks for one more.
      if (asked !== null && words[0] === 'COUNTER' && isGrowing(lines, words)) its.grows.add(teller.counter(words[1]!))
      else if (asked !== null) its.asks.add(asked)
    } else if (does === 'do' || does === 'else') {
      const done = teller.done(words)
      if (done !== null) its.does.set(`${done}${isAlone ? ' if he has no enemy' : ''}`, (its.does.get(done) ?? 0) + 1)
    }
  }
  const beaten = lines.find(({ does }) => does === 'beaten')?.words[0], army = lines.find(({ does }) => does === 'army')?.words[0]
  const rules = { buildings: '', units: 'who has no units left has lost', all: 'who has nothing at all left has lost', events: 'nobody has lost before an event says so' }[beaten ?? 'buildings'] ?? ''
  const out: Difference[] = [...events].filter(([title, { does }]) => title !== '' && does.size > 0).map(([title, { whose, asks, grows, does }]) => ({
    title, sides: [], what: [...[...whose].filter(Boolean), ...(asks.size === 0 ? [] : [`when ${[...asks].join(', ')}`]), ...[...grows].map(name => `more with each ${name}`), ...[...does].map(([what, times]) => (times > 1 && !/^(after|words)/.test(what) ? `up to ${times} × ${what}` : what))],
  }))
  const more = events.get('')
  if (army !== undefined && lines.some(({ words }) => words.includes(PACK_ARMY))) out.push({ title: army, sides: [], what: ['everybody\'s enemy, and nobody plays it'] })
  if (rules !== '' || (more && more.does.size > 0)) out.push({ title: 'The game', sides: [], what: [rules, ...(more ? [...more.does.keys()] : [])].filter(Boolean) })
  return out
}
