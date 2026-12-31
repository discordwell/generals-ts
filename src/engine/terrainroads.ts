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


// Translated to TypeScript and changed: GameClient/TerrainRoads.h and GameClient/Terrain/TerrainRoads.cpp. The parse tables and the functions of one line by a script.

import { BodyDamageType, BridgeTowerType, type FieldParse, INI, MAX_BRIDGE_BODY_FX, RGBColor, type Ref, SubsystemInterface, TheBodyDamageTypeNames, stricmp } from './all.ts'

const { BODYDAMAGETYPE_COUNT } = BodyDamageType

const names = (length: number): string[] => Array.from({ length }, () => '')
const namesOfStates = (): string[][] => Array.from({ length: BODYDAMAGETYPE_COUNT }, () => names(MAX_BRIDGE_BODY_FX))

/** Terrain road description, good for roads and bridges */
export class TerrainRoadType {
  /** entry name */
  m_name = ''
  /** true if entry is for a bridge */
  m_isBridge = false
  /** unique id */
  m_id = 0
  /** next in road list */
  m_next: TerrainRoadType | null = null

  // for parsing from INI
  static readonly m_terrainRoadFieldParseTable: readonly FieldParse<TerrainRoadType>[] = [
    ['Texture', INI.parseAsciiString, null, 'm_texture'],
    ['RoadWidth', INI.parseReal, null, 'm_roadWidth'],
    ['RoadWidthInTexture', INI.parseReal, null, 'm_roadWidthInTexture'],
    [null, null, null, 0],
  ]
  static readonly m_terrainBridgeFieldParseTable: readonly FieldParse<TerrainRoadType>[] = [
    ['BridgeScale', INI.parseReal, null, 'm_bridgeScale'],
    ['ScaffoldObjectName', INI.parseAsciiString, null, 'm_scaffoldObjectName'],
    ['ScaffoldSupportObjectName', INI.parseAsciiString, null, 'm_scaffoldSupportObjectName'],
    ['RadarColor', INI.parseRGBColor, null, 'm_radarColor'],
    ['TransitionEffectsHeight', INI.parseReal, null, 'm_transitionEffectsHeight'],
    ['NumFXPerType', INI.parseInt, null, 'm_numFXPerType'],
    ['BridgeModelName', INI.parseAsciiString, null, 'm_bridgeModelName'],
    ['Texture', INI.parseAsciiString, null, 'm_texture'],
    ['BridgeModelNameDamaged', INI.parseAsciiString, null, 'm_bridgeModelNameDamaged'],
    ['TextureDamaged', INI.parseAsciiString, null, 'm_textureDamaged'],
    ['BridgeModelNameReallyDamaged', INI.parseAsciiString, null, 'm_bridgeModelNameReallyDamaged'],
    ['TextureReallyDamaged', INI.parseAsciiString, null, 'm_textureReallyDamaged'],
    ['BridgeModelNameBroken', INI.parseAsciiString, null, 'm_bridgeModelNameBroken'],
    ['TextureBroken', INI.parseAsciiString, null, 'm_textureBroken'],
    ['TowerObjectNameFromLeft', INI.parseAsciiString, null, 'm_towerObjectName.0'],
    ['TowerObjectNameFromRight', INI.parseAsciiString, null, 'm_towerObjectName.1'],
    ['TowerObjectNameToLeft', INI.parseAsciiString, null, 'm_towerObjectName.2'],
    ['TowerObjectNameToRight', INI.parseAsciiString, null, 'm_towerObjectName.3'],
    ['DamagedToSound', INI.parseAsciiString, null, 'm_damageToSoundString.1'],
    ['RepairedToSound', INI.parseAsciiString, null, 'm_repairedToSoundString.1'],
    ['TransitionToOCL', TerrainRoadType.parseTransitionToOCL, null, 0],
    ['TransitionToFX', TerrainRoadType.parseTransitionToFX, null, 0],
    [null, null, null, 0],
  ]

  // road data
  m_roadWidth = 0
  /** width of road in the texture */
  m_roadWidthInTexture = 0

  // bridge data
  m_bridgeScale = 1
  m_scaffoldObjectName = ''
  m_scaffoldSupportObjectName = ''
  /** color for this bridge on the radar */
  m_radarColor = new RGBColor()
  m_bridgeModelName = ''
  m_texture = ''
  m_bridgeModelNameDamaged = ''
  m_textureDamaged = ''
  m_bridgeModelNameReallyDamaged = ''
  m_textureReallyDamaged = ''
  m_bridgeModelNameBroken = ''
  m_textureBroken = ''
  /** object names for the targetable towers on the bridge */
  m_towerObjectName = names(BridgeTowerType.BRIDGE_MAX_TOWERS)

  // the following strings are for repair/damage transition events, what sounds to
  // play and a collection of OCL and FX lists to play over the bridge area
  m_damageToSoundString = names(BODYDAMAGETYPE_COUNT)
  m_damageToOCLString = namesOfStates()
  m_damageToFXString = namesOfStates()
  m_repairedToSoundString = names(BODYDAMAGETYPE_COUNT)
  m_repairedToOCLString = namesOfStates()
  m_repairedToFXString = namesOfStates()
  m_transitionEffectsHeight = 0
  /** for *each* fx/ocl we will make this many of them on the bridge area */
  m_numFXPerType = 0

  destroy(): void {}

  getName(): string { return this.m_name }
  getTexture(): string { return this.m_texture }
  isBridge(): boolean { return this.m_isBridge }
  getID(): number { return this.m_id }
  getRoadWidth(): number { return this.m_roadWidth }
  getRoadWidthInTexture(): number { return this.m_roadWidthInTexture }
  getBridgeScale(): number { return this.m_bridgeScale }
  getScaffoldObjectName(): string { return this.m_scaffoldObjectName }
  getScaffoldSupportObjectName(): string { return this.m_scaffoldSupportObjectName }
  getRadarColor(): RGBColor { return this.m_radarColor.clone() }
  getBridgeModel(): string { return this.m_bridgeModelName }
  getBridgeModelNameDamaged(): string { return this.m_bridgeModelNameDamaged }
  getBridgeModelNameReallyDamaged(): string { return this.m_bridgeModelNameReallyDamaged }
  getBridgeModelNameBroken(): string { return this.m_bridgeModelNameBroken }
  getTextureDamaged(): string { return this.m_textureDamaged }
  getTextureReallyDamaged(): string { return this.m_textureReallyDamaged }
  getTextureBroken(): string { return this.m_textureBroken }
  getTowerObjectName(tower: BridgeTowerType): string { return this.m_towerObjectName[tower]! }
  getDamageToSoundString(state: BodyDamageType): string { return this.m_damageToSoundString[state]! }
  getDamageToOCLString(state: BodyDamageType, index: number): string { return this.m_damageToOCLString[state]![index]! }
  getDamageToFXString(state: BodyDamageType, index: number): string { return this.m_damageToFXString[state]![index]! }
  getRepairedToSoundString(state: BodyDamageType): string { return this.m_repairedToSoundString[state]! }
  getRepairedToOCLString(state: BodyDamageType, index: number): string { return this.m_repairedToOCLString[state]![index]! }
  getRepairedToFXString(state: BodyDamageType, index: number): string { return this.m_repairedToFXString[state]![index]! }
  getTransitionEffectsHeight(): number { return this.m_transitionEffectsHeight }
  getNumFXPerType(): number { return this.m_numFXPerType }

  // friend access methods to be used by the road collection only!
  friend_setName(name: string): void { this.m_name = name }
  friend_setTexture(texture: string): void { this.m_texture = texture }
  friend_setBridge(isBridge: boolean): void { this.m_isBridge = isBridge }
  friend_setID(id: number): void { this.m_id = id }
  friend_setNext(next: TerrainRoadType | null): void { this.m_next = next }
  friend_getNext(): TerrainRoadType | null { return this.m_next }
  friend_setRoadWidth(width: number): void { this.m_roadWidth = width }
  friend_setRoadWidthInTexture(width: number): void { this.m_roadWidthInTexture = width }
  friend_setBridgeScale(scale: number): void { this.m_bridgeScale = scale }
  friend_setScaffoldObjectName(name: string): void { this.m_scaffoldObjectName = name }
  friend_setScaffoldSupportObjectName(name: string): void { this.m_scaffoldSupportObjectName = name }
  friend_setBridgeModelName(name: string): void { this.m_bridgeModelName = name }
  friend_setBridgeModelNameDamaged(name: string): void { this.m_bridgeModelNameDamaged = name }
  friend_setBridgeModelNameReallyDamaged(name: string): void { this.m_bridgeModelNameReallyDamaged = name }
  friend_setBridgeModelNameBroken(name: string): void { this.m_bridgeModelNameBroken = name }
  friend_setTextureDamaged(texture: string): void { this.m_textureDamaged = texture }
  friend_setTextureReallyDamaged(texture: string): void { this.m_textureReallyDamaged = texture }
  friend_setTextureBroken(texture: string): void { this.m_textureBroken = texture }
  friend_setTowerObjectName(tower: BridgeTowerType, name: string): void { this.m_towerObjectName[tower] = name }
  friend_setDamageToSoundString(state: BodyDamageType, s: string): void { this.m_damageToSoundString[state] = s }
  friend_setDamageToOCLString(state: BodyDamageType, index: number, s: string): void { this.m_damageToOCLString[state]![index] = s }
  friend_setDamageToFXString(state: BodyDamageType, index: number, s: string): void { this.m_damageToFXString[state]![index] = s }
  friend_setRepairedToSoundString(state: BodyDamageType, s: string): void { this.m_repairedToSoundString[state] = s }
  friend_setRepairedToOCLString(state: BodyDamageType, index: number, s: string): void { this.m_repairedToOCLString[state]![index] = s }
  friend_setRepairedToFXString(state: BodyDamageType, index: number, s: string): void { this.m_repairedToFXString[state]![index] = s }
  friend_setTransitionEffectsHeight(height: number): void { this.m_transitionEffectsHeight = height }
  friend_setNumFXPerType(num: number): void { this.m_numFXPerType = num }

  getRoadFieldParse(): readonly FieldParse<TerrainRoadType>[] { return TerrainRoadType.m_terrainRoadFieldParseTable }
  getBridgeFieldParse(): readonly FieldParse<TerrainRoadType>[] { return TerrainRoadType.m_terrainBridgeFieldParseTable }

  /** In the form of Label = Transition:<Damage|Repair> ToState:<BODYTYPE> EffectNum:<INT> OCL:<OCL NAME> */
  static parseTransitionToOCL(ini: INI, instance: unknown, store: Ref<unknown>, userData: unknown): void {
    const theInstance = instance as TerrainRoadType

    // which transition is this
    let damageTransition: boolean
    let token = ini.getNextSubToken('Transition')
    if (stricmp(token, 'Damage') === 0) damageTransition = true
    else if (stricmp(token, 'Repair') === 0) damageTransition = false
    else throw new Error('INI_INVALID_DATA')

    // get body damage state
    token = ini.getNextSubToken('ToState')
    const state = INI.scanIndexList(token, TheBodyDamageTypeNames) as BodyDamageType

    // get effect num
    token = ini.getNextSubToken('EffectNum')
    let effectNum = INI.scanInt(token)

    // make effectNum zero based
    --effectNum

    // sanity check effect num
    if (effectNum < 0 || effectNum >= MAX_BRIDGE_BODY_FX) throw new Error('INI_INVALID_DATA')

    // read the string
    token = ini.getNextSubToken('OCL')
    if (damageTransition) theInstance.friend_setDamageToOCLString(state, effectNum, token)
    else theInstance.friend_setRepairedToOCLString(state, effectNum, token)
  }

  /** In the form of Label = Transition:<Damage|Repair> ToState:<BODYTYPE> EffectNum:<INT> FX:<FXLIST NAME> */
  static parseTransitionToFX(ini: INI, instance: unknown, store: Ref<unknown>, userData: unknown): void {
    const theInstance = instance as TerrainRoadType

    // which transition is this
    let damageTransition: boolean
    let token = ini.getNextSubToken('Transition')
    if (stricmp(token, 'Damage') === 0) damageTransition = true
    else if (stricmp(token, 'Repair') === 0) damageTransition = false
    else throw new Error('INI_INVALID_DATA')

    // get body damage state
    token = ini.getNextSubToken('ToState')
    const state = INI.scanIndexList(token, TheBodyDamageTypeNames) as BodyDamageType

    // get effect num
    token = ini.getNextSubToken('EffectNum')
    let effectNum = INI.scanInt(token)

    // make effectNum zero based
    --effectNum

    // sanity check effect num
    if (effectNum < 0 || effectNum >= MAX_BRIDGE_BODY_FX) throw new Error('INI_INVALID_DATA')

    // read the string
    token = ini.getNextSubToken('FX')
    if (damageTransition) theInstance.friend_setDamageToFXString(state, effectNum, token)
    else theInstance.friend_setRepairedToFXString(state, effectNum, token)
  }
}

/** Collection of all roads and bridges */
export class TerrainRoadCollection extends SubsystemInterface {
  /** list of available roads */
  m_roadList: TerrainRoadType | null = null
  /** list of available bridges */
  m_bridgeList: TerrainRoadType | null = null
  /** unique id counter when allocating roads/bridges */
  static m_idCounter = 0

  constructor() {
    super()
    TerrainRoadCollection.m_idCounter = 1 // MUST start this at 1.
  }

  override destroy(): void {
    let temp: TerrainRoadType | null

    // delete all roads in the list
    while (this.m_roadList) {
      // get next road
      temp = this.m_roadList.friend_getNext()

      // delete this road
      this.m_roadList.destroy()

      // set the new head of the list
      this.m_roadList = temp
    }

    // delete all bridges in the list
    while (this.m_bridgeList) {
      // get next bridge
      temp = this.m_bridgeList.friend_getNext()

      // delete this bridge
      this.m_bridgeList.destroy()

      // set the new head of the list
      this.m_bridgeList = temp
    }
    super.destroy()
  }

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  /** Find road with matching name */
  findRoad(name: string): TerrainRoadType | null {
    for (let road = this.m_roadList; road; road = this.nextRoad(road)) {
      if (road.getName() === name) return road
    }

    // not found
    return null
  }

  /** Find bridge with matching name */
  findBridge(name: string): TerrainRoadType | null {
    for (let bridge = this.m_bridgeList; bridge; bridge = this.nextBridge(bridge)) {
      if (bridge.getName() === name) return bridge
    }

    // not found
    return null
  }

  /** Search the roads AND bridge lists for the name */
  findRoadOrBridge(name: string): TerrainRoadType | null {
    const road = this.findRoad(name)

    if (road) return road
    else return this.findBridge(name)
  }

  /** Allocate a new road, set the name, and link to the road list */
  newRoad(name: string): TerrainRoadType {
    const road = new TerrainRoadType()

    // assign the name
    road.friend_setName(name)

    // assign unique id
    road.friend_setID(TerrainRoadCollection.m_idCounter++)

    // is not a bridge
    road.friend_setBridge(false)

    // set defaults from the default road
    const defaultRoad = this.findRoad('DefaultRoad')
    if (defaultRoad) {
      road.friend_setTexture(defaultRoad.getTexture())
      road.friend_setRoadWidth(defaultRoad.getRoadWidth())
      road.friend_setRoadWidthInTexture(defaultRoad.getRoadWidthInTexture())
    }

    // link to list
    road.friend_setNext(this.m_roadList)
    this.m_roadList = road

    // return the new road
    return road
  }

  /** Allocate a new bridge */
  newBridge(name: string): TerrainRoadType {
    const bridge = new TerrainRoadType()

    // assign the name
    bridge.friend_setName(name)

    // assign unique id
    bridge.friend_setID(TerrainRoadCollection.m_idCounter++)

    // is a bridge
    bridge.friend_setBridge(true)

    // set defaults from the default bridge
    const defaultBridge = this.findBridge('DefaultBridge')
    if (defaultBridge) {
      bridge.friend_setTexture(defaultBridge.getTexture())
      bridge.friend_setBridgeScale(defaultBridge.getBridgeScale())
      bridge.friend_setBridgeModelName(defaultBridge.getBridgeModel())
      bridge.friend_setBridgeModelNameDamaged(defaultBridge.getBridgeModelNameDamaged())
      bridge.friend_setBridgeModelNameReallyDamaged(defaultBridge.getBridgeModelNameReallyDamaged())
      bridge.friend_setBridgeModelNameBroken(defaultBridge.getBridgeModelNameBroken())
      bridge.friend_setTextureDamaged(defaultBridge.getTextureDamaged())
      bridge.friend_setTextureReallyDamaged(defaultBridge.getTextureReallyDamaged())
      bridge.friend_setTextureBroken(defaultBridge.getTextureBroken())

      bridge.friend_setTransitionEffectsHeight(defaultBridge.getTransitionEffectsHeight())
      bridge.friend_setNumFXPerType(defaultBridge.getNumFXPerType())
      // A fault of the original: it takes the sounds and effects from the new bridge itself, so they stay empty.
      for (let s = BodyDamageType.BODY_PRISTINE as number; s < BODYDAMAGETYPE_COUNT; s++) {
        const state = s as BodyDamageType
        bridge.friend_setDamageToSoundString(state, bridge.getDamageToSoundString(state))
        bridge.friend_setRepairedToSoundString(state, bridge.getRepairedToSoundString(state))

        for (let i = 0; i < MAX_BRIDGE_BODY_FX; i++) {
          bridge.friend_setDamageToOCLString(state, i, bridge.getDamageToOCLString(state, i))
          bridge.friend_setDamageToFXString(state, i, bridge.getDamageToOCLString(state, i))
          bridge.friend_setRepairedToOCLString(state, i, bridge.getDamageToOCLString(state, i))
          bridge.friend_setRepairedToFXString(state, i, bridge.getDamageToOCLString(state, i))
        }
      }
    }

    // link to list
    bridge.friend_setNext(this.m_bridgeList)
    this.m_bridgeList = bridge

    // return the new bridge
    return bridge
  }

  firstRoad(): TerrainRoadType | null { return this.m_roadList }
  /** Return next road in list */
  nextRoad(road: TerrainRoadType): TerrainRoadType | null { return road.friend_getNext() }

  firstBridge(): TerrainRoadType | null { return this.m_bridgeList }
  /** Return next bridge in list */
  nextBridge(bridge: TerrainRoadType): TerrainRoadType | null { return bridge.friend_getNext() }
}
