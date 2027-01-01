// The small net that makes pictures larger (rust/enlarge/src/net.rs says how it is built) on the graphics card, by WebGPU. It goes in slices of a few milliseconds, since the game draws on the same card.

/** WebGPU as far as it is used here: TypeScript does not know it yet. */
type Gpu = any

/** A slice may take so many milliseconds. */
const SLICE = 3
/** Rows that a slice has at least */
const LEAST = 4

/**
 * Points on a side of a piece. The net has seven tables with 48 numbers for each point, so a picture of 1024 by 1024 at once took 0.7 GB of the card, as much as the whole game beside it. A piece takes a seventh of that.
 */
const PIECE = 384

/** How far apart two points may lie of which one still hangs on the other: a step for each layer of three by three */
const reach = (blocks: number): number => 3 * blocks + 3

/**
 * A picture in pieces, each with what lies around it, so that every point comes out as if all had been made at once. `goes`: the bit 1 for a picture that goes on with its other side to the right, 2 for one that does upwards.
 * `make` makes one piece larger.
 */
export async function inPieces(points: Uint8Array, width: number, height: number, goes: number, scale: number, around: number, most: number, make: (points: Uint8Array, width: number, height: number, goes: number) => Promise<Uint8Array>): Promise<Uint8Array> {
  const cut = (size: number, goes: boolean): { at: number; count: number; before: number; after: number }[] => {
    if (size <= most) return [{ at: 0, count: size, before: 0, after: 0 }]
    return Array.from({ length: Math.ceil(size / most) }, (_, i) => {
      const at = i * most, count = Math.min(most, size - at)
      return { at, count, before: goes ? around : Math.min(around, at), after: goes ? around : Math.min(around, size - at - count) }
    })
  }
  const across = cut(width, (goes & 1) !== 0), down = cut(height, (goes & 2) !== 0)
  if (across.length * down.length === 1) return make(points, width, height, goes)
  const all = new Uint8Array(4 * width * height * scale * scale), from = new Uint32Array(points.buffer, points.byteOffset, width * height)
  for (const y of down) for (const x of across) {
    const [wide, high] = [x.before + x.count + x.after, y.before + y.count + y.after], piece = new Uint32Array(wide * high)
    for (let row = 0; row < high; row++) {
      const line = (y.at - y.before + row + height) % height * width
      for (let column = 0; column < wide; column++) piece[row * wide + column] = from[line + (x.at - x.before + column + width) % width]!
    }
    // A side that is whole goes on as the picture does.
    const made = await make(new Uint8Array(piece.buffer), wide, high, (across.length === 1 ? goes & 1 : 0) | (down.length === 1 ? goes & 2 : 0)), long = 4 * scale * x.count
    for (let row = 0; row < scale * y.count; row++) {
      const at = 4 * ((scale * y.before + row) * scale * wide + scale * x.before)
      all.set(made.subarray(at, at + long), 4 * ((scale * y.at + row) * scale * width + scale * x.at))
    }
  }
  return all
}

const head = (hasHalf: boolean, inputs: number, outputs: number, side: number): string => `${hasHalf ? 'enable f16;\nalias real = f16;' : 'alias real = f32;'}
alias four = vec4<real>;
alias grid = mat4x4<real>;
struct Size { width: i32, height: i32, first: i32, goes: i32 }
@group(0) @binding(0) var<uniform> size: Size;
@group(0) @binding(1) var<storage, read> weights: array<grid>;
@group(0) @binding(2) var<storage, read> more: array<four>;
const INPUTS = ${inputs}u;
const OUTPUTS = ${outputs}u;
const SIDE = ${side};
fn beside(at: i32, length: i32, goes: bool) -> i32 {
  if (goes) { return (at + length) % length; }
  return clamp(at, 0, length - 1);
}
fn half(x: four) -> four { return four(1.0) / (four(1.0) + exp(-clamp(x, four(-10.0), four(10.0)))); }
`
/** \`read\` gives the numbers of a point, \`write\` takes those of the next layer. */
const body = (read: string, write: string, more: string): string => `
${more}
@compute @workgroup_size(8, 4)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = i32(id.x);
  let y = i32(id.y) + size.first;
  if (x >= size.width || y >= size.height) { return; }
  var sums: array<four, OUTPUTS>;
  for (var o = 0u; o < OUTPUTS; o++) { sums[o] = more[o]; }
  var next = 0u;
  for (var row = 0; row < SIDE; row++) {
    let line = beside(y + row - SIDE / 2, size.height, (size.goes & 2) != 0) * size.width;
    for (var column = 0; column < SIDE; column++) {
      let there = u32(line + beside(x + column - SIDE / 2, size.width, (size.goes & 1) != 0));
      for (var i = 0u; i < INPUTS; i++) {
        let number = ${read};
        for (var o = 0u; o < OUTPUTS; o++) {
          sums[o] += weights[next] * number;
          next++;
        }
      }
    }
  }
  let here = u32(y * size.width + x);
  ${write}
}`
const buffer = (at: number, name: string, kind = 'four', isRead = true): string => `@group(0) @binding(${at}) var<storage, ${isRead ? 'read' : 'read_write'}> ${name}: array<${kind}>;\n`

interface Layer { weights: Gpu; more: Gpu }

/** The graphics card by WebGPU, if there is one and it is no processor that does as if. */
export async function adapterForNet(): Promise<Gpu | null> {
  const adapter: Gpu = await (navigator as Gpu).gpu?.requestAdapter({ powerPreference: 'high-performance' })
  return adapter && !(adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter) && !/swiftshader|llvmpipe/i.test(`${adapter.info?.architecture} ${adapter.info?.description}`) ? adapter : null
}

export class GpuNet {
  private readonly device: Gpu
  private readonly hasHalf: boolean
  private readonly groups: number
  /** So many times as large a picture becomes. */
  readonly scale: number
  private readonly layers: { first: Layer; blocks: [Layer, Layer, Layer][]; behind: Layer; all: Layer; last: Layer }
  private readonly size: Gpu
  private readonly pipelines: Record<'first' | 'bend' | 'keep' | 'weigh' | 'plain' | 'join' | 'last', Gpu>
  private rows = 16
  /** Whoever waits for the card so long leaves it to the game for as long again, times this. */
  rest = 3
  /** Points on a side of what is made at once. */
  piece = PIECE
  isLost = false

  /** Null where there is no WebGPU. */
  static async open(file: ArrayBuffer): Promise<GpuNet | null> {
    try {
      const adapter = await adapterForNet()
      if (!adapter) return null
      const hasHalf = adapter.features.has('shader-f16')
      const device: Gpu = await adapter.requestDevice({ requiredFeatures: hasHalf ? ['shader-f16'] : [] })
      const net = new GpuNet(device, hasHalf, file)
      // WebGPU does not throw when a shader is wrong, it answers with nothing. A grey picture stays grey.
      const grey = await net.run(new Uint8Array(4 * 16 * 16).fill(128), 16, 16, 3)
      if (grey.some((part, i) => i % 4 < 3 && Math.abs(part - 128) > 13)) throw new Error('It gives something else than on the processor.')
      return net
    } catch (error) {
      console.warn('The net does not run on the graphics card.', error)
      return null
    }
  }

  private constructor(device: Gpu, hasHalf: boolean, file: ArrayBuffer) {
    this.device = device
    this.hasHalf = hasHalf
    void device.lost.then(() => (this.isLost = true))
    const words = new Uint32Array(file, 4, 4), [kind, blocks, width, scale] = words as unknown as [number, number, number, number]
    if (String.fromCharCode(...new Uint8Array(file, 0, 4)) !== 'NET2' || kind !== 1 || width % 4 !== 0 || scale > 4) throw new Error('This net only runs on the processor.')
    this.groups = width / 4
    this.scale = scale
    const halves = new Uint16Array(file, 20)
    let at = 0
    const layer = (inputs: number, outputs: number, side: number): Layer => {
      const [from, to, places] = [Math.ceil(inputs / 4), outputs / 4, side * side]
      // As the shader goes through them: for each place, for four inputs, for four outputs a grid of four by four.
      const weights = new Uint16Array(places * from * to * 16), more = halves.slice(at + inputs * outputs * places, at + inputs * outputs * places + outputs)
      for (let o = 0; o < outputs; o++) for (let i = 0; i < inputs; i++) for (let k = 0; k < places; k++) weights[((k * from + (i >> 2)) * to + (o >> 2)) * 16 + (i & 3) * 4 + (o & 3)] = halves[at + (o * inputs + i) * places + k]!
      at += outputs * (inputs * places + 1)
      return { weights: this.put(weights), more: this.put(more) }
    }
    const first = layer(3, width, 3), own = Array.from({ length: blocks }, () => [layer(width, width, 3), layer(width, width, 3), layer(width, width, 3)] as [Layer, Layer, Layer])
    this.layers = { first, blocks: own, behind: layer(width, width, 3), all: layer(4 * width, width, 1), last: layer(width, 3 * scale * scale, 3) }
    this.size = device.createBuffer({ size: 16, usage: 0x40 | 0x8 }) // UNIFORM, COPY_DST

    const { groups } = this, each = (write: string): string => `for (var o = 0u; o < OUTPUTS; o++) { ${write} }`
    const make = (inputs: number, outputs: number, side: number, read: string, write: string, more: string): Gpu =>
      device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: head(hasHalf, inputs, outputs, side) + body(read, write, more) }), entryPoint: 'main' } })
    const io = buffer(3, 'read_from') + buffer(4, 'write_to', 'four', false), read = 'read_from[there * INPUTS + i]'
    this.pipelines = {
      first: make(1, groups, 3, 'four(four(unpack4x8unorm(read_from[there])).xyz, 0.0)', each('write_to[here * OUTPUTS + o] = sums[o];'), buffer(3, 'read_from', 'u32') + buffer(4, 'write_to', 'four', false)),
      bend: make(groups, groups, 3, read, each('write_to[here * OUTPUTS + o] = sums[o] * half(sums[o]);'), io),
      keep: make(groups, groups, 3, read, each('write_to[here * OUTPUTS + o] = sums[o] * half(sums[o]); other[here * OUTPUTS + o] = sums[o];'), io + buffer(5, 'other', 'four', false)),
      weigh: make(groups, groups, 3, read, each('write_to[here * OUTPUTS + o] = (sums[o] + other[here * OUTPUTS + o]) * (half(sums[o]) - four(0.5));'), io + buffer(5, 'other')),
      plain: make(groups, groups, 3, read, each('write_to[here * OUTPUTS + o] = sums[o];'), io),
      join: make(4 * groups, groups, 1, 'join(there, i)', each('write_to[here * OUTPUTS + o] = sums[o];'), io + buffer(5, 'two') + buffer(6, 'three') + buffer(7, 'fourth') + `
fn join(there: u32, i: u32) -> four {
  let at = there * ${groups}u + i % ${groups}u;
  switch (i / ${groups}u) {
    case 0u: { return read_from[at]; }
    case 1u: { return two[at]; }
    case 2u: { return three[at]; }
    default: { return fourth[at]; }
  }
}`),
      last: make(groups, 3 * scale * scale / 4, 3, read, `
  for (var inside = 0u; inside < ${scale * scale}u; inside++) {
    let red = inside;
    let green = inside + ${scale * scale}u;
    let blue = inside + ${2 * scale * scale}u;
    let colour = vec4<f32>(f32(sums[red / 4u][red % 4u]), f32(sums[green / 4u][green % 4u]), f32(sums[blue / 4u][blue % 4u]), 1.0);
    write_to[(u32(y) * ${scale}u + inside / ${scale}u) * u32(size.width) * ${scale}u + u32(x) * ${scale}u + inside % ${scale}u] = pack4x8unorm(colour);
  }`, buffer(3, 'read_from') + buffer(4, 'write_to', 'u32', false)),
    }
  }

  /** Numbers of 16 bits, or as 32 where the card has no others. */
  private put(halves: Uint16Array): Gpu {
    const from = this.hasHalf ? halves : Float32Array.from(halves, fromHalf)
    const made = this.device.createBuffer({ size: from.byteLength, usage: 0x80 | 0x8 }) // STORAGE, COPY_DST
    this.device.queue.writeBuffer(made, 0, from)
    return made
  }

  /** A picture of four bytes for each point, `scale` times as large. */
  run(points: Uint8Array, width: number, height: number, goes: number): Promise<Uint8Array> {
    return inPieces(points, width, height, goes, this.scale, reach(this.layers.blocks.length), this.piece, (...piece) => this.runPiece(...piece))
  }
  private async runPiece(points: Uint8Array, width: number, height: number, goes: number): Promise<Uint8Array> {
    const { device, pipelines, layers, scale } = this, { queue } = device
    const STORAGE = 0x80, FROM = 0x4, TO = 0x8
    const made: Gpu[] = []
    const room = (size: number, usage = STORAGE): Gpu => {
      const buffer = device.createBuffer({ size, usage })
      made.push(buffer)
      return buffer
    }
    const numbers = width * height * this.groups * 4 * (this.hasHalf ? 2 : 4), large = 4 * width * height * scale * scale
    try {
      const own = room(4 * width * height, STORAGE | TO)
      queue.writeBuffer(own, 0, points)
      const [begun, early, late, one, two, three, four] = Array.from({ length: 7 }, () => room(numbers))
      const layer = async (pipeline: Gpu, { weights, more }: Layer, ...buffers: Gpu[]): Promise<void> => {
        const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [this.size, weights, more, ...buffers].map((buffer, binding) => ({ binding, resource: { buffer } })) })
        for (let first = 0; first < height;) {
          const rows = Math.min(this.rows, height - first)
          queue.writeBuffer(this.size, 0, new Int32Array([width, height, first, goes]))
          const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass()
          pass.setPipeline(pipeline)
          pass.setBindGroup(0, group)
          pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(rows / 4))
          pass.end()
          const start = performance.now()
          queue.submit([encoder.finish()])
          await queue.onSubmittedWorkDone()
          if (this.isLost) throw new Error('The card is lost.')
          const took = performance.now() - start
          first += rows
          // Twice as many or half as many the next time, and in between as they were.
          if (took > 1.5 * SLICE) this.rows = Math.max(LEAST, this.rows >> 1)
          else if (took < 0.6 * SLICE && rows === this.rows) this.rows = Math.min(1024, this.rows << 1)
          if (this.rest > 0) await new Promise(resolve => setTimeout(resolve, took * this.rest))
        }
      }
      await layer(pipelines.first, layers.first, own, begun)
      let now = begun, next = two
      for (const [i, [a, b, c]] of layers.blocks.entries()) {
        if (i === layers.blocks.length - 1) await layer(pipelines.keep, a, now, three, late)
        else await layer(pipelines.bend, a, now, three)
        await layer(pipelines.bend, b, three, four)
        const to = i === 0 ? early : next
        await layer(pipelines.weigh, c, four, to, now)
        ;[now, next] = [to, i === 0 ? next : next === two ? one : two]
      }
      await layer(pipelines.plain, layers.behind, now, three)
      await layer(pipelines.join, layers.all, begun, four, three, early, late)
      const result = room(large, STORAGE | FROM), back = room(large, 0x1 | TO) // MAP_READ
      await layer(pipelines.last, layers.last, four, result)
      const encoder = device.createCommandEncoder()
      encoder.copyBufferToBuffer(result, 0, back, 0, large)
      queue.submit([encoder.finish()])
      await back.mapAsync(1)
      return new Uint8Array(back.getMappedRange().slice(0))
    } finally {
      for (const buffer of made) buffer.destroy()
    }
  }
}

function fromHalf(half: number): number {
  const sign = half & 0x8000 ? -1 : 1, exponent = half >> 10 & 31, rest = half & 1023
  return sign * (exponent === 0 ? rest * 2 ** -24 : (1 + rest / 1024) * 2 ** (exponent - 15))
}
