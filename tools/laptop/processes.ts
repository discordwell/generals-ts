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
