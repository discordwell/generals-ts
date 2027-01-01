// What a browser takes of this machine, by what Linux says of its processes: memory of each, and the time of the processor of each thread.

import { readdirSync, readFileSync } from 'node:fs'

const read = (path: string): string => {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return '' // It has ended meanwhile.
  }
}

export interface Process { id: number; kind: string }

/** All that `parent` has started, and what these have started. */
export function below(parent: number): Process[] {
  const children = new Map<number, number[]>()
  for (const name of readdirSync('/proc')) {
    const stat = /^\d+$/.test(name) ? read(`/proc/${name}/stat`) : '', above = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])
    if (stat !== '') children.set(above, [...(children.get(above) ?? []), Number(name)])
  }
  const all: Process[] = []
  const walk = (id: number): void => {
    for (const child of children.get(id) ?? []) {
      const line = read(`/proc/${child}/cmdline`), [, kind = 'browser'] = /--utility-sub-type=(\w+)/.exec(line) ?? /--type=([\w-]+)/.exec(line) ?? []
      if (/^\S*(chrom|headless)/i.test(line)) all.push({ id: child, kind })
      walk(child)
    }
  }
  walk(parent)
  return all
}

/** Megabytes that would be free without it: what it shares with others counts in part, and what this machine has put onto its disk meanwhile counts as if it were here. */
export function megabytesOf(id: number): number {
  const all = read(`/proc/${id}/smaps_rollup`), sizeOf = (name: string): number => Number(new RegExp(`^${name}:\\s+(\\d+)`, 'm').exec(all)?.[1] ?? 0) / 1024
  return sizeOf('Pss') + sizeOf('SwapPss')
}

/** The highest moment of a browser: what comes and goes between two looks. */
export class Peak {
  private readonly timer: ReturnType<typeof setInterval>
  private readonly began = performance.now()
  private most = { all: 0, at: 0, parts: '' }
  constructor(parent: number) {
    let next = 0, all: Process[] = []
    this.timer = setInterval(() => {
      const begun = performance.now()
      if (begun < next) return
      if (begun > this.looked) [all, this.looked] = [below(parent), begun + 5000]
      const each = all.map(({ id, kind }) => ({ kind, megabytes: megabytesOf(id) })), sum = each.reduce((sum, { megabytes }) => sum + megabytes, 0)
      next = performance.now() + 9 * (performance.now() - begun) // It costs the kernel some milliseconds for each gigabyte, and shall not disturb what it measures.
      if (sum > this.most.all) this.most = { all: sum, at: (begun - this.began) / 1000, parts: each.filter(({ megabytes }) => megabytes >= 30).map(({ kind, megabytes }) => `${kind} ${megabytes.toFixed(0)}`).join(', ') }
    }, 250)
  }
  private looked = 0
  /** Since it was asked last */
  take(): { megabytes: number; text: string } {
    const { all, at, parts } = this.most
    this.most = { all: 0, at: 0, parts: '' }
    return { megabytes: all, text: `${all.toFixed(0)} MB, ${at.toFixed(0)} s after the browser was asked for: ${parts}` }
  }
  end(): void { clearInterval(this.timer) }
}

/** Milliseconds that each thread has had of a processor, by its number. */
export function threadsOf(id: number): Map<number, { name: string; milliseconds: number }> {
  const threads = new Map<number, { name: string; milliseconds: number }>()
  let names: string[] = []
  try {
    names = readdirSync(`/proc/${id}/task`)
  } catch {
    return threads
  }
  for (const name of names) {
    const spent = read(`/proc/${id}/task/${name}/schedstat`).split(' ')[0]
    if (spent) threads.set(Number(name), { name: read(`/proc/${id}/task/${name}/comm`).trim(), milliseconds: Number(spent) / 1e6 })
  }
  return threads
}
