import { Session } from 'node:inspector'
import { PerformanceObserver } from 'node:perf_hooks'
import { writeFileSync } from 'node:fs'
import { G } from '../src/engine/all.ts'
import { SlowFrames } from './slow.ts'

/**
 * How long the frames take, in milliseconds (`processor` is the mean without what other programs took), and the garbage collector's pauses: one line for each so many frames.
 * With `profile` ("12000-14000:out.cpuprofile") the processor profile of these frames is written, and in it, as `frames`, when each of them began and ended.
 * With `limit` each frame that takes the processor longer is named with what it spent its time on.
 */
export class Speed {
  private declare readonly times: Float64Array
  private count = 0
  private began = 0
  private used = process.threadCpuUsage()
  private pauses: number[] = []
  private readonly frames: [number, number][] = []
  private declare readonly observer: PerformanceObserver
  private readonly profile: { from: number; to: number; file: string; session: Session } | null = null
  private readonly slow: SlowFrames | null = null

  constructor(every: number, profile?: string, limit?: string) {
    if (limit) this.slow = new SlowFrames(Number(limit))
    this.times = new Float64Array(every)
    this.observer = new PerformanceObserver(list => { for (const e of list.getEntries()) this.pauses.push(e.duration) })
    this.observer.observe({ entryTypes: ['gc'] })
    if (profile) {
      const [, from, to, file] = /^(\d+)-(\d+):(.+)$/.exec(profile)!
      this.profile = { from: Number(from), to: Number(to), file: file!, session: new Session() }
      this.profile.session.connect()
      this.profile.session.post('Profiler.enable')
      this.profile.session.post('Profiler.setSamplingInterval', { interval: 500 })
    }
    console.log('   frame objects processor    mean     50%     95%     99%  longest | pauses   sum longest | heap MB')
  }

  begin(): void {
    if (this.profile && G.TheGameLogic!.getFrame() === this.profile.from) this.profile.session.post('Profiler.start')
    if (this.count === 0) this.used = process.threadCpuUsage()
    this.slow?.begin()
    this.began = performance.now()
  }

  async end(): Promise<void> {
    const took = performance.now() - this.began
    this.times[this.count++] = took
    this.slow?.end(G.TheGameLogic!.getFrame(), took)
    if (this.profile) {
      const now = Number(process.hrtime.bigint() / 1000n)
      this.frames.push([now - took * 1000, now])
    }
    if (this.profile && G.TheGameLogic!.getFrame() === this.profile.to) {
      const { session, file } = this.profile
      session.post('Profiler.stop', (_, result) => writeFileSync(file, JSON.stringify({ ...result.profile, frames: this.frames })))
    }
    if (this.count === this.times.length) await this.report()
  }

  private async report(): Promise<void> {
    const { user, system } = process.threadCpuUsage(this.used)
    await new Promise(resolve => setImmediate(resolve)) // the observer is called here
    const t = this.times.slice(0, this.count).sort()
    if (!t.length) return
    const at = (part: number): string => t[Math.min(t.length - 1, Math.floor(t.length * part))]!.toFixed(2).padStart(8)
    const sum = (a: ArrayLike<number>): number => Array.prototype.reduce.call(a, (x, y) => (x as number) + (y as number), 0) as number
    const { heapUsed, external, arrayBuffers } = process.memoryUsage()
    let objects = 0
    for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) objects++
    console.log(`${String(G.TheGameLogic!.getFrame()).padStart(8)}${String(objects).padStart(8)}${((user + system) / 1000 / this.count).toFixed(2).padStart(10)}${(sum(t) / t.length).toFixed(2).padStart(8)}${at(0.5)}${at(0.95)}${at(0.99)}${at(1)} |` +
      `${String(this.pauses.length).padStart(7)}${sum(this.pauses).toFixed(0).padStart(6)}${Math.max(0, ...this.pauses).toFixed(1).padStart(8)} | ${((heapUsed + external + arrayBuffers) / 1e6).toFixed(0)}`)
    this.count = 0
    this.pauses = []
  }

  async finish(): Promise<void> {
    await this.report()
    this.slow?.finish()
    this.observer.disconnect()
  }
}
