// Models, their pictures and what is seen of a unit, as the TypeScript engine has them in its memory, in the form that the crate takes. A bridge for a trial and for comparing pictures: where the crate `files` reads
// models itself, and the new logic writes its frames itself, nothing of this is needed.

import type { Animatable3DObjClass, DrawableInfo, HAnimClass, HLodClass, HTreeClass, Matrix3D, MeshClass, RenderObjClass, TextureClass, ThingTemplate, VertexMaterialClass } from '../../src/engine/all.ts'
import type { Skin } from '../../src/rust/drawing.ts'
import { IdleCard } from '../idlecard.ts'

type EngineType = typeof import('../../src/engine/all.ts')

/** Flags of a mesh: src/model.rs */
const SKIN = 1, SORT = 2, CASTS = 4, HOUSE_COLOUR = 8, TREAD_LEFT = 16, TREAD_RIGHT = 32
/** Of a unit: src/format.rs */
const TURN = 0, MOVE = 3
export const UNIT_WORDS = 16
export const UNIT_CASTS = 1
const MESHES_WITH_A_BIT = 32

/** Numbers of a row, for whoever writes a frame. */
export interface UnitRow {
  place: [number, number, number]
  turn: [number, number, number, number]
  scale: number
  look: number
  animation: number
  frame: number
  hidden: number
  treads: [number, number]
  house: number
  controls: { bone: number; kind: number; amount: number }[]
}

/** WebGL's numbers */
export const REPEAT = 0x2901, CLAMP = 0x812f, LINEAR = 0x2601

/** How a unit differs from its model at the moment. */
export interface UnitLook {
  set?: number
  marks?: number
  opacity?: number
  tint?: readonly number[]
  glow?: number
}

export class Words {
  private u32 = new Uint32Array(1 << 16)
  private f32 = new Float32Array(this.u32.buffer)
  length = 0
  private room(count: number): number {
    const at = this.length
    this.length += count
    if (this.length > this.u32.length) {
      const more = new Uint32Array(2 * this.length)
      more.set(this.u32)
      this.u32 = more
      this.f32 = new Float32Array(more.buffer)
    }
    return at
  }
  words(...from: number[]): void { this.list(from) }
  list(from: ArrayLike<number>): void {
    const at = this.room(from.length)
    this.u32.set(from, at)
  }
  numbers(from: ArrayLike<number>): void {
    const at = this.room(from.length)
    this.f32.set(from, at)
  }
  take(): Uint32Array { return this.u32.slice(0, this.length) }
}

/** What went into the textures of WebGL. The engine lets its own copy go as soon as the card has it, so this has to watch from the beginning. */
export class KeptTextures {
  private readonly kept = new Map<WebGLTexture, { internal: number; width: number; height: number; levels: { format: number; type: number; bytes: Uint8Array }[] }>()

  constructor(gl: WebGL2RenderingContext) {
    const functions = gl as unknown as Record<string, (...words: any[]) => unknown>
    const watch = (name: string, look: (...words: any[]) => void): void => {
      const own = functions[name]!
      functions[name] = function (this: unknown, ...words) {
        look(...words)
        return own.apply(gl, words)
      }
    }
    let bound: WebGLTexture | null = null
    const put = (level: number, format: number, type: number, x: number, y: number, width: number, height: number, data: ArrayBufferView | null, whole: Uint8Array | null): void => {
      const texture = bound && this.kept.get(bound)
      if (!texture || !data) return
      const from = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      const [full, high] = [Math.max(1, texture.width >> level), Math.max(1, texture.height >> level)]
      if (whole) return void (texture.levels[level] = { format, type, bytes: from.slice() })
      const size = type === gl.UNSIGNED_BYTE ? 4 : 2
      const kept = (texture.levels[level] ??= { format, type, bytes: new Uint8Array(full * high * size) })
      for (let row = 0; row < height; row++) kept.bytes.set(from.subarray(row * width * size, (row + 1) * width * size), ((y + row) * full + x) * size)
    }
    watch('bindTexture', (target, texture) => { if (target === gl.TEXTURE_2D) bound = texture })
    watch('texStorage2D', (target, _levels, internal, width, height) => { if (target === gl.TEXTURE_2D && bound) this.kept.set(bound, { internal, width, height, levels: [] }) })
    watch('texSubImage2D', (target, level, x, y, width, height, format, type, data) => { if (target === gl.TEXTURE_2D && ArrayBuffer.isView(data)) put(level, format, type, x, y, width, height, data, null) })
    watch('compressedTexSubImage2D', (target, level, x, y, width, height, _format, data) => { if (target === gl.TEXTURE_2D) put(level, 0, 0, x, y, width, height, data, data) })
  }
  of(texture: WebGLTexture) { return this.kept.get(texture) ?? null }
}

/** A canvas that nobody sees, for an engine of which only the models and their pictures are wanted. */
export function keepingCard(width: number, height: number): { canvas: OffscreenCanvas; textures: KeptTextures } {
  const { gl } = new IdleCard()
  // The bytes of the pictures are wanted, so their formats have to have WebGL's own numbers.
  Object.assign(gl, {
    TEXTURE_2D: 0x0de1, UNSIGNED_BYTE: 0x1401, RGBA: 0x1908, RGB: 0x1907, RGBA8: 0x8058, RGB565: 0x8d62, RGB5_A1: 0x8057, RGBA4: 0x8056, UNSIGNED_SHORT_5_6_5: 0x8363, UNSIGNED_SHORT_5_5_5_1: 0x8034,
    UNSIGNED_SHORT_4_4_4_4: 0x8033,
    getExtension: (name: string) => (name === 'WEBGL_compressed_texture_s3tc' ? { COMPRESSED_RGBA_S3TC_DXT1_EXT: 0x83f1, COMPRESSED_RGBA_S3TC_DXT3_EXT: 0x83f2, COMPRESSED_RGBA_S3TC_DXT5_EXT: 0x83f3 } : null),
  })
  const textures = new KeptTextures(gl)
  return { canvas: { width, height, getContext: () => gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas, textures }
}

interface Known { look: number; tree: HTreeClass | null; animations: Map<HAnimClass, number>; isControlled: boolean; treads: [number, number] }

export interface Sink {
  addModel(words: Uint32Array): number
  addAnimation(model: number, poses: Float32Array): number
  addSkin(number: number, skin: Skin): void
}

export class Intake {
  private readonly known = new Map<string, Known>()
  private readonly skins = new Map<string, number>()
  /** By their names, the numbers of the pictures of dark spots */
  private readonly spots = new Map<string, number>()
  protected readonly Engine: EngineType
  private readonly textures: KeptTextures
  private readonly sink: Sink
  /** The colours of the players; the first one stands for none. */
  readonly palette: readonly number[]

  constructor(Engine: EngineType, textures: KeptTextures, palette: readonly number[], sink: Sink) {
    this.Engine = Engine
    this.textures = textures
    this.palette = [0, ...palette.map(colour => colour & 0xffffff)]
    this.sink = sink
  }

  private trees(robj: RenderObjClass): HTreeClass | null { return (robj as Animatable3DObjClass).Get_HTree?.() ?? null }

  /** What the drawing knows of such an object. It gets to know it now if it has never seen one. Null for what is no model. */
  private know(robj: RenderObjClass): Known | null {
    const { Engine } = this
    const isMesh = robj.Class_ID() === Engine.RenderObjClass_CLASSID_MESH
    if (!isMesh && robj.Class_ID() !== Engine.RenderObjClass_CLASSID_HLOD) return null
    const tree = this.trees(robj)
    const isControlled = tree !== null && this.pivots(tree).some((pivot, bone) => bone > 0 && pivot.IsCaptured)
    // A model that was made for a colour or a size is called #COLOUR!SIZE!TEXTURE#NAME. The colour makes no other model here.
    const slope = Math.tan(((this.template(robj)?.getShadowSizeX() ?? 0) * Math.PI) / 180)
    const key = `${robj.Get_Name().replace(/^#-?\d+!/, '#')} ${isControlled} ${slope}`
    const found = this.known.get(key)
    if (found) return found
    const words = new Words()
    const treads: [number, number] = [-1, -1]
    this.writeModel(words, robj, tree, isControlled, slope, treads)
    const known = { look: this.sink.addModel(words.take()), tree, animations: new Map(), isControlled, treads }
    this.known.set(key, known)
    return known
  }

  private template(robj: RenderObjClass): ThingTemplate | null { return (robj.Get_User_Data() as DrawableInfo | null)?.m_drawable?.getTemplate() ?? null }
  /** Whether it throws a shadow, or has a dark spot below it instead. */
  casts(robj: RenderObjClass): boolean {
    const { SHADOW_DECAL, SHADOW_VOLUME } = this.Engine.ShadowType
    const type = this.template(robj)?.getShadowType()
    return type === SHADOW_VOLUME || type === SHADOW_DECAL
  }

  private pivots(tree: HTreeClass) { return (tree as unknown as { Pivot: import('../../src/engine/pivot.ts').PivotClass[] }).Pivot }

  /** Turn, place and whether it is seen, of each bone of this tree. */
  protected poses(tree: HTreeClass): Float32Array {
    const { Build_Quaternion } = this.Engine
    const pivots = this.pivots(tree)
    const poses = new Float32Array(8 * pivots.length)
    pivots.forEach(({ Transform, IsVisible }, i) => {
      const { X, Y, Z, W } = Build_Quaternion(Transform)
      poses.set([X, Y, Z, W, Transform.Row[3]!, Transform.Row[7]!, Transform.Row[11]!, IsVisible ? 1 : 0], 8 * i)
    })
    return poses
  }
  private free(tree: HTreeClass): HTreeClass {
    const copy = tree.clone()
    for (const pivot of this.pivots(copy)) pivot.IsCaptured = false
    return copy
  }

  /** The words of a model for ModelParts::read. */
  protected wordsOf(robj: RenderObjClass): Uint32Array {
    const words = new Words()
    this.writeModel(words, robj, this.trees(robj), false, 0, [-1, -1])
    return words.take()
  }
  private writeModel(words: Words, robj: RenderObjClass, tree: HTreeClass | null, isControlled: boolean, slope: number, treads: [number, number]): void {
    const { Engine } = this
    const root = new Engine.Matrix3D(true)
    if (tree) {
      const free = this.free(tree)
      free.Base_Update(root)
      const pivots = this.pivots(free)
      words.words(pivots.length, ...pivots.map(pivot => pivot.Parent?.Index ?? 0xffffffff), isControlled ? 1 : 0)
      words.numbers([slope])
      this.writeSpot(words, robj)
      words.numbers(this.poses(free))
    } else {
      words.words(1, 0xffffffff, 0)
      words.numbers([slope])
      this.writeSpot(words, robj)
      words.numbers([0, 0, 0, 1, 0, 0, 0, 1])
    }
    const isMesh = robj.Class_ID() === Engine.RenderObjClass_CLASSID_MESH
    const parts = isMesh ? [robj] : Array.from({ length: robj.Get_Num_Sub_Objects() }, (_, i) => robj.Get_Sub_Object(i)!)
    words.words(parts.length)
    parts.forEach((part, number) => {
      if (part.Class_ID() !== Engine.RenderObjClass_CLASSID_MESH) return words.words(0, 0, 0, 0, 0, 0) // It has no triangles.
      this.writeMesh(words, part as MeshClass, isMesh ? 0 : (robj as HLodClass).Get_Sub_Object_Bone_Index(part), number, treads)
    })
  }

  /** The dark spot below a soldier: createDecalShadow of w3dprojectedshadow.ts. */
  private writeSpot(words: Words, robj: RenderObjClass): void {
    const { AABoxClass, ShadowType, Vector3, WW3DAssetManager } = this.Engine
    const template = this.template(robj)
    if (template?.getShadowType() !== ShadowType.SHADOW_DECAL) return words.words(0, 0, 0, 0, 0)
    const box = new AABoxClass(undefined, new Vector3(10, 10, 0))
    robj.Get_Obj_Space_Bounding_Box(box)
    const name = template.getShadowTextureName().length <= 1 ? 'shadow.tga' : `${template.getShadowTextureName()}.tga`
    if (!this.spots.has(name)) this.spots.set(name, this.add(WW3DAssetManager.Get_Instance()!.Get_Texture(name) as TextureClass, [LINEAR, LINEAR], CLAMP))
    words.words(this.spots.get(name)!)
    words.numbers([template.getShadowSizeX() || 2 * box.Extent.X, template.getShadowSizeY() || 2 * box.Extent.Y, template.getShadowOffsetX(), template.getShadowOffsetY()])
  }

  private writeMesh(words: Words, mesh: MeshClass, bone: number, number: number, treads: [number, number]): void {
    const { Engine } = this
    const { FlagsType } = { FlagsType: { SORT: 16, SKIN: 1024, CAST_SHADOW: 4096 } }
    const model = mesh.Peek_Model()
    const vertices = model.Get_Vertex_Count()
    const triangles = model.Get_Polygon_Count()
    const passes = Math.min(model.Get_Pass_Count(), 4)
    const isSkin = model.Get_Flag(FlagsType.SKIN) !== 0 && model.VertexBoneLink !== null
    const name = mesh.Get_Name()
    const own = name.slice(name.indexOf('.') + 1)
    const casts = !(mesh.Is_Alpha() || mesh.Is_Translucent()) || model.Get_Flag(FlagsType.CAST_SHADOW) !== 0
    let flags = (isSkin ? SKIN : 0) | (model.Get_Flag(FlagsType.SORT) ? SORT : 0) | (casts ? CASTS : 0) | (/^HOUSECOLOR/i.test(own) ? HOUSE_COLOUR : 0)
    if (mesh.Get_User_Data() instanceof Engine.RenderObjClass_Material_Override) {
      const side = /^TREADSR/i.test(own) ? 1 : 0
      flags |= side ? TREAD_RIGHT : TREAD_LEFT
      treads[side] = number
    }
    words.words(isSkin ? 0 : bone, flags, model.Get_Sort_Level(), vertices, triangles, passes)
    words.numbers(model.Get_Vertex_Array())
    words.numbers(model.Get_Vertex_Normal_Array())
    if (isSkin) words.list(model.VertexBoneLink!)
    const corners = model.Get_Polygon_Array()
    words.list(corners)
    const none = new Float32Array(2 * vertices)
    const colours = model.Get_Color_Array(0, false) ?? new Uint32Array(vertices).fill(0xffffffff)
    for (let pass = 0; pass < passes; pass++) {
      const materials: VertexMaterialClass[] = []
      const materialOf = new Uint32Array(vertices)
      for (let v = 0; v < vertices; v++) {
        const material = model.Peek_Material(v, pass) ?? Engine.VertexMaterialClass.Get_Preset(Engine.VertexMaterialClass_PresetType.PRELIT_NODIFFUSE)
        let at = materials.indexOf(material)
        if (at < 0) at = materials.push(material) - 1
        materialOf[v] = at
      }
      for (let stage = 0; stage < 2; stage++) {
        const sources = (materials[0] as unknown as { UVSource: number[] }).UVSource
        const coordinates = model.Get_UV_Array_By_Index(sources[stage]!) ?? none
        const scale = (materials[0]!.Peek_Mapper(stage) as unknown as { Scale?: { X: number; Y: number } } | null)?.Scale ?? { X: 1, Y: 1 }
        words.numbers(coordinates.map((value, i) => value * (i & 1 ? scale.Y : scale.X)))
      }
      words.words(materials.length)
      for (const material of materials) this.writeMaterial(words, material)
      words.list(materialOf)
      words.list(colours)

      const parts: { shader: number; texture: number; detail: number }[] = []
      const partOf = new Uint32Array(triangles)
      for (let t = 0; t < triangles; t++) {
        const shader = (model.Get_Shader(t, pass) as unknown as { ShaderBits: number }).ShaderBits
        const [texture, detail] = [model.Peek_Texture(t, pass, 0), model.Peek_Texture(t, pass, 1)].map(texture => this.skin(texture)) as [number, number]
        let at = parts.findIndex(part => part.shader === shader && part.texture === texture && part.detail === detail)
        if (at < 0) at = parts.push({ shader, texture, detail }) - 1
        partOf[t] = at
      }
      words.words(parts.length, ...parts.flatMap(({ shader, texture, detail }) => [shader, texture, detail]))
      words.list(partOf)
    }
  }

  private writeMaterial(words: Words, material: VertexMaterialClass): void {
    const inside = material as unknown as { Material: Record<'Diffuse' | 'Ambient' | 'Emissive', { r: number; g: number; b: number; a: number }>, DiffuseColorSource: number, AmbientColorSource: number, EmissiveColorSource: number }
    const { Diffuse, Ambient, Emissive } = inside.Material
    words.numbers([Diffuse.r, Diffuse.g, Diffuse.b, Diffuse.a, Ambient.r, Ambient.g, Ambient.b, Emissive.r, Emissive.g, Emissive.b])
    const mapper = material.Peek_Mapper(0) ?? material.Peek_Mapper(1)
    const speed = (mapper as unknown as { UVOffsetDeltaPerMS?: { X: number; Y: number } } | null)?.UVOffsetDeltaPerMS ?? { X: 0, Y: 0 }
    words.words(material.Get_Lighting() ? 1 : 0, inside.DiffuseColorSource, inside.AmbientColorSource, inside.EmissiveColorSource, mapper?.Mapper_ID() ?? 0)
    words.numbers([speed.X, speed.Y])
  }

  /** The number of a texture. One that has the colour of a player in it goes to the drawing once for each colour. */
  protected skin(texture: TextureClass | null): number {
    if (!texture) return 0
    const name = texture.Get_Texture_Name().replace(/^#-?\d+#/, '').toLowerCase()
    const known = this.skins.get(name)
    if (known !== undefined) return known
    const number = this.skins.size + 1
    this.skins.set(name, number)
    const plain = texture.Get_Texture_Name() === name ? texture : (this.Engine.WW3DAssetManager.Get_Instance()!.Get_Texture(name) as TextureClass)
    const skin = this.pack(this.layersOf(plain, name))
    if (skin) this.sink.addSkin(number, skin)
    return number
  }

  /** Once for each colour of the palette, if it takes one. */
  protected layersOf(plain: TextureClass, name: string): TextureClass[] {
    const manager = this.Engine.WW3DAssetManager.Get_Instance() as unknown as { Recolor_Texture(texture: TextureClass, colour: number): TextureClass | null }
    return name.startsWith('zhc') ? this.palette.map(colour => (colour && manager.Recolor_Texture(plain, colour)) || plain) : [plain]
  }

  /** The number of a texture that has no name. `filters` is as the graphics card takes it, with that for smaller pictures first. */
  add(texture: TextureClass | null, filters: [number, number], wrap: number, number = this.skins.size + 1): number {
    const skin = texture && this.pack([texture])
    if (!skin) return 0
    this.skins.set(`#${number}`, number)
    this.sink.addSkin(number, { ...skin, minFilter: filters[0], magFilter: filters[1], wrapU: wrap, wrapV: wrap })
    return number
  }
  /** What the engine has set last for this stage. */
  filtersOf(stage: number): [number, number] {
    const { DX8Wrapper, D3DTSS_MAGFILTER, D3DTSS_MINFILTER, D3DTSS_MIPFILTER, D3DTEXF_LINEAR, D3DTEXF_POINT, D3DTEXF_NONE } = this.Engine
    const states = (DX8Wrapper._Get_D3D_Device8() as unknown as { tss: Uint32Array }).tss
    const [min, mag, mip] = [states[32 * stage + D3DTSS_MINFILTER]!, states[32 * stage + D3DTSS_MAGFILTER]!, states[32 * stage + D3DTSS_MIPFILTER]!]
    // NEAREST and LINEAR, and with _MIPMAP_NEAREST and _MIPMAP_LINEAR behind them
    return [(mip === D3DTEXF_NONE ? 0x2600 : mip === D3DTEXF_POINT ? 0x2700 : 0x2702) + (min >= D3DTEXF_LINEAR ? 1 : 0), mag >= D3DTEXF_LINEAR ? 0x2601 : 0x2600]
  }

  protected pack(layers: TextureClass[]): Skin | null {
    const { DX8Wrapper, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP, TextureLoader } = this.Engine
    const pictures = layers.map(texture => {
      if (!texture.Is_Initialized()) TextureLoader.Request_Foreground_Loading(texture)
      const plane = texture.Peek_D3D_Texture() as unknown as { ready(): WebGLTexture } | null
      return plane && this.textures.of(plane.ready())
    })
    const first = pictures[0]
    if (!first || pictures.some(picture => !picture || picture.internal !== first.internal || picture.levels.length !== first.levels.length)) return null
    layers[0]!.Get_Filter().Apply(0)
    const states = (DX8Wrapper._Get_D3D_Device8() as unknown as { tss: Uint32Array }).tss
    const [minFilter, magFilter] = this.filtersOf(0)
    const pieces = first.levels.flatMap((_, level) => pictures.map(picture => picture!.levels[level]!.bytes))
    const bytes = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0))
    pieces.reduce((at, piece) => (bytes.set(piece, at), at + piece.length), 0)
    return {
      width: first.width, height: first.height, levels: first.levels.length, layers: layers.length, internal: first.internal, format: first.levels[0]!.format, type: first.levels[0]!.type, bytes,
      minFilter, magFilter, wrapU: states[D3DTSS_ADDRESSU] === D3DTADDRESS_WRAP ? REPEAT : CLAMP, wrapV: states[D3DTSS_ADDRESSV] === D3DTADDRESS_WRAP ? REPEAT : CLAMP,
    }
  }

  private animation(known: Known, anim: HAnimClass | null): number {
    if (!anim || !known.tree) return 0
    const found = known.animations.get(anim)
    if (found !== undefined) return found
    const poses = this.posesOf(known.tree, anim)
    const number = this.sink.addAnimation(known.look, poses)
    known.animations.set(anim, number)
    return number
  }
  /** All bones of the tree in each frame. */
  protected posesOf(bones: HTreeClass, anim: HAnimClass): Float32Array {
    const tree = this.free(bones)
    const root = new this.Engine.Matrix3D(true)
    const frames = anim.Get_Num_Frames()
    const all: Float32Array[] = []
    for (let frame = 0; frame < frames; frame++) {
      if (anim instanceof this.Engine.HRawAnimClass) tree.Anim_Update_Without_Interpolation(root, anim, frame)
      else tree.Anim_Update(root, anim, frame)
      all.push(this.poses(tree))
    }
    const size = all[0]!.length
    const poses = new Float32Array(size * frames)
    all.forEach((pose, i) => poses.set(pose, i * size))
    return poses
  }

  framesOf(robj: RenderObjClass): number { return robj.Peek_Animation()?.Get_Num_Frames() ?? 1 }

  /** All that is seen of an object of the scene. Null for what is no model. */
  row(robj: RenderObjClass): UnitRow | null {
    const { Engine } = this
    const known = this.know(robj)
    if (!known) return null
    const { Row } = robj.Get_Transform()
    const scale = Math.hypot(Row[0]!, Row[4]!, Row[8]!) || 1
    const unscaled = new Engine.Matrix3D(true)
    for (let i = 0; i < 12; i++) unscaled.Row[i] = i % 4 === 3 ? 0 : Row[i]! / scale
    const { X, Y, Z, W } = Engine.Build_Quaternion(unscaled)
    const { CurMotionMode, ModeAnim } = robj as unknown as { CurMotionMode?: number; ModeAnim?: { Motion: HAnimClass | null } }
    const motion = CurMotionMode === Engine.Animatable3DObjClass_SINGLE_ANIM ? ModeAnim!.Motion : null
    const frame = motion ? (robj as unknown as { Compute_Current_Frame(): number }).Compute_Current_Frame() : 0
    const controls: UnitRow['controls'] = []
    const tree = this.trees(robj)
    // The original never asks whether the root is held.
    if (tree && known.isControlled) this.pivots(tree).forEach((pivot, bone) => { if (bone > 0 && pivot.IsCaptured) this.control(controls, bone, pivot.CapTransform) })
    let hidden = 0
    if (tree) {
      for (let i = 0; i < robj.Get_Num_Sub_Objects(); i++) {
        const part = robj.Get_Sub_Object(i)!
        if (!part.Is_Hidden()) continue
        if (i < MESHES_WITH_A_BIT) hidden |= 1 << i
      }
    }
    const treadOf = (number: number): number => {
      const data = number < 0 ? null : robj.Get_Sub_Object(number)?.Get_User_Data()
      return data instanceof Engine.RenderObjClass_Material_Override ? data.customUVOffset.X : 0
    }
    return {
      place: [Row[3]!, Row[7]!, Row[11]!], turn: [X, Y, Z, W], scale, look: known.look, animation: this.animation(known, motion), frame, hidden: hidden >>> 0,
      treads: [treadOf(known.treads[0]), treadOf(known.treads[1])], house: Math.max(0, this.palette.indexOf(robj.Get_ObjectColor() & 0xffffff)), controls,
    }
  }

  /** A bone is moved, then turned about z, y and x. Nearly always it is one of these. */
  private control(controls: UnitRow['controls'], bone: number, { Row }: Matrix3D): void {
    const add = (kind: number, amount: number): void => { if (Math.abs(amount) > 1e-6) controls.push({ bone, kind, amount }) }
    for (let axis = 0; axis < 3; axis++) add(MOVE + axis, Row[4 * axis + 3]!)
    add(TURN + 2, Math.atan2(Row[4]!, Row[0]!))
    add(TURN + 1, Math.asin(Math.max(-1, Math.min(1, -Row[8]!))))
    add(TURN, Math.atan2(Row[9]!, Row[10]!))
  }
}

/** Writes frames of src/format.rs. The rows have to come in the order of their slots. */
export class FrameWriter {
  private readonly HEAD = 8
  private units = 0
  private readonly controls: UnitRow['controls'] = []
  private f32 = new Float32Array(1 << 16)
  private u32 = new Uint32Array(this.f32.buffer)
  private i16 = new Int16Array(this.f32.buffer)

  begin(): void {
    this.units = 0
    this.controls.length = 0
  }
  unit(row: UnitRow, id: number, slot: number, { set = 0, marks = 1, opacity = 1, tint = [0, 0, 0], glow = 0 }: UnitLook = {}): void {
    const at = this.HEAD + this.units++ * UNIT_WORDS
    if (at + UNIT_WORDS > this.u32.length) {
      const more = new Float32Array(2 * this.f32.length)
      more.set(this.f32)
      this.f32 = more
      this.u32 = new Uint32Array(more.buffer)
      this.i16 = new Int16Array(more.buffer)
    }
    const { f32, u32, i16 } = this
    f32.set(row.place, at)
    f32[at + 3] = row.frame
    for (let i = 0; i < 4; i++) i16[2 * at + 8 + i] = Math.round(row.turn[i]! * 32767)
    u32[at + 6] = row.look | (row.animation << 16)
    u32[at + 7] = row.hidden
    for (let i = 0; i < 3; i++) i16[2 * at + 16 + i] = Math.round(tint[i]! * 8192)
    i16[2 * at + 19] = Math.round(opacity * 65535)
    for (let i = 0; i < 2; i++) i16[2 * at + 20 + i] = Math.round(row.treads[i]! * 65536)
    u32[at + 11] = (row.house | (set << 8) | (Math.round(glow * 255) << 16) | (marks << 24)) >>> 0
    u32[at + 12] = id
    u32[at + 13] = slot
    u32[at + 14] = ((this.controls.length << 8) | row.controls.length) >>> 0
    f32[at + 15] = row.scale
    this.controls.push(...row.controls)
  }
  end(frame: number): Uint32Array {
    const from = this.HEAD + this.units * UNIT_WORDS
    const block = new Uint32Array(from + 2 * this.controls.length)
    block.set(this.u32.subarray(0, from))
    block.set([0x64726101, frame, this.units, this.controls.length, 0, 0, 0, 0])
    const numbers = new Float32Array(block.buffer)
    this.controls.forEach(({ bone, kind, amount }, i) => {
      block[from + 2 * i] = bone | (kind << 16)
      numbers[from + 2 * i + 1] = amount
    })
    return block
  }
}
