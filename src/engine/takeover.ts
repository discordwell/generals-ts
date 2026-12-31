// Ours and not translated: a computer player takes the place of somebody who has gone in the middle of a game, and hands it back. docs/multiplayer.md says what it does.

import {
  AISkirmishPlayer, BuildListInfo, Condition_ConditionType, Coord3D, type Dict, G, GameDifficulty, GameMessage_Type, KEYNAME, KindOfType, LOGICFRAMES_PER_SECOND, MAX_GENERIC_SCRIPTS, NAMEKEY,
  type Object, ObjectID, ObjectStatusTypes, Parameter_ParameterType, type PilotFindVehicleUpdate, type Player, PlayerType, RebuildHoleBehavior, ref, refTo, type Script, type ScriptAction, ScriptAction_ScriptActionType, type ScriptGroup,
  ScriptList, Snapshot, StaticNameKey, type TeamPrototype, type ThingTemplate, UpdateSleepTime, type Xfer, XferMode,
  TheKey_playerFaction, TheKey_playerName, TheKey_teamEnemySightedScript, TheKey_teamAllClearScript, TheKey_teamGenericScriptHook, TheKey_teamName, TheKey_teamOnCreateScript, TheKey_teamOnDestroyedScript, TheKey_teamOnIdleScript,
  TheKey_teamOnUnitDestroyedScript, TheKey_teamOwner, TheKey_teamProductionCondition, CommandSourceType,
} from './all.ts'

const { INVALID_ID } = ObjectID
const T = GameMessage_Type

/** Two orders that no player can give: patternOf does not know them. One integer: the GameDifficulty. */
export const MSG_TAKE_OVER = 1800 as GameMessage_Type
export const MSG_HAND_BACK = 1801 as GameMessage_Type

const key_pilotFindVehicle = new StaticNameKey('PilotFindVehicleUpdate')

/** A computer player in the place of somebody who has gone. He knows what is there already and counts it as built when his scripts ask for it. */
export class StandInPlayer extends AISkirmishPlayer {
  /** What install has added. It makes them again when a saved game is loaded. */
  readonly m_groups = new Set<ScriptGroup>()
  readonly m_scripts = new Set<Script>()
  readonly m_prototypes: TeamPrototype[] = []
  /** Whether the player could build before. */
  m_couldBuildUnits = true
  m_couldBuildBase = true
  /** The clock of the scripts stands at 0 when they begin. In the second round it is put where a computer would have it that has played from the start. */
  m_rounds = 0

  override update(): void {
    if (this.m_rounds < 2 && ++this.m_rounds === 2) windClock(this)
    super.update()
  }

  /** One more of these is there than the scripts have asked for. */
  private hasMore(thingName: string): boolean {
    const plan = G.TheThingFactory!.findTemplate(thingName)
    if (plan?.isKindOf(KindOfType.KINDOF_FS_POWER) && !this.m_player.getEnergy().hasSufficientPower()) return false
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      if (info.getTemplateName() !== thingName || info.isPriorityBuild() || G.TheGameLogic!.findObjectByID(info.getObjectID()) === null) continue
      info.markPriorityBuild()
      return true
    }
    return false
  }
  override buildSpecificAIBuilding(thingName: string): void { if (!this.hasMore(thingName)) super.buildSpecificAIBuilding(thingName) }
  override buildBySupplies(minimumCash: number, thingName: string): void { if (!this.hasMore(thingName)) super.buildBySupplies(minimumCash, thingName) }
  override buildAIBaseDefenseStructure(thingName: string, flank: boolean): void { if (!this.hasMore(thingName)) super.buildAIBaseDefenseStructure(thingName, flank) }

  override xfer(xfer: Xfer): void {
    super.xfer(xfer)
    xfer.xferVersion(ref(1), 1)
    xfer.xferBool(refTo(this as StandInPlayer, 'm_couldBuildUnits'))
    xfer.xferBool(refTo(this as StandInPlayer, 'm_couldBuildBase'))
    xfer.xferInt(refTo(this as StandInPlayer, 'm_rounds'))
  }
}

export const isStandIn = (player: Player): boolean => player.m_ai instanceof StandInPlayer

/** Whether this order comes from somebody whose place a computer has. Only what the relay says of him counts then. */
export function isOrderOfAbsent(player: Player, type: GameMessage_Type): boolean {
  return type > T.MSG_BEGIN_NETWORK_MESSAGES && type < T.MSG_END_NETWORK_MESSAGES && type !== MSG_TAKE_OVER && type !== MSG_HAND_BACK && type !== T.MSG_SELF_DESTRUCT && type !== T.MSG_LOGIC_CRC
    && type !== T.MSG_SET_REPLAY_CAMERA && isStandIn(player)
}

/** A computer plays on for this player, from this frame on. */
export function takeOver(player: Player, level: GameDifficulty): void {
  if (player.getPlayerType() !== PlayerType.PLAYER_HUMAN || !player.isPlayerActive()) return
  if (level < GameDifficulty.DIFFICULTY_EASY || level > GameDifficulty.DIFFICULTY_HARD) level = GameDifficulty.DIFFICULTY_NORMAL
  const ai = install(player, level)
  learnBase(ai)
  learnUnits(ai)
}

/** The player is his own master again. His units keep the order that they have. */
export function handBack(player: Player): void {
  const ai = player.m_ai
  if (!(ai instanceof StandInPlayer)) return
  player.setPlayerType(PlayerType.PLAYER_HUMAN, false) // The queue of the teams that he was making goes with him.
  player.setCanBuildUnits(ai.m_couldBuildUnits)
  player.setCanBuildBase(ai.m_couldBuildBase)
  player.setBuildList(null)

  const own = player.getDefaultTeam()!
  G.TheScriptEngine!.removeAllSequentialScripts_Team(own)
  own.setTeamTargetObject(null)
  own.setCurrentWaypoint(null)
  for (const prototype of ai.m_prototypes) {
    for (let team = prototype.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) team.transferUnitsTo(own)
    prototype.destroy()
  }
  for (const obj of objectsOf(player)) {
    G.TheScriptEngine!.removeAllSequentialScripts(obj)
    obj.getAIUpdateInterface()?.setAttackInfo(null)
  }
  removeScripts(player, ai)
  if (player.isLocalPlayer()) G.TheControlBar?.markUIDirty()
}

/** In the order in which they lie in the logic, which is the same for everybody. */
function objectsOf(player: Player): Object[] {
  const all: Object[] = []
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getControllingPlayer() === player && !obj.isDestroyed() && !obj.isEffectivelyDead()) all.push(obj)
  return all
}

/** The scripts give a computer money now and then, and sell all when it has lost. Nobody shall have that from being away. */
const LEFT_OUT = new Set<ScriptAction_ScriptActionType>([ScriptAction_ScriptActionType.PLAYER_GIVE_MONEY, ScriptAction_ScriptActionType.PLAYER_SELL_EVERYTHING])

const SCRIPTS_OF_TEAM = [
  TheKey_teamOnCreateScript, TheKey_teamOnIdleScript, TheKey_teamOnUnitDestroyedScript, TheKey_teamOnDestroyedScript, TheKey_teamEnemySightedScript, TheKey_teamAllClearScript, TheKey_teamProductionCondition,
]

/** Gives the player a computer with the scripts and teams of his side, as Player::initFromDict does at the start of a game. */
function install(player: Player, level: GameDifficulty): StandInPlayer {
  const { m_canBuildUnits, m_canBuildBase } = player
  player.m_playerType = PlayerType.PLAYER_COMPUTER
  const ai = new StandInPlayer(player)
  player.m_ai = ai
  ai.setAIDifficulty(level)
  ai.m_couldBuildUnits = m_canBuildUnits
  ai.m_couldBuildBase = m_canBuildBase

  const sides = G.TheSidesList!, qualifier = `${player.getMpStartIndex()}`
  let side = 0
  while (side < sides.getNumSkirmishSides() && G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY(sides.getSkirmishSideInfo(side).getDict().getAsciiString(TheKey_playerFaction.key())))?.getSide() !== player.getSide()) side++
  if (side === sides.getNumSkirmishSides()) return ai

  const { m_playerName } = player, templateName = sides.getSkirmishSideInfo(side).getDict().getAsciiString(TheKey_playerName.key())
  const scripts = sides.getSkirmishSideInfo(side).getScriptList()?.duplicateAndQualify(qualifier, templateName + qualifier, m_playerName)
  if (scripts) addScripts(player, ai, scripts, new Map([[`team${templateName}${qualifier}`, `team${m_playerName}`]]))

  for (let i = 0; i < sides.getNumSkirmishTeams(); i++) {
    const dict = sides.getSkirmishTeamInfo(i).getDict()
    const name = dict.getAsciiString(TheKey_teamName.key())
    if (dict.getAsciiString(TheKey_teamOwner.key()) !== templateName || name === `team${templateName}` || G.TheTeamFactory!.findTeamPrototype(name + qualifier)) continue
    G.TheTeamFactory!.initTeam(name + qualifier, m_playerName, false, qualified(dict, qualifier))
    ai.m_prototypes.push(G.TheTeamFactory!.findTeamPrototype(name + qualifier)!)
  }
  for (const script of scriptsOf(ai)) prepare(script)
  return ai
}

function* scriptsOf(ai: StandInPlayer): Generator<Script> {
  yield* ai.m_scripts
  for (const group of ai.m_groups) for (let script = group.getScript(); script; script = script.getNext()) yield script
}

/** The dict of a team with the names of this player's scripts */
function qualified(dict: Dict, qualifier: string): Dict {
  const own = dict.clone(), exists = ref(false)
  const keys = [...SCRIPTS_OF_TEAM.map(key => key.key()), ...Array.from({ length: MAX_GENERIC_SCRIPTS }, (_, i) => NAMEKEY(`${KEYNAME(TheKey_teamGenericScriptHook.key())}${i}`))]
  for (const key of keys) {
    const script = own.getAsciiString(key, exists)
    if (exists.value && script !== '') own.setAsciiString(key, script + qualifier)
  }
  return own
}

function prepare(script: Script): void {
  G.TheScriptEngine!.checkConditionsForTeamNames(script)
  if (script.getDelayEvalSeconds() > 0) script.setFrameToEvaluate((G.TheGameLogic!.getFrame() + script.getFrameToEvaluate()) >>> 0)
}

/** Behind the scripts that the player has. `teams`: which team stands for another one, since his own default team stays. */
function addScripts(player: Player, ai: StandInPlayer, scripts: ScriptList, teams: Map<string, string>): void {
  const info = G.TheSidesList!.getSideInfo(player.getPlayerIndex())
  if (!info.getScriptList()) info.setScriptList(new ScriptList())
  const own = info.getScriptList()!
  for (let next: Script | null, script = scripts.getScript(); script; script = next) {
    next = script.getNext()
    script.setNextScript(null)
    own.addScript(script, Infinity)
    ai.m_scripts.add(script)
    fit(script, teams)
  }
  for (let next: ScriptGroup | null, group = scripts.getScriptGroup(); group; group = next) {
    next = group.getNext()
    group.setNextGroup(null)
    own.addGroup(group, Infinity)
    ai.m_groups.add(group)
    for (let script = group.getScript(); script; script = script.getNext()) fit(script, teams)
  }
  scripts.m_firstScript = null
  scripts.m_firstGroup = null
}

function fit(script: Script, teams: Map<string, string>): void {
  const kept = (first: ScriptAction | null): ScriptAction | null => {
    let head: ScriptAction | null = null, last: ScriptAction | null = null
    for (let next: ScriptAction | null, action = first; action; action = next) {
      next = action.getNext()
      action.setNextAction(null)
      if (LEFT_OUT.has(action.getActionType())) continue
      for (let i = 0; i < action.getNumParameters(); i++) {
        const parameter = action.getParameter(i)!
        if (parameter.getParameterType() === Parameter_ParameterType.TEAM) parameter.friend_setString(teams.get(parameter.getString()) ?? parameter.getString())
      }
      if (last) last.setNextAction(action)
      else head = action
      last = action
    }
    return head
  }
  script.setAction(kept(script.getAction()))
  script.setFalseAction(kept(script.getFalseAction()))
}

function removeScripts(player: Player, ai: StandInPlayer): void {
  const info = G.TheSidesList!.getSideInfo(player.getPlayerIndex()), own = info.getScriptList()
  if (!own) return
  const scripts: Script[] = [], groups: ScriptGroup[] = []
  for (let script = own.getScript(); script; script = script.getNext()) scripts.push(script)
  for (let group = own.getScriptGroup(); group; group = group.getNext()) groups.push(group)
  own.m_firstScript = null
  own.m_firstGroup = null
  for (const script of scripts) {
    script.setNextScript(null)
    if (!ai.m_scripts.has(script)) own.addScript(script, Infinity)
  }
  for (const group of groups) {
    group.setNextGroup(null)
    if (!ai.m_groups.has(group)) own.addGroup(group, Infinity)
  }
}

/** What counts the time in the scripts, one step in each so many seconds, gets the steps of the game so far. The rest follows from it: which wave of attacks, which buildings. */
function windClock(ai: StandInPlayer): void {
  const isForLevel = (script: Script): boolean => [script.isEasy(), script.isNormal(), script.isHard()][ai.getAIDifficulty()]!
  for (const script of scriptsOf(ai)) {
    const seconds = script.getDelayEvalSeconds(), either = script.getOrCondition(), action = script.getAction()
    if (seconds <= 0 || script.isOneShot() || script.isSubroutine() || !script.isActive() || !isForLevel(script) || either?.getNextOrCondition() || either?.getFirstAndCondition()?.getNext()) continue
    if (either?.getFirstAndCondition()?.getConditionType() !== Condition_ConditionType.CONDITION_TRUE || action?.getActionType() !== ScriptAction_ScriptActionType.INCREMENT_COUNTER || action.getNext()) continue
    for (let i = Math.floor(G.TheGameLogic!.getFrame() / (seconds * LOGICFRAMES_PER_SECOND)); i > 0; i--) G.TheScriptEngine!.friend_executeAction(action)
  }
}

/** Where he looks for his base: at the command center, else where he began, else in the middle of what he has. */
function homeOf(player: Player, structures: Object[]): Coord3D {
  const home = new Coord3D()
  const center = structures.find(obj => obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER))
  if (center) return home.set(center.getPosition()!)
  const start = G.TheTerrainLogic!.getWaypointByName(`Player_${player.getMpStartIndex() + 1}_Start`)?.getLocation()
  if (start && (structures.length === 0 || structures.some(obj => near(obj.getPosition()!, start) < BASE * BASE))) return home.set(start)
  for (const obj of structures) {
    home.x = Math.fround(home.x + Math.fround(obj.getPosition()!.x / structures.length))
    home.y = Math.fround(home.y + Math.fround(obj.getPosition()!.y / structures.length))
  }
  return home
}
const BASE = 1000
const near = (a: Coord3D, b: Coord3D): number => {
  const dx = Math.fround(a.x - b.x), dy = Math.fround(a.y - b.y)
  return Math.fround(Math.fround(dx * dx) + Math.fround(dy * dy))
}

/** The list of what his side builds, laid around his base, with what is there in its places, and behind it all else that he has. */
function learnBase(ai: StandInPlayer): void {
  const player = ai.m_player
  const structures = objectsOf(player).filter(obj => obj.isKindOf(KindOfType.KINDOF_STRUCTURE) && !obj.isKindOf(KindOfType.KINDOF_MINE) && !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING)
    && (obj.isFactionStructure() || obj.isKindOf(KindOfType.KINDOF_REBUILD_HOLE) || obj.getProductionUpdateInterface() !== null))
  let list: BuildListInfo | null = null
  for (let build = G.TheAI!.getAiData()!.m_sideBuildLists; build; build = build.m_next) if (build.m_side === player.getSide()) list = build.m_buildList!.duplicate()
  ai.layOut(list, homeOf(player, structures))
  player.setBuildList(list)

  const others: Object[] = []
  for (const obj of structures) {
    const thing = thingOf(obj)
    let best: BuildListInfo | null = null, bestDistance = 0
    for (let info = list; info; info = info.getNext()) {
      if (info.getObjectID() !== INVALID_ID || !thing || !G.TheThingFactory!.findTemplate(info.getTemplateName())?.isEquivalentTo(thing)) continue
      const distance = near(info.getLocation(), obj.getPosition()!)
      if (best && distance >= bestDistance) continue
      best = info
      bestDistance = distance
    }
    if (best) settle(best, obj)
    else others.push(obj)
  }
  for (let info = list; info; info = info.getNext()) if (info.getObjectID() === INVALID_ID) info.incrementNumRebuilds() // as in newMap: the first time counts too
  ai.computeCenterAndRadiusOfBase(ai.m_baseCenter, refTo(ai as StandInPlayer, 'm_baseRadius'))
  for (const obj of others) {
    player.addToBuildList(obj)
    const info = player.getBuildList()!
    info.setTemplateName(thingOf(obj)?.getName() ?? '')
    settle(info, obj)
  }

  const centers: BuildListInfo[] = []
  for (let info = player.getBuildList(); info; info = info.getNext()) {
    const obj = G.TheGameLogic!.findObjectByID(info.getObjectID())
    if (!obj || obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) continue
    ai.checkForSupplyCenter(info, obj)
    if (!info.isSupplyBuilding()) continue
    info.setCurrentGatherers(0)
    centers.push(info)
  }
  assignGatherers(player, centers)
}

/** Of a hole the building that rises from it again */
function thingOf(obj: Object): ThingTemplate | null {
  return obj.isKindOf(KindOfType.KINDOF_REBUILD_HOLE) ? (RebuildHoleBehavior.getRebuildHoleBehaviorInterfaceFromObject(obj) as RebuildHoleBehavior | null)?.m_rebuildTemplate ?? null : obj.getTemplate()
}

function settle(info: BuildListInfo, obj: Object): void {
  const { x, y } = obj.getPosition()!
  info.setLocation(new Coord3D(x, y, 0)) // All build list locations are ground relative.
  info.setAngle(obj.getOrientation())
  info.setObjectID(obj.getID())
  info.setObjectTimestamp((G.TheGameLogic!.getFrame() + 1) >>> 0)
  info.setUnderConstruction(obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))
}

/** Whoever brings supplies belongs to the nearest center from now on. Who stands about and can do nothing else begins with it. */
function assignGatherers(player: Player, centers: BuildListInfo[]): void {
  for (const obj of objectsOf(player)) {
    const ai = obj.isKindOf(KindOfType.KINDOF_HARVESTER) ? obj.getAI() : null, truck = ai?.getSupplyTruckAIInterface()
    if (!ai || !truck || obj.getContainedBy()) continue
    if (!truck.isCurrentlyFerryingSupplies() && !truck.isForcedIntoWantingState()) {
      if (obj.isKindOf(KindOfType.KINDOF_DOZER) || !ai.isIdle() || (obj.getContain()?.getContainCount() ?? 0) > 0) continue
      truck.setForceWantingState(true)
    }
    let best = centers.find(info => info.getObjectID() === truck.getPreferredDockID())
    if (!best) {
      for (const info of centers) if (!best || near(info.getLocation(), obj.getPosition()!) < near(best.getLocation(), obj.getPosition()!)) best = info
      if (best) ai.aiDock(G.TheGameLogic!.findObjectByID(best.getObjectID()), CommandSourceType.CMD_FROM_PLAYER) // as in AIPlayer.queueSupplyTruck: so it sticks
    }
    best?.setCurrentGatherers(best.getCurrentGatherers() + 1)
  }
}

function learnUnits(ai: StandInPlayer): void {
  for (const obj of objectsOf(ai.m_player)) {
    const pilot = obj.findUpdateModule(key_pilotFindVehicle.key()) as PilotFindVehicleUpdate | null
    if (pilot) pilot.setWakeFrame(obj, UpdateSleepTime.UPDATE_SLEEP_NONE) // It sleeps for ever when its owner is no computer.
  }
}

/** Who is away. It stands in a saved game right behind the map, so that the scripts and teams are there when their state is read. */
export class TakeOverSnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref(1), 1)
    const isLoad = xfer.getXferMode() === XferMode.XFER_LOAD
    const standIns = isLoad ? [] : absentPlayers()
    const count = ref(standIns.length)
    xfer.xferInt(count)
    for (let i = 0; i < count.value; i++) {
      const ai = standIns[i]?.m_ai as StandInPlayer | undefined
      const index = ref(standIns[i]?.getPlayerIndex() ?? 0), level = ref<number>(ai?.getAIDifficulty() ?? 0), firstID = ref(ai?.m_prototypes[0]?.getID() ?? 0)
      xfer.xferInt(index)
      xfer.xferInt(level)
      xfer.xferUnsignedInt(firstID)
      if (!isLoad) continue
      const player = G.ThePlayerList!.getNthPlayer(index.value)
      if (player?.getPlayerType() !== PlayerType.PLAYER_HUMAN) throw new Error('SC_INVALID_DATA')
      const factory = G.TheTeamFactory!, highest = factory.m_uniqueTeamPrototypeID
      if (firstID.value) factory.m_uniqueTeamPrototypeID = firstID.value - 1
      install(player, level.value as GameDifficulty)
      factory.m_uniqueTeamPrototypeID = Math.max(highest, factory.m_uniqueTeamPrototypeID)
    }
  }
  loadPostProcess(): void {}
}
export function absentPlayers(): Player[] {
  return Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(isStandIn)
}
