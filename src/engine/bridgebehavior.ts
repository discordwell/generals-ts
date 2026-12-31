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

// Translated to TypeScript and changed: BridgeBehavior.cpp and BridgeBehavior.h.

import {
  AudioEventRTS, BehaviorModuleData, BodyDamageType, type Bridge, BridgeInfo, BridgeTowerType, Coord2D, Coord3D, DamageInfo, type DamageModuleInterface, type DieModuleInterface,
  DistanceCalculationType, FXList, type FieldParse, G, GameLogicRandomValueReal, INI, INVALID_ANGLE, IS_CONDITION_WORSE, KindOfType, MAX_BRIDGE_BODY_FX, type Module, type ModuleData,
  ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectCreationList, ObjectID, PathfindLayerEnum, PointInsideArea2D_Coord3D_Coord3D_Int, type Ref,
  StaticNameKey, type TerrainRoadType, type Thing, UpdateModule, type UpdateModuleInterface, UpdateSleepTime, type Xfer, XferMode, compareNoCase, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('BridgeBehavior')

const { BODY_PRISTINE, BODY_RUBBLE, BODYDAMAGETYPE_COUNT } = BodyDamageType
const { BRIDGE_MAX_TOWERS } = BridgeTowerType

export class TimeAndLocationInfo {
  /** how long to wait to execute this */
  delay: number = 0
  /** which bone to execute at */
  boneName: string = ''
}

export class BridgeFXInfo {
  fx: FXList | null = null
  timeAndLocationInfo: TimeAndLocationInfo = new TimeAndLocationInfo()
}

export class BridgeOCLInfo {
  ocl: ObjectCreationList | null = null
  timeAndLocationInfo: TimeAndLocationInfo = new TimeAndLocationInfo()
}

export abstract class BridgeBehaviorInterface {
  abstract setTower(towerType: BridgeTowerType, tower: Object | null): void
  abstract getTowerID(towerType: BridgeTowerType): ObjectID
}

export class BridgeBehaviorModuleData extends BehaviorModuleData {
  m_lateralScaffoldSpeed: number = 1
  m_verticalScaffoldSpeed: number = 1
  /** list of FX lists to execute */
  m_fx: BridgeFXInfo[] = []
  /** list of OCL to execute */
  m_ocl: BridgeOCLInfo[] = []

  override destroy(): void {
    this.m_fx.length = 0
    this.m_ocl.length = 0
    super.destroy()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  static parseFX(ini: INI, instance: unknown, store: Ref<BridgeFXInfo[]>, _userData: unknown): void {
    // create item we will read into and push on list
    const item = new BridgeFXInfo()

    // get list to store at
    const bridgeFXList = store.value

    // fx list label
    const token = ini.getNextToken(ini.getSepsColon())
    if (compareNoCase(token, 'FX') !== 0) throw new Error(`INI_INVALID_DATA: Expected 'FX' token, found '${token}'`)

    // fx list name and store as pointer
    INI.parseFXList(ini, instance, refTo(item, 'fx'), null)

    // parse the timing and location info
    parseTimeAndLocationInfo(ini, instance, item.timeAndLocationInfo)

    // put on list
    bridgeFXList.push(item)
  }

  static parseOCL(ini: INI, instance: unknown, store: Ref<BridgeOCLInfo[]>, _userData: unknown): void {
    // create item we will read into and push on list
    const item = new BridgeOCLInfo()

    // get list to store at
    const bridgeOCLList = store.value

    // ocl list label
    const token = ini.getNextToken(ini.getSepsColon())
    if (compareNoCase(token, 'OCL') !== 0) throw new Error(`INI_INVALID_DATA: Expected 'OCL' token, found '${token}'`)

    // ocl list name and store as pointer
    INI.parseObjectCreationList(ini, instance, refTo(item, 'ocl'), null)

    // parse the timing and location info
    parseTimeAndLocationInfo(ini, instance, item.timeAndLocationInfo)

    // put on list
    bridgeOCLList.push(item)
  }
}

const dataFieldParse: readonly FieldParse<BridgeBehaviorModuleData>[] = [
  ['LateralScaffoldSpeed', INI.parseVelocityReal, null, 'm_lateralScaffoldSpeed'],
  ['VerticalScaffoldSpeed', INI.parseVelocityReal, null, 'm_verticalScaffoldSpeed'],
  ['BridgeDieFX', BridgeBehaviorModuleData.parseFX, null, 'm_fx'],
  ['BridgeDieOCL', BridgeBehaviorModuleData.parseOCL, null, 'm_ocl'],
  [null, null, null, 0],
]

/** Parse time and location info in the form of: Delay:#### <Bone:BoneName> */
function parseTimeAndLocationInfo(ini: INI, instance: unknown, timeAndLocationInfo: TimeAndLocationInfo): void {
  // delay label
  let token: string | null = ini.getNextToken(ini.getSepsColon())
  if (compareNoCase(token, 'Delay') !== 0) throw new Error(`INI_INVALID_DATA: Expected 'Delay' token, found '${token}'`)

  // delay value
  INI.parseDurationUnsignedInt(ini, instance, refTo(timeAndLocationInfo, 'delay'), null)

  // get optional bone label
  token = ini.getNextTokenOrNull(ini.getSepsColon())
  if (token !== null) {
    // token must be a label for bone location
    if (compareNoCase(token, 'Bone') !== 0) throw new Error(`INI_INVALID_DATA: Expected 'Bone' token, found '${token}'`)

    // read bone name and store
    timeAndLocationInfo.boneName = ini.getNextAsciiString()
  }
}

/** Of getRandomSurfacePosition */
const v1 = new Coord3D()
const v2 = new Coord3D()

/** One for each state of damage, and in each as many as a bridge has of its kind. */
const fxTable = <T>(): (T | null)[][] => Array.from({ length: BODYDAMAGETYPE_COUNT }, () => Array.from({ length: MAX_BRIDGE_BODY_FX }, () => null))

/** Behavior module for bridges */
export class BridgeBehavior extends UpdateModule implements BridgeBehaviorInterface, DamageModuleInterface, DieModuleInterface {
  /** the towers that are a part of us */
  m_towerID: ObjectID[] = Array.from({ length: BRIDGE_MAX_TOWERS }, () => ObjectID.INVALID_ID)

  // got damaged fx stuff
  m_damageToOCL: (ObjectCreationList | null)[][] = fxTable()
  m_damageToFX: (FXList | null)[][] = fxTable()
  m_damageToSound: AudioEventRTS[] = Array.from({ length: BODYDAMAGETYPE_COUNT }, () => new AudioEventRTS())

  // got repaired fx stuff
  m_repairToOCL: (ObjectCreationList | null)[][] = fxTable()
  m_repairToFX: (FXList | null)[][] = fxTable()
  m_repairToSound: AudioEventRTS[] = Array.from({ length: BODYDAMAGETYPE_COUNT }, () => new AudioEventRTS())

  /** FALSE until we've loaded our fx pointers and sounds */
  m_fxResolved: boolean = false

  /** TRUE when we have repair scaffolding visible */
  m_scaffoldPresent: boolean = false
  /** list of scaffold object IDs */
  m_scaffoldObjectIDList: ObjectID[] = []

  /** frame we died on */
  m_deathFrame: number = 0

  override destroy(): void {
    //
    // destroy our four towers if they are still present in the world (they wouldn't be if we
    // are resetting the engine, and those towers were earlier in the destruction list than
    // we were)
    //
    for (let i = 0; i < BRIDGE_MAX_TOWERS; ++i) {
      // get the tower and destroy
      const tower = G.TheGameLogic!.findObjectByID(this.getTowerID(i as BridgeTowerType))
      if (tower) G.TheGameLogic!.destroyObject(tower)
    }
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BridgeBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getBridgeBehaviorModuleData(): BridgeBehaviorModuleData { return this.getModuleData() as BridgeBehaviorModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BridgeBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, BridgeBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number {
    return ModuleInterfaceType.MODULEINTERFACE_DAMAGE | ModuleInterfaceType.MODULEINTERFACE_DIE | ModuleInterfaceType.MODULEINTERFACE_UPDATE
  }
  override getBridgeBehaviorInterface(): BridgeBehaviorInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }
  override getUpdate(): UpdateModuleInterface | null { return this }

  /** Get bridge behavior interface */
  static getBridgeBehaviorInterfaceFromObject(obj: Object | null): BridgeBehaviorInterface | null {
    // sanity
    if (obj === null) return null

    for (const bmi of obj.getBehaviorModules()) {
      const bbi = bmi.getBridgeBehaviorInterface()
      if (bbi) return bbi
    }

    // interface not found
    return null
  }

  override onDelete(): void {
    // clear the list of scaffold objects
    this.m_scaffoldObjectIDList.length = 0
  }

  resolveFX(): void {
    const us = this.getObject()!
    const bridge = G.TheTerrainLogic!.findBridgeAt(us.getPosition())

    // sanity
    if (bridge === null) return

    // get the bridge template name
    const bridgeTemplateName = bridge.getBridgeTemplateName()

    // find the bridge template
    const bridgeTemplate = G.TheTerrainRoads!.findBridge(bridgeTemplateName)

    // sanity
    if (bridgeTemplate === null) return

    let name: string
    for (let state: number = BODY_PRISTINE; state < BODYDAMAGETYPE_COUNT; ++state) {
      const bodyState = state as BodyDamageType

      // initialize the fx and ocl lists
      for (let i = 0; i < MAX_BRIDGE_BODY_FX; ++i) {
        name = bridgeTemplate.getDamageToOCLString(bodyState, i)
        this.m_damageToOCL[bodyState]![i] = G.TheObjectCreationListStore!.findObjectCreationList(name)

        name = bridgeTemplate.getDamageToFXString(bodyState, i)
        this.m_damageToFX[bodyState]![i] = G.TheFXListStore!.findFXList(name)

        name = bridgeTemplate.getRepairedToOCLString(bodyState, i)
        this.m_repairToOCL[bodyState]![i] = G.TheObjectCreationListStore!.findObjectCreationList(name)

        name = bridgeTemplate.getRepairedToFXString(bodyState, i)
        this.m_repairToFX[bodyState]![i] = G.TheFXListStore!.findFXList(name)
      }

      // audio sounds
      name = bridgeTemplate.getDamageToSoundString(bodyState)
      this.m_damageToSound[bodyState]!.setEventName(name)
      this.m_damageToSound[bodyState]!.setObjectID(us.getID())

      name = bridgeTemplate.getRepairedToSoundString(bodyState)
      this.m_repairToSound[bodyState]!.setEventName(name)
      this.m_repairToSound[bodyState]!.setObjectID(us.getID())
    }

    // fx are now "resolved"
    this.m_fxResolved = true
  }

  /** connect tower to us */
  setTower(towerType: BridgeTowerType, tower: Object | null): void {
    // sanity
    if (towerType < 0 || towerType >= BRIDGE_MAX_TOWERS) return

    // store it
    if (tower) this.m_towerID[towerType] = tower.getID()
    else this.m_towerID[towerType] = ObjectID.INVALID_ID
  }

  /** retrieve one of our towers */
  getTowerID(towerType: BridgeTowerType): ObjectID {
    // sanity
    if (towerType < 0 || towerType >= BRIDGE_MAX_TOWERS) return ObjectID.INVALID_ID

    // return the stored ID
    return this.m_towerID[towerType]!
  }

  onDamage(damageInfo: DamageInfo | null): void {
    // the same percentage of damage goes to the bridge and the towers
    const body = this.getObject()!.getBodyModule()!
    const damagePercentage = fround(damageInfo!.in.m_amount / body.getMaxHealth())

    //
    // if the damage didn't come from a bridge tower, then we must propagate this damage
    // to all our towers
    //
    const source = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
    if (source === null || source.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) === false) {
      for (let i = 0; i < BRIDGE_MAX_TOWERS; i++) {
        const tower = G.TheGameLogic!.findObjectByID(this.getTowerID(i as BridgeTowerType))
        if (tower) {
          const towerBody = tower.getBodyModule()!
          const towerDamage = new DamageInfo()

          towerDamage.in.m_amount = fround(damagePercentage * towerBody.getMaxHealth())
          towerDamage.in.m_sourceID = this.getObject()!.getID() // we're now the source
          towerDamage.in.m_damageType = damageInfo!.in.m_damageType
          towerDamage.in.m_deathType = damageInfo!.in.m_deathType
          tower.attemptDamage(towerDamage)
        }
      }
    }
  }

  onHealing(damageInfo: DamageInfo | null): void {
    // the same percentage of healing goes to the bridge and the towers
    const body = this.getObject()!.getBodyModule()!
    const healingPercentage = fround(damageInfo!.in.m_amount / body.getMaxHealth())

    //
    // if the healing didn't come from a bridge tower, then we must propagate this healing
    // to all our towers
    //
    const source = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
    if (source === null || source.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) === false) {
      for (let i = 0; i < BRIDGE_MAX_TOWERS; i++) {
        const tower = G.TheGameLogic!.findObjectByID(this.getTowerID(i as BridgeTowerType))
        if (tower) {
          const towerBody = tower.getBodyModule()!
          tower.attemptHealing(fround(healingPercentage * towerBody.getMaxHealth()), this.getObject())
        }
      }
    }
  }

  /** Pick a random surface spot on the bridge surface */
  getRandomSurfacePosition(bridgeTemplate: TerrainRoadType | null, bridgeInfo: BridgeInfo | null, pos: Coord3D | null): void {
    // sanity
    if (bridgeInfo === null || pos === null) return

    //
    // pick the spot by finding vectors along the edge of the bridge region, scaling
    // them and then adding them together
    //
    let scale: number

    v1.x = fround(bridgeInfo.toLeft.x - bridgeInfo.fromLeft.x)
    v1.y = fround(bridgeInfo.toLeft.y - bridgeInfo.fromLeft.y)
    v1.z = fround(bridgeInfo.toLeft.z - bridgeInfo.fromLeft.z)
    scale = GameLogicRandomValueReal(0, 1)
    v1.x = fround(v1.x * scale)
    v1.y = fround(v1.y * scale)
    v1.z = fround(v1.z * scale)

    v2.x = fround(bridgeInfo.fromRight.x - bridgeInfo.fromLeft.x)
    v2.y = fround(bridgeInfo.fromRight.y - bridgeInfo.fromLeft.y)
    v2.z = fround(bridgeInfo.fromRight.z - bridgeInfo.fromLeft.z)
    scale = GameLogicRandomValueReal(0, 1)
    v2.x = fround(v2.x * scale)
    v2.y = fround(v2.y * scale)
    v2.z = fround(v2.z * scale)

    // set the position
    pos.x = fround(fround(v1.x + v2.x) + bridgeInfo.fromLeft.x)
    pos.y = fround(fround(v1.y + v2.y) + bridgeInfo.fromLeft.y)
    pos.z = fround(fround(v1.z + v2.z) + bridgeInfo.fromLeft.z)

    //
    // we now have a position picked, the last thing to do is add in an additional
    // Z component so that effects can be created in a "cube" area on and above the bridge
    //
    pos.z = fround(pos.z + GameLogicRandomValueReal(0, bridgeTemplate!.getTransitionEffectsHeight()))
  }

  doAreaEffects(bridgeTemplate: TerrainRoadType | null, bridge: Bridge | null, ocl: ObjectCreationList | null, fx: FXList | null): void {
    // sanity
    if (bridge === null) return

    // if no effects, don't bother
    if (ocl === null && fx === null) return

    // get bridge info
    const bridgeInfo = bridge.peekBridgeInfo()

    // play effects in the bridge area
    const maxEffects = bridgeTemplate!.getNumFXPerType()
    const pos = new Coord3D()
    for (let i = 0; i < maxEffects; ++i) {
      // pick spot in the bridge area and do FX
      if (fx) {
        this.getRandomSurfacePosition(bridgeTemplate, bridgeInfo, pos)
        FXList.doFXPos(fx, pos)
      }

      // pick spot in the bridge area and do OCL
      if (ocl) {
        this.getRandomSurfacePosition(bridgeTemplate, bridgeInfo, pos)
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), pos, null, INVALID_ANGLE)
      }
    }
  }

  onBodyDamageStateChange(_damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    //
    // check for coming back from the dead, if our new state is not the rubble state, we can't
    // possibly be dead
    //
    if (newState !== BODY_RUBBLE) this.m_deathFrame = 0

    // first resolve any fx stuff if we need to
    if (this.m_fxResolved === false) this.resolveFX()

    // sanity
    if (this.m_fxResolved === false) return

    const us = this.getObject()!
    const bridge = G.TheTerrainLogic!.findBridgeAt(us.getPosition())

    // sanity
    if (bridge === null) return

    // get the bridge template name
    const bridgeTemplateName = bridge.getBridgeTemplateName()

    // find the bridge template
    const bridgeTemplate = G.TheTerrainRoads!.findBridge(bridgeTemplateName)

    //
    // given the old state and the new state, did we get worse (damaged) or did
    // we get better (repaired)?
    //
    const gotRepaired = IS_CONDITION_WORSE(oldState, newState)

    if (gotRepaired) {
      // play the sound
      G.TheAudio!.addAudioEvent(this.m_repairToSound[newState]!)

      for (let i = 0; i < MAX_BRIDGE_BODY_FX; i++) this.doAreaEffects(bridgeTemplate, bridge, this.m_repairToOCL[newState]![i]!, this.m_repairToFX[newState]![i]!)
    } else {
      // play the sound
      G.TheAudio!.addAudioEvent(this.m_damageToSound[newState]!)

      for (let i = 0; i < MAX_BRIDGE_BODY_FX; i++) this.doAreaEffects(bridgeTemplate, bridge, this.m_damageToOCL[newState]![i]!, this.m_damageToFX[newState]![i]!)
    }

    // update bridge damage states
    ///@todo this should be re-written, there no need for this looping bridge examination
    G.TheTerrainLogic!.updateBridgeDamageStates()

    //
    // for the local player, if this bridge has switched from rubble, to usable, or from
    // usable to rubble, we should reflect the change on the radar.  note that we
    // request that the radar queue a refresh sometime in the future because it keeps
    // track of how often we makes requests to do a refresh and doesn't do them too
    // often because it's expensive to refresh the terrain
    //
    if (oldState === BODY_RUBBLE || newState === BODY_RUBBLE) G.TheRadar!.queueTerrainRefresh()
  }

  override update(): UpdateSleepTime {
    // if we're dead, we need to possibly throw off some effects
    if (this.m_deathFrame !== 0) {
      let boneName: string

      // get object
      const us = this.getObject()!

      // get module data
      const modData = this.getBridgeBehaviorModuleData()

      // get bridge information
      const bridge = G.TheTerrainLogic!.findBridgeAt(us.getPosition())
      let bridgeInfo: BridgeInfo | null = null
      let bridgeTemplate: TerrainRoadType | null = null
      if (bridge) {
        // get bridge info
        bridgeInfo = bridge.peekBridgeInfo()

        // get the bridge template info
        const bridgeTemplateName = bridge.getBridgeTemplateName()
        bridgeTemplate = G.TheTerrainRoads!.findBridge(bridgeTemplateName)
      }

      // how much time has passed between now and our destruction frame
      const deathTime = (G.TheGameLogic!.getFrame() - this.m_deathFrame) >>> 0

      // see if there are any fx visuals we need to execute
      for (const fxIt of modData.m_fx) {
        //
        // we'll launch an fx list if our death time is equal to exactly the delay
        // we're waiting for to launch the list
        //
        if (deathTime === fxIt.timeAndLocationInfo.delay) {
          const pos = new Coord3D()

          //
          // if a bone name is present, we'll use the bone position, otherwise we'll pick a
          // spot somewhere on the bridge surface
          //
          boneName = fxIt.timeAndLocationInfo.boneName
          if (boneName !== '') us.getSingleLogicalBonePosition(boneName, pos, null)
          else if (bridge && bridgeTemplate && bridgeInfo) this.getRandomSurfacePosition(bridgeTemplate, bridgeInfo, pos) // we have valid Terrain data for the bridge
          else pos.set(this.getObject()!.getPosition()!)

          // launch the fx list
          FXList.doFXPos(fxIt.fx, pos)
        }
      }

      // see if there are any ocl visuals we need to execute
      for (const oclIt of modData.m_ocl) {
        //
        // we'll launch an ocl list if our death time is equal to exactly the delay
        // we're waiting for to launch the list
        //
        if (deathTime === oclIt.timeAndLocationInfo.delay) {
          const pos = new Coord3D()

          //
          // if a bone name is present, we'll use the bone position, otherwise we'll pick a
          // spot somewhere on the bridge surface
          //
          boneName = oclIt.timeAndLocationInfo.boneName
          if (boneName !== '') {
            //
            // special case for creating an OCL for using the bridge object parent center location
            // why do we have this ... well, apparently the OCL ignores the obj parameter
            // passed in if you give it a position parameter, and we need it to pay attention
            // to that object parameter so the OCL stuff can inherit the LIKE_EXISTING
            // properties from its parent
            //
            if (boneName === 'ParentObject') {
              // launch the effects just using the parent object for location info
              ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(oclIt.ocl, us, null)
            } else {
              // get bone position
              us.getSingleLogicalBonePosition(boneName, pos, null)

              // launch the ocl list
              ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(oclIt.ocl, us, pos, null, INVALID_ANGLE)
            }
          } else {
            // get random place on bridge
            if (bridge && bridgeTemplate && bridgeInfo) this.getRandomSurfacePosition(bridgeTemplate, bridgeInfo, pos) // we have valid Terrain data for the bridge
            else pos.set(this.getObject()!.getPosition()!)

            // launch the ocl list
            ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(oclIt.ocl, us, pos, null, INVALID_ANGLE)
          }
        }
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onDie(_damageInfo: DamageInfo | null): void {
    // kill the towers associated with us
    for (let i = 0; i < BRIDGE_MAX_TOWERS; ++i) {
      const tower = G.TheGameLogic!.findObjectByID(this.getTowerID(i as BridgeTowerType))
      if (tower) tower.kill()
    }

    // we need to handle anything that was on top of us now that we've been destroyed
    this.handleObjectsOnBridgeOnDie()

    // we have now died, record the death frame
    this.m_deathFrame = G.TheGameLogic!.getFrame()
  }

  handleObjectsOnBridgeOnDie(): void {
    const bridge = this.getObject()!
    const bridgePos = bridge.getPosition()!

    const terrainBridge = G.TheTerrainLogic!.findBridgeAt(this.getObject()!.getPosition())
    if (terrainBridge) {
      const bridgeLayer = terrainBridge.getLayer()

      // get the bridge info
      const bridgeInfo = new BridgeInfo()
      terrainBridge.getBridgeInfo(bridgeInfo)

      // setup a polygon area using the bridge extents
      const bridgePolygon = [bridgeInfo.fromLeft.clone(), bridgeInfo.fromRight.clone(), bridgeInfo.toRight.clone(), bridgeInfo.toLeft.clone()]

      //
      // find the lowest Z point of the bridge area ... we will use this to figure out if
      // objects in the bridge area are "on top" of the bridge
      //
      let lowBridgeZ = bridgePolygon[0]!.z
      for (let i = 0; i < 4; ++i) if (bridgePolygon[i]!.z < lowBridgeZ) lowBridgeZ = bridgePolygon[i]!.z

      //
      // given the polygon area, how big is the radius that we need to scan in the world
      // to cover from the center of the bridge (the bridge object position) to the edge
      // of the bridge
      //
      const v = new Coord2D()
      v.x = fround(bridgeInfo.toLeft.x - bridgePos.x)
      v.y = fround(bridgeInfo.toLeft.y - bridgePos.y)
      const radius = v.length()

      // scan the objects in the radius
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(bridgePos, radius, DistanceCalculationType.FROM_CENTER_2D)!
      for (let other = iter.first(); other; other = iter.next()) {
        // ignore some kind of objects
        if (other.isKindOf(KindOfType.KINDOF_BRIDGE) || other.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) continue

        // ignore airborne objects
        if (other.isAboveTerrain()) continue

        // ignore objects that were not actually on the bridge
        if (other.getPosition()!.z < lowBridgeZ) continue

        // ignore objects that are not inside the bridge polygon
        if (PointInsideArea2D_Coord3D_Coord3D_Int(other.getPosition(), bridgePolygon, 4) === false) continue

        // if object not on same layer as bridge do nothing
        if (bridgeLayer !== other.getLayer()) continue

        if (other.getLayer() === bridgeLayer) other.setLayer(PathfindLayerEnum.LAYER_GROUND)

        // if they have physics, let 'em fall, otherwise just kill 'em
        const physics = other.getPhysics()
        if (physics) physics.setAllowToFall(true)
        else other.kill()
      }
      iter.destroy()
    }
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const us = this.getObject()!

    const currentVersion = 1
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // set us as the bridge object in the bridge info
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      const bridge = G.TheTerrainLogic!.findBridgeAt(us.getPosition())!

      // set new object ID in bridge info to us
      bridge.setBridgeObjectID(us.getID())
    }

    // xfer the tower object ids
    for (let i = 0; i < BRIDGE_MAX_TOWERS; ++i) xfer!.xferObjectID(refTo(this.m_towerID, i))

    // set the tower object ids in the bridge info
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      const bridge = G.TheTerrainLogic!.findBridgeAt(us.getPosition())!

      for (let i = 0; i < BRIDGE_MAX_TOWERS; ++i) bridge.setTowerObjectID(this.m_towerID[i]!, i as BridgeTowerType)
    }

    // scaffold present flag
    xfer!.xferBool(refTo(this, 'm_scaffoldPresent'))

    // scaffold object id list
    const scaffoldObjectCount = ref(this.m_scaffoldObjectIDList.length & 0xffff)
    xfer!.xferUnsignedShort(scaffoldObjectCount)
    const scaffoldObjectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // write out all object IDs
      for (const it of this.m_scaffoldObjectIDList) {
        scaffoldObjectID.value = it
        xfer!.xferObjectID(scaffoldObjectID)
      }
    } else {
      // read all object IDs
      for (let i = 0; i < scaffoldObjectCount.value; ++i) {
        // read id
        xfer!.xferObjectID(scaffoldObjectID)

        // put on list
        this.m_scaffoldObjectIDList.push(scaffoldObjectID.value)
      }
    }

    // death frame
    xfer!.xferUnsignedInt(refTo(this, 'm_deathFrame'))
  }
}
