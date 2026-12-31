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

// Translated to TypeScript and changed: W3DWaterTracks.cpp and W3DWaterTracks.h. Left out: the editor for waves (TestWaterUpdate, saveTracks), with which Electronic Arts made the files of
// the maps, and what only it calls.
//
// Waves that run up a beach and back. The sums for their corners are only drawn, so nothing is rounded before it stands in the vertices.

import {
  AABoxClass, D3DLOCK_DISCARD, D3DLOCK_NOOVERWRITE, D3DPOINTER, D3DRS_ZBIAS, D3DRS_ZFUNC, D3DTA_CURRENT, D3DTA_TEXTURE, D3DTOP_DISABLE, D3DTOP_MODULATE, D3DTSS_ALPHAARG1, D3DTSS_ALPHAARG2,
  D3DTSS_ALPHAOP, D3DTSS_COLORARG1, D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTS_WORLD, D3DCMP_EQUAL, D3DCMP_LESSEQUAL, D3D_OK, DX8IndexBufferClass, DX8VertexBufferClass,
  DX8VertexBufferClass_UsageType, DX8Wrapper, DX8_FVF_XYZDUV1, File_access, File_seekMode, G, IndexBufferClass_WriteLockClass, Matrix3D, PI, REAL_TO_INT, ShaderClass, ShaderClass_CullModeType,
  SphereClass, Vector2, Vector3, VertexMaterialClass, VertexMaterialClass_PresetType, W3DShaderManager, W3DShaderManager_ShaderTypes, WW3DAssetManager, type RenderInfoClass, type TextureClass,
  type WaterTransparencySetting, ref,
} from './all.ts'

const fround = Math.fround

// number of vertex pages allocated - allows double buffering of vertex updates.
// while one is being rendered, another is being updated.  Improves HW parallelism.
const WATER_VB_PAGES = 1000
const WATER_STRIP_X = 2 // vertex resolution of each strip
const WATER_STRIP_Y = 2

export const waveType = {
  WaveTypeFirst: 0, WaveTypePond: 0, WaveTypeOcean: 1,
  WaveTypeCloseOcean: 2, // same as above but appears much closer to beach.
  WaveTypeCloseOceanDouble: 3, // same as above but waves much sloser together.
  WaveTypeRadial: 4, WaveTypeLast: 4, WaveTypeStationary: 5, WaveTypeMax: 6,
} as const
export type waveType = (typeof waveType)[keyof typeof waveType]

interface waveInfo {
  /** final width of of wave when it reaches beach. */
  readonly m_finalWidth: number
  /** final height of wave after it stretched out on beach. */
  readonly m_finalHeight: number
  /** distance away from beach where wave starts. */
  readonly m_waveDistance: number
  readonly m_initialVelocity: number
  /** time to fade out wave after it stops on shore. */
  readonly m_fadeMs: number
  /** fraction of m_finalWidth when wave first appears. */
  readonly m_initialWidthFraction: number
  /** fraction of initial width to use as the initial height. */
  readonly m_initialHeightWidthFraction: number
  /** time for back of wave to continue moving forward after front starts retreating. */
  readonly m_timeToCompress: number
  /** time for second wave to start.  Should always be half of first wave's TotalMs. */
  readonly m_secondWaveTimeOffset: number
  /** name of texture to use on wave. */
  readonly m_textureName: string | null
}

const info = (
  finalWidth: number, finalHeight: number, waveDistance: number, initialVelocity: number, fadeMs: number, initialWidthFraction: number, initialHeightWidthFraction: number, timeToCompress: number,
  secondWaveTimeOffset: number, textureName: string | null,
): waveInfo => ({
  m_finalWidth: finalWidth, m_finalHeight: finalHeight, m_waveDistance: waveDistance, m_initialVelocity: fround(initialVelocity), m_fadeMs: fadeMs,
  m_initialWidthFraction: fround(initialWidthFraction), m_initialHeightWidthFraction: fround(initialHeightWidthFraction), m_timeToCompress: timeToCompress,
  m_secondWaveTimeOffset: secondWaveTimeOffset, m_textureName: textureName,
})

const waveTypeInfo: readonly waveInfo[] = [
  info(28, 18, 25, 0.018, 900, 0.01, 0.18, 1500, 0, 'wave256.tga'), // pond
  info(55, 36, 80, 0.015, 2000, 0.5, 0.18, 1000, 6267, 'wave256.tga'), // ocean
  info(55, 36, 80, 0.015, 2000, 0.05, 0.18, 1000, 6267, 'wave256.tga'), // close ocean
  info(55, 36, 80, 0.015, 4000, 0.01, 0.18, 2000, 6267, 'wave256.tga'), // close ocean double
  info(55, 27, 80, 0.015, 2000, 0.01, 8, 2000, 5367, 'wave256.tga'), // radial
  info(0, 0, 0, 0, 0, 0, 0, 0, 0, null), // stationary
]

/** Where render writes the corners of a wave. */
const vb = new D3DPOINTER()
/** Where a wave is not over water it keeps the height of the one before it, as on the stack of the C++. */
const waterHeight = ref(0)

/** A small breaking wave. WaterTracksRenderSystem makes, draws and reuses them. */
export class WaterTracksObj {
  m_stageZeroTexture: TextureClass | null = null
  m_boundingSphere: SphereClass = new SphereClass()
  m_boundingBox: AABoxClass = new AABoxClass()
  m_type: waveType = waveType.WaveTypeFirst
  m_x: number = 0
  m_y: number = 0
  /** object is bound to owner and accepts new edges */
  m_bound: boolean = false
  /** starting position of wave */
  m_startPos: Vector2 = new Vector2()
  /** direction of wave travel */
  m_waveDir: Vector2 = new Vector2()
  /** direction perpendicular to wave travel */
  m_perpDir: Vector2 = new Vector2()
  // original settings used to create wave
  m_initStartPos: Vector2 = new Vector2()
  m_initEndPos: Vector2 = new Vector2()
  /** time offset when wave is added into the system */
  m_initTimeOffset: number = 0
  /** time for wave to fade out after it stops moving */
  m_fadeMs: number = 0
  /** amount of time to complete full motion */
  m_totalMs: number = 0
  /** amount of time since start of motion */
  m_elapsedMs: number = 0
  /** width of wave segment when it first appears */
  m_waveInitialWidth: number = 0
  /** height of wave segment when it first appears */
  m_waveInitialHeight: number = 0
  /** width of wave segment at full size */
  m_waveFinalWidth: number = 0
  /** final height of unstretched wave */
  m_waveFinalHeight: number = 0
  /** initial velocity in world units per ms. */
  m_initialVelocity: number = 0
  /** total distance traveled by wave front. */
  m_waveDistance: number = 0
  m_timeToReachBeach: number = 0
  m_frontSlowDownAcc: number = 0
  m_timeToStop: number = 0
  m_timeToRetreat: number = 0
  m_backSlowDownAcc: number = 0
  m_timeToCompress: number = 0
  /** force uv coordinates to flip */
  m_flipU: boolean = false
  /** next track in system */
  m_nextSystem: WaterTracksObj | null = null
  /** previous track in system */
  m_prevSystem: WaterTracksObj | null = null

  destroy(): void { this.freeWaterTracksResources() }
  Render(): void {}
  Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { sphere.set(this.m_boundingSphere) }
  Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.set(this.m_boundingBox) }

  /** Free any W3D resources associated with this object */
  freeWaterTracksResources(): number {
    this.m_stageZeroTexture?.Release_Ref()
    this.m_stageZeroTexture = null
    return 0
  }

  /** Setup size settings and allocate W3D texture. The width/length define the size of the polygon quad which will contain the specified texture. */
  init(width: number, length: number, start: Vector2, end: Vector2, texturename: string | null, waveTimeOffset: number): void {
    this.freeWaterTracksResources() // free old resources used by this track

    // save original settings used to create this wave
    this.m_initStartPos.set(start)
    this.m_initEndPos.set(end)
    this.m_initTimeOffset = waveTimeOffset

    this.m_boundingSphere.Init(new Vector3(0, 0, 0), 400)
    this.m_boundingBox.Center.Set(0, 0, 0)
    this.m_boundingBox.Extent.Set(400, 400, 1)
    this.m_x = WATER_STRIP_X
    this.m_y = WATER_STRIP_Y
    this.m_elapsedMs = this.m_initTimeOffset
    this.m_startPos.set(start)
    this.m_perpDir.set(end).minusEquals(start)
    this.m_perpDir.Rotate(fround(-1.57079632679)) // get vector perpendicular to wave motion.
    this.m_perpDir.Normalize()

    const type = waveTypeInfo[this.m_type]!
    this.m_waveDir.set(this.m_perpDir)
    this.m_waveDir.Rotate(fround(PI / 2)) // get vector along wave travel direction.
    // Travel vector is stored in m_waveDir.
    this.m_waveDistance = type.m_waveDistance // total distance traveled by wave front

    this.m_waveDir.timesEquals(this.m_waveDistance)
    this.m_startPos.minusEquals(this.m_waveDir) // move start point down away from shoreline

    this.m_initialVelocity = type.m_initialVelocity // velocity per ms
    this.m_fadeMs = type.m_fadeMs // time for wave to fade out after it stops on beach

    this.m_waveInitialWidth = fround(length * type.m_initialWidthFraction)
    this.m_waveInitialHeight = fround(this.m_waveInitialWidth * type.m_initialHeightWidthFraction)
    this.m_waveFinalWidth = length
    this.m_waveFinalHeight = width

    // get total time for front to complete its cycle
    this.m_timeToReachBeach = fround((this.m_waveDistance - this.m_waveFinalHeight) / this.m_initialVelocity)
    this.m_frontSlowDownAcc = fround(-(this.m_initialVelocity * this.m_initialVelocity) / (2 * this.m_waveFinalHeight)) // deceleration of wave after it hits land
    this.m_timeToStop = fround(-this.m_initialVelocity / this.m_frontSlowDownAcc)
    this.m_timeToRetreat = fround(Math.sqrt(Math.abs((2 * this.m_waveFinalHeight) / this.m_frontSlowDownAcc)))
    this.m_totalMs = REAL_TO_INT(fround(this.m_timeToReachBeach + this.m_timeToStop + this.m_timeToRetreat)) // total time that wave front is on screen
    this.m_backSlowDownAcc = fround((2 * this.m_waveInitialHeight) / (this.m_timeToStop * this.m_timeToStop))
    this.m_timeToCompress = type.m_timeToCompress // time for back of wave to continue moving forward after front starts retreating.

    if (this.m_type === waveType.WaveTypeStationary) {
      // this is a stationary wave slightly behind starting point
      this.m_timeToRetreat = 1000 // time to fade out.
      this.m_totalMs = REAL_TO_INT(fround(this.m_timeToReachBeach + this.m_timeToStop + this.m_fadeMs + this.m_timeToRetreat)) // trigger when other wave stops.
      this.m_startPos.set(start)
      this.m_fadeMs = 1000 // time for wave to fade out after it stops on beach
    }

    this.m_stageZeroTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(texturename)
  }

  /** Update state of object - advance animations and other states. */
  update(msElapsed: number): boolean {
    // nothing to do here...most of the work is done on render.
    this.m_elapsedMs += msElapsed // advance time for this update
    return true // assume we had an update
  }

  /** Draws the object in it's current state. Returns the new offset into the unused area of the vertex buffer. */
  render(vertexBuffer: DX8VertexBufferClass, batchStart: number): number {
    const count = this.m_x * this.m_y
    const size = vertexBuffer.FVF_Info().Get_FVF_Size()
    const buffer = vertexBuffer.Get_DX8_Vertex_Buffer()!
    if (batchStart < WATER_VB_PAGES * WATER_STRIP_X * WATER_STRIP_Y - count) {
      // we have room in current VB, append new verts
      if (buffer.Lock(batchStart * size, count * size, vb, D3DLOCK_NOOVERWRITE) !== D3D_OK) return batchStart
    } else {
      // ran out of room in last VB, request a substitute VB.
      if (buffer.Lock(0, count * size, vb, D3DLOCK_DISCARD) !== D3D_OK) return batchStart
      batchStart = 0 // reset start of page to first vertex
    }

    const { m_perpDir, m_startPos, m_timeToReachBeach, m_timeToStop, m_waveFinalWidth } = this
    // the way of the wave, one unit long
    const ooWaveDirLen = 1 / this.m_waveDir.Length()
    const dirX = this.m_waveDir.X * ooWaveDirLen
    const dirY = this.m_waveDir.Y * ooWaveDirLen
    let widthFrac = 1
    let waveAlpha = 0
    // how far the front and the tail of the wave are from m_startPos
    let front = 0
    let tail = 0

    if (this.m_type === waveType.WaveTypeStationary) {
      tail = -this.m_waveFinalHeight

      if (this.m_elapsedMs >= this.m_totalMs) this.m_elapsedMs = 0 // done with effect
      const fadeIn = m_timeToReachBeach + m_timeToStop - 1000
      if (this.m_elapsedMs > fadeIn + this.m_fadeMs) {
        // fading out
        waveAlpha = Math.max(0, 1 - (this.m_elapsedMs - (fadeIn + this.m_fadeMs)) / this.m_timeToRetreat)
      } else if (this.m_elapsedMs > fadeIn) {
        // start fading up
        waveAlpha = Math.min(1, (this.m_elapsedMs - fadeIn) / this.m_fadeMs)
      }
    } else {
      // moving wave
      if (this.m_elapsedMs >= m_timeToReachBeach && this.m_elapsedMs >= this.m_totalMs) this.m_elapsedMs = 0

      if (this.m_elapsedMs < m_timeToReachBeach) {
        // wave has not reached beach yet so position only depends on velocity
        waveAlpha = this.m_elapsedMs / m_timeToReachBeach
        widthFrac = (this.m_waveInitialWidth + waveAlpha * (m_waveFinalWidth - this.m_waveInitialWidth)) / m_waveFinalWidth
        front = this.m_initialVelocity * this.m_elapsedMs
        // Tail of wave will be behind the front by fixed amount.
        tail = front - this.m_waveInitialHeight
      } else {
        // wave has reached beach and is decelerating
        const elapsedMs = this.m_elapsedMs - m_timeToReachBeach
        const timeSinceBacktrack = Math.max(0, elapsedMs - m_timeToStop)
        waveAlpha = 1 - Math.min(1, timeSinceBacktrack / this.m_fadeMs)

        // Get position of wave when it hit the beach
        front = this.m_initialVelocity * m_timeToReachBeach
        tail = front - this.m_waveInitialHeight
        // Add movement after it hit the beach
        front += this.m_initialVelocity * elapsedMs + 0.5 * this.m_frontSlowDownAcc * elapsedMs * elapsedMs

        const timeOfTail = m_timeToStop + this.m_timeToCompress
        if (elapsedMs > timeOfTail) {
          // get time since wave should have stopped moving forward
          const newElapsed = elapsedMs - timeOfTail
          tail += 0.5 * this.m_backSlowDownAcc * timeOfTail * timeOfTail + 0.5 * this.m_frontSlowDownAcc * newElapsed * newElapsed
        } else tail += 0.5 * this.m_backSlowDownAcc * elapsedMs * elapsedMs // find position of tail including slowdown after it hit the beach
      }
    }

    // the wave from its left edge to its right one
    const acrossX = m_perpDir.X * m_waveFinalWidth * widthFrac
    const acrossY = m_perpDir.Y * m_waveFinalWidth * widthFrac
    const leftX = m_startPos.X - acrossX * 0.5
    const leftY = m_startPos.Y - acrossY * 0.5

    G.TheTerrainLogic!.isUnderwater(fround(leftX + tail * dirX), fround(leftY + tail * dirY), waterHeight)
    const z = waterHeight.value + 1.5
    const diffuse = (REAL_TO_INT(waveAlpha * 255) << 24) | 0xffffff
    const { f32, u32 } = vb
    let o = vb.offset >> 2
    // First the tail of the wave, then its front.
    for (let v = 0; v < 2; v++) {
      const along = v === 0 ? tail : front
      for (let u = 0; u < 2; u++) {
        f32[o] = leftX + along * dirX + u * acrossX
        f32[o + 1] = leftY + along * dirY + u * acrossY
        f32[o + 2] = z
        u32[o + 3] = diffuse
        f32[o + 4] = this.m_flipU ? 1 - u : u
        f32[o + 5] = v
        o += 6
      }
    }
    buffer.Unlock()

    const idxCount = (this.m_y - 1) * (this.m_x * 2 + 2) - 2 // index count

    DX8Wrapper.Set_Index_Buffer(G.TheWaterTracksRenderSystem!.m_indexBuffer, batchStart)
    DX8Wrapper.Draw_Strip(0, idxCount - 2, 0, count) // there are always n-2 primitives for n index strip.

    return batchStart + count
  }
}

const identity = new Matrix3D(true)

/** Keeps track of all the waves, reuses them when they expire, and draws them. */
export class WaterTracksRenderSystem {
  /** vertex buffer used to draw all tracks */
  m_vertexBuffer: DX8VertexBufferClass | null = null
  /** indices defining triangles in maximum length track */
  m_indexBuffer: DX8IndexBufferClass | null = null
  /** vertex lighting material */
  m_vertexMaterialClass: VertexMaterialClass | null = null
  m_shaderClass: ShaderClass = new ShaderClass()
  /** active objects being rendered in the scene */
  m_usedModules: WaterTracksObj | null = null
  /** unused modules that are free to use again */
  m_freeModules: WaterTracksObj | null = null
  m_stripSizeX: number = WATER_STRIP_X
  m_stripSizeY: number = WATER_STRIP_Y
  /** start of unused vertices in vertex buffer */
  m_batchStart: number = 0

  constructor() { G.TheWaterTracksRenderSystem = this } // only allow one instance of this object.
  destroy(): void { this.shutdown() }

  /**
   * Grab a track from the free store. If no free tracks exist, return NULL. As long as a track is bound to an object it is ready to accept updates. Once it is unbound, it will expire and
   * return to the free store.
   */
  bindTrack(type: waveType): WaterTracksObj | null {
    const mod = this.m_freeModules
    if (mod) {
      // take module off the free list
      if (mod.m_nextSystem) mod.m_nextSystem.m_prevSystem = mod.m_prevSystem
      if (mod.m_prevSystem) mod.m_prevSystem.m_nextSystem = mod.m_nextSystem
      else this.m_freeModules = mod.m_nextSystem

      mod.m_type = type

      // put module on the used list (sorted next to similar types)
      let nextmod = this.m_usedModules
      let prevmod: WaterTracksObj | null = null
      while (nextmod && nextmod.m_type !== type) {
        prevmod = nextmod
        nextmod = nextmod.m_nextSystem
      }
      if (nextmod) {
        // found start of other shadows using same texture, insert new shadow here.
        mod.m_nextSystem = nextmod
        mod.m_prevSystem = prevmod
        nextmod.m_prevSystem = mod
        if (prevmod) prevmod.m_nextSystem = mod
        else this.m_usedModules = mod
      } else {
        // shadow with new texture. Add to top of list.
        mod.m_nextSystem = this.m_usedModules
        if (this.m_usedModules) this.m_usedModules.m_prevSystem = mod
        this.m_usedModules = mod
      }

      mod.m_bound = true
    }

    // all the waves are in sync - movement resets at same time.
    for (let nextmod = this.m_usedModules; nextmod; nextmod = nextmod.m_nextSystem) nextmod.m_elapsedMs = nextmod.m_initTimeOffset

    return mod
  }

  /** releases control of track object */
  unbindTrack(mod: WaterTracksObj): void {
    // this object should return to free store as soon as there is nothing
    // left to render.
    mod.m_bound = false
    this.releaseTrack(mod)
  }

  /** Returns a track laying object to free store to be used again later. */
  releaseTrack(mod: WaterTracksObj | null): void {
    if (mod === null) return

    // remove module from used list
    if (mod.m_nextSystem) mod.m_nextSystem.m_prevSystem = mod.m_prevSystem
    if (mod.m_prevSystem) mod.m_prevSystem.m_nextSystem = mod.m_nextSystem
    else this.m_usedModules = mod.m_nextSystem

    // add module to free list
    mod.m_prevSystem = null
    mod.m_nextSystem = this.m_freeModules
    if (this.m_freeModules) this.m_freeModules.m_prevSystem = mod
    this.m_freeModules = mod
    mod.freeWaterTracksResources()
  }

  /** (Re)allocates all W3D assets after a reset.. */
  ReAcquireResources(): void {
    // just for paranoia's sake.
    this.ReleaseResources()

    // Will need m_y-1 strips, each of length m_x*2.
    // Will also need 2 extra indices to connect each strip to next one (except last strip)
    // Total index buffer size = (m_y-1)*(m_x*2+2) - 2 (drop the extra 2 indices from last strip)
    const idxCount = (this.m_stripSizeY - 1) * (this.m_stripSizeX * 2 + 2) - 2

    this.m_indexBuffer = new DX8IndexBufferClass(idxCount)

    // Fill up the IB
    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
    fillStripIndices(lockIdxBuffer.Get_Index_Array()!, this.m_stripSizeX, idxCount)
    lockIdxBuffer.destroy()

    this.m_vertexBuffer = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, this.m_stripSizeX * this.m_stripSizeY * WATER_VB_PAGES, DX8VertexBufferClass_UsageType.USAGE_DYNAMIC)
    this.m_batchStart = 0
  }

  /** Release all dx8 resources so the device can be reset. */
  ReleaseResources(): void {
    this.m_indexBuffer?.Release_Ref()
    this.m_indexBuffer = null
    this.m_vertexBuffer?.Release_Ref()
    this.m_vertexBuffer = null
    // Note - it is ok to not release the material, as it is a w3d object that
    // has no dx8 resources. jba.
  }

  /** initialize the system, allocate all the render objects we will need */
  init(): void {
    const numModules = 2000

    this.m_stripSizeX = WATER_STRIP_X
    this.m_stripSizeY = WATER_STRIP_Y

    this.ReAcquireResources()
    // go with a preset material for now.
    this.m_vertexMaterialClass = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)

    // use a multi-texture shader:
    this.m_shaderClass.set(ShaderClass._PresetAlphaShader)
    this.m_shaderClass.Set_Cull_Mode(ShaderClass_CullModeType.CULL_MODE_DISABLE) // water should be visible from both sides

    // we cannot initialize a system that is already initialized
    if (this.m_freeModules || this.m_usedModules) return

    // allocate our modules for this system
    for (let i = 0; i < numModules; i++) {
      const mod = new WaterTracksObj()
      mod.m_nextSystem = this.m_freeModules
      if (this.m_freeModules) this.m_freeModules.m_prevSystem = mod
      this.m_freeModules = mod
    }
  }

  /** free all map dependent items. */
  reset(): void {
    for (let mod = this.m_usedModules; mod;) {
      const nextMod = mod.m_nextSystem
      mod.m_bound = false
      this.releaseTrack(mod)
      mod = nextMod
    }
  }

  /** Shutdown and free all memory for this system. The C++ keeps the waves that are still bound. */
  shutdown(): void {
    this.reset()

    // free all module storage
    while (this.m_freeModules) {
      const nextMod = this.m_freeModules.m_nextSystem
      this.m_freeModules.destroy()
      this.m_freeModules = nextMod
    }

    this.ReleaseResources()
    this.m_vertexMaterialClass?.Release_Ref()
    this.m_vertexMaterialClass = null
  }

  /** Update the state of all active track marks - fade, expire, etc. */
  update(): void {
    // Lock framerate to 30 fps
    const timeDiff = REAL_TO_INT(fround(fround(1 / 30) * 1000))

    // first update all the tracks
    for (let mod = this.m_usedModules; mod;) {
      const nextMod = mod.m_nextSystem
      // object is not longer updating and is unbound so ok to release it.
      if (!mod.m_bound || (!mod.update(timeDiff) && !mod.m_bound)) this.releaseTrack(mod)
      mod = nextMod
    }
  }

  /** Draw all active track marks for this frame */
  flush(rinfo: RenderInfoClass): void {
    if (!G.TheWritableGlobalData!.m_showSoftWaterEdge || (G.TheWaterTransparency!.getFinalOverride() as WaterTransparencySetting).m_transparentWaterDepth === 0) return

    this.update() // update positions of all the tracks

    rinfo.Camera.Apply()

    if (!this.m_usedModules || ShaderClass.Is_Backface_Culling_Inverted()) return // don't render track marks in reflections.

    // According to Nvidia there's a D3D bug that happens if you don't start with a
    // new dynamic VB each frame - so we force a DISCARD by overflowing the counter.
    this.m_batchStart = 0xffff

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, identity) // position the water surface

    DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
    DX8Wrapper.Set_Shader(this.m_shaderClass)

    DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBuffer)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 8)
    // Force apply of render states so we can override them.
    DX8Wrapper.Apply_Render_State_Changes()

    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud) {
      W3DShaderManager.setTexture(0, shroud.getShroudTexture())
      W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 1)

      // modulate with shroud texture
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG1, D3DTA_TEXTURE) // stage 1 texture
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG2, D3DTA_CURRENT) // previous stage texture
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLOROP, D3DTOP_MODULATE)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAARG1, D3DTA_TEXTURE) // this line and the next are a repair of the reference
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAARG2, D3DTA_CURRENT)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAOP, D3DTOP_MODULATE)

      // Shroud shader uses z-compare of EQUAL which wouldn't work on water because it doesn't
      // write to the zbuffer.  Change to LESSEQUAL.
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
    }

    for (let mod: WaterTracksObj | null = this.m_usedModules; mod; mod = mod.m_nextSystem) {
      DX8Wrapper.Set_Texture(0, mod.m_stageZeroTexture)
      this.m_batchStart = mod.render(this.m_vertexBuffer!, this.m_batchStart) // advance past vertices already in buffer
    }

    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 0)

    if (shroud) {
      // we used the shroud shader, so reset it.
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ZFUNC, D3DCMP_EQUAL)
      W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLOROP, D3DTOP_DISABLE) // this line and the next are a repair of the reference
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
    }
  }

  findTrack(start: Vector2, end: Vector2, type: waveType): WaterTracksObj | null {
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) {
      if (mod.m_initEndPos.equals(end) && mod.m_initStartPos.equals(start) && mod.m_type === type) return mod
    }
    return null
  }

  /** The waves of a map stand beside it in a file of its name with .wak at the end: start, end and type of each, then their number. */
  loadTracks(): void {
    if (!G.TheTerrainLogic) return

    let fileName = G.TheTerrainLogic.getSourceFilename()
    // A repair of the reference: beside a map in a saved game there are no waves.
    if (G.TheGameState!.isInSaveDirectory(fileName)) fileName = G.TheGameState!.getPristineMapName()

    const file = G.TheFileSystem!.openFile(`${fileName.slice(0, -4)}.wak`, File_access.READ | File_access.BINARY)
    if (!file) return

    const bytes = new Uint8Array(20)
    const data = new DataView(bytes.buffer)
    file.seek(-4, File_seekMode.END)
    file.read(bytes, 4)
    const trackCount = data.getInt32(0, true)
    file.seek(0, File_seekMode.START)

    let flipU = false
    for (let i = 0; i < trackCount; i++) {
      file.read(bytes, 20)
      const startPos = new Vector2(data.getFloat32(0, true), data.getFloat32(4, true))
      const endPos = new Vector2(data.getFloat32(8, true), data.getFloat32(12, true))
      const wtype = data.getInt32(16, true) as waveType
      // Check if this track already exists. (If the last one does, the C++ reads on behind it and puts a wave at the edge of the map.)
      if (this.findTrack(startPos, endPos, wtype)) continue

      const type = waveTypeInfo[wtype]!
      let umod = this.bindTrack(wtype)
      if (!umod) continue
      flipU = !flipU // toggle flip state
      umod.init(type.m_finalHeight, type.m_finalWidth, startPos, endPos, type.m_textureName, 0)
      umod.m_flipU = flipU

      // check if we need a second wave to follow
      if (type.m_secondWaveTimeOffset) {
        umod = this.bindTrack(wtype)
        if (umod) {
          umod.init(type.m_finalHeight, type.m_finalWidth, startPos, endPos, type.m_textureName, type.m_secondWaveTimeOffset)
          umod.m_flipU = !flipU
        }
      }
    }
    file.close()
  }
}

/** The indices of a grid as one strip of triangles, for a grid with sizeX vertices in a row. */
export function fillStripIndices(ib: D3DPOINTER, sizeX: number, idxCount: number): void {
  const { u16 } = ib
  const o = ib.offset >> 1
  for (let i = 0, j = 0, k = 0; i < idxCount; j++) {
    for (; k < sizeX * (j + 1); k++, i += 2) {
      u16[o + i] = k + sizeX
      u16[o + i + 1] = k
    }
    // Generate 4 degenerate triangle to connect current strip to next strip/row of map
    // To do this, we just repeat the last index of first strip and first index of new strip.
    // Any triangles with repeated vertices will be skipped during rendering.
    // check if there is at least 1 more strip to go
    if (i < idxCount) {
      u16[o + i] = k - 1
      u16[o + i + 1] = k + sizeX
      i += 2
    }
  }
}
