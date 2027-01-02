// WebGL 2 that takes everything, does nothing and counts what it is asked for: a machine without a graphics card can say with it what our own code costs in a picture. What it has to keep counts cardcount.ts.

import { NUMBERS } from './cardcount.ts'

export interface PictureCounts {
  draws: number
  triangles: number
  /** All calls, and of these: uniforms, programs, textures and vertex arrays that are bound, attributes that are led to a buffer. */
  calls: number
  uniforms: number
  programs: number
  textures: number
  arrays: number
  attributes: number
  /** Buffers that are filled, and their kilobytes; how many of these had been drawn from in the same picture, and the most for one buffer. */
  writes: number
  kilobytes: number
  again: number
  againOne: number
  /** Parts of textures that are sent, and their kilobytes. */
  uploads: number
  uploadKilobytes: number
  /** What should be made while the game loads. */
  newPrograms: number
  newTextures: number
  newBuffers: number
  /** What waits for the card. */
  waits: number
}

const none = (): PictureCounts => ({
  draws: 0, triangles: 0, calls: 0, uniforms: 0, programs: 0, textures: 0, arrays: 0, attributes: 0, writes: 0, kilobytes: 0, again: 0, againOne: 0, uploads: 0, uploadKilobytes: 0, newPrograms: 0,
  newTextures: 0, newBuffers: 0, waits: 0,
})

interface CountedBuffer { drawn: number; again: number; picture: number }
interface CountedArray { indices: CountedBuffer | null; vertices: (CountedBuffer | null)[] }
interface Uniform { name: string; size: number; type: number }

/** By this number one asks for the name of the card. */
const NAME = 0x9246

/** An object as WebGL has it, so that whoever asks of which kind it is gets the same answer. */
const made = <T extends object>(kind: string, what: T): T => Object.assign(Object.create((globalThis as unknown as Record<string, { prototype: object } | undefined>)[kind]?.prototype ?? Object.prototype) as object, what) as T

export class IdleCard {
  /** The counts of each picture, the newest last. */
  readonly pictures: PictureCounts[] = []
  now = none()
  /** Since the beginning */
  readonly made = { programs: 0, textures: 0 }
  private picture = 0
  readonly gl: WebGL2RenderingContext
  /** Milliseconds for a picture. It can change. */
  takes: number
  /** When it is done with all pictures so far */
  private free = 0

  /**
   * `isWhole`: with all that a good card has and a page asks for: packed pictures, several samples for a point, fences. Then also that is made which else nobody makes where no card is. `name`: the page goes by it when it chooses
   * what a card can bear, and by how many milliseconds a picture takes: `takes`.
   */
  constructor(isWhole = false, name = '', takes = 0) {
    this.takes = takes
    this.gl = this.context(isWhole, name)
  }

  /** At the end of each picture. */
  present(): void {
    this.pictures.push(this.now)
    this.now = none()
    this.picture++
  }

  private context(isWhole: boolean, name: string): WebGL2RenderingContext {
    let last = 0
    // What is not known is made when it is first asked for: a number for a constant, and a function that only counts.
    const others = new Proxy({}, {
      get: (_target, name, card) => {
        const value = /^[A-Z]/.test(String(name)) ? NUMBERS[name as keyof typeof NUMBERS] ?? (last += 16) : () => void this.now.calls++
        Object.defineProperty(card, name, { value, writable: true })
        return value
      },
    })
    const gl = Object.create(others) as Record<string, any>

    const bound = new Map<number, CountedBuffer | null>()
    const whole: CountedArray = { indices: null, vertices: [] }
    let array = whole
    const fill = (target: number, data: number | ArrayBufferView | null, start: number, length: number): void => {
      const { now } = this
      now.calls++
      now.writes++
      now.kilobytes += (length || (typeof data === 'number' ? data : (data?.byteLength ?? 0) - start)) / 1024
      const buffer = target === gl.ELEMENT_ARRAY_BUFFER ? array.indices : bound.get(target)
      if (!buffer || buffer.drawn !== this.picture) return
      if (buffer.picture !== this.picture) buffer.again = 0
      buffer.picture = this.picture
      now.again++
      now.againOne = Math.max(now.againOne, ++buffer.again)
    }
    const draw = (mode: number, count: number, isIndexed: boolean): void => {
      const { now } = this
      now.calls++
      now.draws++
      now.triangles += mode === gl.TRIANGLES ? count / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? count - 2 : 0
      for (const buffer of array.vertices) if (buffer) buffer.drawn = this.picture
      if (isIndexed && array.indices) array.indices.drawn = this.picture
    }
    const upload = (width: number, height: number, bytes: number): void => {
      this.now.calls++
      this.now.uploads++
      this.now.uploadKilobytes += (width * height * bytes) / 1024
    }
    const count = (name: keyof PictureCounts) => (): void => {
      this.now.calls++
      this.now[name]++
    }
    const wait = <T>(result: T) => (): T => {
      this.now.waits++
      return result
    }
    const pixel = (type: number): number => (type === gl.UNSIGNED_BYTE ? 4 : type === gl.FLOAT || type === gl.UNSIGNED_INT ? 16 : 2)

    Object.assign(gl, {
      canvas: new EventTarget(),
      getParameter: (what: number) => (what === NAME || what === gl.RENDERER && name !== '' ? name : what === gl.ALIASED_POINT_SIZE_RANGE ? new Float32Array([1, 256]) : what === gl.MAX_TEXTURE_SIZE ? 8192 : [gl.VIEWPORT, gl.COLOR_CLEAR_VALUE, gl.COLOR_WRITEMASK].includes(what) ? new Float32Array(4) : 16),
      getExtension: (name: string) => (name === 'WEBGL_compressed_texture_s3tc' ? { COMPRESSED_RGBA_S3TC_DXT1_EXT: 0x83f1, COMPRESSED_RGBA_S3TC_DXT3_EXT: 0x83f2, COMPRESSED_RGBA_S3TC_DXT5_EXT: 0x83f3 } : name === 'OES_draw_buffers_indexed' ? { colorMaskiOES: () => void this.now.calls++ } : name === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: NAME }
        : !isWhole ? null : name === 'EXT_texture_compression_bptc' ? { COMPRESSED_RGBA_BPTC_UNORM_EXT: 0x8e8c } : name === 'EXT_texture_compression_rgtc' ? { COMPRESSED_RED_GREEN_RGTC2_EXT: 0x8dbd } : name === 'EXT_texture_filter_anisotropic' ? { TEXTURE_MAX_ANISOTROPY_EXT: 0x84fe, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 0x84ff } : null),
      isContextLost: () => false,
      isTexture: (texture: unknown) => Boolean(texture),
      checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE,
      // The device asks a program which uniforms it has: those that its source declares.
      createShader: () => ({ source: '' }),
      shaderSource: (shader: { source: string }, source: string) => void (shader.source = source),
      createProgram: () => made('WebGLProgram', { uniforms: new Map<string, Uniform>(), shaders: [] }),
      getAttachedShaders: ({ shaders }: { shaders: object[] }) => shaders,
      attachShader: ({ uniforms, shaders }: { uniforms: Map<string, Uniform>; shaders: object[] }, shader: { source: string }) => {
        const { source } = shader
        shaders.push(shader)
        for (const [, type, name, size] of source.matchAll(/uniform (?:highp )?(\w+) (\w+)(?:\[(\d+)\])?;/g)) {
          if (source.split(new RegExp(`\\b${name}\\b`)).length > 2) uniforms.set(name!, { name: size ? `${name}[0]` : name!, size: Number(size ?? 1), type: type === 'vec4' ? gl.FLOAT_VEC4 : gl.FLOAT })
        }
      },
      linkProgram: () => {
        this.now.newPrograms++
        this.made.programs++
      },
      getProgramParameter: ({ uniforms }: { uniforms: Map<string, Uniform> }, name: number) => (name === gl.ACTIVE_UNIFORMS ? uniforms.size : true),
      getActiveUniform: ({ uniforms }: { uniforms: Map<string, Uniform> }, at: number) => [...uniforms.values()][at],
      getUniformLocation: () => ({}),
      getProgramInfoLog: () => '',
      getShaderInfoLog: () => '',
      useProgram: count('programs'),
      uniform1i: count('uniforms'), uniform1fv: count('uniforms'), uniform4fv: count('uniforms'),
      createBuffer: (): CountedBuffer => {
        this.now.newBuffers++
        return made('WebGLBuffer', { drawn: -1, again: 0, picture: -1 })
      },
      createTexture: () => {
        this.now.newTextures++
        this.made.textures++
        return made('WebGLTexture', {})
      },
      createVertexArray: (): CountedArray => made('WebGLVertexArrayObject', { indices: null, vertices: [] }),
      createFramebuffer: () => made('WebGLFramebuffer', {}), createRenderbuffer: () => made('WebGLRenderbuffer', {}), createSampler: () => ({}),
      bindVertexArray: (next: CountedArray | null) => {
        this.now.calls++
        this.now.arrays++
        array = next ?? whole
      },
      bindBuffer: (target: number, buffer: CountedBuffer | null) => {
        this.now.calls++
        if (target === gl.ELEMENT_ARRAY_BUFFER) array.indices = buffer
        else bound.set(target, buffer)
      },
      vertexAttribPointer: (location: number) => {
        this.now.calls++
        this.now.attributes++
        array.vertices[location] = bound.get(gl.ARRAY_BUFFER) ?? null
      },
      vertexAttribIPointer: count('attributes'),
      bindTexture: count('textures'),
      bufferData: (target: number, data: number | ArrayBufferView | null, _usage: number, start = 0, length = 0) => fill(target, data, start, length),
      bufferSubData: (target: number, _at: number, data: ArrayBufferView, start = 0, length = 0) => fill(target, data, start, length),
      drawArrays: (mode: number, _first: number, count: number) => draw(mode, count, false),
      drawElements: (mode: number, count: number) => draw(mode, count, true),
      drawArraysInstanced: (mode: number, _first: number, count: number, instances: number) => draw(mode, count * instances, false),
      drawElementsInstanced: (mode: number, count: number, _type: number, _at: number, instances: number) => draw(mode, count * instances, true),
      texSubImage2D: (_target: number, _level: number, _x: number, _y: number, width: number, height: number, _format: number, type: number) => upload(width, height, pixel(type)),
      texSubImage3D: (_target: number, _level: number, _x: number, _y: number, _z: number, width: number, height: number, depth: number, _format: number, type: number) => upload(width, height * depth, pixel(type)),
      compressedTexSubImage2D: (_target: number, _level: number, _x: number, _y: number, width: number, height: number) => upload(width, height, 1),
      getError: wait(0), readPixels: wait(undefined), finish: wait(undefined),
      createQuery: () => ({}),
      ...(isWhole && { fenceSync: () => ({ ready: (this.free = Math.max(performance.now(), this.free) + this.takes) }), getSyncParameter: ({ ready }: { ready: number }) => (performance.now() < ready ? gl.UNSIGNALED : gl.SIGNALED), getInternalformatParameter: () => Int32Array.of(4) }),
    })
    return gl as unknown as WebGL2RenderingContext
  }
}
