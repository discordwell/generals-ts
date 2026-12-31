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

// Translated to TypeScript and changed: OCLSpecialPower.cpp and OCLSpecialPower.h.

import {
  Coord3D, type FieldParse, FindPositionFlags, FindPositionOptions, G, INI, INVALID_ANGLE, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectCreationList,
  OCLCreateLocType, type Ref, ScienceType, SpecialPowerModule, SpecialPowerModuleData, StaticNameKey, TheOCLCreateLocTypeNames, type Thing, type ThingTemplate, type Xfer, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const CREATE_ABOVE_LOCATION_HEIGHT = 300
const MAX_ADJUST_RADIUS = 500

const nk = new StaticNameKey('OCLSpecialPower')

function parseOCLUpgradePair(ini: INI, instance: unknown, store: Ref<OCLSpecialPowerModuleData_Upgrades[]>, userData: unknown): void {
  const up = new OCLSpecialPowerModuleData_Upgrades()

  INI.parseScience(ini, null, refTo(up, 'm_science'), null)
  INI.parseObjectCreationList(ini, null, refTo(up, 'm_ocl'), null)

  store.value.push(up)
}

const dataFieldParse: readonly FieldParse<OCLSpecialPowerModuleData>[] = [
  ['UpgradeOCL', parseOCLUpgradePair, null, 'm_upgradeOCL'],
  ['OCL', INI.parseObjectCreationList, null, 'm_defaultOCL'],
  ['CreateLocation', INI.parseIndexList, TheOCLCreateLocTypeNames, 'm_createLoc'],
  ['ReferenceObject', INI.parseAsciiString, null, 'm_referenceThingName'],
  ['OCLAdjustPositionToPassable', INI.parseBool, null, 'm_isOCLAdjustPositionToPassable'],
  [null, null, null, 0],
]

export class OCLSpecialPowerModuleData extends SpecialPowerModuleData {
  m_upgradeOCL: OCLSpecialPowerModuleData_Upgrades[] = []
  m_defaultOCL: ObjectCreationList | null = null
  m_createLoc: OCLCreateLocType = OCLCreateLocType.CREATE_AT_EDGE_NEAR_SOURCE
  /** Adjust target to nearest Passable cell */
  m_isOCLAdjustPositionToPassable: boolean = false
  /** We need to know what the final product is going to be for script placement calculations for construction sites like the sneak attack. */
  m_referenceThingName: string = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class OCLSpecialPowerModuleData_Upgrades {
  m_science: ScienceType = ScienceType.SCIENCE_INVALID
  m_ocl: ObjectCreationList | null = null
}

/** Special powers that are driven by object creation lists */
export class OCLSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new OCLSpecialPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getOCLSpecialPowerModuleData(): OCLSpecialPowerModuleData { return this.getModuleData() as OCLSpecialPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new OCLSpecialPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, OCLSpecialPowerModuleData.buildFieldParse)
    return data
  }

  findOCL(): ObjectCreationList | null {
    const d = this.getOCLSpecialPowerModuleData()
    const controller = this.getObject()!.getControllingPlayer()
    if (controller !== null) {
      for (const it of d.m_upgradeOCL) {
        if (controller.hasScience(it.m_science)) return it.m_ocl
      }
    }
    return d.m_defaultOCL
  }

  /** Execute the power */
  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // sanity
    if (loc === null) return

    // get the module data
    const modData = this.getOCLSpecialPowerModuleData()

    const targetCoord = loc.clone()

    if (modData.m_isOCLAdjustPositionToPassable) {
      const fpOptions = new FindPositionOptions()
      fpOptions.flags = FindPositionFlags.FPF_CLEAR_CELLS_ONLY
      fpOptions.maxRadius = MAX_ADJUST_RADIUS
      // if findPosition() fails, then don't monkey with target Coord!
      if (!G.ThePartitionManager!.findPositionAround(targetCoord, fpOptions, targetCoord)) targetCoord.set(loc)
    }

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtLocation(targetCoord, angle, commandOptions)

    // MissileLauncherBuildingUpdate refuses a launch before its first update with this frame. Electronic Arts' code crashes there.
    if (this.m_availableOnFrame === 0xffffffff) return

    const ocl = this.findOCL()

    // at what point will the "deliverer" come in
    const creationCoord = new Coord3D()
    switch (modData.m_createLoc) {
      case OCLCreateLocType.CREATE_AT_EDGE_NEAR_SOURCE:
        creationCoord.set(G.TheTerrainLogic!.findClosestEdgePoint(this.getObject()!.getPosition()))
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), creationCoord, targetCoord, angle)
        break
      case OCLCreateLocType.CREATE_AT_EDGE_NEAR_TARGET:
        creationCoord.set(G.TheTerrainLogic!.findClosestEdgePoint(targetCoord))
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), creationCoord, targetCoord, angle)
        break
      case OCLCreateLocType.CREATE_AT_EDGE_FARTHEST_FROM_TARGET:
        creationCoord.set(G.TheTerrainLogic!.findFarthestEdgePoint(targetCoord))
        creationCoord.z = fround(creationCoord.z + CREATE_ABOVE_LOCATION_HEIGHT)
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), creationCoord, targetCoord, angle)
        break
      case OCLCreateLocType.CREATE_AT_LOCATION:
        // this is the case where the special power stuff originates at the location of the mouse click
        creationCoord.set(targetCoord)
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), creationCoord, targetCoord, angle)
        break
      case OCLCreateLocType.USE_OWNER_OBJECT:
        creationCoord.set(targetCoord)
        if (RTS.GENERALS) {
          ObjectCreationList.create(ocl, this.getObject(), creationCoord, targetCoord, false)
          break
        }
        // The C++ writes `angle, false` and means createOwner, but its compiler takes the function with the angle, and false for lifetimeFrames.
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), creationCoord, targetCoord, angle, 0)
        break
      case OCLCreateLocType.CREATE_ABOVE_LOCATION:
        // this is the case where the special power stuff originates above the location of the mouse click
        creationCoord.set(targetCoord)
        creationCoord.z = fround(creationCoord.z + CREATE_ABOVE_LOCATION_HEIGHT)
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), creationCoord, targetCoord, angle)
        break
    }
  }

  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // convert to a location
    if (!obj) return
    this.doSpecialPowerAtLocation(obj.getPosition(), INVALID_ANGLE, commandOptions)
  }

  override doSpecialPower(commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    const creationCoord = new Coord3D()
    creationCoord.set(this.getObject()!.getPosition()!)

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtLocation(creationCoord, INVALID_ANGLE, commandOptions)

    // As in doSpecialPowerAtLocation.
    if (this.m_availableOnFrame === 0xffffffff) return

    const ocl = this.findOCL()
    ObjectCreationList.create(ocl, this.getObject(), creationCoord, creationCoord, false)
  }

  /** If the special power launches a construction site, we need to know the final product for placement purposes. */
  override getReferenceThingTemplate(): ThingTemplate | null {
    return G.TheThingFactory!.findTemplate(this.getOCLSpecialPowerModuleData().m_referenceThingName)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
