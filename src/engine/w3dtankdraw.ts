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

// Translated to TypeScript and changed: W3DTankDraw.h and W3DTankDraw.cpp.
//
// Taken over from the reference: the two particle systems are held by their numbers, since the manager may delete them, and are made when the tank is drawn, not in the
// constructor, where a saved game that is loaded afterwards brings systems with the same numbers.

import {
  Coord3D, type Drawable, type FieldParse, G, INI, type Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ParticleSystemID,
  PhysicsTurningType, type LinearOffsetTextureMapperClass, type RenderObjClass, RenderObjClass_CLASSID_MESH, RenderObjClass_USER_DATA_MATERIAL_OVERRIDE, StaticNameKey, TextureMapperClass_MAPPER_ID_LINEAR_OFFSET, type Thing, Vector2,
  W3DModelDraw, W3DModelDrawModuleData,
  type Xfer, ref, startsWithNoCase, sum2,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DTankDraw')

const dataFieldParse: readonly FieldParse<W3DTankDrawModuleData>[] = [
  ['TreadDebrisLeft', INI.parseAsciiString, null, 'm_treadDebrisNameLeft'],
  ['TreadDebrisRight', INI.parseAsciiString, null, 'm_treadDebrisNameRight'],
  ['TreadAnimationRate', INI.parseVelocityReal, null, 'm_treadAnimationRate'],
  ['TreadPivotSpeedFraction', INI.parseReal, null, 'm_treadPivotSpeedFraction'],
  ['TreadDriveSpeedFraction', INI.parseReal, null, 'm_treadDriveSpeedFraction'],
  [null, null, null, 0],
]

export class W3DTankDrawModuleData extends W3DModelDrawModuleData {
  m_treadDebrisNameLeft = 'TrackDebrisDirtLeft'
  m_treadDebrisNameRight = 'TrackDebrisDirtRight'
  /** amount of tread texture to scroll per sec.  1.0 == full width. */
  m_treadAnimationRate = 0
  /** fraction of locomotor speed below which we allow pivoting. */
  m_treadPivotSpeedFraction = fround(0.6)
  /** fraction of locomotor speed below which treads stop animating. */
  m_treadDriveSpeedFraction = fround(0.3)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

// types of treads for different vehicles
export const TREAD_LEFT = 0
export const TREAD_RIGHT = 1
export const TREAD_MIDDLE = 2
export const MAX_TREADS_PER_TANK = 4

/** Used to set current uv scroll amount: who draws finds it as the user data of the tread. */
export class RenderObjClass_Material_Override {
  /** ID used to identify this structure from a pointer to it. */
  readonly Struct_ID = RenderObjClass_USER_DATA_MATERIAL_OVERRIDE
  customUVOffset = new Vector2(0, 0)
}

export class TreadObjectInfo {
  /** sub-object for tread */
  m_robj: RenderObjClass | null = null
  /** kind of tread */
  m_type = TREAD_LEFT
  m_materialSettings = new RenderObjClass_Material_Override()
}

/** ensures that the offset is in [0, 1] range */
export function setTreadOffset(tread: TreadObjectInfo, offset_u: number): void {
  tread.m_materialSettings.customUVOffset.Set(fround(offset_u - Math.floor(offset_u)), 0)
}

/** The body of updateTreadObjects, which W3DTankTruckDraw has as well, there without sides. Gives the number of treads. */
export function findTreads(robj: RenderObjClass, treads: readonly TreadObjectInfo[], withSides: boolean): number {
  let treadCount = 0
  for (let i = 0; i < robj.Get_Num_Sub_Objects() && treadCount < MAX_TREADS_PER_TANK; i++) {
    const subObj = robj.Get_Sub_Object(i)
    if (!subObj || subObj.Class_ID() !== RenderObjClass_CLASSID_MESH) continue
    // Check if subobject name starts with "TREADS".
    const dot = subObj.Get_Name().indexOf('.')
    const meshName = subObj.Get_Name().slice(dot + 1)
    if (dot === -1 || !startsWithNoCase(meshName, 'TREADS')) continue
    // check if sub-object has the correct material to do texture scrolling.
    const mat = subObj.Get_Material_Info()
    if (!mat) continue
    // The C++ writes on behind the last place when the materials of one mesh fill it.
    for (let j = 0; j < mat.Vertex_Material_Count() && treadCount < MAX_TREADS_PER_TANK; j++) {
      const mapper = mat.Peek_Vertex_Material(j).Peek_Mapper() as LinearOffsetTextureMapperClass | null
      if (mapper && mapper.Mapper_ID() === TextureMapperClass_MAPPER_ID_LINEAR_OFFSET) {
        mapper.Set_UV_Offset_Delta(new Vector2(0, 0)) // disable automatic scrolling
        const tread = treads[treadCount]!
        tread.m_robj = subObj
        tread.m_type = TREAD_MIDDLE // default type
        subObj.Set_User_Data(tread.m_materialSettings) // tell W3D about custom material settings
        tread.m_materialSettings.customUVOffset.Set(0, 0)
        if (withSides) {
          // check next character after 'TREADS'
          switch (meshName[6]) {
            case 'L':
            case 'l':
              tread.m_type = TREAD_LEFT
              break
            case 'R':
            case 'r':
              tread.m_type = TREAD_RIGHT
              break
          }
        }
        treadCount++
      }
    }
  }
  return treadCount
}

/** From the reference. */
function createParticleSystem(name: string, drawable: Drawable | null): ParticleSystemID {
  const sysTemplate = G.TheParticleSystemManager!.findTemplate(name)
  const particleSys = sysTemplate ? G.TheParticleSystemManager!.createParticleSystem(sysTemplate) : null
  if (!particleSys) return ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID

  particleSys.attachToDrawable(drawable)
  // important: mark it as do-not-save, since we'll just re-create it when we reload.
  particleSys.setSaveable(false)
  // they come into being stopped.
  particleSys.stop()

  return particleSys.getSystemID()
}

/** scratch for doDrawModule */
const velMult = new Coord3D()
const dir = new Coord3D()

/** Draws a tank: treads that move and throw up dirt. */
export class W3DTankDraw extends W3DModelDraw {
  /** debris emitters for when tank is moving: left and right */
  m_treadDebrisIDs: ParticleSystemID[] = [ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID, ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID]
  m_prevRenderObj: RenderObjClass | null = null
  m_treads = Array.from({ length: MAX_TREADS_PER_TANK }, () => new TreadObjectInfo())
  m_treadCount = 0
  /** orientation of tank last time it was drawn. Assume all things face along x axis when created. */
  m_lastDirection = new Coord3D(1, 0, 0)

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    this.tossTreadEmitters()
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DTankDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DTankDrawModuleData(): W3DTankDrawModuleData { return this.getModuleData() as W3DTankDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DTankDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DTankDrawModuleData.buildFieldParse)
    return data
  }

  /** tossEmitters of the original */
  tossTreadEmitters(): void {
    for (let i = 0; i < this.m_treadDebrisIDs.length; ++i) {
      const particleSys = G.TheParticleSystemManager!.findParticleSystem(this.m_treadDebrisIDs[i]!)
      if (particleSys) {
        particleSys.attachToObject(null)
        particleSys.destroy_ParticleSystem()
      }
      this.m_treadDebrisIDs[i] = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
    }
  }

  /** createEmitters of the original */
  createTreadEmitters(): void {
    const data = this.getW3DTankDrawModuleData()
    const ids = this.m_treadDebrisIDs
    if (ids[0] === ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) ids[0] = createParticleSystem(data.m_treadDebrisNameLeft, this.getDrawable())
    if (ids[1] === ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) ids[1] = createParticleSystem(data.m_treadDebrisNameRight, this.getDrawable())
  }

  /** start creating debris from the tank treads */
  startMoveDebris(): void {
    if (this.getDrawable()!.isDrawableEffectivelyHidden()) return
    for (const id of this.m_treadDebrisIDs) G.TheParticleSystemManager!.findParticleSystem(id)?.start()
  }

  /** stop creating debris from the tank treads */
  stopMoveDebris(): void {
    for (const id of this.m_treadDebrisIDs) G.TheParticleSystemManager!.findParticleSystem(id)?.stop()
  }

  override setHidden(h: boolean): void {
    super.setHidden(h)
    if (h) this.stopMoveDebris()
  }

  override setFullyObscuredByShroud(fullyObscured: boolean): void {
    if (fullyObscured !== this.getFullyObscuredByShroud()) {
      if (fullyObscured) this.stopMoveDebris()
    }
    super.setFullyObscuredByShroud(fullyObscured)
  }

  /** Update uv coordinates on each tread object to simulate movement */
  updateTreadPositions(uvDelta: number): void {
    // A tread in the middle takes the offset of the one before it, as in the C++, which gives it none.
    let offset_u = 0
    for (let i = 0; i < this.m_treadCount; i++) {
      const tread = this.m_treads[i]!
      if (tread.m_type === TREAD_LEFT) offset_u = fround(tread.m_materialSettings.customUVOffset.X + uvDelta) // this tread needs to scroll forwards
      else if (tread.m_type === TREAD_RIGHT) offset_u = fround(tread.m_materialSettings.customUVOffset.X - uvDelta) // this tread needs to scroll backwards

      setTreadOffset(tread, offset_u)
      offset_u = tread.m_materialSettings.customUVOffset.X
    }
  }

  /** Grab pointers to the sub-meshes for each tread */
  updateTreadObjects(): void {
    const robj = this.getRenderObject()

    // clear all previous tread pointers
    for (let i = 0; i < this.m_treadCount; i++) this.m_treads[i]!.m_robj = null
    this.m_treadCount = 0

    // Make sure this object has defined a speed for tread scrolling.
    if (this.getW3DTankDrawModuleData().m_treadAnimationRate && robj) this.m_treadCount = findTreads(robj, this.m_treads, true)

    this.m_prevRenderObj = robj
  }

  override onRenderObjRecreated(): void {
    this.updateTreadObjects()
  }

  /** Map behavior states into W3D animations. */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    const DEBRIS_THRESHOLD = fround(0.00001)

    let frozen = G.TheTacticalView!.isTimeFrozen() && !G.TheTacticalView!.isCameraMovementFinished()
    frozen = frozen || G.TheScriptEngine!.isTimeFrozenDebug() || G.TheScriptEngine!.isTimeFrozenScript()
    if (frozen) return
    if (this.getRenderObject() === null) return
    if (this.getRenderObject() !== this.m_prevRenderObj) this.updateTreadObjects()

    // get object from logic
    const obj = this.getDrawable()!.getObject()
    if (obj === null) return

    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    const vel = physics.getVelocity()

    // if tank is moving, kick up dust and debris
    let velMag = sum2(vel.x, vel.x, vel.y, vel.y) // only care about moving on the ground

    this.createTreadEmitters()
    if (velMag > DEBRIS_THRESHOLD && !this.getDrawable()!.isDrawableEffectivelyHidden() && !this.getFullyObscuredByShroud()) this.startMoveDebris()
    else this.stopMoveDebris()

    // kick debris higher the faster we move
    velMag = fround(Math.sqrt(velMag))

    velMult.x = fround(fround(0.5 * velMag) + fround(0.1))
    if (velMult.x > 1) velMult.x = 1

    velMult.y = velMult.x

    velMult.z = fround(velMag + fround(0.1))
    if (velMult.z > 1) velMult.z = 1

    for (const id of this.m_treadDebrisIDs) {
      const particleSys = G.TheParticleSystemManager!.findParticleSystem(id)
      if (particleSys) {
        particleSys.setVelocityMultiplier(velMult)
        particleSys.setBurstCountMultiplier(velMult.z)
      }
    }

    // Update movement of treads
    if (this.m_treadCount) {
      const turn = physics.getTurning()
      const treadScrollSpeed = this.getW3DTankDrawModuleData().m_treadAnimationRate
      const maxSpeed = obj.getAIUpdateInterface()!.getCurLocomotorSpeed()

      // For optimization sake, we only do complex tread scrolling when tank
      // is mostly stationary and turning
      if (turn !== PhysicsTurningType.TURN_NONE && fround(physics.getVelocityMagnitude() / maxSpeed) < this.getW3DTankDrawModuleData().m_treadPivotSpeedFraction) {
        // Check if we have turned enough since last draw to require animation
        obj.getUnitDirectionVector2D_Coord3D(dir)
        const angleToGoal = sum2(dir.x, this.m_lastDirection.x, dir.y, this.m_lastDirection.y)

        // check if difference in angle cosines is greater than some cutoff.
        if (Math.abs(fround(1 - angleToGoal)) > fround(0.00001)) {
          if (turn === PhysicsTurningType.TURN_NEGATIVE) this.updateTreadPositions(-treadScrollSpeed) // turning right
          else this.updateTreadPositions(treadScrollSpeed) // turning left
        }
        this.m_lastDirection.set(dir) // update for next frame
      } else if (physics.isMotive() && fround(physics.getVelocityMagnitude() / maxSpeed) >= this.getW3DTankDrawModuleData().m_treadDriveSpeedFraction) {
        // do simple scrolling based only on speed when tank is moving straight at high speed.
        // we stop scrolling when tank slows down to reduce the appearance of sliding
        // tread scrolling speed was not directly tied into tank velocity because it looked odd
        // under certain situations when tank moved sideways.
        for (let i = 0; i < this.m_treadCount; i++) {
          const tread = this.m_treads[i]!
          setTreadOffset(tread, fround(tread.m_materialSettings.customUVOffset.X - treadScrollSpeed))
        }
      }
    }

    super.doDrawModule(transformMtx)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // John A and Mark W say there is no data to save here
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    // The original makes the emitters anew here. They are made when the tank is drawn.
  }
}
