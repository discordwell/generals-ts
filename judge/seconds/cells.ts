/**
 * What is measured: small games of one or a few things each, in a place of their own. Several lie side by side in one scene (pack.ts), as far apart as whoever is in them can see or shoot.
 * In a cell the one that is measured has number 1 and stands in the middle, looking to the east; the other one is 2.
 */
import { KindOfType as K } from '../../src/engine/all.ts'
import { armours, type Faction, isPlayers, type Kind, type WeaponKind } from './kinds.ts'
import { drive, harm, type Log, shots, stop, subdual, turret, type Values } from './reading.ts'
import type { Line } from './scene.ts'

/** Numbers and places of a cell as the scene has them. */
export interface Place { n: (number: number) => number; x: (dx: number) => number; y: (dy: number) => number }
export interface Cell {
  /** What it is about: fire, drive ... */
  about: string
  kind: Kind
  /** What else is told apart: at whom, which rank, with what. Together with the first two it is the name of the cell. */
  how: string
  /** From the middle, how far anything in it sees, shoots or goes. */
  reach: number
  /** Those of the players. All cells of a scene have the same. */
  upgrades?: readonly string[]
  /** The side whose player owns it, when that matters. */
  faction?: string
  /** It has the scene for itself, for what counts money or power. */
  alone?: boolean
  end: number
  lines: (at: Place) => Line[]
  read: (log: Log) => Values
}
export const nameOf = (cell: Cell): string => [cell.about, cell.kind.name, cell.how].filter(Boolean).join(' | ')

/** The order comes at this second. */
const ORDER = 1
const HEALTH = 100_000
const ANTI = { air: 1, ground: 2 }

export interface World { kinds: Kind[]; factions: Faction[]; targets: Record<string, Kind> }
export function worldOf(kinds: Kind[], factions: Faction[]): World {
  const first = (is: (kind: Kind) => boolean): Kind => kinds.find(kind => kind.makers.length > 0 && is(kind))!, soldier = first(kind => kind.is(K.KINDOF_INFANTRY, K.KINDOF_CAN_ATTACK))
  return {
    kinds, factions,
    targets: {
      soldier, tank: first(kind => kind.is(K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && !kind.flies && kind.template.getCrusherLevel() > 1),
      house: first(kind => soldier.makers.includes(kind.name)), aircraft: first(kind => kind.is(K.KINDOF_AIRCRAFT, K.KINDOF_VEHICLE) && kind.weapons.length === 0 && kind.moves),
    },
  }
}

const RANKS = ['', 'veteran', 'elite', 'hero']
/** With what else somebody is measured. */
interface With { rank?: number; upgrades?: readonly string[]; salvage?: number }
const say = ({ rank = 0, upgrades = [], salvage = 0 }: With): string => [RANKS[rank], ...upgrades, salvage ? `scrap ${salvage}` : ''].filter(Boolean).join(', ')
/** The one who is measured, as he stands there. */
const enter = (at: Place, kind: Kind, { rank = 0, upgrades = [], salvage = 0 }: With, angle = 0): Line[] => [
  [0, 'put', at.n(1), kind.name, 1, at.x(0), at.y(0), angle],
  ...(rank ? [[0, 'rank', at.n(1), rank] as Line] : []), ...upgrades.filter(name => !isPlayers(name)).map(name => [0, 'give', at.n(1), name] as Line), ...(salvage ? [[0, 'salvage', at.n(1), salvage] as Line] : []),
]
const players = ({ upgrades = [] }: With): { upgrades: readonly string[] } => ({ upgrades: upgrades.filter(isPlayers) })

/** How somebody stands to be shot at: near enough for all of his weapons that can. */
function distanceTo(kind: Kind, target: Kind): { distance: number; weapons: WeaponKind[] } | null {
  const mask = target.flies ? ANTI.air : ANTI.ground, weapons = kind.weapons.flatMap(set => set.weapons).filter(({ anti }) => anti & mask)
  if (!weapons.length) return null
  const near = Math.max(...weapons.map(({ least }) => least)), far = Math.min(...weapons.map(({ range }) => range).filter(range => range > near)), radii = kind.radius + target.radius
  return { distance: radii + Math.max(2, near < far ? near + 0.7 * (Math.min(far, 1000) - near) : near + 5), weapons }
}
/** As long as it takes to see the rhythm of all of them. */
const lasts = (weapons: readonly WeaponKind[]): number => (cycle => (cycle < 5 ? 12 : cycle < 13 ? 30 : cycle < 30 ? 70 : 140))(Math.max(...weapons.map(({ cycle }) => cycle)))

/** Shoots at somebody who stands still and does nothing. */
function fire(kind: Kind, target: Kind, how: string, what: With = {}, { about = 'fire', angle = 0, far = 0, health = HEALTH } = {}): Cell[] {
  const found = distanceTo(kind, target)
  if (!found) return []
  const { weapons } = found, distance = far || found.distance
  return [{
    about, kind, how: [how, say(what)].filter(Boolean).join(', '), reach: Math.max(kind.range, 100) + kind.radius + 40 + Math.max(0, distance - kind.range), ...players(what), end: lasts(weapons) + (far ? 15 : 0),
    // The target comes with the order, so that nobody shoots at it before.
    lines: at => [
      ...enter(at, kind, what, angle), [ORDER, 'put', at.n(2), target.name, 2, at.x(distance), at.y(0), Math.PI, ...(target.flies ? [target.height] : [])], [ORDER, 'health', at.n(2), health], ...(target.flies ? [] : [[ORDER, 'still', at.n(2)] as Line]),
      [0, 'watch', at.n(1)], [ORDER + (target.flies ? 0.1 : 0), 'attack', at.n(1), at.n(2)], // Only after a step it counts as something in the air.
    ],
    read: log => ({ ...shots(log, ORDER), ...harm(log, 2, ORDER, health), ...subdual(log, 2, ORDER), ...(about === 'fire' ? {} : { ...turret(log, 1, ORDER), ...(kind.moves ? drive(log, 1, ORDER) : {}) }) }),
  }]
}

/** Which kinds of cells there are, each with all of its things. */
export const EXPERIMENTS: Record<string, (kind: Kind, world: World) => Cell[]> = {
  /** Rate of fire, time of the first shot, flight and harm, at each rank and with each upgrade. */
  fire(kind, { targets }) {
    if (!kind.weapons.length) return []
    const withs: With[] = [0, 1, 2, 3].map(rank => ({ rank })), salvages = kind.weapons.some(({ when }) => /CRATEUPGRADE_TWO/.test(when)) ? [1, 2] : kind.weapons.some(({ when }) => /CRATEUPGRADE_ONE/.test(when)) ? [1] : []
    for (const upgrades of kind.upgrades) withs.push({ upgrades }, { upgrades, rank: 3 })
    if (kind.upgrades.length > 1) withs.push({ upgrades: [...new Set(kind.upgrades.flat())].sort(), rank: 3 })
    for (const salvage of salvages) withs.push({ salvage }, { salvage, rank: 3 })
    return withs.flatMap(what => Object.entries(targets).flatMap(([name, target]) => fire(kind, target, `at a ${name}`, what)))
  },
  /** The first shot at somebody behind it, beside it and out of reach. */
  aim(kind, { targets }) {
    return Object.entries(targets).filter(([name]) => name === 'tank' || name === 'aircraft').flatMap(([name, target]) => [
      ...fire(kind, target, `at a ${name} behind it`, {}, { about: 'aim', angle: Math.PI }), ...fire(kind, target, `at a ${name} beside it`, {}, { about: 'aim', angle: Math.PI / 2 }),
      ...(kind.moves && name === 'tank' && kind.range < 1000 ? fire(kind, target, `at a ${name} far away`, {}, { about: 'aim', far: kind.range + kind.radius + target.radius + 150 }) : []),
    ])
  },
  /** Setting off, speed, turning, stopping. */
  drive(kind) {
    if (!kind.moves || kind.is(K.KINDOF_STRUCTURE)) return []
    const withs: With[] = [{}, ...kind.upgrades.map(upgrades => ({ upgrades }))], cell = (how: string, what: With, end: number, more: (at: Place) => Line[], read: (log: Log) => Values, reach = 500): Cell => ({
      about: 'drive', kind, how: [how, say(what)].filter(Boolean).join(', '), reach, ...players(what), end, lines: at => [...enter(at, kind, what), [0, 'watch', at.n(1)], ...more(at)], read,
    })
    const start = kind.flies ? 5 : ORDER
    return [
      ...withs.map(what => cell('straight on', what, start + 25, at => [[start, 'move', at.n(1), at.x(400), at.y(0)]], log => drive(log, 1, start))),
      cell('back', {}, start + 15, at => [[start, 'move', at.n(1), at.x(-200), at.y(0)]], log => drive(log, 1, start), 300), cell('to the side', {}, start + 15, at => [[start, 'move', at.n(1), at.x(0), at.y(200)]], log => drive(log, 1, start), 300),
      cell('nearly dead', {}, start + 25, at => [[0, 'hurt', at.n(1), 0.05], [start, 'move', at.n(1), at.x(400), at.y(0)]], log => drive(log, 1, start)),
      cell('and stop', {}, start + 10, at => [[start, 'move', at.n(1), at.x(400), at.y(0)], [start + 3, 'stop', at.n(1)]], log => stop(log, 1, start + 3)),
    ]
  },
  /** Harm to each kind of armour, by the first one who has the weapon. */
  armour(kind, { kinds, targets }) {
    const mine = kind.weapons.flatMap(set => set.weapons.map(({ name }) => name)), isFirst = mine.some(name => firstWith(kinds).get(name) === kind)
    if (!isFirst) return []
    armoursOf ??= armours(kinds)
    return armoursOf.flatMap(({ armour, kind: target }) => (Object.values(targets).includes(target) ? [] : fire(kind, target, `${armour} of ${target.name}`, {}, { about: 'armour' })))
  },
}
let armoursOf: ReturnType<typeof armours> | undefined, firstOnes: Map<string, Kind> | undefined
function firstWith(kinds: Kind[]): Map<string, Kind> {
  if (!firstOnes) {
    firstOnes = new Map()
    for (const kind of kinds) for (const { weapons } of kind.weapons) for (const { name } of weapons) if (!firstOnes.has(name)) firstOnes.set(name, kind)
  }
  return firstOnes
}
