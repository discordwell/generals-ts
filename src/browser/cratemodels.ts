// Models, their animations and their pictures, as the engine has them in its memory, in the form that the crate rust/draw takes. Each is written when something is seen that has it, and has a number from then on.

import {
  Crate, AABoxClass, type Animatable3DObjClass, Build_Quaternion, DX8Wrapper, D3DTADDRESS_WRAP, D3DTEXF_LINEAR, D3DTEXF_NONE, D3DTEXF_POINT, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTSS_MAGFILTER,
  D3DTSS_MINFILTER, D3DTSS_MIPFILTER, G, type HAnimClass, type HLodClass, HRawAnimClass, type HTreeClass, KindOfType, Matrix3D, ModelConditionFlagType, type MeshClass, type PivotClass, type RenderObjClass, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_AABOX, RenderObjClass_CLASSID_MESH,
  RenderObjClass_CLASSID_OBBOX, ShaderClass, ShadowType, SphereClass, type TextureClass, TextureMapperClass_MAPPER_ID_LINEAR_OFFSET, type ThingTemplate, TimeOfDay, type W3DAssetManager, Vector3, VertexMaterialClass, VertexMaterialClass_PresetType, WW3DAssetManager, toLower,
} from '../engine/all.ts'
import { asksOf } from '../formats/conditions.ts'
import type { OwnTread, Piece, Theirs } from '../formats/ownmodel.ts'
import { linesOfThing, type TraitLine } from '../formats/traitstable.ts'
import { FlagsType } from '../formats/w3d_file.ts'

/** Flags of a mesh: rust/draw/src/model.rs */
const SKIN = 1, SORT = 2, CASTS = 4, HOUSE_COLOUR = 8, TREAD_LEFT = 16, TREAD_RIGHT = 32
/** In the third word of a model: it lies on the ground as roads do, and what drives over it is drawn behind it (`Part::Laid` of scene.rs). */
const LAID = 4
/** What `writeMaterial` writes */
const MATERIAL_WORDS = 20
/** The sides of a box, whose corners stand in the order of the bits x, y, z, seen from outside */
const BOX = [0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5]
/** `ShaderClass`: what the second texture may do for the crate. Nothing, darken, or be added. */
const DETAILS = [0, 2, 4]
/** How a texture may lie on a mesh for the crate: as the file says, moving by itself, as what the surface mirrors, or with several pictures in it that take turns. */
const MAPPERS = [0, 1, 3, 9]
/** `Unit::hidden` */
const MESHES_WITH_A_BIT = 32
/** As many colours as the crate has room for: `HOUSES` of shader.rs */
export const HOUSES = 96

/** WebGL's numbers */
export const REPEAT = 0x2901, CLAMP = 0x812f, LINEAR = 0x2601

/** findTreads of w3dtankdraw.ts. A model is met before a tank has it, so nobody has said yet how far its tracks have gone. */
export const isTread = (mesh: Pick<MeshClass, 'Get_Name' | 'Get_Material_Info'>): boolean => {
  const material = /\.TREADS/i.test(mesh.Get_Name()) ? mesh.Get_Material_Info() : null
  return material !== null && Array.from({ length: material.Vertex_Material_Count() }, (_, i) => material.Peek_Vertex_Material(i).Peek_Mapper()).some(mapper => mapper?.Mapper_ID() === TextureMapperClass_MAPPER_ID_LINEAR_OFFSET)
}
/** Whether a module of such a thing moves the tracks of its model (updateTreadObjects). Wrecks of tanks have none, nor have the tanks of some scenes: their tracks run on by themselves, as the file of the model says. */
export function movesTracks(template: Pick<ThingTemplate, 'getDrawModuleInfo'> | null): boolean {
  const modules = template?.getDrawModuleInfo()
  return !modules || Array.from({ length: modules.getCount() }, (_, i) => modules.getNthData(i) as unknown as { m_treadAnimationRate?: number }).some(({ m_treadAnimationRate = 0 }) => m_treadAnimationRate !== 0)
}
/** What the textures of the game do by themselves: mapper.ts */
interface Moves {
  UVOffsetDeltaPerMS?: { X: number; Y: number }; CurrentUVOffset?: { X: number; Y: number }
  MSPerFrame?: number; OOGridWidth?: number; CurrentFrame?: number; Remainder?: number
  LastUsedSyncTime?: number
}
/** How a texture moves, and where it stands at the time 0 or when its first picture comes. It runs since the game has made the model, and not since the clock has. */
export function motionOf(mapper: object | null): { way: [number, number]; start: [number, number] } {
  const { UVOffsetDeltaPerMS: speed, CurrentUVOffset: at, MSPerFrame: each = 0, OOGridWidth = 1, CurrentFrame = 0, Remainder = 0, LastUsedSyncTime: then = 0 } = (mapper ?? {}) as Moves
  if (speed && at) return { way: [speed.X, speed.Y], start: [(at.X - speed.X * then) % 1, (at.Y - speed.Y * then) % 1] }
  const across = 1 / OOGridWidth
  return each ? { way: [each, across], start: [(then - Remainder - CurrentFrame * each) % (each * across * across), 0] } : { way: [0, 0], start: [0, 0] }
}
/** Behind the name of the model, or alone */
const HOUSECOLOR = /^([^.]*\.)?HOUSECOLOR/i
const ball = new SphereClass()

export class Words {
  private u32 = new Uint32Array(1 << 10)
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
  /** What was in it is not wanted any more, and its room is used again. */
  again(): this {
    this.length = 0
    return this
  }
}

/** What the crate knows of a model. */
export interface Known {
  /** Who knows it: after the card was lost all begins anew. */
  by: CrateModels
  /** Null: something of it the crate cannot draw. */
  look: number | null
  tree: HTreeClass | null
  animations: Map<HAnimClass, number>
  /** Its bones do not all go where the animation has them. */
  isControlled: boolean
  /** The meshes that are its tracks, or -1 */
  treads: [number, number]
  /** Its meshes, and all bits of `Unit::hidden` of those that belong to another level of detail, for each level */
  parts: number
  others: number[]
  /** One of our own men may stand in its place, who wants to know what he does: RowWriter.add. */
  isMan: boolean
  /** What traits of our model in its place wait for, and its row answers: `Unit::answers` */
  asks: ReturnType<typeof asksOf>
}

export interface Sink {
  /** The numbers are those of the crate: one model after the other, and one animation of a model after the other. */
  addModel(words: Uint32Array): number
  /** Behind the poses stands 1 if the original shows only whole frames of it. */
  addAnimation(model: number, poses: Float32Array): number
  /** It copies the poses at once, so the next ones may have the same room. */
  readonly copiesPoses?: true
  /** The pictures of all layers, with WebGL's filters for smaller and for larger ones, and what is beyond the edges. False if they cannot be the layers of one. `isBody`: whoever lives wears it. */
  addSkin(number: number, layers: TextureClass[], filters: readonly number[], isBody: boolean): boolean
  /** For this model there is one of our own at this address. */
  addOwn?(model: number, own: OwnAddress, theirs: Theirs): void
}

/** Where a model of our own lies, the movements of our men, if it is one, and what it presses into the ground: docs/own-models.md. `isAlways`: out of a pack, and seen with the original's graphics too. `pictures`: the addresses of those that lie beside it, by
 * the names that it has for them. `isTree`: only those that are drawn all of a kind in one call have it (trees.ts). `traits`: what the table of traits says of it (models/traits.json5), and `thing` the name of the thing, if that asks for it. `until`: those of the thing when it is less hurt (`lessHurt`), which stand there until this one has come */
export interface OwnAddress { address: string; men: string | null; treads: readonly OwnTread[]; isAlways?: boolean; isTree?: boolean; pictures?: Readonly<Record<string, string>>; traits?: readonly TraitLine[]; thing?: string; until?: readonly OwnAddress[] }
/** The models of the pack that is played, by the names of the things that have them: src/packs/looks.ts */
export const ofPack = new Map<string, OwnAddress>()
/** A tree of ours stands where trees.ts has them; in the first game they are things like all others, and stay the game's. One of our men chooses his movement by what his thing does. Who is a part of another thing, as the rider of a bike, would run on it: he has a file of his own (`RIDER`), or stays the game's. */
export const fits = (own: OwnAddress | undefined, template: Pick<ThingTemplate, 'isKindOf'> | null): own is OwnAddress => own !== undefined && !own.isTree && (own.men === null || template?.isKindOf(KindOfType.KINDOF_INFANTRY) === true)

/** Behind the name of a model: the file that says so stands in its place where it is a part of another thing, and moves as the game's does. */
export const RIDER = ' rider'
/** The file of ours for a thing that shows this model of the game's. */
export function ownFor(ours: ReadonlyMap<string, OwnAddress>, name: string, template: Pick<ThingTemplate, 'isKindOf' | 'getName'> | null): OwnAddress | undefined {
  const named = (template && ofPack.get(template.getName())) ?? ours.get(name)
  if (fits(named, template)) return named
  return template && !template.isKindOf(KindOfType.KINDOF_INFANTRY) ? ours.get(name + RIDER) : undefined
}

const HURT = [ModelConditionFlagType.MODELCONDITION_DAMAGED, ModelConditionFlagType.MODELCONDITION_REALLY_DAMAGED]
/** The models that such a thing has in the place of this one while it is less hurt, the nearest first. All else is the same: hour, weather, upgrades. What is a heap already has none: a house that has fallen would stand there whole. */
export function lessHurt(template: Pick<ThingTemplate, 'getDrawModuleInfo'> | null, name: string): string[] {
  const modules = template?.getDrawModuleInfo(), found = new Set<string>()
  for (let i = 0; modules && i < modules.getCount(); i++) {
    const data = modules.getNthData(i)!.getAsW3DModelDrawModuleData()
    for (const state of data?.m_conditionStates ?? []) if (toLower(state.m_modelName) === name) for (const flags of state.m_conditionsYesVec) {
      for (let step = HURT.findLastIndex(flag => flags.test(flag)); step >= 0; step--) {
        const less = flags.clone()
        less.set(ModelConditionFlagType.MODELCONDITION_RUBBLE, false)
        HURT.forEach((flag, at) => less.set(flag, at === step - 1))
        found.add(toLower(data!.findBestInfo(less)?.m_modelName ?? ''))
      }
    }
  }
  found.delete(name)
  return [...found]
}

const hasKinds = ({ traits }: OwnAddress): boolean => traits?.some(({ kind }) => kind !== '') === true

export class CrateModels {
  private readonly known = new Map<string, Known>()
  private readonly skins = new Map<string, number>()
  /** For one model at a time: a game gets to know a thousand. */
  private readonly words = new Words()
  private readonly sink: Sink
  /** The addresses of our own models by the names of the game's: docs/own-models.md */
  private readonly ours: ReadonlyMap<string, OwnAddress>
  /** The colours of the players; the first one stands for none. */
  readonly palette: number[]

  constructor(palette: readonly number[], sink: Sink, ours: ReadonlyMap<string, OwnAddress> = new Map()) {
    this.ours = ours
    this.palette = [0, ...palette.map(colour => colour & 0xffffff)]
    this.sink = sink
  }

  private readonly expected = new Set<OwnAddress>()
  /** Our own files for these models of the game's, each once. */
  filesAhead(names: Iterable<string>): { address: string; pictures?: OwnAddress['pictures'] }[] {
    const files = []
    for (const name of names) {
      const own = this.ours.get(toLower(name))
      if (!own || this.expected.has(own)) continue
      this.expected.add(own)
      files.push({ address: own.address, pictures: own.pictures })
    }
    return files
  }

  private trees(robj: RenderObjClass): HTreeClass | null { return (robj as Animatable3DObjClass).Get_HTree?.() ?? null }

  /** What the crate knows of such an object. It gets to know it now if it has never seen one. */
  know(robj: RenderObjClass, template: ThingTemplate | null, isHeld?: boolean): Known {
    const kept = robj.Crate_Model as Known | null, last = kept?.by === this ? kept : null
    const tree = last?.tree === null ? null : this.trees(robj)
    if (last && (last.isControlled || !tree?.Is_Held) && last.parts === robj.Get_Num_Sub_Objects()) return last
    // The colour of its player makes no other model, but its size does, and the engine calls all sizes by one name. A dark spot below it is a matter of what it belongs to.
    const spot = template?.getShadowType() === ShadowType.SHADOW_DECAL ? [template.getShadowTextureName(), template.getShadowSizeX(), template.getShadowSizeY(), template.getShadowOffsetX(), template.getShadowOffsetY()] : ''
    const runsOn = this.partsOf(robj).some(part => part.Class_ID() === RenderObjClass_CLASSID_MESH && isTread(part as MeshClass)) && !movesTracks(template)
    const name = `${robj.Get_Name()} ${this.sizeOf(robj, tree)} ${robj.Get_Num_Sub_Objects()} ${spot}${runsOn ? ' runs on' : ''}${template && ofPack.get(template.getName())?.address || ''}${this.kindOf(robj, template)}`, held = `${name} held`
    // One whose bones can be held does for one that nobody holds yet.
    const isControlled = tree !== null && ((isHeld ?? tree.Is_Held) || this.known.has(held)), key = isControlled ? held : name
    let known = this.known.get(key)
    if (!known) this.known.set(key, (known = this.meet(robj, tree, isControlled, template)))
    robj.Crate_Model = known
    return known
  }
  /** One model of the game may stand for several things, and the table of traits may say that they do not look alike: then it is a model for each. */
  private kindOf(robj: RenderObjClass, template: ThingTemplate | null): string {
    const lines = ownFor(this.ours, robj.Get_Name().toLowerCase(), template)?.traits
    return template && lines?.some(({ kind }) => kind !== '') ? linesOfThing(lines, template.getName()).map(({ name }) => ` is ${name}`).join('') : ''
  }
  private sizeOf(robj: RenderObjClass, tree: HTreeClass | null): number {
    if (tree) return (tree as unknown as { ScaleFactor: number }).ScaleFactor
    if (robj.Class_ID() === RenderObjClass_CLASSID_MESH) (robj as MeshClass).Peek_Model().Get_Bounding_Sphere(ball)
    return ball.Radius
  }
  private meet(robj: RenderObjClass, tree: HTreeClass | null, isControlled: boolean, template: ThingTemplate | null): Known {
    const known: Known = { by: this, look: null, tree, animations: new Map(), isControlled, treads: [-1, -1], parts: robj.Get_Num_Sub_Objects(), others: [], isMan: false, asks: [] }
    const why = this.whyNot(robj)
    if (why !== null) {
      this.unknown.set(why, (this.unknown.get(why) ?? 0) + 1)
      return known
    }
    if (robj.Class_ID() === RenderObjClass_CLASSID_HLOD && robj.Get_LOD_Count() > 1) {
      const hlod = robj as HLodClass
      let before = 0
      const bits = Array.from({ length: robj.Get_LOD_Count() }, (_, lod) => {
        const count = hlod.Get_Lod_Model_Count(lod), from = before
        before += count
        return (2 ** Math.min(before, MESHES_WITH_A_BIT) - 2 ** Math.min(from, MESHES_WITH_A_BIT)) >>> 0
      })
      known.others = bits.map(own => bits.reduce((all, one) => all | (one === own ? 0 : one), 0) >>> 0)
    }
    const words = this.words.again(), own = ownFor(this.ours, robj.Get_Name().toLowerCase(), template)
    if (this.writeModel(words, robj, tree, isControlled, template, known.treads, own !== undefined)) known.look = this.sink.addModel(words.take())
    if (known.look === null) this.drawn.set(robj.Get_Name(), false)
    if (own !== undefined && known.look !== null) {
      known.isMan = own.men !== null
      known.asks = asksOf(own.traits ?? [])
      const until = known.isMan ? [] : lessHurt(template, robj.Get_Name().toLowerCase()).map(name => ownFor(this.ours, name, template)).filter((one): one is OwnAddress => one !== undefined && one.men === null && one.address !== own.address)
      this.sink.addOwn?.(known.look, { ...own, ...([own, ...until].some(hasKinds) && { thing: template?.getName() ?? '' }), ...(until.length > 0 && { until }) }, this.theirs(robj, tree))
    }
    return known
  }
  private readonly bridges = new Map<string, number | null>()
  /**
   * A bridge that the map lays like a road, out of these pieces: `W3DBridge`. Null if there is none of ours under one of these names, or what it is for the crate: a box around all of it, whose eight corners these are, that nobody sees. What the game has in
   * its place stays on the tape.
   */
  bridge(names: readonly string[], corners: Float32Array, pieces: readonly Piece[]): number | null {
    const own = names.map(name => this.ours.get(name)).find(own => own !== undefined)
    if (!own || !this.sink.addOwn) return null
    const key = `${own.address} ${JSON.stringify(pieces)}`
    let known = this.bridges.get(key)
    if (known !== undefined) return known
    const words = this.words.again(), places = corners.length / 3, sides = BOX.length / 3
    words.words(1, 0xffffffff, LAID)
    words.words(0, 0, 0, 0, 0)
    words.numbers([0, 0, 0, 1, 0, 0, 0, 1])
    words.words(1, 0, CASTS, 0, places, sides, 1)
    words.numbers(corners)
    words.numbers(new Float32Array(3 * places).fill(1))
    words.list(BOX)
    words.numbers(new Float32Array(4 * places))
    words.words(1)
    words.list(new Uint32Array(MATERIAL_WORDS + places)) // Black, and all of it has that one.
    words.list(new Uint32Array(places).fill(0xffffffff))
    words.words(1, (ShaderClass._PresetOpaqueSolidShader as unknown as { ShaderBits: number }).ShaderBits, 0, 0)
    words.list(new Uint32Array(sides))
    this.bridges.set(key, (known = this.sink.addModel(words.take())))
    this.sink.addOwn(known, own, { scale: 1, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }], parts: [{ name: 'BOX', bone: 0, isSkin: false, isSeen: true, isSolid: true, size: places }], pieces })
    return known
  }
  /** On what a model of our own has to fit. */
  private theirs(robj: RenderObjClass, tree: HTreeClass | null): Theirs {
    const free = tree && this.free(tree)
    free?.Base_Update(new Matrix3D(true))
    return {
      scale: tree ? this.sizeOf(robj, tree) : 1,
      bones: free
        ? this.pivots(free).map(({ Name, Transform }) => {
            const { X, Y, Z, W } = Build_Quaternion(Transform), { Row } = Transform
            return { name: Name, place: [Row[3]!, Row[7]!, Row[11]!], turn: [X, Y, Z, W] }
          })
        : [{ name: 'ROOTTRANSFORM', place: [0, 0, 0], turn: [0, 0, 0, 1] }],
      parts: this.partsOf(robj).map(part => {
        const isSeen = part.Class_ID() === RenderObjClass_CLASSID_MESH, name = part.Get_Name(), mesh = part as MeshClass
        return { name: name.slice(name.indexOf('.') + 1), bone: part === robj ? 0 : (robj as HLodClass).Get_Sub_Object_Bone_Index(part), isSkin: isSeen && (part as MeshClass).Peek_Model().Get_Flag(FlagsType.SKIN) !== 0, isSeen, isSolid: isSeen && !mesh.Is_Alpha() && !mesh.Is_Translucent() && !mesh.Is_Additive(), size: isSeen ? (part as MeshClass).Peek_Model().Get_Vertex_Count() : 0 }
      }),
    }
  }
  private readonly drawn = new Map<string, boolean>()
  /** Whether it can be drawn, before the crate has heard of it. */
  canDraw(robj: RenderObjClass): boolean {
    const name = robj.Get_Name()
    let can = this.drawn.get(name)
    if (can === undefined) this.drawn.set(name, (can = this.whyNot(robj) === null))
    return can
  }
  /** For whoever looks what is missing: how many models the crate does not draw, by the reason. */
  readonly unknown = new Map<string, number>()

  private partsOf(robj: RenderObjClass): RenderObjClass[] { return robj.Class_ID() === RenderObjClass_CLASSID_MESH ? [robj] : Array.from({ length: robj.Get_Num_Sub_Objects() }, (_, i) => robj.Get_Sub_Object(i)!) }
  private whyNot(robj: RenderObjClass): string | null {
    if (robj.Class_ID() !== RenderObjClass_CLASSID_MESH && robj.Class_ID() !== RenderObjClass_CLASSID_HLOD) return `class ${robj.Class_ID()}`
    for (const part of this.partsOf(robj)) {
      if (part.Class_ID() === RenderObjClass_CLASSID_OBBOX || part.Class_ID() === RenderObjClass_CLASSID_AABOX) continue // Nobody draws them.
      if (part.Class_ID() !== RenderObjClass_CLASSID_MESH) return `a part of class ${part.Class_ID()}`
      const model = (part as MeshClass).Peek_Model()
      if (model.Get_Flag(FlagsType.ALIGNED | FlagsType.ORIENTED)) return 'turns towards the camera'
      for (let pass = 0; pass < model.Get_Pass_Count(); pass++) {
        const details = new Set(Array.from({ length: model.Has_Shader_Array(pass) ? model.Get_Polygon_Count() : 1 }, (_, t) => model.Get_Shader(t, pass).Get_Post_Detail_Color_Func()))
        for (const detail of details) if (!DETAILS.includes(detail)) return `detail ${detail}`
        for (const material of new Set(Array.from({ length: model.Get_Vertex_Count() }, (_, v) => model.Peek_Material(v, pass)))) {
          for (let stage = 0; stage < 2; stage++) {
            const mapper = material?.Peek_Mapper(stage)?.Mapper_ID() ?? 0
            if (!MAPPERS.includes(mapper)) return `mapper ${mapper}`
          }
        }
      }
    }
    return null
  }

  pivots(tree: HTreeClass) { return (tree as unknown as { Pivot: PivotClass[] }).Pivot }

  /** Turn, place and whether it is seen, of each bone of this tree. */
  protected poses(tree: HTreeClass, poses = new Float32Array(8 * this.pivots(tree).length), from = 0): Float32Array {
    this.pivots(tree).forEach(({ Transform, IsVisible }, i) => {
      const { X, Y, Z, W } = Build_Quaternion(Transform)
      poses.set([X, Y, Z, W, Transform.Row[3]!, Transform.Row[7]!, Transform.Row[11]!, IsVisible ? 1 : 0], from + 8 * i)
    })
    return poses
  }
  private free(tree: HTreeClass): HTreeClass {
    const copy = tree.clone()
    for (const pivot of this.pivots(copy)) pivot.IsCaptured = false
    copy.Held_Bones = []
    return copy
  }

  /** The words of a model for ModelParts::read. */
  protected wordsOf(robj: RenderObjClass): Uint32Array {
    const words = new Words()
    this.writeModel(words, robj, this.trees(robj), false, null, [-1, -1])
    return words.take()
  }
  /** False if one of its pictures cannot go to the crate. */
  private writeModel(words: Words, robj: RenderObjClass, tree: HTreeClass | null, isControlled: boolean, template: ThingTemplate | null, treads: [number, number], hasOwn = false): boolean {
    this.isWhole = true
    if (tree) {
      const free = this.free(tree)
      free.Base_Update(new Matrix3D(true))
      const pivots = this.pivots(free)
      words.words(pivots.length, ...pivots.map(pivot => pivot.Parent?.Index ?? 0xffffffff), (isControlled ? 1 : 0) | (hasOwn ? 2 : 0))
      this.writeSpot(words, robj, template)
      words.numbers(this.poses(free))
    } else {
      words.words(1, 0xffffffff, 0)
      this.writeSpot(words, robj, template)
      words.numbers([0, 0, 0, 1, 0, 0, 0, 1])
    }
    const parts = this.partsOf(robj)
    // The colour of a player has gone into the materials of HOUSECOLOR meshes. The crate has it from the row, and for whoever has no player it wants what the file says.
    const isColoured = parts.some(part => HOUSECOLOR.test(part.Get_Name())), plain = isColoured ? WW3DAssetManager.Get_Instance()!.Create_Render_Obj(robj.Get_Name()) : null
    const plainParts = plain && this.partsOf(plain)
    words.words(parts.length)
    parts.forEach((part, number) => {
      if (part.Class_ID() !== RenderObjClass_CLASSID_MESH) return words.words(0, 0, 0, 0, 0, 0) // It has no triangles.
      this.writeMesh(words, part as MeshClass, part === robj ? 0 : (robj as HLodClass).Get_Sub_Object_Bone_Index(part), number, treads, (plainParts?.[number] ?? part) as MeshClass, template)
    })
    return this.isWhole
  }
  private isWhole = true

  /** The dark spot below a soldier: createDecalShadow of w3dprojectedshadow.ts. */
  private writeSpot(words: Words, robj: RenderObjClass, template: ThingTemplate | null): void {
    if (template?.getShadowType() !== ShadowType.SHADOW_DECAL) return words.words(0, 0, 0, 0, 0)
    const box = new AABoxClass(undefined, new Vector3(10, 10, 0))
    robj.Get_Obj_Space_Bounding_Box(box)
    words.words(this.skin(WW3DAssetManager.Get_Instance()!.Get_Texture(template.getShadowTextureName().length <= 1 ? 'shadow.tga' : `${template.getShadowTextureName()}.tga`), [LINEAR, LINEAR, CLAMP, CLAMP]))
    words.numbers([template.getShadowSizeX() || 2 * box.Extent.X, template.getShadowSizeY() || 2 * box.Extent.Y, template.getShadowOffsetX(), template.getShadowOffsetY()])
  }

  private writeMesh(words: Words, mesh: MeshClass, bone: number, number: number, treads: [number, number], plain: MeshClass, template: ThingTemplate | null): void {
    const isSoldier = template?.getShadowType() === ShadowType.SHADOW_DECAL
    const model = mesh.Peek_Model(), plainModel = plain.Peek_Model()
    const vertices = model.Get_Vertex_Count()
    const triangles = model.Get_Polygon_Count()
    const passes = Math.min(model.Get_Pass_Count(), 4)
    const isSkin = model.Get_Flag(FlagsType.SKIN) !== 0 && model.VertexBoneLink !== null
    const name = mesh.Get_Name()
    const own = name.slice(name.indexOf('.') + 1)
    const casts = !(mesh.Is_Alpha() || mesh.Is_Translucent()) || model.Get_Flag(FlagsType.CAST_SHADOW) !== 0
    let flags = (isSkin ? SKIN : 0) | (model.Get_Flag(FlagsType.SORT) ? SORT : 0) | (casts ? CASTS : 0) | (HOUSECOLOR.test(name) ? HOUSE_COLOUR : 0)
    if (isTread(mesh) && movesTracks(template)) {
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
        const material = plainModel.Peek_Material(v, pass) ?? VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_NODIFFUSE)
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
        const [texture, detail] = [model.Peek_Texture(t, pass, 0), model.Peek_Texture(t, pass, 1)].map(texture => this.skin(texture, undefined, isSkin || isSoldier)) as [number, number]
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
    const mappers = [material.Peek_Mapper(0), material.Peek_Mapper(1)]
    words.words(material.Get_Lighting() ? 1 : 0, inside.DiffuseColorSource, inside.AmbientColorSource, inside.EmissiveColorSource, ...mappers.map(mapper => mapper?.Mapper_ID() ?? 0))
    const motions = mappers.map(mapper => motionOf(mapper as object | null))
    for (const { way } of motions) words.numbers(way)
    for (const { start } of motions) words.numbers(start)
  }

  /**
   * The number of a texture. One that takes the colour of a player goes to the crate without any, and the card puts it in. What hangs on several bones is alive, and so is whoever has a dark spot below him in place of a shadow.
   */
  protected skin(texture: TextureClass | null, filters?: readonly number[], isBody = false): number {
    if (!texture) return 0
    const name = texture.Get_Texture_Name().replace(/^#-?\d+#/, '').toLowerCase()
    const known = this.skins.get(name)
    if (known !== undefined) return known
    const plain = texture.Get_Texture_Name() === name ? texture : WW3DAssetManager.Get_Instance()!.Get_Texture(name)!
    const number = this.addSkin(this.layersOf(plain, name), filters ?? this.filtersOf(plain), isBody)
    this.skins.set(name, number)
    return number
  }
  /** The number of a texture that has no name, or 0 if the crate cannot have it. */
  addSkin(layers: TextureClass[], filters: readonly number[], isBody = false, number = this.lastSkin + 1): number {
    if (!this.sink.addSkin(number, layers, filters, isBody)) {
      this.isWhole = false
      return 0
    }
    if (number === this.lastSkin + 1) this.lastSkin = number
    return number
  }
  private lastSkin = 0

  /** `PAINTED` of rust/draw/src/store.rs, if it takes a colour */
  protected layersOf(plain: TextureClass, name: string): TextureClass[] { return name.startsWith('zhc') ? (WW3DAssetManager.Get_Instance() as W3DAssetManager).Colour_Layers(plain) : [plain] }

  /**
   * The place of a colour in the palette. With the first thing that has a new one the colours of all players of this game come too. When there is no room those of the games before go, and what is no player's gets none.
   */
  house(colour: number): number {
    colour &= 0xffffff
    const known = this.palette.indexOf(colour)
    if (known >= 0) return known
    const isNight = G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT
    const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).map(player => (isNight ? player.getPlayerNightColor() : player.getPlayerColor()) & 0xffffff)
    const wanted = new Set([...this.palette, ...players, colour])
    if (wanted.size > HOUSES) {
      wanted.clear()
      for (const one of [0, ...players, colour]) if (wanted.size < HOUSES) wanted.add(one)
      if ([...wanted].every(one => this.palette.includes(one))) return 0
      this.palette.length = 0
      Crate.lender?.endAll() // Their rows have the old places.
    }
    for (const one of wanted) if (!this.palette.includes(one)) this.palette.push(one)
    return Math.max(0, this.palette.indexOf(colour))
  }

  /** What the engine sets for a texture: WebGL's filters for smaller and for larger ones, and what is beyond the edges. */
  protected filtersOf(texture: TextureClass): number[] {
    texture.Get_Filter().Apply(0)
    const states = (DX8Wrapper._Get_D3D_Device8() as unknown as { tss: Uint32Array }).tss
    return [...filtersNow(0), states[D3DTSS_ADDRESSU] === D3DTADDRESS_WRAP ? REPEAT : CLAMP, states[D3DTSS_ADDRESSV] === D3DTADDRESS_WRAP ? REPEAT : CLAMP]
  }

  /** The number of an animation of a model, 0 for none. */
  animation(known: Known, anim: HAnimClass | null): number {
    if (!anim || !known.tree) return 0
    const found = known.animations.get(anim)
    if (found !== undefined) return found
    const count = 8 * this.pivots(known.tree).length * anim.Get_Num_Frames()
    if (this.sink.copiesPoses && this.room.length <= count) this.room = new Float32Array(Math.max(count + 1, 2 * this.room.length))
    const words = this.sink.copiesPoses ? this.room.subarray(0, count + 1) : new Float32Array(count + 1)
    this.posesOf(known.tree, anim, words)
    words[count] = anim instanceof HRawAnimClass ? 1 : 0
    const number = this.sink.addAnimation(known.look!, words)
    known.animations.set(anim, number)
    return number
  }
  private room = new Float32Array(0)
  /** All bones of the tree in each frame */
  protected posesOf(bones: HTreeClass, anim: HAnimClass, poses?: Float32Array): Float32Array {
    const tree = this.free(bones)
    const root = new Matrix3D(true)
    const frames = anim.Get_Num_Frames(), size = 8 * this.pivots(tree).length
    poses ??= new Float32Array(size * frames)
    for (let frame = 0; frame < frames; frame++) {
      if (anim instanceof HRawAnimClass) tree.Anim_Update_Without_Interpolation(root, anim, frame)
      else tree.Anim_Update(root, anim, frame)
      this.poses(tree, poses, size * frame)
    }
    return poses
  }
}

/** What the engine has set last for this stage. */
export function filtersNow(stage: number): [number, number] {
  const states = (DX8Wrapper._Get_D3D_Device8() as unknown as { tss: Uint32Array }).tss
  const [min, mag, mip] = [states[32 * stage + D3DTSS_MINFILTER]!, states[32 * stage + D3DTSS_MAGFILTER]!, states[32 * stage + D3DTSS_MIPFILTER]!]
  // NEAREST and LINEAR, and with _MIPMAP_NEAREST and _MIPMAP_LINEAR behind them
  return [(mip === D3DTEXF_NONE ? 0x2600 : mip === D3DTEXF_POINT ? 0x2700 : 0x2702) + (min >= D3DTEXF_LINEAR ? 1 : 0), mag >= D3DTEXF_LINEAR ? 0x2601 : 0x2600]
}
