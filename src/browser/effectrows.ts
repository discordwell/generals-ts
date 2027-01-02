// What burns, smokes, sparks and shines in this frame, as rows for the crate rust/draw (rust/draw/src/effects.rs), which draws it in the place of W3DParticleSystemManager, W3DSmudgeManager and SegLineRendererClass.

import {
  type AABoxClass, BESIDE, G, GameClientRandomValueReal, Line3DClass, type Particle, type ParticleSystem, ParticlePriorityType, ParticleRows, ParticleSystemInfo_ParticleShaderType, ParticleSystemInfo_ParticleType, type RenderObjClass, type SegmentedLineClass, ShaderClass_DepthCompareType, ShaderClass_DstBlendFuncType,
  ShaderClass_SrcBlendFuncType, type SnowManager, SurfaceClass_SurfaceDescription, type ShaderClass, type TextureClass, TextureLoader, Vector3, W3DDisplay, WW3D,
} from '../engine/all.ts'

const MAGIC = 0x62757202
/** Words of a Puff and of a Joint, and of a Born with its row of ParticleRows */
const ROW = 13, BORN_HEAD = 16
const BORN = BORN_HEAD + ParticleRows.ROW
const NEVER = 0xffffffff
const { ADDITIVE, ALPHA, ALPHA_TEST, MULTIPLY } = ParticleSystemInfo_ParticleShaderType
const HEAT = 5
// Marks of a Puff
const FLAT = 1, DEEP = 2, SIGN = 8, MEANT = 16
/** Mark of a Born that is a point of a band */
const BAND = 4
// Marks of a Joint
const BEGINS = 1, BOX = 2
/** Of a system, as in w3dparticlesys.ts */
const MOST_PARTICLES = 512
/** A line that goes farther in one frame was put there and did not move. A tracer flies. */
const LEAP = 400
/** An angle as `Puff` of effects.rs has it: 256 for each of the 255 steps that the original has for a whole circle, and below 0 a step more, since it cuts off towards 0 */
const STEP = 256
const TURN = (255 * STEP) / (2 * Math.PI)
const turnOf = (angle: number): number => angle * TURN + (angle < 0 ? STEP : 0)
/** What turns by itself or flies does it for so many frames at most, if more ran between two pictures. */
const MOST_FRAMES = 4
const NOTHING = new Float32Array(0)
const FIRST_ROOM = 1 << 14

const channel = (value: number): number => (value > 0 ? (value < 1 ? value * 255 : 255) : 0)
const colourOf = (red: number, green: number, blue: number, alpha: number): number => (channel(red) | (channel(green) << 8) | (channel(blue) << 16) | (channel(alpha) << 24)) >>> 0
/** The colour of a particle now, and what it was when it was handed over last */
function coloursOf(p: Particle, way: number, to: Uint32Array, now: number, before: number): void {
  const { f32, ALPHA, COLOR } = ParticleRows, row = p.m_row
  to[now] = colourOf(f32[row + COLOR]!, f32[row + COLOR + 1]!, f32[row + COLOR + 2]!, f32[row + ALPHA]!)
  // As `Particle::unseen` of particle.rs has it
  to[before] = p.m_shownColor >= 0 ? p.m_shownColor : p.m_shownColor === ParticleRows.MOVED_ELSEWHERE || way === MULTIPLY ? to[now] : way === ADDITIVE ? to[now] & 0xff000000 : to[now] & 0xffffff
  p.m_shownColor = to[now]
}

/** What the game never leaves out, however much burns, is a sign for the player: the glint of a mine, above all. And what lies over a place, as poison and the smoke of a beacon do, tells him something by its colour. */
const signOf = (system: ParticleSystem): number => (system.getPriority() === ParticlePriorityType.ALWAYS_RENDER ? SIGN : system.getPriority() === ParticlePriorityType.AREA_EFFECT ? MEANT : 0)

/** A list of rows of so many words each. */
class Rows {
  private readonly size: number
  u32 = new Uint32Array(FIRST_ROOM)
  f32 = new Float32Array(this.u32.buffer)
  count = 0
  constructor(size: number) { this.size = size }
  /** Room for so many more. The place of the first word. */
  room(rows: number): number {
    const at = this.count * this.size
    this.count += rows
    if (this.count * this.size > this.u32.length) {
      const more = new Uint32Array(2 * this.count * this.size)
      more.set(this.u32)
      this.u32 = more
      this.f32 = new Float32Array(more.buffer)
    }
    return at
  }
  get used(): Uint32Array { return this.u32.subarray(0, this.count * this.size) }
}

function isIn({ Center, Extent }: AABoxClass, row: number, beside: number): boolean {
  const { f32, POS, SIZE } = ParticleRows, reach = f32[row + SIZE]! + beside
  return Math.abs(f32[row + POS]! - Center.X) <= Extent.X + reach && Math.abs(f32[row + POS + 1]! - Center.Y) <= Extent.Y + reach && Math.abs(f32[row + POS + 2]! - Center.Z) <= Extent.Z + reach
}

/** How far hot air takes what one sees, another way in each frame, as W3DParticleSystemManager.addSmudges asks chance for it. The original has two numbers and uses one. */
let trembled = 0
function tremble(): number {
  if (WW3D.Get_Frame_Time() === 0) return trembled
  GameClientRandomValueReal(Math.fround(-0.03), Math.fround(0.03))
  return (trembled = GameClientRandomValueReal(Math.fround(-0.06), Math.fround(0.06)))
}

const place = new Vector3()
/** Of a tracer, which lies along its first axis */
const ends = new Float32Array(6)
const size = new SurfaceClass_SurfaceDescription()
/** Of the skins of the crate those from here on are pictures of effects. */
const FIRST_SKIN = 1 << 30
/** The number in `Picture` of effects.rs of such a skin */
export const pictureOf = (skin: number): number => skin - FIRST_SKIN

export class EffectRows {
  /** Particles that are moved here. All others go to the crate once, when they are born, and it moves them until they die. */
  private readonly puffs = new Rows(ROW)
  private readonly joints = new Rows(ROW)
  private readonly born = new Rows(BORN)
  /** The crate has moved its particles so often as the engine had when it was told last. */
  private updates = 0
  private hasTakenBack = false
  /** Middle and extent of what is in sight */
  private readonly box = new Float32Array(6)
  private snows = new Float32Array(0)
  private snowTime = 0
  private readonly pictures = new Map<string, number>()
  /** Of those that the crate does not know yet: number, skin, size and levels */
  private newPictures: number[] = []
  /** Puts a texture among the crate's skins, as a flat one. */
  private readonly addSkin: (number: number, texture: TextureClass) => void
  private readonly before = new WeakMap<RenderObjClass, { serial: number; places: Float32Array; width: number; colour: number }>()
  /** How often all was handed over, the frame of the logic in the last one, and so many ran since the one before */
  private serial = 0
  private frame = 0
  private frames = 0

  constructor(addSkin: (number: number, texture: TextureClass) => void) { this.addSkin = addSkin }

  begin(): void {
    const frame = G.TheGameLogic!.getFrame()
    this.frames = Math.min(Math.max(frame - this.frame, 0), MOST_FRAMES)
    this.frame = frame
    this.serial++
    this.puffs.count = this.joints.count = this.born.count = 0
    this.snows = NOTHING
  }
  /** The parts of the block. */
  end(): Uint32Array[] {
    const pictures = this.newPictures, manager = G.TheParticleSystemManager!, gone = manager.m_goneAway
    this.newPictures = []
    manager.m_goneAway = []
    const head = new Uint32Array([MAGIC, this.frame, this.puffs.count, this.joints.count, pictures.length / 4, this.snows.length > 0 ? 1 : 0, this.born.count, gone.length, manager.m_updates - this.updates, 0, 0, 0, 0, 0, 0, 0, ...pictures])
    new Float32Array(head.buffer).set(this.box, 9)
    this.updates = manager.m_updates
    return [head, this.puffs.used, this.joints.used, new Uint32Array(this.snows.buffer), this.born.used, new Uint32Array(gone.sort((a, b) => a - b))]
  }
  get isEmpty(): boolean { return this.puffs.count + this.joints.count + this.snows.length + G.TheParticleSystemManager!.m_awayCount === 0 }

  private picture(name: string, texture: TextureClass | null): number {
    let number = this.pictures.get(name)
    if (number !== undefined) return number
    number = 0
    const found = texture ?? (name && W3DDisplay.m_assetManager!.Get_Texture(name))
    if (found) {
      if (!found.Is_Initialized()) TextureLoader.Request_Foreground_Loading(found)
      found.Get_Level_Description(size)
      number = this.pictures.size + 1
      this.addSkin(FIRST_SKIN + number, found)
      this.newPictures.push(number, FIRST_SKIN + number, size.Width | (size.Height << 16), found.Peek_D3D_Texture()!.GetLevelCount())
    }
    this.pictures.set(name, number)
    return number
  }

  /** `box` is around all that is in sight. How many particles are there, and how many of those of whose number on the screen there is a limit. */
  particles(systems: readonly ParticleSystem[], box: AABoxClass): { all: number; field: number } {
    this.box.set([box.Center.X, box.Center.Y, box.Center.Z, box.Extent.X, box.Extent.Y, box.Extent.Z])
    // The crate that begins anew knows none of those that were given away before.
    if (!this.hasTakenBack) {
      this.hasTakenBack = true
      for (const system of systems) system.takeBack()
      G.TheParticleSystemManager!.m_goneAway = []
      this.updates = G.TheParticleSystemManager!.m_updates
    }
    const hasHeat = G.TheSmudgeManager?.getHardwareSupport() === true && G.TheWritableGlobalData!.m_useHeatEffects
    let field = 0
    for (const system of systems) {
      if (system.getFirstParticle() === null || system.isUsingDrawables()) continue
      const isField = !system.shouldBillboard() && system.getPriority() === ParticlePriorityType.AREA_EFFECT
      if (isField) for (let p = system.getFirstParticle(); p; p = p.m_systemNext) if (isIn(box, p.m_row, 0)) field++
      if (system.m_firstHere === null) continue
      const name = system.getParticleTypeName()
      const isHot = name.startsWith('SMUD')
      if (isHot && !hasHeat) continue
      const way = isHot ? HEAT : system.getShaderType() || ADDITIVE
      const picture = isHot ? 0 : this.picture(name, null)
      if (!isHot && system.canSendAway()) {
        const marks = signOf(system) | (system.shouldBillboard() ? 0 : FLAT) | (system.m_particleType === ParticleSystemInfo_ParticleType.VOLUME_PARTICLE ? DEEP : 0) | (system.isUsingStreak() ? BAND : 0)
        this.sendAway(system, (picture | (way << 16) | (marks << 24)) >>> 0)
        continue
      }
      if (system.isUsingStreak()) {
        this.streak(system, picture | (way << 16), box)
        continue
      }
      const marks = isHot ? 0 : signOf(system) | (system.shouldBillboard() ? 0 : FLAT) | (system.m_particleType === ParticleSystemInfo_ParticleType.VOLUME_PARTICLE ? DEEP : 0)
      this.system(system, (picture | (way << 16) | (marks << 24)) >>> 0, box)
    }
    return { all: this.puffs.count + G.TheParticleSystemManager!.m_awayCount, field }
  }

  /** `Born` of effects.rs */
  private sendAway(system: ParticleSystem, look: number): void {
    const { x, y, z } = system.getDriftVelocity(), number = system.getSystemID()
    system.sendAway((p, left) => {
      const to = this.born.room(1), { f32, u32 } = this.born, { f32: from, ROW: size } = ParticleRows
      u32[to] = p.m_awayNumber
      u32[to + 1] = left === 0 ? NEVER : left
      u32[to + 2] = p.getAge()
      u32[to + 3] = look
      u32[to + 4] = p.m_alphaTargetKey
      u32[to + 5] = p.m_colorTargetKey
      u32[to + 6] = number
      u32[to + 7] = p.getPersonality()
      f32[to + 8] = x
      f32[to + 9] = y
      f32[to + 10] = z
      f32[to + 11] = system.m_gravity
      u32[to + 12] = p.m_particleUpTowardsEmitter ? 1 : 0
      u32[to + 13] = system.getParticleCount() > MOST_PARTICLES ? 1 : 0
      for (let i = 0; i < size; i++) f32[to + BORN_HEAD + i] = from[p.m_row + i]!
    })
  }

  private system(system: ParticleSystem, look: number, box: AABoxClass): void {
    const way = (look >>> 16) & 255, isHot = way === HEAT, count = system.getParticleCount(), isCrowd = !isHot && count > MOST_PARTICLES
    let to = this.puffs.room(count)
    const { f32: from, POS, SIZE, SHOWN, ANGLE_Z, ANGULAR_RATE_Z } = ParticleRows, { f32, u32 } = this.puffs, turns = this.frames * TURN
    // Of a crowd no more than so many are shown, and only who is in sight counts.
    for (let p = system.getFirstParticle(), left = isCrowd ? MOST_PARTICLES : count; p; p = p.m_systemNext) {
      const row = p.m_row
      if (left === 0 || !isIn(box, row, isCrowd ? 0 : BESIDE)) {
        this.puffs.count--
        continue
      }
      left--
      f32[to] = from[row + POS]!
      f32[to + 1] = from[row + POS + 1]!
      f32[to + 2] = from[row + POS + 2]!
      f32[to + 3] = from[row + SIZE]!
      f32[to + 4] = from[row + POS]! - from[row + SHOWN]!
      from[row + SHOWN] = from[row + POS]!
      f32[to + 5] = from[row + POS + 1]! - from[row + SHOWN + 1]!
      from[row + SHOWN + 1] = from[row + POS + 1]!
      f32[to + 6] = from[row + POS + 2]! - from[row + SHOWN + 2]!
      from[row + SHOWN + 2] = from[row + POS + 2]!
      f32[to + 7] = from[row + SIZE]! - from[row + SHOWN + 3]!
      from[row + SHOWN + 3] = from[row + SIZE]!
      coloursOf(p, way, u32, to + 8, to + 12)
      u32[to + 9] = (turnOf(from[row + ANGLE_Z]!) & 0xffff) | (p.m_particleUpTowardsEmitter ? 0 : (from[row + ANGULAR_RATE_Z]! * turns) << 16)
      u32[to + 10] = look
      f32[to + 11] = isHot && isIn(box, row, 0) ? tremble() : 0
      to += ROW
    }
  }

  /** `StreakRendererClass.RenderStreak`: a band from particle to particle, as broad as they are, on which the picture lies there and back. */
  private streak(system: ParticleSystem, look: number, box: AABoxClass): void {
    const points: Particle[] = []
    for (let p = system.getFirstParticle(); p && points.length < MOST_PARTICLES; p = p.m_systemNext) if (isIn(box, p.m_row, 0)) points.push(p)
    if (points.length === 1) this.system(system, (look | ((system.shouldBillboard() ? 0 : FLAT) << 24)) >>> 0, box) // One alone is a point like others.
    if (points.length < 2) return
    let to = this.joints.room(points.length)
    const { f32: from, POS, SIZE, SHOWN } = ParticleRows, { f32, u32 } = this.joints
    for (let i = 0; i < points.length; i++, to += ROW) {
      const row = points[i]!.m_row
      f32[to] = from[row + POS]!
      f32[to + 1] = from[row + POS + 1]!
      f32[to + 2] = from[row + POS + 2]!
      f32[to + 3] = 2 * from[row + SIZE]!
      f32[to + 4] = from[row + POS]! - from[row + SHOWN]!
      f32[to + 5] = from[row + POS + 1]! - from[row + SHOWN + 1]!
      f32[to + 6] = from[row + POS + 2]! - from[row + SHOWN + 2]!
      f32[to + 12] = f32[to + 3]! - 2 * from[row + SHOWN + 3]!
      for (let k = 0; k < 3; k++) from[row + SHOWN + k] = from[row + POS + k]!
      from[row + SHOWN + 3] = from[row + SIZE]!
      f32[to + 7] = i > 0 && i < points.length - 1 ? points[i + 1]!.getPersonality() & 1 : 0
      coloursOf(points[i]!, (look >>> 16) & 255, u32, to + 8, to + 11)
      f32[to + 9] = 0
      u32[to + 10] = look | (i === 0 ? BEGINS << 24 : 0)
    }
  }

  /** `Snow` of effects.rs. The crate finds out where each flake is. */
  snow({ m_time, m_velocity, m_boxDimensions, m_emitterSpacing, m_amplitude, m_frequencyScaleX, m_frequencyScaleY, m_pointSize, m_minPointSize, m_maxPointSize, m_quadSize, m_fullTimePeriod }: SnowManager): void {
    const { m_snowTexture, m_usePointSprites } = G.TheWeatherSetting!.getFinalOverride()
    let passed = m_time - this.snowTime
    if (passed < 0) passed += m_fullTimePeriod
    this.snowTime = m_time
    this.snows = new Float32Array([
      m_time, passed < 1 ? passed : 0, m_velocity, m_boxDimensions, m_emitterSpacing, m_amplitude, m_frequencyScaleX, m_frequencyScaleY, m_usePointSprites ? m_pointSize : 0, m_minPointSize, m_maxPointSize, m_quadSize,
      this.picture(m_snowTexture, null), 0, 0, 0,
    ])
  }

  /** A laser, a stream, a rope or a tracer. False for one that is not as they are, which somebody else has to draw. */
  line(line: SegmentedLineClass | Line3DClass): boolean {
    if (line instanceof Line3DClass) {
      const { X, Y, Z, W } = line.Color
      ends[3] = line.Length
      // One that nobody sees through is solid, and hides what is behind it.
      this.band(line, ends, 2, line.Width, colourOf(X, Y, Z, W), ((W < 1 ? ALPHA : ALPHA_TEST) << 16) | (BOX << 24), 0, 0, 0)
      return true
    }
    const { LineRenderer: renderer } = line, tile = tileOf(renderer), way = wayOf(renderer.Shader), texture = renderer.Texture
    if (way === 0 || tile < 0 || renderer.SubdivisionLevel > 0) return false
    // The way of a unit and the line to a rally point lie over hills and below units, so they are drawn in their turn and not with the effects.
    if (renderer.Shader.Get_Depth_Compare() === ShaderClass_DepthCompareType.PASS_ALWAYS) return false
    const { X, Y, Z } = renderer.Color, picture = texture ? this.picture(texture.Get_Texture_Name().toLowerCase(), texture) : 0, flow = moveTexture(renderer)
    this.band(line, line.PointLocations, line.NumPoints, renderer.Width, colourOf(X, Y, Z, renderer.Opacity), picture | (way << 16), tile, renderer.CurrentUVOffset.Y, flow)
    return true
  }

  private band(line: RenderObjClass, points: Float32Array, count: number, width: number, colour: number, look: number, tile: number, start: number, flow: number): void {
    let known = this.before.get(line)
    const isKnown = known !== undefined && known.places.length === 3 * count && known.serial === this.serial - 1
    if (known === undefined || known.places.length !== 3 * count) this.before.set(line, (known = { serial: 0, places: new Float32Array(3 * count), width, colour }))
    const { places } = known, growth = isKnown ? width - known.width : 0, was = isKnown ? known.colour : colour
    Object.assign(known, { serial: this.serial, width, colour })
    let to = this.joints.room(count)
    const { f32, u32 } = this.joints
    for (let i = 0, at = 0; i < count; i++, at += 3, to += ROW) {
      place.Set(points[at]!, points[at + 1]!, points[at + 2]!)
      line.Get_Transform().mulVector3(place)
      const x = place.X - places[at]!, y = place.Y - places[at + 1]!, z = place.Z - places[at + 2]!
      const isStep = isKnown && Math.abs(x) + Math.abs(y) + Math.abs(z) < LEAP
      f32[to] = places[at] = place.X
      f32[to + 1] = places[at + 1] = place.Y
      f32[to + 2] = places[at + 2] = place.Z
      f32[to + 3] = width
      f32[to + 4] = isStep ? x : 0
      f32[to + 5] = isStep ? y : 0
      f32[to + 6] = isStep ? z : 0
      f32[to + 7] = start + i * tile
      u32[to + 8] = colour
      f32[to + 9] = flow
      u32[to + 10] = look | (i === 0 ? BEGINS << 24 : 0)
      u32[to + 11] = was
      f32[to + 12] = growth
    }
  }
}

type Renderer = SegmentedLineClass['LineRenderer']
/** How much of the picture goes from one point of a line to the next. -1 for a line on which it lies the other way. */
const tileOf = (renderer: Renderer): number => (renderer.Get_Texture_Mapping_Mode() === 0 ? 0 : renderer.Get_Texture_Mapping_Mode() === 2 ? renderer.TextureTileFactor : -1)
/** As Render does it with each picture. */
function moveTexture(renderer: Renderer): number {
  const now = WW3D.Get_Sync_Time(), { CurrentUVOffset: offset, UVOffsetDeltaPerMS: speed } = renderer
  const flow = Math.fround(speed.Y * ((now - renderer.LastUsedSyncTime) >>> 0))
  offset.Y = Math.fround(offset.Y + flow)
  offset.Y = Math.fround(offset.Y - Math.floor(offset.Y))
  renderer.LastUsedSyncTime = now
  return flow
}
/** The number of a way of blending, 0 for one that is none of these. */
function wayOf(shader: ShaderClass): number {
  const [from, onto] = [shader.Get_Src_Blend_Func(), shader.Get_Dst_Blend_Func()]
  const { SRCBLEND_ONE, SRCBLEND_ZERO, SRCBLEND_SRC_ALPHA } = ShaderClass_SrcBlendFuncType, { DSTBLEND_ONE, DSTBLEND_SRC_COLOR, DSTBLEND_ONE_MINUS_SRC_ALPHA } = ShaderClass_DstBlendFuncType
  if (from === SRCBLEND_ONE && onto === DSTBLEND_ONE) return ADDITIVE
  if (from === SRCBLEND_SRC_ALPHA && onto === DSTBLEND_ONE_MINUS_SRC_ALPHA) return ALPHA
  if (from === SRCBLEND_ZERO && onto === DSTBLEND_SRC_COLOR) return MULTIPLY
  return 0
}
