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

// Translated to TypeScript and changed: W3DInGameUI.h, W3DInGameUI.cpp. Implementation of the in game user interface with W3D.
// The hint of the debug build (DebugHintObject) and loadText, which only a comment in the C++ calls, are left out.

import {
  Coord3D, D3D8, G, type HAnimClass, ICoord2D, InGameUI, InGameUI_MAX_MOVE_HINTS, makeAlignToNormalMatrix, Matrix3D, PathfindLayerEnum, ref, RenderObjClass, RenderObjClass_AnimMode, type View,
  ViewDummy, W3DDisplay, W3DView, drawCrew,
} from './all.ts'

/** Of functions that run each frame. */
const transform = new Matrix3D()
const waterZ = ref(0)
const start = new ICoord2D()
const end = new ICoord2D()
const vector = new Coord3D()
const region = new Matrix3D(true)
/** Of dynamic_fvf_type */
const BYTES_OF_VERTEX = 44

export class W3DInGameUI extends InGameUI {
  m_moveHintRenderObj: (RenderObjClass | null)[] = new Array<RenderObjClass | null>(InGameUI_MAX_MOVE_HINTS).fill(null)
  m_moveHintAnim: (HAnimClass | null)[] = new Array<HAnimClass | null>(InGameUI_MAX_MOVE_HINTS).fill(null)
  m_buildingPlacementAnchor: RenderObjClass | null = null
  m_buildingPlacementArrow: RenderObjClass | null = null

  override createView(dummy = false): View { return dummy ? new ViewDummy() : new W3DView() }

  /** Draw member for the W3D implemenation of the game user interface */
  override draw(): void {
    this.preDraw()

    // draw selection region if drag selecting
    if (this.m_isDragSelecting) this.drawSelectionRegion()
    else this.m_regionNumber = 0

    // for each view draw hints
    if (G.TheDisplay) {
      for (let view = G.TheDisplay.getFirstView(); view; view = G.TheDisplay.getNextView(view)) {
        this.drawMoveHints(view)

        // draw placement angle selection if needed
        this.drawPlaceAngle(view)
      }
    }

    if (G.TheCrew) drawCrew()
    this.postDraw()

    // repaint all our windows
    G.TheWindowManager!.winRepaint()
  }

  /** For D3D8.Moves: another one for each region that somebody draws */
  private m_regionNumber = 0
  /** draw 2d selection region on screen */
  drawSelectionRegion(): void {
    const { lo, hi } = this.m_dragSelectRegion
    if (D3D8.Moves) {
      // Not in the C++: it grows with the mouse in the pictures between two frames too. Render2DClass has the screen from -1 to 1, with y upwards.
      const { Row } = region, x = 2 / G.TheDisplay!.getWidth(), y = -2 / G.TheDisplay!.getHeight()
      Row[0] = Math.max(1, hi.x - lo.x) * x
      Row[3] = lo.x * x - 1
      Row[5] = Math.max(1, hi.y - lo.y) * y
      Row[7] = lo.y * y + 1
      D3D8.Moves((this.m_regionNumber ||= ++RenderObjClass.Last_Number), Row, BYTES_OF_VERTEX)
    }
    G.TheDisplay!.drawOpenRect(lo.x, lo.y, hi.x - lo.x, hi.y - lo.y, 2, 0x9933ff33) //0xAARRGGBB
    D3D8.Moves?.(0, null)
  }

  /** Draw the visual feedback for clicking in the world and telling units to move there */
  drawMoveHints(view: View | null): void {
    for (let i = 0; i < InGameUI_MAX_MOVE_HINTS; i++) {
      const hint = this.m_moveHint[i]!
      let obj = this.m_moveHintRenderObj[i] ?? null
      const elapsed = (G.TheGameClient!.getFrame() - hint.frame) | 0

      if (elapsed <= 40) {
        // create render object and add to scene of needed
        if (obj === null) {
          const name = G.TheWritableGlobalData!.m_moveHintName
          const created = W3DDisplay.m_assetManager!.Create_Render_Obj(name)
          const anim = W3DDisplay.m_assetManager!.Get_HAnim(`${name}.${name}`)

          // sanity
          if (created === null) return

          // asign render objects to GUI data
          obj = this.m_moveHintRenderObj[i] = created
          this.m_moveHintAnim[i] = anim
        }

        // show the render object if hidden
        if (obj.Is_Hidden()) {
          obj.Set_Hidden(false)

          // add to scene
          W3DDisplay.m_3DScene!.Add_Render_Object(obj)
          if (this.m_moveHintAnim[i]) obj.Set_Animation_HAnimClass_float_int(this.m_moveHintAnim[i]!, 0, RenderObjClass_AnimMode.ANIM_MODE_ONCE)
        }

        // move this hint render object to the position and align with terrain
        const layer = G.TheTerrainLogic!.alignOnTerrain(0, hint.pos, true, transform)

        if (layer === PathfindLayerEnum.LAYER_GROUND && G.TheTerrainLogic!.isUnderwater(hint.pos.x, hint.pos.y, waterZ)) {
          makeAlignToNormalMatrix(0, new Coord3D(hint.pos.x, hint.pos.y, waterZ.value), new Coord3D(0, 0, 1), transform)
        }

        obj.Set_Transform(transform)
      } else if (obj && !obj.Is_Hidden()) {
        // hide hint marker
        obj.Set_Hidden(true)
        W3DDisplay.m_3DScene!.Remove_Render_Object(obj)
      }
    }
  }

  /** Draw the angle selection for placing building if needed */
  drawPlaceAngle(view: View | null): void {
    //Create the anchor & arrow if not already created!
    const anchor = (this.m_buildingPlacementAnchor ??= W3DDisplay.m_assetManager!.Create_Render_Obj('Locater01'))
    if (!anchor) return
    const arrow = (this.m_buildingPlacementArrow ??= W3DDisplay.m_assetManager!.Create_Render_Obj('Locater02'))
    if (!arrow) return

    const scene = W3DDisplay.m_3DScene!
    let anchorInScene = anchor.Peek_Scene() !== null
    let arrowInScene = arrow.Peek_Scene() !== null

    // get out of here if this display isn't up anyway
    if (!this.isPlacementAnchored()) {
      //If our anchor is in the scene, remove it from the scene but don't delete it.
      if (anchorInScene) scene.Remove_Render_Object(anchor)
      if (arrowInScene) scene.Remove_Render_Object(arrow)
      return
    }

    // get the anchor points
    this.getPlacementPoints(start, end)

    vector.x = end.x - start.x
    vector.y = end.y - start.y
    vector.z = 0
    const showArrow = vector.length() >= 5

    if (showArrow) {
      //We're switching to the arrow!
      if (anchorInScene) scene.Remove_Render_Object(anchor)
      if (!arrowInScene) {
        scene.Add_Render_Object(arrow)
        arrowInScene = true
      }
    } else {
      //We're switching to the anchor!
      if (arrowInScene) scene.Remove_Render_Object(arrow)
      if (!anchorInScene) {
        scene.Add_Render_Object(anchor)
        anchorInScene = true
      }
    }

    //The proper way to orient the placement arrow is to copy the matrix from the m_placeIcon[0]!
    const placeIcon = this.m_placeIcon[0]
    if (!placeIcon) return
    if (anchorInScene) anchor.Set_Transform(placeIcon.getTransformMatrix())
    else if (arrowInScene) arrow.Set_Transform(placeIcon.getTransformMatrix())
  }
}
