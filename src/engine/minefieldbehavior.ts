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

// Translated to TypeScript and changed: MinefieldBehavior.cpp and MinefieldBehavior.h.

import {
  type AutoHealBehavior, type BodyDamageType, type CollideModuleInterface, Coord3D, DamageInfo, type DamageModuleInterface, DamageType, DeathType, type DieModuleInterface, FOREVER, type FieldParse, G, INI, KindOfType,
  LOGICFRAMES_PER_SECOND, type LandMineInterface, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object,
  ObjectCreationList, ObjectID, ObjectStatusTypes, PathfindLayerEnum, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, type Ref, Relationship, StaticNameKey, TheRelationshipNames, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type WeaponTemplate, type Xfer, XferMode, ref, refTo, sqr,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('MinefieldBehavior')
const key_AutoHealBehavior = new StaticNameKey('AutoHealBehavior')

/** detonation never puts our health below this, since we probably auto-regen */
const MIN_HEALTH = fround(0.1)

/** mines are small, so we can get by with a small fixed number here */
const MAX_IMMUNITY = 3

const noAttackFromAIMask = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK_FROM_AI)
const maskedMask = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_MASKED)

// of update()
const pt = new Coord3D()
const tmp = new Coord3D()
const damageInfo = new DamageInfo()

/** They go off one after the other in one step. The game has 8 at most. */
const MOST_VIRTUAL_MINES = 1000
function parseVirtualMines(ini: INI, _instance: unknown, store: Ref<number>, _userData: unknown): void {
  store.value = Math.min(INI.scanUnsignedInt(ini.getNextToken()), MOST_VIRTUAL_MINES)
}

const dataFieldParse: readonly FieldParse<MinefieldBehaviorModuleData>[] = [
  ['DetonationWeapon', INI.parseWeaponTemplate, null, 'm_detonationWeapon'],
  ['DetonatedBy', INI.parseBitString32, TheRelationshipNames, 'm_detonatedBy'],
  ['StopsRegenAfterCreatorDies', INI.parseBool, null, 'm_stopsRegenAfterCreatorDies'],
  ['Regenerates', INI.parseBool, null, 'm_regenerates'],
  ['WorkersDetonate', INI.parseBool, null, 'm_workersDetonate'],
  ['CreatorDeathCheckRate', INI.parseDurationUnsignedInt, null, 'm_creatorDeathCheckRate'],
  ['ScootFromStartingPointTime', INI.parseDurationUnsignedInt, null, 'm_scootFromStartingPointTime'],
  ['NumVirtualMines', parseVirtualMines, null, 'm_numVirtualMines'],
  ['RepeatDetonateMoveThresh', INI.parseReal, null, 'm_repeatDetonateMoveThresh'],
  ['DegenPercentPerSecondAfterCreatorDies', INI.parsePercentToReal, null, 'm_healthPercentToDrainPerSecond'],
  ['CreationList', INI.parseObjectCreationList, null, 'm_ocl'],
  [null, null, null, 0],
]

export class MinefieldBehaviorModuleData extends UpdateModuleData {
  /** what happens when we detonate */
  m_detonationWeapon: WeaponTemplate | null = null
  /** can we be triggered by allies, etc? */
  m_detonatedBy: number = (1 << Relationship.ENEMIES) | (1 << Relationship.NEUTRAL)
  m_stopsRegenAfterCreatorDies: boolean = true
  /** if t, can't be killed normally */
  m_regenerates: boolean = false
  /** if f, workers don't detonate mines */
  m_workersDetonate: boolean = false
  /** if above is true, how often to check */
  m_creatorDeathCheckRate: number = LOGICFRAMES_PER_SECOND
  /** if nonzero, gradually scoot to dest pt */
  m_scootFromStartingPointTime: number = 0
  /** num of "virtual" mines we have */
  m_numVirtualMines: number = 1
  m_repeatDetonateMoveThresh: number = 1
  m_healthPercentToDrainPerSecond: number = 0
  /** object creaton list to make */
  m_ocl: ObjectCreationList | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class MinefieldBehavior extends UpdateModule implements CollideModuleInterface, DamageModuleInterface, DieModuleInterface, LandMineInterface {
  m_nextDeathCheckFrame: number = 0
  m_scootFramesLeft: number = 0
  m_scootVel: Coord3D = new Coord3D()
  m_scootAccel: Coord3D = new Coord3D()
  m_virtualMinesRemaining: number = 0
  m_immunes: MinefieldBehavior_ImmuneInfo[] = Array.from({ length: MAX_IMMUNITY }, () => new MinefieldBehavior_ImmuneInfo())
  m_detonators: MinefieldBehavior_DetonatorInfo[] = []
  m_ignoreDamage: boolean = false
  m_regenerates: boolean = false
  m_draining: boolean = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getMinefieldBehaviorModuleData()
    this.m_regenerates = d.m_regenerates
    this.m_virtualMinesRemaining = d.m_numVirtualMines

    // start off awake, and we will calcSleepTime from here on
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)

    // mines aren't auto-acquirable
    this.getObject()!.setStatus(noAttackFromAIMask)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MinefieldBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getMinefieldBehaviorModuleData(): MinefieldBehaviorModuleData { return this.getModuleData() as MinefieldBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MinefieldBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, MinefieldBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number {
    return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_COLLIDE | ModuleInterfaceType.MODULEINTERFACE_DAMAGE | ModuleInterfaceType.MODULEINTERFACE_DIE
  }

  override getCollide(): CollideModuleInterface | null { return this }
  override getLandMineInterface(): LandMineInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }

  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  wouldLikeToCollideWith(other: Object | null): boolean { return false }
  isHijackedVehicleCrateCollide(): boolean { return false }
  isCarBombCrateCollide(): boolean { return false }
  isRailroad(): boolean { return false }
  isSalvageCrateCollide(): boolean { return false }
  isSabotageBuildingCrateCollide(): boolean { return false }

  calcSleepTime(): UpdateSleepTime {
    const d = this.getMinefieldBehaviorModuleData()

    // if we're draining we have to update every frame
    if (this.m_draining) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // if we're scooting we need to update every frame
    if (this.m_scootFramesLeft > 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // if there is anybody in our immulity monitoring we need to update every frame
    for (let i = 0; i < MAX_IMMUNITY; ++i) if (this.m_immunes[i]!.id !== ObjectID.INVALID_ID) return UpdateSleepTime.UPDATE_SLEEP_NONE

    let sleepTime = FOREVER
    const now = G.TheGameLogic!.getFrame()
    //
    // sleep until the next death check frame we already have figured outif we care
    // about it (that is, when our creator dies)
    //
    if (this.m_regenerates && d.m_stopsRegenAfterCreatorDies) sleepTime = Math.min(sleepTime, (this.m_nextDeathCheckFrame - now) >>> 0)

    // if we don't want to sleep forever, prevent 0 frame sleeps
    if (sleepTime === 0) sleepTime = 1

    // sleep forever
    return UPDATE_SLEEP(sleepTime)
  }

  override update(): UpdateSleepTime {
    const obj = this.getObject()!
    const d = this.getMinefieldBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()

    if (this.m_scootFramesLeft > 0) {
      pt.set(obj.getPosition()!)

      this.m_scootVel.x = fround(this.m_scootVel.x + this.m_scootAccel.x)
      this.m_scootVel.y = fround(this.m_scootVel.y + this.m_scootAccel.y)
      this.m_scootVel.z = fround(this.m_scootVel.z + this.m_scootAccel.z)

      pt.x = fround(pt.x + this.m_scootVel.x)
      pt.y = fround(pt.y + this.m_scootVel.y)
      pt.z = fround(pt.z + this.m_scootVel.z)

      // srj sez: scooting mines always go on the highest layer.
      tmp.set(pt)
      tmp.z = 99999
      const newLayer = G.TheTerrainLogic!.getHighestLayerForDestination(tmp)
      obj.setLayer(newLayer)

      let ground = G.TheTerrainLogic!.getLayerHeight(pt.x, pt.y, newLayer)

      if (newLayer !== PathfindLayerEnum.LAYER_GROUND) {
        // ensure we are slightly above the bridge, to account for fudge & sloppy art
        const FUDGE = 1
        ground = fround(ground + FUDGE)
      }

      if (pt.z < ground || this.m_scootFramesLeft <= 1) pt.z = ground

      obj.setPosition(pt)

      --this.m_scootFramesLeft
    }

    // check for expired immunities.
    for (let i = 0; i < MAX_IMMUNITY; ++i) {
      const immune = this.m_immunes[i]!
      if (immune.id === ObjectID.INVALID_ID) continue

      if (G.TheGameLogic!.findObjectByID(immune.id) === null || now > (immune.collideTime + 2) >>> 0) {
        immune.id = ObjectID.INVALID_ID // he's dead, jim.
        immune.collideTime = 0
      }
    }

    if (now >= this.m_nextDeathCheckFrame) {
      // check to see if the building that made me is gone, and whether therefore, I should go
      if (this.m_regenerates && d.m_stopsRegenAfterCreatorDies) {
        this.m_nextDeathCheckFrame = (now + d.m_creatorDeathCheckRate) >>> 0
        const producerID = this.getObject()!.getProducerID()
        if (producerID !== ObjectID.INVALID_ID) {
          const producer = G.TheGameLogic!.findObjectByID(producerID)
          if (producer === null || producer.isEffectivelyDead()) {
            this.m_regenerates = false
            this.m_draining = true
            const ahb = obj.findUpdateModule(key_AutoHealBehavior.key()) as AutoHealBehavior | null
            if (ahb) ahb.stopHealing()
          }
        }
      }
    }

    if (this.m_draining) {
      damageInfo.in.m_sourceTemplate = null
      damageInfo.out.m_actualDamageDealt = 0
      damageInfo.out.m_actualDamageClipped = 0
      damageInfo.out.m_noEffect = false
      damageInfo.in.m_amount = fround(fround(obj.getBodyModule()!.getMaxHealth() * d.m_healthPercentToDrainPerSecond) / LOGICFRAMES_PER_SECOND)
      damageInfo.in.m_sourceID = obj.getID()
      damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
      damageInfo.in.m_deathType = DeathType.DEATH_NORMAL
      obj.attemptDamage(damageInfo)
    }

    return this.calcSleepTime()
  }

  detonateOnce(position: Coord3D): void {
    const d = this.getMinefieldBehaviorModuleData()
    if (d.m_detonationWeapon) {
      const obj = this.getObject()
      G.TheWeaponStore!.createAndFireTempWeapon(d.m_detonationWeapon, obj, position)
    }

    if (this.m_virtualMinesRemaining > 0) --this.m_virtualMinesRemaining

    if (!this.m_regenerates && this.m_virtualMinesRemaining === 0) {
      G.TheGameLogic!.destroyObject(this.getObject())
    } else {
      const percent = fround(fround(this.m_virtualMinesRemaining) / fround(d.m_numVirtualMines))
      const body = this.getObject()!.getBodyModule()!
      const health = body.getHealth()
      let desired = fround(percent * body.getMaxHealth())
      if (desired < MIN_HEALTH) desired = MIN_HEALTH
      const amount = fround(health - desired)

      if (amount > 0) {
        this.m_ignoreDamage = true

        // can't use internalChangeHealth, AutoHeal won't work unless we go thru normal damage stuff
        const extraDamageInfo = new DamageInfo()
        extraDamageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
        extraDamageInfo.in.m_deathType = DeathType.DEATH_NONE
        extraDamageInfo.in.m_sourceID = this.getObject()!.getID()
        extraDamageInfo.in.m_amount = amount
        this.getObject()!.attemptDamage(extraDamageInfo)

        this.m_ignoreDamage = false
      }
    }

    if (this.m_virtualMinesRemaining === 0) {
      this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
      this.getObject()!.setStatus(maskedMask)
    } else {
      this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
      this.getObject()!.clearStatus(maskedMask)
    }

    if (d.m_ocl) ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(d.m_ocl, this.getObject(), this.getObject())
  }

  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    if (other === null || other.isEffectivelyDead()) return

    if (this.m_virtualMinesRemaining === 0) return

    const obj = this.getObject()!
    const d = this.getMinefieldBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()

    // is this guy in our immune list?
    // NOTE NOTE NOTE, must always do this check FIRST so that 'collideTime' is updated...
    for (let i = 0; i < MAX_IMMUNITY; ++i) {
      if (this.m_immunes[i]!.id === other.getID()) {
        this.m_immunes[i]!.collideTime = now
        return
      }
    }

    if (!d.m_workersDetonate) {
      // infantry+dozer=worker.
      if (other.isKindOf(KindOfType.KINDOF_INFANTRY) && other.isKindOf(KindOfType.KINDOF_DOZER)) return
    }

    let requiredMask = 0
    const r = obj.getRelationship(other)
    if (r === Relationship.ALLIES) requiredMask = 1 << Relationship.ALLIES
    else if (r === Relationship.ENEMIES) requiredMask = 1 << Relationship.ENEMIES
    else if (r === Relationship.NEUTRAL) requiredMask = 1 << Relationship.NEUTRAL
    if ((d.m_detonatedBy & requiredMask) === 0) return

    // are we active?
    if (this.m_scootFramesLeft > 0) return

    // things that are in the process of clearing mines are immune to mine detonation,
    // even if we aren't the specific mine they are trying to clear. (however, they must
    // have a real mine they area trying to clear... it's possible they could be trying to
    // clear a position where there is no mine, in which case we grant them no immunity, muwahahaha)
    const otherAI = other.getAI()
    if (otherAI && otherAI.isClearingMines() && otherAI.getGoalObject() !== null) {
      // mine-clearers are granted immunity to us for as long as they continuously
      // collide, even if no longer clearing mines. (this prevents the problem
      // of a guy who touches two close-together mines while clearing, then puts up his
      // detector and is blown to smithereens by the other one.)
      for (let i = 0; i < MAX_IMMUNITY; ++i) {
        if (this.m_immunes[i]!.id === ObjectID.INVALID_ID || this.m_immunes[i]!.id === other.getID()) {
          this.m_immunes[i]!.id = other.getID()
          this.m_immunes[i]!.collideTime = now

          // wake up
          this.setWakeFrame(obj, this.calcSleepTime())

          break
        }
      }
      return
    }

    // if we detonated another one nearby, we have to move a little bit to detonate another one.
    let found = false
    for (const it of this.m_detonators) {
      if (other.getID() === it.id) {
        found = true
        const distSqr = calcDistSquared(other.getPosition()!, it.where)
        if (distSqr <= sqr(d.m_repeatDetonateMoveThresh)) {
          // too close. punt for now.
          return
        } else {
          // far enough. update the loc, then break out and blow up.
          it.where.set(other.getPosition()!)
          break
        }
      }
    }
    if (!found) {
      // add him to the list.
      const detInfo = new MinefieldBehavior_DetonatorInfo()
      detInfo.id = other.getID()
      detInfo.where.set(other.getPosition()!)
      this.m_detonators.push(detInfo)
    }

    const detPt = other.getPosition()!.clone()
    obj.getGeometryInfo().clipPointToFootprint(obj.getPosition()!, detPt)
    this.detonateOnce(detPt)
  }

  onDamage(damageInfo: DamageInfo | null): void {
    if (this.m_ignoreDamage) return

    const d = this.getMinefieldBehaviorModuleData()

    // detonate as many times as neccessary for our virtual mine count to match our health
    const body = this.getObject()!.getBodyModule()!

    for (;;) {
      const virtualMinesExpectedF = fround(fround(fround(d.m_numVirtualMines) * body.getHealth()) / body.getMaxHealth())
      // An Int in the C++, but each comparison with it is one of UnsignedInt.
      let virtualMinesExpected =
        (damageInfo!.in.m_damageType === DamageType.DAMAGE_HEALING ? REAL_TO_INT_FLOOR(virtualMinesExpectedF) : REAL_TO_INT_CEIL(virtualMinesExpectedF)) >>> 0
      if (virtualMinesExpected > d.m_numVirtualMines) virtualMinesExpected = d.m_numVirtualMines
      if (this.m_virtualMinesRemaining < virtualMinesExpected) {
        this.m_virtualMinesRemaining = virtualMinesExpected
      } else if (this.m_virtualMinesRemaining > virtualMinesExpected) {
        if (this.m_draining && damageInfo!.in.m_sourceID === this.getObject()!.getID() && damageInfo!.in.m_damageType === DamageType.DAMAGE_UNRESISTABLE) {
          // don't detonate.... just ditch a mine
          --this.m_virtualMinesRemaining
        } else {
          this.detonateOnce(this.getObject()!.getPosition()!)
        }
      } else {
        break
      }
    }

    if (this.m_virtualMinesRemaining === 0) {
      // oops, if someone did weapon damage they may have nuked our health to zero,
      // which would be bad if we regen. prevent this. (srj)
      if (this.m_regenerates && body.getHealth() < MIN_HEALTH) body.internalChangeHealth(fround(MIN_HEALTH - body.getHealth()))

      this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
      this.getObject()!.setStatus(maskedMask)
    } else {
      this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
      this.getObject()!.clearStatus(maskedMask)
    }
  }

  onHealing(damageInfo: DamageInfo | null): void {
    this.onDamage(damageInfo)
  }

  onDie(damageInfo: DamageInfo | null): void {
    G.TheGameLogic!.destroyObject(this.getObject())
  }

  disarm(): void {
    if (!this.m_regenerates) {
      G.TheGameLogic!.destroyObject(this.getObject())
      return
    }

    const body = this.getObject()!.getBodyModule()!
    const desired = MIN_HEALTH
    const amount = fround(body.getHealth() - desired)

    this.m_ignoreDamage = true

    // can't use internalChangeHealth, AutoHeal won't work unless we go thru normal damage stuff
    const extraDamageInfo = new DamageInfo()
    extraDamageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
    extraDamageInfo.in.m_deathType = DeathType.DEATH_NONE
    extraDamageInfo.in.m_sourceID = this.getObject()!.getID()
    extraDamageInfo.in.m_amount = amount
    this.getObject()!.attemptDamage(extraDamageInfo)

    this.m_ignoreDamage = false

    this.m_virtualMinesRemaining = 0
    this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
    this.getObject()!.setStatus(maskedMask)
  }

  setScootParms(start: Coord3D, end: Coord3D): void {
    const obj = this.getObject()!
    const d = this.getMinefieldBehaviorModuleData()
    let scootFromStartingPointTime = d.m_scootFromStartingPointTime

    const endOnGround = end.clone()
    endOnGround.z = G.TheTerrainLogic!.getGroundHeight(endOnGround.x, endOnGround.y)
    if (start.z > endOnGround.z) {
      // figure out how long it will take to fall, and replace scoot time with that
      const fallingTime = REAL_TO_INT_CEIL(fround(Math.sqrt(fround(fround(2 * fround(start.z - endOnGround.z)) / Math.abs(G.TheWritableGlobalData!.m_gravity))))) >>> 0
      // we can scoot after we land, but don't want to stop scooting before we land
      if (scootFromStartingPointTime < fallingTime) scootFromStartingPointTime = fallingTime
    }

    if (scootFromStartingPointTime === 0) {
      obj.setPosition(endOnGround)
      this.m_scootFramesLeft = 0
    } else {
      // x = x0 + vt + 0.5at^2
      // thus 2(dx - vt)/t^2 = a
      const dx = fround(endOnGround.x - start.x)
      const dy = fround(endOnGround.y - start.y)
      const dz = fround(endOnGround.z - start.z)
      const dist = fround(Math.sqrt(fround(sqr(dx) + sqr(dy))))
      if (dist <= fround(0.1) && Math.abs(dz) <= fround(0.1)) {
        obj.setPosition(endOnGround)
        this.m_scootFramesLeft = 0
      } else {
        const t = fround(scootFromStartingPointTime)
        const scootFromStartingPointSpeed = fround(dist / t)
        const accelMag = Math.abs(fround(fround(2 * fround(dist - fround(scootFromStartingPointSpeed * t))) / sqr(t)))
        const dxNorm = dist <= fround(0.1) ? 0 : fround(dx / dist)
        const dyNorm = dist <= fround(0.1) ? 0 : fround(dy / dist)
        // m_scootVel.z stays what it was, as in the C++.
        this.m_scootVel.x = fround(dxNorm * scootFromStartingPointSpeed)
        this.m_scootVel.y = fround(dyNorm * scootFromStartingPointSpeed)
        this.m_scootAccel.x = fround(-dxNorm * accelMag)
        this.m_scootAccel.y = fround(-dyNorm * accelMag)
        this.m_scootAccel.z = G.TheWritableGlobalData!.m_gravity
        obj.setPosition(start)
        this.m_scootFramesLeft = scootFromStartingPointTime

        // we need to wake ourselves up because we could be lying here sleeping forever
        this.setWakeFrame(obj, this.calcSleepTime())
      }
    }
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // mines remaining
    xfer!.xferUnsignedInt(refTo(this, 'm_virtualMinesRemaining'))

    // next death check frame
    xfer!.xferUnsignedInt(refTo(this, 'm_nextDeathCheckFrame'))

    // scoot frames left
    xfer!.xferUnsignedInt(refTo(this, 'm_scootFramesLeft'))

    // scoot velocity
    xfer!.xferCoord3D(this.m_scootVel)

    // scoot acceleration
    xfer!.xferCoord3D(this.m_scootAccel)

    xfer!.xferBool(refTo(this, 'm_ignoreDamage'))
    xfer!.xferBool(refTo(this, 'm_regenerates'))
    xfer!.xferBool(refTo(this, 'm_draining'))

    // immunities
    const maxImmunity = ref<number>(MAX_IMMUNITY)
    xfer!.xferUnsignedByte(maxImmunity)
    if (maxImmunity.value !== MAX_IMMUNITY) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < maxImmunity.value; ++i) {
      // object id
      xfer!.xferObjectID(refTo(this.m_immunes[i]!, 'id'))

      // collide time
      xfer!.xferUnsignedInt(refTo(this.m_immunes[i]!, 'collideTime'))
    }

    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.m_detonators.length = 0
  }
}

export class MinefieldBehavior_ImmuneInfo {
  id: ObjectID = ObjectID.INVALID_ID
  collideTime: number = 0
}

export class MinefieldBehavior_DetonatorInfo {
  id: ObjectID = ObjectID.INVALID_ID
  where: Coord3D = new Coord3D()
}

function calcDistSquared(a: Coord3D, b: Coord3D): number {
  return fround(fround(sqr(fround(a.x - b.x)) + sqr(fround(a.y - b.y))) + sqr(fround(a.z - b.z)))
}
