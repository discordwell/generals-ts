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

// Translated to TypeScript and changed: scene.h and scene.cpp. Left out: saving and loading of a scene, and hooks around the drawing of an object, which the game does not use.

import {
  COLL_TYPE_PROJECTILE, type CameraClass, CastResultStruct, D3DFILL_WIREFRAME, D3DRS_FILLMODE, D3DRS_ZBIAS, DX8Wrapper, type LightClass, LightEnvironmentClass, LineSegClass,
  RayCollisionTestClass, type Ref, RefCountClass, RefRenderObjListClass, RefRenderObjListIterator, type RenderInfoClass, type RenderObjClass, Vector3, WW3D,
} from './all.ts'

const black = new Vector3(0, 0, 0)

export abstract class SceneIterator {
  destroy(): void {}
  abstract First(): void
  abstract Next(): void
  abstract Is_Done(): boolean
  abstract Current_Item(): RenderObjClass
}

export const SceneClass_SCENE_ID_UNKOWN = 0xffffffff
export const SceneClass_SCENE_ID_SCENE = 0
export const SceneClass_SCENE_ID_SIMPLE = 1
export const SceneClass_SCENE_ID_LAST = 0xffff

export const SceneClass_PolyRenderType = { POINT: 0, LINE: 1, FILL: 2 } as const
export type SceneClass_PolyRenderType = (typeof SceneClass_PolyRenderType)[keyof typeof SceneClass_PolyRenderType]
export const SceneClass_ExtraPassPolyRenderType = { EXTRA_PASS_DISABLE: 0, EXTRA_PASS_LINE: 1, EXTRA_PASS_CLEAR_LINE: 2 } as const
export type SceneClass_ExtraPassPolyRenderType = (typeof SceneClass_ExtraPassPolyRenderType)[keyof typeof SceneClass_ExtraPassPolyRenderType]
export const SceneClass_RegType = { ON_FRAME_UPDATE: 0, LIGHT: 1, RELEASE: 2 } as const
export type SceneClass_RegType = (typeof SceneClass_RegType)[keyof typeof SceneClass_RegType]

/** Everything that is drawn together. It only tells an object that it was added or removed; the heirs keep the objects. */
export abstract class SceneClass extends RefCountClass {
  protected readonly AmbientLight = new Vector3(0.5, 0.5, 0.5)
  protected PolyRenderMode: SceneClass_PolyRenderType = SceneClass_PolyRenderType.FILL
  protected ExtraPassPolyRenderMode: SceneClass_ExtraPassPolyRenderType = SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_DISABLE
  protected FogEnabled = false
  protected readonly FogColor = new Vector3(0, 0, 0)
  protected FogStart = 0
  protected FogEnd = 1000

  Get_Scene_ID(): number { return SceneClass_SCENE_ID_SCENE }

  Add_Render_Object(obj: RenderObjClass): void { obj.Notify_Added(this) }
  Remove_Render_Object(obj: RenderObjClass): void { obj.Notify_Removed(this) }

  abstract Create_Iterator(onlyvisible?: boolean): SceneIterator
  abstract Destroy_Iterator(it: SceneIterator): void

  Set_Ambient_Light(color: Vector3): void { this.AmbientLight.set(color) }
  Get_Ambient_Light(): Vector3 { return this.AmbientLight }

  Set_Fog_Enable(set: boolean): void { this.FogEnabled = set }
  Get_Fog_Enable(): boolean { return this.FogEnabled }
  Set_Fog_Color(color: Vector3): void { this.FogColor.set(color) }
  Get_Fog_Color(): Vector3 { return this.FogColor }
  Set_Fog_Range(start: number, end: number): void {
    this.FogStart = start
    this.FogEnd = end
  }
  Get_Fog_Range(start: Ref<number>, end: Ref<number>): void {
    start.value = this.FogStart
    end.value = this.FogEnd
  }

  Set_Polygon_Mode(mode: SceneClass_PolyRenderType): void { this.PolyRenderMode = mode }
  Get_Polygon_Mode(): SceneClass_PolyRenderType { return this.PolyRenderMode }
  /** The second pass draws the whole scene once more, as lines. */
  Set_Extra_Pass_Polygon_Mode(mode: SceneClass_ExtraPassPolyRenderType): void { this.ExtraPassPolyRenderMode = mode }
  Get_Extra_Pass_Polygon_Mode(): SceneClass_ExtraPassPolyRenderType { return this.ExtraPassPolyRenderMode }

  abstract Register(obj: RenderObjClass, for_what: SceneClass_RegType): void
  abstract Unregister(obj: RenderObjClass, for_what: SceneClass_RegType): void

  /** used by DazzleRenderObj when no custom handler is installed */
  Compute_Point_Visibility(_rinfo: RenderInfoClass, _point: Vector3): number { return 1 }

  /** Only for WW3D. */
  Render(rinfo: RenderInfoClass): void {
    this.Pre_Render_Processing(rinfo)

    DX8Wrapper.Set_Fog(this.FogEnabled, this.FogColor, this.FogStart, this.FogEnd)
    const mode = this.Get_Extra_Pass_Polygon_Mode()
    if (mode === SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_DISABLE) this.Customized_Render(rinfo)
    else {
      const old_enable = WW3D.Is_Texturing_Enabled()
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 0)
      this.Customized_Render(rinfo)
      if (mode === SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_CLEAR_LINE) DX8Wrapper.Clear(true, false, black) // Clear color but not z
      WW3D.Enable_Texturing(false)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE, D3DFILL_WIREFRAME)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 7)
      this.Customized_Render(rinfo)
      WW3D.Enable_Texturing(old_enable)
    }

    this.Post_Render_Processing(rinfo)
  }
  protected abstract Customized_Render(rinfo: RenderInfoClass): void
  protected Pre_Render_Processing(_rinfo: RenderInfoClass): void {}
  protected Post_Render_Processing(_rinfo: RenderInfoClass): void {}
}

/** The C++ does not look at onlyvisible either. */
class SimpleSceneIterator extends SceneIterator {
  private readonly RobjIterator: RefRenderObjListIterator

  constructor(list: RefRenderObjListClass) {
    super()
    this.RobjIterator = new RefRenderObjListIterator(list)
  }
  First(): void { this.RobjIterator.First() }
  Next(): void { this.RobjIterator.Next() }
  Is_Done(): boolean { return this.RobjIterator.Is_Done() }
  Current_Item(): RenderObjClass { return this.RobjIterator.Peek_Obj() }
}

let lenv: LightEnvironmentClass | null = null

/** A scene that is a list. An object comes to its beginning. */
export class SimpleSceneClass extends SceneClass {
  /** Has a visibility check been performed since scene was last rendered? */
  protected Visibility_Checked = false
  protected readonly RenderList = new RefRenderObjListClass()
  protected readonly UpdateList = new RefRenderObjListClass()
  /** An array, so that whoever draws with these lights can walk it easily. */
  protected readonly LightList: LightClass[] = []
  protected readonly ReleaseList = new RefRenderObjListClass()

  override destroy(): void {
    SimpleSceneClass.prototype.Remove_All_Render_Objects.call(this)
    super.destroy()
  }
  override Get_Scene_ID(): number { return SceneClass_SCENE_ID_SIMPLE }

  override Add_Render_Object(obj: RenderObjClass): void {
    super.Add_Render_Object(obj)
    this.RenderList.Add(obj)
  }
  override Remove_Render_Object(obj: RenderObjClass): void {
    super.Remove_Render_Object(obj)
    this.RenderList.Remove(obj)
  }
  Remove_All_Render_Objects(): void {
    for (let obj = this.RenderList.Remove_Head(); obj !== null; obj = this.RenderList.Remove_Head()) super.Remove_Render_Object(obj)
  }

  override Register(obj: RenderObjClass, for_what: SceneClass_RegType): void {
    switch (for_what) {
      case SceneClass_RegType.ON_FRAME_UPDATE:
        this.UpdateList.Add(obj)
        break
      case SceneClass_RegType.LIGHT:
        if (!this.LightList.includes(obj as LightClass)) this.LightList.push(obj as LightClass)
        break
      case SceneClass_RegType.RELEASE:
        this.ReleaseList.Add(obj)
        break
    }
  }
  override Unregister(obj: RenderObjClass, for_what: SceneClass_RegType): void {
    switch (for_what) {
      case SceneClass_RegType.ON_FRAME_UPDATE:
        this.UpdateList.Remove(obj)
        break
      case SceneClass_RegType.LIGHT: {
        const i = this.LightList.indexOf(obj as LightClass)
        if (i >= 0) this.LightList.splice(i, 1)
        break
      }
      case SceneClass_RegType.RELEASE:
        this.ReleaseList.Remove(obj)
        break
    }
  }

  override Create_Iterator(_onlyvisible = false): SceneIterator { return new SimpleSceneIterator(this.RenderList) }
  override Destroy_Iterator(it: SceneIterator): void { it.destroy() }

  /** Sets for each object whether it is visible. If it is not called before, Render calls it. */
  Visibility_Check(camera: CameraClass): void {
    const it = new RefRenderObjListIterator(this.RenderList)
    // Loop over all top-level RenderObjects in this scene. If the bounding sphere is not in front of all the frustum planes, it is invisible.
    for (it.First(); !it.Is_Done(); it.Next()) {
      const robj = it.Peek_Obj()
      robj.Set_Visible(robj.Is_Force_Visible() || !camera.Cull_Sphere(robj.Get_Bounding_Sphere()))
      // Prepare visible objects for LOD:
      if (robj.Is_Really_Visible() && !robj.Is_Ignoring_LOD_Cost()) robj.Prepare_LOD(camera)
    }
    this.Visibility_Checked = true
  }

  /** Casts a ray against every object in the scene. */
  override Compute_Point_Visibility(rinfo: RenderInfoClass, point: Vector3): number {
    const res = new CastResultStruct()
    const raytest = new RayCollisionTestClass(new LineSegClass(rinfo.Camera.Get_Position(), point), res, COLL_TYPE_PROJECTILE)
    const it = new RefRenderObjListIterator(this.RenderList)
    for (it.First(); !it.Is_Done(); it.Next()) it.Peek_Obj().Cast_Ray(raytest)
    return res.Fraction === 1 ? 1 : 0
  }

  protected override Customized_Render(rinfo: RenderInfoClass): void {
    // If visibility has not been checked for this scene since the last Render() call, check it.
    if (!this.Visibility_Checked) this.Visibility_Check(rinfo.Camera)
    this.Visibility_Checked = false

    // allow all objects in the update list to do their "every frame" processing
    const it = new RefRenderObjListIterator(this.UpdateList)
    for (it.First(); !it.Is_Done(); it.Next()) it.Peek_Obj().On_Frame_Update()

    // Turn off lights in case we have none
    for (let i = 0; i < 4; i++) DX8Wrapper.Set_Light(i, null)

    if (!rinfo.light_environment) {
      lenv ??= new LightEnvironmentClass()
      lenv.Reset(black, this.AmbientLight)
      for (const light of this.LightList) lenv.Add_Light(light)
      lenv.Pre_Render_Update(rinfo.Camera.Get_Transform())
      rinfo.light_environment = lenv
    }

    for (it.First(this.RenderList); !it.Is_Done(); it.Next()) {
      const robj = it.Peek_Obj()
      if (robj.Is_Really_Visible()) robj.Render(rinfo)
    }
  }

  protected override Post_Render_Processing(_rinfo: RenderInfoClass): void {
    // These objects have notified us that they want to be released. Unlink them from the scene or their container, then remove them from the list.
    const it = new RefRenderObjListIterator(this.ReleaseList)
    for (it.First(); !it.Is_Done(); it.Next()) {
      const robj = it.Peek_Obj()
      const container = robj.Get_Container()
      if (container) container.Remove_Sub_Object(robj)
      else robj.Remove()
    }
    this.ReleaseList.Reset_List()
  }
}
