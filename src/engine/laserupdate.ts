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

// Translated to TypeScript and changed: LaserUpdate.cpp and LaserUpdate.h.

import {
  ClientUpdateModule, Coord3D, DrawableID, type FieldParse, G, INI, Matrix3D, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectShroudStatus, ParticleSystemID, StaticNameKey,
  type Thing, Vector3, type Xfer, XferType, ref, refTo, RTS, WhichTurretType,
} from './all.ts'

const fround = Math.fround

const { INVALID_DRAWABLE_ID } = DrawableID
const { INVALID_PARTICLE_SYSTEM_ID } = ParticleSystemID

const nk = new StaticNameKey('LaserUpdate')

const scratch = {
  oldStartPos: new Coord3D(),
  oldEndPos: new Coord3D(),
  startPosMatrix: new Matrix3D(),
  posToUse: new Coord3D(),
}

const dataFieldParse: readonly FieldParse<LaserUpdateModuleData>[] = [
  ['MuzzleParticleSystem', INI.parseAsciiString, null, 'm_particleSystemName'],
  ['TargetParticleSystem', INI.parseAsciiString, null, 'm_targetParticleSystemName'],
  ['PunchThroughScalar', INI.parseReal, null, 'm_punchThroughScalar'],
  ['ParentFireBoneName', INI.parseAsciiString, null, 'm_parentFireBoneName'], // in Generals only, as the next one
  ['ParentFireBoneOnTurret', INI.parseAsciiString, null, 'm_parentFireBoneOnTurret'],
  [null, null, null, 0],
]

export class LaserUpdateModuleData extends ModuleData {
  /** Used for the muzzle flare while laser active. */
  m_particleSystemName = ''
  /** Used for the target effect while laser active. */
  m_targetParticleSystemName = ''
  /** If non-zero, length modifier when we used to have a target object and now don't */
  m_punchThroughScalar = 0
  /** The bone of whoever fires that the beam comes from. Zero Hour has it in the weapon. */
  m_parentFireBoneName = ''
  /** The C++ reads a text into this flag and then asks whether its first byte is 0. So it holds whenever the data names it, also with No. */
  m_parentFireBoneOnTurret = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** How wide a laser is while it grows and decays. From LaserUpdate.h and LaserUpdate.cpp of GeneralsX: there LaserUpdate has one, and so has the particle uplink cannon, so that its damage does not depend on when the client draws. */
export class LaserRadiusUpdate {
  m_widening = false
  m_decaying = false
  m_widenStartFrame = 0
  m_widenFinishFrame = 0
  m_currentWidthScalar = 1
  m_decayStartFrame = 0
  m_decayFinishFrame = 0

  set(that: LaserRadiusUpdate): this {
    this.m_widening = that.m_widening
    this.m_decaying = that.m_decaying
    this.m_widenStartFrame = that.m_widenStartFrame
    this.m_widenFinishFrame = that.m_widenFinishFrame
    this.m_currentWidthScalar = that.m_currentWidthScalar
    this.m_decayStartFrame = that.m_decayStartFrame
    this.m_decayFinishFrame = that.m_decayFinishFrame
    return this
  }

  initRadius(sizeDeltaFrames: number): void {
    if (sizeDeltaFrames > 0) {
      this.m_widening = true
      this.m_widenStartFrame = G.TheGameLogic!.getFrame()
      this.m_widenFinishFrame = (this.m_widenStartFrame + sizeDeltaFrames) >>> 0
      this.m_currentWidthScalar = 0
    } else if (sizeDeltaFrames < 0) {
      this.m_decaying = true
      this.m_decayStartFrame = G.TheGameLogic!.getFrame()
      this.m_decayFinishFrame = (this.m_decayStartFrame - sizeDeltaFrames) >>> 0
      this.m_currentWidthScalar = 1
    }
  }

  updateRadius(): boolean {
    let updated = false
    if (this.m_decaying) {
      const now = G.TheGameLogic!.getFrame()
      this.m_currentWidthScalar = fround(1 - fround(fround((now - this.m_decayStartFrame) >>> 0) / fround((this.m_decayFinishFrame - this.m_decayStartFrame) >>> 0)))
      updated = true
      if (this.m_currentWidthScalar <= 0) this.m_currentWidthScalar = 0
    } else if (this.m_widening) {
      // We need to resize our laser width based on the growth ratio completed.
      const now = G.TheGameLogic!.getFrame()
      this.m_currentWidthScalar = fround(fround((now - this.m_widenStartFrame) >>> 0) / fround((this.m_widenFinishFrame - this.m_widenStartFrame) >>> 0))
      updated = true
      if (this.m_currentWidthScalar >= 1) {
        this.m_currentWidthScalar = 1
        this.m_widening = false
      }
    }
    return updated
  }

  setDecayFrames(decayFrames: number): void {
    if (decayFrames > 0) {
      this.m_decaying = true
      this.m_decayStartFrame = G.TheGameLogic!.getFrame()
      this.m_decayFinishFrame = (this.m_decayStartFrame + decayFrames) >>> 0
      this.m_currentWidthScalar = 1
    }
  }

  xfer(xfer: Xfer): void {
    xfer.xferBool(refTo(this, 'm_widening'))
    xfer.xferBool(refTo(this, 'm_decaying'))
    xfer.xferUnsignedInt(refTo(this, 'm_widenStartFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_widenFinishFrame'))
    xfer.xferReal(refTo(this, 'm_currentWidthScalar'))
    xfer.xferUnsignedInt(refTo(this, 'm_decayStartFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_decayFinishFrame'))
  }

  getWidthScale(): number { return this.m_currentWidthScalar }
}

/** Where a laser begins and ends and how wide it is. The drawable has it, and not the object. */
export class LaserUpdate extends ClientUpdateModule {
  m_startPos = new Coord3D()
  m_endPos = new Coord3D()
  m_parentID: DrawableID = INVALID_DRAWABLE_ID
  m_targetID: DrawableID = INVALID_DRAWABLE_ID
  m_dirty = false
  m_particleSystemID: ParticleSystemID = INVALID_PARTICLE_SYSTEM_ID
  m_targetParticleSystemID: ParticleSystemID = INVALID_PARTICLE_SYSTEM_ID
  m_parentBoneName = ''
  m_laserRadius = new LaserRadiusUpdate()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    if (this.m_particleSystemID !== INVALID_PARTICLE_SYSTEM_ID) G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_particleSystemID)
    if (this.m_targetParticleSystemID !== INVALID_PARTICLE_SYSTEM_ID) G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_targetParticleSystemID)
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new LaserUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getLaserUpdateModuleData(): LaserUpdateModuleData { return this.getModuleData() as LaserUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new LaserUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, LaserUpdateModuleData.buildFieldParse)
    return data
  }

  /** figures out and sets startPos */
  updateStartPos(): void {
    const oldStartPos = scratch.oldStartPos.set(this.m_startPos)

    if (this.m_parentID === INVALID_DRAWABLE_ID) return // Can't update if not told to update

    const parentDrawable = G.TheGameClient!.findDrawableByID(this.m_parentID)
    if (parentDrawable === null) return // Can't update if no one to ask

    if (this.m_parentBoneName !== '') {
      const startPosMatrix = scratch.startPosMatrix

      if (!parentDrawable.getCurrentWorldspaceClientBonePositions(this.m_parentBoneName, startPosMatrix)) {
        // failed to find the required bone, so set the position to the drawable
        this.m_startPos.set(parentDrawable.getPosition()!)
        return
      }

      this.m_startPos.x = startPosMatrix.Get_X_Translation()
      this.m_startPos.y = startPosMatrix.Get_Y_Translation()
      this.m_startPos.z = startPosMatrix.Get_Z_Translation()
    } else {
      // Just use parent position
      this.m_startPos.set(parentDrawable.getPosition()!)
    }

    if (!this.m_startPos.equals(oldStartPos)) this.m_dirty = true
  }

  /** figures out and sets endPos */
  updateEndPos(): void {
    const data = this.getLaserUpdateModuleData()
    const oldEndPos = scratch.oldEndPos.set(this.m_endPos)

    if (this.m_targetID === INVALID_DRAWABLE_ID) return // Can't update if not told to update

    const targetDrawable = G.TheGameClient!.findDrawableByID(this.m_targetID)
    const targetObject = targetDrawable && targetDrawable.getObject()
    const targetDead = targetObject ? targetObject.isEffectivelyDead() : false
    if (targetDrawable === null || targetDead) {
      // If here, we used to track something, but now it is gone.  So make our end point pierce through
      // the old spot, and then stop trying to find a target Drawable
      if (data.m_punchThroughScalar > 0) {
        const start = new Vector3(this.m_startPos.x, this.m_startPos.y, this.m_startPos.z)
        const laserVector = new Vector3(this.m_endPos.x, this.m_endPos.y, this.m_endPos.z)
        laserVector.minusEquals(start)
        laserVector.timesEquals(data.m_punchThroughScalar)
        laserVector.plusEquals(start)
        this.m_endPos.x = laserVector.X
        this.m_endPos.y = laserVector.Y
        this.m_endPos.z = laserVector.Z
      }

      this.m_targetID = INVALID_DRAWABLE_ID
    } else {
      this.m_endPos.set(targetDrawable.getPosition()!)
    }

    if (!this.m_endPos.equals(oldEndPos)) this.m_dirty = true
  }

  override clientUpdate(): void {
    this.updateStartPos()
    this.updateEndPos()

    if (this.m_laserRadius.updateRadius()) this.m_dirty = true
  }

  /** Actually puts the laser in the world. */
  initLaser(parent: Object | null, target: Object | null, startPos: Coord3D | null, endPos: Coord3D | null, parentBoneName: string, sizeDeltaFrames = 0): void {
    const data = this.getLaserUpdateModuleData()

    this.m_laserRadius.initRadius(sizeDeltaFrames)

    // Write down the bone name override
    this.m_parentBoneName = parentBoneName

    // Record IDs if we have them, then figure out starting points
    if (RTS.GENERALS && parent && data.m_parentFireBoneName !== '') {
      const found = data.m_parentFireBoneOnTurret !== ''
        ? parent.getSingleLogicalBonePositionOnTurret(WhichTurretType.TURRET_MAIN, data.m_parentFireBoneName, this.m_startPos, null)
        : parent.getSingleLogicalBonePosition(data.m_parentFireBoneName, this.m_startPos, null)
      if (!found) {
        G.TheGameClient!.destroyDrawable(this.getDrawable())
        return
      }
    } else if (parent && !RTS.GENERALS) {
      // If a source object, use it
      if (parent.getDrawable()) this.m_parentID = parent.getDrawable()!.getID()

      this.updateStartPos()
    } else if (startPos) {
      // or just use what they gave
      this.m_startPos.set(startPos)
    } else {
      // if they gave nothing, then we are screwed
      G.TheGameClient!.destroyDrawable(this.getDrawable())
      return
    }

    if (target && !endPos) {
      // If a target object, use it (unless we override it!)
      if (target.getDrawable()) this.m_targetID = target.getDrawable()!.getID()

      this.m_endPos.set(target.getPosition()!)
    } else if (endPos) {
      // just use what they gave, no override here
      this.m_endPos.set(endPos)
    } else {
      // if they gave nothing, then we are screwed
      G.TheGameClient!.destroyDrawable(this.getDrawable())
      return
    }

    // Create special particle systems
    if (this.m_particleSystemID === INVALID_PARTICLE_SYSTEM_ID) {
      const localPlayer = G.ThePlayerList!.getLocalPlayer()!

      // Make sure the laser flare is visible to the player. If no parent, assume laser owner will handle it.
      if (!parent || RTS.GENERALS || parent.getShroudedStatus(localPlayer.getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) {
        // If we don't have a particle system for the lense flare (muzzle flare), create it.
        if (data.m_particleSystemName !== '') {
          const tmp = G.TheParticleSystemManager!.findTemplate(data.m_particleSystemName)
          if (tmp) {
            const system = G.TheParticleSystemManager!.createParticleSystem(tmp)
            if (system) this.m_particleSystemID = system.getSystemID()
          }
        }

        // If we don't have a particle system for the target effect, create it.
        if (data.m_targetParticleSystemName !== '') {
          const tmp = G.TheParticleSystemManager!.findTemplate(data.m_targetParticleSystemName)
          if (tmp) {
            const system = G.TheParticleSystemManager!.createParticleSystem(tmp)
            if (system) this.m_targetParticleSystemID = system.getSystemID()
          }
        }
      }
    }

    // Adjust the position of any existing particle system.
    if (this.m_particleSystemID !== INVALID_PARTICLE_SYSTEM_ID) {
      const system = G.TheParticleSystemManager!.findParticleSystem(this.m_particleSystemID)
      if (system) system.setPosition(this.m_startPos)
    }

    if (this.m_targetParticleSystemID !== INVALID_PARTICLE_SYSTEM_ID) {
      const system = G.TheParticleSystemManager!.findParticleSystem(this.m_targetParticleSystemID)
      if (system) system.setPosition(this.m_endPos)
    }

    // Important! Set the laser position to the average of both points or else
    // it probably won't get rendered!!!
    // And as a client update, we cannot set the logic position.
    const posToUse = scratch.posToUse
    if (parent === null || RTS.GENERALS) {
      posToUse.set(startPos!)
      posToUse.add(endPos!)
      posToUse.scale(0.5)
    } else {
      posToUse.set(parent.getPosition()!)
    }

    const draw = this.getDrawable()
    if (draw) draw.setPosition(posToUse)
    if (RTS.GENERALS) draw?.getObject()?.setPosition(posToUse)

    this.m_dirty = true
  }

  getLaserRadiusUpdate(): LaserRadiusUpdate { return this.m_laserRadius }
  setDecayFrames(decayFrames: number): void { this.m_laserRadius.setDecayFrames(decayFrames) }
  getWidthScale(): number { return this.m_laserRadius.getWidthScale() }

  getStartPos(): Coord3D { return this.m_startPos }
  getEndPos(): Coord3D { return this.m_endPos }

  getTemplateLaserRadius(): number {
    const draw = this.getDrawable()!
    for (const d of draw.getDrawModules()) {
      const ldi = d.getLaserDrawInterface()
      if (ldi) {
        // While it appears the logic is accessing client data, it is actually accessing template module
        // data from the client. This value is INI constant thus can't change. It's grouped with other
        // laser defining attributes and having it there makes it easier for artists.
        return ldi.getLaserTemplateWidth()
      }
    }
    return 0
  }

  getCurrentLaserRadius(): number { return fround(this.getTemplateLaserRadius() * this.getWidthScale()) }

  setDirty(dirty: boolean): void { this.m_dirty = dirty }
  isDirty(): boolean { return this.m_dirty }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferCoord3D(this.m_startPos)
    xfer!.xferCoord3D(this.m_endPos)
    xfer!.xferBool(refTo(this, 'm_dirty'))
    xfer!.xferUser_Ref(refTo(this, 'm_particleSystemID'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_targetParticleSystemID'), XferType.Enum)
    this.m_laserRadius.xfer(xfer!)
    if (RTS.GENERALS) return
    xfer!.xferDrawableID(refTo(this, 'm_parentID'))
    xfer!.xferDrawableID(refTo(this, 'm_targetID'))
    xfer!.xferAsciiString(refTo(this, 'm_parentBoneName'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
