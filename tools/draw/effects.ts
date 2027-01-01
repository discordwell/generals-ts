// A worker that draws particle systems twice, each alone in the middle of a map: by the TypeScript engine and by the crate. run.ts starts it.

import type { Place } from './engine.ts'
import { Engine, round, start, view } from './engine.ts'
import { EffectRows } from '../../src/browser/effectrows.ts'
import { Drawing } from '../../src/rust/drawing.ts'
import { GroundTeller } from '../../src/browser/ground.ts'
import { groundSkins } from './ground.ts'
import { Intake, KeptTextures } from './intake.ts'

export interface EffectsOrder extends Place {
  wasm: ArrayBuffer
  /** Which templates, by their place in the list of all; all of them if there are none */
  only: number[]
  /** Single particle systems, the lists of effects that the game starts for a shot, a hit or a death, or lasers and other beams from one point to another */
  kind: 'systems' | 'lists' | 'beams'
  /** After so many frames each is drawn */
  frames: number[]
  /** Draws them above the ground, which hot air needs to be seen */
  hasGround: boolean
}
/** One picture of one system. Without `engine` and `crate` nobody asked for it. */
export interface EffectCompared {
  number: number
  frame: number
  particles: number
  /** Points that are not the background in one of the two, and how far they are apart: the largest difference of a colour, in the mean, and how many are farther apart than 8 */
  drawn: number
  mean: number
  far: number
  engine?: Uint8Array
  crate?: Uint8Array
}

const { G, Vector3, W3DDisplay, WW3D } = Engine
const BACKGROUND = [0.3, 0.35, 0.4] as const

self.onmessage = async ({ data }: MessageEvent<EffectsOrder>) => {
  try {
    await compare(data)
    self.postMessage('done')
  } catch (error) {
    self.postMessage({ error: String((error as Error).stack) })
  }
}

async function compare(data: EffectsOrder): Promise<void> {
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
  const manager = G.TheParticleSystemManager!
  G.TheWritableGlobalData!.m_enableDynamicLOD = false // Its pictures come as slowly as they like.
  const middle = new Engine.Coord3D()
  const extent = new Engine.Region3D()
  G.TheTerrainLogic!.getExtent(extent)
  middle.x = (extent.lo.x + extent.hi.x) / 2
  middle.y = (extent.lo.y + extent.hi.y) / 2
  middle.z = G.TheTerrainLogic!.getGroundHeight(middle.x, middle.y) + 15
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())

  const other = new OffscreenCanvas(width, height)
  const drawing = new Drawing(other.getContext('webgl2', { alpha: false, antialias: false, stencil: true })!, new WebAssembly.Module(data.wasm))
  const rows = new EffectRows((number, texture) => {
    const { NEAREST, REPEAT } = drawing.gl
    drawing.addTexture(number, copyOf(drawing.gl, textures!.of((texture.Peek_D3D_Texture() as unknown as { ready(): WebGLTexture }).ready())!), 0, [NEAREST, NEAREST, REPEAT, REPEAT])
  })
  // The camera of the game over the middle, and near enough for a system to fill the picture
  const camera = { distance: 180, pitch: 40 }
  Engine.W3DView.prototype.buildCameraTransform = function (transform) {
    const pitch = (camera.pitch * Math.PI) / 180
    transform.Make_Identity()
    transform.Look_At(new Vector3(middle.x, middle.y - camera.distance * Math.cos(pitch), middle.z + camera.distance * Math.sin(pitch)), new Vector3(middle.x, middle.y, middle.z), 0)
    this.m_3DCamera!.Set_Clip_Planes(Engine.MAP_XY_FACTOR, 1200)
  }
  ;(G.TheTacticalView as Engine.W3DView).m_isCameraSlaved = true
  round() // so that the engine has drawn its ground once
  if (data.hasGround) {
    new GroundTeller(block => drawing.setGround(block)).tell(G.TheTerrainRenderObject!)
    groundSkins(Engine, new Intake(Engine, textures!, [], drawing))
  }

  const everywhere = new Engine.AABoxClass(new Vector3(0, 0, 0), new Vector3(1e6, 1e6, 1e6))
  const terrain = G.TheTerrainRenderObject as unknown as { Render?: unknown }
  const display = G.TheDisplay as unknown as { DRAW?: () => void }
  const templates = [...manager.m_templateMap.values()], lists = [...G.TheFXListStore!.m_fxmap.values()]
  const beams: Engine.ThingTemplate[] = []
  for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) if (hasModule(thing.getClientUpdateModuleInfo(), 'LaserUpdate') || hasModule(thing.getDrawModuleInfo(), 'W3DTracerDraw')) beams.push(thing)
  const only = data.only.length > 0 ? data.only : { systems: templates, lists, beams }[data.kind].map((_, i) => i)
  for (const number of only) {
    for (const system of [...manager.getAllParticleSystems()]) system.destroy()
    const beam = data.kind === 'beams' ? G.TheThingFactory!.newDrawable(beams[number]!)! : null
    if (beam) {
      const [from, to] = [-60, 60].map(way => new Engine.Coord3D(middle.x + way, middle.y + way / 3, middle.z + 5 + way / 6)) as [Engine.Coord3D, Engine.Coord3D]
      beam.setPosition(from)
      const laser = beam.findClientUpdateModule(Engine.NAMEKEY('LaserUpdate')) as Engine.LaserUpdate | null
      if (laser) laser.initLaser(null, null, from, to, '', 0)
      else { // What a bullet draws behind it
        const lies = new Engine.Matrix3D(true)
        lies.Obj_Look_At(new Vector3(from.x, from.y, from.z), new Vector3(to.x, to.y, to.z), 0)
        beam.setTransformMatrix(lies)
        for (const module of beam.getDrawModules()) (module as unknown as Engine.W3DTracerDraw).setTracerParms?.(0, 60, 4, { red: 1, green: 0.9, blue: 0.4 } as Engine.RGBColor, number % 2 ? 1 : 0.6)
      }
    } else if (data.kind === 'lists') Engine.FXList.doFXPos(lists[number]!, middle, new Engine.Matrix3D(true), 600, middle)
    else manager.createParticleSystem(templates[number]!)?.setPosition(middle)
    if (!beam) display.DRAW = () => manager.update() // Only the last round of each is wanted.
    for (let frame = 1; frame <= Math.max(...data.frames); frame++) {
      round()
      rows.begin()
      rows.particles(manager.getAllParticleSystems(), everywhere)
      const lines = new Set<Engine.RenderObjClass>()
      if (beam) {
        for (const module of beam.getDrawModules()) {
          const tracer = (module as unknown as Engine.W3DTracerDraw).m_theTracer
          if (tracer) lines.add(tracer)
          for (const line of (module as Engine.W3DLaserDraw).m_line3D ?? []) if (line && !line.Is_Hidden()) lines.add(line)
        }
        for (const line of lines) if (!rows.line(line as Engine.SegmentedLineClass)) console.log(`${number} is not for the crate`)
      }
      drawing.takeEffects(...rows.end())
      if (!data.frames.includes(frame)) continue
      const particles = manager.getParticleCount() + lines.size
      if (particles === 0) continue
      // The crate has moved them since they were born, and now the engine does it for itself.
      for (const system of manager.getAllParticleSystems()) system.takeBack()
      if (!data.hasGround) terrain.Render = () => {}
      // Nothing but the particles, as they are now
      const hidden = new Set<Engine.RenderObjClass>()
      const it = new Engine.RefRenderObjListIterator((scene as unknown as { RenderList: Engine.RefRenderObjListClass }).RenderList)
      for (it.First(); !it.Is_Done(); it.Next()) if (!it.Peek_Obj().Is_Hidden() && !lines.has(it.Peek_Obj()) && it.Peek_Obj() !== (terrain as unknown)) hidden.add(it.Peek_Obj())
      for (const robj of hidden) robj.Set_Hidden(true)
      manager.queueParticleRender()
      WW3D.Begin_Render(true, true, new Vector3(...BACKGROUND))
      scene.doRender((G.TheTacticalView as Engine.W3DView).m_3DCamera)
      WW3D.End_Render(true)
      const engine = pixels(gl, width, height)
      for (const robj of hidden) robj.Set_Hidden(false)
      Reflect.deleteProperty(terrain, 'Render')

      drawing.gl.clearColor(...BACKGROUND, 1)
      drawing.gl.clear(drawing.gl.COLOR_BUFFER_BIT | drawing.gl.DEPTH_BUFFER_BIT | drawing.gl.STENCIL_BUFFER_BIT)
      drawing.draw(view(width, height, 1, WW3D.Get_Sync_Time()))
      const error = drawing.gl.getError()
      if (error) throw new Error(`WebGL says ${error}`)
      const crate = pixels(drawing.gl, width, height)
      let [drawn, sum, far] = [0, 0, 0]
      for (let i = 0; i < engine.length; i += 4) {
        let [most, isDrawn] = [0, false]
        for (let k = 0; k < 3; k++) {
          most = Math.max(most, Math.abs(engine[i + k]! - crate[i + k]!))
          isDrawn ||= Math.abs(engine[i + k]! - engine[k]!) > 1 || Math.abs(crate[i + k]! - engine[k]!) > 1
        }
        if (!isDrawn) continue
        drawn++
        sum += most
        if (most > 8) far++
      }
      const answer: EffectCompared = { number, frame, particles, drawn, mean: drawn ? sum / drawn : 0, far, ...(data.only.length > 0 && { engine, crate }) }
      self.postMessage(answer)
    }
    Reflect.deleteProperty(display, 'DRAW')
    if (beam) G.TheGameClient!.destroyDrawable(beam)
  }
}

const hasModule = (info: Engine.ModuleInfo, name: string): boolean => Array.from({ length: info.getCount() }, (_, i) => info.getNthName(i)).includes(name)

function copyOf(gl: WebGL2RenderingContext, { internal, width, height, levels }: NonNullable<ReturnType<KeptTextures['of']>>): WebGLTexture {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texStorage2D(gl.TEXTURE_2D, levels.length, internal, width, height)
  levels.forEach(({ format, type, bytes }, level) => {
    const [w, h] = [Math.max(1, width >> level), Math.max(1, height >> level)]
    if (type === 0) gl.compressedTexSubImage2D(gl.TEXTURE_2D, level, 0, 0, w, h, internal, bytes)
    else gl.texSubImage2D(gl.TEXTURE_2D, level, 0, 0, w, h, format, type, type === gl.UNSIGNED_BYTE ? bytes : new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2))
  })
  return texture
}

function pixels(gl: WebGL2RenderingContext, width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(4 * width * height)
  const bound = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bound)
  return bytes
}
