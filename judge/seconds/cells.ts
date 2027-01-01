/**
 * What is measured: small games of one or a few things each, in a place of their own. Several lie side by side in one scene (pack.ts), as far apart as whoever is in them can see or shoot.
 * In a cell the one that is measured has number 1 and stands in the middle, looking to the east; the other one is 2.
 */
import { KindOfType as K } from '../../src/engine/all.ts'
import { type Faction, isPlayers, type Kind, needs, type Offer, offers, type WeaponKind } from './kinds.ts'
import type { Log, Values } from './reading.ts'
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
  /** What holds for the players, as lines of a scene: all cells of one have the same. */
  shared?: readonly string[]
  /** Sciences without which something cannot be ordered. Others in the scene may have them too. */
  sciences?: readonly string[]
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
export const ORDER = 1
export const HEALTH = 100_000
export const ANTI = { air: 1, ground: 2 }

export interface World { kinds: Kind[]; factions: Faction[]; targets: Record<string, Kind>; /** What each side can have. */ sides: { faction: Faction; offers: Offer[] }[] }
export function worldOf(kinds: Kind[], factions: Faction[]): World {
  const first = (is: (kind: Kind) => boolean): Kind => kinds.find(kind => kind.makers.length > 0 && is(kind))!, soldier = first(kind => kind.is(K.KINDOF_INFANTRY, K.KINDOF_CAN_ATTACK))
  return {
    kinds, factions, sides: factions.map(faction => ({ faction, offers: offers(faction, kinds) })),
    targets: {
      soldier, tank: first(kind => kind.is(K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && !kind.flies && kind.template.getCrusherLevel() > 1),
      house: first(kind => soldier.makers.includes(kind.name)), aircraft: first(kind => kind.is(K.KINDOF_AIRCRAFT, K.KINDOF_VEHICLE) && kind.weapons.length === 0 && kind.moves),
    },
  }
}

export const RANKS = ['', 'veteran', 'elite', 'hero']
/** With what else somebody is measured. */
export interface With { rank?: number; upgrades?: readonly string[]; salvage?: number; bonus?: string }
export const say = ({ rank = 0, upgrades = [], salvage = 0, bonus = '' }: With): string => [RANKS[rank], ...upgrades, salvage ? `scrap ${salvage}` : '', bonus].filter(Boolean).join(', ')
/** The one who is measured, as he stands there. */
export const enter = (at: Place, kind: Kind, { rank = 0, upgrades = [], salvage = 0, bonus = '' }: With, angle = 0): Line[] => [
  // What flies begins in the air: on the ground some want an airfield.
  [0, 'put', at.n(1), kind.name, 1, at.x(0), at.y(0), angle, ...(kind.flies && kind.moves ? [kind.height] : [])],
  ...(rank ? [[0, 'rank', at.n(1), rank] as Line] : []), ...upgrades.filter(name => !isPlayers(name)).map(name => [0, 'give', at.n(1), name] as Line), ...(salvage ? [[0, 'salvage', at.n(1), salvage] as Line] : []), ...(bonus ? [[ORDER, 'bonus', at.n(1), bonus] as Line] : []),
]
export const players = ({ upgrades = [] }: With): { shared: readonly string[] } => ({ shared: upgrades.filter(isPlayers).map(name => `upgrade 1 ${name}`) })

/** How somebody stands to be shot at: near enough for all of his weapons that can. */
export function distanceTo(kind: Kind, target: Kind): { distance: number; weapons: WeaponKind[] } | null {
  const mask = target.flies ? ANTI.air : ANTI.ground, weapons = kind.weapons.flatMap(set => set.weapons).filter(({ anti }) => anti & mask)
  if (!weapons.length) return null
  const near = Math.max(...weapons.map(({ least }) => least)), far = Math.min(...weapons.map(({ range }) => range).filter(range => range > near)), radii = kind.radius + target.radius
  return { distance: radii + Math.max(2, near < far ? near + 0.7 * (Math.min(far, 1000) - near) : near + 5), weapons }
}
/** As long as it takes to see the rhythm of all of them. */
export const lasts = (weapons: readonly WeaponKind[]): number => (cycle => (cycle < 5 ? 12 : cycle < 13 ? 30 : cycle < 30 ? 70 : 140))(Math.max(...weapons.map(({ cycle }) => cycle)))


export type Experiment = (kind: Kind, world: World) => Cell[]
/** A cell with 1 in it, for whoever only has to say what happens and what is to be read. */
export const cellOf = (about: string, kind: Kind, how: string, cell: Omit<Cell, 'about' | 'kind' | 'how'>): Cell => ({ about, kind, how, ...cell })
/** Finished buildings of player 1 in a row to the south, so that `kind` may be had. Their numbers begin at 50. */
export function standing(at: Place, kind: Kind, kinds: readonly Kind[], without: readonly Kind[] = []): Line[] {
  const { things } = needs(kind, kinds)
  let x = 0
  return [...things].filter(other => !without.includes(other)).map((other, i): Line => [0, 'put', at.n(50 + i), other.name, 1, at.x((x += 2 * other.radius + 20) - other.radius - 200), at.y(-280), 0])
}
