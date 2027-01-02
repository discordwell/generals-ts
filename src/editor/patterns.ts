// What one puts in with one click: an ambush, a wave, help, somebody who talks, a task, a clock, won and lost. Each is a few groups, places, texts and scripts of the original's own sentences, and nothing that one could not also write by hand.

import { THEN, WHEN, say } from './blanks.ts'
import { freeName, nextArea, nextWayPoint } from './deeds.ts'
import { type Change, inOrder } from './doc.ts'
import type { MapData, Props, Script, Sentence, Side, Spot } from './map.ts'
import { usesOf } from './names.ts'
import { EARLY } from '../packs/campaign.ts'
import { enemyOf, nameOf, playerOf, setCount, withLater } from './people.ts'

/** What a pattern has to know of the map and the game */
export interface Ground {
  readonly map: MapData
  newId(): number
  /** A soldier whom this side can have, by his name in the game's files */
  soldierOf(side: Side): string
}
export type PatternName = 'ambush' | 'wave' | 'help' | 'talk' | 'task' | 'clock' | 'won' | 'reached' | 'early' | 'lost'
export interface Pattern {
  readonly title: string
  readonly about: string
  /** What to click on, one after the other. Who leaves out one that `isOptional` gets it without. */
  readonly asks: readonly { readonly says: string; readonly isOptional?: boolean }[]
  /** `show` is the script that one sees then. */
  make(ground: Ground, spots: readonly (Spot | null)[]): { readonly changes: Change[]; readonly show: number }
}

const YOU = '<Local Player>'
/** So far from the middle of a new area its corners are. */
const WIDE = 100

/** Puts a pattern together, and gives each thing a number and a name that nobody has. */
class Making {
  readonly changes: Change[] = []
  show = 0
  private declare readonly ground: Ground
  private declare readonly taken: Set<string>
  private declare readonly owner: Side
  private point: number
  private area: number
  private at: number

  constructor(ground: Ground) {
    const { map } = ground, owner = playerOf(map) ?? inOrder(map.sides)[0]
    if (!owner) throw new Error('There is nobody on this map yet.')
    this.ground = ground
    this.owner = owner
    this.taken = new Set(usesOf(map).map(({ name }) => name))
    this.point = nextWayPoint(map)
    this.area = nextArea(map)
    this.at = Math.max(-1, ...[...map.scripts.values(), ...map.folders.values()].filter(({ side }) => side === owner.id).map(({ at }) => at)) + 1
  }
  /** 'Ambush 1', and then 'Ambush 2' */
  name(stem: string): string {
    const name = freeName(this.taken, `${stem} 1`)
    this.taken.add(name)
    return name
  }
  private add(change: Change): void { this.changes.push(change) }
  text(name: string, text: string): string {
    const free = freeName(this.taken, `${name}: text`)
    this.taken.add(free)
    this.add({ in: 'texts', was: null, is: { id: this.ground.newId(), name: free, text } })
    return free
  }
  areaAround(name: string, [x, y]: Spot): void {
    const points = [[-WIDE, -WIDE], [WIDE, -WIDE], [WIDE, WIDE], [-WIDE, WIDE]].map(([dx, dy]) => ({ x: Math.round(x + dx!), y: Math.round(y + dy!), z: 0 }))
    this.add({ in: 'areas', was: null, is: { id: this.ground.newId(), name, layer: '', number: this.area++, isWater: false, isRiver: false, riverStart: 0, points } })
  }
  wayPoint(name: string, [x, y]: Spot): string {
    this.add({ in: 'things', was: null, is: { id: this.ground.newId(), name: '*Waypoints/Waypoint', x, y, z: 0, angle: 0, flags: 0, props: { waypointID: this.point++, waypointName: name } } })
    return name
  }
  group(name: string, side: Side, props: Props): void { this.add({ in: 'teams', was: null, is: { id: this.ground.newId(), props: { teamName: name, teamOwner: nameOf(side), ...props } } }) }
  members(group: string, side: Side, count: number, at: Spot, looksAt: Spot | null, mood: number): void {
    for (const change of setCount(this.ground.map, this.ground.newId, group, this.ground.soldierOf(side), count, at, looksAt ?? undefined)) {
      this.add(change.in === 'things' && change.is ? { ...change, is: { ...change.is, props: { ...change.is.props, objectAggressiveness: mood } } } : change)
    }
  }
  script(name: string, when: readonly Sentence[], then: readonly Sentence[], more: Partial<Script> = {}): void {
    const id = this.ground.newId()
    this.show ||= id
    this.add({ in: 'scripts', was: null, is: { ...NEW, name, when: [when], then, id, side: this.owner.id, folder: 0, at: this.at++, ...more } })
  }
  done(): { changes: Change[]; show: number } { return { changes: this.changes, show: this.show } }
}
/** A script that says nothing yet */
export const NEW: Omit<Script, 'id' | 'side' | 'folder' | 'at' | 'name'> = {
  comment: '', commentWhen: '', commentThen: '', isActive: true, isOnce: true, easy: true, medium: true, hard: true, isSubroutine: false, every: 0, when: [[say(WHEN, 'CONDITION_TRUE')]], then: [], otherwise: [],
}
const always = (): Sentence => say(WHEN, 'CONDITION_TRUE')
const comesInto = (area: string): Sentence => say(WHEN, 'SKIRMISH_PLAYER_HAS_UNITS_IN_AREA', YOU, area)
const reads = (text: string): Sentence => say(THEN, 'DISPLAY_TEXT', text)

/** Whom the player fights. Without one there is nobody to wait behind a wood. */
function foe({ map }: Ground): Side {
  const side = enemyOf(map)
  if (!side) throw new Error('There is no enemy on this map yet. Add one at "Who is in it".')
  return side
}
/** A group that comes again and again, or once */
function comes(ground: Ground, make: Making, name: string, side: Side, [from, to]: readonly (Spot | null)[], hunts: boolean): void {
  make.wayPoint(`${name}: from`, from!)
  make.wayPoint(`${name}: to`, to!)
  make.group(name, side, { ...withLater({}, 1, ground.soldierOf(side), 6), teamIsSingleton: false, teamMaxInstances: 50, teamReinforcementOrigin: `${name}: from`, ...hunts ? { teamOnIdleScript: `${name}: there` } : {} })
}

/** So many seconds one has for a text before the next one comes. */
const READS = 8
/** How the script is called that says after how long */
const AFTER = ': after'
/** What everybody reads at the beginning. The first text comes at once, and each further one some seconds behind the one before. */
function begins({ map }: Ground, make: Making, name: string, then: readonly Sentence[]): void {
  const before = [...map.scripts.values()].filter(script => script.when.flat().every(({ name }) => name === 'CONDITION_TRUE') && (script.name.endsWith(AFTER) || script.then.some(({ name }) => name === 'DISPLAY_TEXT'))).length
  if (before === 0) return make.script(name, [always()], then)
  make.script(name, [say(WHEN, 'TIMER_EXPIRED', name)], then)
  make.script(`${name}${AFTER}`, [always()], [say(THEN, 'SET_MILLISECOND_TIMER', name, before * READS)])
}

export const PATTERNS: Readonly<Record<PatternName, Pattern>> = {
  ambush: {
    title: 'Ambush', about: 'A group hides, and attacks whoever of yours comes into an area.',
    asks: [{ says: 'Click where they hide.' }, { says: 'Click where somebody of yours has to come by.' }],
    make(ground, [hide, trap]) {
      const make = new Making(ground), side = foe(ground), name = make.name('Ambush')
      make.group(name, side, { teamIsSingleton: true })
      make.members(name, side, 6, hide!, trap!, -1)
      make.areaAround(name, trap!)
      make.script(name, [comesInto(name)], [say(THEN, 'TEAM_SET_ATTITUDE', name, 2), say(THEN, 'TEAM_ATTACK_AREA', name, name), reads(make.text(name, 'They were waiting for us.'))])
      return make.done()
    },
  },
  wave: {
    title: 'Wave', about: 'A group of theirs comes again and again, and looks for you.',
    asks: [{ says: 'Click where they come from.' }, { says: 'Click where they go.' }],
    make(ground, spots) {
      const make = new Making(ground), side = foe(ground), name = make.name('Wave')
      comes(ground, make, name, side, spots, true)
      make.script(name, [say(WHEN, 'TIMER_EXPIRED', name)], [say(THEN, 'CREATE_REINFORCEMENT_TEAM', name, `${name}: to`), say(THEN, 'SET_MILLISECOND_TIMER', name, 60)], { isOnce: false })
      make.script(`${name}: first`, [always()], [say(THEN, 'SET_MILLISECOND_TIMER', name, 60)])
      make.script(`${name}: there`, [always()], [say(THEN, 'TEAM_HUNT', '<This Team>')], { isOnce: false, isSubroutine: true })
      return make.done()
    },
  },
  help: {
    title: 'Help arrives', about: 'A group comes that is yours then.',
    asks: [{ says: 'Click where they come from.' }, { says: 'Click where they go.' }],
    make(ground, spots) {
      const make = new Making(ground), side = playerOf(ground.map), name = make.name('Help')
      if (!side) throw new Error('Nobody plays on this map yet. Say who at "Who is in it".')
      comes(ground, make, name, side, spots, false)
      const [x, y] = spots[1]!
      make.script(name, [say(WHEN, 'TIMER_EXPIRED', name)], [say(THEN, 'CREATE_REINFORCEMENT_TEAM', name, `${name}: to`), say(THEN, 'RADAR_CREATE_EVENT', { x, y, z: 0 }), reads(make.text(name, 'Help is here.'))])
      make.script(`${name}: first`, [always()], [say(THEN, 'SET_MILLISECOND_TIMER', name, 120)])
      return make.done()
    },
  },
  talk: {
    title: 'Somebody talks', about: 'Everybody reads a text, and hears it if it has a voice.',
    asks: [{ says: 'Click where somebody of yours has to come by. Esc: it is said at the beginning.', isOptional: true }],
    make(ground, [spot]) {
      const make = new Making(ground), name = make.name('Talk')
      const words = [reads(make.text(name, 'Ines: I have been here before.'))]
      if (spot) {
        make.areaAround(name, spot)
        make.script(name, [comesInto(name)], words)
      } else begins(ground, make, name, words)
      return make.done()
    },
  },
  task: {
    title: 'Task, and done', about: 'Tells what to do, and marks it as done when somebody of yours is there.',
    asks: [{ says: 'Click where somebody of yours has to go.' }],
    make(ground, [spot]) {
      const make = new Making(ground), name = make.name('Task'), [x, y] = spot!
      make.areaAround(name, spot!)
      begins(ground, make, name, [reads(make.text(name, 'Your task: get to the place on your map.')), say(THEN, 'RADAR_CREATE_EVENT', { x, y, z: 0 })])
      make.script(`${name}: done`, [comesInto(name)], [say(THEN, 'SET_FLAG', `${name}: done`, 1), reads(make.text(`${name}: done`, 'Done.'))])
      return make.done()
    },
  },
  clock: {
    title: 'Clock', about: 'Runs down where everybody sees it. What happens then is yours to say.', asks: [],
    make(ground) {
      const make = new Making(ground), name = make.name('Clock')
      make.script(name, [always()], [say(THEN, 'SET_MILLISECOND_TIMER', name, 300), say(THEN, 'DISPLAY_COUNTDOWN_TIMER', name, make.text(name, 'Time left'))])
      make.script(`${name}: over`, [say(WHEN, 'TIMER_EXPIRED', name)], [say(THEN, 'HIDE_COUNTDOWN_TIMER', name), reads(make.text(`${name}: over`, 'The time is over.'))])
      return make.done()
    },
  },
  won: {
    title: 'Won: nobody of theirs is left', about: 'The mission is won when the enemy has nothing any more.', asks: [],
    make(ground) {
      const make = new Making(ground)
      make.script(make.name('Won'), [say(WHEN, 'PLAYER_ALL_DESTROYED', nameOf(foe(ground)))], [say(THEN, 'VICTORY')])
      return make.done()
    },
  },
  reached: {
    title: 'Won: somebody gets there', about: 'The mission is won when somebody of yours reaches a place.', asks: [{ says: 'Click where somebody of yours has to get.' }],
    make(ground, [spot]) {
      const make = new Making(ground), name = make.name('Won')
      make.areaAround(name, spot!)
      make.script(name, [comesInto(name)], [say(THEN, 'VICTORY')])
      return make.done()
    },
  },
  early: {
    title: 'Won early: somebody gets there', about: 'The mission is won in another way, and a campaign may go on elsewhere then.', asks: [{ says: 'Click where somebody of yours has to get.' }],
    make(ground, [spot]) {
      const make = new Making(ground), name = make.name('Won early')
      make.areaAround(name, spot!)
      make.script(name, [comesInto(name)], [say(THEN, 'SET_FLAG', EARLY, 1), say(THEN, 'VICTORY')])
      return make.done()
    },
  },
  lost: {
    title: 'Lost: nobody of yours is left', about: 'The mission is lost when you have nothing any more.', asks: [],
    make(ground) {
      const make = new Making(ground)
      make.script(make.name('Lost'), [say(WHEN, 'PLAYER_ALL_DESTROYED', YOU)], [say(THEN, 'DEFEAT')])
      return make.done()
    },
  },
}
