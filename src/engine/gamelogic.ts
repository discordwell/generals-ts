// The rules in here are the fallback: people play those in rust/logic. Change them there. The rest is the client, which everybody plays with: AGENTS.md beside this file.
/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: GameLogic.h and GameLogic.cpp.
//
// Left out: the settings of the floating point unit (setFPMode), since every float is rounded by hand; the copy protection of frame 1024, as in the reference;
// GameSpy; Sleep, since JavaScript cannot wait; validateSleepyUpdate, which is empty in a release build; and inCRCGen, which only the CRC's log reads.

import {
  AllowPlayerRelationship, AudioAffect, BridgeTowerType, BuildableStatus, CRC_CACHED, CRC_RECALC, CachedFileInputStream, ChallengeLoadScreen, Clock, CommandButton, CommandList,
  Coord3D, type CRCStep, DEFAULT_WORLD_HEIGHT, DEFAULT_WORLD_WIDTH, DataChunkInput, Dict, Drawable, DrawableStatus, FLAG_BRIDGE_FLAGS, FLAG_DRAWS_IN_MIRROR, FLAG_ROAD_FLAGS, FindPositionOptions,
  G, GAME_INTERNET, GAME_LAN, GAME_NONE, GAME_REPLAY, GAME_SHELL, GAME_SINGLE_PLAYER, GAME_SKIRMISH, GameDifficulty, GameInfo, GameLogicRandomValue, GameLogic_Dispatch,
  GameMessage_Type, GameSlot, GetGameLogicRandomSeed, GetGameLogicRandomSeedCRC, GhostObjectManager, GhostObjectManagerDummy, HideControlBar, INI, INILoadType, InitGameLogicRandom, KEYNAME, KindOfType,
  LoadScreen, MAKE_OBJECT_STATUS_MASK, MAX_MP_STARTING_UNITS, MAX_PLAYER_COUNT, MAX_SLOTS, MapObject, Mouse_MouseCursor, MultiPlayerLoadScreen, NAMEKEY, Object, ObjectID,
  ObjectStatusMaskType, ObjectStatusTypes, ORIGINAL_PLAYERS, PLAYERMASK_ALL, PLAYERTEMPLATE_OBSERVER, PartitionManager, PathfindLayerEnum, Player, PlayerTemplate, PlayerType, PolygonTrigger, ROWS, RTS, RecorderFile,
  RecorderModeType, type Ref, Region3D, Relationship, ScriptActions, ScriptConditions, ScriptEngine, ScriptList, ShellGameLoadScreen, ShowControlBar, SinglePlayerLoadScreen,
  SlotState, Snapshot, SnapshotType, StaticGameLODLevel, StatsCollector, SubsystemInterface, Team, TerrainLogic, TheKey_InitialCameraPosition, TheKey_multiplayerIsLocal,
  TheKey_multiplayerStartIndex, TheKey_originalOwner, TheKey_playerAllies, TheKey_playerColor, TheKey_playerDisplayName, TheKey_playerEnemies, TheKey_playerFaction,
  TheKey_playerIsHuman, TheKey_playerIsPreorder, TheKey_playerIsSkirmish, TheKey_playerName, TheKey_playerNightColor, TheKey_skirmishDifficulty, TheKey_teamIsSingleton,
  TheKey_teamName, TheKey_teamOwner, ThingTemplate, TimeOfDay, UpdateModule, UpdateSleepTime, WaterTransparencySetting, Waypoint, WeatherSetting, WindowLayout, Xfer,
  XferCRC, XferDeepCRC, XferMode, XferType, applyChanges, giveBackRules, type GameMessage, isCrew, isFluff, isNetworkGame, type Prop, isOrderHarmless, withEachHand, withHandOf, addEventArmy, addEventPlaces, addPartners, placePartners, addEventScripts, beatenByEvents, hasEventArmy, PACK_ARMY, keepRules, normalizeAngle, beginReading, chooseMap, readInSight, readModelsOfMap, toLower, ref, refTo, startReadingAhead, SleepyUpdate, Large, RULES_LARGE_BATTLES, enforceProRules, enforceReach, Pro, RULES_ORIGINAL, USUAL_REACH,
  writeProRules, repairFiles, LocomotorSurfaceType, largeGroundOf,
} from './all.ts'

const fround = Math.fround
const FLT_MAX = 3.4028234663852886e38

/** Loading screen bar progress */
const LOAD_PROGRESS_START = 0
/** Not in the C++: on the way to LOAD_PROGRESS_POST_LOAD_MAP, which takes long on large maps */
export const LOAD_PROGRESS_MAP_READ = 1.3
export const LOAD_PROGRESS_GROUND_READ = 1.6
const LOAD_PROGRESS_POST_PARTICLE_INI_LOAD = LOAD_PROGRESS_START + 1
const LOAD_PROGRESS_POST_LOAD_MAP = LOAD_PROGRESS_POST_PARTICLE_INI_LOAD + 1
const LOAD_PROGRESS_SIDE_POPULATION = LOAD_PROGRESS_POST_LOAD_MAP + 1
const LOAD_PROGRESS_POST_SIDE_LIST_INIT = LOAD_PROGRESS_SIDE_POPULATION + 1 + MAX_SLOTS
const LOAD_PROGRESS_POST_PLAYER_LIST_RESET = LOAD_PROGRESS_POST_SIDE_LIST_INIT + 1
const LOAD_PROGRESS_POST_SCRIPT_ENGINE_NEW_MAP = LOAD_PROGRESS_POST_PLAYER_LIST_RESET + 1
const LOAD_PROGRESS_POST_VICTORY_CONDITION_SETUP = LOAD_PROGRESS_POST_SCRIPT_ENGINE_NEW_MAP + 2
const LOAD_PROGRESS_POST_VICTORY_CONDITION_SET_VICTORY_CONDITION = LOAD_PROGRESS_POST_VICTORY_CONDITION_SETUP + 1
const LOAD_PROGRESS_POST_GHOST_OBJECT_MANAGER_RESET = LOAD_PROGRESS_POST_VICTORY_CONDITION_SET_VICTORY_CONDITION + 1
const LOAD_PROGRESS_POST_TERRAIN_LOGIC_NEW_MAP = LOAD_PROGRESS_POST_GHOST_OBJECT_MANAGER_RESET + 1
const LOAD_PROGRESS_POST_BRIDGE_LOAD = LOAD_PROGRESS_POST_TERRAIN_LOGIC_NEW_MAP + 1
const LOAD_PROGRESS_POST_PATHFINDER_NEW_MAP = LOAD_PROGRESS_POST_BRIDGE_LOAD + 1
const LOAD_PROGRESS_LOOP_ALL_THE_FREAKN_OBJECTS = LOAD_PROGRESS_POST_BRIDGE_LOAD + 1
const LOAD_PROGRESS_MAX_ALL_THE_FREAKN_OBJECTS = 80
const LOAD_PROGRESS_LOOP_INITIAL_NETWORK_BUILDINGS = LOAD_PROGRESS_MAX_ALL_THE_FREAKN_OBJECTS + 1
const LOAD_PROGRESS_POST_INITIAL_NETWORK_BUILDINGS = LOAD_PROGRESS_LOOP_INITIAL_NETWORK_BUILDINGS + MAX_SLOTS + 1
const LOAD_PROGRESS_POST_PRELOAD_ASSETS = LOAD_PROGRESS_POST_INITIAL_NETWORK_BUILDINGS + 1
const LOAD_PROGRESS_POST_STARTING_CAMERA = LOAD_PROGRESS_POST_PRELOAD_ASSETS + 1
const LOAD_PROGRESS_POST_STARTING_CAMERA_2 = LOAD_PROGRESS_POST_STARTING_CAMERA + 1
// What the C++ does not have: see rehearse().
const LOAD_PROGRESS_POST_REHEARSAL = LOAD_PROGRESS_POST_STARTING_CAMERA_2 + 1
const LOAD_PROGRESS_POST_OTHER_ENGINE = LOAD_PROGRESS_POST_REHEARSAL + 1
const LOAD_PROGRESS_CARD_READY = 99
const LOAD_PROGRESS_END = 100

/** Milliseconds from one picture of the loading screen to the next */
const LOAD_SCREEN_EVERY = 150
/** So many milliseconds the game waits for the card at most. */
const LONGEST_REHEARSAL = 15_000
/** How much of the time has gone when a step is done, of a hundred, as measured on maps of all sizes */
const SHARES: readonly (readonly [progress: number, share: number])[] = [
  [LOAD_PROGRESS_START, 2], [LOAD_PROGRESS_POST_PARTICLE_INI_LOAD, 5], [LOAD_PROGRESS_POST_LOAD_MAP, 27], [LOAD_PROGRESS_POST_SIDE_LIST_INIT, 31], [LOAD_PROGRESS_POST_GHOST_OBJECT_MANAGER_RESET, 38],
  [LOAD_PROGRESS_POST_TERRAIN_LOGIC_NEW_MAP, 41], [LOAD_PROGRESS_POST_PATHFINDER_NEW_MAP, 50], [LOAD_PROGRESS_MAX_ALL_THE_FREAKN_OBJECTS, 80], [LOAD_PROGRESS_POST_STARTING_CAMERA_2, 85], [LOAD_PROGRESS_POST_REHEARSAL, 90], [LOAD_PROGRESS_POST_OTHER_ENGINE, 93], [LOAD_PROGRESS_CARD_READY, 99], [LOAD_PROGRESS_END, 100],
]
function shareOfLoading(progress: number): number {
  const at = SHARES.findIndex(([step]) => step >= progress)
  if (at <= 0) return at < 0 ? progress : SHARES[0]![1]
  const [[from, before], [to, after]] = [SHARES[at - 1]!, SHARES[at]!]
  return Math.round(before + (after - before) * (progress - from) / (to - from))
}

/** Of the object that processDestroyList is at. */
const sleepyUpdatesForThisObject: SleepyUpdate[] = []

function findNamedWaypoint(name: string): Waypoint | null {
  for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) if (way.getName() === name) return way
  return null
}

/** `pos` is moved to where the object could be put. */
export function placeObjectAtPosition(objectTemplateName: string, pos: Coord3D, pPlayer: Player): Object | null {
  const btt = G.TheThingFactory!.findTemplate(objectTemplateName)

  const obj = G.TheThingFactory!.newObject(btt, pPlayer.getDefaultTeam())
  if (obj) {
    obj.setOrientation(obj.getTemplate()!.getPlacementViewAngle())
    obj.setPosition(pos)

    const team = pPlayer.getDefaultTeam()
    // Now onCreates were called at the constructor.  This magically created
    // thing needs to be considered as Built for Game specific stuff.
    for (const m of obj.getBehaviorModules()) {
      const create = m.getCreate()
      if (!create) continue
      create.onBuildComplete()
    }

    // Since the team now has members, activate it.
    // srj sez: team should not be null, but could be for ill-formed user maps. so don't crash.
    if (team) team.setActive()
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
    if (obj.getAIUpdateInterface() && !obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      if (G.TheAI!.pathfinder()!.adjustDestination(obj, obj.getAIUpdateInterface()!.getLocomotorSet(), pos)) {
        G.TheAI!.pathfinder()!.updateGoal(obj, pos, PathfindLayerEnum.LAYER_GROUND) // Units always start on the ground for now.  jba.
        obj.setPosition(pos)
      }
    }
  }

  return obj
}

function placeNetworkBuildingsForPlayer(pSlot: GameSlot, pPlayer: Player, pTemplate: PlayerTemplate): void {
  const startPos = pSlot.getStartPos()
  const waypoint = findNamedWaypoint(`Player_${startPos + 1}_Start`) // start pos waypoints are 1-based
  const rallyWaypoint = findNamedWaypoint(`Player_${startPos + 1}_Rally`)
  if (waypoint) placeBase(waypoint.getLocation()!, rallyWaypoint?.getLocation() ?? null, pPlayer, pTemplate, true)
}

/** The rest of the function above: who plays a mission beside the map's own person begins at a point of ours (party.ts), and not always with a building. */
export function placeBase(start: Coord3D, rally: Coord3D | null, pPlayer: Player, pTemplate: PlayerTemplate, hasBuilding: boolean): void {
  const pos = start.clone()
  pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

  const buildingTemplateName = pTemplate.getStartingBuilding()
  if (buildingTemplateName === '') return

  let radius = 40
  if (hasBuilding) {
    const conYard = placeObjectAtPosition(buildingTemplateName, pos, pPlayer)
    if (!conYard) return

    pPlayer.onStructureConstructionComplete(null, conYard, false)
    radius = conYard.getGeometryInfo().getBoundingSphereRadius()
  }

  pos.y = fround(pos.y - fround(radius / 2))
  pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

  if (rally) {
    pos.set(rally)
    pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
  }

  for (let i = 0; i < MAX_MP_STARTING_UNITS; ++i) {
    const objName = pTemplate.getStartingUnit(i)
    if (objName !== '') {
      const objPos = pos.clone()
      const options = new FindPositionOptions()
      options.minRadius = fround(radius * fround(0.7))
      options.maxRadius = fround(radius * fround(1.3))
      G.ThePartitionManager!.update()
      const foundPos = G.ThePartitionManager!.findPositionAround(pos, options, objPos)
      if (foundPos) {
        const unit = placeObjectAtPosition(objName, objPos, pPlayer)
        if (unit) pPlayer.onUnitCreated(null, unit)
      }
    }
  }
}

export function handleNameChange(mapObj: MapObject): void {
  if (mapObj.getName() === 'AmericaTankLeopard') {
    mapObj.setName('AmericaTankCrusader')
    const thingTemplate = G.TheThingFactory!.findTemplate(mapObj.getName())
    mapObj.setThingTemplate(thingTemplate)
  }
  if (mapObj.getName() === 'AmericaVehicleHumVee') {
    mapObj.setName('AmericaVehicleHumvee')
    const thingTemplate = G.TheThingFactory!.findTemplate(mapObj.getName())
    mapObj.setThingTemplate(thingTemplate)
  }
}

/**
 * In QuickMatch, people can possibly set preferred color and house.
 * Here, we check for collisions in the color choice.  If there is a
 * collision, the first player will get the color, and the other(s)
 * will map to random.
 */
function checkForDuplicateColors(game: GameInfo | null): void {
  if (!game) return

  for (let i = MAX_SLOTS - 1; i >= 0; --i) {
    const slot = game.getSlot(i)

    if (!slot || !slot.isOccupied()) continue

    const colorIdx = slot.getColor()
    if (colorIdx < 0 || colorIdx >= G.TheMultiplayerSettings!.getNumColors()) continue // don't need to fix up random ones

    slot.setColor(-1)
    if (!game.isColorTaken(colorIdx)) slot.setColor(colorIdx) // we were the only one using the color.  it is safe to keep using it.
  }
}

/** The reference asks no challenge generals where there are none, as without a client. */
export function startsLocked(pt: PlayerTemplate): boolean {
  const general = G.TheChallengeGenerals ? G.TheChallengeGenerals.getGeneralByTemplateName(pt.getName()) : null
  return general ? !general.isStartingEnabled() : false
}

/** Whether a player can have this side. Another player's machine may ask for any. */
export function canStartWith(game: GameInfo, playerTemplate: number): boolean {
  const pt = G.ThePlayerTemplateStore!.getNthPlayerTemplate(playerTemplate)
  // Prevent from selecting the disabled Generals.
  return pt !== null && pt.getStartingBuilding() !== '' && !(game.oldFactionsOnly() && !pt.isOldFaction()) && !startsLocked(pt)
}

export function populateRandomSideAndColor(game: GameInfo | null): void {
  if (!game) return
  // Not in the C++, where eight play: with more of them than colors the one below would be looked for without end, in a recording of such a match too.
  if (game.getNumPlayers() > ROWS) G.TheMultiplayerSettings!.addColorsForMany()

  const startSlots: number[] = []
  for (let i = 0; i < G.ThePlayerTemplateStore!.getPlayerTemplateCount(); ++i) {
    if (canStartWith(game, i)) startSlots.push(i)
  }

  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = game.getSlot(i)

    if (!slot || !slot.isOccupied()) continue

    // clean up random factions
    let playerTemplateIdx = slot.getPlayerTemplate()
    while (playerTemplateIdx !== PLAYERTEMPLATE_OBSERVER && (playerTemplateIdx < 0 || playerTemplateIdx >= G.ThePlayerTemplateStore!.getPlayerTemplateCount())) {
      if (startSlots.length === 0) throw new Error('INI_INVALID_DATA: there is no side that a player can have')
      // our RNG is basically shit -- horribly nonrandom at the start of the sequence.
      // get a few values at random to get rid of the dreck.
      // there's no mathematical basis for this, but empirically, it helps a lot.
      const silly = GetGameLogicRandomSeed() % 7
      for (let poo = 0; poo < silly; ++poo) GameLogicRandomValue(0, 1) // ignore result
      const idxIdx = GameLogicRandomValue(0, 1000) % startSlots.length
      playerTemplateIdx = startSlots[idxIdx]!
      const pt = G.ThePlayerTemplateStore!.getNthPlayerTemplate(playerTemplateIdx)
      if (!pt || pt.getStartingBuilding() === '') playerTemplateIdx = -1 // only pick playable factions
      else slot.setPlayerTemplate(playerTemplateIdx)
    }

    let colorIdx = slot.getColor()
    if (colorIdx < 0 || colorIdx >= G.TheMultiplayerSettings!.getNumColors()) {
      const colors = G.TheMultiplayerSettings!.getNumColors()
      if (colors < 1) throw new Error('INI_INVALID_DATA: there is no colour that a player can have')
      const users = (color: number): number => Array.from({ length: MAX_SLOTS }, (_, n) => game.getSlot(n)?.getColor()).filter(its => its === color).length
      // Not in the C++: a mod can have fewer colours than there are players. Then none is taken that no other one has less often.
      const least = Math.min(...Array.from({ length: colors }, (_, color) => users(color)))
      while (colorIdx === -1) {
        colorIdx = GameLogicRandomValue(0, colors - 1)
        if (users(colorIdx) > least) colorIdx = -1
      }
      slot.setColor(colorIdx)
    }
  }
}

export function populateRandomStartPosition(game: GameInfo | null): void {
  if (!game) return

  let numPlayers = MAX_SLOTS
  const md = G.TheMapCache!.findMap(game.getMap())
  if (md) numPlayers = md.m_numPlayers

  // generate a map of start spot distances
  const startSpotDistance: number[][] = []
  for (let i = 0; i < MAX_SLOTS; ++i) {
    startSpotDistance[i] = []
    for (let j = 0; j < MAX_SLOTS; ++j) {
      if (i !== j && i < numPlayers && j < numPlayers) {
        const p1 = md?.m_waypoints.get(`Player_${i + 1}_Start`)
        const p2 = md?.m_waypoints.get(`Player_${j + 1}_Start`)
        if (!p1 || !p2) {
          // couldn't find a waypoint.  must be kinda far away.
          startSpotDistance[i]![j] = 1000000
        } else {
          const x = fround(p1.x - p2.x)
          const y = fround(p1.y - p2.y)
          startSpotDistance[i]![j] = fround(Math.sqrt(fround(fround(x * x) + fround(y * y))))
        }
      } else {
        startSpotDistance[i]![j] = 0 // not gonna need this
      }
    }
  }

  // see if a start spot has been chosen at all yet
  let hasStartSpotBeenPicked = false
  const taken: boolean[] = []
  for (let i = 0; i < MAX_SLOTS; ++i) taken[i] = i < numPlayers ? false : true
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = game.getSlot(i)

    if (!slot || !slot.isOccupied() || slot.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER) continue

    const posIdx = slot.getStartPos()
    if (posIdx >= 0 || posIdx >= numPlayers) {
      hasStartSpotBeenPicked = true
      taken[posIdx] = true
    }
  }

  // The new way puts teammates next to each other.
  const teamPosIdx: number[] = []
  for (let i = 0; i < MAX_SLOTS; ++i) teamPosIdx[i] = -1 // team has no starting position yet

  // now pick non-observer spots
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = game.getSlot(i)

    if (!slot || !slot.isOccupied() || slot.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER) continue // slot not used

    let posIdx = slot.getStartPos()
    if (posIdx >= 0 && posIdx < numPlayers) continue // position already assigned

    // choose a starting position
    const team = RTS.GENERALS ? -1 : slot.getTeamNumber() // Generals does not ask who belongs together.
    if (!hasStartSpotBeenPicked) {
      // We're the first real spot.  Pick randomly. Who only watches has none that counts when they are all taken, or this would never end.
      const isFull = Array.from({ length: numPlayers }, (_, pos) => game.isStartPositionTaken(pos)).every(isTaken => isTaken)
      while (posIdx === -1) {
        posIdx = GameLogicRandomValue(0, numPlayers - 1)
        if (!isFull && game.isStartPositionTaken(posIdx)) posIdx = -1
      }
      hasStartSpotBeenPicked = true
      slot.setStartPos(posIdx)
      taken[posIdx] = true
      if (team > -1) teamPosIdx[team] = posIdx // remember where this team is
    } else {
      // pick teams far apart, team members close together
      if (team < 0 || teamPosIdx[team] === -1) {
        // pick position furthest from all other teams
        let farthestDistance = 0
        let farthestIndex = -1
        for (posIdx = 0; posIdx < numPlayers; ++posIdx) {
          if (taken[posIdx]) continue // skip occupied positions

          if (farthestIndex < 0) {
            // take this one as best if none else
            farthestIndex = posIdx
            for (let n = 0; n < numPlayers; ++n) if (taken[n] && n !== posIdx) farthestDistance = fround(farthestDistance + startSpotDistance[posIdx]![n]!)
          } else {
            // find empty position furthest from all taken positions
            let dist = 0
            for (let n = 0; n < numPlayers; ++n) if (taken[n] && n !== posIdx) dist = fround(dist + startSpotDistance[posIdx]![n]!)
            if (dist > farthestDistance) {
              farthestDistance = dist
              farthestIndex = posIdx
            }
          }
        }

        slot.setStartPos(farthestIndex)
        taken[farthestIndex] = true
        if (team > -1) teamPosIdx[team] = farthestIndex // remember where this team is
      } else {
        // pick position closest to team
        let closestDist = FLT_MAX
        let closestIdx = 0
        for (let n = 0; n < numPlayers; ++n) {
          const dist = startSpotDistance[teamPosIdx[team]!]![n]!
          if (!taken[n] && dist < closestDist) {
            closestDist = dist
            closestIdx = n
          }
        }
        slot.setStartPos(closestIdx)
        taken[closestIdx] = true
      }
    }
  }

  // now go back & assign observer spots
  let numPlayersInGame = 0
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = game.getConstSlot(i)!
    if (slot.isOccupied() && slot.getPlayerTemplate() !== PLAYERTEMPLATE_OBSERVER) ++numPlayersInGame
  }
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = game.getSlot(i)

    if (!slot || !slot.isOccupied()) continue

    if (slot.getPlayerTemplate() !== PLAYERTEMPLATE_OBSERVER) continue

    // clean up random start spots
    let posIdx = -1
    if (numPlayersInGame === 0) posIdx = 0
    while (posIdx === -1) {
      posIdx = GameLogicRandomValue(0, numPlayers - 1)
      if (!game.isStartPositionTaken(posIdx)) posIdx = -1
    }
    slot.setStartPos(posIdx)
  }
}

function findAndSelectCommandCenter(obj: Object, alreadyFound: Ref<boolean>): void {
  if (!alreadyFound.value && obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
    alreadyFound.value = true
    G.TheGameLogic!.selectObjectFor(obj.getControllingPlayer()!, obj, true, obj.isLocallyControlled())
  }
}

/** Opt trees and props just get drawables to tell the client about it, then deleted. */
function createOptimizedTree(thingTemplate: ThingTemplate, pos: Coord3D, angle: number): void {
  const draw = G.TheThingFactory!.newDrawable(thingTemplate, DrawableStatus.DRAWABLE_STATUS_NONE)
  if (draw) {
    draw.setOrientation(angle)
    draw.setPosition(pos)
    G.TheGameClient!.destroyDrawable(draw)
  }
}

/**
 * return true iff a is lower pri than b.
 * remember: lower ordinal value means higher priority.
 * therefore, higher ordinal value means lower priority.
 */
function isLowerPriority(a: number, b: number): boolean {
  return a > b
}

/** The slot as one character, and the name of the command set. */
const controlBarOverrideName = (commandSetName: string, slot: number): string => String.fromCharCode((48 + slot) & 0xff) + commandSetName

/** The order of a std::map with names for keys. The original walks a hash map here: docs/order.md. */
const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** The implementation of GameLogic. closeWindows, clearGameData, prepareNewGame and logicMessageDispatcher stand in GameLogicDispatch.cpp. */
export interface GameLogic extends GameLogic_Dispatch {}
export class GameLogic extends SubsystemInterface implements Snapshot {
  /**
   * overrides to thing template buildable status. doesn't really belong here,
   * but has to go somewhere. (srj)
   */
  m_thingTemplateBuildableOverrides: Map<string, BuildableStatus> = new Map()
  /** overrides to control bars. doesn't really belong here, but has to go somewhere. (srj) */
  m_controlBarOverrides: Map<string, CommandButton | null> = new Map()
  m_width: number = 0
  m_height: number = 0
  m_frame: number = 0
  /** Cache of previous CRC value */
  m_CRC: number = 0
  m_loadingMap: boolean = false
  m_isInUpdate: boolean = false
  m_rankPointsToAddAtGameStart: number = 0
  m_isScoringEnabled: boolean = false
  /** used by designers to override the user setting for cinematics */
  m_showBehindBuildingMarkers: boolean = false
  m_drawIconUI: boolean = false
  /** used by designers to override the user setting for cinematics */
  m_showDynamicLOD: boolean = false
  /** Scripts can change the lifetime of a hulk -- defaults to off (-1) in frames. */
  m_scriptHulkMaxLifetimeOverride: number = 0
  m_startNewGame: boolean = false
  /** The map is loaded, and the game begins when the card is ready for its first picture, and over a network when the others have the map, too. */
  m_isWaitingForOthers: boolean = false
  /** Another machine plays this game, and tells this one what its player sees (src/guest): what the players begin with, and what they know of the map, comes from there. */
  m_onlyShows: boolean = false
  /** Who plays where is settled, and the map is loaded next. */
  onMapChosen: (() => void) | null = null
  /** What else takes time at the start of a game: the loading screen still stands, and nobody waits for the first frame yet. What comes back says whether it is done. */
  onMapLoaded: (() => (() => boolean) | void) | null = null
  m_background: WindowLayout | null = null
  /** All of the objects in the world. */
  m_objList: Object | null = null
  /** `&m_objList` */
  readonly m_objListHead: Ref<Object | null> = refTo(this, 'm_objList')
  /** Used for ObjectID lookups */
  m_objVector: (Object | null)[] = []
  /**
   * In the C++ this is a vector that is maintained as a priority queue. Here an update keeps its number in this list, SleepyUpdate.m_indexInLogic, and the queue is made of these numbers in
   * m_sleepyHeap: so to move something in it touches four small arrays of numbers and none of the updates, which lie scattered in memory.
   * never modify it directly; please use the proper access methods.
   */
  m_sleepyUpdates: (SleepyUpdate | null)[] = []
  /** Numbers that nobody has any more */
  private readonly m_freeSleepyUpdates: number[] = []
  private m_sleepyHeap = new Int32Array(1024)
  private m_sleepyCount = 0
  /** Where each number stands in the queue */
  private m_sleepyPlaces = new Int32Array(1024)
  /** In a large battle: the objects that have moved in this frame, whose drawables and riders have to follow them. */
  readonly m_movedObjects: Object[] = []
  /** Not in the C++: the priority of each of them, by its place in the queue. */
  private m_sleepyPriorities = new Uint32Array(1024)
  m_curUpdateModule: SleepyUpdate | null = null
  /** List of things that need to be destroyed at end of frame */
  m_objectsToDestroy: Object[] = []
  /** For allocating object id's */
  m_nextObjID: ObjectID = ObjectID.INVALID_ID
  m_gameMode: number = GAME_NONE
  m_rankLevelLimit: number = 1000
  m_superweaponRestriction: number = 0
  m_loadScreen: LoadScreen | null = null
  /** Of the map of a saved game that is loaded, until all of it stands: props.ts */
  readonly m_propsToCome: Prop[] = []
  m_gamePaused: boolean = false
  /** Latches used to remember what to restore to after we unpause */
  m_inputEnabledMemory: boolean = true
  m_mouseVisibleMemory: boolean = true
  /** Last frame objects moved into/outof trigger areas, or were created/destroyed. jba. */
  m_frameObjectsChangedTriggerAreas: number = 0
  /** the object TOC */
  m_objectTOC: GameLogic_ObjectTOCEntry[] = []

  /** Utility function to set class variables to default values. */
  setDefaults(loadingSaveGame: boolean): void {
    this.m_frame = 0
    this.m_width = DEFAULT_WORLD_WIDTH
    this.m_height = DEFAULT_WORLD_HEIGHT
    this.m_objList = null
    this.forgetSleepyUpdates()
    this.m_movedObjects.length = 0
    this.m_curUpdateModule = null

    //
    // only reset the next object ID allocater counter when we're not loading a save game.
    // for save games, we read this value out of the save game file and it is important
    // that we preserve it as we load and execute the game
    //
    if (loadingSaveGame === false) this.m_nextObjID = 1
  }

  isInSinglePlayerGame(): boolean {
    return this.m_gameMode === GAME_SINGLE_PLAYER ||
      (G.TheRecorder !== null && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheRecorder.getGameMode() === GAME_SINGLE_PLAYER)
  }

  /** Destroy all objects immediately */
  destroyAllObjectsImmediate(): void {
    // Two repairs of the reference: the objects count as dead, or their modules would make new ones, such as debris; and they find each other until all are gone.
    // Electronic Arts' code emptied m_objVector before, and then wrote behind its end.
    for (let obj = this.m_objList; obj; obj = obj.getNextObject()) obj.setEffectivelyDead(true)

    // destroy all remaining objects
    let nextObj: Object | null
    for (let obj = this.m_objList; obj; obj = nextObj) {
      nextObj = obj.getNextObject()
      this.destroyObject(obj)
    }

    // process the destroy list immediately
    this.processDestroyList()

    this.m_objVector.length = 0
  }

  /** (re)initialize the instance. */
  override init(): void {
    this.setDefaults(false)

    // create the partition manager
    G.ThePartitionManager = new PartitionManager()
    G.ThePartitionManager.init()

    // Create system for holding deleted objects that are
    // still in the partition manager because player has a fogged
    // view of them.
    G.TheGhostObjectManager = this.createGhostObjectManager()

    // create the terrain logic
    G.TheTerrainLogic = this.createTerrainLogic()
    G.TheTerrainLogic.init()

    // Create script engine system.
    G.TheScriptActions = new ScriptActions() // Basically, a subsystem of TheScriptEngine.
    G.TheScriptConditions = new ScriptConditions() // Basically, a subsystem of TheScriptEngine.
    G.TheScriptEngine = new ScriptEngine()
    G.TheScriptEngine.init()

    this.m_CRC = 0
    this.m_gamePaused = false
    this.m_inputEnabledMemory = true
    this.m_mouseVisibleMemory = true

    this.m_isScoringEnabled = true
    this.m_showBehindBuildingMarkers = true
    this.m_drawIconUI = true
    this.m_showDynamicLOD = true
    this.m_scriptHulkMaxLifetimeOverride = -1

    this.m_isInUpdate = false

    this.m_rankPointsToAddAtGameStart = 0
  }

  /** Reset the game logic systems */
  override reset(): void {
    this.m_thingTemplateBuildableOverrides.clear()
    this.m_controlBarOverrides.clear()

    this.m_isWaitingForOthers = false
    this.m_rehearsal = this.m_beginsElsewhere = null
    this.m_gamePaused = false
    this.m_inputEnabledMemory = true
    this.m_mouseVisibleMemory = true

    // destroy all objects
    this.destroyAllObjectsImmediate()

    this.m_nextObjID = 1

    this.m_frameObjectsChangedTriggerAreas = 0

    G.TheGhostObjectManager!.reset()
    G.ThePartitionManager!.reset()
    G.TheTerrainLogic!.reset()
    G.TheAI!.reset()
    G.TheScriptEngine!.reset()

    this.m_CRC = 0

    if (G.TheStatsCollector) {
      G.TheStatsCollector.destroy()
      G.TheStatsCollector = null
    }

    // clear any table of contents we have
    this.m_objectTOC.length = 0

    this.setDefaults(false)

    this.m_isScoringEnabled = true
    this.m_showBehindBuildingMarkers = true
    this.m_drawIconUI = true
    this.m_showDynamicLOD = true
    this.m_scriptHulkMaxLifetimeOverride = -1

    // Clean up any water transparency overrides that were generated for this map.
    G.TheWaterTransparency = G.TheWaterTransparency!.deleteOverrides() as WaterTransparencySetting | null

    // Clean up any weather overrides that were generated for this map.
    G.TheWeatherSetting = G.TheWeatherSetting!.deleteOverrides() as WeatherSetting | null

    this.m_rankPointsToAddAtGameStart = 0
  }

  getLoadScreen(loadingSaveGame: boolean): LoadScreen | null {
    switch (this.m_gameMode) {
      case GAME_SHELL:
        return new ShellGameLoadScreen()
      case GAME_SINGLE_PLAYER: {
        const currentCampaign = G.TheCampaignManager!.getCurrentCampaign()
        if (currentCampaign && loadingSaveGame === false) {
          if (currentCampaign.m_isChallengeCampaign) return new ChallengeLoadScreen()
          return new SinglePlayerLoadScreen()
        }
        return new ShellGameLoadScreen()
      }
      case GAME_SKIRMISH:
        return new MultiPlayerLoadScreen()
      case GAME_LAN:
        return new MultiPlayerLoadScreen()
      case GAME_REPLAY:
        return new ShellGameLoadScreen()
      case GAME_NONE:
      default:
        return null
    }
  }

  /** Update the load screen progress */
  updateLoadProgress(progress: number): void {
    // The C++ draws at each step, and the bar stands on the step's number, which says nothing of how long a step takes.
    const now = Clock.timeGetTime()
    if (!this.m_loadScreen || progress > LOAD_PROGRESS_START && progress < LOAD_PROGRESS_END && now - this.m_loadScreenDrawn < LOAD_SCREEN_EVERY) return
    this.m_loadScreenDrawn = now
    this.m_loadScreen.update_Int(shareOfLoading(progress))
  }
  private m_loadScreenDrawn = 0

  /** Delete the load screen */
  deleteLoadScreen(): void {
    if (this.m_loadScreen) {
      this.m_loadScreen.destroy()
      this.m_loadScreen = null
    }
  }

  /**
   * Entry point for starting a new game, the engine is already in clean state at this
   * point and ready to load up with all the data
   */
  startNewGame(loadingSaveGame: boolean): void {
    let TheGlobalData = G.TheWritableGlobalData!

    this.setLoadingMap(true)

    if (loadingSaveGame === false) {
      // record pristine map name when we're loading from the map (not a save game)
      G.TheGameState!.setPristineMapName(TheGlobalData.m_mapName)

      if (this.m_startNewGame === false) {
        /// @todo: Here is where we would look at the game mode & play an intro movie or something.
        // Failing that, we just set the flag so the actual game can start from a uniform
        // entry point (startNewGame() called from update()).
        if (this.m_gameMode === GAME_SINGLE_PLAYER) {
          if (this.m_background) {
            this.m_background.destroyWindows()
            this.m_background.destroy()
            this.m_background = null
          }
          this.m_loadScreen = this.getLoadScreen(loadingSaveGame)
          if (this.m_loadScreen) {
            TheGlobalData.m_loadScreenRender = true // mark it so only a few select things are rendered during load
            this.m_loadScreen.init(null)
            if (!TheGlobalData.m_headless) chooseMap(TheGlobalData.m_mapName, null)
          }
        }

        this.m_startNewGame = true
        return
      }
    }

    if (isNetworkGame()) giveBackRules()

    this.m_rankLevelLimit = 1000 // this is reset every game.
    this.setDefaults(loadingSaveGame)
    TheGlobalData.m_loadScreenRender = true // mark it so only a few select things are rendered during load
    TheGlobalData.m_TiVOFastMode = false // always disable the TIVO fast-forward mode at the start of a new game.

    this.m_showBehindBuildingMarkers = true
    this.m_drawIconUI = true
    this.m_showDynamicLOD = true
    this.m_scriptHulkMaxLifetimeOverride = -1

    const currentCampaign = G.TheCampaignManager!.getCurrentCampaign()
    const isChallengeCampaign = this.m_gameMode === GAME_SINGLE_PLAYER && currentCampaign !== null && currentCampaign.m_isChallengeCampaign

    // Fill in the game color and Factions before we do the Load Screen
    let game: GameInfo | null = null
    let localSlot = 0
    if (G.TheNetwork) {
      game = G.TheNetwork.getGameInfo()
      // The C++ does it when the game is ordered. The client may have taken numbers since then.
      InitGameLogicRandom(game.getSeed())
      // Those who lead one army are no players of their own: the mission begins as for one alone.
      if (isCrew()) game = isChallengeCampaign ? G.TheChallengeGameInfo : null
    } else if (G.TheRecorder && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) game = G.TheRecorder.getGameInfo()
    else if (this.m_gameMode === GAME_SKIRMISH) game = G.TheSkirmishGameInfo
    else if (isChallengeCampaign) game = G.TheChallengeGameInfo
    G.TheGameInfo = game

    // Not in the C++: by which rules this game is played.
    if (loadingSaveGame) {
      game?.setRules(G.TheGameState!.m_savedRules)
      game?.setProRules(G.TheGameState!.m_savedProRules)
      game?.setBalance(G.TheGameState!.m_savedBalance)
      game?.setRepairs(G.TheGameState!.m_savedRepairs)
    }
    // Where several lead one army the room says by which rules.
    const agreed = isCrew() ? G.TheNetwork!.getGameInfo() : game
    Large.on = (loadingSaveGame ? G.TheGameState!.m_savedRules : agreed?.getRules()) === RULES_LARGE_BATTLES
    if (loadingSaveGame) enforceProRules(G.TheGameState!.m_savedProRules, G.TheGameState!.m_savedRepairs)
    else enforceProRules(agreed?.getProRules() ?? '', agreed?.getRepairs() ?? 0)
    enforceReach(Large.on ? RULES_LARGE_BATTLES : RULES_ORIGINAL, Pro.on ? writeProRules(Pro) : '', agreed?.getReach() ?? USUAL_REACH, G.TheNetwork !== null)
    G.TheTacticalView?.limitHeight()
    repairFiles(Pro.repairs)
    // What the players have changed goes behind the map's own rules. Its new things have the same numbers on each machine, whatever maps it has had before.
    const balance = loadingSaveGame ? G.TheGameState!.m_savedBalance : game?.getBalance() ?? ''
    if (balance !== '' && !isNetworkGame()) giveBackRules()

    // On a NEW game, we need to copy the superweapon restrictions from the game info to here
    // (because TheGameInfo is not always saved and doesn't carry over to replays). On a save
    // game, we save the superweapon restrictions in GameLogic::xfer()
    if (!loadingSaveGame) {
      if (G.TheGameInfo) this.m_superweaponRestriction = G.TheGameInfo.getSuperweaponRestriction()
      else this.m_superweaponRestriction = 0 // ??? Apparently this is legit? Oh well, use defaults
    }

    checkForDuplicateColors(game)

    let isSkirmishOrSkirmishReplay = false
    if (game) {
      for (let i = 0; i < MAX_SLOTS; ++i) {
        const slot = game.getSlot(i)!
        if (!loadingSaveGame) slot.saveOffOriginalInfo()
        if (slot.isAI()) isSkirmishOrSkirmishReplay = true
      }
    } else {
      if (this.m_gameMode === GAME_SINGLE_PLAYER) {
        if (G.TheSkirmishGameInfo) {
          G.TheSkirmishGameInfo.destroy()
          G.TheSkirmishGameInfo = null
        }
      }
    }

    populateRandomSideAndColor(game)
    populateRandomStartPosition(game)

    if (!TheGlobalData.m_headless) beginReading(toLower(TheGlobalData.m_mapName))

    //****************************//
    // Start the LoadScreen Now!	//
    //****************************//

    // Get the m_loadScreen for this kind of game
    if (!this.m_loadScreen) {
      this.m_loadScreen = this.getLoadScreen(loadingSaveGame)
      if (this.m_loadScreen) {
        G.TheMouse!.setVisibility(false)
        this.m_loadScreen.init(game)

        this.updateLoadProgress(LOAD_PROGRESS_START)
      }
    }
    if (this.m_background) {
      this.m_background.destroyWindows()
      this.m_background.destroy()
      this.m_background = null
    }
    if (G.TheCampaignManager) G.TheCampaignManager.SetVictorious(false)
    this.m_startNewGame = false

    // update the loadscreen
    if (this.m_loadScreen) this.updateLoadProgress(LOAD_PROGRESS_POST_PARTICLE_INI_LOAD)

    // reset the frame counter
    this.m_frame = 0

    if (!loadingSaveGame && this.m_gameMode !== GAME_SHELL) this.onMapChosen?.()

    // before loading the map, load the map.ini file in the same directory.
    this.loadMapINI(TheGlobalData.m_mapName)
    applyChanges(balance)
    // A map.ini with a GameData block has put an override in the place of the global data.
    TheGlobalData = G.TheWritableGlobalData!

    // load a map
    G.TheTerrainLogic!.loadMap(TheGlobalData.m_mapName, false)

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_LOAD_MAP)

    const d = new Dict()
    let progressCount = LOAD_PROGRESS_SIDE_POPULATION
    if (game) {
      if (G.TheGameEngine!.isMultiplayerSession() || isSkirmishOrSkirmishReplay) {
        // Saves off any player, and resets the sides to 0 players so we can add the skirmish players.
        G.TheSidesList!.prepareForMP_or_Skirmish()
      }

      for (let i = 0; i < MAX_SLOTS; ++i) {
        // Add a Side to TheSidesList
        const slot = game.getSlot(i)

        if (!slot || !slot.isOccupied()) continue

        d.clear()
        const playerName = `player${i}`
        d.setAsciiString(TheKey_playerName.key(), playerName)
        d.setBool(TheKey_playerIsHuman.key(), slot.isHuman())
        d.setUnicodeString(TheKey_playerDisplayName.key(), slot.getName())
        let pt: PlayerTemplate | null
        if (slot.getPlayerTemplate() >= 0) pt = G.ThePlayerTemplateStore!.getNthPlayerTemplate(slot.getPlayerTemplate())
        else pt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver'))
        if (pt) d.setAsciiString(TheKey_playerFaction.key(), KEYNAME(pt.getNameKey()))

        if (game.isPlayerPreorder(i)) d.setBool(TheKey_playerIsPreorder.key(), true)

        let enemiesString = ''
        let alliesString = ''
        const team = slot.getTeamNumber()
        for (let j = 0; j < MAX_SLOTS; ++j) {
          const teamSlot = game.getSlot(j)!
          // for check to see if we're trying to add ourselves
          if (i === j || !teamSlot.isOccupied()) continue

          const teamPlayerName = `player${j}`
          // if our team is None, or our team is not equal to their team,
          // then their our enemy
          let isEnemy = false
          if (team === -1 || teamSlot.getTeamNumber() !== team) isEnemy = true

          if (isEnemy) {
            if (enemiesString !== '') enemiesString += ' '
            enemiesString += teamPlayerName
          } else {
            // he's on our team, add him!
            if (alliesString !== '') alliesString += ' '
            alliesString += teamPlayerName
          }
        }
        // Not in the C++: whom the events of a pack bring
        if (hasEventArmy()) enemiesString += ` ${PACK_ARMY}`
        d.setAsciiString(TheKey_playerAllies.key(), alliesString)
        d.setAsciiString(TheKey_playerEnemies.key(), enemiesString)

        d.setInt(TheKey_playerColor.key(), G.TheMultiplayerSettings!.getColor(slot.getColor())!.getColor())
        d.setInt(TheKey_playerNightColor.key(), G.TheMultiplayerSettings!.getColor(slot.getColor())!.getNightColor())
        d.setInt(TheKey_multiplayerStartIndex.key(), slot.getStartPos())
        // The C++ compares names. Two players may have the same.
        // Whoever has come late sits where a computer begins (src/engine/room.ts).
        const isLocal = G.TheNetwork && !isCrew() ? i === G.TheNetwork.getLocalPlayerID() : slot.isHuman() && i === game.getLocalSlotNum()
        d.setBool(TheKey_multiplayerIsLocal.key(), isLocal)

        if (isSkirmishOrSkirmishReplay) {
          d.setBool(TheKey_playerIsSkirmish.key(), true)
          switch (slot.getState()) {
            case SlotState.SLOT_EASY_AI: d.setInt(TheKey_skirmishDifficulty.key(), GameDifficulty.DIFFICULTY_EASY); break
            case SlotState.SLOT_MED_AI: d.setInt(TheKey_skirmishDifficulty.key(), GameDifficulty.DIFFICULTY_NORMAL); break
            case SlotState.SLOT_HARDEST_AI: // Only the engine in Rust has it (brutal.ts).
            case SlotState.SLOT_BRUTAL_AI: d.setInt(TheKey_skirmishDifficulty.key(), GameDifficulty.DIFFICULTY_HARD); break
            default: break // no setting.
          }
        }

        if (isLocal) localSlot = i
        G.TheSidesList!.addSide(d)

        const playerTeamName = `team${playerName}`

        d.clear()
        d.setAsciiString(TheKey_teamName.key(), playerTeamName)
        d.setAsciiString(TheKey_teamOwner.key(), playerName)
        d.setBool(TheKey_teamIsSingleton.key(), true)
        G.TheSidesList!.addTeam(d)

        this.updateLoadProgress(progressCount + i)
      }
    }

    if (this.m_gameMode === GAME_SINGLE_PLAYER) addPartners(loadingSaveGame)

    // Always add in an observer Player
    d.clear()
    d.setAsciiString(TheKey_playerName.key(), 'ReplayObserver')
    d.setBool(TheKey_playerIsHuman.key(), true)
    d.setUnicodeString(TheKey_playerDisplayName.key(), 'Observer')
    const pt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver'))
    if (pt) d.setAsciiString(TheKey_playerFaction.key(), KEYNAME(pt.getNameKey()))
    d.setAsciiString(TheKey_playerAllies.key(), '')
    d.setAsciiString(TheKey_playerEnemies.key(), '')
    d.setInt(TheKey_playerColor.key(), G.TheMultiplayerSettings!.getColor(0)!.getColor())
    d.setInt(TheKey_playerNightColor.key(), G.TheMultiplayerSettings!.getColor(0)!.getNightColor())
    d.setInt(TheKey_multiplayerStartIndex.key(), 0)
    d.setBool(TheKey_multiplayerIsLocal.key(), false)

    G.TheSidesList!.addSide(d)
    d.clear()
    d.setAsciiString(TheKey_teamName.key(), 'teamReplayObserver')
    d.setAsciiString(TheKey_teamOwner.key(), 'ReplayObserver')
    d.setBool(TheKey_teamIsSingleton.key(), true)
    G.TheSidesList!.addTeam(d)
    if (game) addEventArmy(game)
    G.TheSidesList!.validateSides()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_SIDE_LIST_INIT)

    // update the player list to match the new map.
    G.TheTeamFactory!.reset()
    G.ThePlayerList!.newGame()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_PLAYER_LIST_RESET)

    // Tell the script engine that a newe set of scripts is loaded.
    G.TheScriptEngine!.newMap()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_SCRIPT_ENGINE_NEW_MAP)

    if (G.TheGameEngine!.isMultiplayerSession() || isSkirmishOrSkirmishReplay) {
      // if there are no other teams (happens for debugging) don't end the game immediately
      let numTeams = 0 // this can be higher than expected, but is accurate for determining 0, 1, 2+
      let lastTeam = -1
      if (game) {
        for (let i = 0; i < MAX_SLOTS; ++i) {
          const slot = game.getConstSlot(i)!
          if (slot.isOccupied() && slot.getPlayerTemplate() !== PLAYERTEMPLATE_OBSERVER) {
            if (slot.getTeamNumber() === -1 || slot.getTeamNumber() !== lastTeam) {
              ++numTeams
              lastTeam = slot.getTeamNumber()
            }
          }
        }
      }

      if (numTeams > 1) {
        // add in the multiplayer victory/defeat scripts
        const path = 'Data\\Scripts\\MultiplayerScripts.scb'
        const theInputStream = new CachedFileInputStream()
        if (theInputStream.open(path)) {
          const file = new DataChunkInput(theInputStream)
          file.registerParser('PlayerScriptsList', '', ScriptList.ParseScriptsDataChunk)
          if (!file.parse(null)) return
          const scripts: (ScriptList | null)[] = new Array(MAX_PLAYER_COUNT).fill(null)
          const count = ScriptList.getReadScripts(scripts)
          if (count) {
            const pSL = G.TheSidesList!.getSideInfo(0)!.getScriptList()
            if (pSL) {
              let next = scripts[0]!.getScript()
              while (next) {
                const dupe = next.duplicate()
                pSL.addScript(dupe, 0)
                next = next.getNext()
              }
            }
          }
          for (let i = 0; i < count; ++i) scripts[i]!.destroy()
        }
      }
    }

    if (game) addEventScripts(game)

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_VICTORY_CONDITION_SETUP)

    // set the radar as on a new map
    G.TheRadar!.newMap(G.TheTerrainLogic)
    G.TheInGameUI!.setClientQuiet(false) // okay to start beeping and stuff

    // Tell the multiplayer victory condition singleton that the players are created
    G.TheVictoryConditions!.cachePlayerPtrs()
    G.TheVictoryConditions!.setVictoryConditions(beatenByEvents())

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_VICTORY_CONDITION_SET_VICTORY_CONDITION)

    // set the world extents to that of the map
    const extent = new Region3D()
    G.TheTerrainLogic!.getExtent(extent)

    this.setWidth(fround(extent.hi.x - extent.lo.x))
    this.setHeight(fround(extent.hi.y - extent.lo.y))

    // anytime the world's size changes, must reset the partition mgr
    G.ThePartitionManager!.init()
    G.ThePartitionManager!.refreshShroudForLocalPlayer() // Can't do this until after init, and doesn't seem right to do in init

    G.TheGhostObjectManager!.setLocalPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    G.TheGhostObjectManager!.reset()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_GHOST_OBJECT_MANAGER_RESET)

    // update the terrain logic now that all is loaded
    G.TheTerrainLogic!.newMap(loadingSaveGame)
    addEventPlaces()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_TERRAIN_LOGIC_NEW_MAP)

    if (!TheGlobalData.m_headless) readModelsOfMap(game)

    // Special case, load any bridge map objects.
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
      if (pMapObj.getFlag(FLAG_BRIDGE_FLAGS) || pMapObj.getFlag(FLAG_ROAD_FLAGS)) continue // these roads & bridges are special cased in the terrain side.

      // get thing template based from map object name
      const thingTemplate = pMapObj.getThingTemplate()
      if (thingTemplate === null) continue

      let isBridgeLikeObject = false

      if (thingTemplate.isBridge()) isBridgeLikeObject = true
      if (thingTemplate.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) isBridgeLikeObject = true

      if (!isBridgeLikeObject) continue

      const team = G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam()
      // create new object in the world
      const obj = G.TheThingFactory!.newObject(thingTemplate, team)
      if (obj) {
        const pos = pMapObj.getLocation()!.clone()
        pos.z = fround(pos.z + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))

        const angle = normalizeAngle(pMapObj.getAngle())
        obj.setOrientation(angle)
        obj.setPosition(pos)
        if (thingTemplate.isBridge()) G.TheTerrainLogic!.addLandmarkBridgeToLogic(obj)
        if (thingTemplate.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) G.TheAI!.pathfinder()!.addWallPiece(obj)

        // Do this after positioning the object, because we may place objects in response to keys
        // in the map object properties.
        // update this object instance with properties from the map object
        obj.updateObjValuesFromMapProperties(pMapObj.getProperties())
      }
    }

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_BRIDGE_LOAD)

    // refresh the radar to reflect loaded bridges
    G.TheRadar!.refreshTerrain(G.TheTerrainLogic)

    // tell the AI about it
    // Note that it is important that the pathfinder be called before the map objects are loaded.
    G.TheAI!.pathfinder()!.newMap()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_PATHFINDER_NEW_MAP)

    // reveal the map for the permanent observer
    G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY('ReplayObserver'))!.getPlayerIndex())

    if (game) {
      for (let i = 0; i < MAX_SLOTS; ++i) {
        const slot = game.getSlot(i)

        if (!slot || !slot.isOccupied()) continue

        const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!

        if (slot.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER) {
          G.ThePartitionManager!.revealMapForPlayerPermanently(player.getPlayerIndex())
        } else {
          // remove shroud for the player in MP games
          if (!G.TheMultiplayerSettings!.isShroudInMultiplayer() && !this.m_onlyShows) G.ThePartitionManager!.revealMapForPlayer(player.getPlayerIndex())
        }
      }
    }

    let useTrees = TheGlobalData.m_useTrees

    // If forceFluffToProp == true, removable objects get created on client only. [7/14/2003]
    // If static lod is HIGH, we don't do force fluff to client side only (create logic side props, more expensive. jba)
    let forceFluffToProp = G.TheGameLODManager!.getStaticLODLevel() !== StaticGameLODLevel.STATIC_GAME_LOD_HIGH
    if (G.TheGameLODManager!.getStaticLODLevel() === StaticGameLODLevel.STATIC_GAME_LOD_CUSTOM && TheGlobalData.m_useShadowVolumes) {
      // Custom LOD, and volumetric shadows turned on - very high detail.  So use logic props too. jba. [7/14/2003]
      forceFluffToProp = false
    }

    if ((G.TheRecorder && G.TheRecorder.isMultiplayer()) || isCrew()) {
      useTrees = true // Always use trees in multiplayer, cause we want it to sync properly. jba.
      forceFluffToProp = true // Always do client side fluff - faster, and syncs properly. jba.
    }

    progressCount = LOAD_PROGRESS_LOOP_ALL_THE_FREAKN_OBJECTS
    let timer = Clock.timeGetTime()
    let objectCount = 0, objectsDone = 0
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) ++objectCount
    if (loadingSaveGame) {
      this.m_propsToCome.length = 0
      // Loading a loadingSaveGame, need to add the trees to the client. jba. [8/11/2003]
      for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
        // get thing template based from map object name
        const thingTemplate = pMapObj.getThingTemplate()
        if (thingTemplate === null) continue
        // don't create trees and shrubs if this is one and we have that option off
        if (thingTemplate.isKindOf(KindOfType.KINDOF_SHRUBBERY) && !useTrees) continue

        const pos = pMapObj.getLocation()!.clone()
        pos.z = fround(pos.z + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))
        const angle = normalizeAngle(pMapObj.getAngle())
        if (thingTemplate.isKindOf(KindOfType.KINDOF_OPTIMIZED_TREE)) createOptimizedTree(thingTemplate, pos, angle)
        // Not in the C++: once the ground is that of the saved game it is too low for them where somebody has built.
        else if (thingTemplate.isKindOf(KindOfType.KINDOF_PROP) || isFluff(thingTemplate)) this.m_propsToCome.push({ kind: thingTemplate, pos, angle })
      }
    } else {
      for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
        if (pMapObj.getFlag(FLAG_BRIDGE_FLAGS) || pMapObj.getFlag(FLAG_ROAD_FLAGS)) continue // roads & bridges are special cased in the terrain side.
        // Kris: Added this function so that we can rename objects and preserve them. If the patch
        //      entry is missing for a particular unit, it doesn't get added to the world.
        handleNameChange(pMapObj)
        ++objectsDone

        // get thing template based from map object name
        const thingTemplate = pMapObj.getThingTemplate()

        //
        // if no template continue, some map objects don't have thing templates like
        // lights (handled in the device).  Objects that are test objects have a
        // test string (designated with *** and the define TEST_STRING) and will
        // have temporary templates created 'on the fly' during a
        // ThingFactory->findTemplate() call when loading from the map file
        //
        if (thingTemplate === null) continue

        let isBridgeLikeObject = false
        if (thingTemplate.isBridge()) isBridgeLikeObject = true
        if (thingTemplate.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) isBridgeLikeObject = true
        if (isBridgeLikeObject) continue // bridges have to be added earlier.

        // don't create trees and shrubs if this is one and we have that option off
        if (thingTemplate.isKindOf(KindOfType.KINDOF_SHRUBBERY) && !useTrees) continue

        const pos = pMapObj.getLocation()!.clone()
        pos.z = fround(pos.z + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))
        const angle = normalizeAngle(pMapObj.getAngle())
        if (thingTemplate.isKindOf(KindOfType.KINDOF_OPTIMIZED_TREE)) {
          createOptimizedTree(thingTemplate, pos, angle)
          continue
        }
        if (thingTemplate.isKindOf(KindOfType.KINDOF_PROP) || (forceFluffToProp && isFluff(thingTemplate))) {
          G.TheTerrainVisual!.addProp(thingTemplate, pos, angle)
          continue
        }

        // Get the team information
        const originalOwner = pMapObj.getProperties()!.getAsciiString(TheKey_originalOwner.key())
        const team = G.ThePlayerList!.validateTeam(originalOwner)!

        // create new object in the world
        const obj = G.TheThingFactory!.newObject(thingTemplate, team)
        if (obj) {
          if (pMapObj.getFlag(FLAG_DRAWS_IN_MIRROR) || obj.isKindOf(KindOfType.KINDOF_CAN_CAST_REFLECTIONS)) {
            const draw = obj.getDrawable()
            if (draw) draw.setDrawableStatus(DrawableStatus.DRAWABLE_STATUS_DRAWS_IN_MIRROR)
          }
          obj.setOrientation(angle)
          obj.setPosition(pos)

          // Do this after positioning the object, because we may place objects in response to keys
          // in the map object properties.
          // update this object instance with properties from the map object
          obj.updateObjValuesFromMapProperties(pMapObj.getProperties())

          const layer = G.TheTerrainLogic!.getLayerForDestination(pos)
          obj.setLayer(layer)
          // Now onCreates were called at the constructor.  This magically created
          // thing needs to be considered as Built for Game specific stuff.
          for (const m of obj.getBehaviorModules()) {
            const create = m.getCreate()
            if (!create) continue
            create.onBuildComplete()
          }

          // Since the team now has members, activate it.
          team.setActive()
          G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
        }

        // The C++ counts on by one each half second.
        if (Clock.timeGetTime() > timer + LOAD_SCREEN_EVERY) {
          progressCount = LOAD_PROGRESS_LOOP_ALL_THE_FREAKN_OBJECTS + Math.trunc((LOAD_PROGRESS_MAX_ALL_THE_FREAKN_OBJECTS - LOAD_PROGRESS_LOOP_ALL_THE_FREAKN_OBJECTS) * objectsDone / objectCount)
          this.updateLoadProgress(progressCount)
          timer = Clock.timeGetTime()
        }
      }
    }

    progressCount = LOAD_PROGRESS_LOOP_INITIAL_NETWORK_BUILDINGS
    // place initial network buildings/units
    if (game && !loadingSaveGame) {
      for (let i = 0; i < MAX_SLOTS; ++i) {
        const slot = game.getSlot(i)

        if (!slot || !slot.isOccupied()) continue

        const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!

        if (slot.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER) {
          slot.setPlayerTemplate(0)
          const pt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver'))
          if (pt) {
            for (let j = 0; j < G.ThePlayerTemplateStore!.getPlayerTemplateCount(); ++j) {
              if (pt === G.ThePlayerTemplateStore!.getNthPlayerTemplate(j)) {
                slot.setPlayerTemplate(j)
                break
              }
            }
          }
        } else {
          const pt = G.ThePlayerTemplateStore!.getNthPlayerTemplate(slot.getPlayerTemplate())!

          // Prevent from loading the disabled Generals, in case your game peer hacked their GUI.
          // The game will start, but the cheater will be instantly defeated because he has no troops.
          if (startsLocked(pt)) continue

          // prevent from loading disallowed templates, in case your peer hacked their GUI.
          // So that the global flag for restricting factions to "OLD" is applied only in the appropriate context!
          // Trouble was that skirmish games would get no command centers upon start, if this was set true in a GameSpyMenu
          if (this.isInInternetGame()) {
            if (game.oldFactionsOnly() && !pt.isOldFaction()) continue
          }

          if (!this.m_onlyShows) placeNetworkBuildingsForPlayer(slot, player, pt)
        }

        this.updateLoadProgress(progressCount++)
      }
    }
    if (this.m_gameMode === GAME_SINGLE_PLAYER && !loadingSaveGame && !this.m_onlyShows) placePartners()
    if (Large.on && game && !loadingSaveGame && !this.m_onlyShows && !G.TheGameEngine!.m_logicElsewhere) this.prepareGrounds()

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_INITIAL_NETWORK_BUILDINGS)

    //
    // tell the client to pre-load some assets that we will use such as faction things we
    // will build and various damage states for all the structures on the map so that we
    // don't have big pauses when building those objects or switching to those states
    //
    if (TheGlobalData.m_preloadAssets) {
      if (TheGlobalData.m_preloadEverything) {
        for (let td: number = TimeOfDay.TIME_OF_DAY_FIRST; td < TimeOfDay.TIME_OF_DAY_COUNT; ++td) G.TheGameClient!.preloadAssets(td as TimeOfDay)
      } else {
        G.TheGameClient!.preloadAssets(TheGlobalData.m_timeOfDay)
      }
    }
    startReadingAhead()

    // put this here somewhat randomly.
    G.TheControlBar!.hideCommunicator(false)

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_PRELOAD_ASSETS)

    G.TheTacticalView!.setAngleAndPitchToDefault()
    G.TheTacticalView!.setZoomToDefault()

    if (G.TheRecorder) G.TheRecorder.initControls()

    // Note - We construct the multiplayer start spot name manually here, so change this if you
    //        change TheKey_Player_1_Start etc.  mdc
    let startingCamName = KEYNAME(TheKey_InitialCameraPosition.key())
    if (game) {
      const slot = game.getSlot(localSlot)!

      if (slot.isHuman() || G.TheNetwork?.getLocalPlayerID() === localSlot) {
        const startPos = slot.getStartPos()
        startingCamName = `Player_${startPos + 1}_Start` // start pos waypoints are 1-based
      }
    }

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_STARTING_CAMERA)

    const way = findNamedWaypoint(startingCamName)
    // Just look somewhere.  lookAt does some terrain specific setup, so it is good
    // to call it.  jba
    const startingCamPos = way ? way.getLocation()!.clone() : new Coord3D(50, 50, 0)
    G.TheTacticalView!.lookAt(startingCamPos.clone())

    // Set up the camera height based on the map height & globalData.
    G.TheTacticalView!.initHeightForMap()
    G.TheTacticalView!.setAngleAndPitchToDefault()
    G.TheTacticalView!.setZoomToDefault()

    if (!TheGlobalData.m_headless) readInSight(startingCamPos)

    // update the loadscreen
    this.updateLoadProgress(LOAD_PROGRESS_POST_STARTING_CAMERA_2)

    // update partition info - We need to do the initial update so that it can be queried
    // during the first frame.  jba.
    G.ThePartitionManager!.update()

    // final step, run newMap for all players
    if (loadingSaveGame === false) G.ThePlayerList!.newMap()

    if (isChallengeCampaign) {
      // Establish local player relationships with other teams as
      // they're set up for "ThePlayer" in challenge mode map.
      // Some designers have used "ThePlayer" as an empty player for Generals'
      // Challenge maps which they reference in script and by which they set
      // player relationships.  The skirmish local player will receive these
      // relationships.  If there is no "ThePlayer", we have to assume that
      // all players on the map are the local player's enemy, except neutral
      // and civilian players.
      // Several who play together stand to the others as the one does.
      const party = G.TheScriptEngine!.m_party?.members ?? [G.ThePlayerList!.getLocalPlayer()!]
      const placeholderThePlayer = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY('ThePlayer'))

      if (placeholderThePlayer) {
        const thePlayerEnemysMask = ref(G.ThePlayerList!.getPlayersWithRelationship(placeholderThePlayer.getPlayerIndex(), AllowPlayerRelationship.ALLOW_ENEMIES))
        while (thePlayerEnemysMask.value) {
          // set local player enemy relationships based on "ThePlayer" enemy relationships
          const thePlayerEnemy = G.ThePlayerList!.getEachPlayerFromMask(thePlayerEnemysMask)!
          for (const localPlayer of party) {
            thePlayerEnemy.setPlayerRelationship(localPlayer, Relationship.ENEMIES)
            localPlayer.setPlayerRelationship(thePlayerEnemy, Relationship.ENEMIES)
          }
        }
      } else {
        // This map has no "ThePlayer" by which to model the local player's
        // relationships, so make assumptions.
        for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
          let rel: Relationship = Relationship.NEUTRAL
          const thatPlayer = G.ThePlayerList!.getNthPlayer(i)!
          if (party.includes(thatPlayer)) rel = Relationship.ALLIES
          else if (thatPlayer !== G.ThePlayerList!.getNeutralPlayer() && thatPlayer !== G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY('PlyrCivilian'))) rel = Relationship.ENEMIES
          for (const localPlayer of party) {
            thatPlayer.setPlayerRelationship(localPlayer, rel)
            localPlayer.setPlayerRelationship(thatPlayer, rel)
          }
        }
      }
    }

    // reset all the skill points in a single player game
    if (loadingSaveGame === false && this.isInSinglePlayerGame()) {
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        let pPlayer = G.ThePlayerList!.getNthPlayer(i)
        if (pPlayer && pPlayer.getPlayerType() !== PlayerType.PLAYER_HUMAN) pPlayer = null

        if (pPlayer) pPlayer.addSkillPoints(this.m_rankPointsToAddAtGameStart)
      }
    }

    // A game that is loaded is read on behind this, and the one behind the menu holds nobody up.
    const isBegun = loadingSaveGame || this.m_gameMode === GAME_SHELL
    this.m_rehearsal = isBegun || TheGlobalData.m_headless ? null : this.rehearse()
    this.m_isWaitingForOthers = G.TheNetwork !== null || this.m_rehearsal !== null
    if (!isBegun) {
      this.updateLoadProgress(LOAD_PROGRESS_POST_REHEARSAL)
      this.m_beginsElsewhere = this.onMapLoaded?.() ?? null
      this.updateLoadProgress(LOAD_PROGRESS_POST_OTHER_ENGINE)
    }
    if (this.m_rehearsal || this.m_beginsElsewhere) return
    this.updateLoadProgress(LOAD_PROGRESS_END)
    if (G.TheNetwork) G.TheNetwork.loadProgressComplete()
    else this.finishNewGame(loadingSaveGame)
  }

  /** How much is done of the picture that rehearse() has drawn. */
  private m_rehearsal: (() => number) | null = null
  private m_rehearsedAt = 0
  /** Whether the engine is ready that has the frames of this game in the place of this one (onMapLoaded). */
  private m_beginsElsewhere: (() => boolean) | null = null
  /**
   * Not in the C++: the first picture of the game takes a graphics card seconds, in which it gets its textures and programs, and while it is seen already nothing moves and no order is heard. So it is drawn once behind the loading screen, which goes on meanwhile. Nobody else waits for this player then either.
   */
  private rehearse(): (() => number) | null {
    const screen = this.m_loadScreen?.m_loadScreen ?? null, player = G.ThePlayerList!.getLocalPlayer()!
    this.m_rehearsedAt = Clock.timeGetTime()
    let begins: Drawable | null = null
    const rehearsal = G.TheDisplay!.rehearse(() => {
      // Where another machine plays, all that a player begins with comes with its letters. So that the card gets it now something like it stands there as long.
      if (this.m_onlyShows) begins = this.likeWhatHeBeginsWith(player)
      screen?.winHide(true)
      G.TheControlBar!.setControlBarSchemeByPlayer(player)
      ShowControlBar()
      for (const obj of this.m_movedObjects) obj.bringDrawable()
      G.TheGameClient!.updateDrawables(player.getPlayerIndex(), true) // What of them the player sees
    })
    if (!rehearsal) return null
    if (begins) G.TheGameClient!.destroyDrawable(begins)
    HideControlBar()
    screen?.winHide(false)
    screen?.winBringToTop()
    return rehearsal
  }
  /** Only the building, as it stands below the pointer when somebody places one: vehicles ask for their object. */
  private likeWhatHeBeginsWith(player: Player): Drawable | null {
    const name = player.getPlayerTemplate()?.getStartingBuilding() ?? '', template = name === '' ? null : G.TheThingFactory!.findTemplate(name)
    if (!template) return null
    const draw = G.TheThingFactory!.newDrawable(template), at = new Coord3D()
    G.TheTacticalView!.getPosition(at)
    at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
    draw.setPosition(at)
    draw.setIndicatorColor(player.getPlayerColor())
    return draw
  }
  /** Whether the card is ready, and the engine that has the frames, and nobody speaks any more on the loading screen. However long the card says nothing, the game begins. */
  private isReady(): boolean {
    const { m_rehearsal, m_beginsElsewhere } = this
    if (!m_rehearsal && !m_beginsElsewhere) return true
    const isLate = Clock.timeGetTime() - this.m_rehearsedAt > LONGEST_REHEARSAL, drawn = isLate ? 1 : m_rehearsal?.() ?? 1, hasBegun = m_beginsElsewhere?.() ?? true, part = m_beginsElsewhere ? (drawn + Number(hasBegun)) / 2 : drawn
    this.updateLoadProgress(LOAD_PROGRESS_POST_OTHER_ENGINE + (LOAD_PROGRESS_CARD_READY - LOAD_PROGRESS_POST_OTHER_ENGINE) * part)
    if (part < 1) return false
    this.m_beginsElsewhere = null
    this.m_rehearsal = this.m_loadScreen?.isSpeaking() ? () => 1 : null
    if (this.m_rehearsal) return false
    this.updateLoadProgress(LOAD_PROGRESS_END)
    G.TheNetwork?.loadProgressComplete()
    return true
  }

  /** Not in the C++: the ground of large battles for those with whom the players begin. Their first orders come in the first frames. */
  private prepareGrounds(): void {
    for (let obj = this.getFirstObject(); obj; obj = obj.getNextObject()) {
      const ai = obj.getControllingPlayer()?.isPlayableSide() && !obj.isKindOf(KindOfType.KINDOF_IMMOBILE) ? obj.getAIUpdateInterface() : null
      if (ai && !(ai.getLocomotorSet().getValidSurfaces() & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR)) largeGroundOf(G.TheAI!.pathfinder()!, obj, ai.getLocomotorSet())
    }
  }

  /** The end of startNewGame. In a game over a network the C++ waits for the others before it, in a loop. */
  private finishNewGame(loadingSaveGame: boolean): void {
    const TheGlobalData = G.TheWritableGlobalData!

    // if we're in a load game, don't fade yet
    if (loadingSaveGame === false && G.TheTransitionHandler) {
      G.TheTransitionHandler.setGroup('FadeWholeScreen')
      while (!G.TheTransitionHandler.isFinished()) {
        G.TheWindowManager!.update()
        if (!G.TheTransitionHandler.isFinished()) G.TheDisplay!.draw()
      }
    }

    if (this.m_loadScreen) {
      G.TheMouse!.setVisibility(true)
      this.deleteLoadScreen()
    }

    if (this.m_gameMode === GAME_SHELL) {
      if (G.TheShell!.getScreenCount() === 0) G.TheShell!.push('Menus/MainMenu.wnd')
      else if (G.TheShell!.top()) {
        G.TheShell!.top()!.hide(false)
        G.TheShell!.top()!.bringForward()
      }
      HideControlBar()
    } else {
      if (G.TheStatsCollector) G.TheStatsCollector.reset()
      else if (TheGlobalData.m_playStats > 0) {
        G.TheStatsCollector = new StatsCollector()
        G.TheStatsCollector.reset()
      }

      // explicitly set the Control bar to Observer Mode
      if (this.m_gameMode === GAME_REPLAY || (G.TheNetwork && G.TheNetwork.getLocalPlayerID() < 0 && !isCrew())) {
        G.ThePlayerList!.setLocalPlayer(G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY('ReplayObserver')))
        G.TheRadar!.forceOn(true)
        G.ThePartitionManager!.refreshShroudForLocalPlayer()
        G.TheControlBar!.setControlBarSchemeByPlayer(G.ThePlayerList!.getLocalPlayer())
      } else {
        G.TheControlBar!.setControlBarSchemeByPlayer(G.ThePlayerList!.getLocalPlayer())
      }
    }
    G.TheTacticalView!.setOkToAdjustHeight(true)

    // If we are now starting a multiplayer or skirmish game, let us set the local players selectionto be the command center
    // We'll ask the Recorder, so we survive replays
    if (G.TheRecorder!.isMultiplayer()) {
      // Iterate through each player's objects, and ask if the object
      // is a command center, and if so, select it for that player
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const player = G.ThePlayerList!.getNthPlayer(i)
        if (player && player.isPlayerActive()) {
          // we need to iterate their objects, and select the first Command Center we find
          const alreadyFound = ref(false)
          player.iterateObjects(findAndSelectCommandCenter, alreadyFound)
        }
      }
    }
    G.TheControlBar!.initSpecialPowershortcutBar(G.ThePlayerList!.getLocalPlayer())

    if (this.m_gameMode === GAME_SHELL) HideControlBar()
    else ShowControlBar(false)

    TheGlobalData.m_loadScreenRender = false // mark to resume rendering as normal

    if (loadingSaveGame === false) {
      // Drawables need to do some work on level start; give them a chance to do it
      let drawable = G.TheGameClient!.getDrawableList()

      while (drawable !== null) {
        drawable.onLevelStart()
        drawable = drawable.getNextDrawable()
      }
    }

    // ReAllows quit menu to work during loading scene
    this.setLoadingMap(false)

    if (this.isInReplayGame() && G.TheInGameUI && G.TheGameText) G.TheInGameUI.message(G.TheGameText.fetchOrSubstitute('GUI:FastForwardInstructions', 'Press F to toggle Fast Forward'))
  }

  loadMapINI(mapName: string): void {
    if (!G.TheMapCache) {
      // Need the map cache to get the map and user map directories.
      return
    }

    let filename = mapName

    //
    // if map name begins with a "SAVE_DIRECTORY\", then the map refers to a map
    // that has been extracted from a save game file ... in that case we need to get
    // the pristine map name string in order to manipulate and load the right map.ini
    // for that map from it's original location
    //
    if (G.TheGameState!.isInSaveDirectory(filename)) filename = G.TheGameState!.getSaveGameInfo()!.pristineMapName

    // sanity
    const length = filename.length
    if (length < 4) return

    // back up over the ".map" extension and to the first directory separator
    let extension = length - 4
    while (extension > 0 && filename[extension] !== '\\' && filename[extension] !== '/') --extension
    filename = filename.slice(0, extension)

    let fullFledgeFilename = `${filename}\\map.ini`
    if (G.TheFileSystem!.doesFileExist(fullFledgeFilename)) {
      keepRules()
      const ini = new INI()
      ini.load(fullFledgeFilename, INILoadType.INI_LOAD_CREATE_OVERRIDES, null)
    }

    fullFledgeFilename = `${filename}\\solo.ini`
    if (G.TheFileSystem!.doesFileExist(fullFledgeFilename)) {
      keepRules()
      const ini = new INI()
      ini.load(fullFledgeFilename, INILoadType.INI_LOAD_CREATE_OVERRIDES, null)
    }

    // No error here. There could've just *not* been a map.ini file.

    // now look for a string file
    fullFledgeFilename = `${filename}\\map.str`

    if (G.TheFileSystem!.doesFileExist(fullFledgeFilename)) G.TheGameText!.initMapStringFile(fullFledgeFilename)

    // we want to do this before doing the actual map load!
    if (G.TheDisplay) {
      fullFledgeFilename = `${filename}\\AssetUsage.txt`
      // note: call this EVEN IF THE FILE IN QUESTION DOES NOT EXIST.
      G.TheDisplay.doSmartAssetPurgeAndPreload(fullFledgeFilename)
    }
  }

  /**
   * Process the destroy list, destroying all pending objects.
   * The destroy list exists to ensure that all objects have a chance to
   * see each other at each simulation frame - the object list is the
   * same at the start of the update as it is at the end of the update.
   */
  processDestroyList(): void {
    // What Pathfinder.classifyFence finds in a variable that nobody has set: docs/order.md.
    G.TheAI!.pathfinder()!.m_classifyFenceZeroInit = this.m_objectsToDestroy.length !== 0

    // If anyone's deletion results in the request for a new deletion (sub-object), the new object is added to the end of this list.
    for (let iterator = 0; iterator < this.m_objectsToDestroy.length; iterator++) {
      const currentObject = this.m_objectsToDestroy[iterator]!

      /*
        this looks odd, but is necessary; since erasing a single entry can shuffle others in the list
        (in order to maintain its heap-ness), we must do two passes: one to find the updates for this
        object, another to actually erase 'em.
      */
      // The C++ looks through the whole heap for them. Sorted by their places they come in the same order.
      for (const b of currentObject.getBehaviorModules()) {
        const u = (b.getUpdate() as UpdateModule | null)?.m_sleepy
        if (u && u.m_indexInLogic !== -1) sleepyUpdatesForThisObject.push(u)
      }
      sleepyUpdatesForThisObject.sort((a, b) => this.m_sleepyPlaces[a.m_indexInLogic]! - this.m_sleepyPlaces[b.m_indexInLogic]!)

      // have to re-get idx each time since each call to erase might change others.
      while (sleepyUpdatesForThisObject.length) this.eraseSleepyUpdate(sleepyUpdatesForThisObject.pop()!)

      currentObject.removeFromList(this.m_objListHead) // remove from object list

      // remove object from lookup table
      this.removeObjectFromLookupTable(currentObject)

      currentObject.friend_deleteInstance() // actual delete

      G.TheAI!.pathfinder()!.m_classifyFenceZeroInit = false
    }

    this.m_objectsToDestroy.length = 0 // list full of bad pointers now, clear it.
  }

  /** Process the command list passed to the logic from the network */
  processCommandList(list: CommandList | null): void {
    // With the repairs every game keeps out what a game over a network does.
    const isNetwork = isNetworkGame() || Pro.repairs !== 0
    const carryOut = (msg: GameMessage): void => {
      if (!isNetwork || msg.getType() < GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES) this.logicMessageDispatcher(msg, null)
      else if (isOrderHarmless(msg)) {
        // One player's order must not end the game of all others. It breaks off at the same place for everybody.
        try {
          this.logicMessageDispatcher(msg, null)
        } catch (error) {
          console.error(error)
        }
      }
    }
    for (let msg = list!.getFirstMessage(); msg; msg = msg.next()) {
      const order = msg
      withHandOf(order, () => carryOut(order))
    }
  }

  isIntroMoviePlaying(): boolean {
    /// @todo remove this hack
    return this.m_startNewGame && G.TheDisplay!.isMoviePlaying()
  }

  /**
   * NOTE: selectObject and deselectObject should be called *only* by logical things, NEVER by the
   * client. These will cause the client to select or deselect the object, if affectClient is true.
   * If createToSelection is TRUE, this object causes a new group to be selected.
   */
  selectObject(obj: Object | null, createNewSelection: boolean, playerMask: number, affectClient: boolean = false): void {
    if (isCrew()) return // Nobody loses whom he has chosen since another one has called a gunship.
    const mask = ref(playerMask)
    while (mask.value) {
      const player = G.ThePlayerList!.getEachPlayerFromMask(mask)
      if (!player) return
      this.selectObjectFor(player, obj, createNewSelection, affectClient)
    }
  }
  /** Not in the C++: for one player alone, who may be one that a mask has no room for. */
  selectObjectFor(player: Player, obj: Object | null, createNewSelection: boolean, affectClient: boolean = false): void {
    if (!obj) return

    if (!obj.isMassSelectable() && !createNewSelection) return

    const group = G.TheAI!.createGroup()!
    group.add(obj)

    // add all selected agents to the AI group
    if (createNewSelection) player.setCurrentlySelectedAIGroup(group)
    else player.addAIGroupToCurrentSelection(group)

    G.TheAI!.destroyGroup(group)

    if (affectClient) {
      const draw = obj.getDrawable()
      if (draw) G.TheInGameUI!.selectDrawable(draw)
    }
  }

  deselectObject(obj: Object | null, playerMask: number, affectClient: boolean = false): void {
    const mask = ref(playerMask)
    while (mask.value) {
      const player = G.ThePlayerList!.getEachPlayerFromMask(mask)
      if (!player) break
      withEachHand(player, () => this.deselectObjectFor(player, obj, affectClient))
    }
    if (playerMask !== PLAYERMASK_ALL) return
    for (let i = ORIGINAL_PLAYERS; i < G.ThePlayerList!.getPlayerCount(); i++) {
      const player = G.ThePlayerList!.getNthPlayer(i)!
      if (obj && player.m_currentSelection?.m_objectIDs.includes(obj.getID())) this.deselectObjectFor(player, obj)
    }
  }
  deselectObjectFor(player: Player, obj: Object | null, affectClient: boolean = false): void {
    if (!obj) return

    const group = G.TheAI!.createGroup()
    player.getCurrentSelectionAsAIGroup(group)

    let deleted = false
    let actuallyRemoved = false

    if (group) {
      deleted = group.remove(obj)
      actuallyRemoved = true
    }

    if (actuallyRemoved) {
      // Set this to be the currently selected group.
      if (!deleted) {
        player.setCurrentlySelectedAIGroup(group)
        // Then, cleanup the group.
        G.TheAI!.destroyGroup(group)
      } else {
        // NULL will clear the group.
        player.setCurrentlySelectedAIGroup(null)
      }

      if (affectClient) {
        const draw = obj.getDrawable()
        if (draw) G.TheInGameUI!.deselectDrawable(draw)
      }
    }
  }

  private forgetSleepyUpdates(): void {
    for (const it of this.m_sleepyUpdates) if (it) it.m_indexInLogic = -1
    this.m_sleepyUpdates.length = 0
    this.m_freeSleepyUpdates.length = 0
    this.m_sleepyCount = 0
  }

  /** Its place in the heap stays as it is until somebody rebalances. */
  private setNextCallFrame(u: SleepyUpdate, frame: number): void {
    u.friend_setNextCallFrame(frame)
    if (u.m_indexInLogic >= 0) this.m_sleepyPriorities[this.m_sleepyPlaces[u.m_indexInLogic]!] = u.friend_getPriority()
  }

  /** Puts an update, by its number, with its priority into a place of the heap. */
  private putSleepyUpdate(i: number, number: number, priority: number): void {
    this.m_sleepyHeap[i] = number
    this.m_sleepyPriorities[i] = priority
    this.m_sleepyPlaces[number] = i
  }

  eraseSleepyUpdate(u: SleepyUpdate): void {
    const number = u.m_indexInLogic, i = this.m_sleepyPlaces[number]!
    this.m_sleepyUpdates[number] = null
    this.m_freeSleepyUpdates.push(number)
    u.m_indexInLogic = -1

    // swap with the final item, toss the final item, then rebalance
    const final = this.m_sleepyHeap[--this.m_sleepyCount]!
    if (i < this.m_sleepyCount) {
      this.putSleepyUpdate(i, final, this.m_sleepyUpdates[final]!.friend_getPriority())
      this.rebalanceSleepyUpdate(i)
    }
  }

  // The C++ swaps a pair at each step of the two functions below. Here the one that moves is put down at the end.
  rebalanceParentSleepyUpdate(i: number): number {
    const heap = this.m_sleepyHeap
    const priorities = this.m_sleepyPriorities
    const priority = priorities[i]!
    let parent = ((i + 1) >> 1) - 1
    if (parent < 0 || !isLowerPriority(priorities[parent]!, priority)) return i

    const number = heap[i]!
    while (parent >= 0 && isLowerPriority(priorities[parent]!, priority)) {
      this.putSleepyUpdate(i, heap[parent]!, priorities[parent]!)

      i = parent
      parent = ((parent + 1) >> 1) - 1
    }
    this.putSleepyUpdate(i, number, priority)

    return i
  }

  rebalanceChildSleepyUpdate(i: number): number {
    const heap = this.m_sleepyHeap
    const priorities = this.m_sleepyPriorities
    const sz = this.m_sleepyCount
    if (i >= sz) return i // remakeSleepyUpdate begins with the length, and there may be nothing

    const number = heap[i]!
    const priority = priorities[i]!
    const from = i

    // our children are i*2 and i*2+1
    let child = ((i + 1) << 1) - 1
    while (child < sz) {
      // choose the higher-priority of the two children; we must be higher-pri than that.
      if (child < sz - 1 && isLowerPriority(priorities[child]!, priorities[child + 1]!)) ++child

      // if we're higher-pri than our children, we're done.
      if (!isLowerPriority(priority, priorities[child]!)) break

      // doh. swap with the highest-pri child we have.
      this.putSleepyUpdate(i, heap[child]!, priorities[child]!)

      i = child

      child = ((i + 1) << 1) - 1
    }
    if (i !== from) this.putSleepyUpdate(i, number, priority)
    return i
  }

  rebalanceSleepyUpdate(i: number): void {
    i = this.rebalanceParentSleepyUpdate(i)
    i = this.rebalanceChildSleepyUpdate(i)
  }

  remakeSleepyUpdate(): void {
    let parent = this.m_sleepyCount >> 1
    while (true) {
      this.rebalanceChildSleepyUpdate(parent)
      if (parent === 0) break
      --parent
    }
  }

  /** At the end, without a look at the others. */
  private appendSleepyUpdate(u: SleepyUpdate): void {
    const number = this.m_freeSleepyUpdates.pop() ?? this.m_sleepyUpdates.length
    this.m_sleepyUpdates[number] = u
    u.m_indexInLogic = number
    if (number === this.m_sleepyPlaces.length) {
      const larger = <T extends Int32Array | Uint32Array>(old: T, array: T): T => { array.set(old); return array }
      this.m_sleepyHeap = larger(this.m_sleepyHeap, new Int32Array(2 * number))
      this.m_sleepyPlaces = larger(this.m_sleepyPlaces, new Int32Array(2 * number))
      this.m_sleepyPriorities = larger(this.m_sleepyPriorities, new Uint32Array(2 * number))
    }
    this.putSleepyUpdate(this.m_sleepyCount++, number, u.friend_getPriority())
  }

  pushSleepyUpdate(u: SleepyUpdate): void {
    this.appendSleepyUpdate(u)

    this.rebalanceParentSleepyUpdate(this.m_sleepyCount - 1)
  }

  peekSleepyUpdate(): SleepyUpdate {
    return this.m_sleepyUpdates[this.m_sleepyHeap[0]!]!
  }

  /** this should be called only by UpdateModule, thanks. */
  friend_awakenUpdateModule(obj: Object, u: SleepyUpdate, whenToWakeUp: number): void {
    const now = this.getFrame()

    // You should not call setWakeFrame() from inside your update(), because it will be ignored, in favor of the return code from update.
    if (u === this.m_curUpdateModule) return

    if (whenToWakeUp === u.friend_getNextCallFrame()) return // my, that was easy

    if (now > 0 && u.friend_getNextCallFrame() === now && whenToWakeUp === now + 1) {
      // subtle but important case: if we already awake, and someone calls
      // setWakeFrame(self, UPDATE_SLEEP_NONE), we don't want to reset our wake frame,
      // since that would prevent us from getting called THIS frame. since UPDATE_SLEEP_NONE
      // really means "wake up as soon as possible", we don't want to change our status
      // if we are already awake. (srj)
      return
    }

    const idx = u.m_indexInLogic
    if (obj.isInList(this.m_objListHead)) {
      if (idx < 0 || idx >= this.m_sleepyUpdates.length) {
        // A repair of the reference: UpdateModule::xfer sets the index to -1 while a game is loaded, until loadPostProcess fills m_sleepyUpdates again.
        if (idx === -1 && G.TheGameState !== null && G.TheGameState.isInLoadGame()) {
          this.setNextCallFrame(u, whenToWakeUp)
          return
        }
        throw new Error('fatal error! sleepy update module illegal index.')
      }

      if (this.m_sleepyUpdates[idx] !== u) throw new Error('fatal error! sleepy update module index mismatch.')

      // update the value.
      this.setNextCallFrame(u, whenToWakeUp)

      // rebalance.
      this.rebalanceSleepyUpdate(this.m_sleepyPlaces[idx]!)
    } else {
      if (idx !== -1) throw new Error('fatal error! sleepy update module index mismatch.')

      // this can happen if stuff happens during object initialization. fortunately,
      // it's easy to deal with:
      this.setNextCallFrame(u, whenToWakeUp)
    }
  }

  /** Update all objects in the world by invoking their update() methods. */
  override update(): void {
    const inUpdateLatch = this.m_isInUpdate
    this.m_isInUpdate = true
    try {
      this.updateLatched()
    } finally {
      this.m_isInUpdate = inUpdateLatch
    }
    G.TheNetwork?.frameDone()
  }

  private updateLatched(): void {
    /// @todo remove this hack
    if (this.m_startNewGame && !G.TheDisplay!.isMoviePlaying()) {
      this.startNewGame(false)
      this.m_startNewGame = false
    }
    if (this.m_isWaitingForOthers) {
      const isReady = this.isReady()
      if (G.TheNetwork && isReady) this.updateLoadProgress(101) // keep greater then 100
      if (G.TheNetwork && !G.TheNetwork.isProgressComplete() || !isReady) return
      this.m_isWaitingForOthers = false
      this.finishNewGame(false)
    }

    // send the current time to the GameClient
    const now = this.getFrame()
    G.TheGameClient!.setFrame(now)

    // update (execute) scripts
    G.TheScriptEngine!.UPDATE()

    let freezeTime = G.TheCrew ? G.TheCrew.isTimeFrozen() : G.TheTacticalView!.isTimeFrozen() && !G.TheTacticalView!.isCameraMovementFinished()
    freezeTime = freezeTime || G.TheScriptEngine!.isTimeFrozenScript()

    if (freezeTime && !G.TheCommandList!.containsMessageOfType(GameMessage_Type.MSG_CLEAR_GAME_DATA)) return

    // Note - TerrainLogic update needs to happen after ScriptEngine update, but before object updates.  jba.
    // This way changes in bridges are noted in the script engine before being cleared in TerrainLogic->update
    G.TheTerrainLogic!.UPDATE()

    // force CRC calculation, so we can keep a cache of the last N CRCs.  We do this right where the recorder
    // would be getting the CRC anyway, so replays can get the CRCs from the exact instant in time as the original.
    const isMPGameOrReplay = G.TheRecorder !== null && G.TheRecorder.isMultiplayer() && this.getGameMode() !== GAME_SHELL && this.getGameMode() !== GAME_NONE
    const isSoloGameOrReplay = G.TheRecorder !== null && !G.TheRecorder.isMultiplayer() && this.getGameMode() !== GAME_SHELL && this.getGameMode() !== GAME_NONE
    const generateForMP = isMPGameOrReplay && this.m_frame % G.TheGameInfo!.getCRCInterval() === 0
    const generateForSolo = isSoloGameOrReplay && this.m_frame % RecorderFile.REPLAY_CRC_INTERVAL === 0

    if (generateForSolo || generateForMP) {
      const steps: CRCStep[] | null = G.TheNetwork && []
      this.m_CRC = this.getCRC(CRC_RECALC, '', steps)
      G.TheNetwork?.keepCRC(this.m_CRC, steps!)
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_LOGIC_CRC)!
      msg.appendIntegerArgument(this.m_CRC | 0)
      msg.appendBooleanArgument(G.TheRecorder !== null && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) // playback CRC
    }

    // collect stats
    if (G.TheStatsCollector) G.TheStatsCollector.update()

    // Update the Recorder
    G.TheRecorder!.UPDATE()

    // process client commands
    this.processCommandList(G.TheCommandList)

    while (this.m_sleepyCount !== 0) {
      const u = this.peekSleepyUpdate()

      // we're done, everyone else is sleeping.
      // break from the loop BEFORE we pop this item off.
      if (u.friend_getNextCallFrame() > now) break

      let sleepLen: UpdateSleepTime = UpdateSleepTime.UPDATE_SLEEP_NONE // default, if it is disabled.

      const obj = u.m_object!
      if (!obj.isDisabled() || obj.getDisabledFlags().anyIntersectionWith(u.m_module.getDisabledTypesToProcess())) {
        this.m_curUpdateModule = u

        sleepLen = u.m_module.update()
        if (sleepLen < 1) sleepLen = UpdateSleepTime.UPDATE_SLEEP_NONE

        this.m_curUpdateModule = null
      }

      // else defer it till next frame and re-push it
      this.setNextCallFrame(u, (now + sleepLen) >>> 0)
      this.rebalanceSleepyUpdate(0)
    }

    // update the Artificial Intelligence system
    G.TheAI!.UPDATE()

    // production updates
    G.TheBuildAssistant!.UPDATE()

    // update partition info
    G.ThePartitionManager!.UPDATE()

    //
    // End of frame clean-up
    //

    // destroy all pending objects
    this.processDestroyList()

    // reset the command list, destroying all messages
    G.TheCommandList!.reset()

    G.TheWeaponStore!.UPDATE()
    G.TheLocomotorStore!.UPDATE()
    G.TheVictoryConditions!.UPDATE()

    // Handle disabled statii (and re-enable objects once frame matches)
    for (let obj = this.m_objList; obj; obj = obj.getNextObject()) if (obj.isDisabled()) obj.checkDisabledStatus()

    for (const obj of this.m_movedObjects) if (!obj.isDestroyed()) obj.bringWhatFollows() // The riders who move then stand at the end of the list.
    this.m_movedObjects.length = 0

    // increment world time
    if (!this.m_startNewGame) this.m_frame = (this.m_frame + 1) >>> 0
  }

  /** Returns the "first" object in the world. When used with the object method "getNextObject()", all objects in the world can be iterated. */
  getFirstObject(): Object | null {
    return this.m_objList
  }

  /** Return a new unique object id. */
  allocateObjectID(): ObjectID {
    /// @todo Find unused value in current object set
    return this.m_nextObjID++
  }

  /** Add object ID to the lookup table */
  addObjectToLookupTable(obj: Object | null): void {
    // sanity
    if (obj === null) return

    // add to lookup
    const newID = obj.getID()
    while (newID >= this.m_objVector.length) this.m_objVector.push(null)

    this.m_objVector[newID] = obj
  }

  /** Remove object from the ID lookup table */
  removeObjectFromLookupTable(obj: Object | null): void {
    // sanity
    if (obj === null) return

    // remove from lookup table
    this.m_objVector[obj.getID()] = null
  }

  /** Given an object, register it with the GameLogic and give it a unique ID. */
  registerObject(obj: Object): void {
    // add the object to the global list
    obj.prependToList(this.m_objListHead)

    // add object to lookup table
    this.addObjectToLookupTable(obj)

    let now = this.getFrame()
    if (now === 0) now = 1
    for (const b of obj.getBehaviorModules()) {
      const u = (b.getUpdate() as UpdateModule | null)?.m_sleepy
      if (!u) continue

      const when = u.friend_getNextCallFrame()
      // note that 'when' can be zero here for any update module
      // that didn't bother to call setWakeFrame() in its ctor.
      // this is legal.
      if (when === 0) u.friend_setNextCallFrame(now)
      this.pushSleepyUpdate(u)
    }
  }

  /** create an object given the thing template. (Only for use by ThingFactory.) */
  friend_createObject(thing: ThingTemplate, statusBits: ObjectStatusMaskType, team: Team | null): Object {
    return new Object(thing, statusBits, team)
  }

  /**
   * Mark the object as destroyed, and place on list for deletion at the end of the next update.
   * This is the only interface to destroy objects - objects cannot be directly deleted.
   */
  destroyObject(obj: Object | null): void {
    // if already flagged for destruction, ignore
    if (!obj || obj.isDestroyed()) return

    // run the object onDestroy event if provied
    for (const m of obj.getBehaviorModules()) {
      const destroy = m.getDestroy()
      if (destroy) destroy.onDestroy()
    }

    // mark object as destroyed
    obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_DESTROYED))

    // We desperately need to stop here, or else the destructor of the statemachine will try to do
    // stopping logic, which uses virtual functions and deleted modules, which will crash us.
    const ai = obj.getAIUpdateInterface()
    if (ai) {
      ai.setLocomotorGoalNone()
      ai.destroyPath()
    }

    // add to end of destruction list, in case something is being destroyed and trying to destroy subobjects
    this.m_objectsToDestroy.push(obj)

    // run any on destroy logic internal to the object
    obj.onDestroy()

    // remove wall pieces from the pathfinder
    if (obj.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) G.TheAI!.pathfinder()!.removeWallPiece(obj)

    // Clean up special power shortcut bars
    if (obj.hasAnySpecialPower()) {
      if (G.ThePlayerList!.getLocalPlayer() === obj.getControllingPlayer()) G.TheControlBar!.markUIDirty()
    }
  }

  /** Returns the CRC */
  getCRC(mode: number = CRC_CACHED, deepCRCFileName: string = '', steps: CRCStep[] | null = null): number {
    if (mode !== CRC_RECALC) return this.m_CRC

    let xferCRC: XferCRC
    if (deepCRCFileName !== '') {
      xferCRC = new XferDeepCRC()
      xferCRC.open(deepCRCFileName)
    } else {
      xferCRC = new XferCRC()
      xferCRC.open('lightCRC')
    }

    // calculate CRCs
    const marker = ref('MARKER:Objects')
    xferCRC.xferAsciiString(marker)
    for (let obj = this.m_objList; obj; obj = obj.getNextObject()) {
      xferCRC.xferSnapshot(obj)
      steps?.push([obj.getID(), xferCRC.getCRC()])
    }
    const seed = ref(GetGameLogicRandomSeedCRC())
    if (xferCRC.getXferMode() === XferMode.XFER_CRC) xferCRC.xferUnsignedInt(seed)
    steps?.push(['seed', xferCRC.getCRC()])
    marker.value = 'MARKER:ThePartitionManager'
    xferCRC.xferAsciiString(marker)
    xferCRC.xferSnapshot(G.ThePartitionManager)
    steps?.push(['partition', xferCRC.getCRC()])

    marker.value = 'MARKER:ThePlayerList'
    xferCRC.xferAsciiString(marker)
    xferCRC.xferSnapshot(G.ThePlayerList)
    steps?.push(['players', xferCRC.getCRC()])

    marker.value = 'MARKER:TheAI'
    xferCRC.xferAsciiString(marker)
    xferCRC.xferSnapshot(G.TheAI)

    if (xferCRC.getXferMode() === XferMode.XFER_SAVE) {
      marker.value = 'MARKER:GameSave'
      xferCRC.xferAsciiString(marker)
      G.TheGameState!.friend_xferSaveDataForCRC(xferCRC, SnapshotType.SNAPSHOT_DEEPCRC_LOGICONLY)
    }

    xferCRC.close()

    const theCRC = xferCRC.getCRC()

    xferCRC.destroy()

    return theCRC
  }

  /**
   * A new GameLogic object has been constructed, therefore create
   * a corresponding drawable and bind them together.
   */
  sendObjectCreated(obj: Object): void {
    const draw = G.TheThingFactory!.newDrawable(obj.getTemplate())!

    // bind drawable to object and object to drawable
    this.bindObjectAndDrawable(obj, draw)
  }

  bindObjectAndDrawable(obj: Object, draw: Drawable): void {
    draw.friend_bindToObject(obj)
    obj.friend_bindToDrawable(draw)
  }

  /** Send notification of object destruction. */
  sendObjectDestroyed(obj: Object): void {
    // Because this implementation is a bridge between the Logic and Interface,
    // we must take extra care to handle such cases as when the system it
    // shutting down.
    if (G.TheGameClient === null) return

    // destroy the drawable
    const draw = obj.getDrawable()
    if (draw) G.TheGameClient.destroyDrawable(draw)

    // erase the binding of the drawable to this object
    obj.friend_bindToDrawable(null)
  }

  /** Return if the game is paused or not */
  isGamePaused(): boolean {
    return this.m_gamePaused
  }

  setGamePaused(paused: boolean, pauseMusic: boolean = true): void {
    // We need to ignore an unpause called when we are unpaused or else:
    // Mouse is hidden for some reason (script or something)
    // GamePaused
    // Remember that we were hidden
    // Show mouse
    // GameUnpaused
    // Set mouse the way it was

    // Time passes, mouse is unhidden

    // GameUnpaused
    // Set mouse the way it "was" <--- Was counting on right answer being set in Pause.
    if (paused === this.m_gamePaused) return
    if (paused && G.TheNetwork) return // LANAPI.TogglePause asks the others.

    this.m_gamePaused = paused

    const audToAffect = (pauseMusic ? AudioAffect.AudioAffect_All : AudioAffect.AudioAffect_All & ~AudioAffect.AudioAffect_Music) as AudioAffect

    if (paused) {
      // remember the state of the mouse/input so we can return to the same state once we "unpause"
      this.m_inputEnabledMemory = G.TheInGameUI!.getInputEnabled()
      this.m_mouseVisibleMemory = G.TheMouse!.getVisibility()

      // Make sure the mouse is visible and the cursor is an arrow
      G.TheMouse!.setVisibility(true)
      G.TheMouse!.setCursor(Mouse_MouseCursor.ARROW)

      // if Input is enabled, disable it
      if (this.m_inputEnabledMemory) G.TheInGameUI!.setInputEnabled(false)
      G.TheAudio!.pauseAudio(audToAffect)
    } else {
      // set the mouse/input states to what they were before we paused.
      G.TheMouse!.setVisibility(this.m_mouseVisibleMemory)
      if (this.m_inputEnabledMemory) G.TheInGameUI!.setInputEnabled(true)
      G.TheAudio!.resumeAudio(audToAffect)
    }
  }

  processProgress(playerId: number, percentage: number): void {
    if (this.m_loadScreen) this.m_loadScreen.processProgress(playerId, percentage)
  }

  /** returns the total number of objects in the world */
  getObjectCount(): number {
    let totalObjects = 0
    for (let obj = this.getFirstObject(); obj; obj = obj.getNextObject()) ++totalObjects
    return totalObjects
  }

  createGhostObjectManager(): GhostObjectManager {
    return G.TheWritableGlobalData!.m_headless ? new GhostObjectManagerDummy() : new GhostObjectManager()
  }

  /** factory for TheTerrainLogic, called from init() */
  createTerrainLogic(): TerrainLogic {
    return new TerrainLogic()
  }

  setBuildableStatusOverride(tt: ThingTemplate | null, bs: BuildableStatus): void {
    if (tt) this.m_thingTemplateBuildableOverrides.set(tt.getName(), bs)
  }

  findBuildableStatusOverride(tt: ThingTemplate | null, bs: Ref<BuildableStatus>): boolean {
    if (tt) {
      const it = this.m_thingTemplateBuildableOverrides.get(tt.getName())
      if (it !== undefined) {
        bs.value = it
        return true
      }
    }
    return false
  }

  setControlBarOverride(commandSetName: string, slot: number, commandButton: CommandButton | null): void {
    this.m_controlBarOverrides.set(controlBarOverrideName(commandSetName, slot), commandButton)
  }

  findControlBarOverride(commandSetName: string, slot: number, commandButton: Ref<CommandButton | null>): boolean {
    const it = this.m_controlBarOverrides.get(controlBarOverrideName(commandSetName, slot))
    if (it !== undefined) {
      commandButton.value = it // could be null.
      return true
    }

    // leave commandButton unmodified.
    return false
  }

  crc(xfer: Xfer): void {}

  /** Given a string name, find the object TOC entry (if any) associated with it */
  findTOCEntryByName(name: string): GameLogic_ObjectTOCEntry | null {
    for (const it of this.m_objectTOC) if (it.name === name) return it
    return null
  }

  /** Given a object TOC identifier, find the object TOC if any */
  findTOCEntryById(id: number): GameLogic_ObjectTOCEntry | null {
    for (const it of this.m_objectTOC) if (it.id === id) return it
    return null
  }

  /** Add an object TOC entry */
  addTOCEntry(name: string, id: number): void {
    const tocEntry = new GameLogic_ObjectTOCEntry()
    tocEntry.name = name
    tocEntry.id = id & 0xffff
    this.m_objectTOC.push(tocEntry)
  }

  /** Xfer object table of contents */
  xferObjectTOC(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // clear our current table of contents
    this.m_objectTOC.length = 0

    // xfer the table
    const tocCount = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // generate a new TOC based on the objects that are in the map
      for (let obj = this.getFirstObject(); obj; obj = obj.getNextObject()) {
        // get the name we're working with
        const templateName = obj.getTemplate()!.getName()

        // if is this object name already in the TOC, skip it
        if (this.findTOCEntryByName(templateName) !== null) continue

        // add this entry to the TOC
        this.addTOCEntry(templateName, ++tocCount.value)
      }

      // xfer entries in the TOC
      xfer.xferUnsignedInt(tocCount)

      // xfer each TOC entry
      for (const tocEntry of this.m_objectTOC) {
        // xfer the name
        xfer.xferAsciiString(refTo(tocEntry, 'name'))

        // xfer the paired id
        xfer.xferUnsignedShort(refTo(tocEntry, 'id'))
      }
    } else {
      const templateName = ref('')
      const id = ref(0)

      // how many entries are we going to read
      xfer.xferUnsignedInt(tocCount)

      // read all the entries
      for (let i = 0; i < tocCount.value; ++i) {
        // read the name
        xfer.xferAsciiString(templateName)

        // read the id
        xfer.xferUnsignedShort(id)

        // add this to the TOC
        this.addTOCEntry(templateName.value, id.value)
      }
    }
  }

  prepareLogicForObjectLoad(): void {
    //
    // this is a band-aid :(
    // when loading from a map file, objects were created for the bridges, towers, walls etc.
    // since we're going to load that data from the save game file we will destroy any of
    // those bridge objects and tower objects so that we can create them from the save data
    //
    let next: Object | null
    for (let obj = this.getFirstObject(); obj; obj = next) {
      // get next
      next = obj.getNextObject()

      // is this a bridge object?
      if (obj.isKindOf(KindOfType.KINDOF_BRIDGE)) {
        const bridge = G.TheTerrainLogic!.findBridgeAt(obj.getPosition())!

        // get the old object that is in the bridge info
        const bridgeInfo = bridge.peekBridgeInfo()!
        const oldObject = this.findObjectByID(bridgeInfo.bridgeObjectID)

        //
        // destroy the 4 towers that are attached to this old object (they will be loaded from
        // the save game file
        //
        for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) {
          const oldTower = this.findObjectByID(bridgeInfo.towerObjectID[i]!)
          if (oldTower) this.destroyObject(oldTower)
        }

        // destroy the old bridge object
        this.destroyObject(oldObject)
      } else if (obj.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) {
        // destroy walk on top of wall things too
        this.destroyObject(obj)
      }
    }

    // process the destruction of these objects immediately before we proceed with the load process
    this.processDestroyList()
  }

  /**
   * Load/Save game logic to xfer
   * Version Info:
   * 1: Initial version
   * 2: Added m_isScoringEnabled flag (BGC)
   * 3: Added polygon triggers (CBD)
   * 4: Added block markers around object data, no version checking is done and therefore
   *    this version breaks compatibility with previous versions. (CBD)
   * 5: Added xfering the BuildAssistant's sell list.
   * 9: Added m_rankPointsToAddAtGameStart, or else on a load game, your RestartGame button will forget your exp
   * 10: xfer m_superweaponRestriction
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = RTS.GENERALS ? 9 : 10
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // logic frame number
    xfer.xferUnsignedInt(refTo(this, 'm_frame'))

    //
    // note that we do not do the id counter here, we did it in the game state block because
    // it's important to do that part very early in the load process
    //

    //
    // xfer a table of contents that contain thing template and indentifier pairs.  this
    // table of contents is good for this save file only as unique numbers are only
    // generated and stored for the actual things that are on this map
    //
    this.xferObjectTOC(xfer)

    // when loading, we need to clean up bridges and get them ready for a load
    if (xfer.getXferMode() === XferMode.XFER_LOAD) this.prepareLogicForObjectLoad()

    // object count
    const objectCount = ref(this.getObjectCount())
    xfer.xferUnsignedInt(objectCount)

    // object data
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let obj = this.getFirstObject(); obj; obj = obj.getNextObject()) {
        // get the object TOC entry for this template
        const tocEntry = this.findTOCEntryByName(obj.getTemplate()!.getName())
        if (tocEntry === null) throw new Error('SC_INVALID_DATA')

        // transfer TOC id entry
        xfer.xferUnsignedShort(refTo(tocEntry, 'id'))

        // begin a block of data
        xfer.beginBlock()

        // write object data
        xfer.xferSnapshot(obj)

        // end a block of data
        xfer.endBlock()
      }
    } else {
      const defaultTeam = G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam()

      // read all objects
      const tocID = ref(0)
      for (let i = 0; i < objectCount.value; ++i) {
        // read toc entry identifier
        xfer.xferUnsignedShort(tocID)

        // find Object TOC entry with this identifier
        const tocEntry = this.findTOCEntryById(tocID.value)
        if (tocEntry === null) throw new Error('SC_INVALID_DATA')

        // a block of data has begun
        const objectDataSize = xfer.beginBlock()

        // find matching thing template
        const thingTemplate = G.TheThingFactory!.findTemplate(tocEntry.name)
        if (thingTemplate === null) {
          xfer.skip(objectDataSize)
          continue
        }

        // create new object
        const obj = G.TheThingFactory!.newObject(thingTemplate, defaultTeam)!

        // xfer the rest of the object data
        xfer.xferSnapshot(obj)
        // Ours: games that were saved with ?rust on 2027-01-01 may say a number for the next thing that somebody has already. Who came last stands first in the file.
        if (obj.getID() >= this.m_nextObjID) this.m_nextObjID = obj.getID() + 1

        // end of block of data (not necessary in a load, but looks symettrically nice)
        xfer.endBlock()

        // special case for wall pieces, need to add them to the pathfinder
        if (obj.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) G.TheAI!.pathfinder()!.addWallPiece(obj)
      }
      // Each new object goes to the head of the list, so a loaded game has its objects in the opposite order. The reference turns the list around here.
    }

    // campaign info
    xfer.xferSnapshot(G.TheCampaignManager)

    // cave system info
    xfer.xferSnapshot(G.TheCaveSystem)

    // is scoring enabled
    if (version.value >= 2) xfer.xferBool(refTo(this, 'm_isScoringEnabled'))

    // polygon triggers
    if (version.value >= 3) {
      // count the number of polygon triggers we have
      const triggerCount = ref(0)
      for (let poly = PolygonTrigger.getFirstPolygonTrigger(); poly; poly = poly.getNext()) triggerCount.value++

      // sanity count
      const sanityTriggerCount = triggerCount.value

      // xfer count
      xfer.xferUnsignedInt(triggerCount)

      //
      // since the save game loaded should have exactly the same number of polygon triggers
      // in it that we did from loading the map this is just a sanity check here
      //
      if (sanityTriggerCount !== triggerCount.value) throw new Error('SC_INVALID_DATA')

      // xfer each of the polygon triggers
      const triggerID = ref(0)
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        for (let poly = PolygonTrigger.getFirstPolygonTrigger(); poly; poly = poly.getNext()) {
          // write polygon ID
          triggerID.value = poly.getID()
          xfer.xferInt(triggerID)

          // xfer polygon data
          xfer.xferSnapshot(poly)
        }
      } else {
        // loop through all triggers
        for (let i = 0; i < triggerCount.value; ++i) {
          // read ID
          xfer.xferInt(triggerID)

          // find this polygon trigger
          const poly = PolygonTrigger.getPolygonTriggerByID(triggerID.value)

          // sanity
          if (poly === null) throw new Error('SC_INVALID_DATA')

          // xfer polygon data
          xfer.xferSnapshot(poly)
        }

        //
        // force a recalculation of the pathfinding cause some of these polygon triggers
        // are water which can move during run-time, and therefore affecting the area
        // that objects can move on. Also, map objects need recalculation. jba.
        //
        G.TheAI!.pathfinder()!.newMap()
      }
    }

    // note that version=4 is the same as version=3
    if (version.value >= 5) xfer.xferInt(refTo(this, 'm_rankLevelLimit'))

    // We need the list of buildings in process of being sold.
    if (version.value >= 6) G.TheBuildAssistant!.xferTheSellList(xfer)

    if (version.value >= 7) {
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        for (const it of [...this.m_thingTemplateBuildableOverrides.keys()].sort(byName)) {
          xfer.xferAsciiString(ref(it))
          xfer.xferUser_Ref(ref(this.m_thingTemplateBuildableOverrides.get(it)!), XferType.Enum)
        }
        xfer.xferAsciiString(ref(''))
      } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
        if (this.m_thingTemplateBuildableOverrides.size !== 0) throw new Error('SC_INVALID_DATA')

        for (;;) {
          const name = ref('')
          xfer.xferAsciiString(name)
          if (name.value === '') break
          const bs = ref(0)
          xfer.xferUser_Ref(bs, XferType.Enum)
          this.m_thingTemplateBuildableOverrides.set(name.value, bs.value as BuildableStatus)
        }
      }
    }

    if (version.value >= 8) {
      xfer.xferBool(refTo(this, 'm_showBehindBuildingMarkers'))
      xfer.xferBool(refTo(this, 'm_drawIconUI'))
      xfer.xferBool(refTo(this, 'm_showDynamicLOD'))
      xfer.xferInt(refTo(this, 'm_scriptHulkMaxLifetimeOverride'))

      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        for (const it of [...this.m_controlBarOverrides.keys()].sort(byName)) {
          const second = this.m_controlBarOverrides.get(it)
          xfer.xferAsciiString(ref(it))
          xfer.xferAsciiString(ref(second ? second.getName() : ''))
        }
        xfer.xferAsciiString(ref(''))
      } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
        if (this.m_controlBarOverrides.size !== 0) throw new Error('SC_INVALID_DATA')

        for (;;) {
          const name = ref('')
          xfer.xferAsciiString(name)
          if (name.value === '') break
          const value = ref('')
          xfer.xferAsciiString(value)
          let button: CommandButton | null = null
          if (value.value !== '') button = G.TheControlBar!.findCommandButton(value.value)
          this.m_controlBarOverrides.set(name.value, button)
        }
      }
    }

    if (version.value >= 9) xfer.xferInt(refTo(this, 'm_rankPointsToAddAtGameStart'))

    if (version.value >= 10) xfer.xferUnsignedShort(refTo(this, 'm_superweaponRestriction'))
    else if (xfer.getXferMode() === XferMode.XFER_LOAD) this.m_superweaponRestriction = 0
  }

  /** Load post process entry point */
  loadPostProcess(): void {
    G.TheVictoryConditions!.keepFallen()
    //
    // the act of loading objects can (theoretically) as a side effect create other objects,
    // our m_nextObjID that we maintain to give objects unique ID is also continually
    // climbing higher and higher due to us allocating objects during load (even though
    // those objects have their ids overwritten with data from the file.  To prevent the
    // m_nextObjID from getting un-necessarily high we will set it to the next available
    // id from the objects that are now in the world and actually in use
    //
    this.m_nextObjID = ObjectID.INVALID_ID
    for (let obj = this.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getID() >= this.m_nextObjID) this.m_nextObjID = obj.getID() + 1

    // blow away the sleepy update and normal update module lists
    this.forgetSleepyUpdates()
    let now = this.getFrame()
    if (now === 0) now = 1

    // go through all objects, examine each update module and put it on the appropriate update list
    for (let obj = this.getFirstObject(); obj; obj = obj.getNextObject()) {
      // get the update list of modules for this object
      for (const b of obj.getBehaviorModules()) {
        const u = (b.getUpdate() as UpdateModule | null)?.m_sleepy
        if (!u) continue

        // check each update module
        const when = u.friend_getNextCallFrame()
        // note that 'when' will only be zero for legacy save files.
        if (when === 0) u.friend_setNextCallFrame(now)
        this.appendSleepyUpdate(u)
      }
    }

    // re-sort the priority queue all at once now that all modules are on it
    this.remakeSleepyUpdate()
  }

  isInGameLogicUpdate(): boolean { return this.m_isInUpdate }
  setObjectIDCounter(nextObjID: ObjectID): void { this.m_nextObjID = nextObjID }
  getObjectIDCounter(): ObjectID { return this.m_nextObjID }
  setLoadingMap(loading: boolean): void {
    this.m_loadingMap = loading
    G.TheFramePacer?.forgive()
  }
  /** Whenever a map is in the process of loading. */
  isLoadingMap(): boolean { return this.m_loadingMap }
  enableScoring(score: boolean): void { this.m_isScoringEnabled = score }
  isScoringEnabled(): boolean { return this.m_isScoringEnabled }
  setShowBehindBuildingMarkers(b: boolean): void { this.m_showBehindBuildingMarkers = b }
  getShowBehindBuildingMarkers(): boolean { return this.m_showBehindBuildingMarkers }
  setDrawIconUI(b: boolean): void { this.m_drawIconUI = b }
  getDrawIconUI(): boolean { return this.m_drawIconUI }
  setShowDynamicLOD(b: boolean): void { this.m_showDynamicLOD = b }
  getShowDynamicLOD(): boolean { return this.m_showDynamicLOD }
  setHulkMaxLifetimeOverride(b: number): void { this.m_scriptHulkMaxLifetimeOverride = b }
  getHulkMaxLifetimeOverride(): number { return this.m_scriptHulkMaxLifetimeOverride }
  updateObjectsChangedTriggerAreas(): void { this.m_frameObjectsChangedTriggerAreas = this.m_frame }
  getFrameObjectsChangedTriggerAreas(): number { return this.m_frameObjectsChangedTriggerAreas }
  getRankLevelLimit(): number { return this.m_rankLevelLimit }
  setRankLevelLimit(limit: number): void {
    if (limit < 1) limit = 1
    this.m_rankLevelLimit = limit
  }
  /** We need to allow access to this, because on a restartGame, we need to restart with the settings we started with */
  getRankPointsToAddAtGameStart(): number { return this.m_rankPointsToAddAtGameStart }

  setWidth(width: number): void { this.m_width = width }
  setHeight(height: number): void { this.m_height = height }
  /** Returns the current simulation frame number */
  getFrame(): number { return this.m_frame }
  isInGame(): boolean { return !(this.m_gameMode === GAME_NONE) }
  setGameMode(mode: number): void { this.m_gameMode = mode }
  getGameMode(): number { return this.m_gameMode }
  isInSkirmishGame(): boolean { return this.m_gameMode === GAME_SKIRMISH }
  isInMultiplayerGame(): boolean { return this.m_gameMode === GAME_LAN || this.m_gameMode === GAME_INTERNET }
  isInLanGame(): boolean { return this.m_gameMode === GAME_LAN }
  isInReplayGame(): boolean { return this.m_gameMode === GAME_REPLAY }
  isInInternetGame(): boolean { return this.m_gameMode === GAME_INTERNET }
  isInShellGame(): boolean { return this.m_gameMode === GAME_SHELL }
  /** Get any optional limits on superweapons */
  getSuperweaponRestriction(): number { return this.m_superweaponRestriction }

  /** Given an ObjectID, return a pointer to the object. */
  findObjectByID(id: ObjectID): Object | null {
    if (id > ObjectID.INVALID_ID && id < this.m_objVector.length) return this.m_objVector[id]!
    return null
  }
}

export class GameLogic_ObjectTOCEntry {
  name: string = ''
  id: number = 0
}
