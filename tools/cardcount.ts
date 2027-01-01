// What is on the graphics card, counted from outside: everything that is made through a WebGL 2 context and not given back, its bytes as a card would keep them, by kind and by who has made it, and what is sent in each picture.
// It wraps the functions of the context, a real one or the idle one (idlecard.ts). What the browser and the card keep beyond that it cannot know.

export const KINDS = ['buffers', 'textures', 'renderbuffers', 'programs', 'shaders', 'arrays', 'framebuffers', 'samplers', 'queries', 'fences'] as const
export type Kind = (typeof KINDS)[number]

/** The numbers of WebGL by which bytes are counted. An idle card has them too, as the crate says them without asking. */
export const NUMBERS = {
  ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893, UNIFORM_BUFFER: 0x8a11, PIXEL_PACK_BUFFER: 0x88eb, PIXEL_UNPACK_BUFFER: 0x88ec, COPY_READ_BUFFER: 0x8f36, COPY_WRITE_BUFFER: 0x8f37,
  TEXTURE0: 0x84c0, TEXTURE_2D: 0x0de1, TEXTURE_3D: 0x806f, TEXTURE_2D_ARRAY: 0x8c1a, TEXTURE_CUBE_MAP: 0x8513, TEXTURE_CUBE_MAP_POSITIVE_X: 0x8515, RENDERBUFFER: 0x8d41,
  UNSIGNED_BYTE: 0x1401, UNSIGNED_SHORT: 0x1403, UNSIGNED_INT: 0x1405, FLOAT: 0x1406, HALF_FLOAT: 0x140b, UNSIGNED_SHORT_5_6_5: 0x8363, UNSIGNED_SHORT_5_5_5_1: 0x8034, UNSIGNED_SHORT_4_4_4_4: 0x8033,
  RGB: 0x1907, RGBA: 0x1908, RED: 0x1903, RG: 0x8227, RGBA_INTEGER: 0x8d99, DEPTH_COMPONENT: 0x1902, DEPTH_STENCIL: 0x84f9,
  R8: 0x8229, RG8: 0x822b, RGB8: 0x8051, RGBA8: 0x8058, SRGB8_ALPHA8: 0x8c43, RGB565: 0x8d62, RGB5_A1: 0x8057, RGBA4: 0x8056, RGB10_A2: 0x8059, R16F: 0x822d, RG16F: 0x822f, RGBA16F: 0x881a, R11F_G11F_B10F: 0x8c3a, R32F: 0x822e, RG32F: 0x8230, RGBA32F: 0x8814, RGBA32UI: 0x8d70, RGBA32I: 0x8d82, R32UI: 0x8236,
  DEPTH_COMPONENT16: 0x81a5, DEPTH_COMPONENT24: 0x81a6, DEPTH_COMPONENT32F: 0x8cac, DEPTH24_STENCIL8: 0x88f0, DEPTH32F_STENCIL8: 0x8cad, TRIANGLES: 4, TRIANGLE_STRIP: 5, TRIANGLE_FAN: 6,
} as const
const { RGB8, RGBA8, R8, RG8 } = NUMBERS

/** Bits of a point. Cards have no colour of three bytes: Metal and Direct3D keep four. */
const BITS = new Map<number, number>([
  [R8, 8], [RG8, 16], [RGB8, 32], [RGBA8, 32], ...(['SRGB8_ALPHA8', 'RGB10_A2', 'RG16F', 'R11F_G11F_B10F', 'R32F', 'R32UI', 'DEPTH_COMPONENT24', 'DEPTH_COMPONENT32F', 'DEPTH24_STENCIL8', 'RGB', 'RGBA'] as const).map((name): [number, number] => [NUMBERS[name], 32]),
  ...(['RGB565', 'RGB5_A1', 'RGBA4', 'R16F', 'DEPTH_COMPONENT16'] as const).map((name): [number, number] => [NUMBERS[name], 16]), ...(['RGBA16F', 'RG32F', 'DEPTH32F_STENCIL8'] as const).map((name): [number, number] => [NUMBERS[name], 64]),
  ...(['RGBA32F', 'RGBA32UI', 'RGBA32I'] as const).map((name): [number, number] => [NUMBERS[name], 128]),
  // S3TC (also as the idle card names them), BC5, BC7 and ASTC of 4 by 4 points
  [0x83f0, 4], [0x83f1, 4], [0x83f2, 8], [0x83f3, 8], [0x8dbd, 8], [0x8e8c, 8], [0x8e8d, 8], [0x93b0, 8], [0x93d0, 8],
])
const isPacked = (format: number): boolean => (format >= 0x83f0 && format <= 0x83f3) || format === 0x8dbd || format === 0x8e8c || format === 0x8e8d || format === 0x93b0 || format === 0x93d0
const unknown = new Set<number>()
function bytesOf(format: number, width: number, height: number, depth: number): number {
  const bits = BITS.get(format)
  if (bits === undefined) unknown.add(format)
  const [w, h] = isPacked(format) ? [Math.ceil(width / 4) * 4, Math.ceil(height / 4) * 4] : [width, height]
  return w * h * depth * (bits ?? 32) / 8
}

interface Thing { kind: Kind; bytes: number; who: string; at: number; what: string; /** Of a texture, by level and side */ levels: Map<number, number> | null; /** The last picture that drew with it */ drawn: number }

/** Of one picture, or of all between two looks */
export interface Sent {
  buffers: number; writes: number; /** Of a whole buffer that was made anew in its place */ renewed: number
  /** What a browser on Metal makes of it: a part written into a buffer that the card may still use is a whole new one (BufferMtl.mm of ANGLE), and nothing that goes to the card takes less than a page of the memory. */
  copied: number; staged: number
  textures: number; uploads: number; made: number; freed: number; /** Bytes of what was made, and of what was given back */ madeBytes: number; freedBytes: number
}
const nothing = (): Sent => ({ buffers: 0, writes: 0, renewed: 0, copied: 0, staged: 0, textures: 0, uploads: 0, made: 0, freed: 0, madeBytes: 0, freedBytes: 0 })

const LARGE = 1 << 16, PAGE = 1 << 14
/** So many pictures later the card may still be at one. */
const IN_USE = 2

/** Of ours the first function that is none of the ways to the card */
function caller(): string {
  const lines = (new Error().stack ?? '').split('\n').slice(3), ways = /^(gl\.<computed>|store2|storage|image|build|make_program|tex_storage_[23]d|create_\w+|buffer_size|Device\.(lend|use|prepare)\w*|\w+Texture\.ready)/
  const names = lines.map(line => /at (?:new |async )?([\w$.<>\[\] ]+?) \(/.exec(line)?.[1]?.replace(/^Object\./, '').replace(/^drawpage\.wasm\./, '').replace(/^_RN.*?4draw/, 'draw:') ?? '').filter(name => name && !ways.test(name))
  return names.slice(0, 5).join(' < ') || 'nobody known'
}

export class CardCount {
  private readonly things = new Map<object, Thing>()
  readonly made: Record<Kind, number>
  readonly freed: Record<Kind, number>
  /** What was sent since the last picture, and the sum and the most of one since the last look. */
  private now = nothing()
  private sum = nothing()
  private most = nothing()
  private pictures = 0
  private all = 0
  /** Fences that wait to be seen: at most so many at once since the last look. Pictures that are on their way to the card are as many. */
  private mostFences = 0
  private bytes = 0
  private mostBytes = 0
  /** Who sent parts of textures since the last look */
  private readonly senders = new Map<string, { times: number; bytes: number }>()
  readonly gl: WebGL2RenderingContext

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    this.made = Object.fromEntries(KINDS.map(kind => [kind, 0])) as Record<Kind, number>
    this.freed = { ...this.made }
    this.wrap()
  }

  private add(kind: Kind, object: object | null): void {
    if (!object) return
    this.made[kind]++
    this.now.made++
    this.things.set(object, { kind, bytes: 0, who: caller(), at: this.all, what: '', levels: null, drawn: -9 })
    if (kind === 'fences') this.mostFences = Math.max(this.mostFences, this.made.fences - this.freed.fences)
  }
  private sends(who: string, bytes: number): void {
    const sender = this.senders.get(who) ?? { times: 0, bytes: 0 }
    sender.times++
    sender.bytes += bytes
    this.senders.set(who, sender)
  }
  private drop(object: object | null): void {
    const thing = object && this.things.get(object)
    if (!thing) return
    this.things.delete(object)
    this.freed[thing.kind]++
    this.now.freed++
    this.now.freedBytes += thing.bytes
    this.bytes -= thing.bytes
  }
  private size(thing: Thing, bytes: number, what: string): void {
    if (thing.bytes > 0 && bytes > 0 && thing.kind === 'buffers') this.now.renewed += bytes
    else if (bytes > 0) thing.who = caller()
    this.bytes += bytes - thing.bytes
    this.now.madeBytes += Math.max(0, bytes - thing.bytes)
    this.mostBytes = Math.max(this.mostBytes, this.bytes)
    thing.bytes = bytes
    thing.what = what
  }

  private wrap(): void {
    const gl = this.gl as unknown as Record<string, (...words: any[]) => any>, { things } = this, N = NUMBERS
    /** `then` hears of what was asked, once it is done. */
    const after = (name: string, then: (result: any, ...words: any[]) => void): void => {
      const own = gl[name]!
      gl[name] = function (this: unknown, ...words: any[]): unknown {
        const result = own.apply(gl, words)
        then(result, ...words)
        return result
      }
    }
    const makes: [string, string, Kind][] = [['createBuffer', 'deleteBuffer', 'buffers'], ['createTexture', 'deleteTexture', 'textures'], ['createRenderbuffer', 'deleteRenderbuffer', 'renderbuffers'], ['createProgram', 'deleteProgram', 'programs'], ['createShader', 'deleteShader', 'shaders'],
      ['createVertexArray', 'deleteVertexArray', 'arrays'], ['createFramebuffer', 'deleteFramebuffer', 'framebuffers'], ['createSampler', 'deleteSampler', 'samplers'], ['createQuery', 'deleteQuery', 'queries'], ['fenceSync', 'deleteSync', 'fences']]
    for (const [make, free, kind] of makes) {
      after(make, object => this.add(kind, object))
      after(free, (_, object) => this.drop(object))
    }

    const bound = new Map<number, object | null>(), whole = {}, indices = new Map<object, object | null>(), units = new Map<number, object | null>()
    let array: object = whole, unit = 0, store: object | null = null
    after('bindVertexArray', (_, next) => void (array = next ?? whole))
    after('bindBuffer', (_, target, buffer) => void (target === N.ELEMENT_ARRAY_BUFFER ? indices.set(array, buffer) : bound.set(target, buffer)))
    for (const name of ['bindBufferBase', 'bindBufferRange']) after(name, (_, target, _index, buffer) => void bound.set(target, buffer))
    const bufferAt = (target: number): Thing | undefined => things.get((target === N.ELEMENT_ARRAY_BUFFER ? indices.get(array) : bound.get(target)) ?? whole)
    after('bufferData', (_, target, data, _usage, start = 0, length = 0) => {
      const thing = bufferAt(target), isSize = typeof data === 'number', each = data?.BYTES_PER_ELEMENT ?? 1, bytes = isSize ? data : length ? length * each : (data?.byteLength ?? 0) - start * each
      this.now.writes++
      if (!isSize) this.now.buffers += bytes
      if (bytes >= LARGE) this.sends(`a whole buffer: ${caller()}`, bytes)
      this.now.staged += Math.max(PAGE, bytes)
      if (thing) this.size(thing, bytes, `${target.toString(16)}`)
    })
    after('bufferSubData', (_, target, _at, data, start = 0, length = 0) => {
      const thing = bufferAt(target), bytes = length ? length * data.BYTES_PER_ELEMENT : data.byteLength - start * (data.BYTES_PER_ELEMENT ?? 1)
      this.now.writes++
      this.now.buffers += bytes
      if (!thing || thing.drawn < this.all - IN_USE) return
      this.now.copied += thing.bytes
      if (thing.bytes >= LARGE) this.sends(`a part of a whole buffer: ${caller()}`, thing.bytes)
    })
    const attributes = new Map<object, Map<number, object | null>>(), blocks = new Map<number, object | null>()
    for (const name of ['vertexAttribPointer', 'vertexAttribIPointer']) after(name, (_, index) => {
      let own = attributes.get(array)
      if (!own) attributes.set(array, (own = new Map()))
      own.set(index, bound.get(N.ARRAY_BUFFER) ?? null)
    })
    for (const name of ['bindBufferBase', 'bindBufferRange']) after(name, (_, target, index, buffer) => void blocks.set(target * 64 + index, buffer))
    const draws = (): void => {
      const used = (buffer: object | null | undefined): void => { const thing = buffer && things.get(buffer); if (thing) thing.drawn = this.all }
      used(indices.get(array))
      for (const buffer of attributes.get(array)?.values() ?? []) used(buffer)
      for (const buffer of blocks.values()) used(buffer)
    }
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) after(name, draws)

    after('activeTexture', (_, which) => void (unit = which))
    const key = (target: number): number => unit * 0x10000 + (target >= N.TEXTURE_CUBE_MAP_POSITIVE_X && target < N.TEXTURE_CUBE_MAP_POSITIVE_X + 6 ? N.TEXTURE_CUBE_MAP : target)
    after('bindTexture', (_, target, texture) => void units.set(key(target), texture))
    const textureAt = (target: number): Thing | undefined => things.get(units.get(key(target)) ?? whole)
    const store2 = (target: number, levels: number, format: number, width: number, height: number, depth: number, isVolume: boolean): void => {
      const thing = textureAt(target)
      if (!thing) return
      let bytes = 0
      for (let level = 0; level < levels; level++) bytes += bytesOf(format, width >> level || 1, height >> level || 1, isVolume ? depth >> level || 1 : depth)
      this.size(thing, bytes * (target === N.TEXTURE_CUBE_MAP ? 6 : 1), `${width}x${height}x${depth} ${levels} levels ${format.toString(16)}`)
    }
    after('texStorage2D', (_, target, levels, format, width, height) => store2(target, levels, format, width, height, 1, false))
    after('texStorage3D', (_, target, levels, format, width, height, depth) => store2(target, levels, format, width, height, depth, target === N.TEXTURE_3D))
    const image = (target: number, level: number, format: number, width: number, height: number, depth: number, bytes: number): void => {
      const thing = textureAt(target)
      if (!thing) return
      thing.levels ??= new Map()
      thing.levels.set(target * 32 + level, bytesOf(format, width, height, depth))
      let sum = 0
      for (const one of thing.levels.values()) sum += one
      this.size(thing, sum, level === 0 ? `${width}x${height}x${depth} ${format.toString(16)}` : thing.what)
      this.now.uploads++
      this.now.textures += bytes
    }
    after('texImage2D', (_, target, level, format, width, height, ...rest) => {
      if (rest.length < 2) return image(target, level, format, rest.at(-1)?.width ?? 0, rest.at(-1)?.height ?? 0, 1, 0)
      image(target, level, format, width, height, 1, rest.at(-1)?.byteLength ?? 0)
    })
    after('texImage3D', (_, target, level, format, width, height, depth, ...rest) => image(target, level, format, width, height, depth, rest.at(-1)?.byteLength ?? 0))
    after('compressedTexImage2D', (_, target, level, format, width, height, _border, data) => image(target, level, format, width, height, 1, data?.byteLength ?? 0))
    after('generateMipmap', (_, target) => {
      const thing = textureAt(target), first = thing?.levels?.get(target * 32)
      if (!thing?.levels || first === undefined) return
      for (let level = 1, bytes = first / 4; bytes >= 1; level++, bytes /= 4) thing.levels.set(target * 32 + level, bytes)
      let sum = 0
      for (const one of thing.levels.values()) sum += one
      this.size(thing, sum, thing.what)
    })
    const upload = (bytes: number): void => {
      this.now.uploads++
      this.now.textures += bytes
      this.now.staged += Math.max(PAGE, bytes)
      this.sends(caller(), bytes)
    }
    const pointsOf = (kind: number, format: number): number => (kind === N.UNSIGNED_BYTE ? (format === N.RED ? 1 : format === N.RG ? 2 : 4) : kind === N.FLOAT || kind === N.UNSIGNED_INT ? 16 : 2)
    after('texSubImage2D', (_, _target, _level, _x, _y, width, height, ...rest) => upload(rest.length >= 3 ? width * height * pointsOf(rest[1], rest[0]) : (rest.at(-1)?.width ?? 0) * (rest.at(-1)?.height ?? 0) * 4))
    after('texSubImage3D', (_, _target, _level, _x, _y, _z, width, height, depth, format, kind) => upload(width * height * depth * pointsOf(kind, format)))
    after('compressedTexSubImage2D', (_, _target, _level, _x, _y, width, height, format) => upload(bytesOf(format, width, height, 1)))
    after('compressedTexSubImage3D', (_, _target, _level, _x, _y, _z, width, height, depth, format) => upload(bytesOf(format, width, height, depth)))

    after('bindRenderbuffer', (_, _target, renderbuffer) => void (store = renderbuffer))
    const storage = (samples: number, format: number, width: number, height: number): void => {
      const thing = store && things.get(store)
      if (thing) this.size(thing, bytesOf(format, width, height, 1) * Math.max(1, samples), `${width}x${height} ${samples} samples ${format.toString(16)}`)
    }
    after('renderbufferStorage', (_, _target, format, width, height) => storage(1, format, width, height))
    after('renderbufferStorageMultisample', (_, _target, samples, format, width, height) => storage(samples, format, width, height))
  }

  /** At the end of each picture */
  present(): void {
    const { now, sum, most } = this
    for (const key of Object.keys(now) as (keyof Sent)[]) {
      sum[key] += now[key]
      most[key] = Math.max(most[key], now[key])
    }
    this.now = nothing()
    this.pictures++
    this.all++
  }

  /** Bytes alive */
  get alive(): number { return this.bytes }

  /** What is alive, and what was sent since the last look. */
  look(largest = 12): CardLook {
    const kinds = Object.fromEntries(KINDS.map(kind => [kind, { alive: 0, bytes: 0, made: this.made[kind], freed: this.freed[kind] }])) as CardLook['kinds'], makers = new Map<string, { kind: Kind; who: string; count: number; bytes: number; what: string }>()
    for (const { kind, bytes, who, what } of this.things.values()) {
      kinds[kind].alive++
      kinds[kind].bytes += bytes
      const key = `${kind} ${who}`, maker = makers.get(key) ?? { kind, who, count: 0, bytes: 0, what }
      maker.count++
      maker.bytes += bytes
      makers.set(key, maker)
    }
    const all = [...makers.values()], top = new Set([...all.toSorted((a, b) => b.bytes - a.bytes).slice(0, largest), ...all.toSorted((a, b) => b.count - a.count).slice(0, largest >> 1)])
    const look = { bytes: this.bytes, mostBytes: this.mostBytes, kinds, makers: [...top], pictures: this.pictures, allPictures: this.all, sent: this.sum, most: this.most, mostFences: this.mostFences, unknown: [...unknown], senders: [...this.senders].map(([who, sender]) => ({ who, ...sender })).sort((a, b) => b.bytes - a.bytes).slice(0, largest >> 1) }
    this.senders.clear()
    this.sum = nothing()
    this.most = nothing()
    this.pictures = 0
    this.mostFences = this.made.fences - this.freed.fences
    this.mostBytes = this.bytes
    return look
  }
}

export interface CardLook {
  bytes: number
  /** At most since the last look */
  mostBytes: number
  kinds: Record<Kind, { alive: number; bytes: number; made: number; freed: number }>
  makers: { kind: Kind; who: string; count: number; bytes: number; what: string }[]
  /** Pictures since the last look, and all */
  pictures: number
  allPictures: number
  sent: Sent
  most: Sent
  mostFences: number
  /** Formats whose points were taken for four bytes. */
  unknown: number[]
  senders: { who: string; times: number; bytes: number }[]
}

const mb = (bytes: number): string => `${(bytes / 1e6).toFixed(bytes < 1e8 ? 1 : 0)} MB`

/** One line for all, one for what is sent, and with `hasMakers` the largest and the most, each with who made it. */
export function describeLook({ bytes, mostBytes, kinds, makers, pictures, allPictures, sent, most, mostFences, unknown, senders }: CardLook, hasMakers = true): string {
  const each = Math.max(1, pictures)
  return [
    `on the card ${mb(bytes)} (at most ${mb(mostBytes)}): ${KINDS.filter(kind => kinds[kind].made > 0).map(kind => `${kinds[kind].alive} ${kind}${kinds[kind].bytes > 0 ? ` ${mb(kinds[kind].bytes)}` : ''}${kinds[kind].freed > 0 ? ` (made ${kinds[kind].made})` : ''}`).join(', ')}`,
    `  ${pictures} pictures (${allPictures}): sent in each ${mb(sent.buffers / each)} of buffers in ${(sent.writes / each).toFixed(0)} writes, whole buffers anew ${mb(sent.renewed / each)}, on Metal ${mb((sent.copied + sent.staged) / each)}, textures ${mb(sent.textures / each)} in ${(sent.uploads / each).toFixed(1)}; the most of one ${mb(most.buffers)}, ${most.writes}, ${mb(most.renewed)}, ${mb(most.copied + most.staged)}, ${mb(most.textures)}; made ${sent.made} with ${mb(sent.madeBytes)}, given back ${sent.freed} with ${mb(sent.freedBytes)}; fences waiting at most ${mostFences}`,
    ...(unknown.length > 0 ? [`  formats not known: ${unknown.map(format => format.toString(16)).join(' ')}`] : []),
    ...(hasMakers ? senders.map(({ who, times, bytes }) => `  sent ${mb(bytes)} in ${times}: ${who}`) : []),
    ...(hasMakers ? makers.toSorted((a, b) => b.bytes - a.bytes || b.count - a.count).map(({ kind, who, count, bytes, what }) => `  ${mb(bytes).padStart(9)} ${String(count).padStart(5)} ${kind}: ${who}${what && ` [${what}]`}`) : []),
  ].join('\n')
}
