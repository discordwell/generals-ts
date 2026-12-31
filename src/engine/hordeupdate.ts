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

// Translated to TypeScript and changed: HordeUpdate.cpp and HordeUpdate.h.

import {
  DistanceCalculationType, type FieldParse, G, GameLogicRandomValue, HordeActionType, INI, KINDOFMASK_NONE, KindOfMaskType, KindOfType, LOGICFRAMES_PER_SECOND, type Module, ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, PartitionFilter, Relationship, type SimpleObjectIterator, StaticNameKey, TerrainDecalType, TheHordeActionTypeNames, type Thing, UPDATE_SLEEP, UpdateModule, UpdateSleepTime,
  WeaponBonusConditionType, type Xfer, ref, refTo, sqr, untranslated,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('HordeUpdate')

const { TERRAIN_DECAL_HORDE, TERRAIN_DECAL_HORDE_VEHICLE, TERRAIN_DECAL_HORDE_WITH_FANATICISM_UPGRADE, TERRAIN_DECAL_HORDE_WITH_NATIONALISM_UPGRADE, TERRAIN_DECAL_NONE } = TerrainDecalType
const { WEAPONBONUSCONDITION_FANATICISM, WEAPONBONUSCONDITION_NATIONALISM } = WeaponBonusConditionType

function getHUI(obj: Object): HordeUpdateInterface | null {
  for (const u of obj.getBehaviorModules()) {
    const hui = u.getHordeUpdateInterface()
    if (hui) return hui
  }
  return null
}

class PartitionFilterHordeMember extends PartitionFilter {
  m_obj: Object
  m_data: HordeUpdateModuleData

  constructor(obj: Object, data: HordeUpdateModuleData) {
    super()
    this.m_obj = obj
    this.m_data = data
  }

  override allow(objOther: Object): boolean {
    // must be exact same type as us (well, maybe)
    if (this.m_data.m_exactMatch && this.m_obj.getTemplate() !== objOther.getTemplate()) return false

    // can only horde with other horde-able things
    const hui = getHUI(objOther)
    if (!hui) return false

    // must match the kindof flags (if any)
    if (!objOther.isKindOfMulti(this.m_data.m_kindof, KINDOFMASK_NONE)) return false

    // must be our ally (well, maybe)
    if (this.m_data.m_alliesOnly && this.m_obj.getRelationship(objOther) !== Relationship.ALLIES) return false

    // doh
    if (this.m_obj.isOffMap() !== objOther.isOffMap()) return false

    // guess it's horde-worthy!
    return true
  }
}

const DEFAULT_UPDATE_RATE = LOGICFRAMES_PER_SECOND

const dataFieldParse: readonly FieldParse<HordeUpdateModuleData>[] = [
  ['UpdateRate', INI.parseDurationUnsignedInt, null, 'm_updateRate'],
  ['KindOf', KindOfMaskType.parseFromINI, null, 'm_kindof'],
  ['Count', INI.parseInt, null, 'm_minCount'],
  ['Radius', INI.parseReal, null, 'm_minDist'],
  ['RubOffRadius', INI.parseReal, null, 'm_rubOffRadius'],
  ['AlliesOnly', INI.parseBool, null, 'm_alliesOnly'],
  ['ExactMatch', INI.parseBool, null, 'm_exactMatch'],
  ['Action', INI.parseIndexList, TheHordeActionTypeNames, 'm_action'],
  ['FlagSubObjectNames', INI.parseAsciiStringVector, null, 'm_flagSubObjNames'],
  ['AllowedNationalism', INI.parseBool, null, 'm_allowedNationalism'],
  [null, null, null, 0],
]

export class HordeUpdateModuleData extends ModuleData {
  /** how often to recheck our horde status */
  m_updateRate = DEFAULT_UPDATE_RATE
  /** the kind(s) of units that count towards horde-ness */
  m_kindof = new KindOfMaskType()
  /** min count to get "horde" status */
  m_minCount = 0
  /** min dist to contribute to horde-ness */
  m_minDist = 0
  /** if true, only allied units count towards hordeness */
  m_alliesOnly = true
  /** if true, only exact same type of units count towards hordeness */
  m_exactMatch = false
  /** If I am this close to another guy who is a true hordesman, it'll rub off on me */
  m_rubOffRadius = 20
  /** what to do if we get horde-ness */
  m_action: HordeActionType = HordeActionType.HORDEACTION_HORDE
  m_allowedNationalism = true
  /** name(s) of the flag subobj */
  m_flagSubObjNames: string[] = []

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class HordeUpdateInterface {
  isInHorde(): boolean { return untranslated('HordeUpdateInterface::isInHorde = 0') }
  hasFlag(): boolean { return untranslated('HordeUpdateInterface::hasFlag = 0') }
  isTrueHordeMember(): boolean { return untranslated('HordeUpdateInterface::isTrueHordeMember = 0') }
  isAllowedNationalism(): boolean { return untranslated('HordeUpdateInterface::isAllowedNationalism = 0') }
}

export class HordeUpdate extends UpdateModule implements HordeUpdateInterface {
  m_lastHordeRefreshFrame: number
  /** I may be a trueMember, or I may merely inherit hordehood from a neighbor who is */
  m_inHorde = false
  /** meaning, I have enough hordesman near me to qualify */
  m_trueHordeMember = false
  m_hasFlag = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_lastHordeRefreshFrame = G.TheGameLogic!.getFrame()

    const delay = this.getHordeUpdateModuleData().m_updateRate
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(GameLogicRandomValue(1, delay)))
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HordeUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getHordeUpdateModuleData(): HordeUpdateModuleData { return this.getModuleData() as HordeUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HordeUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, HordeUpdateModuleData.buildFieldParse)
    return data
  }

  override getHordeUpdateInterface(): HordeUpdateInterface | null { return this }

  isInHorde(): boolean { return this.m_inHorde }
  isTrueHordeMember(): boolean { return this.m_trueHordeMember && this.m_inHorde }
  isAllowedNationalism(): boolean {
    const data = this.getHordeUpdateModuleData()
    return data.m_allowedNationalism
  }
  hasFlag(): boolean { return this.m_hasFlag }

  /** Nobody calls it. */
  joinOrLeaveHorde(iter: SimpleObjectIterator | null, join: boolean): void {
    const prevInHorde = this.m_inHorde

    this.m_inHorde = join

    const d = this.getHordeUpdateModuleData()
    switch (d.m_action) {
      case HordeActionType.HORDEACTION_HORDE:
        // give/remove bonus effects
        if (prevInHorde !== this.m_inHorde) {
          const ai = this.getObject()!.getAIUpdateInterface()

          if (ai) ai.evaluateMoraleBonus()
        }
        break
    }
  }

  showHideFlag(show: boolean): void {
    const d = this.getHordeUpdateModuleData()
    if (d.m_flagSubObjNames.length !== 0) {
      const draw = this.getObject()!.getDrawable()
      const obj = this.getObject()
      if (draw && obj) {
        for (const it of d.m_flagSubObjNames) draw.showSubObject(it, show)
        draw.updateSubObjects()
      }
    }
  }

  /** this is called whenever a drawable is bound to the object. drawable is NOT guaranteed to be non-null. */
  override onDrawableBoundToObject(): void {
    this.showHideFlag(false) // hide the flag
  }

  override update(): UpdateSleepTime {
    const obj = this.getObject()

    if (!obj) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const md = this.getHordeUpdateModuleData()

    const wasInHorde = this.m_inHorde

    // This is a sticky situation, where refreshing the model state (like from default to damaged, for example)
    // will rebuild the terraindecal and set its size to the default size.... since Vehicles have a special size,
    // we want to keep it fresh, here, but not do the horde-ing test every frame...
    const isInfantry = obj.isKindOf(KindOfType.KINDOF_INFANTRY)
    if (isInfantry || G.TheGameLogic!.getFrame() > (this.m_lastHordeRefreshFrame + md.m_updateRate) >>> 0) {
      this.m_lastHordeRefreshFrame = G.TheGameLogic!.getFrame()

      const filters = [new PartitionFilterHordeMember(obj, md)]
      const iter = G.ThePartitionManager!.iterateObjectsInRange(this.getObject(), md.m_minDist, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D, filters)!

      if (iter.getCount() >= md.m_minCount - 1) {
        // we really are in the thick part of the horde
        this.m_inHorde = true
        this.m_trueHordeMember = true
      } else {
        this.m_inHorde = false
        this.m_trueHordeMember = false // unless...

        const rubOffRadiusSq = sqr(md.m_rubOffRadius)
        for (let other = iter.first(); other; other = iter.next()) {
          const hui = getHUI(other)
          if (hui !== null && hui.isTrueHordeMember()) {
            const dist = G.ThePartitionManager!.getDistanceSquared(this.getObject(), other, DistanceCalculationType.FROM_CENTER_2D)

            if (dist <= rubOffRadiusSq) {
              this.m_inHorde = true
              break
            }
          }
        }
      }

      const ai = this.getObject()!.getAIUpdateInterface()
      if (ai) ai.evaluateMoraleBonus()
      iter.destroy()
    }

    // The same sticky situation. This update fights the default behavior of the modelstate methods, for as long as the shadows and terraindecals are reset in W3DModelDraw.
    const draw = this.getObject()!.getDrawable()
    if (draw && !obj.isEffectivelyDead()) {
      if (G.TheGameLogic!.getDrawIconUI()) {
        // this not is a ride-on for overlord
        if (this.m_inHorde && !obj.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
          let nuType: TerrainDecalType

          if (isInfantry) {
            if (obj.testWeaponBonusCondition(WEAPONBONUSCONDITION_NATIONALISM) === true) {
              if (obj.testWeaponBonusCondition(WEAPONBONUSCONDITION_FANATICISM) === true) nuType = TERRAIN_DECAL_HORDE_WITH_FANATICISM_UPGRADE
              else nuType = TERRAIN_DECAL_HORDE_WITH_NATIONALISM_UPGRADE
            } else nuType = TERRAIN_DECAL_HORDE

            if (nuType !== draw.getTerrainDecalType()) draw.setTerrainDecal(nuType)
          } else {
            const size = fround(3.5 * obj.getGeometryInfo().getMajorRadius())
            draw.setTerrainDecalSize(size, size)

            if (obj.testWeaponBonusCondition(WEAPONBONUSCONDITION_NATIONALISM) === true) {
              if (obj.testWeaponBonusCondition(WEAPONBONUSCONDITION_FANATICISM) === true) nuType = TERRAIN_DECAL_HORDE_WITH_FANATICISM_UPGRADE
              else nuType = TERRAIN_DECAL_HORDE_WITH_NATIONALISM_UPGRADE
            } else nuType = TERRAIN_DECAL_HORDE_VEHICLE

            if (nuType !== draw.getTerrainDecalType()) draw.setTerrainDecal(nuType)
          }
        }
      } else {
        // Scripts have disabled icons so don't draw these!
        draw.setTerrainDecal(TERRAIN_DECAL_NONE)
      }

      if (!wasInHorde && this.m_inHorde) draw.setTerrainDecalFadeTarget(1, fround(0.03))
      else if (wasInHorde && !this.m_inHorde) draw.setTerrainDecalFadeTarget(0, -fround(0.03))
    }

    return isInfantry ? UPDATE_SLEEP(md.m_updateRate) : UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_inHorde'))
    xfer.xferBool(refTo(this, 'm_hasFlag'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
