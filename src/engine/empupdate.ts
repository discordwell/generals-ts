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

// Translated to TypeScript and changed: EMPUpdate.cpp and EMPUpdate.h.

import {
  Coord3D, type DamageInfo, type DieModuleInterface, DisabledType, DistanceCalculationType, type FieldParse, G, GameLogicRandomValue, GameLogicRandomValueReal, INI, KindOfMaskType, KindOfType, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, PI, type ParticleSystemTemplate, REAL_TO_INT_CEIL, REAL_TO_UNSIGNEDINT, RGBColor, Relationship, type SimpleObjectIterator, StaticNameKey, type Thing,
  TheWeaponAffectsMaskNames, TintStatus, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponAffectsMaskType, type Xfer, ref, refTo, toInt, RTS,
  isTruce,
} from './all.ts'

const fround = Math.fround
/** Not in the C++. The largest thing of the game gets 38,000. */
const MOST_SPARKS = 100_000

const EMPUpdate_nk = new StaticNameKey('EMPUpdate')
const LeafletDropBehavior_nk = new StaticNameKey('LeafletDropBehavior')

/** Of EMPUpdate.update, which runs each frame. */
const tint = new RGBColor()
/** Of EMPUpdate.doDisableAttack. */
const offs = new Coord3D()

function saturateRGB(color: RGBColor, factor: number): void {
  color.red = fround(color.red * factor)
  color.green = fround(color.green * factor)
  color.blue = fround(color.blue * factor)

  const halfFactor = fround(factor * 0.5)

  color.red = fround(color.red - halfFactor)
  color.green = fround(color.green - halfFactor)
  color.blue = fround(color.blue - halfFactor)
}

const EMPUpdateModuleData_dataFieldParse: readonly FieldParse<EMPUpdateModuleData>[] = [
  ['Lifetime', INI.parseDurationUnsignedInt, null, 'm_lifeFrames'],
  ['StartFadeTime', INI.parseDurationUnsignedInt, null, 'm_startFadeFrame'],
  ['StartScale', INI.parseReal, null, 'm_startScale'],
  ['DisabledDuration', INI.parseDurationUnsignedInt, null, 'm_disabledDuration'],
  ['TargetScaleMax', INI.parseReal, null, 'm_targetScaleMax'],
  ['TargetScaleMin', INI.parseReal, null, 'm_targetScaleMin'],
  ['StartColor', INI.parseRGBColor, null, 'm_startColor'],
  ['EndColor', INI.parseRGBColor, null, 'm_endColor'],
  ['DisableFXParticleSystem', INI.parseParticleSystemTemplate, null, 'm_disableFXParticleSystem'],
  ['SparksPerCubicFoot', INI.parseReal, null, 'm_sparksPerCubicFoot'],
  ['EffectRadius', INI.parseReal, null, 'm_effectRadius'],
  ['DoesNotAffect', INI.parseBitString32, TheWeaponAffectsMaskNames, 'm_rejectMask'],
  ['DoesNotAffectMyOwnBuildings', INI.parseBool, null, 'm_doesNotAffectMyOwnBuildings'],
  ['VictimRequiredKindOf', KindOfMaskType.parseFromINI, null, 'm_victimKindOf'],
  ['VictimForbiddenKindOf', KindOfMaskType.parseFromINI, null, 'm_victimKindOfNot'],
  [null, null, null, 0],
]

export class EMPUpdateModuleData extends UpdateModuleData {
  m_lifeFrames = 1
  m_startFadeFrame = 0
  m_disabledDuration = 0
  /** how big I start drawing */
  m_startScale = 1
  /** how big I change to by the time I'm done */
  m_targetScaleMin = 1
  m_targetScaleMax = 1
  m_startColor = new RGBColor()
  m_endColor = new RGBColor()
  m_disableFXParticleSystem: ParticleSystemTemplate | null = null
  m_sparksPerCubicFoot = fround(0.001)
  m_effectRadius = 200
  m_rejectMask = 0
  /** Read from the INI, but nobody asks for these two. */
  m_victimKindOf = new KindOfMaskType()
  m_victimKindOfNot = new KindOfMaskType()
  m_doesNotAffectMyOwnBuildings = false

  constructor() {
    super()
    this.m_startColor.setFromInt(0xffffffff)
    this.m_endColor.setFromInt(0x00000000)
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(EMPUpdateModuleData_dataFieldParse)
  }
}

/** Makes the electromagnetic pulse field grow, fade and disable junk. */
export class EMPUpdate extends UpdateModule {
  /** frame we die on */
  declare m_dieFrame: number
  /** param for tint envelope */
  declare m_tintEnvFadeFrames: number
  /** which frame to trigger the tint envelope */
  declare m_tintEnvPlayFrame: number
  /** How big will I get */
  declare m_targetScale: number
  /** how big I am drawing this frame */
  declare m_currentScale: number

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const data = this.getEMPUpdateModuleData()
    const now = G.TheGameLogic!.getFrame()

    this.m_currentScale = data.m_startScale
    this.m_dieFrame = REAL_TO_UNSIGNEDINT(now + data.m_lifeFrames)
    this.m_tintEnvPlayFrame = REAL_TO_UNSIGNEDINT(now + data.m_startFadeFrame)
    this.m_tintEnvFadeFrames = (this.m_dieFrame - this.m_tintEnvPlayFrame) >>> 0
    this.m_targetScale = GameLogicRandomValueReal(data.m_targetScaleMin, data.m_targetScaleMax)

    this.getObject()!.setOrientation(GameLogicRandomValueReal(-PI, PI))
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new EMPUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return EMPUpdate_nk.key() }
  /** Never null: a second half of the C++'s constructors, for a module without data, is left out. */
  getEMPUpdateModuleData(): EMPUpdateModuleData { return this.getModuleData() as EMPUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new EMPUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, EMPUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const obj = this.getObject()!

    const data = this.getEMPUpdateModuleData()
    const dr = obj.getDrawable()!
    const now = G.TheGameLogic!.getFrame()

    this.m_currentScale = fround(this.m_currentScale + fround(fround(this.m_targetScale - this.m_currentScale) * fround(0.05)))
    dr.setInstanceScale(this.m_currentScale)

    if (now < this.m_tintEnvPlayFrame) {
      tint.set(data.m_startColor)
      saturateRGB(tint, 2)
      dr.colorTint(tint)
    }
    if (now === this.m_tintEnvPlayFrame) {
      tint.set(data.m_endColor)
      saturateRGB(tint, 5)
      dr.colorFlash(tint, 9999, this.m_tintEnvFadeFrames, 1)
      this.doDisableAttack()
    }

    if (now >= this.m_dieFrame) obj.kill()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  doDisableAttack(): void {
    const object = this.getObject()
    const data = this.getEMPUpdateModuleData()
    if (!object) return

    const radius = data.m_effectRadius
    const pos = object.getPosition()!

    // If the EMP hits an airborne target, then don't allow the EMP blast to effect anything on the ground.
    const producer = G.TheGameLogic!.findObjectByID(object.getProducerID())
    let intendedVictim: Object | null = null
    let onlyEffectAirborne = false
    let intendedVictimProcessed = false
    if (!RTS.GENERALS && producer && producer.getAI()) {
      intendedVictim = producer.getAI()!.getCurrentVictim()
      if (intendedVictim && intendedVictim.isAirborneTarget()) onlyEffectAirborne = true
    }

    let iter: SimpleObjectIterator | null = null
    let curVictim: Object | null = null

    if (radius > 0) {
      iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos, radius, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)

      curVictim = iter!.firstWithNumeric()
    }

    for (; curVictim !== null; curVictim = iter ? iter.nextWithNumeric() : null) {
      if (curVictim !== object) {
        if (onlyEffectAirborne && !curVictim.isAirborneTarget()) continue
        if (isTruce(object.getControllingPlayer(), curVictim.getControllingPlayer())) continue

        // Some EMP attacks don't affect our own buildings.
        if (data.m_doesNotAffectMyOwnBuildings && curVictim.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          if (curVictim.getControllingPlayer() === object.getControllingPlayer()) continue
        }

        if (!curVictim.isKindOf(KindOfType.KINDOF_VEHICLE) && !curVictim.isKindOf(KindOfType.KINDOF_STRUCTURE) && !curVictim.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
          // DONT DISABLE PEOPLE, EXCEPT FOR STINGER SOLDIERS
          continue
        } else if (curVictim.isKindOf(KindOfType.KINDOF_AIRCRAFT) && curVictim.isAirborneTarget()) {
          // is in the sky
          if (RTS.GENERALS ? curVictim.isKindOf(KindOfType.KINDOF_TRANSPORT) && curVictim.getRelationship(object) === Relationship.ALLIES : curVictim.isKindOf(KindOfType.KINDOF_EMP_HARDENED)) continue

          curVictim.kill()
          const drw = curVictim.getDrawable()
          if (drw) drw.setTintStatus(TintStatus.TINT_STATUS_DISABLED) // paint it black
          continue
        } else if (curVictim.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          if (!curVictim.isFactionStructure()) continue
        } else if (data.m_rejectMask & WeaponAffectsMaskType.WEAPON_AFFECTS_ALLIES && curVictim.getRelationship(object) === Relationship.ALLIES) {
          // handle cases where we do not want allies to be hit by it's own EMP weapons
          continue
        }

        // Disable the target for a specified amount of time.
        curVictim.setDisabledUntil(DisabledType.DISABLED_EMP, (G.TheGameLogic!.getFrame() + data.m_disabledDuration) >>> 0)

        // We know the intended victim was in range. This will catch an edge case
        // where the intended target is hit, but the range is off enough to not effect it.
        if (intendedVictim === curVictim) intendedVictimProcessed = true

        const drw = curVictim.getDrawable()
        if (drw) {
          const tmp = data.m_disableFXParticleSystem
          if (tmp) {
            const victimHeight = curVictim.getGeometryInfo().getMaxHeightAbovePosition()
            const victimFootprintArea = curVictim.getGeometryInfo().getFootprintArea()
            const victimVolume = fround(victimFootprintArea * Math.min(victimHeight, 10))

            const emitterCount = Math.min(Math.max(15, REAL_TO_INT_CEIL(fround(data.m_sparksPerCubicFoot * victimVolume))), MOST_SPARKS)

            for (let e = 0; e < emitterCount; ++e) {
              // Numbers of the simulation, although only the drawing uses them. As in the reference they are drawn first, so that they do not depend on the particles.
              offs.zero()
              curVictim.getGeometryInfo().makeRandomOffsetWithinFootprint(offs)
              offs.z = fround(GameLogicRandomValue(3, toInt(victimHeight)))
              const initialDelay = GameLogicRandomValue(1, 100)

              const sys = G.TheParticleSystemManager!.createParticleSystem(tmp)

              if (sys) {
                // This puts all the sparks within a quadrahemicycloid (rectangular dome) volume
                // The same shape as a four cornered camping dome tent, for those with less Greek
                if (offs.length() > victimHeight) {
                  const resoreX = offs.x
                  const resoreY = offs.y
                  offs.normalize()
                  offs.z = fround(offs.z * victimHeight)
                  offs.x = resoreX
                  offs.y = resoreY
                }

                sys.attachToObject(curVictim)
                sys.setPosition(offs)
                sys.setSystemLifetime((data.m_disabledDuration - 30) >>> 0) // MAX(0, ...) of an unsigned number: less than 30 is almost for ever
                sys.setInitialDelay(initialDelay)
              }
            }
          }
        }
      }
    }

    // Handle edge case when the EMP explodes, but "misses" the intended target.
    if (intendedVictim && !intendedVictimProcessed && intendedVictim.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
      if (!intendedVictim.isKindOf(KindOfType.KINDOF_EMP_HARDENED)) {
        // Subtract this object (distance from missile to victim's previous position)
        const coord = new Coord3D()
        coord.set(intendedVictim.getPosition()!)
        coord.sub(pos)

        const lengthSqr = coord.lengthSqr()
        if (lengthSqr <= fround(radius * 2) || lengthSqr <= 40 * 40) {
          // Disable the target for a specified amount of time.
          intendedVictim.setDisabledUntil(DisabledType.DISABLED_EMP, (G.TheGameLogic!.getFrame() + data.m_disabledDuration) >>> 0)
        }
      }
    }

    if (iter) iter.destroy()
  }

  /** The base class is not called here, nor in the next two. */
  override crc(_xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)
  }

  override loadPostProcess(): void {}
}

const LeafletDropBehaviorModuleData_dataFieldParse: readonly FieldParse<LeafletDropBehaviorModuleData>[] = [
  ['Delay', INI.parseDurationUnsignedInt, null, 'm_delayFrames'],
  ['DisabledDuration', INI.parseDurationUnsignedInt, null, 'm_disabledDuration'],
  ['AffectRadius', INI.parseReal, null, 'm_radius'],
  ['LeafletFXParticleSystem', INI.parseParticleSystemTemplate, null, 'm_leafletFXParticleSystem'],
  [null, null, null, 0],
]

export class LeafletDropBehaviorModuleData extends UpdateModuleData {
  m_delayFrames = 1
  m_disabledDuration = 0
  m_radius = 60
  m_leafletFXParticleSystem: ParticleSystemTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(LeafletDropBehaviorModuleData_dataFieldParse)
  }
}

export class LeafletDropBehavior extends UpdateModule implements DieModuleInterface {
  declare m_startFrame: number
  /** have we done our fx yet */
  declare m_fxFired: boolean

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_fxFired = false

    const data = this.getLeafletDropBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()
    this.m_startFrame = (now + data.m_delayFrames) >>> 0
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new LeafletDropBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return LeafletDropBehavior_nk.key() }
  getLeafletDropBehaviorModuleData(): LeafletDropBehaviorModuleData { return this.getModuleData() as LeafletDropBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new LeafletDropBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, LeafletDropBehaviorModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    if (!this.m_fxFired) {
      // start shoveling out those leaflets, boys.
      const data = this.getLeafletDropBehaviorModuleData()
      const tmp = data.m_leafletFXParticleSystem
      if (tmp) {
        const sys = G.TheParticleSystemManager!.createParticleSystem(tmp)
        if (sys) sys.attachToObject(this.getObject())
      }

      this.m_fxFired = true // hey, at least we tried.
    }

    // A fault of the C++: if the delay is not over at the first update, it never wakes again, and only its death disables anybody.
    if (G.TheGameLogic!.getFrame() < this.m_startFrame) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    this.doDisableAttack()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override getDie(): DieModuleInterface | null { return this }

  onDie(_damageInfo: DamageInfo | null): void {
    this.doDisableAttack()
  }

  doDisableAttack(): void {
    const object = this.getObject()
    const data = this.getLeafletDropBehaviorModuleData()
    if (!object) return

    const radius = data.m_radius
    const pos = object.getPosition()

    let iter: SimpleObjectIterator | null = null
    let curVictim: Object | null = null

    if (radius > 0) {
      iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos, radius, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)

      curVictim = iter!.firstWithNumeric()
    }

    for (; curVictim !== null; curVictim = iter ? iter.nextWithNumeric() : null) {
      if (curVictim !== object) {
        if (!(curVictim.isKindOf(KindOfType.KINDOF_INFANTRY) || curVictim.isKindOf(KindOfType.KINDOF_VEHICLE))) continue // both commuters and pedestrians

        if (curVictim.getRelationship(object) !== Relationship.ENEMIES) continue // only enemies

        // Disable the target for a specified amount of time.
        curVictim.setDisabledUntil(DisabledType.DISABLED_EMP, (G.TheGameLogic!.getFrame() + data.m_disabledDuration) >>> 0)
      }
    }

    if (iter) iter.destroy()
  }

  /** The base class is not called here, nor in the next two. */
  override crc(_xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    xfer!.xferUnsignedInt(refTo(this, 'm_startFrame'))
  }

  override loadPostProcess(): void {}
}
