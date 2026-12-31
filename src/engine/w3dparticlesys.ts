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

// Translated to TypeScript and changed: W3DParticleSys.h and W3DParticleSys.cpp.

import {
  AABoxClass, Crate, G, GameClientRandomValueReal, PI, type Particle, ParticlePriorityType, ParticleRows, type ParticleSystem, ParticleSystemInfo_ParticleShaderType,
  ParticleSystemManager, PointGroupClass, PointGroupClass_FlagsType, type RenderInfoClass, ShaderClass, StreakLineClass, W3DDisplay, type W3DSmudgeManager, type W3DSnowManager,
  WW3D,
} from './all.ts'

const fround = Math.fround
const MAX_POINTS_PER_GROUP = 512
/** Those that are gathered, and one system more. */
const MAX_POINTS = 2 * MAX_POINTS_PER_GROUP + 1

const bbox = new AABoxClass()

/** The shader of a system. The default of the C++ is to leave the one of the system before. */
function getParticleShader(type: ParticleSystemInfo_ParticleShaderType): ShaderClass | null {
  switch (type) {
    case ParticleSystemInfo_ParticleShaderType.ADDITIVE: return ShaderClass._PresetAdditiveSpriteShader
    case ParticleSystemInfo_ParticleShaderType.ALPHA: return ShaderClass._PresetAlphaSpriteShader
    case ParticleSystemInfo_ParticleShaderType.ALPHA_TEST: return ShaderClass._PresetATestSpriteShader
    case ParticleSystemInfo_ParticleShaderType.MULTIPLY: return ShaderClass._PresetMultiplicativeSpriteShader
  }
  return null
}

/** Whether the points of both can be drawn in one go. */
const isDrawnLike = (a: ParticleSystem, b: ParticleSystem): boolean =>
  a.getParticleTypeName() === b.getParticleTypeName() && a.getShaderType() === b.getShaderType() && a.shouldBillboard() === b.shouldBillboard()

/** Cull particle to edges of screen and terrain. */
function isInBox(p: Particle): boolean {
  const { f32, POS, SIZE } = ParticleRows
  const row = p.m_row
  const psize = f32[row + SIZE]!
  const { Center, Extent } = bbox
  return Math.abs(f32[row + POS]! - Center.X) <= Extent.X + psize && Math.abs(f32[row + POS + 1]! - Center.Y) <= Extent.Y + psize && Math.abs(f32[row + POS + 2]! - Center.Z) <= Extent.Z + psize
}

/** W3D implementation of the game particle system manager. */
export class W3DParticleSystemManager extends ParticleSystemManager {
  /** the point group that contains all of the particles */
  private readonly m_pointGroup = new PointGroupClass()
  /** the streak class that contains all of the streaks */
  private readonly m_streakLine = new StreakLineClass()
  /** arrays of particle positions, colors with alpha, sizes, orientations and personalities */
  private readonly m_posBuffer = new Float32Array(MAX_POINTS * 3)
  private readonly m_RGBABuffer = new Float32Array(MAX_POINTS * 4)
  private readonly m_sizeBuffer = new Float32Array(MAX_POINTS)
  private readonly m_angleBuffer = new Uint8Array(MAX_POINTS)
  private readonly m_personalities = new Uint32Array(MAX_POINTS)
  /** The first of the systems whose points lie in the arrays and are not drawn yet, and how many points these are. */
  private m_gathered: ParticleSystem | null = null
  private m_pointCount = 0
  /** if true, it is OK to render */
  private m_readyToRender = false

  override getOnScreenParticleCount(): number { return this.m_onScreenParticleCount }
  override queueParticleRender(): void { this.m_readyToRender = true }

  override doParticles(rinfo: RenderInfoClass): void {
    if (!this.m_readyToRender) return

    // external mechanism must tell us when it's OK to render again...
    this.m_readyToRender = false

    // reset each frame
    this.m_onScreenParticleCount = 0
    this.m_fieldParticleCount = 0

    // Get a bounding box around our visible universe. Bounded by terrain and the sky, so much tighter fitting volume than what's actually visible.
    // This will cull particles falling under the ground.
    G.TheTerrainRenderObject!.getMaximumVisibleBox(rinfo.Camera.Get_Frustum(), bbox, true)

    const systems = this.getSystemsToDraw()
    const taken = Crate.rows?.particles(systems, bbox)
    if (taken) {
      this.m_onScreenParticleCount = taken.all
      this.m_fieldParticleCount = taken.field
      ;(G.TheSnowManager as W3DSnowManager | null)?.render(rinfo)
      return
    }

    let visibleSmudgeCount = 0
    for (const sys of systems) {
      // only look at particle/point style systems, and at those that have any: most wait for their next burst or are where nobody looks
      if (!sys || !sys.getFirstParticle() || sys.isUsingDrawables()) continue

      // temporary hack that checks if texture name starts with "SMUD" - if so, we can assume it's a smudge type
      if (sys.getParticleTypeName().startsWith('SMUD')) visibleSmudgeCount += this.addSmudges(sys)
      else this.renderSystem(sys, rinfo)
    }
    this.flushPoints(rinfo)

    // Draw any particles belonging to weather effects
    ;(G.TheSnowManager as W3DSnowManager | null)?.render(rinfo)

    // Now process screen smudges which are particles that distort the background behind them.
    if (G.TheSmudgeManager) {
      ;(G.TheSmudgeManager as W3DSmudgeManager).render(rinfo)
      G.TheSmudgeManager.reset() // clear all the smudges after rendering since we fill again each frame.
    }
  }

  private addSmudges(sys: ParticleSystem): number {
    if (!G.TheSmudgeManager?.getHardwareSupport() || !G.TheWritableGlobalData!.m_useHeatEffects) return 0
    const set = G.TheSmudgeManager.addSmudgeSet()
    for (let p = sys.getFirstParticle(); p; p = p.m_systemNext) {
      if (!isInBox(p)) continue
      const smudge = set.addSmudgeToSet()
      const pos = p.getPosition()
      smudge.m_pos.Set(pos.x, pos.y, pos.z)
      // The hot air trembles 30 times a second, as in the original: a picture between two frames of the logic (FramePacer) keeps what stands in this smudge.
      if (WW3D.Get_Frame_Time()) {
        const y = GameClientRandomValueReal(fround(-0.03), fround(0.03)) // first, as compilers of C++ take the last argument first
        smudge.m_offset.Set(GameClientRandomValueReal(fround(-0.06), fround(0.06)), y)
      }
      smudge.m_size = ParticleRows.f32[p.m_row + ParticleRows.SIZE]!
      smudge.m_opacity = ParticleRows.f32[p.m_row + ParticleRows.ALPHA]!
    }
    return set.getUsedSmudgeCount()
  }

  private renderSystem(sys: ParticleSystem, rinfo: RenderInfoClass): void {
    const isStreak = sys.isUsingStreak()
    const isAlone = isStreak || sys.getVolumeParticleDepth() > 1
    const last = this.m_gathered
    if (last !== null && (isAlone || this.m_pointCount > MAX_POINTS_PER_GROUP || !isDrawnLike(sys, last))) this.flushPoints(rinfo)

    const count = this.addPoints(sys)
    if (count === 0) return // this system has no particles to render
    if (sys.getPriority() === ParticlePriorityType.AREA_EFFECT && sys.m_isGroundAligned) this.m_fieldParticleCount += count
    this.m_onScreenParticleCount += count

    this.m_gathered ??= sys
    if (!isAlone) return
    if (isStreak && count >= 2) this.renderStreak(sys, count, rinfo)
    this.flushPoints(rinfo)
  }

  /** Adds the particles of a system that can be seen to those that are gathered. Returns their number. */
  private addPoints(sys: ParticleSystem): number {
    const { m_RGBABuffer, m_angleBuffer, m_personalities, m_posBuffer, m_sizeBuffer } = this
    const { f32, ALPHA, ANGLE_Z, COLOR, POS, SIZE } = ParticleRows
    const first = this.m_pointCount
    let count = first
    for (let p = sys.getFirstParticle(); p && count < first + MAX_POINTS_PER_GROUP; p = p.m_systemNext) {
      if (!isInBox(p)) continue
      const row = p.m_row
      m_personalities[count] = p.getPersonality()
      m_posBuffer[count * 3] = f32[row + POS]!
      m_posBuffer[count * 3 + 1] = f32[row + POS + 1]!
      m_posBuffer[count * 3 + 2] = f32[row + POS + 2]!
      m_sizeBuffer[count] = f32[row + SIZE]!
      m_RGBABuffer[count * 4] = f32[row + COLOR]!
      m_RGBABuffer[count * 4 + 1] = f32[row + COLOR + 1]!
      m_RGBABuffer[count * 4 + 2] = f32[row + COLOR + 2]!
      m_RGBABuffer[count * 4 + 3] = f32[row + ALPHA]!
      m_angleBuffer[count] = (f32[row + ANGLE_Z]! * 255) / (2 * PI)
      count++
    }
    this.m_pointCount = count
    return count - first
  }

  private renderStreak(sys: ParticleSystem, count: number, rinfo: RenderInfoClass): void {
    const { m_streakLine } = this
    const texture = W3DDisplay.m_assetManager!.Get_Texture(sys.getParticleTypeName())
    const shader = getParticleShader(sys.getShaderType())
    m_streakLine.Reset_Line()
    m_streakLine.Set_Texture(texture)
    if (shader) m_streakLine.Set_Shader(shader)
    m_streakLine.Set_LocsWidthsColors(count, this.m_posBuffer, this.m_sizeBuffer, this.m_RGBABuffer, this.m_personalities)
    m_streakLine.Render(rinfo)
    texture?.Release_Ref() // release reference since it's held by the streak
    this.m_gathered = null
    this.m_pointCount = 0
  }

  /** Draws the points that are gathered. The C++ does it for each system: here systems that follow each other and look alike are drawn together, since in a battle most have only a few particles. */
  private flushPoints(rinfo: RenderInfoClass): void {
    const { m_gathered: sys, m_pointGroup } = this
    if (sys === null) return
    const texture = W3DDisplay.m_assetManager!.Get_Texture(sys.getParticleTypeName())
    const shader = getParticleShader(sys.getShaderType())
    // this catches the particle and volumeparticle cases
    m_pointGroup.Set_Texture(texture)
    m_pointGroup.Set_Flag(PointGroupClass_FlagsType.TRANSFORM, true) // transform to screen space
    if (shader) m_pointGroup.Set_Shader(shader)
    m_pointGroup.Set_Arrays(this.m_posBuffer, this.m_RGBABuffer, null, this.m_sizeBuffer, this.m_angleBuffer, null, this.m_pointCount)
    m_pointGroup.Set_Billboard(sys.shouldBillboard())
    m_pointGroup.Set_Point_Frame(0)
    m_pointGroup.RenderVolumeParticle(rinfo, Math.max(sys.getVolumeParticleDepth(), 1))
    texture?.Release_Ref() // release reference since it's held by the point group
    this.m_gathered = null
    this.m_pointCount = 0
  }
}

/** The scene calls this. */
export function DoParticles(rinfo: RenderInfoClass): void { G.TheParticleSystemManager?.doParticles(rinfo) }
