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

// Translated to TypeScript and changed: W3DPropBuffer.h and W3DPropBuffer.cpp. References to render objects are not counted (see rendobj.ts). Left out: m_anythingChanged, which nobody reads.
// A repair of the reference: the mirror picture of the water does not cull. And where the crate draws (crate.ts) it has those for which there is a model of our own.

import {
  type CameraClass, Coord3D, Crate, G, GeometryInfo, GeometryType, LightClass, LightClass_LightType, LightEnvironmentClass, MAX_GLOBAL_LIGHTS, Matrix3D, ObjectShroudStatus, type RenderInfoClass,
  type RenderObjClass, ShaderClass, Snapshot, SphereClass, Vector3, W3DShroudMaterialPassClass, WW3DAssetManager, type Xfer, compareNoCase, ref,
} from './all.ts'

const fround = Math.fround

const { OBJECTSHROUD_INVALID, OBJECTSHROUD_CLEAR, OBJECTSHROUD_SHROUDED } = ObjectShroudStatus

const MAX_PROPS = 4000
const MAX_TYPES = 64

/** The individual data for a prop. */
export class TProp {
  /** Render object for this prop, null when it is gone. */
  m_robj: RenderObjClass | null = null
  id = 0
  /** Drawing location */
  readonly location = new Coord3D()
  /** Type of prop. Index into m_propTypes */
  propType = 0
  ss: ObjectShroudStatus = OBJECTSHROUD_INVALID
  /** Visible flag, updated each frame. */
  visible = false
  /** For the crate: when it was in sight last the shroud did not hide it. */
  isShown = false
  /** Bounding sphere for culling to set the visible flag. */
  readonly bounds = new SphereClass()
}

/** The individual data for a prop type. */
export class TPropType {
  declare readonly m_robj: RenderObjClass
  /** Name of the render obj. */
  declare readonly m_robjName: string
  /** Bounding boxes for the base prop models. */
  declare readonly m_bounds: SphereClass

  constructor(robj: RenderObjClass, name: string) {
    this.m_robj = robj
    this.m_robjName = name
    this.m_bounds = robj.Get_Bounding_Sphere().clone()
  }
}

const zeroVector = new Vector3(0, 0, 0)
const xVector = new Vector3(1, 0, 0)
const yVector = new Vector3(0, 1, 0)
// Made once, since they are needed for each picture.
const color = new Vector3()
const lightPos = new Vector3()
const mtx = new Matrix3D()

/** Draw buffer for the props. */
export class W3DPropBuffer extends Snapshot {
  /** The prop buffer.  All props are stored here. */
  readonly m_props: TProp[] = []
  m_initialized = false
  m_doCull = false
  /** For the crate: goes up when one comes, goes, is hidden or is seen again. */
  m_version = 0
  /** Info about a kind of prop. */
  readonly m_propTypes: TPropType[] = []
  /** Custom render pass which applies shrouds to objects */
  readonly m_propShroudMaterialPass = new W3DShroudMaterialPassClass()
  readonly m_light = new LightClass(LightClass_LightType.DIRECTIONAL)
  private readonly lightEnv = new LightEnvironmentClass()

  constructor() {
    super()
    this.m_initialized = true
  }

  /** Destructor. Releases w3d assets. */
  override destroy(): void {
    this.clearAllProps()
    super.destroy()
  }

  /** Called when the view changes. */
  doFullUpdate(): void { this.m_doCull = true }

  /** Culls the props, marking the visible flag. */
  cull(camera: CameraClass): void {
    for (const prop of this.m_props) prop.visible = !camera.Cull_Sphere(prop.bounds)
  }

  /** Removes all props. */
  clearAllProps(): void {
    this.m_props.length = 0
    this.m_propTypes.length = 0
    this.m_version++
  }

  /** Adds a type of prop (model & texture). */
  addPropType(modelName: string): number {
    if (this.m_propTypes.length >= MAX_TYPES) return 0

    const robj = WW3DAssetManager.Get_Instance()!.Create_Render_Obj(modelName)
    if (robj === null) return -1
    this.m_propTypes.push(new TPropType(robj, modelName))
    return this.m_propTypes.length - 1
  }

  /** Adds a prop.  Name is the W3D model name. */
  addProp(id: number, location: Coord3D, angle: number, scale: number, modelName: string): void {
    if (this.m_props.length >= MAX_PROPS) return
    if (!this.m_initialized) return
    let propType = this.m_propTypes.findIndex(type => compareNoCase(type.m_robjName, modelName) === 0)
    if (propType < 0) {
      propType = this.addPropType(modelName)
      if (propType < 0) return
    }

    const prop = new TProp()
    prop.id = id
    prop.m_robj = this.m_propTypes[propType]!.m_robj.Clone()!
    prop.propType = propType
    this.setPosition(prop, location, angle, scale)
    this.m_props.push(prop)
    this.m_version++
  }

  private setPosition(prop: TProp, location: Coord3D, angle: number, scale: number): void {
    const place = new Vector3(location.x, location.y, location.z)
    mtx.Make_Identity()
    mtx.Rotate_Z(angle)
    mtx.Scale(scale)
    mtx.Set_Translation(place)
    prop.location.set(location)
    prop.m_robj!.Set_Transform(mtx)
    prop.m_robj!.Set_ObjectScale(scale)
    // Translate the bounding sphere of the model.
    prop.bounds.set(this.m_propTypes[prop.propType]!.m_bounds)
    prop.bounds.Center.plusEquals(place)
  }

  private forget(prop: TProp): void {
    prop.location.set_Real_Real_Real(0, 0, 0)
    prop.propType = -1
    prop.m_robj = null
    this.m_version++
    // Translate the bounding sphere of the model.
    prop.bounds.Center.Set(0, 0, 0)
    prop.bounds.Radius = 1
  }

  /** Removes any props that would be under a building. */
  removePropsForConstruction(pos: Coord3D, geom: GeometryInfo, angle: number): void {
    // Just iterate all trees, as even non-collidable ones get removed.
    for (const prop of this.m_props) {
      if (prop.m_robj === null) continue // already deleted.
      const radius = prop.bounds.Radius
      const info = new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, false, fround(5 * radius), fround(2 * radius), fround(2 * radius))
      if (G.ThePartitionManager!.geomCollidesWithGeom(pos, geom, angle, prop.location, info, 0)) this.forget(prop)
    }
  }

  /** Sets the shroud to status, so it is recomputed. */
  notifyShroudChanged(): void {
    for (const prop of this.m_props) prop.ss = G.ThePartitionManager ? OBJECTSHROUD_INVALID : OBJECTSHROUD_CLEAR
  }

  /** Draws the props.  Uses camera to cull. */
  drawProps(rinfo: RenderInfoClass): void {
    if (this.m_doCull && !ShaderClass.Is_Backface_Culling_Inverted()) this.cull(rinfo.Camera)
    const objectLighting = G.TheWritableGlobalData!.m_terrainObjectsLighting[G.TheWritableGlobalData!.m_timeOfDay]!

    const { lightEnv, m_light } = this
    const { ambient } = objectLighting[0]!
    color.Set(ambient.red, ambient.green, ambient.blue)
    lightEnv.Reset(zeroVector, color) // arbitrary center point.

    for (let i = 0; i < MAX_GLOBAL_LIGHTS; ++i) {
      const light = objectLighting[i]!
      m_light.Set_Ambient(zeroVector)
      color.Set(light.diffuse.red, light.diffuse.green, light.diffuse.blue)
      m_light.Set_Diffuse(color)
      m_light.Set_Specular(zeroVector)
      lightPos.Set(light.lightPos.x, light.lightPos.y, light.lightPos.z)
      mtx.Set_Vector3_Vector3_Vector3_Vector3(xVector, yVector, lightPos, zeroVector)
      m_light.Set_Transform(mtx)
      lightEnv.Add_Light(m_light)
    }

    rinfo.light_environment = lightEnv
    const shroud = G.TheTerrainRenderObject!.getShroud()
    // What the water mirrors stays as it is.
    const crate = ShaderClass.Is_Backface_Culling_Inverted() ? null : Crate.props
    for (const prop of this.m_props) {
      if (!prop.visible) continue
      if (prop.m_robj === null) continue
      if (prop.ss === OBJECTSHROUD_INVALID) {
        const localPlayerIndex = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
        prop.ss = G.ThePartitionManager!.getPropShroudStatusForPlayer(localPlayerIndex, prop.location)
      }
      if (crate?.has(this.m_propTypes[prop.propType]!)) {
        const isShown = prop.ss > OBJECTSHROUD_INVALID && prop.ss < OBJECTSHROUD_SHROUDED
        if (isShown !== prop.isShown) this.m_version++
        prop.isShown = isShown
        continue
      }
      if (prop.ss >= OBJECTSHROUD_SHROUDED) continue
      if (prop.ss <= OBJECTSHROUD_INVALID) continue
      // The C++ also asks for ss != CELLSHROUD_CLEAR, which is 0 and always true here.
      if (shroud) {
        rinfo.Push_Material_Pass(this.m_propShroudMaterialPass)
        prop.m_robj.Render(rinfo)
        rinfo.Pop_Material_Pass()
      } else {
        prop.m_robj.Render(rinfo)
      }
    }
    rinfo.light_environment = null
    crate?.tell(this)
  }

  override crc(_xfer: Xfer): void {
    // empty. jba [8/11/2003]
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }

  override loadPostProcess(): void {
    // empty. jba [8/11/2003]
  }
}
