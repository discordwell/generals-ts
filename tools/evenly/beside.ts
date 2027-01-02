// A page beside the game that takes a part of the graphics card for itself, as a streaming program, another window or a film does: for tools/evenly.ts --beside. It draws nothing that anybody sees, 60 times a second, and finds out by itself how much of it takes the card so long.

import { type Browser, chromium, type Page } from 'playwright'

const WIDTH = 1920, HEIGHT = 1080
declare const beside: { part: number; takes: number; rounds: number; turns: number[] }

/** In that page. `rounds` is how often the shader goes round for a point: that is what a picture costs. */
function begin([width, height]: [width: number, height: number]): void {
  const gl = new OffscreenCanvas(width, height).getContext('webgl2', { powerPreference: 'high-performance' })!, program = gl.createProgram()
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }'],
    [gl.FRAGMENT_SHADER, 'precision highp float; uniform int rounds; uniform float turn; out vec4 color; void main() { vec2 at = gl_FragCoord.xy / 700.; for (int i = 0; i < rounds; i++) at = fract(vec2(at.x * at.x - at.y * at.y, 2. * at.x * at.y) * 1.7 + vec2(.31, turn)); color = vec4(at, 0, 1); }'],
  ] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, `#version 300 es\n${source}`)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  const rounds = gl.getUniformLocation(program, 'rounds'), turn = gl.getUniformLocation(program, 'turn'), it = { part: 0, takes: 0, rounds: 20, turns: [] as number[] }
  Object.assign(window, { beside: it })
  const draw = (): void => {
    gl.uniform1i(rounds, it.rounds)
    gl.uniform1f(turn, performance.now() % 1000 / 1000)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /** Until the card has done it */
  const done = async (): Promise<number> => {
    const from = performance.now(), fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!
    gl.flush()
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(next => { const { port1, port2 } = new MessageChannel(); port1.onmessage = next; port2.postMessage(0) })
    gl.deleteSync(fence)
    return performance.now() - from
  }
  const STEP = 1000 / 60
  void (async () => {
    for (let due = performance.now(); ; due = Math.max(due + STEP, performance.now() - STEP)) {
      await new Promise(next => setTimeout(next, Math.max(0, due - performance.now())))
      if (it.part === 0) continue
      const from = performance.now()
      draw()
      await done()
      it.turns.push(performance.now() - from)
    }
  })()
  // Measured with the card at work all the time, for one that has little to do goes slower.
  Object.assign(window, { async find(part: number) {
    const wanted = part * STEP
    for (let tries = 0; tries < 12; tries++) {
      const took: number[] = []
      for (let i = 0; i < 20; i++) {
        draw()
        took.push(await done())
      }
      it.takes = took.sort((a, b) => a - b)[10]!
      if (Math.abs(it.takes / wanted - 1) < 0.05) break
      it.rounds = Math.max(1, Math.round(it.rounds * Math.min(Math.max(wanted / it.takes, 0.2), 5)))
    }
    return { rounds: it.rounds, takes: it.takes }
  } })
}

export class Beside {
  private readonly browser: Browser
  private readonly page: Page
  private constructor(browser: Browser, page: Page) { this.browser = browser; this.page = page }
  /** Before the game is there, so that it has the card for itself while it finds out what it needs. */
  static async open(part: number, words: readonly string[], channel?: string): Promise<Beside> {
    const browser = await chromium.launch({ ...(channel && { channel }), args: [...words, '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] }), page = await browser.newPage()
    await page.evaluate(begin, [WIDTH, HEIGHT] as [number, number])
    const { rounds, takes } = await page.evaluate(part => (window as unknown as { find(part: number): Promise<{ rounds: number; takes: number }> }).find(part), part)
    console.log(`beside the game: a page that takes the card ${takes.toFixed(1)} ms 60 times a second, with ${rounds} rounds for a point of ${WIDTH}x${HEIGHT}`)
    return new Beside(browser, page)
  }
  takes(part: number): Promise<void> { return this.page.evaluate(part => void Object.assign(beside, { part, turns: [] }), part) }
  /** How many pictures it got done since, and how long one took in the middle, with the game beside it */
  async had(): Promise<string> {
    const turns = await this.page.evaluate(() => beside.turns)
    return `${turns.length} of its pictures, ${(turns.sort((a, b) => a - b)[turns.length >> 1] ?? 0).toFixed(1)} ms each in the middle`
  }
  close(): Promise<void> { return this.browser.close() }
}
