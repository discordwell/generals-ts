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

// Translated to TypeScript and changed: W3DTerrainTracks.h, W3DTerrainTracks.cpp.

import {
  AABoxClass, Coord3D, Crate, D3DTS_WORLD, DX8IndexBufferClass, DX8VertexBufferClass, DX8VertexBufferClass_UsageType, DX8Wrapper, DX8_FVF_XYZDUV1, G, IndexBufferClass_WriteLockClass, MAP_XY_FACTOR,
  Matrix3D, PathfindLayerEnum, RenderObjClass, RenderObjClass_CLASSID_IMAGE3D, ShaderClass, SphereClass, Vector3, VertexBufferClass_WriteLockClass, VertexMaterialClass,
  VertexMaterialClass_PresetType, WW3D, WW3DAssetManager,
  type Drawable, type RenderInfoClass, type SceneClass, type TextureClass,
} from './all.ts'

/** maximum number of edges or divisions in track mark */
const MAX_TRACK_EDGE_COUNT = 100
/** amount to raise tracks above bridges. */
const BRIDGE_OFFSET_FACTOR = 0.25
const DEFAULT_TRACK_SPACING = MAP_XY_FACTOR * 1.4
const DEFAULT_TRACK_WIDTH = 4

/** Words of 4 bytes in a vertex: x y z diffuse u v */
const VERTEX = 6

const vZTmp = new Coord3D()
const vPos = new Vector3()
const vZ = new Vector3()
const vDir = new Vector3()
const vX = new Vector3()

/** Custom render object that draws tracks on the terrain: those left by one object that moves on it. */
export class TerrainTracksRenderObjClass extends RenderObjClass {
  m_stageZeroTexture: TextureClass | null = null
  private readonly m_boundingSphere = new SphereClass()
  private readonly m_boundingBox = new AABoxClass()
  /** number of active edges in segment list */
  m_activeEdgeCount = 0
  /** number of edges ever added to this track */
  m_totalEdgesAdded = 0
  /** logical object that's laying down tread marks. */
  m_ownerDrawable: Drawable | null = null
  // The edges at each segment break, number by number since all of them are read and written in each picture.
  /** The two ends of each edge as they lie in the vertex buffer */
  readonly m_edgeVertices = new Float32Array(MAX_TRACK_EDGE_COUNT * 2 * VERTEX)
  /** time each edge was created. */
  readonly m_edgeTimeAdded = new Float64Array(MAX_TRACK_EDGE_COUNT)
  /** current alpha value for each edge */
  readonly m_edgeAlpha = new Float64Array(MAX_TRACK_EDGE_COUNT)
  /** location of last edge center */
  private readonly m_lastAnchor = new Vector3(0, 1, 2.25)
  /** points at oldest edge on track */
  m_bottomIndex = 0
  /** points to newest edge on track */
  m_topIndex = 0
  /** set to false until first edge is added */
  m_haveAnchor = false
  /** object is bound to owner and accepts new edges */
  m_bound = false
  /** track width */
  private m_width = 0
  /** length of each track segment */
  private m_length = 0
  /** Did the vehicle bounce up into the air? */
  private m_airborne = false
  /** is the segment capped so we can stop and resume at new location. */
  m_haveCap = true
  m_nextSystem: TerrainTracksRenderObjClass | null = null
  m_prevSystem: TerrainTracksRenderObjClass | null = null

  override destroy(): void {
    this.freeTerrainTracksResources()
    super.destroy()
  }

  override Class_ID(): number { return RenderObjClass_CLASSID_IMAGE3D }
  /** Not used, but required virtual method. */
  override Clone(): RenderObjClass { return new TerrainTracksRenderObjClass() }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { sphere.set(this.m_boundingSphere) }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.set(this.m_boundingBox) }

  /** The track begins anew. */
  restart(): void {
    this.m_haveAnchor = false
    this.m_haveCap = true
    this.m_topIndex = 0
    this.m_bottomIndex = 0
    this.m_activeEdgeCount = 0
    this.m_totalEdgesAdded = 0
  }

  /** Free any W3D resources associated with this object */
  freeTerrainTracksResources(): void {
    this.m_stageZeroTexture?.Release_Ref()
    this.m_stageZeroTexture = null
    this.restart()
    this.m_ownerDrawable = null
  }

  /** Setup size settings and allocate W3D texture */
  init(width: number, length: number, texturename: string): void {
    this.freeTerrainTracksResources() // free old data and ib/vb

    this.m_boundingSphere.Init(new Vector3(0, 0, 0), 400 * MAP_XY_FACTOR)
    this.m_boundingBox.Center.Set(0, 0, 0)
    this.m_boundingBox.Extent.Set(400 * MAP_XY_FACTOR, 400 * MAP_XY_FACTOR, 1)
    this.m_width = width
    this.m_length = length
    // no sense culling these things since they have very irregular shape and fade out over time.
    this.Set_Force_Visible(true)
    this.m_stageZeroTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(texturename)
  }

  /** Starts a new section of track, generally after going airborne. */
  setAirborne(): void { this.m_airborne = true }
  setOwnerDrawable(owner: Drawable | null): void { this.m_ownerDrawable = owner }

  /** Puts the ground or the bridge below (x, y) into vPos, and what is up there into vZ. */
  private findGround(x: number, y: number): void {
    const { TheTerrainLogic } = G
    const objectLayer = this.m_ownerDrawable ? this.m_ownerDrawable.getObject()!.getLayer() : PathfindLayerEnum.LAYER_GROUND
    const height = objectLayer !== PathfindLayerEnum.LAYER_GROUND
      ? BRIDGE_OFFSET_FACTOR + TheTerrainLogic!.getLayerHeight(x, y, objectLayer, vZTmp)
      : TheTerrainLogic!.getGroundHeight(x, y, vZTmp)
    vPos.Set(x, y, height)
    vZ.Set(vZTmp.x, vZTmp.y, vZTmp.z)
  }

  /** The edge at vPos */
  private addEdge(alpha: number): void {
    const maxEdgeCount = G.TheTerrainTracksRenderObjClassSystem!.m_maxTankTrackEdges
    if (this.m_activeEdgeCount >= maxEdgeCount) {
      // no more room in buffer so release oldest edge
      this.m_bottomIndex++
      this.m_activeEdgeCount--
      if (this.m_bottomIndex >= maxEdgeCount) this.m_bottomIndex = 0 // roll buffer back to start
    }
    if (this.m_topIndex >= maxEdgeCount) this.m_topIndex = 0 // roll around buffer

    // we traveled far enough from last point.
    // accept new point
    vDir.Z = 0 // ignore height
    vDir.Normalize()
    Vector3.Cross_Product(vDir, vZ, vX)

    const vertices = this.m_edgeVertices
    const v = this.m_totalEdgesAdded & 1 ? 0 : 1 // every other edge has different set of UV's
    for (let i = 0; i < 2; i++) {
      // calculate left and right end point
      const half = (i ? 0.5 : -0.5) * this.m_width
      const o = (this.m_topIndex * 2 + i) * VERTEX
      vertices[o] = vPos.X + half * vX.X
      vertices[o + 1] = vPos.Y + half * vX.Y
      vertices[o + 2] = vPos.Z + half * vX.Z + 0.2 * MAP_XY_FACTOR // raise above terrain slightly
      vertices[o + 4] = i
      vertices[o + 5] = v
    }
    this.m_edgeTimeAdded[this.m_topIndex] = WW3D.Get_Sync_Time()
    this.m_edgeAlpha[this.m_topIndex] = alpha
    this.m_lastAnchor.set(vPos)
    this.m_activeEdgeCount++
    this.m_totalEdgesAdded++
    this.m_topIndex++ // make space for new edge
  }

  /**
   * Cap the current track (adding an feathered edge) so we're ready to resume the track at a new location.  Used by objects entering FOW where we need to stop adding edges to the
   * track when they enter the fog boundary but resume elsewhere if they become visible again.
   */
  addCapEdgeToTrack(x: number, y: number): void {
    if (this.m_haveCap) return // we already have a cap or there are no segments to cap

    // if we only have one edge, then it must be the current anchor edge.
    // since achnors are caps, there is not point in adding another.
    if (this.m_activeEdgeCount !== 1) {
      this.findGround(x, y)
      Vector3.Subtract(vPos, this.m_lastAnchor, vDir)
      // avoid sqrt() by checking distance squared since last track mark
      if (vDir.Length2() < this.m_length * this.m_length) {
        // not far enough from anchor to add track
        // since this is a  cap, we'll force the previous segment to transparent
        const lastAddedEdge = this.m_topIndex - 1
        this.m_edgeAlpha[lastAddedEdge < 0 ? G.TheTerrainTracksRenderObjClassSystem!.m_maxTankTrackEdges - 1 : lastAddedEdge] = 0
      } else this.addEdge(0) // fully transparent at cap.
    }
    this.m_haveCap = true
    this.m_haveAnchor = false // recreate a new anchor when track resumes.
  }

  /**
   * Try to add an additional segment to track mark.  Will do nothing if distance from last edge is too small.  Will overwrite the oldest edge if maximum track length is reached.
   * Oldest edges should by faded out by that time.
   */
  addEdgeToTrack(x: number, y: number): void {
    this.findGround(x, y)
    if (!this.m_haveAnchor) {
      // no anchor yet, make this point an anchor.
      this.m_lastAnchor.set(vPos)
      this.m_haveAnchor = true
      this.m_airborne = true
      this.m_haveCap = true // single segment tracks are always capped because nothing is drawn.
      return
    }
    this.m_haveCap = false // have more than 1 segment now so will need to cap if it's interrupted.

    Vector3.Subtract(vPos, this.m_lastAnchor, vDir)
    // avoid sqrt() by checking distance squared since last track mark
    if (vDir.Length2() < this.m_length * this.m_length) return // not far enough from anchor to add track

    // smooth out track restarts by setting transparent
    const count = Math.min(this.m_activeEdgeCount, G.TheTerrainTracksRenderObjClassSystem!.m_maxTankTrackEdges - 1)
    this.addEdge(this.m_airborne || count <= 1 ? 0 : 1)
    this.m_airborne = false
  }

  /** Just increments a counter of how many track edges were requested for rendering this frame.  Actual rendering is done in flush(). */
  override Render(_rinfo: RenderInfoClass): void {
    if (G.TheWritableGlobalData!.m_makeTrackMarks && this.m_activeEdgeCount >= 2) G.TheTerrainTracksRenderObjClassSystem!.m_edgesToFlush += this.m_activeEdgeCount
  }
}

/** Find distance between the "trackfx" bones of the model.  This tells us the correct width for the trackmarks. */
function computeTrackSpacing(renderObj: RenderObjClass): number {
  const leftTrack = renderObj.Get_Bone_Index('TREADFX01')
  const rightTrack = leftTrack && renderObj.Get_Bone_Index('TREADFX02')
  if (!rightTrack) return DEFAULT_TRACK_SPACING
  // both bones found, determine distance between them.
  renderObj.Get_Bone_Transform_int(leftTrack).Get_Translation(vX)
  renderObj.Get_Bone_Transform_int(rightTrack).Get_Translation(vPos)
  Vector3.Subtract(vPos, vX, vDir)
  return vDir.Length() + DEFAULT_TRACK_WIDTH // add width of each track
}

/** System for drawing, updating, and re-using tread mark render objects. */
export class TerrainTracksRenderObjClassSystem {
  /** vertex buffer used to draw all tracks */
  private m_vertexBuffer: DX8VertexBufferClass | null = null
  /** indices defining triangles in maximum length track */
  private m_indexBuffer: DX8IndexBufferClass | null = null
  private m_vertexMaterialClass: VertexMaterialClass | null = null
  /** active objects being rendered in the scene */
  private m_usedModules: TerrainTracksRenderObjClass | null = null
  /** unused modules that are free to use again */
  private m_freeModules: TerrainTracksRenderObjClass | null = null
  /** scene that will contain all the TerrainTracks */
  private m_TerrainTracksScene: SceneClass | null = null
  private readonly tm = new Matrix3D(true)
  /** number of edges to flush on next render. */
  m_edgesToFlush = 0
  /** maximum length of tank track */
  m_maxTankTrackEdges = G.TheWritableGlobalData!.m_maxTankTrackEdges
  /** maximum length of tank track before it starts fading. */
  private m_maxTankTrackOpaqueEdges = G.TheWritableGlobalData!.m_maxTankTrackOpaqueEdges
  /** maximum amount of time a tank track segment remains visible. */
  private m_maxTankTrackFadeDelay = G.TheWritableGlobalData!.m_maxTankTrackFadeDelay

  destroy(): void {
    this.shutdown()
    this.m_TerrainTracksScene = null
  }

  /** (Re)allocates all W3D assets after a reset.. */
  ReAcquireResources(): void {
    this.ReleaseResources()

    // Create static index buffers.  These will index the vertex buffers holding the track segments
    const count = this.m_maxTankTrackEdges
    this.m_indexBuffer = new DX8IndexBufferClass((count - 1) * 6)
    const lock = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
    const { u16, offset } = lock.Get_Index_Array()
    for (let i = 0, ib = offset >> 1; i < count - 1; i++, ib += 6) {
      u16[ib + 3] = u16[ib] = i * 2
      u16[ib + 1] = i * 2 + 1
      u16[ib + 4] = u16[ib + 2] = (i + 1) * 2 + 1
      u16[ib + 5] = (i + 1) * 2
    }
    lock.destroy()

    this.m_vertexBuffer = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, G.TheWritableGlobalData!.m_maxTerrainTracks * count * 2, DX8VertexBufferClass_UsageType.USAGE_DYNAMIC)
  }

  /** Release all dx8 resources so the device can be reset. */
  ReleaseResources(): void {
    this.m_indexBuffer?.Release_Ref()
    this.m_vertexBuffer?.Release_Ref()
    this.m_indexBuffer = this.m_vertexBuffer = null
  }

  /** initialize the system, allocate all the render objects we will need */
  init(TerrainTracksScene: SceneClass): void {
    this.m_TerrainTracksScene = TerrainTracksScene
    this.ReAcquireResources()
    // go with a preset material for now.
    this.m_vertexMaterialClass = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)

    if (this.m_freeModules || this.m_usedModules) return // system already online!
    for (let i = 0; i < G.TheWritableGlobalData!.m_maxTerrainTracks; i++) this.free(new TerrainTracksRenderObjClass())
  }

  /** Shutdown and free all memory for this system */
  shutdown(): void {
    // release unbound tracks that may still be fading out
    for (let mod = this.m_usedModules; mod; ) {
      const nextMod: TerrainTracksRenderObjClass | null = mod.m_nextSystem
      if (!mod.m_bound) this.releaseTrack(mod)
      mod = nextMod
    }
    while (this.m_freeModules) {
      const nextMod: TerrainTracksRenderObjClass | null = this.m_freeModules.m_nextSystem
      this.m_freeModules.destroy()
      this.m_freeModules = nextMod
    }
    this.ReleaseResources()
    this.m_vertexMaterialClass?.Release_Ref()
    this.m_vertexMaterialClass = null
  }

  /**
   * Grab a track from the free store. If no free tracks exist, return NULL.
   * As long as a track is bound to an object (like a tank) it is ready to accept updates with additional edges.  Once it is unbound, it will expire and return to the free store
   * once all tracks have faded out.
   * length: in world units between edges.  Shorter lengths produce more edges and smoother curves.
   * texturename: image should be symetrical and include alpha channel.
   */
  bindTrack(renderObject: RenderObjClass, length: number, texturename: string): TerrainTracksRenderObjClass | null {
    const mod = this.m_freeModules
    if (mod) {
      // take module off the free list
      this.m_freeModules = mod.m_nextSystem
      if (this.m_freeModules) this.m_freeModules.m_prevSystem = null

      // put module on the used list
      mod.m_prevSystem = null
      mod.m_nextSystem = this.m_usedModules
      if (this.m_usedModules) this.m_usedModules.m_prevSystem = mod
      this.m_usedModules = mod

      mod.init(computeTrackSpacing(renderObject), length, texturename)
      mod.m_bound = true
      this.m_TerrainTracksScene!.Add_Render_Object(mod)
    }
    return mod
  }

  /**
   * Called when an object (i.e Tank) will not lay down any more tracks and doesn't need this object anymore.  The track-laying object will be returned to pool of available tracks
   * as soon as any remaining track edges have faded out.
   */
  unbindTrack(mod: TerrainTracksRenderObjClass): void {
    mod.m_bound = false
    mod.m_ownerDrawable = null
  }

  /** add module to free list */
  private free(mod: TerrainTracksRenderObjClass): void {
    mod.m_prevSystem = null
    mod.m_nextSystem = this.m_freeModules
    if (this.m_freeModules) this.m_freeModules.m_prevSystem = mod
    this.m_freeModules = mod
  }

  /** Returns a track laying object to free store to be used again later. */
  private releaseTrack(mod: TerrainTracksRenderObjClass): void {
    // remove module from used list
    if (mod.m_nextSystem) mod.m_nextSystem.m_prevSystem = mod.m_prevSystem
    if (mod.m_prevSystem) mod.m_prevSystem.m_nextSystem = mod.m_nextSystem
    else this.m_usedModules = mod.m_nextSystem

    this.free(mod)
    mod.freeTerrainTracksResources()
    this.m_TerrainTracksScene!.Remove_Render_Object(mod)
  }

  /** update the state of all edges (fade alpha, remove old, etc.) */
  update(): void {
    const iTime = WW3D.Get_Sync_Time()
    for (let mod = this.m_usedModules; mod; ) {
      const nextMod: TerrainTracksRenderObjClass | null = mod.m_nextSystem
      if (!G.TheWritableGlobalData!.m_makeTrackMarks) mod.m_haveAnchor = false // force a track restart next time around.

      for (let i = 0, index = mod.m_bottomIndex; i < mod.m_activeEdgeCount; i++, index++) {
        if (index >= this.m_maxTankTrackEdges) index = 0
        const iDiff = Math.max(1 - (iTime - mod.m_edgeTimeAdded[index]!) / this.m_maxTankTrackFadeDelay, 0)
        if (mod.m_edgeAlpha[index]! > 0) mod.m_edgeAlpha[index] = iDiff
        if (iDiff === 0) {
          // this edge was invisible, we can remove it
          mod.m_bottomIndex++
          mod.m_activeEdgeCount--
          if (mod.m_bottomIndex >= this.m_maxTankTrackEdges) mod.m_bottomIndex = 0 // roll buffer back to start
        }
        if (mod.m_activeEdgeCount === 0 && !mod.m_bound) this.releaseTrack(mod)
      }
      mod = nextMod
    }
  }

  /** Draw all active track marks for this frame */
  flush(): void {
    if (ShaderClass.Is_Backface_Culling_Inverted()) return // don't render track marks in reflections.
    Crate.tracks?.turn(true)
    this.drawAll()
    Crate.tracks?.turn(false)
  }
  private drawAll(): void {
    if (!this.m_usedModules) return // nothing to render
    if (this.m_edgesToFlush >= 2) {
      this.fillVertexBuffer()

      ShaderClass.Invalidate()
      DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
      DX8Wrapper.Set_Shader(ShaderClass._PresetAlphaShader)
      DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)
      DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBuffer)
      DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.tm)

      let trackStartIndex = 0
      for (let mod: TerrainTracksRenderObjClass | null = this.m_usedModules; mod; mod = mod.m_nextSystem) {
        if (mod.m_activeEdgeCount < 2 || !mod.Is_Really_Visible()) continue
        DX8Wrapper.Set_Texture(0, mod.m_stageZeroTexture)
        DX8Wrapper.Set_Index_Buffer_Index_Offset(trackStartIndex)
        DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, (mod.m_activeEdgeCount - 1) * 2, 0, mod.m_activeEdgeCount * 2)
        trackStartIndex += mod.m_activeEdgeCount * 2
      }
    }
    this.m_edgesToFlush = 0 // reset count for next flush
  }

  private fillVertexBuffer(): void {
    // adjust shading for time of day.
    const { m_terrainAmbient, m_terrainDiffuse } = G.TheWritableGlobalData!
    const ambient = m_terrainAmbient[0]!, diffuse = m_terrainDiffuse[0]!
    const shade = (a: number, d: number): number => Math.trunc((a + d / 2) * 255)
    const diffuseLight = shade(ambient.blue, diffuse.blue) | (shade(ambient.green, diffuse.green) << 8) | (shade(ambient.red, diffuse.red) << 16)
    const numFadedEdges = this.m_maxTankTrackEdges - this.m_maxTankTrackOpaqueEdges

    const lock = new VertexBufferClass_WriteLockClass(this.m_vertexBuffer!)
    const { f32, u32, offset } = lock.Get_Vertex_Array()
    let o = offset >> 2
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) {
      if (mod.m_activeEdgeCount < 2 || !mod.Is_Really_Visible()) continue
      const { m_edgeAlpha, m_edgeVertices } = mod
      for (let i = 0, index = mod.m_bottomIndex; i < mod.m_activeEdgeCount; i++, index++) {
        if (index >= this.m_maxTankTrackEdges) index = 0

        // we're getting close to the limit on the number of track pieces allowed so force it to fade out.
        let distanceFade = 1
        if (mod.m_activeEdgeCount - 1 - i >= this.m_maxTankTrackOpaqueEdges) distanceFade = 1 - (mod.m_activeEdgeCount - i - this.m_maxTankTrackOpaqueEdges) / numFadedEdges
        distanceFade *= m_edgeAlpha[index]! // adjust fade with distance from start of track
        const color = diffuseLight | (Math.trunc(distanceFade * 255) << 24)

        for (let from = index * 2 * VERTEX, end = o + 2 * VERTEX; o < end; o += VERTEX, from += VERTEX) {
          f32[o] = m_edgeVertices[from]!
          f32[o + 1] = m_edgeVertices[from + 1]!
          f32[o + 2] = m_edgeVertices[from + 2]!
          u32[o + 3] = color
          f32[o + 4] = m_edgeVertices[from + 4]!
          f32[o + 5] = m_edgeVertices[from + 5]!
        }
      }
    }
    lock.destroy()
  }

  /** Removes all remaining tracks from the rendering system */
  Reset(): void {
    for (let mod = this.m_usedModules; mod; ) {
      const nextMod: TerrainTracksRenderObjClass | null = mod.m_nextSystem
      this.releaseTrack(mod)
      mod = nextMod
    }
    this.m_edgesToFlush = 0
  }

  /** Adjust various paremeters which affect the cost of rendering tracks on the map. Parameters are passed via GlobalData */
  setDetail(): void {
    // Clear the treads from each track laying object without freeing the objects.
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) mod.restart()
    this.m_edgesToFlush = 0
    this.ReleaseResources()

    const TheGlobalData = G.TheWritableGlobalData!
    this.m_maxTankTrackEdges = TheGlobalData.m_maxTankTrackEdges
    this.m_maxTankTrackOpaqueEdges = TheGlobalData.m_maxTankTrackOpaqueEdges
    this.m_maxTankTrackFadeDelay = TheGlobalData.m_maxTankTrackFadeDelay

    // We changed the maximum number of visible edges so re-allocate our resources to match.
    this.ReAcquireResources()
  }
}
