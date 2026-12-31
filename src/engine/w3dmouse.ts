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

// Translated to TypeScript and changed: W3DMouse.h and W3DMouse.cpp.
//
// Left out: the thread that moves the pointer of Direct3D between two pictures. A worker has one, so here each picture moves it. Textures and render objects count no references in the port.

import {
  CameraClass, CameraClass_ProjectionType, Clock, Coord2D, D3DCURSOR_IMMEDIATE_UPDATE, DX8Wrapper, G, type HAnimClass, ICoord2D, type Image, MAX_2D_CURSOR_ANIM_FRAMES, Matrix3D, Mouse,
  Mouse_MouseCursor, Mouse_RedrawMode, PixelScreenToW3DLogicalScreen, type RenderObjClass, RenderObjClass_AnimMode, type SurfaceClass, type TextureClass, Vector2, Vector3, W3DDisplay, WW3D, WW3DAssetManager,
  WWMath, Win32Mouse, WinUser, ref,
} from './all.ts'

const fround = Math.fround

const { NONE, ARROW, NUM_MOUSE_CURSORS } = Mouse_MouseCursor
const { RM_WINDOWS, RM_W3D, RM_POLYGON, RM_DX8 } = Mouse_RedrawMode

/** Since there can't be more than 1 mouse, might as well keep these static. */
export const W3DMouseFile = {
  /** Textures for each cursor type */
  cursorTextures: Array.from({ length: NUM_MOUSE_CURSORS }, () => new Array<TextureClass | null>(MAX_2D_CURSOR_ANIM_FRAMES).fill(null)),
  /** Images for use with the RM_POLYGON method. */
  cursorImages: new Array<Image | null>(NUM_MOUSE_CURSORS).fill(null),
  /** W3D models for each cursor type */
  cursorModels: new Array<RenderObjClass | null>(NUM_MOUSE_CURSORS).fill(null),
  /** W3D animations for each cursor type */
  cursorAnims: new Array<HAnimClass | null>(NUM_MOUSE_CURSORS).fill(null),
}

/** Mouse interface for when using only the Win32 messages and W3D for cursor */
export class W3DMouse extends Win32Mouse {
  /** keep track of last cursor image sent to D3D. */
  m_currentD3DCursor: Mouse_MouseCursor = NONE
  m_currentD3DSurface: (SurfaceClass | null)[] = new Array<SurfaceClass | null>(MAX_2D_CURSOR_ANIM_FRAMES).fill(null)
  m_currentHotSpot: ICoord2D = new ICoord2D()
  /** total number of frames in current 2D cursor animation. */
  m_currentFrames: number = 0
  /** current frame of 2D cursor animation. */
  m_currentAnimFrame: number = 0
  /** current frame actually sent to the hardware. */
  m_currentD3DFrame: number = 0
  /** ms at last animation update. */
  m_lastAnimTime: number = 0
  /** frames per ms. */
  m_currentFMS: number = fround(1 / 1000)
  /** flag to indicate mouse cursor is currently in the act of drawing. */
  m_drawing: boolean = false
  m_camera: CameraClass | null = null
  m_currentW3DCursor: Mouse_MouseCursor = NONE
  m_currentPolygonCursor: Mouse_MouseCursor = NONE

  constructor() {
    super()
    for (const frames of W3DMouseFile.cursorTextures) frames.fill(null)
    W3DMouseFile.cursorModels.fill(null)
    W3DMouseFile.cursorAnims.fill(null)
  }

  override destroy(): void {
    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (m_pDev) {
      m_pDev.ShowCursor(false) // kill DX8 cursor
      Win32Mouse.prototype.setCursor.call(this, ARROW) // enable default windows cursor
    }

    this.freeD3DAssets()
    this.freeW3DAssets()
    super.destroy()
  }

  /** load images for cursor polygon. */
  initPolygonAssets(): void {
    // Check if texture assets already loaded
    if (this.m_currentRedrawMode !== RM_POLYGON || W3DMouseFile.cursorImages[1] !== null) return
    this.m_currentPolygonCursor = this.m_currentCursor
    this.m_cursorInfo.forEach(({ imageName }, i) => {
      if (imageName !== '') W3DMouseFile.cursorImages[i] = G.TheMappedImageCollection!.findImageByName(imageName)
    })
  }

  /** free images for cursor polygon. */
  freePolygonAssets(): void { W3DMouseFile.cursorImages.fill(null) }

  /** Release the textures required to display the selected cursor */
  releaseD3DCursorTextures(cursor: Mouse_MouseCursor): boolean {
    const textures = W3DMouseFile.cursorTextures[cursor]!
    if (cursor === NONE || !textures[0]) return true // no texture for this cursor or texture never loaded

    this.m_currentD3DSurface.fill(null)
    textures.fill(null)
    return true
  }

  /** Load the textures required to display the selected cursor */
  loadD3DCursorTextures(cursor: Mouse_MouseCursor): boolean {
    const textures = W3DMouseFile.cursorTextures[cursor]!
    if (cursor === NONE || textures[0]) return true // no texture for this cursor or texture already loaded

    const am = WW3DAssetManager.Get_Instance()!
    let animFrames = this.m_cursorInfo[cursor]!.numFrames

    if (!animFrames) return false // no animation frames defined.

    const baseName = this.m_cursorInfo[cursor]!.textureName

    // Clamp to reasonable number
    if (animFrames > MAX_2D_CURSOR_ANIM_FRAMES) animFrames = MAX_2D_CURSOR_ANIM_FRAMES

    this.m_currentFrames = 0

    if (animFrames === 1) {
      // single animation frame without trailing numbers
      textures[0] = am.Get_Texture(`${baseName}.tga`)
      this.m_currentD3DSurface[0] = textures[0]!.Get_Surface_Level()
      this.m_currentFrames = 1
    } else {
      for (let i = 0; i < animFrames; i++) {
        textures[i] = am.Get_Texture(`${baseName}${String(i).padStart(4, '0')}.tga`)
        if (textures[i] !== null) this.m_currentD3DSurface[this.m_currentFrames++] = textures[i]!.Get_Surface_Level()
      }
    }
    return true
  }

  /** load textures for mouse cursors, etc. */
  initD3DAssets(): void {
    // Nothing to do here unless we want to preload all possible cursors which would probably not be practical for memory reasons.
    // The C++ asks whether the array of cursor 1 is null, which it never is.
  }

  /** unload textures used by mouse cursors. */
  freeD3DAssets(): void {
    // free pointers to texture surfaces.
    this.m_currentD3DSurface.fill(null)

    // free textures.
    for (const frames of W3DMouseFile.cursorTextures) frames.fill(null)
  }

  /** load models for mouse cursors, etc. */
  initW3DAssets(): void {
    const { cursorModels, cursorAnims } = W3DMouseFile
    const { m_assetManager } = W3DDisplay

    // Check if model assets already loaded
    if (cursorModels[1] === null && m_assetManager) {
      for (let i = 1; i < NUM_MOUSE_CURSORS; i++) {
        const { W3DModelName, W3DScale } = this.m_cursorInfo[i]!
        if (W3DModelName === '') continue
        const scale = this.m_orthoCamera ? fround(W3DScale * this.m_orthoZoom) : W3DScale
        cursorModels[i] = m_assetManager.Create_Render_Obj_char_float_int_char_char(W3DModelName, scale, 0)
        cursorModels[i]?.Set_Position(new Vector3(0, 0, -1))
      }
    }
    if (cursorAnims[1] === null && m_assetManager) {
      for (let i = 1; i < NUM_MOUSE_CURSORS; i++) {
        const { W3DAnimName, loop } = this.m_cursorInfo[i]!
        if (W3DAnimName === '') continue
        cursorAnims[i] = m_assetManager.Get_HAnim(W3DAnimName)
        if (cursorAnims[i] && cursorModels[i]) {
          cursorModels[i]!.Set_Animation_HAnimClass_float_int(cursorAnims[i]!, 0, loop ? RenderObjClass_AnimMode.ANIM_MODE_LOOP : RenderObjClass_AnimMode.ANIM_MODE_ONCE)
        }
      }
    }

    // create the camera
    this.m_camera = new CameraClass()
    this.m_camera.Set_Position(new Vector3(0, 1, 1))
    this.m_camera.Set_View_Plane(new Vector2(-1, -1), new Vector2(1, 1))
    this.m_camera.Set_Clip_Planes(fround(0.995), 20)
    if (this.m_orthoCamera) this.m_camera.Set_Projection_Type(CameraClass_ProjectionType.ORTHO)
  }

  /** unload models used by mouse cursors. */
  freeW3DAssets(): void {
    const { cursorModels, cursorAnims } = W3DMouseFile
    for (const model of cursorModels) if (model) W3DDisplay.m_3DInterfaceScene?.Remove_Render_Object(model)
    cursorModels.fill(null)
    cursorAnims.fill(null)
    this.m_camera = null
  }

  override init(): void {
    // check if system already initialized and texture assets loaded.
    super.init()
    this.setCursor(ARROW) // set default starting cursor image
  }

  /** set mouse cursor */
  override setCursor(cursor: Mouse_MouseCursor): void {
    this.m_directionFrame = 0
    if (this.m_currentRedrawMode === RM_WINDOWS) {
      // Windows default cursor needs to refreshed whenever we get a WM_SETCURSOR
      this.m_currentD3DCursor = NONE
      this.m_currentW3DCursor = NONE
      this.m_currentPolygonCursor = NONE
      this.setCursorDirection(cursor)
      // only allow cursor to change when drawing the cursor (once per frame) to fix flickering.
      if (this.m_drawing) super.setCursor(cursor)
      this.m_currentCursor = cursor
      return
    }

    // extend
    Mouse.prototype.setCursor.call(this, cursor)

    // if we're already on this cursor ignore the rest of code to stop cursor flickering.
    if (this.m_currentCursor === cursor && this.m_currentD3DCursor === cursor) return

    // make sure Windows didn't reset our cursor
    if (this.m_currentRedrawMode === RM_DX8) {
      WinUser.user32?.SetCursor(null) // Kill Windows Cursor

      const m_pDev = DX8Wrapper._Get_D3D_Device8()
      if (m_pDev) {
        m_pDev.ShowCursor(false) // disable DX8 cursor
        if (cursor !== this.m_currentD3DCursor) {
          this.releaseD3DCursorTextures(this.m_currentD3DCursor)
          this.loadD3DCursorTextures(cursor)
        }
        // For DX8 Cursors, we continually set the image on every call even when it didn't change.  This is needed to prevent the cursor from flickering.
        if (this.m_currentD3DSurface[0]) {
          const { hotSpotPosition, fps } = this.m_cursorInfo[cursor]!
          this.m_currentHotSpot.set(hotSpotPosition)
          this.m_currentFMS = fround(fps / 1000)
          this.m_currentAnimFrame = 0 // reset animation when cursor changes
          m_pDev.SetCursorProperties(hotSpotPosition.x, hotSpotPosition.y, this.m_currentD3DSurface[0].Peek_D3D_Surface())
          m_pDev.ShowCursor(true) // Enable DX8 cursor
          this.m_currentD3DFrame = 0
          this.m_currentD3DCursor = cursor
          this.m_lastAnimTime = Clock.timeGetTime()
        }
      }
    } else if (this.m_currentRedrawMode === RM_POLYGON) {
      WinUser.user32?.SetCursor(null) // Kill Windows Cursor
      this.m_currentD3DCursor = NONE
      this.m_currentW3DCursor = NONE
      this.m_currentPolygonCursor = cursor
      this.m_currentHotSpot.set(this.m_cursorInfo[cursor]!.hotSpotPosition)
    } else if (this.m_currentRedrawMode === RM_W3D) {
      WinUser.user32?.SetCursor(null) // Kill Windows Cursor
      this.m_currentD3DCursor = NONE
      this.m_currentPolygonCursor = NONE
      if (cursor !== this.m_currentW3DCursor) {
        const { cursorModels, cursorAnims } = W3DMouseFile

        // set the new model visible
        if (!cursorModels[1]) this.initW3DAssets()

        if (cursorModels[1]) {
          const old = cursorModels[this.m_currentW3DCursor]
          if (old) W3DDisplay.m_3DInterfaceScene!.Remove_Render_Object(old)

          this.m_currentW3DCursor = cursor

          const model = cursorModels[cursor]
          if (model) {
            W3DDisplay.m_3DInterfaceScene!.Add_Render_Object(model)
            if (!this.m_cursorInfo[cursor]!.loop && cursorAnims[cursor]) model.Set_Animation_HAnimClass_float_int(cursorAnims[cursor], 0, RenderObjClass_AnimMode.ANIM_MODE_ONCE)
          }
        }
      } else {
        this.m_currentW3DCursor = cursor
      }
    }

    // save current cursor
    this.m_currentCursor = cursor
  }

  /** draw the cursor or refresh the image */
  override draw(): void {
    this.m_drawing = true

    // make sure the correct cursor image is selected
    this.setCursor(this.m_currentCursor)

    const { pos } = this.m_currMouse
    if (this.m_currentRedrawMode === RM_DX8 && this.m_currentD3DCursor !== NONE) {
      this.drawD3D()
    } else if (this.m_currentRedrawMode === RM_POLYGON) {
      const image = W3DMouseFile.cursorImages[this.m_currentPolygonCursor]
      if (image) {
        const x = pos.x - this.m_currentHotSpot.x
        const y = pos.y - this.m_currentHotSpot.y
        G.TheDisplay!.drawImage(image, x, y, x + image.getImageWidth(), y + image.getImageHeight())
      }
    } else if (this.m_currentRedrawMode === RM_W3D) {
      this.drawW3D()
    }

    // draw the cursor text
    this.drawCursorText()

    // draw tooltip text
    if (this.m_visible) this.drawTooltip()

    this.m_drawing = false
  }

  /** Tells D3D where to draw the mouse cursor. */
  private drawD3D(): void {
    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev) return
    m_pDev.ShowCursor(true) // Enable DX8 cursor

    if (G.TheDisplay && !G.TheDisplay.getWindowed()) {
      // if we're full-screen, need to manually move cursor image
      WinUser.user32!.GetCursorPos(ptCursor)
      m_pDev.SetCursorPosition(ptCursor.x, ptCursor.y, D3DCURSOR_IMMEDIATE_UPDATE)
    }
    // Check if animated cursor and new frame
    if (this.m_currentFrames > 1) {
      const msTime = Clock.timeGetTime()
      this.m_currentAnimFrame = fround(this.m_currentAnimFrame + fround(fround((msTime - this.m_lastAnimTime) | 0) * this.m_currentFMS))
      this.m_currentAnimFrame = fround(this.m_currentAnimFrame % this.m_currentFrames)
      this.m_lastAnimTime = msTime

      const frame = Math.trunc(this.m_currentAnimFrame)
      if (frame !== this.m_currentD3DFrame) {
        this.m_currentD3DFrame = frame
        m_pDev.SetCursorProperties(this.m_currentHotSpot.x, this.m_currentHotSpot.y, this.m_currentD3DSurface[frame]!.Peek_D3D_Surface())
      }
    }
  }

  private drawW3D(): void {
    const { m_camera } = this
    const model = W3DMouseFile.cursorModels[this.m_currentW3DCursor]
    if (!W3DDisplay.m_3DInterfaceScene || !m_camera || !this.m_visible || !model) return

    const { pos } = this.m_currMouse
    const width = G.TheDisplay!.getWidth()
    const height = G.TheDisplay!.getHeight()
    let x: number
    let y: number
    const z = -1

    if (this.m_orthoCamera) {
      const xPercent = fround(1 - fround(fround((width - pos.x) >>> 0) / fround(width)))
      const yPercent = fround(fround((height - pos.y) >>> 0) / fround(height))
      x = fround(fround(xPercent * 2) - 1)
      y = fround(yPercent * 2)
    } else {
      // W3D Screen coordinates are -1 to 1, so we need to do some conversion:
      PixelScreenToW3DLogicalScreen(pos.x, pos.y, logX, logY, width, height)

      const rayStart = m_camera.Get_Position() // get camera location
      const rayEnd = new Vector3()
      m_camera.Un_Project(rayEnd, new Vector2(logX.value, logY.value)) // get world space point
      rayEnd.minusEquals(rayStart) // vector camera to world space point
      rayEnd.Normalize() // make unit vector
      rayEnd.timesEquals(m_camera.Get_Depth()) // adjust length to reach far clip plane
      rayEnd.plusEquals(rayStart) // get point on far clip plane along ray from camera.

      x = Vector3.Find_X_At_Z(z, rayStart, rayEnd)
      y = Vector3.Find_Y_At_Z(z, rayStart, rayEnd)
    }

    const tm = new Matrix3D(true)
    tm.Set_Translation(new Vector3(x, y, z))
    if (G.TheInGameUI && G.TheInGameUI.isScrolling()) {
      const offset = scrollOffset.set(G.TheInGameUI.getScrollAmount())
      offset.normalize()
      tm.Rotate_Z(fround(WWMath.Atan2(-offset.y, offset.x) - fround(fround(Math.PI) / 2)))
    }
    model.Set_Transform(tm)

    WW3D.Render_SceneClass_CameraClass_bool_bool_Vector3(W3DDisplay.m_3DInterfaceScene, m_camera)
  }

  /** set cursor drawing method. */
  override setRedrawMode(mode: Mouse_RedrawMode): void {
    const cursor = this.getMouseCursor()

    // Turn off the previous cursor mode
    this.setCursor(NONE)

    this.m_currentRedrawMode = mode

    switch (mode) {
      case RM_WINDOWS:
        this.freeD3DAssets() // using Windows resources
        this.freeW3DAssets()
        this.freePolygonAssets()
        this.m_currentD3DCursor = NONE
        this.m_currentW3DCursor = NONE
        this.m_currentPolygonCursor = NONE
        break

      case RM_W3D:
        this.freeD3DAssets() // using packed Image data, not textures.
        this.freePolygonAssets()
        this.m_currentD3DCursor = NONE
        this.m_currentPolygonCursor = NONE
        this.initW3DAssets()
        break

      case RM_POLYGON:
        this.freeD3DAssets() // using packed Image data, not textures.
        this.freeW3DAssets()
        this.m_currentD3DCursor = NONE
        this.m_currentW3DCursor = NONE
        this.m_currentPolygonCursor = NONE
        this.initPolygonAssets()
        break

      case RM_DX8:
        this.initD3DAssets() // make sure textures loaded.
        this.freeW3DAssets()
        this.freePolygonAssets()
        this.m_currentW3DCursor = NONE
        this.m_currentPolygonCursor = NONE
        break
    }

    this.setCursor(NONE)
    this.setCursor(cursor)
  }

  /** figure out direction for oriented 2D cursors. */
  setCursorDirection(cursor: Mouse_MouseCursor): void {
    this.m_directionFrame = 0
    // Check if we have a directional cursor that needs different images for each direction
    if (this.m_cursorInfo[cursor]!.numDirections <= 1 || !G.TheInGameUI || !G.TheInGameUI.isScrolling()) return
    const offset = scrollOffset.set(G.TheInGameUI.getScrollAmount())
    if (!offset.x && !offset.y) return
    offset.normalize()
    const theta = fround(fround(WWMath.Atan2(offset.y, offset.x) + Math.PI * 2) % (Math.PI * 2))
    const { numDirections } = this.m_cursorInfo[this.m_currentCursor]!
    // Figure out which of our predrawn cursor orientations best matches the actual cursor direction.  Frame 0 is assumed to point right and continue clockwise.
    this.m_directionFrame = Math.trunc(theta / ((2 * Math.PI) / numDirections) + 0.5)
    if (this.m_directionFrame >= numDirections) this.m_directionFrame = 0
  }
}

const ptCursor = new ICoord2D()
const scrollOffset = new Coord2D()
const logX = ref(0)
const logY = ref(0)
