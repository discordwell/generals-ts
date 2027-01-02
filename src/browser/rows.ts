// What the crate rust/draw draws in the place of the engine's own code, thing by thing: here each is asked for, and what is taken goes onto the tape as a row (rust/draw/src/format.rs). docs/rust-draw.md

import {
  type AABoxClass, Animatable3DObjClass, Animatable3DObjClass_SINGLE_ANIM, Crate, type Drawable, type DrawableInfo, DX8Wrapper, G, type LightClass, LightClass_LightType, type Line3DClass, ObjectShroudStatus, type ParticleSystem, ref,
  type RenderObjClass, type Rows, type RTS3DScene, type SegmentedLineClass, ShaderClass, type SnowManager, shownColor, shroudStatusOf, Stage, type TextureClass, TextureClass as Texture, Vector3, type W3DDynamicLight, W3DVolumetricShadow, WW3D,
  type HAnimClass, type ThingTemplate, type W3DBridge,
} from '../engine/all.ts'
import { CrateBridges } from './bridges.ts'
import type { Recorder, Texture as Recorded } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'
import { lookOf, MARK, numberOfLight, RowWriter, type Shown, washNow, weather } from './cratelook.ts'
import { CLAMP, CrateModels, type Known, LINEAR, type OwnAddress } from './cratemodels.ts'
import { EffectRows, pictureOf } from './effectrows.ts'
import type { OwnFile, OwnWish } from './ownmodels.ts'
import { ownPuff } from './ownpuffs.ts'
import { CrateGround } from './ground.ts'
import { CrateTracks } from './tracks.ts'
import { CrateProps } from './props.ts'
import { CrateTrees } from './trees.ts'

/** The number of the shroud among the pictures: SHROUD of scene.rs */
const SHROUD = 0xffffffff

const [inner, outer] = [ref(0), ref(0)]
const colour = new Vector3(), ambient = new Vector3(), place = new Vector3()

/** Whoever draws a model with the engine's own code moves its animation on, and so does a shadow that may reach into the picture. A soldier a little beside it stands still, and comes into it with the first frame of his walk. */
export const movesOn = (robj: Pick<RenderObjClass, 'Is_Really_Visible' | 'Own_Shadow'>): boolean => robj.Is_Really_Visible() || robj.Own_Shadow instanceof W3DVolumetricShadow

/** What water mirrors is drawn by the engine itself. */
const isMirror = (): boolean => ShaderClass.Is_Backface_Culling_Inverted()

export class CrateRows implements Rows {
  readonly tape: Recorder
  readonly models: CrateModels
  private readonly writer: RowWriter
  private readonly effects: EffectRows
  private readonly laid: CrateBridges
  private hasEffects = false
  private scene: RTS3DScene | null = null
  private readonly taken: RenderObjClass[] = []
  private hasRows = false
  /** So many things stand on the map that the crate has been told of once (props.ts), and go into each picture. */
  standing = 0
  private single: RowWriter | null = null
  private readonly animations: number[] = []
  private said = new Float32Array(0)
  private shroud: unknown = null
  private frame = 0

  constructor(tape: Recorder, ours: ReadonlyMap<string, OwnAddress> = new Map()) {
    this.tape = tape
    tape.tellCrate(TELL.RESTART, 0)
    tape.tellCrate(TELL.SHADOWS, 1) // Whether somebody throws one stands in his row.
    this.models = new CrateModels([], {
      addModel: words => {
        tape.tellCrate(TELL.MODEL, 0, words)
        return this.animations.push(0) - 1
      },
      copiesPoses: true,
      addAnimation: (model, poses) => {
        tape.tellCrate(TELL.ANIMATION, model, poses)
        return ++this.animations[model]!
      },
      addSkin: (number, layers, filters, isBody) => this.addSkin(number, layers, filters, isBody),
      addOwn: (model, own, theirs) => tape.tellCrate(TELL.OWN, model, new TextEncoder().encode(JSON.stringify({ ...own, ...theirs } satisfies OwnWish))),
    }, ours)
    this.writer = new RowWriter(this.models)
    this.laid = new CrateBridges(this.models)
    this.effects = new EffectRows((number, texture) => {
      tape.tellSkin(number, [LINEAR, LINEAR, CLAMP, CLAMP], true, [recordedOf(texture)!])
      const own = ownPuff(texture)
      if (own) tape.tellCrate(TELL.PUFF, pictureOf(number), own)
    })
  }

  begin(scene: RTS3DScene): void {
    this.scene = scene
    this.taken.length = 0
    this.effects.begin()
  }

  takes(robj: RenderObjClass, draw: Drawable | null): boolean {
    if ((robj as unknown as { CurMotionMode?: number }).CurMotionMode! > Animatable3DObjClass_SINGLE_ANIM) return false // several animations in one
    if (this.models.know(robj, draw?.getTemplate() ?? null).look === null) return false
    this.taken.push(robj)
    return true
  }

  learn(robj: RenderObjClass, thing: ThingTemplate, isHeld: boolean): boolean { return this.models.know(robj, thing, isHeld).look !== null }
  expect(names: Iterable<string>): void {
    const files = this.models.filesAhead(names)
    if (files.length > 0) this.tape.tellCrate(TELL.AHEAD, 0, new TextEncoder().encode(JSON.stringify(files satisfies OwnFile[])))
  }
  putsColorIn(robj: RenderObjClass): boolean { return this.models.canDraw(robj) }
  learnAnimation(robj: RenderObjClass, anim: HAnimClass): void {
    const known = robj.Crate_Model as Known | null
    if (known?.by === this.models) this.models.animation(known, anim) // Else the crate has begun anew since it has learnt the model, and learns both when somebody sees it.
  }

  write(): void {
    const { taken, writer, tape, models } = this
    if (isMirror()) return
    const time = WW3D.Get_Sync_Time(), lent = Crate.lender?.draw(time) ?? null, bridges = this.laid.take()
    this.hasRows = taken.length > 0 || lent !== null || bridges.length > 0 || this.standing > 0
    if (!this.hasRows) return
    taken.sort((a, b) => a.Get_Number() - b.Get_Number())
    const player = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    writer.begin()
    let bridge = 0
    for (const robj of taken) {
      while (bridge < bridges.length && bridges[bridge]!.number < robj.Get_Number()) bridges[bridge++]!.write(writer)
      const shown = this.look(robj, player)
      if (!shown) continue
      if (robj instanceof Animatable3DObjClass) {
        if (robj.Is_Really_Visible()) robj.Progress_Drawn_Elsewhere()
        else if (movesOn(robj)) robj.Progress_Unseen()
      }
      const known = robj.Crate_Model as Known, draw = (robj.Get_User_Data() as DrawableInfo).m_drawable
      writer.add(robj, known, robj.Get_Number(), shown, draw)
      if (draw && Crate.lender) {
        const { row, controls } = writer.last
        Crate.lender.offer(robj, draw, row, controls, known.isMan, (shown.marks & MARK.SHROUDED) !== 0)
      }
    }
    while (bridge < bridges.length) bridges[bridge++]!.write(writer)
    Crate.lender?.settle()
    const shine = (light: LightClass): void => { if (light.Get_Type() === LightClass_LightType.POINT) this.light(light) }
    for (const light of this.scene!.createLightsIterator()) shine(light)
    for (const light of this.scene!.getDynamicLights()) if ((light as W3DDynamicLight).isEnabled()) shine(light)
    const now = weather(this.scene!, models.palette.map(shownColor), washNow())
    if (now.length !== this.said.length || now.some((value, i) => value !== this.said[i])) tape.tellCrate(TELL.WEATHER, 0, (this.said = now))
    const shroud = G.TheTerrainRenderObject?.getShroud()?.getShroudTexture() ?? null, texture = shroud && recordedOf(shroud)
    if (texture && texture !== this.shroud) tape.tellSkin(SHROUD, [LINEAR, LINEAR, CLAMP, CLAMP], true, [(this.shroud = texture) as Recorded])
    tape.tellCrate(TELL.FRAME, 0, writer.end(++this.frame, time, lent, G.TheGameLogic!.getFrame()))
  }

  lookAgain(robj: RenderObjClass, draw: Drawable, isShrouded: boolean): string {
    const { set, marks, opacity, tint, glow, reach, sun } = lookOf(robj, draw, isShrouded)
    return [set, marks, opacity, ...tint, glow, reach, sun].join()
  }
  rowOf(robj: RenderObjClass, draw: Drawable, isShrouded: boolean): Uint32Array {
    const writer = (this.single ??= new RowWriter(this.models))
    writer.begin()
    writer.add(robj, robj.Crate_Model as Known, robj.Get_Number(), lookOf(robj, draw, isShrouded), draw)
    return writer.last.row
  }
  /** Null for what is not to be seen after all. */
  private look(robj: RenderObjClass, player: number): Shown | null {
    const info = robj.Get_User_Data() as DrawableInfo, draw = info.m_drawable
    const isShrouded = draw !== null && shroudStatusOf(robj, info, draw, player) > ObjectShroudStatus.OBJECTSHROUD_CLEAR
    return robj.Peek_Scene() ? lookOf(robj, draw, isShrouded) : null
  }

  private light(light: LightClass): void {
    light.Get_Position(place)
    light.Get_Far_Attenuation_Range(inner, outer)
    light.Get_Diffuse(colour)
    light.Get_Ambient(ambient)
    const strength = light.Get_Intensity()
    this.writer.light({
      place: [place.X, place.Y, place.Z], outer: outer.value, diffuse: [colour.X * strength, colour.Y * strength, colour.Z * strength], inner: inner.value,
      ambient: [ambient.X * strength, ambient.Y * strength, ambient.Z * strength], number: numberOfLight(light),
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
      const { isEmpty } = this.effects
      if (!isMirror() && (!isEmpty || this.hasEffects)) { // Once it is told that none are left.
        this.tape.tellCrate(TELL.EFFECTS, 0, ...this.effects.end())
        this.hasEffects = !isEmpty
      }
      // The turn comes all the same: what is thrown up out of snow and sand, and the smoke of engines, only the crate knows.
    } else if (isMirror() || stage === Stage.GROUND || (!this.hasRows && stage !== Stage.BRIDGES)) return
    DX8Wrapper.Apply_View()
    this.tape.turn(stage, WW3D.Get_Sync_Time())
  }
  darken(color: number, mask: number): void {
    DX8Wrapper.Apply_View()
    if (!ShaderClass.Is_Backface_Culling_Inverted()) this.tape.darken(color, mask)
  }
  water(isBegin: boolean): void {
    DX8Wrapper.Apply_View()
    this.tape.water(isBegin ? null : WW3D.Get_Sync_Time())
  }
  painted(what: 0 | 1 | 2 | 3): void { this.tape.painted(what) }
  bridges(shown: readonly W3DBridge[]): void { if (!isMirror() && this.laid.show(shown)) this.turn(Stage.BRIDGES) }
  instead(bridge: W3DBridge | null): void { if (!isMirror()) this.tape.instead(bridge && this.laid.lookOf(bridge)) }
  done(): void { this.tape.done() }

  /** The engine lets the bytes of a picture go as soon as it has loaded it, so here it is loaded once more. */
  private addSkin(number: number, layers: readonly TextureClass[], filters: readonly number[], isBody: boolean): boolean {
    const fresh: TextureClass[] = []
    const recorded = layers.map(layer => {
      const own = layer.Is_Initialized() ? recordedOf(layer) : null
      if (own?.hasBytes) return own
      const again = new Texture(layer.Get_Texture_Name(), layer.Get_Full_Path(), layer.Get_Mip_Level_Count(), undefined, layer.Is_Compression_Allowed(), false)
      fresh.push(again)
      return recordedOf(again)
    })
    const first = recorded[0]!, isOne = recorded.every(one => one && one.hasBytes && one.levels === first.levels && one.surfaces[0]!.format === first.surfaces[0]!.format && one.surfaces[0]!.width === first.surfaces[0]!.width && one.surfaces[0]!.height === first.surfaces[0]!.height)
    if (isOne) this.tape.tellSkin(number, filters, false, recorded as Recorded[], isBody)
    for (const texture of fresh) texture.Release_Ref()
    return isOne
  }
}

/** It is loaded now, if it was not. */
const recordedOf = (texture: TextureClass): Recorded | null => texture.Peek_D3D_Texture() as unknown as Recorded | null

/** Once more behind each game, and after the card was lost. */
/** `ours`: the addresses of our own models by the names of the game's */
export function installRows(tape: Recorder, ours: ReadonlyMap<string, OwnAddress> = new Map()): void {
  Crate.lender?.endAll()
  Crate.renew = () => installRows(tape, ours)
  const rows = (Crate.rows = new CrateRows(tape, ours))
  Crate.ground = new CrateGround(tape)
  Crate.trees = new CrateTrees(tape, ours)
  Crate.props = new CrateProps(tape, rows, ours)
  Crate.tracks = new CrateTracks(tape, ours)
  if (G.TheTerrainRenderObject?.getMap()) Crate.ground.tell(G.TheTerrainRenderObject)
}

/** The crate has broken. Behind it the engine has to make anew what it has on the card, as when that was lost: it has left out much of it. */
export function removeRows(): void {
  Crate.lender?.endAll()
  Crate.lender = null
  Crate.rows = Crate.ground = Crate.trees = Crate.props = Crate.tracks = Crate.renew = null
  const manager = G.TheParticleSystemManager!
  for (const system of manager.getAllParticleSystems()) system.takeBack()
  manager.m_goneAway = []
  // The crate has put the colors of the players in. Now each needs models in his own.
  for (let drawable = G.TheGameClient!.firstDrawable(); drawable; drawable = drawable.getNextDrawable()) {
    if (!drawable.getObject()) continue
    drawable.setIndicatorColor(0)
    drawable.changedTeam()
  }
}
