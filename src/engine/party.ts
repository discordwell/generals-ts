// Several people who play a mission together, each with an army of his own (docs/own-armies.md). Not in the C++. The map knows one person, and its scripts name him: he is the first of the party. Here stands who comes beside him, and what
// each sentence of a script means when he is several. rust/scripts/src/party.rs and rust/start/src have the same, line by line.

import {
  Coord3D, Condition_ConditionType as C, type Condition, Dict, G, KEYNAME, NAMEKEY, Parameter_ParameterType, type Player, type ScriptAction, ScriptAction_ScriptActionType as A, GAME_SINGLE_PLAYER, TEAM_THE_PLAYER, THE_PLAYER, LOCAL_PLAYER, Snapshot, type Xfer, XferMode, ref,
  TheKey_multiplayerIsLocal, TheKey_multiplayerStartIndex, TheKey_playerAllies, TheKey_playerColor, TheKey_playerDisplayName, TheKey_playerEnemies, TheKey_playerFaction, TheKey_playerIsHuman, TheKey_playerName, TheKey_playerNightColor,
  TheKey_playerStartMoney, TheKey_teamIsSingleton, TheKey_teamName, TheKey_teamOwner, type TeamPrototype, type SupplyWarehouseDockUpdate, placeBase,
} from './all.ts'

/** So many can play one mission. */
export const MOST_MEMBERS = 4
/** What he has in the first frame: what scripts give him; as his side begins a skirmish, a command centre and somebody who builds; or only somebody who builds. The numbers are those of `Begins` in rust/start. */
export const Begins = { WITH_NOTHING: 0, WITH_BASE: 1, WITH_BUILDER: 2 } as const
export type Begins = typeof Begins[keyof typeof Begins]
export interface Partner {
  name: string
  /** A number among the colors of TheMultiplayerSettings */
  color: number
  /** His side by its number, or -1: that of the first one */
  side: number
  begins: Begins
  x: number
  y: number
}
export const Party = {
  /** Who plays the next mission beside the map's own person. Whoever begins one sets it before, each time: it goes for that one alone. */
  next: [] as Partner[],
  /** Of the mission that is played */
  partners: [] as Partner[],
  /** Who of them all sits at this screen: 0 is the map's own. */
  here: 0,
  /** Of a saved game: how many teams and buildings scripts had given to them */
  gifts: 0,
}

/** How the map calls its own person */
let firstName = ''

/** SidesList: what the map says of the first one holds for them too, and they are allies. Those of a saved game are known by then. */
export function addPartners(isLoad: boolean): void {
  if (!isLoad) [Party.partners, Party.next] = [Party.next, []]
  if (Party.partners.length === 0) return
  const sides = G.TheSidesList!, all = Array.from({ length: sides.getNumSides() }, (_, i) => sides.getSideInfo(i).getDict()), before = all.length
  const first = all.find(side => side.getBool(TheKey_multiplayerIsLocal.key())) ?? all.find(side => side.getBool(TheKey_playerIsHuman.key()))
  if (!first) return
  firstName = first.getAsciiString(TheKey_playerName.key())
  const add = (side: Dict, key: typeof TheKey_playerAllies, name: string): void => side.setAsciiString(key.key(), `${side.getAsciiString(key.key())} ${name}`.trim())
  Party.partners.forEach((partner, i) => {
    const name = `player${i + 1}`, side = partner.side < 0 ? null : G.ThePlayerTemplateStore!.getNthPlayerTemplate(partner.side), color = G.TheMultiplayerSettings!.getColor(partner.color)
    const allies = first.getAsciiString(TheKey_playerAllies.key()), d = new Dict()
    for (const side of all) for (const key of [TheKey_playerAllies, TheKey_playerEnemies]) if (side.getAsciiString(key.key()).split(' ').includes(firstName)) add(side, key, name)
    add(first, TheKey_playerAllies, name)
    d.setAsciiString(TheKey_playerName.key(), name)
    d.setUnicodeString(TheKey_playerDisplayName.key(), partner.name)
    d.setBool(TheKey_playerIsHuman.key(), true)
    d.setAsciiString(TheKey_playerFaction.key(), side ? KEYNAME(side.getNameKey()) : first.getAsciiString(TheKey_playerFaction.key()))
    d.setAsciiString(TheKey_playerAllies.key(), `${allies} ${firstName}`.trim())
    d.setAsciiString(TheKey_playerEnemies.key(), first.getAsciiString(TheKey_playerEnemies.key()))
    if (color) {
      d.setInt(TheKey_playerColor.key(), color.getColor())
      d.setInt(TheKey_playerNightColor.key(), color.getNightColor())
    }
    d.setInt(TheKey_playerStartMoney.key(), first.getInt(TheKey_playerStartMoney.key()))
    d.setInt(TheKey_multiplayerStartIndex.key(), i + 1)
    sides.addSide(d)
    all.push(sides.getSideInfo(before + i).getDict())
    const team = new Dict()
    team.setAsciiString(TheKey_teamName.key(), `team${name}`)
    team.setAsciiString(TheKey_teamOwner.key(), name)
    team.setBool(TheKey_teamIsSingleton.key(), true)
    sides.addTeam(team)
  })
  // Who sits here: PlayerList.newGame takes the one who is marked.
  if (Party.here > 0) all.forEach((side, i) => side.setBool(TheKey_multiplayerIsLocal.key(), i === before + Party.here - 1))
}
/** When the players are there. Null where one plays alone. */
export function partyOfMission(): ScriptedParty | null {
  if (!firstName || Party.partners.length === 0 || G.TheGameLogic!.getGameMode() !== GAME_SINGLE_PLAYER) return null
  const members = [firstName, ...Party.partners.map((_, i) => `player${i + 1}`)].map(name => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(name))).filter(player => player !== null)
  const party = new ScriptedParty(members, G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false)
  ;[party.gifts, Party.gifts] = [Party.gifts, 0]
  return party
}
/** GameLogic::startNewGame, where the bases of a skirmish come. The map has no place for them: the point is ours. */
export function placePartners(): void {
  Party.partners.forEach(({ begins, x, y }, i) => {
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i + 1}`)), side = player?.getPlayerTemplate()
    if (!player || !side || begins === Begins.WITH_NOTHING) return
    const at = new Coord3D()
    at.x = Math.fround(x)
    at.y = Math.fround(y)
    placeBase(at, null, player, side, begins === Begins.WITH_BASE)
  })
  // Each of several armies can earn as much as the one for which the map was made: what its stores hold is so many times as much.
  const armies = G.TheScriptEngine!.m_party?.members.length ?? 1
  if (armies > 1) for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    const store = obj.findUpdateModule(NAMEKEY('SupplyWarehouseDockUpdate')) as SupplyWarehouseDockUpdate | null
    if (store) store.m_boxesStored *= armies
  }
}

/** Only a mission that several play has this block. It stands before the map, which needs it. What the engine in Rust has to know stands first: rust/saves/src/scriptengine.rs. */
export const PARTY_BLOCK_STRING = 'CHUNK_Party'
export class PartySnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref<number>(1), 1)
    const party = G.TheScriptEngine!.m_party, isLoad = xfer.getXferMode() === XferMode.XFER_LOAD, gifts = ref(party?.gifts ?? 0), count = ref(party?.members.length ?? 0)
    xfer.xferUnsignedInt(gifts)
    xfer.xferInt(count)
    if (count.value < 2 || count.value > MOST_MEMBERS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < count.value; i++) xfer.xferInt(ref(party?.members[i]?.getPlayerIndex() ?? 0))
    const partners = Array.from({ length: count.value - 1 }, (_, i): Partner => {
      const it = isLoad ? null : Party.partners[i]!, name = ref(it?.name ?? ''), numbers = [it?.color ?? 0, it?.side ?? -1, it?.begins ?? 0].map(value => ref<number>(value)), at = [it?.x ?? 0, it?.y ?? 0].map(value => ref(value))
      xfer.xferUnicodeString(name)
      for (const number of numbers) xfer.xferInt(number)
      for (const number of at) xfer.xferReal(number)
      return { name: name.value, color: numbers[0]!.value, side: numbers[1]!.value, begins: numbers[2]!.value as Begins, x: at[0]!.value, y: at[1]!.value }
    })
    if (isLoad) [Party.partners, Party.gifts] = [partners, gifts.value]
  }
  loadPostProcess(): void {}
}

/** Of whom a question about the player is asked: of the first alone; does one of them; do all; or it counts what all have together (`together`). */
type Asks = 'first' | 'one' | 'all' | 'together'
const ASKS = new Map<C, Asks>([
  ...[
    C.PLAYER_ALL_DESTROYED, C.PLAYER_ALL_BUILDFACILITIES_DESTROYED, C.PLAYER_HAS_NO_POWER, C.SKIRMISH_PLAYER_IS_OUTSIDE_AREA, C.TEAM_DESTROYED, C.TEAM_STATE_IS_NOT, C.TEAM_INSIDE_AREA_ENTIRELY, C.TEAM_OUTSIDE_AREA_ENTIRELY,
    C.TEAM_EXITED_AREA_ENTIRELY, C.TEAM_ALL_HAS_OBJECT_STATUS,
  ].map(it => [it, 'all'] as const),
  ...[
    C.PLAYER_HAS_CREDITS, C.PLAYER_HAS_N_OR_FEWER_BUILDINGS, C.PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS, C.PLAYER_HAS_OBJECT_COMPARISON, C.PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA,
    C.PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA, C.SKIRMISH_VALUE_IN_AREA, C.SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED, C.SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS,
  ].map(it => [it, 'together'] as const),
  // Which of its words a battle against a general says: once.
  ...[C.SKIRMISH_PLAYER_FACTION, C.START_POSITION_IS].map(it => [it, 'first'] as const),
])
export const asks = (condition: C): Asks => ASKS.get(condition) ?? 'one'

/** To whom an action goes that names the player: to the first; to each of them, as much as the one would get; or by turns: a team, a building, a unit, this time to one, next time to the other. */
type Goes = 'first' | 'each' | 'turns'
const TURNS = new Set<A>([
  A.TEAM_TRANSFER_TO_PLAYER, A.NAMED_TRANSFER_OWNERSHIP_PLAYER, A.CREATE_REINFORCEMENT_TEAM, A.CREATE_OBJECT, A.CREATE_NAMED_ON_TEAM_AT_WAYPOINT, A.CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT, A.UNIT_SPAWN_NAMED_LOCATION_ORIENTATION,
])
const TURNS_TO_HIM = new Set<A>([A.PLAYER_TRANSFER_OWNERSHIP_PLAYER, A.TEAM_MERGE_INTO_TEAM, A.TEAM_ATTACK_TEAM, A.NAMED_ATTACK_TEAM])
// A look at the map that has a name is for all of them by itself, and ends for all.
const FIRST = new Set<A>([A.MAP_REVEAL_PERMANENTLY_AT_WAYPOINT, A.SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST, A.PLAYER_REPAIR_NAMED_STRUCTURE])
/** `isOfHim`: it is he whom its first parameter names, or his team: he does something, or it is done with what is his. */
export const goes = (action: A, isOfHim: boolean): Goes => TURNS.has(action) || TURNS_TO_HIM.has(action) && !isOfHim ? 'turns' : FIRST.has(action) ? 'first' : 'each'

/** Which parameter names the map's person, or his team */
function named(of: Condition | ScriptAction, names: readonly string[]): number {
  for (let i = 0; i < of.m_numParms; i++) {
    const it = of.getParameter(i)!, type = it.getParameterType()
    if ((type === Parameter_ParameterType.SIDE || type === Parameter_ParameterType.TEAM) && names.includes(it.getString())) return i
  }
  return -1
}

/** What the script engine has of a party: ScriptEngine.m_party, or null where one plays alone. */
export class ScriptedParty {
  readonly members: readonly Player[]
  /** Of whom a script speaks just now when it names the first */
  member = 0
  /** How many teams and buildings scripts have given to them */
  gifts = 0
  private readonly names: readonly string[]
  /** What a condition has found out for the others: for the first it stands in the condition itself. */
  private readonly found = new Map<Condition, [number, number][]>()

  constructor(members: readonly Player[], isChallenge: boolean) {
    this.members = members
    const name = KEYNAME(members[0]!.getPlayerNameKey())
    this.names = [name, `team${name}`, LOCAL_PLAYER, ...isChallenge ? [THE_PLAYER, TEAM_THE_PLAYER] : []]
  }
  memberFor(player: Player | null): Player | null {
    return player === this.members[0] ? this.members[this.member]! : player
  }
  evaluate(condition: Condition, ask: () => boolean): boolean {
    const whom = named(condition, this.names) < 0 ? 'first' : asks(condition.getConditionType())
    if (whom === 'first' || whom === 'together') return ask()
    // Each is asked, also when the answer is known: some questions note what they have seen.
    let count = 0
    const found = this.found.get(condition) ?? this.members.map(() => [0, 0] as [number, number])
    this.found.set(condition, found)
    const ofFirst: [number, number] = [condition.getCustomData(), condition.getCustomFrame()]
    found[0] = ofFirst
    found.forEach((was, member) => {
      this.member = member
      condition.setCustomData(was[0])
      condition.setCustomFrame(was[1])
      if (ask()) count++
      found[member] = [condition.getCustomData(), condition.getCustomFrame()]
    })
    this.member = 0
    condition.setCustomData(found[0]![0])
    condition.setCustomFrame(found[0]![1])
    return whom === 'all' ? count === this.members.length : count > 0
  }
  act(action: ScriptAction, does: () => void): void {
    const place = named(action, this.names), team = action.getActionType() === A.CREATE_REINFORCEMENT_TEAM ? this.teamForThem(action.getParameter(0)!.getString()) : null
    const whom = place < 0 && !team ? 'first' : goes(action.getActionType(), place === 0)
    const of = (member: number): void => {
      this.member = member
      does()
      this.member = 0
    }
    if (whom === 'first') does()
    else if (whom === 'each') this.members.forEach((_, member) => of(member))
    else {
      // The first has begun with more: so the second is the first who gets something.
      const member = ++this.gifts % this.members.length
      team?.setControllingPlayer(this.members[member]!)
      of(member)
    }
  }
  /** A kind of team of one of them of which nobody is there any more or yet: who comes now can be another one's. While there are some the next ones go where they have gone, since scripts call all of them by one name. */
  private teamForThem(name: string): TeamPrototype | null {
    const kind = G.TheTeamFactory!.findTeamPrototype(name)
    if (!kind || !this.members.includes(kind.getControllingPlayer()!)) return null
    for (let team = kind.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) if (team.hasAnyObjects()) return null
    return kind
  }
}
/** All of the party where the first is meant, else him alone */
export const together = (player: Player): readonly Player[] => G.TheScriptEngine!.m_party?.members[0] === player ? G.TheScriptEngine!.m_party.members : [player]
/** The kinds of teams of all of them */
export const teamsOfAll = (player: Player): readonly (TeamPrototype | null)[] => G.TheScriptEngine!.m_party?.members[0] === player ? together(player).flatMap(it => [...it.getPlayerTeams()!]) : player.getPlayerTeams()!
