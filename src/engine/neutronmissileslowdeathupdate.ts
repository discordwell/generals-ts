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

// Translated to TypeScript and changed: NeutronMissileSlowDeathUpdate.cpp and NeutronMissileSlowDeathUpdate.h.

import {
  Coord3D, DamageInfo, DamageType, DeathType, DistanceCalculationType, FXList, type FieldParse, G, INI, KindOfType, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, NeutronBlast, Scorches, SlowDeathBehavior, SlowDeathBehaviorModuleData, StaticNameKey, TOPPLE_OPTIONS_NO_BOUNCE, TOPPLE_OPTIONS_NO_FX, type Thing, UpdateSleepTime, type Xfer, ref, refTo, Pro,
} from './all.ts'

const fround = Math.fround

const toMissile = new Coord3D()
const { MAX_NEUTRON_BLASTS } = NeutronBlast

const nk = new StaticNameKey('NeutronMissileSlowDeathBehavior')

const dataFieldParse: readonly FieldParse<NeutronMissileSlowDeathBehaviorModuleData>[] = [
  ['ScorchMarkSize', INI.parseReal, null, 'm_scorchSize'],
  ['FXList', INI.parseFXList, null, 'm_fxList'],
  ['Blast1Enabled', INI.parseBool, null, 'm_blastInfo.0.enabled'],
  ['Blast1Delay', INI.parseDurationReal, null, 'm_blastInfo.0.delay'],
  ['Blast1ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.0.scorchDelay'],
  ['Blast1InnerRadius', INI.parseReal, null, 'm_blastInfo.0.innerRadius'],
  ['Blast1OuterRadius', INI.parseReal, null, 'm_blastInfo.0.outerRadius'],
  ['Blast1MaxDamage', INI.parseReal, null, 'm_blastInfo.0.maxDamage'],
  ['Blast1MinDamage', INI.parseReal, null, 'm_blastInfo.0.minDamage'],
  ['Blast1ToppleSpeed', INI.parseReal, null, 'm_blastInfo.0.toppleSpeed'],
  ['Blast1PushForce', INI.parseReal, null, 'm_blastInfo.0.pushForceMag'],
  ['Blast2Enabled', INI.parseBool, null, 'm_blastInfo.1.enabled'],
  ['Blast2Delay', INI.parseDurationReal, null, 'm_blastInfo.1.delay'],
  ['Blast2ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.1.scorchDelay'],
  ['Blast2InnerRadius', INI.parseReal, null, 'm_blastInfo.1.innerRadius'],
  ['Blast2OuterRadius', INI.parseReal, null, 'm_blastInfo.1.outerRadius'],
  ['Blast2MaxDamage', INI.parseReal, null, 'm_blastInfo.1.maxDamage'],
  ['Blast2MinDamage', INI.parseReal, null, 'm_blastInfo.1.minDamage'],
  ['Blast2ToppleSpeed', INI.parseReal, null, 'm_blastInfo.1.toppleSpeed'],
  ['Blast2PushForce', INI.parseReal, null, 'm_blastInfo.1.pushForceMag'],
  ['Blast3Enabled', INI.parseBool, null, 'm_blastInfo.2.enabled'],
  ['Blast3Delay', INI.parseDurationReal, null, 'm_blastInfo.2.delay'],
  ['Blast3ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.2.scorchDelay'],
  ['Blast3InnerRadius', INI.parseReal, null, 'm_blastInfo.2.innerRadius'],
  ['Blast3OuterRadius', INI.parseReal, null, 'm_blastInfo.2.outerRadius'],
  ['Blast3MaxDamage', INI.parseReal, null, 'm_blastInfo.2.maxDamage'],
  ['Blast3MinDamage', INI.parseReal, null, 'm_blastInfo.2.minDamage'],
  ['Blast3ToppleSpeed', INI.parseReal, null, 'm_blastInfo.2.toppleSpeed'],
  ['Blast3PushForce', INI.parseReal, null, 'm_blastInfo.2.pushForceMag'],
  ['Blast4Enabled', INI.parseBool, null, 'm_blastInfo.3.enabled'],
  ['Blast4Delay', INI.parseDurationReal, null, 'm_blastInfo.3.delay'],
  ['Blast4ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.3.scorchDelay'],
  ['Blast4InnerRadius', INI.parseReal, null, 'm_blastInfo.3.innerRadius'],
  ['Blast4OuterRadius', INI.parseReal, null, 'm_blastInfo.3.outerRadius'],
  ['Blast4MaxDamage', INI.parseReal, null, 'm_blastInfo.3.maxDamage'],
  ['Blast4MinDamage', INI.parseReal, null, 'm_blastInfo.3.minDamage'],
  ['Blast4ToppleSpeed', INI.parseReal, null, 'm_blastInfo.3.toppleSpeed'],
  ['Blast4PushForce', INI.parseReal, null, 'm_blastInfo.3.pushForceMag'],
  ['Blast5Enabled', INI.parseBool, null, 'm_blastInfo.4.enabled'],
  ['Blast5Delay', INI.parseDurationReal, null, 'm_blastInfo.4.delay'],
  ['Blast5ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.4.scorchDelay'],
  ['Blast5InnerRadius', INI.parseReal, null, 'm_blastInfo.4.innerRadius'],
  ['Blast5OuterRadius', INI.parseReal, null, 'm_blastInfo.4.outerRadius'],
  ['Blast5MaxDamage', INI.parseReal, null, 'm_blastInfo.4.maxDamage'],
  ['Blast5MinDamage', INI.parseReal, null, 'm_blastInfo.4.minDamage'],
  ['Blast5ToppleSpeed', INI.parseReal, null, 'm_blastInfo.4.toppleSpeed'],
  ['Blast5PushForce', INI.parseReal, null, 'm_blastInfo.4.pushForceMag'],
  ['Blast6Enabled', INI.parseBool, null, 'm_blastInfo.5.enabled'],
  ['Blast6Delay', INI.parseDurationReal, null, 'm_blastInfo.5.delay'],
  ['Blast6ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.5.scorchDelay'],
  ['Blast6InnerRadius', INI.parseReal, null, 'm_blastInfo.5.innerRadius'],
  ['Blast6OuterRadius', INI.parseReal, null, 'm_blastInfo.5.outerRadius'],
  ['Blast6MaxDamage', INI.parseReal, null, 'm_blastInfo.5.maxDamage'],
  ['Blast6MinDamage', INI.parseReal, null, 'm_blastInfo.5.minDamage'],
  ['Blast6ToppleSpeed', INI.parseReal, null, 'm_blastInfo.5.toppleSpeed'],
  ['Blast6PushForce', INI.parseReal, null, 'm_blastInfo.5.pushForceMag'],
  ['Blast7Enabled', INI.parseBool, null, 'm_blastInfo.6.enabled'],
  ['Blast7Delay', INI.parseDurationReal, null, 'm_blastInfo.6.delay'],
  ['Blast7ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.6.scorchDelay'],
  ['Blast7InnerRadius', INI.parseReal, null, 'm_blastInfo.6.innerRadius'],
  ['Blast7OuterRadius', INI.parseReal, null, 'm_blastInfo.6.outerRadius'],
  ['Blast7MaxDamage', INI.parseReal, null, 'm_blastInfo.6.maxDamage'],
  ['Blast7MinDamage', INI.parseReal, null, 'm_blastInfo.6.minDamage'],
  ['Blast7ToppleSpeed', INI.parseReal, null, 'm_blastInfo.6.toppleSpeed'],
  ['Blast7PushForce', INI.parseReal, null, 'm_blastInfo.6.pushForceMag'],
  ['Blast8Enabled', INI.parseBool, null, 'm_blastInfo.7.enabled'],
  ['Blast8Delay', INI.parseDurationReal, null, 'm_blastInfo.7.delay'],
  ['Blast8ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.7.scorchDelay'],
  ['Blast8InnerRadius', INI.parseReal, null, 'm_blastInfo.7.innerRadius'],
  ['Blast8OuterRadius', INI.parseReal, null, 'm_blastInfo.7.outerRadius'],
  ['Blast8MaxDamage', INI.parseReal, null, 'm_blastInfo.7.maxDamage'],
  ['Blast8MinDamage', INI.parseReal, null, 'm_blastInfo.7.minDamage'],
  ['Blast8ToppleSpeed', INI.parseReal, null, 'm_blastInfo.7.toppleSpeed'],
  ['Blast8PushForce', INI.parseReal, null, 'm_blastInfo.7.pushForceMag'],
  ['Blast9Enabled', INI.parseBool, null, 'm_blastInfo.8.enabled'],
  ['Blast9Delay', INI.parseDurationReal, null, 'm_blastInfo.8.delay'],
  ['Blast9ScorchDelay', INI.parseDurationReal, null, 'm_blastInfo.8.scorchDelay'],
  ['Blast9InnerRadius', INI.parseReal, null, 'm_blastInfo.8.innerRadius'],
  ['Blast9OuterRadius', INI.parseReal, null, 'm_blastInfo.8.outerRadius'],
  ['Blast9MaxDamage', INI.parseReal, null, 'm_blastInfo.8.maxDamage'],
  ['Blast9MinDamage', INI.parseReal, null, 'm_blastInfo.8.minDamage'],
  ['Blast9ToppleSpeed', INI.parseReal, null, 'm_blastInfo.8.toppleSpeed'],
  ['Blast9PushForce', INI.parseReal, null, 'm_blastInfo.8.pushForceMag'],
  [null, null, null, 0],
]

export class BlastInfo {
  enabled = false
  /** delay after death to start the regular blast */
  delay = 0
  /** delay after death to start a scorch blast */
  scorchDelay = 0
  innerRadius = 0
  outerRadius = 0
  maxDamage = 0
  /** any object in the outerRadius will always have at least this much damage done */
  minDamage = 0
  toppleSpeed = 0
  /** Read from the INI, but nobody asks for it. */
  pushForceMag = 0
}

export class NeutronMissileSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  m_blastInfo = Array.from({ length: MAX_NEUTRON_BLASTS }, () => new BlastInfo())
  m_scorchSize = 0
  /** the actual fx list that creates all the visuals. */
  m_fxList: FXList | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SlowDeathBehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Update module for the neutron missile superweapon object */
export class NeutronMissileSlowDeathBehavior extends SlowDeathBehavior {
  /** frame we were activated on */
  m_activationFrame = 0
  m_completedBlasts = Array.from({ length: MAX_NEUTRON_BLASTS }, () => false)
  m_completedScorchBlasts = Array.from({ length: MAX_NEUTRON_BLASTS }, () => false)
  m_scorchPlaced = false

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new NeutronMissileSlowDeathBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getNeutronMissileSlowDeathBehaviorModuleData(): NeutronMissileSlowDeathBehaviorModuleData { return this.getModuleData() as NeutronMissileSlowDeathBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new NeutronMissileSlowDeathBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, NeutronMissileSlowDeathBehaviorModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const modData = this.getNeutronMissileSlowDeathBehaviorModuleData()

    // call the base class cause we're extending functionality
    super.update()

    // get out of here if we're not activated yet
    if (this.isSlowDeathActivated() === false) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const currFrame = G.TheGameLogic!.getFrame()

    // when we become activated we want to do a few things
    if (this.m_activationFrame === 0) {
      const pos = new Coord3D()
      const missilePos = this.getObject()!.getPosition()!

      // get the position to play the effect at on the ground
      pos.x = missilePos.x
      pos.y = missilePos.y
      pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

      // record the frame
      this.m_activationFrame = currFrame

      FXList.doFXPos(modData.m_fxList, pos)
    }

    // see if it's time for any explosions
    for (let i = 0; i < MAX_NEUTRON_BLASTS; i++) {
      const blastInfo = modData.m_blastInfo[i]!

      // if this blast is not enabled we will not bother with it
      if (blastInfo.enabled === false) continue

      // has the time of this blast come
      if (this.m_completedBlasts[i] === false && fround((currFrame - this.m_activationFrame) >>> 0) > blastInfo.delay) {
        this.doBlast(blastInfo)

        // mark this blast as complete now
        this.m_completedBlasts[i] = true
      }

      // has the time for a scorch blast come
      if (this.m_completedScorchBlasts[i] === false && fround((currFrame - this.m_activationFrame) >>> 0) > blastInfo.scorchDelay) {
        this.doScorchBlast(blastInfo)

        // mark this scorch blast as complete now
        this.m_completedScorchBlasts[i] = true
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Do a single blast for the bomb */
  doBlast(blastInfo: BlastInfo | null): void {
    if (blastInfo === null) return

    const modData = this.getNeutronMissileSlowDeathBehaviorModuleData()

    const missile = this.getObject()!
    const missilePos = missile.getPosition()!

    // setup a damage info structure to do some damage
    const damageInfo = new DamageInfo()
    damageInfo.in.m_damageType = DamageType.DAMAGE_EXPLOSION
    damageInfo.in.m_deathType = DeathType.DEATH_EXPLODED
    damageInfo.in.m_sourceID = missile.getID()
    damageInfo.in.m_amount = blastInfo.minDamage

    // scan objects around us and do damage to objects we have "passed over" and are behind us
    if (blastInfo.outerRadius !== 0) {
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(missilePos, blastInfo.outerRadius, Pro.repairs ? DistanceCalculationType.FROM_BOUNDINGSPHERE_3D : DistanceCalculationType.FROM_CENTER_2D, null)!
      const forceVector = new Coord3D()
      for (let other = iter.first(); other; other = iter.next()) {
        const otherPos = other.getPosition()!

        // compute vector from the missile to other object
        forceVector.x = fround(otherPos.x - missilePos.x)
        forceVector.y = fround(otherPos.y - missilePos.y)
        forceVector.z = fround(otherPos.z - missilePos.z)
        if (Pro.repairs) {
          // A closed fault: a large building into which the blast reaches takes nothing, or little, since only its middle counts. Now it is the point half way from there to its edge.
          G.ThePartitionManager!.getVectorTo_Object_Coord3D_DistanceCalculationType_Coord3D(other, missilePos, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D, toMissile)
          forceVector.x = fround(fround(forceVector.x - toMissile.x) * 0.5)
          forceVector.y = fround(fround(forceVector.y - toMissile.y) * 0.5)
          forceVector.z = fround(fround(forceVector.z - toMissile.z) * 0.5)
        }

        // try to topple other object
        other.topple(forceVector, blastInfo.toppleSpeed, TOPPLE_OPTIONS_NO_BOUNCE | TOPPLE_OPTIONS_NO_FX)

        // compute how much damage we're going to do to this object ... if the object
        // is inside the inner radius we do the full damage.  Outside of the inner radius
        // we do a percentage based on how far away from the inner radius it is, but we
        // will always do at least blastInfo->minDamage amount of damage
        const dist = forceVector.length()
        if (dist <= blastInfo.innerRadius) damageInfo.in.m_amount = blastInfo.maxDamage
        else {
          const percent = fround(1 - fround(fround(dist - blastInfo.innerRadius) / fround(fround(blastInfo.outerRadius - blastInfo.innerRadius) + fround(0.01))))
          damageInfo.in.m_amount = fround(blastInfo.maxDamage * percent)
          if (damageInfo.in.m_amount < blastInfo.minDamage) damageInfo.in.m_amount = blastInfo.minDamage
        }

        // do actual damage
        if (damageInfo.in.m_amount !== 0) {
          other.attemptDamage(damageInfo)

          // place a scorch mark if we haven't already
          if (this.m_scorchPlaced === false) {
            G.TheGameClient!.addScorch(missilePos, modData.m_scorchSize, Scorches.SCORCH_1)
            this.m_scorchPlaced = true
          }
        }
      }
      iter.destroy()
    }
  }

  /** Do a scorch blast event ... this doesn't do actual damage, but it "scorches" things */
  doScorchBlast(blastInfo: BlastInfo | null): void {
    if (blastInfo === null) return

    const missile = this.getObject()!
    const missilePos = missile.getPosition()

    // scan objects around us and do damage to objects we have "passed over" and are behind us
    if (blastInfo.outerRadius !== 0) {
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(missilePos, blastInfo.outerRadius, DistanceCalculationType.FROM_CENTER_2D, null)!
      for (let other = iter.first(); other; other = iter.next()) {
        // set model condition as all burnt up
        other.setModelConditionState(ModelConditionFlagType.MODELCONDITION_BURNED)

        // remove the shadows from trees
        if (other.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
          const draw = other.getDrawable()

          if (draw) draw.setShadowsEnabled(false)
        }
      }
      iter.destroy()
    }
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_activationFrame'))

    // size of MAX_NEUTRON_BLASTS since we use it for two arrays here
    const maxNeutronBlasts = ref<number>(MAX_NEUTRON_BLASTS)
    xfer!.xferUnsignedByte(maxNeutronBlasts)
    if (maxNeutronBlasts.value !== MAX_NEUTRON_BLASTS) throw new Error('SC_INVALID_DATA')

    for (let i = 0; i < maxNeutronBlasts.value; ++i) xfer!.xferBool(refTo(this.m_completedBlasts, i))
    for (let i = 0; i < maxNeutronBlasts.value; ++i) xfer!.xferBool(refTo(this.m_completedScorchBlasts, i))

    xfer!.xferBool(refTo(this, 'm_scorchPlaced'))
  }
}
