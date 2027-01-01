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

// Translated to TypeScript and changed: W3DScene.h and W3DScene.cpp. Left out: what only cards without a stencil buffer need to show units behind buildings (USE_NON_STENCIL_OCCLUSION),
// and Granny's models.

import {
  IN_SIGHT, LENT, type AABoxClass, type Shadow, BESIDE, COLL_TYPE_ALL, type CameraClass, CastResultStruct, Crate, CustomScenePassModes, D3DBLEND_INVSRCALPHA, D3DBLEND_ONE, D3DBLEND_SRCALPHA, D3DBLEND_ZERO, D3DCMP_ALWAYS, D3DCMP_EQUAL, D3DCMP_LESS,
  D3DCMP_NEVER, D3DCOLORWRITEENABLE_ALPHA, D3DCOLORWRITEENABLE_BLUE, D3DCOLORWRITEENABLE_GREEN, D3DCOLORWRITEENABLE_RED, D3DFILL_SOLID, D3DFILL_WIREFRAME, D3DFVF_DIFFUSE,
  D3DFVF_XYZRHW, D3DPOINTER, D3DPT_TRIANGLESTRIP, D3DRS_ALPHABLENDENABLE, D3DRS_AMBIENT, D3DRS_COLORWRITEENABLE, D3DRS_DESTBLEND, D3DRS_FILLMODE, D3DRS_SRCBLEND, D3DRS_STENCILENABLE,
  D3DRS_STENCILFAIL, D3DRS_STENCILFUNC, D3DRS_STENCILMASK, D3DRS_STENCILPASS, D3DRS_STENCILREF, D3DRS_STENCILWRITEMASK, D3DRS_STENCILZFAIL, D3DRS_ZBIAS, D3DRS_ZENABLE, D3DRS_ZFUNC,
  D3DSTENCILOP_KEEP, D3DSTENCILOP_REPLACE, D3DSTENCILOP_ZERO, DX8Wrapper, DoParticles, DoShadows, DoTrees, type Drawable, type DrawableInfo, DrawableInfo_ExtraRenderFlags, G,
  HSV_To_RGB, KindOfType, LOGICFRAMES_PER_SECOND, LightClass, LightClass_LightType, LightEnvironmentClass, type LineSegClass, MAX_PLAYER_COUNT, MaterialPassClass, ObjectID, ObjectShroudStatus,
  PrepareShadows, RGB_To_HSV, RayCollisionTestClass, RefRenderObjListIterator, type RenderInfoClass, RenderInfoClass_RINFO_OVERRIDE_FLAGS, type RenderObjClass,
  RenderObjClass_CLASSID_IMAGE3D, RenderObjClass_CLASSID_TILEMAP, type Rows, SHADE_CNST, SceneClass_ExtraPassPolyRenderType, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_ColorMaskType,
  ShaderClass_CullModeType, ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, ShaderClass_DetailAlphaFuncType, ShaderClass_DetailColorFuncType, ShaderClass_DstBlendFuncType,
  ShaderClass_FogFuncType, ShaderClass_PriGradientType, ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType, SimpleSceneClass, SortingRendererClass,
  SphereClass, Spheres_Intersect, StDrawableDirtyStuffLocker, Stage, StealthLookType, SubsystemInterface, TheDX8MeshRenderer, Vector3, VertexMaterialClass, VertexMaterialClass_PresetType,
  W3DDynamicLight, W3DMaskMaterialPassClass, W3DShroudMaterialPassClass, W3DStatusCircle, WW3D, mixin, ref,
} from './all.ts'

const fround = Math.fround

const {
  ERF_IS_NORMAL, ERF_IS_TRANSLUCENT, ERF_POTENTIAL_OCCLUDER, ERF_POTENTIAL_OCCLUDEE, ERF_IS_NON_OCCLUDER_OR_OCCLUDEE, ERF_DELAYED_RENDER,
} = DrawableInfo_ExtraRenderFlags
const { OBJECTSHROUD_INVALID, OBJECTSHROUD_CLEAR, OBJECTSHROUD_PARTIAL_CLEAR, OBJECTSHROUD_FOGGED, OBJECTSHROUD_SHROUDED } = ObjectShroudStatus
const { EXTRA_PASS_DISABLE, EXTRA_PASS_LINE, EXTRA_PASS_CLEAR_LINE } = SceneClass_ExtraPassPolyRenderType
const { SCENE_PASS_DEFAULT, SCENE_PASS_ALPHA_MASK } = CustomScenePassModes

const D3DCOLORWRITEENABLE_RGB = D3DCOLORWRITEENABLE_BLUE | D3DCOLORWRITEENABLE_GREEN | D3DCOLORWRITEENABLE_RED

// No texturing, no zbuffer reading/writing, primary gradient, no blending, no fogging - mostly for use in solid-colored opaque objects.
let PlayerColorShader: ShaderClass | null = null
const SC_PLAYER_COLOR = (): number =>
  SHADE_CNST(
    ShaderClass_DepthCompareType.PASS_ALWAYS, ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, ShaderClass_SrcBlendFuncType.SRCBLEND_ONE,
    ShaderClass_DstBlendFuncType.DSTBLEND_ZERO, ShaderClass_FogFuncType.FOG_DISABLE, ShaderClass_PriGradientType.GRADIENT_MODULATE, ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE,
    ShaderClass_TexturingType.TEXTURING_DISABLE, ShaderClass_AlphaTestType.ALPHATEST_DISABLE, ShaderClass_CullModeType.CULL_MODE_ENABLE, ShaderClass_DetailColorFuncType.DETAILCOLOR_DISABLE,
    ShaderClass_DetailAlphaFuncType.DETAILALPHA_DISABLE,
  )

const ZBias = fround(0.0001)
const one = new Vector3(1, 1, 1)
const zero = new Vector3(0, 0, 0)

// of functions that are called for each object of a frame
const sphere_vector = new Vector3()
const sph = new SphereClass()
/** Of gatherLights: the dynamic lights that are on, and center and radius of each. */
const shiningLights: W3DDynamicLight[] = []
let lightSpheres = new Float32Array(4 * 32)
const sumTint = new Vector3()
const temp = new Vector3()
const restore = new Vector3()
const lightEnv = new LightEnvironmentClass()
const oldDiffuse = new Vector3()
const oldAmbient = new Vector3()
const hsv = new Vector3()
const rgb = new Vector3()
const nearZ = ref(0)
const farZ = ref(0)

const drawableInfoOf = (robj: RenderObjClass): DrawableInfo | null => robj.Get_User_Data() as DrawableInfo | null

/** What is so far outside of what the camera sees that nobody has to ask where it stands exactly. */
export class Outside {
  /** Of each plane its normal and its distance */
  private readonly planes: number[]

  constructor(camera: CameraClass) { this.planes = camera.Get_Frustum().Planes.flatMap(({ D, N }) => [N.X, N.Y, N.Z, D]) }
  has({ x, y, z }: { x: number; y: number; z: number }, reach: number): boolean { return this.hasPoint(x, y, z, reach) }
  hasPoint(x: number, y: number, z: number, reach: number): boolean {
    const { planes } = this
    // The numbers of the exact test are rounded.
    for (let i = 0; i < planes.length; i += 4) if (x * planes[i]! + y * planes[i + 1]! + z * planes[i + 2]! - planes[i + 3]! > reach + 1) return true
    return false
  }
  /** Whether somebody with this reach is in the picture. Nobody is quite as large as that, so at the edge the answer is null: his sphere has to say it, as in the C++. Who counts as seen walks on, and asks chance for his next movement. */
  sees(x: number, y: number, z: number, reach: number): boolean | null { return this.hasPoint(x, y, z, reach) ? false : this.hasPoint(x, y, z, -reach - 2) ? null : true }
}

/** A quick ray-sphere test (Graphics Gems I,  p388) */
function rayMissesSphere(ray: LineSegClass, sphere: SphereClass): boolean {
  // make a vector from the ray origin to the sphere center
  Vector3.Subtract(sphere.Center, ray.Get_P0(), sphere_vector)
  const Alpha = Vector3.Dot_Product(sphere_vector, ray.Get_Dir())
  const Beta = fround(fround(sphere.Radius * sphere.Radius) - fround(Vector3.Dot_Product(sphere_vector, sphere_vector) - fround(Alpha * Alpha)))
  return Beta < 0
}

const getLocalPlayerIndex = (): number => (G.ThePlayerList ? G.ThePlayerList.getLocalPlayer()!.getPlayerIndex() : 0)

/** What the player sees of a drawable. For one with an object the call may take the render object out of its scene. */
export function shroudStatusOf(robj: RenderObjClass, drawInfo: DrawableInfo, draw: Drawable, localPlayerIndex: number): ObjectShroudStatus {
  const TheGameLogic = G.TheGameLogic!
  const obj = draw.getObject()
  if (obj) {
    const ss = obj.getShroudedStatus(localPlayerIndex)
    // For objects like planes, that pop out of the shroud, fire, then head back, we keep drawing them for 2 seconds after they return to the fogged area,
    // so the player can see them and missiles chasing them.  jba.
    if (ss === OBJECTSHROUD_CLEAR) draw.setShroudClearFrame(TheGameLogic.getFrame())
    else if (ss >= OBJECTSHROUD_FOGGED && draw.getShroudClearFrame() !== 0) {
      const limit = (obj.isEffectivelyDead() ? 5 : 2) * LOGICFRAMES_PER_SECOND
      // It's been less than 2 seconds since we could see them clear, so keep showing them.
      if (TheGameLogic.getFrame() < limit + draw.getShroudClearFrame()) return OBJECTSHROUD_PARTIAL_CLEAR
    }
    return ss
  }
  // drawable with no object so no way to know if it's shrouded.
  // Check to see if there is another unrelated object which controls the shroud status (Hack for prison camps which contain enemy prisoner drawables)
  if (drawInfo.m_shroudStatusObjectID !== ObjectID.INVALID_ID) {
    const shroudObject = TheGameLogic.findObjectByID(drawInfo.m_shroudStatusObjectID)
    // we will assume that drawables without objects are 'particle' like and therefore don't need drawing if fogged/shrouded.
    if (shroudObject && shroudObject.getShroudedStatus(localPlayerIndex) >= OBJECTSHROUD_FOGGED) return OBJECTSHROUD_SHROUDED
  }
  return OBJECTSHROUD_CLEAR
}

/** The world: the ground, all models, their lights and what lies between the player and them. */
export interface RTS3DScene extends SubsystemInterface {}
export class RTS3DScene extends SimpleSceneClass implements SubsystemInterface {
  /** In the order of the C++'s list: a new one comes to the front. */
  protected readonly m_dynamicLightList: W3DDynamicLight[] = []
  protected m_drawTerrainOnly = false
  protected readonly m_globalLight: (LightClass | null)[] = []
  /** a light to modify for fogged objects */
  protected m_scratchLight = new LightClass(LightClass_LightType.DIRECTIONAL)
  /** the global lights as infantry sees them */
  protected readonly m_infantryLight: LightClass[] = []
  protected m_numGlobalLights = 0
  protected readonly m_defaultLightEnv = new LightEnvironmentClass()
  protected readonly m_foggedLightEnv = new LightEnvironmentClass()

  protected readonly m_shroudMaterialPass = new W3DShroudMaterialPassClass()
  protected readonly m_maskMaterialPass = new W3DMaskMaterialPassClass()
  /** second pass of objects seen with heat vision */
  protected readonly m_heatVisionMaterialPass = new MaterialPassClass()
  /** in place of the regular pass, for enemies that were detected */
  protected readonly m_heatVisionOnlyPass = new MaterialPassClass()
  protected m_customPassMode: CustomScenePassModes = SCENE_PASS_DEFAULT

  // The queues of a frame, of which only the first m_num... count.
  protected m_translucentObjectsCount = 0
  protected readonly m_translucentObjectsBuffer: RenderObjClass[] = []
  /** objects which may block other objects from being visible */
  protected readonly m_potentialOccluders: RenderObjClass[] = []
  /** objects which may be blocked from visibility by other objects. */
  protected readonly m_potentialOccludees: RenderObjClass[] = []
  /** objects which are neither (small rocks, shrubs, etc.). */
  protected readonly m_nonOccludersOrOccludees: RenderObjClass[] = []
  protected m_numPotentialOccluders = 0
  protected m_numPotentialOccludees = 0
  protected m_numNonOccluderOrOccludee = 0
  /** Not in the C++: what Visibility_Check has found in sight and nobody else draws. Of thousands of objects these are few, or with the crate nearly none. */
  private readonly m_others: RenderObjClass[] = []

  protected m_camera: CameraClass | null = null

  constructor() {
    super()
    PlayerColorShader ??= new ShaderClass(SC_PLAYER_COLOR())
    for (let i = 0; i < LightEnvironmentClass.MAX_LIGHTS; i++) {
      this.m_globalLight[i] = null
      this.m_infantryLight[i] = new LightClass(LightClass_LightType.DIRECTIONAL)
    }

    const heatVisionMtl = new VertexMaterialClass()
    heatVisionMtl.Set_Lighting(true)
    heatVisionMtl.Set_Ambient_float_float_float(0, 0, 0)
    heatVisionMtl.Set_Diffuse_float_float_float(fround(0.02), fround(0.01), 0)
    heatVisionMtl.Set_Emissive_float_float_float(0.5, fround(0.2), 0)
    const heatVisionShader = ShaderClass._PresetAdditiveSolidShader.clone()
    heatVisionShader.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_EQUAL)
    this.m_heatVisionMaterialPass.Set_Material(heatVisionMtl)
    this.m_heatVisionMaterialPass.Set_Shader(heatVisionShader)
    heatVisionShader.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_LEQUAL)
    heatVisionShader.Set_Depth_Mask(ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE)
    this.m_heatVisionOnlyPass.Set_Material(heatVisionMtl)
    this.m_heatVisionOnlyPass.Set_Shader(heatVisionShader)
    heatVisionMtl.Release_Ref()
  }

  init(): void {}
  update(): void {}
  reset(): void {}

  setGlobalLight(pLight: LightClass | null, lightIndex = 0): void {
    if (this.m_numGlobalLights < lightIndex + 1) this.m_numGlobalLights = lightIndex + 1
    this.m_globalLight[lightIndex] = pLight
  }

  setCustomPassMode(mode: CustomScenePassModes): void { this.m_customPassMode = mode }
  getCustomPassMode(): CustomScenePassModes { return this.m_customPassMode }
  drawTerrainOnly(draw: boolean): void { this.m_drawTerrainOnly = draw }

  /**
   * Does a ray meet an object of the scene? By default, it only tests objects determined to be visible to the user. testAll forces it to test all objects in the scene.
   * collisionType is a mask of the kinds of objects that count. Afterwards the ray ends at the object, which is raytest.CollidedRenderObj.
   */
  castRay(raytest: RayCollisionTestClass, testAll: boolean, collisionType: number): boolean {
    const result = new CastResultStruct()
    // check if a mesh is translucent before colliding with it. Skips headlights, etc.
    const tempRayTest = new RayCollisionTestClass(raytest.Ray, result, COLL_TYPE_ALL, true)
    const ray = tempRayTest.Ray
    const newEndPoint = new Vector3()
    let hit = false

    const meet = (robj: RenderObjClass): void => {
      // only intersect if it was visible or if we must test all
      if (!(robj.Get_Collision_Type() & collisionType) || !(testAll || robj.Is_Really_Visible())) return
      if (rayMissesSphere(ray, robj.Get_Bounding_Sphere())) return

      // Do a more accurate test against object geometry
      if (robj.Cast_Ray(tempRayTest)) {
        // Found an object closer than last closest object. Refine the search by making the ray shorter.
        raytest.CollidedRenderObj = robj
        hit = true
        ray.Compute_Point(result.Fraction, newEndPoint)
        ray.Set(raytest.Ray.Get_P0(), newEndPoint)
        // intersection point is at the end of shortened ray, so adjust fraction to 1.0
        result.Fraction = 1
      }
    }
    if (Crate.rows && !testAll) this.forEachShown(meet, ray)
    else {
      const it = new RefRenderObjListIterator(this.RenderList)
      for (it.First(); !it.Is_Done(); ) {
        const robj = it.Peek_Obj()
        it.Next()
        meet(robj)
      }
    }

    raytest.Ray.set(ray)
    return hit
  }

  override Visibility_Check(camera: CameraClass): void {
    const lockDirtyStuff = new StDrawableDirtyStuffLocker()
    const it = new RefRenderObjListIterator(this.RenderList)

    this.m_numPotentialOccluders = 0
    this.m_numPotentialOccludees = 0
    this.m_translucentObjectsCount = 0
    this.m_numNonOccluderOrOccludee = 0
    this.m_others.length = 0

    const TheGlobalData = G.TheWritableGlobalData!
    const { TheGameLogic } = G
    // make sure occlusion is enabled when game starts (frame 0).
    const currentFrame = Math.max(TheGameLogic ? TheGameLogic.getFrame() : 0, TheGlobalData.m_defaultOcclusionDelay + 1)
    const showBehindBuildingMarkers = TheGlobalData.m_enableBehindBuildingMarkers && TheGameLogic!.getShowBehindBuildingMarkers()

    if (ShaderClass.Is_Backface_Culling_Inverted()) {
      // we are rendering reflections
      for (it.First(); !it.Is_Done(); it.Next()) {
        const robj = it.Peek_Obj()
        const draw = drawableInfoOf(robj)?.m_drawable
        robj.Set_Visible(robj.Is_Force_Visible() || ((!draw || draw.getDrawsInMirror()) && !camera.Cull_Sphere(robj.Get_Bounding_Sphere())))
      }
      G.TheGameClient?.m_table.shown.fill(1)
    } else {
      const crate = this.m_customPassMode === SCENE_PASS_DEFAULT && this.Get_Extra_Pass_Polygon_Mode() === EXTRA_PASS_DISABLE ? Crate.rows : null
      crate?.begin(this)
      const outside = new Outside(camera)
      // If the bounding sphere is not in front of all the frustum planes, it is invisible.
      const look = (robj: RenderObjClass, isInSight: boolean | null = null): void => {
        if (robj.Is_Force_Visible()) {
          robj.Set_Visible(true)
          this.m_others.push(robj)
          return
        }
        if (Crate.rows) {
          robj.In_Crate = crate !== null && this.goesToCrate(crate, robj, camera, isInSight)
          if (robj.In_Crate) return
        }
        if (robj.Is_Hidden() || camera.Cull_Sphere(robj.Get_Bounding_Sphere())) {
          robj.Set_Visible(false)
          return
        }

        // need to keep track of occluders and ocludees for subsequent code.
        const drawInfo = drawableInfoOf(robj)
        const draw = drawInfo ? drawInfo.m_drawable : null
        if (drawInfo && draw) {
          drawInfo.m_flags = ERF_IS_NORMAL // clear any rendering flags that may be in effect.
          if (draw.isDrawableEffectivelyHidden() || draw.getFullyObscuredByShroud()) {
            robj.Set_Visible(false)
            return
          }

          if (draw.getEffectiveOpacity() !== 1 && this.m_translucentObjectsCount < TheGlobalData.m_maxVisibleTranslucentObjects) {
            drawInfo.m_flags |= ERF_IS_TRANSLUCENT
            this.m_translucentObjectsBuffer[this.m_translucentObjectsCount++] = robj
          }
          if (showBehindBuildingMarkers) this.queueForOcclusion(robj, draw, drawInfo, currentFrame)
        }
        robj.Set_Visible(true)
        this.m_others.push(robj)
      }
      // Loop over all top-level RenderObjects in this scene.
      if (Crate.rows) this.lookAtTable(outside, crate ? BESIDE : 0, look)
      else for (it.First(); !it.Is_Done(); it.Next()) {
        const robj = it.Peek_Obj()
        if (robj.Leader?.m_isLagging && !robj.Is_Force_Visible() && outside.has(robj.Leader.getPosition(), Math.sqrt(3) * robj.Get_Reach())) robj.Set_Visible(false) // The sphere is one around a box around the box that turns.
        else look(robj)
      }
    }

    this.Visibility_Checked = true
    lockDirtyStuff.destroy()
  }
  /** When the crate draws: all of the scene, but of those whose place and reach say that they are not in sight nothing is touched. */
  private lookAtTable(outside: Outside, beside: number, look: (robj: RenderObjClass, isInSight?: boolean | null) => void): void {
    const { asleep, drawables, places, reach, shown } = G.TheGameClient!.m_table
    for (let row = drawables.length - 1; row >= 0; row--) {
      if (asleep[row] && shown[row] === 0) continue
      const x = places[3 * row]!, y = places[3 * row + 1]!, z = places[3 * row + 2]!
      let isOutside = outside.hasPoint(x, y, z, reach[row]! + beside)
      if (isOutside && shown[row] === 0) continue
      const draw = drawables[row]
      if (!draw) continue
      if (Number.isNaN(reach[row])) {
        draw.workOutReach()
        isOutside = outside.hasPoint(x, y, z, reach[row]! + beside)
      }
      // The place and the reach are enough for the crate, which looks for itself. What reaches nobody knows how far asks its sphere.
      const isInSight = reach[row] === Infinity ? null : !outside.hasPoint(x, y, z, reach[row]!)
      if (asleep[row]! >= LENT) {
        if (!isOutside && isInSight !== null) {
          const now = isInSight ? IN_SIGHT : 1
          if (shown[row] === now) continue
          shown[row] = now
          for (const dm of draw.getDrawModulesNonDirty()) {
            const robj = dm.getSceneObject()
            if (robj && robj.Is_Really_Visible() !== isInSight) robj.Set_Visible(isInSight)
          }
          continue
        }
        Crate.lender!.end(draw)
      }
      for (const dm of draw.getDrawModulesNonDirty()) {
        const robj = dm.getSceneObject()
        if (!robj || robj.Peek_Scene() !== this) continue
        if (isOutside && !robj.Is_Force_Visible()) {
          robj.In_Crate = false
          robj.Set_Visible(false)
        } else look(robj, outside.sees(x, y, z, reach[row]!))
      }
      shown[row] = isOutside ? 0 : 1
    }
    for (const robj of this.m_loose) look(robj)
  }
  /** Of what is in sight, only what this ray may meet by its place and its reach. */
  private forEachShown(meet: (robj: RenderObjClass) => void, ray: LineSegClass): void {
    const { drawables, places, reach, shown } = G.TheGameClient!.m_table, from = ray.Get_P0(), dir = ray.Get_Dir()
    for (let row = drawables.length - 1; row >= 0; row--) {
      if (shown[row] === 0) continue
      const x = places[3 * row]! - from.X, y = places[3 * row + 1]! - from.Y, z = places[3 * row + 2]! - from.Z, along = x * dir.X + y * dir.Y + z * dir.Z
      if (x * x + y * y + z * z - along * along > (reach[row]! + 1) ** 2) continue
      for (const dm of drawables[row]?.getDrawModulesNonDirty() ?? []) {
        const robj = dm.getSceneObject()
        if (robj && robj.Peek_Scene() === this) meet(robj)
      }
    }
    for (const robj of this.m_loose) meet(robj)
  }
  /** The shadows of whoever stands so near to this box that a volume can reach into it. */
  forEachShadow({ Center, Extent }: AABoxClass, update: (shadow: Shadow | null) => void): void {
    const { asleep, drawables, places, reach, shadowReach } = G.TheGameClient!.m_table
    for (let row = drawables.length - 1; row >= 0; row--) {
      if (asleep[row]) continue
      if (Number.isNaN(reach[row])) drawables[row]?.workOutReach()
      const near = shadowReach[row]!
      if (near === 0 || Math.abs(places[3 * row]! - Center.X) > Extent.X + near || Math.abs(places[3 * row + 1]! - Center.Y) > Extent.Y + near || Math.abs(places[3 * row + 2]! - Center.Z) > Extent.Z + near) continue
      for (const dm of drawables[row]?.getDrawModulesNonDirty() ?? []) update(dm.getSceneObject()?.Own_Shadow ?? null)
    }
    for (const robj of this.m_loose) update(robj.Own_Shadow)
  }
  /** What stands in the scene without a drawable that it follows: tracks, lines, lights, what a player remembers. */
  private readonly m_loose: RenderObjClass[] = []
  override Add_Render_Object(obj: RenderObjClass): void {
    super.Add_Render_Object(obj)
    if (obj.Leader === null && !this.m_loose.includes(obj)) this.m_loose.push(obj)
  }
  override Remove_Render_Object(obj: RenderObjClass): void {
    super.Remove_Render_Object(obj)
    const at = obj.Leader === null ? this.m_loose.indexOf(obj) : -1
    if (at >= 0) this.m_loose.splice(at, 1)
  }
  override Remove_All_Render_Objects(): void {
    super.Remove_All_Render_Objects()
    this.m_loose.length = 0
  }
  /** Whether the crate draws it. Then it is only said here whether it is in sight. */
  private goesToCrate(crate: Rows, robj: RenderObjClass, camera: CameraClass, isInSight: boolean | null): boolean {
    const info = drawableInfoOf(robj), draw = info && info.m_drawable
    if (!info || robj.Is_Hidden() || (draw && (draw.isDrawableEffectivelyHidden() || draw.getFullyObscuredByShroud()))) return false
    if (isInSight !== null) {
      if (!crate.takes(robj, draw)) return false
      robj.Set_Visible(isInSight)
      return true
    }
    const sphere = robj.Get_Bounding_Sphere()
    sph.Center.set(sphere.Center)
    sph.Radius = sphere.Radius + BESIDE
    if (camera.Cull_Sphere(sph) || !crate.takes(robj, draw)) return false
    robj.Set_Visible(!camera.Cull_Sphere(sphere))
    return true
  }
  /** Is a visible drawable an occluder, an occludee or nothing of both? A translucent one is drawn from m_translucentObjectsBuffer and must not be drawn twice. */
  private queueForOcclusion(robj: RenderObjClass, draw: Drawable, drawInfo: DrawableInfo, currentFrame: number): void {
    const TheGlobalData = G.TheWritableGlobalData!
    const isTranslucent = (drawInfo.m_flags & ERF_IS_TRANSLUCENT) !== 0
    if (draw.isKindOf(KindOfType.KINDOF_STRUCTURE) && this.m_numPotentialOccluders < TheGlobalData.m_maxVisibleOccluderObjects) {
      if (!isTranslucent) this.m_potentialOccluders[this.m_numPotentialOccluders++] = robj
      drawInfo.m_flags |= ERF_POTENTIAL_OCCLUDER
      return
    }
    const obj = draw.getObject()
    if (
      obj &&
      (draw.isKindOf(KindOfType.KINDOF_SCORE) || draw.isKindOf(KindOfType.KINDOF_SCORE_CREATE) || draw.isKindOf(KindOfType.KINDOF_SCORE_DESTROY) ||
        draw.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)) &&
      obj.getSafeOcclusionFrame() <= currentFrame && this.m_numPotentialOccludees < TheGlobalData.m_maxVisibleOccludeeObjects
    ) {
      // We process transucent units twice (also in m_translucentObjectsBuffer) because we need to see them when occluded.
      this.m_potentialOccludees[this.m_numPotentialOccludees++] = robj
      drawInfo.m_flags |= ERF_POTENTIAL_OCCLUDEE
    } else if (drawInfo.m_flags === ERF_IS_NORMAL && this.m_numNonOccluderOrOccludee < TheGlobalData.m_maxVisibleNonOccluderOrOccludeeObjects) {
      // regular object with no custom effects but still needs to be delayed to get the occlusion feature to work correctly.
      this.m_nonOccludersOrOccludees[this.m_numNonOccluderOrOccludee++] = robj
      drawInfo.m_flags |= ERF_IS_NON_OCCLUDER_OR_OCCLUDEE
    }
  }

  renderSpecificDrawables(rinfo: RenderInfoClass, numDrawables: number, theDrawables: readonly Drawable[]): void {
    const lockDirtyStuff = new StDrawableDirtyStuffLocker()
    const localPlayerIndex = getLocalPlayerIndex()
    this.gatherLights()
    const it = new RefRenderObjListIterator(this.RenderList)
    for (it.First(); !it.Is_Done(); ) {
      const robj = it.Peek_Obj()
      it.Next() // advance to next object in case this one gets deleted during renderOneObject().
      const draw = drawableInfoOf(robj)?.m_drawable
      if (!draw) continue
      for (let i = 0; i < numDrawables; i++) {
        if (theDrawables[i] === draw) {
          this.renderOneObject(rinfo, robj, localPlayerIndex)
          break
        }
      }
    }
    lockDirtyStuff.destroy()
  }

  /** Before objects are drawn: which dynamic lights are on, and how far they reach. Hundreds of objects ask each of them. */
  private gatherLights(): void {
    shiningLights.length = 0
    for (const pDyna of this.m_dynamicLightList) {
      if (!pDyna.isEnabled()) continue
      const at = 4 * (shiningLights.push(pDyna) - 1)
      if (at === lightSpheres.length) {
        const more = new Float32Array(2 * at)
        more.set(lightSpheres)
        lightSpheres = more
      }
      const { Center, Radius } = pDyna.Get_Bounding_Sphere()
      lightSpheres[at] = Center.X
      lightSpheres[at + 1] = Center.Y
      lightSpheres[at + 2] = Center.Z
      lightSpheres[at + 3] = pDyna.Get_Type() === LightClass_LightType.POINT ? Radius : Infinity
    }
  }

  protected renderOneObject(rinfo: RenderInfoClass, robj: RenderObjClass, localPlayerIndex: number): void {
    if (robj.Class_ID() === RenderObjClass_CLASSID_IMAGE3D) {
      robj.Render(rinfo) // notify decals system that this track is visible
      return // decals are not lit by this system yet so skip rest of lighting
    }

    let doExtraMaterialPop = false
    let doExtraFlagsPop = false
    let ss: ObjectShroudStatus = OBJECTSHROUD_INVALID
    sph.set(robj.Get_Bounding_Sphere())
    const drawInfo = drawableInfoOf(robj)
    const draw = drawInfo ? drawInfo.m_drawable : null
    // If we have a drawInfo but not drawable, we must be dealing with a ghost object which is always fogged.
    if (drawInfo && !draw) ss = OBJECTSHROUD_FOGGED

    const ambient = this.Get_Ambient_Light()
    if (draw) {
      if (draw.isDrawableEffectivelyHidden()) return
      ss = shroudStatusOf(robj, drawInfo!, draw, localPlayerIndex)
      if (!robj.Peek_Scene()) return // this object was removed by the getShroudedStatus() call.

      const sceneLights = draw.isKindOf(KindOfType.KINDOF_INFANTRY) ? this.m_infantryLight : this.m_globalLight
      lightEnv.Reset(sph.Center, ambient)

      // HANDLE THE SPECIAL DRAWABLE-LEVEL COLORING SETTINGS FIRST
      const tintColor = draw.getTintColor()
      const selectionColor = draw.getSelectionColor()
      if (tintColor || selectionColor) {
        sumTint.Set(0, 0, 0)
        if (tintColor) sumTint.plusEquals(tintColor)
        if (selectionColor) sumTint.plusEquals(selectionColor)
        for (let i = 0; i < this.m_numGlobalLights; i++) {
          const light = sceneLights[i]!
          light.Get_Diffuse(restore)
          light.Set_Diffuse(temp.set(restore).plusEquals(sumTint))
          lightEnv.Add_Light(light)
          light.Set_Diffuse(restore)
        }
        lightEnv.Set_Output_Ambient(temp.set(sumTint).plusEquals(lightEnv.Get_Equivalent_Ambient()))
      } else for (let i = 0; i < this.m_numGlobalLights; i++) lightEnv.Add_Light(sceneLights[i]!)

      // Apply custom render pass for any drawables with heatvision enabled
      if (draw.getSecondMaterialPassOpacity() !== 0) {
        rinfo.materialPassEmissiveOverride = draw.getSecondMaterialPassOpacity()
        if (draw.getStealthLook() === StealthLookType.STEALTHLOOK_VISIBLE_DETECTED) {
          // THIS WILL EXPLICITLY SKIP THE FIRST PASS SO THAT HEATVISION ONLY WILL RENDER
          rinfo.Push_Override_Flags(RenderInfoClass_RINFO_OVERRIDE_FLAGS.RINFO_OVERRIDE_ADDITIONAL_PASSES_ONLY)
          rinfo.Push_Material_Pass(this.m_heatVisionOnlyPass)
          doExtraFlagsPop = true
        } else rinfo.Push_Material_Pass(this.m_heatVisionMaterialPass)
        doExtraMaterialPop = true
      }
    } else {
      // Render object without a drawable.  Must be either some fluff/debug object or a ghostObject.
      if (ss === OBJECTSHROUD_FOGGED) {
        // Must be ghost object because we don't fog normal things.  Fogged objects always have a predefined lighting environment applied which emulates the look of fog.
        rinfo.light_environment = this.m_foggedLightEnv
        robj.Render(rinfo)
        rinfo.light_environment = null
        return
      }
      lightEnv.Reset(sph.Center, ambient)
      for (let i = 0; i < this.m_numGlobalLights; i++) lightEnv.Add_Light(this.m_globalLight[i]!)
    }

    // standard scene lights
    for (const pLight of this.LightList) {
      if (pLight.Get_Type() !== LightClass_LightType.POINT || Spheres_Intersect(sph, pLight.Get_Bounding_Sphere())) lightEnv.Add_Light(pLight)
    }
    if (draw && draw.getReceivesDynamicLights()) {
      const { X, Y, Z } = sph.Center
      for (let i = 0, at = 0; i < shiningLights.length; i++, at += 4) {
        // Spheres_Intersect
        const dx = fround(X - lightSpheres[at]!), dy = fround(Y - lightSpheres[at + 1]!), dz = fround(Z - lightSpheres[at + 2]!)
        const sum = fround(sph.Radius + lightSpheres[at + 3]!)
        if (fround(fround(fround(dx * dx) + fround(dy * dy)) + fround(dz * dz)) < fround(sum * sum)) lightEnv.Add_Light(shiningLights[i]!)
      }
    }

    lightEnv.Pre_Render_Update()
    rinfo.light_environment = lightEnv

    if (drawInfo && this.m_customPassMode === SCENE_PASS_ALPHA_MASK) {
      rinfo.Push_Material_Pass(this.m_maskMaterialPass)
      rinfo.Push_Override_Flags(RenderInfoClass_RINFO_OVERRIDE_FLAGS.RINFO_OVERRIDE_ADDITIONAL_PASSES_ONLY)
      robj.Render(rinfo)
      rinfo.Pop_Override_Flags()
      rinfo.Pop_Material_Pass()
    } else if (drawInfo && ss > OBJECTSHROUD_CLEAR) {
      rinfo.Push_Material_Pass(this.m_shroudMaterialPass)
      robj.Render(rinfo)
      rinfo.Pop_Material_Pass()
    } else robj.Render(rinfo)

    rinfo.light_environment = null
    if (doExtraMaterialPop) rinfo.Pop_Material_Pass()
    if (doExtraFlagsPop) rinfo.Pop_Override_Flags() // flags used to disable base pass and only render custom heat vision pass.
  }

  /** Draws everything that was submitted from this scene. */
  Flush(rinfo: RenderInfoClass): void {
    // Shadows and what is transparent would disturb the alpha of the frame buffer in the other modes, or are invisible (wireframe).
    const regular = this.m_customPassMode === SCENE_PASS_DEFAULT && this.Get_Extra_Pass_Polygon_Mode() === EXTRA_PASS_DISABLE

    PrepareShadows() // of the reference: the shadows of the trees need it too
    if (regular) DoShadows(rinfo, false) // draw all non-stencil shadows (decals) since they fall under other objects.
    TheDX8MeshRenderer.Flush() // draw all non-translucent objects.
    if (regular) Crate.rows?.turn(Stage.SOLID)

    // draw all non-translucent objects which were separated because they are hidden and need custom rendering.
    if (DX8Wrapper.Has_Stencil()) this.flushOccludedObjectsIntoStencil(rinfo)

    // Draw the trees last so they alpha blend onto everything correctly.
    DoTrees(rinfo)

    if (regular) {
      DoShadows(rinfo, true) // draw all stencil shadows
      Crate.rows?.darken(0xffffffff, 0)
    }
    WW3D.Render_And_Clear_Static_Sort_Lists(rinfo) // draws things like water

    if (regular) {
      this.flushTranslucentObjects(rinfo) // draw all translucent meshes which don't need per-poly sorting.
      Crate.rows?.turn(Stage.GLASS)
      DoParticles(rinfo) // queue up particles for rendering.
    }
    SortingRendererClass.Flush() // draw sorted translucent polys like particles.
    if (regular) Crate.rows?.turn(Stage.EFFECTS)
    TheDX8MeshRenderer.Clear_Pending_Delete_Lists()
  }

  /** The lights that are the same for many objects: those of the map, for infantry, and for what the player only remembers. */
  protected updateFixedLightEnvironments(rinfo: RenderInfoClass): void {
    const TheGlobalData = G.TheWritableGlobalData!
    // Figure out how dimly lit fogged objects should be compared to fully lit.
    const foggedLightFrac = fround(TheGlobalData.m_fogAlpha / TheGlobalData.m_clearAlpha)
    const infantryLightScale =
      TheGlobalData.m_scriptOverrideInfantryLightScale !== -1 ? TheGlobalData.m_scriptOverrideInfantryLightScale : TheGlobalData.m_infantryLightScale[TheGlobalData.m_timeOfDay]!

    this.m_defaultLightEnv.Reset(zero, this.Get_Ambient_Light())
    this.m_foggedLightEnv.Reset(zero, temp.set(this.Get_Ambient_Light()).timesEquals(foggedLightFrac))

    for (let i = 0; i < this.m_numGlobalLights; i++) {
      const light = this.m_globalLight[i]!
      this.m_defaultLightEnv.Add_Light(light)
      light.Get_Diffuse(oldDiffuse)
      light.Get_Ambient(oldAmbient)

      const infantryLight = this.m_infantryLight[i]!
      infantryLight.set_LightClass(light)
      infantryLight.Set_Transform(light.Get_Transform())
      temp.set(oldAmbient).timesEquals(infantryLightScale).Cap_Absolute_To(one)
      infantryLight.Set_Ambient(temp)
      temp.set(oldDiffuse).timesEquals(infantryLightScale).Cap_Absolute_To(one)
      infantryLight.Set_Diffuse(temp)

      this.m_scratchLight.Set_Transform(light.Get_Transform())
      this.m_scratchLight.Set_Diffuse(oldDiffuse.timesEquals(foggedLightFrac))
      this.m_scratchLight.Set_Ambient(oldAmbient.timesEquals(foggedLightFrac))
      this.m_foggedLightEnv.Add_Light(this.m_scratchLight)
    }

    this.m_defaultLightEnv.Pre_Render_Update()
    this.m_foggedLightEnv.Pre_Render_Update()
  }

  override Render(rinfo: RenderInfoClass): void {
    DX8Wrapper.Set_Fog(this.FogEnabled, this.FogColor, this.FogStart, this.FogEnd)

    // Override the behind building selection if it's not available on current hardware (needs stencil).
    const TheWritableGlobalData = G.TheWritableGlobalData!
    TheWritableGlobalData.m_enableBehindBuildingMarkers = TheWritableGlobalData.m_enableBehindBuildingMarkers && DX8Wrapper.Has_Stencil()

    const extraPass = this.Get_Extra_Pass_Polygon_Mode()
    if (extraPass === EXTRA_PASS_DISABLE) {
      if (this.m_customPassMode === SCENE_PASS_DEFAULT) {
        this.updateFixedLightEnvironments(rinfo)
        this.Customized_Render(rinfo)
        this.Flush(rinfo)
      } else {
        // a projected alpha texture which will later be used to determine where wireframe should be visible.
        this.renderAlphaMask(rinfo)
        ShaderClass.Invalidate()
      }
      return
    }

    const old_enable = WW3D.Is_Texturing_Enabled()
    if (extraPass === EXTRA_PASS_CLEAR_LINE) {
      // render scene with solid black color but have destination alpha store a projected alpha texture which will later be used to determine where wireframe should be visible.
      DX8Wrapper.Clear(true, false, zero, 1) // Clear color but not z
      // We're only filling the z-buffer so ignore normal textures and state changes to speed things up.
      this.m_customPassMode = SCENE_PASS_ALPHA_MASK
      this.renderAlphaMask(rinfo)
      WW3D.Enable_Coloring(0xff008000)
      WW3D.Enable_Texturing(false)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE, D3DFILL_WIREFRAME)

      // Move maximum z-buffer value in a little to shift all z-values closer and thus forcing line to appear on top of previous pass.
      rinfo.Camera.Get_Zbuffer_Range(nearZ, farZ)
      rinfo.Camera.Set_Zbuffer_Range(nearZ.value, fround(farZ.value - ZBias))
      rinfo.Camera.Apply()

      this.Customized_Render(rinfo) // render wireframe where z-test passes
      this.Flush(rinfo)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE, D3DFILL_SOLID)

      rinfo.Camera.Set_Zbuffer_Range(nearZ.value, farZ.value)
      rinfo.Camera.Apply()
    } else {
      // Disable writes to color buffer to save memory bandwidth - we only need Z.
      DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, 0)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 0)
      this.Customized_Render(rinfo)
      this.Flush(rinfo)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_RGB)

      if (extraPass === EXTRA_PASS_LINE) {
        WW3D.Enable_Texturing(false)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE, D3DFILL_WIREFRAME)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 7)
        this.Customized_Render(rinfo)
      }
      this.Flush(rinfo)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE, D3DFILL_SOLID)
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 0)
    }
    WW3D.Enable_Texturing(old_enable)
    WW3D.Enable_Coloring(0)
    ShaderClass.Invalidate()
  }
  /** render mask into alpha channel and fill z-buffer with depth values. */
  private renderAlphaMask(rinfo: RenderInfoClass): void {
    DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_ALPHA)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 0)
    // Since all objects will be rendered with same material, disable resetting until all are done.
    this.m_maskMaterialPass.setAllowUninstall(false)
    this.Customized_Render(rinfo)
    this.Flush(rinfo)
    this.m_maskMaterialPass.setAllowUninstall(true)
    this.m_maskMaterialPass.UnInstall_Materials()
    DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_RGB)
  }

  /** Not in the C++, where the queues hold pointers to what is gone: here they would keep the last picture of a game, and with it its drawables, until as many objects are in a picture again. */
  emptyQueues(): void {
    this.m_translucentObjectsBuffer.length = this.m_translucentObjectsCount = 0
    this.m_potentialOccluders.length = this.m_numPotentialOccluders = 0
    this.m_potentialOccludees.length = this.m_numPotentialOccludees = 0
    this.m_nonOccludersOrOccludees.length = this.m_numNonOccluderOrOccludee = 0
    this.m_others.length = 0
  }
  protected override Customized_Render(rinfo: RenderInfoClass): void {
    const lockDirtyStuff = new StDrawableDirtyStuffLocker()
    this.renderObjects(rinfo)
    lockDirtyStuff.destroy()
  }
  private renderObjects(rinfo: RenderInfoClass): void {
    let terrainObject: RenderObjClass | null = null
    this.m_translucentObjectsCount = 0 // start of new frame so no translucent objects
    const localPlayerIndex = getLocalPlayerIndex()

    if (!this.Visibility_Checked) this.Visibility_Check(rinfo.Camera)
    this.Visibility_Checked = false

    // If we are doing water mirror, we draw with backface culling inverted. In this case, we don't want to call On_Frame_Update, as otherwise we get 2 frame updates per frame, and it screws
    // up the particle emitters.
    const isMirror = ShaderClass.Is_Backface_Culling_Inverted()
    const it = new RefRenderObjListIterator(this.UpdateList)
    for (it.First(); !it.Is_Done(); it.Next()) {
      const robj = it.Peek_Obj()
      if (robj.Class_ID() === RenderObjClass_CLASSID_TILEMAP) terrainObject = robj
      if (!isMirror) robj.On_Frame_Update()
    }

    const isRegular = this.m_customPassMode === SCENE_PASS_DEFAULT && this.Get_Extra_Pass_Polygon_Mode() === EXTRA_PASS_DISABLE && !isMirror
    // terrain needs to be rendered first. Don't check visibility - terrain is always visible. jba.
    if (terrainObject) {
      rinfo.light_environment = null // Terrain is self lit.
      rinfo.Camera.Set_User_Data(this) // pass the scene to terrain via user data.
      rinfo.Push_Material_Pass(this.m_customPassMode === SCENE_PASS_DEFAULT ? this.m_shroudMaterialPass : this.m_maskMaterialPass)
      terrainObject.Render(rinfo)
      rinfo.Pop_Material_Pass()
    }
    if (this.m_drawTerrainOnly) return
    if (isRegular) Crate.rows?.write()

    this.gatherLights()
    if (isMirror) for (it.First(this.RenderList); !it.Is_Done(); it.Next()) this.m_others.push(it.Peek_Obj())
    for (const robj of this.m_others) {
      // One before it may have taken it out of the scene.
      if (robj.Peek_Scene() !== this || !robj.Is_Really_Visible() || robj.Class_ID() === RenderObjClass_CLASSID_TILEMAP) continue
      const drawInfo = drawableInfoOf(robj)
      // Almost all objects are drawn later, from the lists of Visibility_Check.
      if (drawInfo && drawInfo.m_drawable && drawInfo.m_flags & (ERF_DELAYED_RENDER | ERF_POTENTIAL_OCCLUDER | ERF_IS_NON_OCCLUDER_OR_OCCLUDEE)) continue
      this.renderOneObject(rinfo, robj, localPlayerIndex)
    }

    // Render shadows at the end of this frame, but not if there is no terrain present. Only render particles once per frame.
    if (terrainObject && this.Get_Extra_Pass_Polygon_Mode() === EXTRA_PASS_DISABLE) {
      if (G.TheW3DShadowManager && !isMirror) G.TheW3DShadowManager.queueShadows(true)
      G.TheParticleSystemManager?.queueParticleRender()
    }
  }

  private renderList(rinfo: RenderInfoClass, list: readonly RenderObjClass[], count: number, localPlayerIndex: number): void {
    for (let i = 0; i < count; i++) this.renderOneObject(rinfo, list[i]!, localPlayerIndex)
  }

  protected flushOccludedObjectsIntoStencil(rinfo: RenderInfoClass): void {
    const TheW3DShadowManager = G.TheW3DShadowManager!
    // Assume no player colors are visible and all stencil bits are free for use by shadows.
    TheW3DShadowManager.setStencilShadowMask(0)
    const localPlayerIndex = getLocalPlayerIndex()
    this.gatherLights()

    if (this.m_numPotentialOccludees && this.m_numPotentialOccluders) {
      // Sort all possibly occluded objects by player, to reduce the number of state changes.
      for (let i = 0; i < this.m_numPotentialOccludees; i++) {
        const robj = this.m_potentialOccludees[i]!
        const objects = playerObjects[controllingPlayerOf(robj).getPlayerIndex()]!
        if (objects.length < MAX_VISIBLE_OCCLUDED_PLAYER_OBJECTS) objects.push(robj)
      }

      // Always store player index into stencil unless it is occluded by another player's potentially occluded objects.
      setStencil(0, 0xffffffff, 0xffffffff, D3DCMP_ALWAYS, D3DSTENCILOP_KEEP, D3DSTENCILOP_KEEP, D3DSTENCILOP_REPLACE)

      // Find out which player indices are actually used and remap them to a color index.  Render all objects using the same color index at once.
      // We render potential occludees first because this allows them to z-sort correctly when they are behind an occluder.
      let numVisiblePlayerColors = 0
      for (const objects of playerObjects) {
        if (objects.length === 0) continue
        const color = controllingPlayerOf(objects[0]!).getPlayerColor()
        rgb.Set(fround(((color >> 16) & 0xff) / 255), fround(((color >> 8) & 0xff) / 255), fround((color & 0xff) / 255))
        RGB_To_HSV(hsv, rgb)
        hsv.Z = fround(hsv.Z * G.TheWritableGlobalData!.m_occludedLuminanceScale)
        HSV_To_RGB(rgb, hsv)
        visiblePlayerColors[numVisiblePlayerColors++] = DX8Wrapper.Convert_Color_Vector3_float(rgb, 0.5)

        // Store this object's color index into bits 3-6 of stencil buffer
        DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILREF, playerIndexToColorIndex(numVisiblePlayerColors) << 3)
        for (const robj of objects) {
          if (drawableInfoOf(robj)!.m_flags & ERF_IS_TRANSLUCENT) {
            TheDX8MeshRenderer.Flush() // render all the submitted meshes using current stencil function
            // Never allow frame buffer writes, since translucent objects are rendered at end of frame. Always replace existing stencil value.
            DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILFUNC, D3DCMP_NEVER)
            DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILFAIL, D3DSTENCILOP_REPLACE)
            this.renderOneObject(rinfo, robj, localPlayerIndex)
            TheDX8MeshRenderer.Flush()
            DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILFAIL, D3DSTENCILOP_KEEP)
            DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILFUNC, D3DCMP_ALWAYS)
          } else this.renderOneObject(rinfo, robj, localPlayerIndex)
        }
        TheDX8MeshRenderer.Flush()
        objects.length = 0
      }

      // Small rocks, shrubs, etc. which we don't care about but need to render here so that they don't interfere with building occlusion.
      DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILENABLE, 0)
      this.renderList(rinfo, this.m_nonOccludersOrOccludees, this.m_numNonOccluderOrOccludee, localPlayerIndex)
      TheDX8MeshRenderer.Flush()

      // Stencil buffer is now filled with color indices of potentially occluded objects.  We now draw occluder objects so they cover up and modify stencil MSB wherever they are in front of
      // other objects.
      setStencil(0xffffffff, 0xffffffff, 0x80, D3DCMP_ALWAYS, D3DSTENCILOP_KEEP, D3DSTENCILOP_KEEP, D3DSTENCILOP_REPLACE)
      this.renderList(rinfo, this.m_potentialOccluders, this.m_numPotentialOccluders, localPlayerIndex)
      TheDX8MeshRenderer.Flush()

      // We now have a stencil buffer where pixels that are occluded have a bit pattern of 1INDX000. INDX contains the occluded player's color index.  We walk through all the player colors and
      // draw them wherever the stencil matches the color's index.
      let usedPlayerColorBits = 0
      for (let i = 0; i < numVisiblePlayerColors; i++) {
        const stencilRef = (playerIndexToColorIndex(i + 1) << 3) | 0x80
        renderStenciledPlayerColor(visiblePlayerColors[i]!, stencilRef)
        usedPlayerColorBits |= stencilRef // keep track of all bits used for occlusion/player colors.
      }

      TheW3DShadowManager.setStencilShadowMask(usedPlayerColorBits)
      if (numVisiblePlayerColors >= 8 && G.TheWritableGlobalData!.m_useShadowVolumes) {
        // for cases where we have 8 or more visible players, we're only left with 3 bits to store stencil shadows. That's probably not enough since it will only allow 7 overlapping shadows.
        // So we clear the stencil buffer, leaving only the MSB set on any occluded player pixels so that shadow code knows not to overwrite these pixels.
        renderStenciledPlayerColor(0, 0, true)
        TheW3DShadowManager.setStencilShadowMask(0x80808080) // msb indicates occluded player pixels so ignore it when filling screen with shadow
      }

      DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILENABLE, 0)
    } else if (this.m_numNonOccluderOrOccludee || this.m_numPotentialOccluders || this.m_numPotentialOccludees) {
      // no occluded objects so don't need to render anything special. Just draw the queued up objects like normal because they were skipped in the main scene traversal.
      for (let i = 0; i < this.m_numPotentialOccludees; i++) {
        const robj = this.m_potentialOccludees[i]!
        // A translucent one comes in flushTranslucentObjects. The reference leaves it out here; Electronic Arts' code draws it twice.
        if (!(drawableInfoOf(robj)!.m_flags & ERF_IS_TRANSLUCENT)) this.renderOneObject(rinfo, robj, localPlayerIndex)
      }
      this.renderList(rinfo, this.m_potentialOccluders, this.m_numPotentialOccluders, localPlayerIndex)
      this.renderList(rinfo, this.m_nonOccludersOrOccludees, this.m_numNonOccluderOrOccludee, localPlayerIndex)
      TheDX8MeshRenderer.Flush()
    }

    this.resetAmbient()
  }

  protected flushTranslucentObjects(rinfo: RenderInfoClass): void {
    if (this.m_translucentObjectsCount) {
      const localPlayerIndex = getLocalPlayerIndex()
      this.gatherLights()
      for (let i = 0; i < this.m_translucentObjectsCount; i++) {
        const robj = this.m_translucentObjectsBuffer[i]!
        rinfo.alphaOverride = drawableInfoOf(robj)!.m_drawable!.getEffectiveOpacity()
        this.renderOneObject(rinfo, robj, localPlayerIndex)
      }
      TheDX8MeshRenderer.Flush()
      WW3D.Render_And_Clear_Static_Sort_Lists(rinfo) // draws things like water
      rinfo.alphaOverride = 1 // disable forced alpha
      this.m_translucentObjectsCount = 0
    }
    this.resetAmbient()
  }
  /** We sometimes mess around with the scene ambient to make objects glow, etc. when processing drawables. */
  private resetAmbient(): void {
    DX8Wrapper.Set_DX8_Render_State(D3DRS_AMBIENT, DX8Wrapper.Convert_Color_Vector3_float(this.Get_Ambient_Light(), 0))
  }

  /** The lights of the scene but for the dynamic ones: the list itself. */
  createLightsIterator(): readonly LightClass[] { return this.LightList }
  /** The list itself. */
  getDynamicLights(): readonly W3DDynamicLight[] { return this.m_dynamicLightList }
  addDynamicLight(obj: W3DDynamicLight): void {
    if (!this.m_dynamicLightList.includes(obj)) this.m_dynamicLightList.unshift(obj)
    this.UpdateList.Add(obj)
  }
  /** A light that nobody uses at the moment. It is not in the scene: only On_Frame_Update is called. */
  getADynamicLight(): W3DDynamicLight {
    let pLight = this.m_dynamicLightList.find(light => !light.isEnabled())
    if (!pLight) {
      pLight = new W3DDynamicLight()
      this.addDynamicLight(pLight)
    }
    pLight.setEnabled(true)
    return pLight
  }

  doRender(cam: CameraClass | null): void {
    this.m_camera = cam
    this.DRAW()
    this.m_camera = null
  }
  draw(): void {
    if (this.m_camera !== null) WW3D.Render_SceneClass_CameraClass_bool_bool_Vector3(this, this.m_camera)
  }
}
mixin(RTS3DScene, SubsystemInterface)

/** maximum number of occluded objects permitted per player */
const MAX_VISIBLE_OCCLUDED_PLAYER_OBJECTS = 512
const playerObjects: RenderObjClass[][] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
/** color assigned to each of the visible players */
const visiblePlayerColors = new Uint32Array(MAX_PLAYER_COUNT)

const controllingPlayerOf = (robj: RenderObjClass) => drawableInfoOf(robj)!.m_drawable!.getObject()!.getControllingPlayer()!

/**
 * Convert a player index to a color index, we use this because color indices are assigned in left-right binary flipped fashion so as not to occupy lower bits unless necessary.  This is used
 * because lower bits are free for use by stencil shadow rendering. 4 bits encode 8 players because indices start at 1 (not 0).
 */
const playerIndexToColorIndex = (playerIndex: number): number => ((playerIndex & 1) << 3) | ((playerIndex & 2) << 1) | ((playerIndex & 4) >> 1) | ((playerIndex & 8) >> 3)

function setStencil(stencilRef: number, mask: number, writeMask: number, func: number, zfail: number, fail: number, pass: number): void {
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILENABLE, 1)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_ZENABLE, 1)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILREF, stencilRef)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILMASK, mask)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILWRITEMASK, writeMask)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILFUNC, func)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILZFAIL, zfail)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILFAIL, fail)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILPASS, pass)
}

const xpos = ref(0)
const ypos = ref(0)
const oldColorWriteEnable = ref(0)
/** Four corners: x, y, z, rhw and a colour. */
const TRANSLITVERTEX_SIZE = 20
let corners: D3DPOINTER | null = null

/** Draws a rectangle over the whole view, with the specified color and stencil mask. */
function renderStenciledPlayerColor(color: number, stencilRef: number, clear = false): void {
  const TheTacticalView = G.TheTacticalView!
  TheTacticalView.getOrigin(xpos, ypos)
  const left = xpos.value
  const right = left + TheTacticalView.getWidth()
  const bottom = ypos.value + TheTacticalView.getHeight()
  corners ??= new D3DPOINTER().alloc(4 * TRANSLITVERTEX_SIZE)
  const { f32, u32 } = corners
  for (let i = 0; i < 4; i++) {
    f32[5 * i] = i < 2 ? right : left
    f32[5 * i + 1] = i % 2 === 0 ? bottom : 0
    f32[5 * i + 2] = 0
    f32[5 * i + 3] = 1
    u32[5 * i + 4] = color
  }

  DX8Wrapper.Set_Shader(PlayerColorShader!)
  const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
  DX8Wrapper.Set_Material(vmat)
  vmat.Release_Ref()
  DX8Wrapper.Apply_Render_State_Changes() // force update all renderstates

  const m_pDev = DX8Wrapper._Get_D3D_Device8()
  if (!m_pDev) return

  // draw polygons like this is very inefficient but for only 2 triangles, it's not worth bothering with index/vertex buffers.
  m_pDev.SetVertexShader(D3DFVF_XYZRHW | D3DFVF_DIFFUSE)

  if (clear) {
    // Pixels which had occluded player colors get MSB set, all others are cleared. Isolate the bits containing occluder|playerIndex.
    const occludedMask = G.TheW3DShadowManager!.getStencilShadowMask()
    setStencil(0x80808080, occludedMask, 0xffffffff, D3DCMP_LESS, D3DSTENCILOP_REPLACE, D3DSTENCILOP_ZERO, D3DSTENCILOP_REPLACE)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZFUNC, D3DCMP_NEVER) // fail all access to the frame buffer to improve memory bandwidth
    m_pDev.GetRenderState(D3DRS_COLORWRITEENABLE, oldColorWriteEnable)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, 0)
  } else {
    setStencil(stencilRef, 0xffffffff, 0xffffffff, D3DCMP_EQUAL, D3DSTENCILOP_KEEP, D3DSTENCILOP_KEEP, D3DSTENCILOP_KEEP)
    // Make occluded pixels transparent
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHABLENDENABLE, 1)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, D3DBLEND_INVSRCALPHA)
  }

  if (DX8Wrapper._Is_Triangle_Draw_Enabled()) m_pDev.DrawPrimitiveUP(D3DPT_TRIANGLESTRIP, 2, corners, TRANSLITVERTEX_SIZE)

  // turn off the stencil buffer, restore what the shader has set
  DX8Wrapper.Set_DX8_Render_State(D3DRS_STENCILENABLE, 0)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHABLENDENABLE, 0)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_ONE)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, D3DBLEND_ZERO)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_ZFUNC, D3DCMP_ALWAYS)
  if (clear) DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, oldColorWriteEnable.value)
}

/** What lies flat on the screen: a circle of one colour. */
export interface RTS2DScene extends SubsystemInterface {}
export class RTS2DScene extends SimpleSceneClass implements SubsystemInterface {
  protected readonly m_status = new W3DStatusCircle()
  protected m_camera: CameraClass | null = null

  constructor() {
    super()
    super.Add_Render_Object(this.m_status)
  }

  init(): void {}
  update(): void {}
  reset(): void {}

  doRender(cam: CameraClass | null): void {
    this.m_camera = cam
    this.DRAW()
    this.m_camera = null
  }
  draw(): void {
    if (this.m_camera !== null) WW3D.Render_SceneClass_CameraClass_bool_bool_Vector3(this, this.m_camera)
  }
}
mixin(RTS2DScene, SubsystemInterface)

export class RTS3DInterfaceScene extends SimpleSceneClass {}
