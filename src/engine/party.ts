// Several people who play a mission together, each with an army of his own (docs/own-armies.md). Not in the C++. The map knows one person, and its scripts name him: he is the first of the party. Here stands who comes beside him, and what
// each sentence of a script means when he is several. rust/scripts/src/party.rs and rust/start/src have the same, line by line.

import {
  Coord3D, Condition_ConditionType as C, type Condition, Dict, Dict_DataType, G, KEYNAME, NAMEKEY, Parameter_ParameterType, type Player, type Parameter, type ScriptAction, ScriptAction_ScriptActionType as A, GAME_SINGLE_PLAYER, TEAM_THE_PLAYER, THE_PLAYER, LOCAL_PLAYER, Snapshot, type Xfer, XferMode, Region3D, ref,
  TheKey_multiplayerIsLocal, TheKey_multiplayerStartIndex, TheKey_playerAllies, TheKey_playerColor, TheKey_playerDisplayName, TheKey_playerEnemies, TheKey_playerFaction, TheKey_playerIsHuman, TheKey_playerName, TheKey_playerNightColor,
  TheKey_playerStartMoney, TheKey_teamIsSingleton, TheKey_teamName, TheKey_teamOwner, type TeamPrototype, type SupplyWarehouseDockUpdate, type Object, type Team, KindOfType, type ThingTemplate, placeBase, placeObjectAtPosition,
} from './all.ts'

/** So many can play one mission. */
export const MOST_MEMBERS = 4
/** What he has in the first frame: what scripts give him; as his side begins a skirmish, a command centre and somebody who builds; or only somebody who builds. The numbers are those of `Begins` in rust/start. */
export const Begins = { WITH_NOTHING: 0, WITH_BASE: 1, WITH_BUILDER: 2 } as const
export type Begins = typeof Begins[keyof typeof Begins]
export interface Partner {
  name: string
  /** A number among the colors of TheMultiplayerSettings, or -1: one that nobody has */
  color: number
  /** His side by its number, or -1: that of the first one */
  side: number
  begins: Begins
  x: number
  y: number
  /** Where a store of his own lies beside his base, as the one that is nearest to the first one's. Null where one of the map's is near. */
  store: readonly [x: number, y: number] | null
  /** Where a place of his own stands to which supplies are brought, as the first one's: in a mission that begins with that and without money. Null: he can build one. */
  hall: readonly [x: number, y: number] | null
  /** In a map that has as many players as there can be: the number of the one whose place he takes, who does nothing in it. Else -1. */
  instead: number
  /** What of the first one's people is his from the start, where the map gives no base: 0 nothing; a distance: all that stand so near to the point; or EACH_SECOND */
  shares: number
}
/** When the opening scene is over, of each kind of unit on the map every second one (with three people every third). What there is one of stays the first one's. */
export const EACH_SECOND = -1
export const Party = {
  /** Who plays the next mission beside the map's own person. Whoever begins one sets it before, each time: it goes for that one alone. */
  next: [] as Partner[],
  /** How the map's own person is called in the score then, or '' */
  name: '',
  /** Of the mission that is played */
  partners: [] as Partner[],
  /** Who of them all sits at this screen: 0 is the map's own. */
  here: 0,
  /** Of a saved game: how many teams and buildings scripts had given to them */
  gifts: 0,
  /** And whether they still have to share the people with whom it begins */
  isToShare: null as boolean | null,
}

/** Three minutes: no opening is longer, and no other scene comes so early. */
const SCENES_OF_OPENING = 5400
/** How the map calls its own person */
let firstName = ''

/** Nobody has chosen one: the one that is least like all that the map's players have */
function freeColor(sides: readonly Dict[]): number {
  const settings = G.TheMultiplayerSettings!, parts = (color: number): number[] => [color >> 16 & 255, color >> 8 & 255, color & 255]
  const taken = sides.filter(side => side.getType(TheKey_playerColor.key()) === Dict_DataType.DICT_INT).map(side => parts(side.getInt(TheKey_playerColor.key())))
  let [best, most] = [0, -1]
  for (let i = 0; i < settings.getNumColors(); i++) {
    const its = parts(settings.getColor(i)!.getColor()), unlike = taken.length ? Math.min(...taken.map(it => it.reduce((sum, part, at) => sum + (part - its[at]!) ** 2, 0))) : 0
    if (unlike > most) [best, most] = [i, unlike]
  }
  return best
}
/** SidesList: what the map says of the first one holds for them too, and they are allies. Those of a saved game are known by then. */
export function addPartners(isLoad: boolean): void {
  if (!isLoad) [Party.partners, Party.next] = [Party.next, []]
  // A mission need not have an opening, and then nobody sends the others to their own people.
  isLookingForOwn = !isLoad && Party.here > 0 && Party.partners.length > 0
  if (Party.partners.length === 0) return
  const sides = G.TheSidesList!, all = Array.from({ length: sides.getNumSides() }, (_, i) => sides.getSideInfo(i).getDict())
  const first = all.find(side => side.getBool(TheKey_multiplayerIsLocal.key())) ?? all.find(side => side.getBool(TheKey_playerIsHuman.key()))
  if (!first) return
  firstName = first.getAsciiString(TheKey_playerName.key())
  if (Party.name !== '') first.setUnicodeString(TheKey_playerDisplayName.key(), Party.name)
  const add = (side: Dict, key: typeof TheKey_playerAllies, name: string): void => side.setAsciiString(key.key(), `${side.getAsciiString(key.key())} ${name}`.trim())
  Party.partners.forEach((partner, i) => {
    const name = `player${i + 1}`, side = partner.side < 0 ? null : G.ThePlayerTemplateStore!.getNthPlayerTemplate(partner.side), color = G.TheMultiplayerSettings!.getColor(partner.color >= 0 ? partner.color : freeColor(all))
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
    const at = partner.instead < 0 ? all.length : partner.instead
    if (at === all.length) sides.addSide(d)
    else sides.getSideInfo(at).init(d)
    all[at] = sides.getSideInfo(at).getDict()
    const team = new Dict()
    team.setAsciiString(TheKey_teamName.key(), `team${name}`)
    team.setAsciiString(TheKey_teamOwner.key(), name)
    team.setBool(TheKey_teamIsSingleton.key(), true)
    sides.addTeam(team)
  })
  // Who sits here: PlayerList.newGame takes the one who is marked.
  if (Party.here > 0) for (const side of all) side.setBool(TheKey_multiplayerIsLocal.key(), side.getAsciiString(TheKey_playerName.key()) === `player${Party.here}`)
}
/** When the players are there. Null where one plays alone. */
export function partyOfMission(): ScriptedParty | null {
  if (!firstName || Party.partners.length === 0 || G.TheGameLogic!.getGameMode() !== GAME_SINGLE_PLAYER) return null
  const members = [firstName, ...Party.partners.map((_, i) => `player${i + 1}`)].map(name => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(name))).filter(player => player !== null)
  const party = new ScriptedParty(members, G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false)
  ;[party.gifts, Party.gifts] = [Party.gifts, 0]
  if (Party.isToShare !== null) [party.isToShare, Party.isToShare] = [Party.isToShare, null]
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
  shareNear()
  placeHalls()
  fillStores()
}
/** Where the camera stood when a scene took it. The scenes of a mission end over the first one's base. */
let before: Coord3D | null = null
let isLookingForOwn = false
export function sceneBegins(): void {
  if (Party.here === 0 || !G.TheInGameUI!.getInputEnabled()) return
  before = new Coord3D()
  G.TheTacticalView!.getPosition(before)
}
/** The others go back to where they were, and after the opening to their own base. Only the picture of this page. */
export function sceneEnds(): void {
  const me = G.ThePlayerList!.getLocalPlayer()
  if (Party.here === 0 || me !== G.TheScriptEngine!.m_party?.members[Party.here]) return
  isLookingForOwn = G.TheGameLogic!.getFrame() < SCENES_OF_OPENING
  if (!isLookingForOwn && before) G.TheTacticalView!.lookAt(before)
}
/** With each frame: to the first who has come, where he has a part of the people and no base. */
export function lookForOwn(): void {
  const me = G.ThePlayerList!.getLocalPlayer()
  // Within the first second a scene takes the input, where there is one.
  if (!isLookingForOwn || !me || G.TheGameLogic!.getFrame() < 30 || G.TheGameLogic!.getFrame() % 10 !== 0 || !G.TheInGameUI!.getInputEnabled()) return
  let own: Object | null = null
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    if (obj.getControllingPlayer() === me && obj.isKindOf(KindOfType.KINDOF_SELECTABLE) && (!own || obj.isKindOf(KindOfType.KINDOF_STRUCTURE))) own = obj
  }
  // A script may have given him a building elsewhere.
  own = centerOf(me) ?? own
  if (!own) return
  isLookingForOwn = false
  G.TheTacticalView!.lookAt(own.getPosition()!)
}

/** What stands so near to another one's point is his from the start, with the whole of the teams that the map has given names. */
function shareNear(): void {
  const members = G.TheScriptEngine!.m_party?.members, first = members?.[0], own = first?.getDefaultTeam()
  if (!members || !first || Party.partners.every(({ shares }) => shares <= 0)) return
  const people = peopleOf(first)
  Party.partners.forEach(({ shares, x, y }, i) => {
    const his = members[i + 1]!
    if (shares > 0) for (const obj of people) {
      if (obj.getControllingPlayer() !== first || square(obj.getPosition()!, x, y) >= Math.fround(shares * shares)) continue
      if (obj.getTeam() === own) obj.setTeam(his.getDefaultTeam())
      else obj.getTeam()!.setControllingPlayer(his)
    }
  })
}
/** The first of his command centers */
function centerOf(player: Player): Object | null {
  let center: Object | null = null
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getControllingPlayer() === player && obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER) && (!center || obj.getID() < center.getID())) center = obj
  return center
}
function placeHalls(): void {
  const members = G.TheScriptEngine!.m_party?.members ?? []
  let his: Object | null = null
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getControllingPlayer() === members[0] && obj.findUpdateModule(NAMEKEY('SupplyCenterDockUpdate')) && (!his || obj.getID() < his.getID())) his = obj
  if (his) for (const [i, { hall }] of Party.partners.entries()) if (hall) {
    const at = new Coord3D()
    at.x = Math.fround(hall[0])
    at.y = Math.fround(hall[1])
    at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
    const building = placeObjectAtPosition(his.getTemplate()!.getName(), at, members[i + 1]!)
    if (building) members[i + 1]!.onStructureConstructionComplete(null, building, false)
  }
}
/** Who can be chosen, by their numbers: who rides in something goes where it goes. */
function peopleOf(player: Player): Object[] {
  const people: Object[] = []
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getControllingPlayer() === player && obj.isKindOf(KindOfType.KINDOF_SELECTABLE)) people.push(obj)
  return people.sort((a, b) => a.getID() - b.getID())
}
const isBuilder = (obj: Object): boolean => obj.isKindOf(KindOfType.KINDOF_DOZER) && !obj.isEffectivelyDead()
const square = (at: Coord3D, x: number, y: number): number => {
  const [dx, dy] = [Math.fround(at.x - x), Math.fround(at.y - y)]
  return Math.fround(Math.fround(dx * dx) + Math.fround(dy * dy))
}

/**
 * Each of several armies can earn as much as the one for which the map was made: what its stores hold is so many times as much. Where a store lies far from a second base he has one of his own beside it, and then the one beside the
 * first one's base holds no more for him.
 */
function fillStores(): void {
  const first = G.TheScriptEngine!.m_party?.members[0], stores: { obj: Object; store: SupplyWarehouseDockUpdate }[] = []
  if (!first) return
  let base: Object | null = null
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    if (obj.getControllingPlayer() === first && obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) base = obj
    const store = obj.findUpdateModule(NAMEKEY('SupplyWarehouseDockUpdate')) as SupplyWarehouseDockUpdate | null
    if (store) stores.push({ obj, store })
  }
  const from = base?.getPosition(), far = ({ obj }: { obj: Object }): number => {
    const at = obj.getPosition()!, x = Math.fround(at.x - from!.x), y = Math.fround(at.y - from!.y)
    return Math.fround(Math.fround(x * x) + Math.fround(y * y))
  }
  const nearest = from ? stores.reduce<(typeof stores)[number] | null>((best, it) => best && (far(best) < far(it) || far(best) === far(it) && best.obj.getID() < it.obj.getID()) ? best : it, null) : null
  const holds = nearest?.store.m_boxesStored ?? 0, own = Party.partners.flatMap(({ store }) => store && nearest ? [store] : [])
  for (const it of stores) it.store.m_boxesStored *= 1 + Party.partners.length - (it === nearest ? own.length : 0)
  for (const [x, y] of own) {
    const at = new Coord3D()
    at.x = Math.fround(x)
    at.y = Math.fround(y)
    at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
    const store = placeObjectAtPosition(nearest!.obj.getTemplate()!.getName(), at, nearest!.obj.getControllingPlayer()!)?.findUpdateModule(NAMEKEY('SupplyWarehouseDockUpdate')) as SupplyWarehouseDockUpdate | null | undefined
    if (store) store.m_boxesStored = holds
  }
}

/** Only a mission that several play has this block. It stands before the map, which needs it. What the engine in Rust has to know stands first: rust/saves/src/scriptengine.rs. */
export const PARTY_BLOCK_STRING = 'CHUNK_Party'
export class PartySnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref<number>(1), 1)
    const party = G.TheScriptEngine!.m_party, isLoad = xfer.getXferMode() === XferMode.XFER_LOAD, gifts = ref(party?.gifts ?? 0), isToShare = ref(party?.isToShare ?? false), count = ref(party?.members.length ?? 0)
    xfer.xferUnsignedInt(gifts)
    xfer.xferBool(isToShare)
    xfer.xferInt(count)
    if (count.value < 2 || count.value > MOST_MEMBERS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < count.value; i++) xfer.xferInt(ref(party?.members[i]?.getPlayerIndex() ?? 0))
    const partners = Array.from({ length: count.value - 1 }, (_, i): Partner => {
      const it = isLoad ? null : Party.partners[i]!, name = ref(it?.name ?? ''), numbers = [it?.color ?? 0, it?.side ?? -1, it?.begins ?? 0, it?.instead ?? -1].map(value => ref<number>(value)), at = [it?.x ?? 0, it?.y ?? 0, it?.store?.[0] ?? 0, it?.store?.[1] ?? 0, it?.shares ?? 0].map(value => ref(value)), hasStore = ref(Boolean(it?.store))
      xfer.xferUnicodeString(name)
      for (const number of numbers) xfer.xferInt(number)
      for (const number of at) xfer.xferReal(number)
      xfer.xferBool(hasStore)
      return { name: name.value, color: numbers[0]!.value, side: numbers[1]!.value, begins: numbers[2]!.value as Begins, x: at[0]!.value, y: at[1]!.value, store: hasStore.value ? [at[2]!.value, at[3]!.value] : null, hall: null, instead: numbers[3]!.value, shares: at[4]!.value }
    })
    if (isLoad) [Party.partners, Party.gifts, Party.isToShare] = [partners, gifts.value, isToShare.value]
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
    C.PLAYER_LOST_OBJECT_TYPE, C.PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA, C.SKIRMISH_VALUE_IN_AREA, C.SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED, C.SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS,
  ].map(it => [it, 'together'] as const),
  // Which of its words a battle against a general says: once.
  ...[C.SKIRMISH_PLAYER_FACTION, C.START_POSITION_IS].map(it => [it, 'first'] as const),
])
export const asks = (condition: C): Asks => ASKS.get(condition) ?? 'one'

/** To whom an action goes that names the player: to the first; to each of them, as much as the one would get; or by turns: a team, a building, a unit goes to whoever has fewer of what comes, where they have as many to whoever has less in all, and then this time to one and next time to the other. */
type Goes = 'first' | 'each' | 'turns'
const TURNS = new Set<A>([
  A.TEAM_TRANSFER_TO_PLAYER, A.NAMED_TRANSFER_OWNERSHIP_PLAYER, A.CREATE_REINFORCEMENT_TEAM, A.CREATE_OBJECT, A.CREATE_NAMED_ON_TEAM_AT_WAYPOINT, A.CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT, A.UNIT_SPAWN_NAMED_LOCATION_ORIENTATION,
])
const TURNS_TO_HIM = new Set<A>([A.PLAYER_TRANSFER_OWNERSHIP_PLAYER, A.TEAM_MERGE_INTO_TEAM, A.TEAM_ATTACK_TEAM, A.NAMED_ATTACK_TEAM])
const ATTACKS = new Set<A>([A.TEAM_ATTACK_TEAM, A.NAMED_ATTACK_TEAM])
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

const membersWith = (player: Player): readonly Player[] | undefined => {
  const members = G.TheScriptEngine?.m_party?.members
  return members?.includes(player) ? members : undefined
}
/** Whether these two are one, or play a mission together: then what belongs to one carries and shelters the people of the other like his own. */
export const areTogether = (one: Player | null, other: Player | null): boolean => one === other || one !== null && other !== null && Boolean(membersWith(one)?.includes(other))
/** All who play a mission together have one net of tunnels: this one's. */
export const keeperOfTunnels = (player: Player): Player => membersWith(player)?.[0] ?? player
/** As many people have room in it as in the nets that each of them would have alone. */
export const netsInOne = (player: Player | null): number => (player && membersWith(player)?.length) || 1
/** Whoever has too little power gets what the others have to spare: whether all together make as much as all together use. */
export function isHelpedWithPower(player: Player): boolean {
  const members = membersWith(player)
  return members !== undefined && members.reduce((sum, it) => sum + it.getEnergy().getProduction() - it.getEnergy().getConsumption(), 0) >= 0
}
/** He first, and then the others who play a mission with him */
export const withFriends = (player: Player): readonly Player[] => [player, ...(membersWith(player) ?? []).filter(it => it !== player)]
/** Each of them lets people out of it, whosever it is. */
export const opensTunnel = (player: Player | null, obj: Object | null): boolean => obj !== null && Boolean(obj.getContain()?.isTunnelContain()) && areTogether(player, obj.getControllingPlayer())

/** What the script engine has of a party: ScriptEngine.m_party, or null where one plays alone. */
export class ScriptedParty {
  readonly members: readonly Player[]
  /** Of whom a script speaks just now when it names the first */
  member = 0
  /** How many teams and buildings scripts have given to them */
  gifts = 0
  /** Each gets his part of the people as soon as the opening scene is over. */
  isToShare = Party.partners.some(({ shares }) => shares === EACH_SECOND)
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
    // Each is asked, also when the answer is known: some questions note what they have seen. Of whoever has left nothing is known: he would have power enough for ever.
    const asked = living(this.members)
    let count = 0
    const found = this.found.get(condition) ?? this.members.map(() => [0, 0] as [number, number])
    this.found.set(condition, found)
    const ofFirst: [number, number] = [condition.getCustomData(), condition.getCustomFrame()]
    found[0] = ofFirst
    found.forEach((was, member) => {
      if (!asked.includes(this.members[member]!)) return
      this.member = member
      condition.setCustomData(was[0])
      condition.setCustomFrame(was[1])
      if (ask()) count++
      found[member] = [condition.getCustomData(), condition.getCustomFrame()]
    })
    this.member = 0
    condition.setCustomData(found[0]![0])
    condition.setCustomFrame(found[0]![1])
    return whom === 'all' ? count === asked.length : count > 0
  }
  act(action: ScriptAction, does: () => void): void {
    const place = named(action, this.names), team = action.getActionType() === A.CREATE_REINFORCEMENT_TEAM ? this.teamForThem(action.getParameter(0)!.getString()) : null
    const whom = place < 0 && !team ? 'first' : goes(action.getActionType(), place === 0)
    const of = (member: number): void => {
      this.member = member
      does()
      this.member = 0
    }
    if (whom === 'first') {
      does()
      if (action.getActionType() === A.ENABLE_INPUT && this.isToShare) this.share()
    } else if (whom === 'each') this.members.forEach((_, member) => of(member))
    else {
      const already = this.whoseAlready(action)
      if (already >= 0) return of(this.whoNeedsBuilder(action, already))
      const near = this.whoseBaseIsNear(action)
      if (near >= 0) return of(near)
      // Whoever is attacked is another one each time. He is given nothing, so it does not matter what he has.
      if (ATTACKS.has(action.getActionType())) return of(this.nextOf(living(this.members)))
      const kinds = this.whatComes(action, team), counts: number[] = [], hasBuilder = kinds.some(it => it.isKindOf(KindOfType.KINDOF_DOZER))
      const has = living(this.members).map(member => {
        // Who builds is as good as another who builds, whatever his side: without one he could do nothing with his money.
        if (hasBuilder) return peopleOf(member).filter(isBuilder).length
        member.countObjectsByThingTemplate(kinds.length, kinds, true, counts, false)
        return kinds.reduce((sum, _, i) => sum + counts[i]!, 0)
      }), least = Math.min(...has)
      // Where they have as many of it, whoever has less in all. After that by turns, and the second is the first who gets something.
      const poorest = living(this.members).filter((_, at) => has[at] === least), inAll = poorest.map(member => peopleOf(member).filter(obj => !obj.isEffectivelyDead()).length), fewest = Math.min(...inAll)
      const member = this.nextOf(poorest.filter((_, at) => inAll[at] === fewest))
      team?.setControllingPlayer(this.members[member]!)
      of(member)
    }
  }
  /** By turns among all, and who is none of these is passed over. */
  private nextOf(these: readonly Player[]): number {
    const turn = ++this.gifts
    return this.members.map((_, at) => (turn + at) % this.members.length).find(member => these.includes(this.members[member]!)) ?? 0
  }
  private share(): void {
    const kinds = new Map<ThingTemplate, number>(), extent = new Region3D(), members = living(this.members)
    this.isToShare = false
    G.TheTerrainLogic!.getExtent(extent)
    for (const obj of peopleOf(this.members[0]!)) {
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE) || obj.getContainedBy() || !extent.isInRegionNoZ(obj.getPosition()!)) continue
      const nth = kinds.get(obj.getTemplate()!) ?? 0, his = members[nth % members.length]!
      kinds.set(obj.getTemplate()!, nth + 1)
      if (his === this.members[0]) continue
      const riders: Object[] = []
      obj.getContain()?.iterateContained(rider => { riders.push(rider) }, null, false)
      for (const it of [...riders, obj]) it.setTeam(his.getDefaultTeam())
    }
  }
  /** What changes hands and is one's of them already stays his: a team takes all others of its name along, and who loses somebody by it may get a new one by a script, for ever. */
  private whoseAlready(action: ScriptAction): number {
    const type = action.getActionType(), what = action.getParameter(0)
    if (!what || type !== A.TEAM_TRANSFER_TO_PLAYER && type !== A.NAMED_TRANSFER_OWNERSHIP_PLAYER && type !== A.TEAM_MERGE_INTO_TEAM) return -1
    const scripts = G.TheScriptEngine!, owner = (what.getParameterType() === Parameter_ParameterType.UNIT ? scripts.getUnitNamed(what.getString()) : scripts.getTeamNamed(what.getString()))?.getControllingPlayer()
    return owner ? this.members.indexOf(owner) : -1
  }
  /**
   * Some maps send somebody who builds for each that is lost, always by a team of one name, and that is one's already. Who is on his way is nobody's yet: when he is handed over he goes to whoever has the fewest who build. The whole kind
   * of team goes along, and so whoever has come by it before leaves it, and stays whose he is.
   */
  private whoNeedsBuilder(action: ScriptAction, already: number): number {
    const team = action.getActionType() === A.TEAM_TRANSFER_TO_PLAYER ? G.TheScriptEngine!.getTeamNamed(action.getParameter(0)!.getString()) : null, people: Object[] = [], extent = new Region3D()
    team?.iterateObjects(obj => void people.push(obj!), null)
    if (!people.some(isBuilder)) return already
    G.TheTerrainLogic!.getExtent(extent)
    const isOfKind = (obj: Object): boolean => obj.getTeam()?.getPrototype() === team!.getPrototype(), isOnWay = (obj: Object): boolean => isOfKind(obj) && (obj.getTeam() === team || obj.getContainedBy() !== null || !extent.isInRegionNoZ(obj.getPosition()!))
    const has = this.members.map(member => living(this.members).includes(member) ? peopleOf(member).filter(obj => isBuilder(obj) && !isOnWay(obj)).length : Infinity), least = Math.min(...has)
    if (has[already] === least) return already
    const owner = this.members[already]!
    for (const obj of peopleOf(owner)) if (isOfKind(obj) && !isOnWay(obj)) obj.setTeam(owner.getDefaultTeam())
    return has.indexOf(least)
  }
  /** A building that changes hands by itself goes to whoever has a building of his own nearest to it. Else one has in the middle of his base what is the other one's. */
  private whoseBaseIsNear(action: ScriptAction): number {
    const building = action.getActionType() === A.NAMED_TRANSFER_OWNERSHIP_PLAYER ? G.TheScriptEngine!.getUnitNamed(action.getParameter(0)!.getString()) : null
    if (!building?.isKindOf(KindOfType.KINDOF_STRUCTURE)) return -1
    const { x, y } = building.getPosition()!, far = this.members.map(() => Infinity)
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      const member = obj.isKindOf(KindOfType.KINDOF_STRUCTURE) ? this.members.indexOf(obj.getControllingPlayer()!) : -1
      if (member >= 0) far[member] = Math.min(far[member]!, square(obj.getPosition()!, x, y))
    }
    const least = Math.min(...far)
    return least === Infinity ? -1 : far.indexOf(least)
  }
  /** Which things these are, as far as the action says it */
  private whatComes(action: ScriptAction, kind: TeamPrototype | null): ThingTemplate[] {
    const named = (name: string): ThingTemplate | null => G.TheThingFactory!.findTemplate(name, false), scripts = G.TheScriptEngine!, all = new Set<ThingTemplate | null>()
    if (kind) for (const it of kind.getTemplateInfo()!.m_unitsInfo) it.maxUnits > 0 && all.add(named(it.unitThingName))
    else {
      const parameters = Array.from({ length: action.m_numParms }, (_, i) => action.getParameter(i)!), isOf = (type: Parameter_ParameterType) => (it: Parameter): boolean => it.getParameterType() === type
      const { OBJECT_TYPE, UNIT, TEAM } = Parameter_ParameterType, first = parameters.find(it => isOf(OBJECT_TYPE)(it) || isOf(UNIT)(it) || isOf(TEAM)(it)), thing = parameters.find(isOf(OBJECT_TYPE))
      if (first && isOf(UNIT)(first) && action.getActionType() === A.NAMED_TRANSFER_OWNERSHIP_PLAYER) all.add(scripts.getUnitNamed(first.getString())?.getTemplate() ?? null)
      else if (first && isOf(TEAM)(first)) scripts.getTeamNamed(first.getString())?.iterateObjects(obj => void all.add(obj!.getTemplate()), null)
      else if (thing) all.add(named(thing.getString()))
    }
    return [...all].filter(it => it !== null)
  }
  /** A kind of team of one of them of which nobody is there any more or yet: who comes now can be another one's. While there are some the next ones go where they have gone, since scripts call all of them by one name. */
  private teamForThem(name: string): TeamPrototype | null {
    const kind = G.TheTeamFactory!.findTeamPrototype(name)
    if (!kind || !this.members.includes(kind.getControllingPlayer()!)) return null
    for (let team = kind.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) if (team.hasAnyObjects()) return null
    return kind
  }
}
/** Those whose army somebody still leads: what one had who has left for good is another one's (MSG_SELF_DESTRUCT). Where that goes for nobody it is all of them. */
export function living(members: readonly Player[]): readonly Player[] {
  const alive = members.filter(it => !it.m_isPlayerDead)
  return alive.length > 0 ? alive : members
}
/** All that he has is another one's from now on. Teams to which the map has given a name stay together and keep it: else a script would take one that has gone over for one that has fallen, and a mission can be lost by that. */
export function leaveTo(heir: Player, him: Player): void {
  const own = him.getDefaultTeam(), named = him.getPlayerTeams()!.filter(kind => kind !== own?.getPrototype()), people: [Object, Team][] = []
  for (const kind of named) {
    for (let team = kind.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) people.push([obj, team])
    }
  }
  heir.transferAssetsFromThat(him)
  for (const kind of named) kind.setControllingPlayer(heir)
  for (const [obj, team] of people) if (obj.getControllingPlayer() === heir) obj.setTeam(team)
}
/** All of the party where the first is meant, else him alone */
export const together = (player: Player): readonly Player[] => G.TheScriptEngine!.m_party?.members[0] === player ? G.TheScriptEngine!.m_party.members : [player]
/** By whose command centre he has the battles against generals find out which side he is, and choose what is shown and said: that goes by the first one, whatever side the others have. */
export function isAskedForSide(first: Player, member: Player, kinds: readonly (ThingTemplate | null)[]): boolean {
  if (member === first) return false
  const asksFor = (player: Player): boolean => {
    const building = G.TheThingFactory!.findTemplate(player.getPlayerTemplate()?.getStartingBuilding() ?? '', false)
    return building !== null && kinds.some(it => it?.isEquivalentTo(building))
  }
  return asksFor(member) && !asksFor(first)
}
/** The kinds of teams of all of them */
export const teamsOfAll = (player: Player): readonly (TeamPrototype | null)[] => G.TheScriptEngine!.m_party?.members[0] === player ? together(player).flatMap(it => [...it.getPlayerTeams()!]) : player.getPlayerTeams()!
