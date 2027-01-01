/**
 * What each computer player has done so far, kind by kind, as a line of JSON for each minute of a battle. The engine in Rust writes the same lines (rust/saves/src/facts.rs), and judge/hardtable.ts holds the two against each other.
 */
import { type ActiveBody, G, KindOfType, type Object as Thing, type Player, type Team, type ThingTemplate } from '../src/engine/all.ts'

/** Of one player at one moment. All numbers by kind have the names of the game's files. */
export interface Fact {
  frame: number; player: number; side: string; money: number; earned: number; spent: number
  /** Power */
  made: number; used: number
  rank: number; points: number; killed: number
  /** Who can fetch supplies */
  trucks: number
  /** What he has now */
  houses: Record<string, number>; units: Record<string, number>
  /** Since the beginning */
  built: Record<string, number>; lost: Record<string, number>; captured: Record<string, number>
  /** The frame in which he had the first one of each kind, to the second */
  first: Record<string, number>
  /** Teams that were whole and sent off */
  teams: Record<string, number>
  sciences: string[]; upgrades: string[]
}
/** What the scripts of all know, but for their clocks */
export interface Scripts { frame: number; flags: string[]; counters: Record<string, number> }

const sorted = (all: Iterable<[string, number]>): Record<string, number> => Object.fromEntries([...all].sort(([a], [b]) => a < b ? -1 : 1))
const byName = (all: ReadonlyMap<ThingTemplate, number>): Record<string, number> => sorted([...all].map(([it, count]) => [it.getName(), count]))

const real = new Float32Array(1), word = new Int32Array(real.buffer)
/** One number for all things: who is there, where, which way he looks and how he is. It only looks, where the judge's sums ask weapons and change the game by that. */
export function sumOfThings(): number {
  let sum = 0x811c9dc5 | 0
  const add = (n: number): void => { sum = Math.imul(sum ^ n, 16777619) }
  const addReal = (n: number): void => { real[0] = n; add(word[0]!) }
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    const { x, y, z } = it.getPosition()!
    add(it.getID())
    for (const n of [x, y, z, it.getOrientation(), (it.getBodyModule() as ActiveBody | null)?.m_currentHealth ?? 0]) addReal(n)
  }
  return sum >>> 0
}

export class Facts {
  readonly #firsts = new Map<Player, Map<string, number>>()
  readonly #teams = new Map<Player, Map<string, number>>()
  readonly #seen = new Set<number>()

  /** Once in a second */
  look(players: readonly Player[]): void {
    const now = G.TheGameLogic!.getFrame()
    for (const player of players) {
      const firsts = this.#firsts.get(player) ?? new Map<string, number>(), teams = this.#teams.get(player) ?? new Map<string, number>()
      this.#firsts.set(player, firsts)
      this.#teams.set(player, teams)
      for (const thing of player.getScoreKeeper()!.m_objectsBuilt.keys()) if (!firsts.has(thing.getName())) firsts.set(thing.getName(), now)
      for (const kind of player.getPlayerTeams()) for (let team: Team | null = kind.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (!team.isActive() || !team.getFirstItemIn_TeamMemberList() || this.#seen.has(team.getID())) continue
        this.#seen.add(team.getID())
        teams.set(kind.getName(), (teams.get(kind.getName()) ?? 0) + 1)
      }
    }
  }
  say(players: readonly Player[]): string {
    const frame = G.TheGameLogic!.getFrame()
    const lines = players.map(player => {
      const houses = new Map<string, number>(), units = new Map<string, number>(), score = player.getScoreKeeper()!, energy = player.getEnergy()!, mine = player.getPlayerIndex()
      let trucks = 0
      player.iterateObjects((it: Thing) => {
        if (it.isEffectivelyDead()) return
        if (it.isKindOf(KindOfType.KINDOF_HARVESTER)) trucks++
        const to = it.isKindOf(KindOfType.KINDOF_STRUCTURE) ? houses : units, name = it.getTemplate()!.getName()
        to.set(name, (to.get(name) ?? 0) + 1)
      }, null)
      const upgrades: string[] = []
      for (let it = G.TheUpgradeCenter!.m_upgradeList; it; it = it.friend_getNext()) if (player.getCompletedUpgradeMask().testForAll(it.getUpgradeMask())) upgrades.push(it.getUpgradeName())
      const fact: Fact = {
        frame, player: mine, side: player.getSide(), money: player.getMoney()!.countMoney(), earned: score.m_totalMoneyEarned, spent: score.m_totalMoneySpent, made: energy.m_energyProduction, used: energy.m_energyConsumption,
        rank: player.getRankLevel(), points: player.getSkillPoints(), killed: score.m_objectsDestroyed.flatMap((all, whose) => whose === mine ? [] : [...all.values()]).reduce((sum, n) => sum + n, 0), trucks,
        houses: sorted(houses), units: sorted(units), built: byName(score.m_objectsBuilt), lost: byName(score.m_objectsLost), captured: byName(score.m_objectsCaptured),
        first: sorted(this.#firsts.get(player) ?? []), teams: sorted(this.#teams.get(player) ?? []),
        sciences: [...new Set(player.m_sciences.map(it => G.TheScienceStore!.getInternalNameForScience(it)))].sort(), upgrades: [...new Set(upgrades)].sort(),
      }
      return `facts ${JSON.stringify(fact)}`
    })
    const engine = G.TheScriptEngine!
    const scripts: Scripts = {
      frame, flags: [...new Set(engine.m_flags.filter(it => it.value && it.name).map(it => it.name))].sort(),
      counters: sorted(engine.m_counters.filter(it => !it.isCountdownTimer && it.name).map(it => [it.name, it.value] as [string, number])),
    }
    return [...lines, `scripts ${JSON.stringify(scripts)}`].join('\n')
  }
}
