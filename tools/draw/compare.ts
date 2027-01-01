// A worker that draws the same units twice, by the TypeScript engine and by the crate, and says how the two pictures differ. run.ts starts it.

import type { Place } from './engine.ts'
import { Engine, objectsOf, otherKinds, put, round, start, tenKinds, view } from './engine.ts'
import { Drawing, SHADOWS } from '../../src/rust/drawing.ts'
import { lookOf, weather } from '../../src/browser/cratelook.ts'
import { GroundTeller } from '../../src/browser/ground.ts'
import { groundSkins, shroud } from './ground.ts'
import { FrameWriter, Intake, KeptTextures, type ShotLight } from './intake.ts'

export interface CompareOrder extends Place {
  wasm: ArrayBuffer
  /** The ground too, and shadows */
  isWhole: boolean
  shadows: (typeof SHADOWS)[number]
  /** src/rust/enhance.ts */
  enhance: number
  /** 'units', 'buildings', 'air' or `names:` and the names of some */
  kinds: string
  /** TimeOfDay, or that of the map */
  hour: Engine.TimeOfDay | null
  /** So many lights of explosions among them */
  lights: number
  /** Only a circle around the middle is not dark. */
  isShrouded: boolean
  /** How far the camera stands from the ten units */
  shots: Shot[]
}
export interface Shot {
  rounds: number
  distance: number
  pitch: number
  angle: number
  /** What happens to the ten before: a word of `DEEDS` */
  deed?: keyof typeof DEEDS
}
export interface Compared {
  width: number
  height: number
  /** Theirs and ours, four bytes for each point, the lowest row first */
  engine: Uint8Array
  crate: Uint8Array
  units: number
}

const { G, KindOfType, RGBColor, StealthLookType, TintStatus, Vector3, W3DDisplay, WW3D } = Engine
const BACKGROUND = [0.3, 0.35, 0.4] as const

/** Ways in which units can be seen */
const DEEDS = {
  plain: () => {},
  chosen: draw => draw.flashAsSelected(new RGBColor(1, 1, 1)),
  /** Without power, or hit by an EMP. It takes a second until they are as dark as they get. */
  dark: draw => draw.setTintStatus(TintStatus.TINT_STATUS_DISABLED),
  hiding: draw => draw.setStealthLook(StealthLookType.STEALTHLOOK_VISIBLE_FRIENDLY),
  found: draw => draw.setStealthLook(StealthLookType.STEALTHLOOK_VISIBLE_FRIENDLY_DETECTED),
  heat: draw => draw.setStealthLook(StealthLookType.STEALTHLOOK_VISIBLE_DETECTED),
  /** As the shape of a building that is not placed yet */
  clear: draw => draw.setDrawableOpacity(0.45),
  /** A building comes between them and the camera. */
  behind: () => {},
  /** The same building, and they hide and were found. */
  sought: draw => draw.isKindOf(KindOfType.KINDOF_STRUCTURE) || draw.setStealthLook(StealthLookType.STEALTHLOOK_VISIBLE_DETECTED),
} satisfies Record<string, (draw: Engine.Drawable) => unknown>

/** The highest building with which one can still win */
function highest(): Engine.ThingTemplate {
  let found: Engine.ThingTemplate | null = null
  let most = 0
  for (let kind = G.TheThingFactory!.firstTemplate(); kind; kind = kind.friend_getNextTemplate()) {
    const height = kind.getTemplateGeometryInfo().getMaxHeightAbovePosition()
    if (kind.isKindOf(KindOfType.KINDOF_STRUCTURE) && kind.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY) && height > most) [found, most] = [kind, height]
  }
  return found!
}

self.onmessage = ({ data }: MessageEvent<CompareOrder>) => {
  try {
    self.postMessage(compare(data))
  } catch (error) {
    self.postMessage({ error: String((error as Error).stack) })
  }
}

function compare(data: CompareOrder): Compared[] {
  const { width, height } = data
  const canvas = new OffscreenCanvas(width, height)
  const own = canvas.getContext.bind(canvas) as (...words: unknown[]) => WebGL2RenderingContext
  let textures: KeptTextures | null = null
  let gl!: WebGL2RenderingContext
  Object.assign(canvas, { getContext: (...words: unknown[]) => {
    gl = own(...words)
    textures ??= new KeptTextures(gl)
    return gl
  } })
  start(canvas, data)
  const scene = W3DDisplay.m_3DScene as Engine.RTS3DScene
  const middle = new Engine.Coord3D()
  const extent = new Engine.Region3D()
  G.TheTerrainLogic!.getExtent(extent)
  middle.x = (extent.lo.x + extent.hi.x) / 2
  middle.y = (extent.lo.y + extent.hi.y) / 2
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  if (data.hour !== null) {
    G.TheWritableGlobalData!.setTimeOfDay(data.hour)
    G.TheGameClient!.setTimeOfDay(data.hour)
  }
  const isUnits = data.kinds === 'units'
  const objects = put(isUnits ? tenKinds() : otherKinds(data.kinds), middle.x, middle.y, isUnits ? 40 : 110, { x: middle.x + 600, y: middle.y + 300 })
  if (data.isShrouded) {
    // Seen once, then forgotten: what nobody looks at any more lies in the fog.
    round()
    const whose = G.ThePlayerList!.getLocalPlayer()!
    for (let times = 0; times < 2; times++) G.ThePartitionManager!.undoRevealMapForPlayerPermanently(whose.getPlayerIndex()) // Who only watches has seen all of it before.
    G.ThePartitionManager!.doShroudReveal(middle.x, middle.y, isUnits ? 60 : 160, whose.getPlayerMask())
  }
  const camera = lookFrom()

  const other = new OffscreenCanvas(width, height)
  const drawing = new Drawing(other.getContext('webgl2', { alpha: false, antialias: false, stencil: true })!, new WebAssembly.Module(data.wasm))
  const palette = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!.getPlayerColor())
  const intake = new Intake(Engine, textures!, palette, drawing)
  const writer = new FrameWriter()
  drawing.setWeather(weather(scene, intake.palette))
  if (data.isWhole) {
    round() // so that the engine has drawn its ground once
    new GroundTeller(block => drawing.setGround(block)).tell(G.TheTerrainRenderObject!)
    groundSkins(Engine, intake)
  }
  drawing.setShadows(data.shadows)
  drawing.setEnhance(data.enhance)

  const answers: Compared[] = []
  for (const { rounds, deed = 'plain', ...from } of data.shots) {
    camera.place = { ...from, x: objects[0]!.getPosition().x + 60, y: objects[0]!.getPosition().y + 60 }
    if (deed === 'behind') {
      const { x, y, angle } = camera.place
      const turn = (angle * Math.PI) / 180
      objects.push(...put([highest()], x + 90 * Math.sin(turn), y - 90 * Math.cos(turn), 0, middle))
    }
    const draws = objects.map(object => object.getDrawable()!)
    for (const draw of draws) {
      draw.setStealthLook(StealthLookType.STEALTHLOOK_NONE)
      draw.setDrawableOpacity(1)
      draw.clearTintStatus(TintStatus.TINT_STATUS_DISABLED)
      draw.colorTint(null)
      DEEDS[deed](draw)
    }
    for (let i = 0; i < rounds; i++) round()
    for (let i = 0; i < data.lights; i++) {
      const { x, y, z } = objects[(3 * i + 1) % objects.length]!.getPosition()
      G.TheDisplay!.createLightPulse(new Engine.Coord3D(x + 12 * (i % 3), y - 9 * (i % 2), z + 8), { red: 1, green: 0.8 - 0.1 * (i % 7), blue: 0.3 * (i % 3) } as Engine.RGBColor, 1, 60 + 10 * i, 0, 10)
    }
    const wanted = new Set<Engine.RenderObjClass | null | undefined>(objects.flatMap(object => object.getDrawable()!.getDrawModules().map(module => (module as Engine.W3DModelDraw).getRenderObject?.())))
    // Nothing but the ten: neither the ground nor what stands on it.
    const hidden = objectsOf(scene).filter(robj => !wanted.has(robj) && !robj.Is_Hidden() && robj !== (G.TheTerrainRenderObject as unknown as Engine.RenderObjClass))
    for (const robj of hidden) robj.Set_Hidden(true)
    const terrain = G.TheTerrainRenderObject as unknown as { Render?: unknown }
    if (data.isWhole) terrain.Render = Engine.HeightMapRenderObjClass.prototype.Render
    else terrain.Render = () => {}
    only(wanted)
    const queueParticles = G.TheParticleSystemManager!.queueParticleRender
    G.TheParticleSystemManager!.queueParticleRender = () => {}
    const shadows = G.TheW3DShadowManager!.queueShadows
    if (data.shadows === 'none') G.TheW3DShadowManager!.queueShadows = () => {}

    WW3D.Begin_Render(true, true, new Vector3(...BACKGROUND))
    scene.doRender((G.TheTacticalView as Engine.W3DView).m_3DCamera)
    WW3D.End_Render(true)
    const engine = pixels(gl, width, height)

    writer.begin()
    let slot = 0
    for (const robj of objectsOf(scene)) {
      if (!wanted.has(robj)) continue
      const row = intake.row(robj)
      if (!row) continue
      // Without a look at the time between two frames: the engine shows whole frames of an animation.
      row.frame = Engine.WWMath.Float_To_Long(row.frame)
      const drawable = (robj.Get_User_Data() as Engine.DrawableInfo).m_drawable!
      const isDark = drawable.getObject()!.getShroudedStatus(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()) > Engine.ObjectShroudStatus.OBJECTSHROUD_CLEAR
      writer.unit(row, slot + 1, slot++, lookOf(robj, drawable, isDark))
      if (robj.Own_Shadow instanceof Engine.W3DProjectedShadow) robj.Own_Shadow.m_isInCrate = false // Here the engine draws it as well.
    }
    for (const light of scene.getDynamicLights()) if (light.isEnabled()) writer.light(lightOf(light))
    if (data.isWhole) shroud(Engine, intake)
    drawing.setWeather(weather(scene, intake.palette))
    drawing.takeFrame(writer.end(1))
    drawing.gl.clearColor(...BACKGROUND, 1)
    drawing.gl.clear(drawing.gl.COLOR_BUFFER_BIT | drawing.gl.DEPTH_BUFFER_BIT | drawing.gl.STENCIL_BUFFER_BIT)
    const seen = view(width, height, 1, WW3D.Get_Sync_Time())
    if (data.enhance) {
      // What takes long to make comes picture by picture.
      for (let i = 0; i < 30; i++) drawing.draw(seen)
      drawing.gl.clear(drawing.gl.COLOR_BUFFER_BIT | drawing.gl.DEPTH_BUFFER_BIT | drawing.gl.STENCIL_BUFFER_BIT)
    }
    const units = drawing.draw(seen)
    const error = drawing.gl.getError()
    if (error) throw new Error(`WebGL says ${error}`)
    answers.push({ width, height, engine, crate: pixels(drawing.gl, width, height), units })

    Reflect.deleteProperty(terrain, 'Render')
    G.TheParticleSystemManager!.queueParticleRender = queueParticles
    G.TheW3DShadowManager!.queueShadows = shadows
    for (const robj of hidden) robj.Set_Hidden(false)
  }
  return answers
}

/** What the crate does not draw yet stays away in the engine's picture too: roads and trees. Shadows are only those of these objects. */
function only(wanted: ReadonlySet<unknown>): void {
  const terrain = G.TheTerrainRenderObject as unknown as Record<'m_roadBuffer' | 'm_treeBuffer', Record<string, unknown>>
  if (terrain.m_roadBuffer) terrain.m_roadBuffer.drawRoads = () => {}
  if (terrain.m_treeBuffer) terrain.m_treeBuffer.drawTrees = () => {}
  const spots = Engine.W3DProjectedShadowManager.prototype
  const queue = ownSpots ??= spots.queueDecal
  spots.queueDecal = function (shadow) { if (wanted.has(shadow.m_robj)) queue.call(this, shadow) }
  const shadow = Engine.W3DVolumetricShadow.prototype
  const update = own ??= shadow.Update
  shadow.Update = function (device) { if (wanted.has((this as unknown as { m_robj: unknown }).m_robj)) update.call(this, device) }
}
let ownSpots: typeof Engine.W3DProjectedShadowManager.prototype.queueDecal | null = null
let own: typeof Engine.W3DVolumetricShadow.prototype.Update | null = null

export function lightOf(light: Engine.W3DDynamicLight): ShotLight {
  const [diffuse, ambient, place, inner, outer] = [new Vector3(), new Vector3(), light.Get_Position(), Engine.ref(0), Engine.ref(0)]
  light.Get_Diffuse(diffuse)
  light.Get_Ambient(ambient)
  light.Get_Far_Attenuation_Range(inner, outer)
  const share = light.Get_Intensity()
  return { place: [place.X, place.Y, place.Z], outer: outer.value, inner: inner.value, diffuse: [diffuse.X * share, diffuse.Y * share, diffuse.Z * share], ambient: [ambient.X * share, ambient.Y * share, ambient.Z * share] }
}

function pixels(gl: WebGL2RenderingContext, width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(4 * width * height)
  const bound = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bound)
  return bytes
}

/** The camera stands where it is told, as in judge/pictures.ts. */
function lookFrom(): { place: { x: number; y: number; distance: number; pitch: number; angle: number } } {
  const camera = { place: { x: 0, y: 0, distance: 300, pitch: 40, angle: 0 } }
  Engine.W3DView.prototype.buildCameraTransform = function (transform) {
    const { x, y, distance, pitch, angle } = camera.place
    const [p, a] = [(pitch * Math.PI) / 180, (angle * Math.PI) / 180]
    const target = new Vector3(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
    const source = new Vector3(target.X + distance * Math.cos(p) * Math.sin(a), target.Y - distance * Math.cos(p) * Math.cos(a), target.Z + distance * Math.sin(p))
    transform.Make_Identity()
    transform.Look_At(source, target, 0)
    this.m_3DCamera!.Set_Clip_Planes(Engine.MAP_XY_FACTOR, distance > 535 ? 12000 : 1200)
  }
  ;(G.TheTacticalView as Engine.W3DView).m_isCameraSlaved = true
  return camera
}
