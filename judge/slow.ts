import { Session } from 'node:inspector'

interface Node { id: number; callFrame: { functionName: string; url: string }; children?: number[] }
interface Profile { nodes: Node[]; startTime: number; samples: number[]; timeDeltas: number[] }
/** The time below a function called on one way, in microseconds. */
interface Way { name: string; time: number; below: Map<string, Way> }

const PASSED = 500
/** Steps that every way has. */
const PLUMBING = new Set(['UPDATE subsysteminterface', 'update gamelogic', 'updateLatched gamelogic', 'updateStateMachine statemachine', 'updateStateMachine aistatemachine'])

/**
 * Names for each frame above a limit what it spent its time on. The processor profile of all frames is taken, and the way into a slow frame followed from GameLogic::update on as long as one call has
 * more than half of the frame's time: its last step is the cause. What the whole battle has of each cause stands at the end, and what update modules and other parts of GameLogic::update took of the slow frames.
 */
export class SlowFrames {
  private declare readonly limit: number
  private readonly session = new Session()
  private used = process.threadCpuUsage()
  private frames: { frame: number; began: number; ended: number; processor: number }[] = []
  private passed = 0
  private readonly parts = new Map<string, number>()
  private readonly causes = new Map<string, { count: number; time: number; longest: number; frame: number }>()

  /** `limit` in milliseconds of the processor's time. */
  constructor(limit: number) {
    this.limit = limit
    this.session.connect()
    this.session.post('Profiler.enable')
    this.session.post('Profiler.setSamplingInterval', { interval: 250 })
    this.session.post('Profiler.start')
  }

  begin(): void {
    this.used = process.threadCpuUsage()
  }

  end(frame: number, took: number): void {
    const { user, system } = process.threadCpuUsage(this.used)
    const ended = Number(process.hrtime.bigint() / 1000n)
    if (user + system > this.limit * 1000) this.frames.push({ frame, began: ended - took * 1000, ended, processor: (user + system) / 1000 })
    if (++this.passed < PASSED) return
    this.name()
    this.session.post('Profiler.start')
  }

  /** The profile is stopped and thrown away between two frames, so that it does not fill the memory. */
  private name(): void {
    this.session.post('Profiler.stop', (_, result) => { if (this.frames.length) this.read(result.profile as Profile) })
    this.frames = []
    this.passed = 0
  }

  private read({ nodes, startTime, samples, timeDeltas }: Profile): void {
    const above = new Map<number, Node>()
    const byID = new Map(nodes.map(n => [n.id, n]))
    for (const n of nodes) for (const child of n.children ?? []) above.set(child, n)
    let time = startTime, i = 0
    for (const { frame, began, ended, processor } of this.frames) {
      const all: Way = { name: '', time: 0, below: new Map() }
      for (; i < samples.length && time + timeDeltas[i]! <= ended; i++) {
        time += timeDeltas[i]!
        if (time < began) continue
        const names: string[] = []
        for (let n = byID.get(samples[i]!); n; n = above.get(n.id)) {
          const { functionName, url } = n.callFrame
          if (/\/(judge|tools)\//.test(url)) break
          if (functionName !== '(root)') names.push(`${functionName || 'function'}${url ? ` ${url.slice(url.lastIndexOf('/') + 1, -3)}` : ''}`)
        }
        let way = all
        way.time += timeDeltas[i]!
        for (const name of names.reverse()) {
          let next = way.below.get(name)
          if (!next) way.below.set(name, next = { name, time: 0, below: new Map() })
          next.time += timeDeltas[i]!
          way = next
        }
      }
      const milliseconds = (w: Way): string => (w.time / all.time * processor).toFixed(0)
      const steps: string[] = []
      let way = all, largest: Way[]
      while (true) {
        largest = [...way.below.values()].sort((a, b) => b.time - a.time)
        if (!largest.length || largest[0]!.time < all.time / 2) break
        way = largest[0]!
        if (!PLUMBING.has(way.name)) steps.push(way.name)
      }
      const cause = steps.join(' > ') || 'nothing alone'
      const part = (w: Way): void => {
        for (const x of w.below.values()) PLUMBING.has(x.name) ? part(x) : this.parts.set(x.name, (this.parts.get(x.name) ?? 0) + x.time / all.time * processor)
      }
      part(all)
      console.log(`slow${String(frame).padStart(7)}${processor.toFixed(1).padStart(7)} ms  ${cause} ${milliseconds(way)}: ${largest.slice(0, 4).map(w => `${w.name} ${milliseconds(w)}`).join(', ')}`)
      const sum = this.causes.get(cause)
      if (!sum) this.causes.set(cause, { count: 1, time: processor, longest: processor, frame })
      else {
        sum.count++
        sum.time += processor
        if (processor > sum.longest) [sum.longest, sum.frame] = [processor, frame]
      }
    }
  }

  finish(): void {
    this.name()
    this.session.disconnect()
    console.log(` frames above ${this.limit} ms, together, longest, at frame`)
    for (const [cause, { count, time, longest, frame }] of [...this.causes].sort((a, b) => b[1].time - a[1].time))
      console.log(`${String(count).padStart(7)}${time.toFixed(0).padStart(8)}${longest.toFixed(1).padStart(8)}${String(frame).padStart(7)}  ${cause}`)
    console.log(' parts of these frames, together')
    for (const [name, time] of [...this.parts].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${time.toFixed(0).padStart(7)}  ${name}`)
  }
}
