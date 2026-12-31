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

// Translated to TypeScript and changed: CrushDie.cpp and CrushDie.h.

import {
  AudioEventRTS, Coord3D, CrushEnum, type DamageInfo, DamageType, DieModule, DieModuleData, type FieldParse, G, GameLogicRandomValue, INI, MAKE_MODELCONDITION_MASK, ModelConditionFlagType, ModelConditionFlags, type Module,
  type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CrushDie')

const { TOTAL_CRUSH, BACK_END_CRUSH, FRONT_END_CRUSH, NO_CRUSH, CRUSH_COUNT } = CrushEnum

const dataFieldParse: readonly FieldParse<CrushDieModuleData>[] = [
  ['TotalCrushSound', INI.parseAudioEventRTS, null, `m_crushSounds.${TOTAL_CRUSH}`],
  ['BackEndCrushSound', INI.parseAudioEventRTS, null, `m_crushSounds.${BACK_END_CRUSH}`],
  ['FrontEndCrushSound', INI.parseAudioEventRTS, null, `m_crushSounds.${FRONT_END_CRUSH}`],
  ['TotalCrushSoundPercent', INI.parseInt, null, `m_crushSoundPercent.${TOTAL_CRUSH}`],
  ['BackEndCrushSoundPercent', INI.parseInt, null, `m_crushSoundPercent.${BACK_END_CRUSH}`],
  ['FrontEndCrushSoundPercent', INI.parseInt, null, `m_crushSoundPercent.${FRONT_END_CRUSH}`],
  [null, null, null, 0],
]

export class CrushDieModuleData extends DieModuleData {
  m_crushSounds = Array.from({ length: CRUSH_COUNT }, () => new AudioEventRTS())
  m_crushSoundPercent: number[] = Array.from({ length: CRUSH_COUNT }, () => 100)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Figure out which crush point was hit so the correct crushed object can be swapped in */
function crushLocationCheck(crusherObject: Object | null, victimObject: Object | null): CrushEnum {
  if (crusherObject === null || victimObject === null) return NO_CRUSH

  const frontCrushed = victimObject.getBodyModule()!.getFrontCrushed()
  const backCrushed = victimObject.getBodyModule()!.getBackCrushed()

  const otherDir = victimObject.getUnitDirectionVector2D()!
  const pos = crusherObject.getPosition()!
  const otherPos = victimObject.getPosition()!

  const crushPointOffsetDistance = fround(victimObject.getGeometryInfo().getMajorRadius() * 0.5)

  const crushPointOffset = new Coord3D()
  crushPointOffset.x = fround(otherDir.x * crushPointOffsetDistance)
  crushPointOffset.y = fround(otherDir.y * crushPointOffsetDistance)
  crushPointOffset.z = 0

  const comparisonCoord = new Coord3D()
  let dx: number, dy: number

  let retval: CrushEnum = NO_CRUSH
  let bestDist = 99999

  // PhysicsCollide has already done the logic of which point to smoosh and waited until we crossed that point
  // so at this point we just need to know which crush point is closest.

  if (!frontCrushed && !backCrushed) {
    // Check the middle crush point
    comparisonCoord.set(otherPos) // copy so can move to each crush point

    dx = fround(comparisonCoord.x - pos.x)
    dy = fround(comparisonCoord.y - pos.y)
    const dist = fround(fround(dx * dx) + fround(dy * dy))

    // otherwise we want to make sure we get the closest valid crush point
    retval = TOTAL_CRUSH
    bestDist = dist
  }

  if (!frontCrushed) {
    // Check the front point.
    comparisonCoord.set(otherPos)
    comparisonCoord.x = fround(comparisonCoord.x + crushPointOffset.x)
    comparisonCoord.y = fround(comparisonCoord.y + crushPointOffset.y)

    dx = fround(comparisonCoord.x - pos.x)
    dy = fround(comparisonCoord.y - pos.y)
    const dist = fround(fround(dx * dx) + fround(dy * dy))

    if (dist < bestDist) {
      // closer
      if (backCrushed) {
        retval = TOTAL_CRUSH
        bestDist = dist
      } else {
        retval = FRONT_END_CRUSH
        bestDist = dist
      }
    }
  }

  if (!backCrushed) {
    // Check back point
    comparisonCoord.set(otherPos)
    comparisonCoord.x = fround(comparisonCoord.x - crushPointOffset.x)
    comparisonCoord.y = fround(comparisonCoord.y - crushPointOffset.y)

    dx = fround(comparisonCoord.x - pos.x)
    dy = fround(comparisonCoord.y - pos.y)
    const dist = fround(fround(dx * dx) + fround(dy * dy))

    if (dist < bestDist) {
      // closer
      if (frontCrushed) {
        retval = TOTAL_CRUSH
        bestDist = dist
      } else {
        retval = BACK_END_CRUSH
        bestDist = dist
      }
    }
  }

  return retval
}

export class CrushDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CrushDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCrushDieModuleData(): CrushDieModuleData { return this.getModuleData() as CrushDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CrushDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, CrushDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return

    if (damageInfo!.in.m_damageType !== DamageType.DAMAGE_CRUSH) return

    const damageDealer = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)

    const crushType = damageDealer ? crushLocationCheck(damageDealer, this.getObject()) : TOTAL_CRUSH

    if (crushType !== NO_CRUSH) {
      if (this.getCrushDieModuleData().m_crushSounds[crushType]!.getEventName() !== '') {
        // be sure that 0==never, 100==always
        // MDC: moving to GameLogicRandomValue.  This does not need to be synced, but having it so makes searches *so* much nicer.
        if (GameLogicRandomValue(0, 99) < this.getCrushDieModuleData().m_crushSoundPercent[crushType]!) {
          const crushSound = this.getCrushDieModuleData().m_crushSounds[crushType]!.clone()
          crushSound.setObjectID(this.getObject()!.getID())
          G.TheAudio!.addAudioEvent(crushSound)
        }
      }

      const me = this.getObject()

      if (me) {
        me.getBodyModule()!.setFrontCrushed(crushType === TOTAL_CRUSH || crushType === FRONT_END_CRUSH)
        me.getBodyModule()!.setBackCrushed(crushType === TOTAL_CRUSH || crushType === BACK_END_CRUSH)

        const newCrushed = new ModelConditionFlags()
        newCrushed.set(ModelConditionFlagType.MODELCONDITION_FRONTCRUSHED, crushType === TOTAL_CRUSH || crushType === FRONT_END_CRUSH)
        newCrushed.set(ModelConditionFlagType.MODELCONDITION_BACKCRUSHED, crushType === TOTAL_CRUSH || crushType === BACK_END_CRUSH)

        me.getDrawable()!.clearAndSetModelConditionFlags(MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_BACKCRUSHED, ModelConditionFlagType.MODELCONDITION_FRONTCRUSHED), newCrushed)
      }
    }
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
