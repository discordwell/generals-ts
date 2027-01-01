// Ours and not translated: what a game forbids or limits beside its rules, as people who play against each other agree on it, and whether the known faults of the original are repaired in it.
// GameInfo carries both, GameLogic::startNewGame puts them into force. docs/pro-rules.md says of each rule exactly what it does, and docs/repairs.md of each repair.

import { RULES_ORIGINAL } from './large.ts'

/**
 * The number of the repairs. A game by the rules "Optimized" has the newest from its start, and one by those of the original has none (0), as have recordings and saved games from before. A later repair makes
 * the number one higher and asks for it by name, `Pro.repairs >= 6`, so that an older game goes on as it was.
 */
export const REPAIRS = 9
export const repairsOf = (rules: number): number => rules === RULES_ORIGINAL ? 0 : REPAIRS

/**
 * All rules by the name that a game says them with. The number is the highest that the rule can have: 1 is a rule that is there or not. Recordings hold these names, so they stay, and each keeps its meaning.
 */
export const PRO_RULES = {
  noSuperweapons: 1,
  /** Who may have one silo all the same, for its upgrades: 1 China and its Tank General, 2 every Chinese general */
  silos: 2,
  /** The Superweapon General may have one particle cannon all the same. */
  oneCannon: 1,
  noAuroras: 1,
  noDemoBikes: 1,
  noDemolitions: 1,
  noNukeMigs: 1,
  noNeutron: 1,
  noStealthComanches: 1,
  /** From here on the most that a player may have at once */
  combatChinooks: 99,
  humvees: 99,
  battleBuses: 99,
  nukeCannons: 99,
  hackers: 99,
  blackMarkets: 99,
  dropZones: 99,
  /** The rank from which the Air Force General may choose it */
  carpetBombing: 8,
  noAircraft: 1,
  /** So many minutes nobody can harm another player who is not his ally. */
  truce: 60,
  /** Thousands. Zero Hour has a choice of its own for it. */
  startingMoney: 999,
  /** So many soldiers, vehicles and aircraft each player may have in all, without those who build and gather. For a host whose machine, or whose guests', bears no more. */
  units: 2000,
  /** The places of the map that say so (`readLimit`) let each player build only so many defences there. Only the engine in Rust keeps it, so nobody plays by it who has not that one. */
  placedDefences: 1,
} as const

/** What the first game has of it. The others would change nothing there. */
export const RULES_OF_GENERALS: ReadonlySet<string> = new Set(['noSuperweapons', 'silos', 'noAuroras', 'humvees', 'nukeCannons', 'hackers', 'blackMarkets', 'dropZones', 'noAircraft', 'truce', 'startingMoney', 'units'])

export type ProRule = keyof typeof PRO_RULES
export type ProRules = Record<ProRule, number>

const names = Object.keys(PRO_RULES) as ProRule[]
const noRules = (): ProRules => Object.fromEntries(names.map(name => [name, 0])) as ProRules

/** The rules of the game that runs, 0 for each that it does not have, and whether it has any. Set when a game starts, before the map loads, and taken back at the end of GameEngine::reset, as Large. */
export const Pro: ProRules & { on: boolean; repairs: number } = { on: false, repairs: 0, ...noRules() }

/** As settings, recordings, saved games and rooms say them: names with a comma between them, and behind the name its number if it can be above 1. Without any it is ''. */
export function writeProRules(rules: Partial<ProRules>): string {
  return names.filter(name => rules[name]).map(name => PRO_RULES[name] as number > 1 ? `${name}${rules[name]}` : name).join(',')
}

/** null when there is a rule or a number in it that this program does not know: such a game cannot be played here. */
export function readProRules(text: string): ProRules | null {
  const rules = noRules()
  if (text === '') return rules
  for (const word of text.split(',')) {
    const [, name, number] = /^([a-zA-Z]+)(\d{0,4})$/.exec(word) ?? []
    if (name === undefined || !Object.hasOwn(PRO_RULES, name)) return null
    const most: number = PRO_RULES[name as ProRule]
    if ((number === '') !== (most === 1)) return null
    const value = number === '' ? 1 : Number(number)
    if (value < 1 || value > most) return null
    rules[name as ProRule] = value
  }
  return rules
}

export function enforceProRules(text: string, repairs: number): void {
  Object.assign(Pro, readProRules(text) ?? noRules())
  Pro.on = writeProRules(Pro) !== ''
  Pro.repairs = repairs
}

/** What a place of a map can limit, as `LIMITED` in rust/economy/src/countforbidden.rs: defences are all that the game calls so, guns, bunkers, tunnels and towers */
export const LIMITED = ['defences', 'superweapons', 'buildings'] as const
export interface Limit { most: number; what: (typeof LIMITED)[number]; place: string }
/** An area of a map says it by its name, "Limit 2 defences: Middle", so every editor can set one. Null for every other name. */
export function readLimit(area: string): Limit | null {
  const [, most, what, place = ''] = /^Limit (\d{1,2}) ([a-z]+)(?::(.*))?$/.exec(area) ?? []
  const kind = LIMITED.find(it => it === what)
  return kind ? { most: Number(most), what: kind, place: place.trim() } : null
}
export const writeLimit = ({ most, what, place }: Limit): string => `Limit ${most} ${what}: ${place}`
/** As a player reads it */
export const sayLimit = ({ most, what, place }: Limit): string => `${most === 0 ? `No ${what}` : `No more than ${most} ${most === 1 ? what.slice(0, -1) : what} each`} here${place && ` (${place})`}`
