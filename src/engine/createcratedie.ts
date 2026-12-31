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

// Translated to TypeScript and changed: CreateCrateDie.cpp and CreateCrateDie.h.

import {
  Coord3D, type CrateTemplate, type DamageInfo, DieModule, DieModuleData, type FieldParse, FindPositionFlags, FindPositionOptions, G, GameLogicRandomValueReal, type INI, KINDOFMASK_NONE, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, PI, PathfindLayerEnum, PlayerType, Relationship, ScienceType, StaticNameKey, TerrainDecalType, type Thing, VeterancyLevel, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CreateCrateDie')

export class CreateCrateDieModuleData extends DieModuleData {
  m_crateNameList: string[] = []

  override destroy(): void {
    this.m_crateNameList.length = 0
    super.destroy()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  static parseCrateData(ini: INI, self: CreateCrateDieModuleData, store: unknown, userData: unknown): void {
    const crateName = ini.getNextToken()

    self.m_crateNameList.push(crateName)
  }
}

const dataFieldParse: readonly FieldParse<CreateCrateDieModuleData>[] = [
  ['CrateData', CreateCrateDieModuleData.parseCrateData, null, 0],
  [null, null, null, 0],
]

/** A chance to create a crate on death according to certain condition checks */
export class CreateCrateDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CreateCrateDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCreateCrateDieModuleData(): CreateCrateDieModuleData { return this.getModuleData() as CreateCrateDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CreateCrateDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, CreateCrateDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return

    const killer = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
    const me = this.getObject()!

    if (killer && killer.getRelationship(me) === Relationship.ALLIES) return // Nope, no crate for killing ally at all.

    for (const iter of this.getCreateCrateDieModuleData().m_crateNameList) {
      const currentCrateData = G.TheCrateSystem!.findCrateTemplate(iter)
      if (currentCrateData) {
        if (!this.testCreationChance(currentCrateData)) continue // always test this

        // Each of these three only if it is set up to test
        if (currentCrateData.m_veterancyLevel !== VeterancyLevel.LEVEL_INVALID && !this.testVeterancyLevel(currentCrateData)) continue

        if (currentCrateData.m_killedByTypeKindof.any() && !this.testKillerType(currentCrateData, killer)) continue

        if (currentCrateData.m_killerScience !== ScienceType.SCIENCE_INVALID && !this.testKillerScience(currentCrateData, killer)) continue

        const crate = this.createCrate(currentCrateData) // Make the crate
        if (crate) {
          // Design needs to set ownership of crates sometimes
          if (currentCrateData.m_isOwnedByMaker) {
            crate.setTeam(me.getControllingPlayer()!.getDefaultTeam())
          }

          if (killer) {
            // If the killer is a computer controlled player, notify that the crate exists.
            if (killer.getControllingPlayer() && killer.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
              const ai = killer.getAIUpdateInterface()
              if (ai) {
                ai.notifyCrate(crate.getID())
              }
            }
          }
        }
      }
    }
  }

  testCreationChance(currentCrateData: CrateTemplate): boolean {
    const testAgainst = currentCrateData.m_creationChance
    const testWith = GameLogicRandomValueReal(0, 1)

    return testWith < testAgainst
  }

  testVeterancyLevel(currentCrateData: CrateTemplate): boolean {
    const testAgainst = currentCrateData.m_veterancyLevel
    const testWith = this.getObject()!.getVeterancyLevel()

    return testAgainst === testWith
  }

  testKillerType(currentCrateData: CrateTemplate, killer: Object | null): boolean {
    if (killer === null) return false

    // Must match the whole group of bits set in the KilledBy description (most likely One).
    if (!killer.getTemplate()!.isKindOfMulti(currentCrateData.m_killedByTypeKindof, KINDOFMASK_NONE)) return false

    return true
  }

  testKillerScience(currentCrateData: CrateTemplate, killer: Object | null): boolean {
    if (killer === null) return false

    // killer's player must have the listed science
    const killerPlayer = killer.getControllingPlayer()

    if (killerPlayer === null) return false

    if (!killerPlayer.hasScience(currentCrateData.m_killerScience)) return false

    return true
  }

  createCrate(currentCrateData: CrateTemplate): Object | null {
    const centerPoint = this.getObject()!.getPosition()!.clone()
    const layer = this.getObject()!.getLayer()

    // CreationChance is used for the success of this block, but this block can have any number of potential actual crates
    const multipleCratePick = GameLogicRandomValueReal(0, 1)
    let multipleCrateRunningTotal = 0
    let crateName = ''

    for (const iter of currentCrateData.m_possibleCrates) {
      multipleCrateRunningTotal = fround(multipleCrateRunningTotal + iter.crateChance)
      if (multipleCrateRunningTotal > multipleCratePick) {
        // Run through the list of possibles, and if the sum of the chances is greater than my random pick,
        // then this is the correct one.  (This simulates contiguous %, or weighted distribution)
        crateName = iter.crateName
        break
      }
    }
    // At this point, I could very well have a "" for the type, if the Designer didn't make the sum of chances 1

    const crateType = G.TheThingFactory!.findTemplate(crateName)
    if (crateType === null) return null

    let spotFound = false
    const creationPoint = new Coord3D()
    const fpOptions = new FindPositionOptions()

    fpOptions.minRadius = 0
    fpOptions.maxRadius = 5
    fpOptions.relationshipObject = this.getObject()
    fpOptions.flags = FindPositionFlags.FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS // So the dead guy won't block, nor will his dead hulk.
    if (layer !== PathfindLayerEnum.LAYER_GROUND) {
      creationPoint.set(centerPoint)
      spotFound = true
    } else if (G.ThePartitionManager!.findPositionAround(centerPoint, fpOptions, creationPoint)) {
      spotFound = true
    } else {
      // If the tight ignore units scan fails, then try a great big scan so we appear on the edge
      // of the large dead thing (building rubble)
      fpOptions.minRadius = 0
      fpOptions.maxRadius = 125
      fpOptions.relationshipObject = null
      fpOptions.flags = FindPositionFlags.FPF_NONE
      if (G.ThePartitionManager!.findPositionAround(centerPoint, fpOptions, creationPoint)) {
        spotFound = true
      }
    }

    if (spotFound) {
      const newCrate = G.TheThingFactory!.newObject(crateType, null)!
      newCrate.setPosition(creationPoint)
      newCrate.setOrientation(GameLogicRandomValueReal(0, fround(2 * PI)))
      newCrate.setLayer(layer)

      const crateDrawable = newCrate.getDrawable()

      if (crateDrawable) {
        crateDrawable.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_CRATE)
        crateDrawable.setTerrainDecalSize(fround(2.5 * newCrate.getGeometryInfo().getMajorRadius()), fround(2.5 * newCrate.getGeometryInfo().getMajorRadius()))
        crateDrawable.setTerrainDecalFadeTarget(1, fround(0.03))
      }

      return newCrate
    }
    return null
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
