// Ours and not translated: what a game forbids or limits beside its rules, as people who play against each other agree on it. GameInfo carries it, GameLogic::startNewGame puts it into force.
// docs/pro-rules.md says of each rule exactly what it does.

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
  /** What the known faults of the original give a player who uses them */
  faultsClosed: 1,
} as const

/** What the first game has of it. The others would change nothing there. */
export const RULES_OF_GENERALS: ReadonlySet<string> = new Set(['noSuperweapons', 'silos', 'noAuroras', 'humvees', 'nukeCannons', 'hackers', 'blackMarkets', 'dropZones', 'noAircraft', 'faultsClosed'])

const USUAL = 'noSuperweapons,silos1,oneCannon,noAuroras,noDemoBikes,noDemolitions,noNukeMigs'
/** Ready sets, as people play them */
export const PRO_SETS: readonly (readonly [name: string, rules: string])[] = [
  ['None', ''],
  ['Usual', USUAL],
  ['Free for all', `${USUAL},noStealthComanches,combatChinooks2,carpetBombing3`],
  ['Teams', 'noSuperweapons,silos1,noAuroras,noDemoBikes,noNukeMigs,noStealthComanches,combatChinooks2,carpetBombing3'],
  ['Tournament', 'faultsClosed'],
]

export type ProRule = keyof typeof PRO_RULES
export type ProRules = Record<ProRule, number>

const names = Object.keys(PRO_RULES) as ProRule[]
const noRules = (): ProRules => Object.fromEntries(names.map(name => [name, 0])) as ProRules

/** The rules of the game that runs, 0 for each that it does not have, and whether it has any. Set when a game starts, before the map loads, and taken back at the end of GameEngine::reset, as Large. */
export const Pro: ProRules & { on: boolean } = { on: false, ...noRules() }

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

export function enforceProRules(text: string): void {
  Object.assign(Pro, readProRules(text) ?? noRules())
  Pro.on = writeProRules(Pro) !== ''
}
