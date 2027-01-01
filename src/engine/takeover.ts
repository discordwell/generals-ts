// Ours and not translated: a computer player takes the place of somebody who has gone in the middle of a game, and hands it back. docs/multiplayer.md says what it does.

import {
  AIStateType, AISkirmishPlayer, type AIUpdateInterface, type CommandButtonHuntUpdate, BuildListInfo, CanMakeType, Condition_ConditionType, Coord3D, type Dict, G, GameDifficulty, GameLogicRandomValue, GameMessage_Type, GUICommandType, KEYNAME, KindOfType, Large, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAX_COMMANDS_PER_SET, MAX_GENERIC_SCRIPTS, NAMEKEY, NO_MAX_SHOTS_LIMIT, Relationship,
  type Object, ObjectID, ObjectStatusTypes, type Parameter, Parameter_ParameterType, type PilotFindVehicleUpdate, type Player, PlayerType, PolygonTrigger, RebuildHoleBehavior, Region3D, ICoord3D, INNER_PERIMETER, OUTER_PERIMETER, MAX_SLOTS, ref, refTo, type Script, type ScriptAction, ScriptAction_ScriptActionType, type ScriptGroup,
  ScriptList, Snapshot, StaticNameKey, type TeamPrototype, type ThingTemplate, UpdateSleepTime, WeaponAffectsMaskType, WeaponSlotType, type Xfer, XferMode,
  TheKey_playerFaction, TheKey_playerName, TheKey_teamEnemySightedScript, TheKey_teamAllClearScript, TheKey_teamGenericScriptHook, TheKey_teamName, TheKey_teamOnCreateScript, TheKey_teamOnDestroyedScript, TheKey_teamOnIdleScript,
  TheKey_teamOnUnitDestroyedScript, TheKey_teamOwner, TheKey_teamProductionCondition, CommandSourceType,
} from './all.ts'

const { INVALID_ID } = ObjectID
const T = GameMessage_Type

/** Goes up with each change after which a computer plays on otherwise in somebody's place: programs with different ones come to different games, so rooms compare it (ownProgram). */
export const STAND_IN = 4

/** Two orders that no player can give: patternOf does not know them. One integer: the GameDifficulty. */
export const MSG_TAKE_OVER = 1800 as GameMessage_Type
export const MSG_HAND_BACK = 1801 as GameMessage_Type

const STAYS = MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE, KindOfType.KINDOF_DOZER, KindOfType.KINDOF_HARVESTER, KindOfType.KINDOF_DRONE, KindOfType.KINDOF_IGNORED_IN_GUI)
const key_pilotFindVehicle = new StaticNameKey('PilotFindVehicleUpdate')
const key_commandButtonHunt = new StaticNameKey('CommandButtonHuntUpdate')

const SETTLING = 90 * LOGICFRAMES_PER_SECOND

/** A computer player in the place of somebody who has gone. He knows what is there already and counts it as built when his scripts ask for it. */
export class StandInPlayer extends AISkirmishPlayer {
  /** What install has added. It makes them again when a saved game is loaded. */
  readonly m_groups = new Set<ScriptGroup>()
  readonly m_scripts = new Set<Script>()
  readonly m_prototypes: TeamPrototype[] = []
  /** Whether the player could build before. */
  m_couldBuildUnits = true
  m_couldBuildBase = true
  /** Until then at the latest he sees to his income first. */
  m_settles = 0
  /** While he has hardly enough for that he makes nobody, and the clock of the scripts stands at 0, as when a game begins. Then it is put to the time of the game: what a computer would have by now comes all at once. */
  m_isPoor = true
  /** What he has begun before the scripts have asked for it. */
  readonly m_ahead: string[] = []
  /** The frames in which those whom no team wants may be sent again: to help, and against the enemy. */
  m_nextHelp = 0
  m_nextStrike = 0
  /** What he had half a minute ago, and whether it is more now and he does nothing with it. */
  m_money = 0
  m_nextCount = 0
  m_isStuck = false

  override update(): void {
    const frame = G.TheGameLogic!.getFrame(), isTurn = frame % (2 * LOGICFRAMES_PER_SECOND) === this.m_player.getPlayerIndex()
    if (isTurn && frame > this.m_settles - SETTLING && this.m_settles > 0) { // Not yet in the first frame: the scripts begin in the next one, and set their clock to 0.
      const wasPoor = this.m_isPoor, isSettled = this.seeToSupplies() || frame > this.m_settles
      if (isSettled) {
        this.m_settles = 0
        this.m_isPoor = false
      }
      if (wasPoor && !this.m_isPoor) windClock(this)
    }
    super.update()
    if (isTurn) this.leadRest()
  }

  /** Without supplies nothing lasts. Whoever takes over where there is no building for them, or nobody who brings them, sees to that before all else. Says whether it is there, or cannot be. */
  private seeToSupplies(): boolean {
    let center: Object | null = null, gatherers = 0
    for (const obj of objectsOf(this.m_player)) {
      if (obj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
        const truck = obj.getAI()?.getSupplyTruckAIInterface()
        if (truck?.isCurrentlyFerryingSupplies() || truck?.isForcedIntoWantingState()) gatherers++
      } else if (bringsSupplies(obj.getTemplate()!)) center = obj
    }
    if (center) return gatherers > 0 || center.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) // The first one comes with it.
    let thing = this.findSupplyCenter(1000) ? G.TheThingFactory!.firstTemplate() : null
    while (thing && !(thing.getDefaultOwningSide() === this.m_player.getSide() && thing.isKindOf(KindOfType.KINDOF_STRUCTURE) && bringsSupplies(thing))) thing = thing.friend_getNextTemplate()
    if (!thing) return true
    if (this.m_player.getMoney().countMoney() >= thing.calcCostToBuild(this.m_player) + 2000) this.m_isPoor = false
    const name = thing.getName(), isMissing = (info: BuildListInfo): boolean => G.TheGameLogic!.findObjectByID(info.getObjectID()) === null
    let first: BuildListInfo | null
    if (this.m_player.canBuild(thing)) {
      first = this.find(info => info.getTemplateName() === name && info.isPriorityBuild() && isMissing(info))
      if (!first) {
        super.buildBySupplies(10000, name) // It comes to the head of the list.
        this.m_ahead.push(name)
      }
    } else { // Power is the only thing that a building for supplies asks for.
      const powers: BuildListInfo[] = []
      for (let info = this.m_player.getBuildList(); info; info = info.getNext()) if (G.TheThingFactory!.findTemplate(info.getTemplateName())?.isKindOf(KindOfType.KINDOF_FS_POWER)) powers.push(info)
      first = powers.some(info => !isMissing(info)) ? null : powers.find(info => info.isPriorityBuild()) ?? powers[0] ?? null
      if (first && !first.isPriorityBuild()) {
        first.markPriorityBuild()
        this.m_ahead.push(first.getTemplateName())
      }
    }
    if (!first) return false
    this.takeOut(first)
    first.setNextBuildList(this.m_player.m_pBuildList)
    this.m_player.m_pBuildList = first
    return false
  }
  private find(is: (info: BuildListInfo) => boolean): BuildListInfo | null {
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) if (is(info)) return info
    return null
  }
  private takeOut(info: BuildListInfo): void {
    const before = this.find(other => other.getNext() === info)
    if (before) before.setNextBuildList(info.getNext())
    else this.m_player.m_pBuildList = info.getNext()
    info.setNextBuildList(null)
  }
  override doTeamBuilding(): void {
    if (!this.m_isPoor) super.doTeamBuilding()
    else if (G.TheGameLogic!.getFrame() % LOGICFRAMES_PER_SECOND === 0) this.queueSupplyTruck()
  }

  /**
   * The teams of the scripts take what a computer of this side would have made. A player has others too, and more of them. So whoever stands about helps where a building of his own or of his allies is shot at, and from time to
   * time all of them together go for the nearest building of the enemy, when they are enough.
   */
  private leadRest(): void {
    const frame = G.TheGameLogic!.getFrame(), rest: Object[] = [], alone: Object[] = [], middle = new Coord3D()
    let strength = 0
    for (let obj = this.m_player.getDefaultTeam()!.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      const ai = obj.getAI()
      if (!ai || obj.isAnyKindOf(STAYS) || obj.getContainedBy() || !obj.isMobile() || obj.isEffectivelyDead() || !ai.isIdle()) continue
      ai.setIsRecruitable(true) // He is back from where leadRest has sent him.
      if (ai.getHackInternetAIInterface()) ai.aiHackInternet(CommandSourceType.CMD_FROM_AI)
      else if (!obj.isAbleToAttack()) continue
      else if (goesAlone(obj)) alone.push(obj)
      else {
        rest.push(obj)
        strength += worthOf(obj)
        middle.x = Math.fround(middle.x + obj.getPosition()!.x)
        middle.y = Math.fround(middle.y + obj.getPosition()!.y)
      }
    }
    middle.x = Math.fround(middle.x / Math.max(rest.length, 1))
    middle.y = Math.fround(middle.y / Math.max(rest.length, 1))

    const enemy = this.getAiEnemy(), base = Math.fround(this.m_baseRadius + 300)
    let own = 0, against = 0, target: Object | null = null, attacker: Object | null = null, isOwn = false
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      const owner = obj.getControllingPlayer()
      if (obj.isEffectivelyDead()) continue
      const isFighter = obj.isAbleToAttack() && !obj.isKindOf(KindOfType.KINDOF_PROJECTILE)
      if (isFighter && owner === enemy) against += obj.isKindOf(KindOfType.KINDOF_STRUCTURE) ? 2 * worthOf(obj) : worthOf(obj) // A tower is worth twice its price to whoever has to come to it.
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        if (owner === enemy) {
          if (obj.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY) && (!target || near(obj.getPosition()!, middle) < near(target.getPosition()!, middle))) target = obj
        } else if (!isOwn && (owner === this.m_player || this.m_player.getRelationship(obj.getTeam()) === Relationship.ALLIES)) {
          const body = obj.getBodyModule(), last = body?.getLastDamageTimestamp() ?? 0
          const by = last <= frame && last + 3 * LOGICFRAMES_PER_SECOND > frame ? G.TheGameLogic!.findObjectByID(body!.getLastDamageInfo()?.in.m_sourceID ?? INVALID_ID) : null
          if (!by || this.m_player.getRelationship(by.getTeam()) !== Relationship.ENEMIES) continue
          attacker = by
          isOwn = owner === this.m_player
        }
      } else if (isFighter) {
        if (owner === this.m_player) own += worthOf(obj)
        if (!isOwn && this.isIntruder(obj, base)) {
          attacker = obj
          isOwn = true
        }
      }
    }
    // The scripts know teams for the factories that a computer has by now. When some are missing his money only grows.
    if (frame >= this.m_nextCount) {
      const money = this.m_player.getMoney().countMoney()
      this.m_isStuck = money > this.m_money && money >= G.TheAI!.getAiData()!.m_resourcesPoor
      this.m_money = money
      this.m_nextCount = frame + 30 * LOGICFRAMES_PER_SECOND
    }
    if (this.m_isStuck && own < against) this.trainAnybody()
    if (attacker) {
      if (frame < this.m_nextHelp) return
      this.m_nextHelp = frame + 10 * LOGICFRAMES_PER_SECOND
      const at = attacker.getPosition()!, helpers = this.enoughAgainst(at, rest, isOwn)
      if (helpers.length > 0) send(helpers, at)
    } else if (target && frame >= this.m_nextStrike && strength >= Math.max(2000, against)) {
      this.m_nextStrike = frame + [240, 120, 60][this.getAIDifficulty()]! * LOGICFRAMES_PER_SECOND
      send(rest, target.getPosition()!)
      for (const obj of alone) obj.getAI()!.aiHunt(CommandSourceType.CMD_FROM_SCRIPT)
      for (const obj of [...rest, ...alone]) obj.getAI()!.setIsRecruitable(false)
    }
  }
  /** The nearest ones, twice as strong as those whom they go against. For an ally nobody goes when they are too few. */
  private enoughAgainst(at: Coord3D, rest: Object[], isOwn: boolean): Object[] {
    let threat = 0
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      if (near(obj.getPosition()!, at) < 350 * 350 && obj.isAbleToAttack() && !obj.isKindOf(KindOfType.KINDOF_PROJECTILE) && this.m_player.getRelationship(obj.getTeam()) === Relationship.ENEMIES) threat += worthOf(obj)
    }
    const helpers: Object[] = []
    let strength = 0
    for (const obj of rest.map(obj => ({ obj, far: near(obj.getPosition()!, at) })).sort((a, b) => a.far - b.far || a.obj.getID() - b.obj.getID())) {
      if (strength > 2 * threat + 500) break
      strength += worthOf(obj.obj)
      if (obj.far > 200 * 200) helpers.push(obj.obj)
    }
    return isOwn || strength > threat ? helpers : []
  }

  /** One more of these is there than the scripts have asked for. */
  private hasMore(thingName: string): boolean {
    const ahead = this.m_ahead.indexOf(thingName)
    if (ahead >= 0) return this.m_ahead.splice(ahead, 1).length > 0
    const plan = G.TheThingFactory!.findTemplate(thingName)
    if (plan?.isKindOf(KindOfType.KINDOF_FS_POWER) && !this.m_player.getEnergy().hasSufficientPower()) return false
    const more = this.find(info => info.getTemplateName() === thingName && !info.isPriorityBuild() && G.TheGameLogic!.findObjectByID(info.getObjectID()) !== null)
    more?.markPriorityBuild()
    return more !== null
  }

  /** The scripts build nothing where such a one stands about. */
  private isIntruder(obj: Object, base: number): boolean {
    return near(obj.getPosition()!, this.m_baseCenter) < Math.fround(base * base) && this.m_player.getRelationship(obj.getTeam()) === Relationship.ENEMIES && !obj.isKindOf(KindOfType.KINDOF_AIRCRAFT)
      && (!obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) || obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED))
  }

  /** With an enemy anywhere near a computer waits, for the rest of the game if need be. When his money only grows he builds in his base all the same. */
  override isLocationSafe(pos: Coord3D | null, thing: ThingTemplate | null): boolean {
    const base = Math.fround(this.m_baseRadius + 300)
    return (this.m_isStuck && pos !== null && near(pos, this.m_baseCenter) < Math.fround(base * base)) || super.isLocationSafe(pos, thing)
  }

  /** Each free factory makes somebody who fights. */
  private trainAnybody(): void {
    if (this.m_player.getMoney().countMoney() < G.TheAI!.getAiData()!.m_resourcesPoor || !this.m_player.getCanBuildUnits()) return
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      const factory = G.TheGameLogic!.findObjectByID(info.getObjectID()), production = factory?.getProductionUpdateInterface(), buttons = factory && G.TheControlBar!.findCommandSet(factory.getCommandSetString())
      if (!factory || !production || !buttons || factory.getControllingPlayer() !== this.m_player || production.getProductionCount() > 0 || GameLogicRandomValue(1, 5) > 1) continue // The scripts come first.
      const things: ThingTemplate[] = []
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        const button = buttons.getCommandButton(i), thing = button?.getCommandType() === GUICommandType.GUI_COMMAND_UNIT_BUILD ? button.getThingTemplate() : null
        if (thing?.canPossiblyHaveAnyWeapon() && !thing.isKindOf(KindOfType.KINDOF_DOZER) && !thing.isKindOf(KindOfType.KINDOF_HARVESTER) && G.TheBuildAssistant!.canMakeUnit(factory, thing) === CanMakeType.CANMAKE_OK) things.push(thing)
      }
      if (things.length > 0) production.queueCreateUnit(things[GameLogicRandomValue(0, things.length - 1)]!, production.requestUniqueUnitID())
    }
  }

  /** Where nothing can be built the next one in the list has its turn, and this one looks for a place at home then. */
  override buildStructureWithDozer(plan: ThingTemplate, info: BuildListInfo): Object | null {
    const building = super.buildStructureWithDozer(plan, info)
    if (building || this.m_player.getMoney().countMoney() < plan.calcCostToBuild(this.m_player) || !this.findDozer(info.getLocation())) return building
    this.bringHome(plan, info)
    const last = this.find(other => other.getNext() === null)!
    if (last !== info) {
      this.takeOut(info)
      last.setNextBuildList(info)
    }
    return null
  }
  /** What brings money or guards it stays where it was meant to be. */
  private bringHome(plan: ThingTemplate, info: BuildListInfo): void {
    if (!plan.isKindOf(KindOfType.KINDOF_CASH_GENERATOR) && !plan.isKindOf(KindOfType.KINDOF_FS_BASE_DEFENSE)) info.setLocation(new Coord3D(this.m_baseCenter.x, this.m_baseCenter.y, 0))
  }
  /** What a player has built far away, at the enemy's gate perhaps, is not built there again. */
  override processBaseBuilding(): void {
    const far = Math.fround(this.m_baseRadius + 500)
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      if (near(info.getLocation(), this.m_baseCenter) < Math.fround(far * far) || G.TheGameLogic!.findObjectByID(info.getObjectID())) continue
      const plan = G.TheThingFactory!.findTemplate(info.getTemplateName())
      if (plan) this.bringHome(plan, info)
    }
    super.processBaseBuilding()
  }
  override buildSpecificAIBuilding(thingName: string): void { if (!this.hasMore(thingName)) super.buildSpecificAIBuilding(thingName) }
  override buildBySupplies(minimumCash: number, thingName: string): void { if (!this.hasMore(thingName)) super.buildBySupplies(minimumCash, thingName) }
  override buildAIBaseDefenseStructure(thingName: string, flank: boolean): void { if (!this.hasMore(thingName)) super.buildAIBaseDefenseStructure(thingName, flank) }

  override xfer(xfer: Xfer): void {
    super.xfer(xfer)
    xfer.xferVersion(ref(1), 1)
    xfer.xferBool(refTo(this as StandInPlayer, 'm_couldBuildUnits'))
    xfer.xferBool(refTo(this as StandInPlayer, 'm_couldBuildBase'))
    xfer.xferInt(refTo(this as StandInPlayer, 'm_settles'))
    xfer.xferBool(refTo(this as StandInPlayer, 'm_isPoor'))
    const count = ref(this.m_ahead.length)
    xfer.xferInt(count)
    for (let i = 0; i < count.value; i++) {
      const name = ref(this.m_ahead[i] ?? '')
      xfer.xferAsciiString(name)
      this.m_ahead[i] = name.value
    }
    xfer.xferInt(refTo(this as StandInPlayer, 'm_nextHelp'))
    xfer.xferInt(refTo(this as StandInPlayer, 'm_nextStrike'))
    xfer.xferUnsignedInt(refTo(this as StandInPlayer, 'm_money'))
    xfer.xferInt(refTo(this as StandInPlayer, 'm_nextCount'))
    xfer.xferBool(refTo(this as StandInPlayer, 'm_isStuck'))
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
  clearVariables(ai)
  // In a large battle nobody has counted what lies where as long as there was no computer to ask for it.
  if (Large.on) {
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      obj.handleValueMap()
      obj.handleThreatMap()
    }
  }
  ai.m_nextStrike = G.TheGameLogic!.getFrame() + 90 * LOGICFRAMES_PER_SECOND
  ai.m_settles = G.TheGameLogic!.getFrame() + SETTLING
  ai.m_money = player.getMoney().countMoney()
  ai.m_nextCount = G.TheGameLogic!.getFrame() + 30 * LOGICFRAMES_PER_SECOND
  learnBase(ai)
  learnUnits(ai)
}

/** All in one group, so that the slow ones are not left behind. */
function send(who: Object[], to: Coord3D): void {
  const group = G.TheAI!.createGroup()!
  for (const obj of who) group.add(obj)
  if (group.isEmpty()) G.TheAI!.destroyGroup(group)
  else group.groupAttackMoveToPosition(to, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
}
/** Aircraft, and whoever blows himself up: he would take his neighbours along. */
function goesAlone(obj: Object): boolean {
  if (obj.isKindOf(KindOfType.KINDOF_AIRCRAFT)) return true
  const isBomb = (one: Object | null): boolean => ((one?.getWeaponInWeaponSlot(WeaponSlotType.PRIMARY_WEAPON)?.getTemplate()?.getAffectsMask() ?? 0) & WeaponAffectsMaskType.WEAPON_KILLS_SELF) !== 0
  return isBomb(obj) || (obj.getContain()?.getContainedItemsList()?.some(isBomb) ?? false)
}
const worthOf = (obj: Object): number => obj.getTemplate()!.calcCostToBuild(obj.getControllingPlayer())
const bringsSupplies = (thing: ThingTemplate): boolean => thing.isKindOf(KindOfType.KINDOF_CASH_GENERATOR) && thing.getBehaviorModuleInfo().m_info.some(({ first }) => first === 'SupplyCenterDockUpdate')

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
    const unit = obj.getAI()
    if (!unit) continue
    unit.setAttackInfo(null)
    unit.setIsRecruitable(true)
    stopHunting(obj, unit)
  }
  removeScripts(player, ai)
  if (player.isLocalPlayer()) G.TheControlBar?.markUIDirty()
}

/** Whoever hunts would look for one victim after the other for the rest of the game, and no player can order that. He only ends the attack that he is at. */
function stopHunting(obj: Object, ai: AIUpdateInterface): void {
  const byButton = obj.findUpdateModule(key_commandButtonHunt.key()) as CommandButtonHuntUpdate | null
  if (byButton) {
    byButton.m_commandButton = null // Then it sleeps, as when a player gives an order.
    byButton.m_commandButtonName = ''
  }
  if (ai.getAIStateType() !== AIStateType.AI_HUNT) return
  const victim = ai.getCurrentVictim()
  if (victim) ai.aiAttackObject(victim, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
  else ai.aiIdle(CommandSourceType.CMD_FROM_SCRIPT)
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
  addAreasFor(ai)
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

/** What the scripts look for on a map, where a map lacks it: it was made for people only. Around each place where a player begins lie two squares as large as they are on the game's own maps, and any other area is the whole map. */
class AddedArea extends PolygonTrigger {}
const HALF_OF_SIDE: Record<string, number> = { [INNER_PERIMETER]: 500, [OUTER_PERIMETER]: 700 }

function addArea(name: string): void {
  if (G.TheTerrainLogic!.getTriggerAreaByName(name)) return
  const [, kind, place] = /^(\D+)(\d+)$/.exec(name) ?? [], half = HALF_OF_SIDE[kind ?? ''] ?? Infinity
  const middle = half === Infinity ? new Coord3D() : startOf(Number(place))
  if (!middle) return
  const map = new Region3D(), corner = new ICoord3D(), area = new AddedArea(5)
  G.TheTerrainLogic!.getExtent(map)
  area.setTriggerName(name)
  for (const [right, up] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    corner.x = Math.trunc(Math.min(Math.max(middle.x + right * half, map.lo.x), map.hi.x))
    corner.y = Math.trunc(Math.min(Math.max(middle.y + up * half, map.lo.y), map.hi.y))
    area.addPoint(corner)
  }
  PolygonTrigger.addPolygonTrigger(area)
}
const startOf = (place: number): Coord3D | null => G.TheTerrainLogic!.getWaypointByName(`Player_${place}_Start`)?.getLocation() ?? null

function addAreasFor(ai: StandInPlayer): void {
  for (let i = 1; i <= MAX_SLOTS; i++) for (const kind in HALF_OF_SIDE) addArea(`${kind}${i}`)
  for (const script of scriptsOf(ai)) for (const parameter of parametersOf(script)) if (parameter.getParameterType() === Parameter_ParameterType.TRIGGER_AREA && !parameter.getString().startsWith('[')) addArea(parameter.getString())
}
function addedAreas(): string[] {
  const names: string[] = []
  for (let area = PolygonTrigger.getFirstPolygonTrigger(); area; area = area.getNext()) if (area instanceof AddedArea) names.unshift(area.getTriggerName())
  return names
}

function* parametersOf(script: Script): Generator<Parameter> {
  for (let either = script.getOrCondition(); either; either = either.getNextOrCondition()) {
    for (let condition = either.getFirstAndCondition(); condition; condition = condition.getNext()) for (let i = 0; i < condition.getNumParameters(); i++) yield condition.getParameter(i)!
  }
  for (const first of [script.getAction(), script.getFalseAction()]) for (let action = first; action; action = action.getNext()) for (let i = 0; i < action.getNumParameters(); i++) yield action.getParameter(i)!
}

/** The scripts begin anew, and so do their flags, counters and timers: a computer that had this place before has left its own behind. */
function clearVariables(ai: StandInPlayer): void {
  const names = new Set<string>()
  for (const script of scriptsOf(ai)) for (const parameter of parametersOf(script)) if (parameter.getParameterType() === Parameter_ParameterType.FLAG || parameter.getParameterType() === Parameter_ParameterType.COUNTER) names.add(parameter.getString())
  for (const flag of G.TheScriptEngine!.m_flags) if (names.has(flag.name)) flag.value = false
  for (const counter of G.TheScriptEngine!.m_counters) {
    if (!names.has(counter.name)) continue
    counter.value = 0
    counter.isCountdownTimer = false
  }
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
      if (last) last.setNextAction(action)
      else head = action
      last = action
    }
    return head
  }
  script.setAction(kept(script.getAction()))
  script.setFalseAction(kept(script.getFalseAction()))
  for (const parameter of parametersOf(script)) if (parameter.getParameterType() === Parameter_ParameterType.TEAM) parameter.friend_setString(teams.get(parameter.getString()) ?? parameter.getString())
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
  const start = startOf(player.getMpStartIndex() + 1)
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
  const home = homeOf(player, structures)
  ai.layOut(list, home)
  player.setBuildList(list)

  const others: Object[] = []
  for (const obj of structures) {
    const thing = thingOf(obj)
    let best: BuildListInfo | null = null, bestDistance = 0
    for (let info = near(obj.getPosition()!, home) < BASE * BASE ? list : null; info; info = info.getNext()) { // What stands far away is none of the base, whose size follows from the list.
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
export function thingOf(obj: Object): ThingTemplate | null {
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
  let hasCalled = false
  for (const obj of objectsOf(ai.m_player)) {
    const pilot = obj.findUpdateModule(key_pilotFindVehicle.key()) as PilotFindVehicleUpdate | null
    if (pilot) pilot.setWakeFrame(obj, UpdateSleepTime.UPDATE_SLEEP_NONE) // It sleeps for ever when its owner is no computer.
    const contain = obj.getContain()
    if (hasCalled || !contain?.isTunnelContain() || contain.getContainCount() === 0) continue
    contain.orderAllPassengersToExit(CommandSourceType.CMD_FROM_SCRIPT, false) // Nobody would ever fetch them. All tunnels have the same ones.
    hasCalled = true
  }
}

/** Who is away. It stands in a saved game right behind the map, so that the scripts and teams are there when their state is read. */
export class TakeOverSnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref(1), 1)
    const isLoad = xfer.getXferMode() === XferMode.XFER_LOAD
    const areas = isLoad ? [] : addedAreas(), areaCount = ref(areas.length)
    xfer.xferInt(areaCount)
    for (let i = 0; i < areaCount.value; i++) {
      const name = ref(areas[i] ?? '')
      xfer.xferAsciiString(name)
      if (isLoad) addArea(name.value)
    }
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
/** Whether a saved game needs it. */
export const wasTakenOver = (): boolean => absentPlayers().length > 0 || addedAreas().length > 0
function absentPlayers(): Player[] {
  return Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(isStandIn)
}
