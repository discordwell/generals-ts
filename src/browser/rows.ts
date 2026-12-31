// What the crate rust/draw draws in the place of the engine's own code, thing by thing: here each is asked for, and what is taken goes onto the tape as a row (rust/draw/src/format.rs). docs/rust-draw.md

import {
  type AABoxClass, Animatable3DObjClass_SINGLE_ANIM, Crate, type Drawable, type DrawableInfo, G, KindOfType, type LightClass, LightClass_LightType, type Line3DClass, ObjectShroudStatus, type ParticleSystem, ref,
  type RenderObjClass, type Rows, type RTS3DScene, MAP_XY_FACTOR, PathfindLayerEnum, type SegmentedLineClass, ShaderClass, ShadowType, type SnowManager, shroudStatusOf, Stage, StealthLookType, type TextureClass,
  TextureClass as Texture, Vector3, type W3DDynamicLight, type W3DProjectedShadow, W3DVolumetricShadow, WW3D, type HAnimClass, type ThingTemplate,
} from '../engine/all.ts'
import type { Recorder, Texture as Recorded } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'
import { MARK, RowWriter, SET, type Shown, weather } from './cratelook.ts'
import { CLAMP, CrateModels, type Known, LINEAR } from './cratemodels.ts'
import { EffectRows } from './effectrows.ts'
import { CrateGround } from './ground.ts'
import { CrateTrees } from './trees.ts'

/** The number of the shroud among the pictures: SHROUD of scene.rs */
const SHROUD = 0xffffffff

const [inner, outer] = [ref(0), ref(0)]
const colour = new Vector3(), ambient = new Vector3(), place = new Vector3()

/** What water mirrors is drawn by the engine itself. */
const isMirror = (): boolean => ShaderClass.Is_Backface_Culling_Inverted()

export class CrateRows implements Rows {
  readonly tape: Recorder
  readonly models: CrateModels
  private readonly writer: RowWriter
  private readonly effects: EffectRows
  private scene: RTS3DScene | null = null
  private readonly taken: RenderObjClass[] = []
  private readonly animations: number[] = []
  private said = new Float32Array(0)
  private shroud: unknown = null
  private frame = 0

  constructor(tape: Recorder) {
    this.tape = tape
    tape.tellCrate(TELL.RESTART, 0)
    tape.tellCrate(TELL.SHADOWS, 1) // Whether somebody throws one stands in his row.
    this.models = new CrateModels([], {
      addModel: words => {
        tape.tellCrate(TELL.MODEL, 0, words)
        return this.animations.push(0) - 1
      },
      addAnimation: (model, poses) => {
        tape.tellCrate(TELL.ANIMATION, model, poses)
        return ++this.animations[model]!
      },
      addSkin: (number, layers, filters) => this.addSkin(number, layers, filters),
    })
    this.writer = new RowWriter(this.models)
    this.effects = new EffectRows((number, texture) => tape.tellSkin(number, [LINEAR, LINEAR, CLAMP, CLAMP], true, [recordedOf(texture)!]))
  }

  begin(scene: RTS3DScene): void {
    this.scene = scene
    this.taken.length = 0
    this.effects.begin()
  }

  takes(robj: RenderObjClass, draw: Drawable | null): boolean {
    // An enemy who is hidden and was found shines alone, without the rest of him.
    if (draw && draw.getSecondMaterialPassOpacity() !== 0 && draw.getStealthLook() === StealthLookType.STEALTHLOOK_VISIBLE_DETECTED) return false
    if ((robj as unknown as { CurMotionMode?: number }).CurMotionMode! > Animatable3DObjClass_SINGLE_ANIM) return false // several animations in one
    if (this.models.know(robj, draw?.getTemplate() ?? null).look === null) return false
    this.taken.push(robj)
    return true
  }

  learn(robj: RenderObjClass, thing: ThingTemplate, isHeld: boolean): boolean { return this.models.know(robj, thing, isHeld).look !== null }
  learnAnimation(robj: RenderObjClass, anim: HAnimClass): void { this.models.animation(robj.Crate_Model as Known, anim) }

  write(): void {
    const { taken, writer, tape, models } = this
    if (taken.length === 0 || isMirror()) return
    taken.sort((a, b) => a.Get_Number() - b.Get_Number())
    const player = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    writer.begin()
    for (const robj of taken) {
      const shown = this.look(robj, player)
      if (!shown) continue
      // Whoever draws a model with the engine's own code moves its animation on.
      ;(robj as unknown as { Progress_Unseen?(): void }).Progress_Unseen?.()
      writer.add(robj, robj.Crate_Model as Known, robj.Get_Number(), shown)
    }
    const shine = (light: LightClass): void => { if (light.Get_Type() === LightClass_LightType.POINT) this.light(light) }
    for (const light of this.scene!.createLightsIterator()) shine(light)
    for (const light of this.scene!.getDynamicLights()) if ((light as W3DDynamicLight).isEnabled()) shine(light)
    const now = weather(this.scene!, models.palette)
    if (now.length !== this.said.length || now.some((value, i) => value !== this.said[i])) tape.tellCrate(TELL.WEATHER, 0, (this.said = now))
    const shroud = G.TheTerrainRenderObject?.getShroud()?.getShroudTexture() ?? null, texture = shroud && recordedOf(shroud)
    if (texture && texture !== this.shroud) tape.tellSkin(SHROUD, [LINEAR, LINEAR, CLAMP, CLAMP], true, [(this.shroud = texture) as Recorded])
    tape.tellCrate(TELL.FRAME, 0, writer.end(++this.frame))
  }

  /** RTS3DScene.renderOneObject. Null for what is not to be seen after all. */
  private look(robj: RenderObjClass, player: number): Shown | null {
    const info = robj.Get_User_Data() as DrawableInfo, draw = info.m_drawable
    if (!draw) return { set: SET.REMEMBERED, marks: 0, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: 0 }
    const status = shroudStatusOf(robj, info, draw, player)
    if (!robj.Peek_Scene()) return null
    const tint = draw.getTintColor(), selection = draw.getSelectionColor()
    const shadow = robj.Own_Shadow, volume = shadow instanceof W3DVolumetricShadow ? shadow : null
    const casts = shadow !== null && shadow.m_isEnabled && !shadow.m_isInvisibleEnabled && (volume !== null || takesSpot(shadow as W3DProjectedShadow, draw))
    return {
      set: draw.isKindOf(KindOfType.KINDOF_INFANTRY) ? SET.INFANTRY : SET.MAP,
      marks: (casts ? MARK.CASTS : 0) | (status > ObjectShroudStatus.OBJECTSHROUD_CLEAR ? MARK.SHROUDED : 0) | (draw.getReceivesDynamicLights() ? MARK.LIT : 0), opacity: draw.getEffectiveOpacity(),
      tint: [(tint?.X ?? 0) + (selection?.X ?? 0), (tint?.Y ?? 0) + (selection?.Y ?? 0), (tint?.Z ?? 0) + (selection?.Z ?? 0)], glow: draw.getSecondMaterialPassOpacity(),
      reach: casts ? volume?.getReach() ?? 0 : 0, sun: volume?.getShadowLengthScale() ?? 0,
    }
  }

  private light(light: LightClass): void {
    light.Get_Position(place)
    light.Get_Far_Attenuation_Range(inner, outer)
    light.Get_Diffuse(colour)
    light.Get_Ambient(ambient)
    const strength = light.Get_Intensity()
    this.writer.light({
      place: [place.X, place.Y, place.Z], outer: outer.value, diffuse: [colour.X * strength, colour.Y * strength, colour.Z * strength], inner: inner.value,
      ambient: [ambient.X * strength, ambient.Y * strength, ambient.Z * strength],
    })
  }

  // What water mirrors shows the same effects, which the crate gets to know with the picture itself.
  particles(systems: readonly ParticleSystem[], box: AABoxClass): { all: number; field: number } { return isMirror() ? { all: 0, field: 0 } : this.effects.particles(systems, box) }
  snow(manager: SnowManager): boolean {
    if (!isMirror()) this.effects.snow(manager)
    return true
  }
  line(line: SegmentedLineClass | Line3DClass): boolean { return isMirror() || this.effects.line(line) }

  turn(stage: (typeof Stage)[keyof typeof Stage]): void {
    if (stage === Stage.EFFECTS) {
      if (this.effects.isEmpty) return
      if (!isMirror()) this.tape.tellCrate(TELL.EFFECTS, 0, ...this.effects.end())
    } else if (isMirror() || stage === Stage.GROUND || this.taken.length === 0) return
    this.tape.turn(stage, WW3D.Get_Sync_Time())
  }
  darken(color: number, mask: number): void { if (!ShaderClass.Is_Backface_Culling_Inverted()) this.tape.darken(color, mask) }
  done(): void { this.tape.done() }

  /** The engine lets the bytes of a picture go as soon as it has loaded it, so here it is loaded once more. */
  private addSkin(number: number, layers: readonly TextureClass[], filters: readonly number[]): boolean {
    const fresh: TextureClass[] = []
    const recorded = layers.map(layer => {
      const own = layer.Is_Initialized() ? recordedOf(layer) : null
      if (own?.hasBytes) return own
      const again = new Texture(layer.Get_Texture_Name(), layer.Get_Full_Path(), layer.Get_Mip_Level_Count(), undefined, layer.Is_Compression_Allowed(), false)
      fresh.push(again)
      return recordedOf(again)
    })
    const first = recorded[0]!, isOne = recorded.every(one => one && one.hasBytes && one.levels === first.levels && one.surfaces[0]!.format === first.surfaces[0]!.format && one.surfaces[0]!.width === first.surfaces[0]!.width && one.surfaces[0]!.height === first.surfaces[0]!.height)
    if (isOne) this.tape.tellSkin(number, filters, false, recorded as Recorded[])
    for (const texture of fresh) texture.Release_Ref()
    return isOne
  }
}

/** The crate lays the dark spot below a soldier onto the ground, but not onto a bridge, and it reaches over 5 cells at most (`SPOT_ACROSS` of shader.rs). */
function takesSpot(spot: W3DProjectedShadow, draw: Drawable): boolean {
  const { m_decalSizeX: long, m_decalSizeY: wide, m_decalOffsetU: along, m_decalOffsetV: across } = spot
  const reach = Math.hypot(long, wide) / 2 + Math.hypot(long * along, wide * across)
  spot.m_isInCrate = G.TheWritableGlobalData!.m_useShadowDecals && draw.getTemplate()!.getShadowType() === ShadowType.SHADOW_DECAL && reach <= 2 * MAP_XY_FACTOR &&
    (draw.getObject()?.getLayer() ?? PathfindLayerEnum.LAYER_GROUND) === PathfindLayerEnum.LAYER_GROUND
  return spot.m_isInCrate
}

/** It is loaded now, if it was not. */
const recordedOf = (texture: TextureClass): Recorded | null => texture.Peek_D3D_Texture() as unknown as Recorded | null

/** Once more after the card was lost. */
export function installRows(tape: Recorder): void {
  Crate.rows = new CrateRows(tape)
  Crate.ground = new CrateGround(tape)
  Crate.trees = new CrateTrees(tape)
  if (G.TheTerrainRenderObject?.getMap()) Crate.ground.tell(G.TheTerrainRenderObject)
}
