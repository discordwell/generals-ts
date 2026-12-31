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

// Translated to TypeScript and changed: W3DBibBuffer.h and W3DBibBuffer.cpp. Left out: m_anythingChanged, which the C++ sets and never sets back: the buffers are filled for each picture.

import {
  D3DLOCK_DISCARD, DX8IndexBufferClass, DX8IndexBufferClass_UsageType, DX8VertexBufferClass, DX8VertexBufferClass_UsageType, DX8Wrapper, DX8_FVF_XYZDUV1, DrawableID, G,
  IndexBufferClass_WriteLockClass, ObjectID, SHADE_CNST, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_ColorMaskType, ShaderClass_CullModeType,
  ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, ShaderClass_DetailAlphaFuncType, ShaderClass_DetailColorFuncType, ShaderClass_DstBlendFuncType, ShaderClass_FogFuncType,
  ShaderClass_PriGradientType, ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType, TextureClass, TextureFilterClass_TEXTURE_ADDRESS_CLAMP, Vector3,
  VertexBufferClass_WriteLockClass, VertexFormatXYZDUV1,
} from './all.ts'

const fround = Math.fround
const toInt = Math.trunc

const INITIAL_BIB_VERTEX = 256
const INITIAL_BIB_INDEX = 384
const MAX_BIBS = 1000

const { INVALID_ID } = ObjectID
const { INVALID_DRAWABLE_ID } = DrawableID

/** A W3D shader that does alpha, texturing, doesn't test or update zbuffer. */
const detailAlphaShader = new ShaderClass(SHADE_CNST(
  ShaderClass_DepthCompareType.PASS_ALWAYS, ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, ShaderClass_SrcBlendFuncType.SRCBLEND_SRC_ALPHA,
  ShaderClass_DstBlendFuncType.DSTBLEND_ONE_MINUS_SRC_ALPHA, ShaderClass_FogFuncType.FOG_DISABLE, ShaderClass_PriGradientType.GRADIENT_MODULATE,
  ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE, ShaderClass_TexturingType.TEXTURING_ENABLE, ShaderClass_AlphaTestType.ALPHATEST_DISABLE, ShaderClass_CullModeType.CULL_MODE_DISABLE,
  ShaderClass_DetailColorFuncType.DETAILCOLOR_DISABLE, ShaderClass_DetailAlphaFuncType.DETAILALPHA_DISABLE,
))

/** The individual data for a Bib. */
export class TBib {
  /** Drawing location */
  readonly m_corners = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const
  /** Use the highlight texture. */
  m_highlight = false
  /** The object id this bib corresponds to. */
  m_objectID: ObjectID = INVALID_ID
  m_drawableID: DrawableID = INVALID_DRAWABLE_ID
  /** True if this bib is currently unused. */
  m_unused = false
}

const newBibTexture = (name: string): TextureClass => {
  const texture = new TextureClass(name)
  texture.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
  texture.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
  return texture
}

/** Draw buffer for the bibs. */
export class W3DBibBuffer {
  /** Bib vertex buffer. */
  m_vertexBib: DX8VertexBufferClass | null = null
  /** indices defining a triangles for the bib drawing. */
  m_indexBib: DX8IndexBufferClass | null = null
  readonly m_bibTexture = newBibTexture('TBBib.tga')
  readonly m_highlightBibTexture = newBibTexture('TBRedBib.tga')
  /** Number of vertices used in m_vertexBib. */
  m_curNumBibVertices = 0
  /** Number of indices used in m_indexBib */
  m_curNumBibIndices = 0
  /** Number of non-highlighted bib index. */
  m_curNumNormalBibIndices = 0
  /** Number of non-highlighted bib vertex. */
  m_curNumNormalBibVertex = 0

  /** The bib buffer.  All bibs are stored here: the first m_numBibs count. */
  readonly m_bibs: TBib[] = []
  m_numBibs = 0

  constructor() {
    this.allocateBibBuffers()
  }

  /** Destructor. Releases w3d assets. */
  destroy(): void {
    this.freeBibBuffers()
    this.m_bibTexture.Release_Ref()
    this.m_highlightBibTexture.Release_Ref()
  }

  /** Loads the bibs into the vertex buffer for drawing. */
  loadBibsInVertexAndIndexBuffers(): void {
    if (!this.m_indexBib || !this.m_vertexBib) return

    this.m_curNumBibVertices = 0
    this.m_curNumBibIndices = 0
    this.m_curNumNormalBibIndices = 0
    this.m_curNumNormalBibVertex = 0

    if (this.m_numBibs === 0) return

    // Lock the buffers.
    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBib, D3DLOCK_DISCARD)
    const lockVtxBuffer = new VertexBufferClass_WriteLockClass(this.m_vertexBib, D3DLOCK_DISCARD)
    const vb = lockVtxBuffer.Get_Vertex_Array()
    const ib = lockIdxBuffer.Get_Index_Array()
    const { f32, u32 } = vb
    const { u16 } = ib
    // Add to the index buffer & vertex buffer.
    let curIb = ib.offset >> 1
    let curVb = vb.offset >> 2

    // Calculate a static lighting value to use for all the bibs.
    const ambient = G.TheWritableGlobalData!.m_terrainAmbient[0]!
    const terrainDiffuse = G.TheWritableGlobalData!.m_terrainDiffuse[0]!
    const shadeR = fround(Math.min(fround(ambient.red + terrainDiffuse.red), 1) * 255)
    const shadeG = fround(Math.min(fround(ambient.green + terrainDiffuse.green), 1) * 255)
    const shadeB = fround(Math.min(fround(ambient.blue + terrainDiffuse.blue), 1) * 255)

    const diffuse = toInt(shadeB) | (toInt(shadeG) << 8) | (toInt(shadeR) << 16) | (255 << 24)
    for (let doHighlight = 0; doHighlight <= 1; doHighlight++) {
      if (doHighlight === 1) {
        this.m_curNumNormalBibIndices = this.m_curNumBibIndices
        this.m_curNumNormalBibVertex = this.m_curNumBibVertices
      }
      for (let curBib = 0; curBib < this.m_numBibs; curBib++) {
        const bib = this.m_bibs[curBib]!
        if (bib.m_unused) continue
        if (bib.m_highlight !== (doHighlight === 1)) continue
        const startVertex = this.m_curNumBibVertices
        if (startVertex + 4 + 2 >= INITIAL_BIB_VERTEX) break
        if (this.m_curNumBibIndices + 6 + 6 >= INITIAL_BIB_INDEX) break

        for (let i = 0; i < 4; i++, curVb += VertexFormatXYZDUV1.SIZE) {
          const vLoc = bib.m_corners[i]!
          f32[curVb] = vLoc.X
          f32[curVb + 1] = vLoc.Y
          f32[curVb + 2] = vLoc.Z
          u32[curVb + VertexFormatXYZDUV1.diffuse] = diffuse
          f32[curVb + VertexFormatXYZDUV1.u1] = i === 1 || i === 2 ? 1 : 0
          f32[curVb + VertexFormatXYZDUV1.v1] = i < 2 ? 1 : 0
        }
        this.m_curNumBibVertices += 4

        u16[curIb++] = startVertex
        u16[curIb++] = startVertex + 1
        u16[curIb++] = startVertex + 2
        u16[curIb++] = startVertex
        u16[curIb++] = startVertex + 2
        u16[curIb++] = startVertex + 3
        this.m_curNumBibIndices += 6
      }
    }
    lockVtxBuffer.destroy()
    lockIdxBuffer.destroy()
  }

  /** Frees the index and vertex buffers, before the device is reset. */
  freeBibBuffers(): void {
    this.m_vertexBib?.Release_Ref()
    this.m_vertexBib = null
    this.m_indexBib?.Release_Ref()
    this.m_indexBib = null
    // The asset manager does not know the textures, so nobody else has them loaded again after the graphics card has lost them.
    this.m_bibTexture.Invalidate()
    this.m_highlightBibTexture.Invalidate()
  }

  /** Allocates the index and vertex buffers. */
  allocateBibBuffers(): void {
    this.m_vertexBib = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, INITIAL_BIB_VERTEX + 4, DX8VertexBufferClass_UsageType.USAGE_DYNAMIC)
    this.m_indexBib = new DX8IndexBufferClass(INITIAL_BIB_INDEX + 4, DX8IndexBufferClass_UsageType.USAGE_DYNAMIC)
    this.m_curNumBibVertices = 0
    this.m_curNumBibIndices = 0
  }

  /** Removes all bibs. */
  clearAllBibs(): void { this.m_numBibs = 0 }

  /** Clears highlighting flag. */
  removeHighlighting(): void {
    for (let bibIndex = 0; bibIndex < this.m_numBibs; bibIndex++) this.m_bibs[bibIndex]!.m_highlight = false
  }

  /** Adds a bib. */
  addBib(corners: readonly Vector3[], id: ObjectID, highlight: boolean): void {
    const bib = this.bibFor('m_objectID', id)
    if (bib) this.setBib(bib, corners, id, INVALID_DRAWABLE_ID, highlight)
  }

  addBibDrawable(corners: readonly Vector3[], id: DrawableID, highlight: boolean): void {
    const bib = this.bibFor('m_drawableID', id)
    if (bib) this.setBib(bib, corners, INVALID_ID, id, highlight)
  }

  /** The bib with this id, or an unused one, or a new one while there is room. */
  private bibFor(key: 'm_objectID' | 'm_drawableID', id: number): TBib | null {
    for (let bibIndex = 0; bibIndex < this.m_numBibs; bibIndex++) {
      const bib = this.m_bibs[bibIndex]!
      if (!bib.m_unused && bib[key] === id) return bib
    }
    for (let bibIndex = 0; bibIndex < this.m_numBibs; bibIndex++) {
      if (this.m_bibs[bibIndex]!.m_unused) return this.m_bibs[bibIndex]!
    }
    if (this.m_numBibs >= MAX_BIBS) return null
    return (this.m_bibs[this.m_numBibs++] ??= new TBib())
  }

  private setBib(bib: TBib, corners: readonly Vector3[], objectID: ObjectID, drawableID: DrawableID, highlight: boolean): void {
    for (let i = 0; i < 4; i++) bib.m_corners[i]!.set(corners[i]!)
    bib.m_highlight = highlight
    bib.m_unused = false
    bib.m_objectID = objectID
    bib.m_drawableID = drawableID
  }

  /** Removes a bib. */
  removeBib(id: ObjectID): void { this.removeBibs('m_objectID', id) }
  removeBibDrawable(id: DrawableID): void { this.removeBibs('m_drawableID', id) }

  private removeBibs(key: 'm_objectID' | 'm_drawableID', id: number): void {
    for (let bibIndex = 0; bibIndex < this.m_numBibs; bibIndex++) {
      const bib = this.m_bibs[bibIndex]!
      if (bib[key] === id) {
        bib.m_unused = true
        bib.m_objectID = INVALID_ID
        bib.m_drawableID = INVALID_DRAWABLE_ID
      }
    }
  }

  /** Draws the bibs. */
  renderBibs(): void {
    this.loadBibsInVertexAndIndexBuffers()

    if (this.m_curNumBibIndices === 0) return
    // Setup the vertex buffer, shader & texture.
    DX8Wrapper.Set_Index_Buffer(this.m_indexBib, 0)
    DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBib)
    DX8Wrapper.Set_Shader(detailAlphaShader)
    const { m_curNumNormalBibIndices, m_curNumNormalBibVertex } = this
    if (m_curNumNormalBibIndices) {
      DX8Wrapper.Set_Texture(0, this.m_bibTexture)
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, m_curNumNormalBibIndices / 3, 0, m_curNumNormalBibVertex)
    }
    if (this.m_curNumBibIndices > m_curNumNormalBibIndices) {
      DX8Wrapper.Set_Texture(0, this.m_highlightBibTexture)
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(
        m_curNumNormalBibIndices, (this.m_curNumBibIndices - m_curNumNormalBibIndices) / 3, m_curNumNormalBibVertex, this.m_curNumBibVertices - m_curNumNormalBibVertex,
      )
    }
  }
}
