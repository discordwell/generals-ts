// What a browser's memory is taken by: by what Chromium itself says of each of its processes (its own count, "memory-infra"), and by what Linux says of their maps.

import { readFileSync } from 'node:fs'
import type { Browser } from 'playwright'

/** Bytes, by the way to it in Chromium's tree, such as v8/workers/heap */
export type Parts = Map<string, number>

interface Dump { ph: string; pid: number; name: string; args?: { name?: string; dumps?: { allocators?: Record<string, { attrs?: Record<string, { type: string; value: string }> }> } } }

/** Asks all processes at once what they have. Behind a garbage collection in all of them, if one wants it. */
export async function partsOf(browser: Browser, isCollected: boolean): Promise<Map<number, { kind: string; parts: Parts }>> {
  const session = await browser.newBrowserCDPSession()
  try {
    await session.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: {} } })
    await session.send('Tracing.requestMemoryDump', { deterministic: isCollected, levelOfDetail: 'detailed' })
    const done = new Promise<string>(resolve => session.once('Tracing.tracingComplete', ({ stream }) => resolve(stream!)))
    await session.send('Tracing.end')
    const handle = await done, pieces: Buffer[] = []
    for (let isLast = false; !isLast;) {
      const { data, eof, base64Encoded } = await session.send('IO.read', { handle, size: 1 << 22 })
      pieces.push(Buffer.from(data, base64Encoded ? 'base64' : 'utf8'))
      isLast = eof
    }
    await session.send('IO.close', { handle })
    const { traceEvents } = JSON.parse(Buffer.concat(pieces).toString('utf8')) as { traceEvents: Dump[] }, all = new Map<number, { kind: string; parts: Parts }>()
    for (const { ph, pid, name, args } of traceEvents) {
      if (ph === 'M' && name === 'process_name') all.set(pid, { kind: args!.name!, parts: all.get(pid)?.parts ?? new Map() })
      const allocators = ph === 'v' || ph === 'V' ? args?.dumps?.allocators : undefined
      if (!allocators) continue
      const parts = all.get(pid)?.parts ?? new Map<string, number>()
      for (const [way, { attrs }] of Object.entries(allocators)) if (attrs?.size) parts.set(way, parseInt(attrs.size.value, 16))
      all.set(pid, { kind: all.get(pid)?.kind ?? '?', parts })
    }
    return all
  } finally {
    await session.detach()
  }
}

/** The tree down to `deep` steps. Only what has more than `least` bytes. Two ways may say the same bytes: what an owner calls his own lies in a heap too. */
export function treeOf(parts: Parts, deep: number, least: number): [string, number][] {
  interface Node { own: number | null; below: Map<string, Node> }
  const root: Node = { own: null, below: new Map() }
  for (const [way, bytes] of parts) {
    let at = root
    for (const step of way.split('/')) {
      let next = at.below.get(step)
      if (!next) at.below.set(step, (next = { own: null, below: new Map() }))
      at = next
    }
    at.own = bytes
  }
  const sizeOf = ({ own, below }: Node): number => own ?? [...below.values()].reduce((sum, node) => sum + sizeOf(node), 0)
  const sums = new Map<string, number>()
  const walk = (node: Node, above: string, steps: number): void => {
    for (const [step, one] of node.below) {
      const way = `${above}${step.replace(/_?0x[\dA-Fa-f]+/g, '')}` // Each isolate and each heap has its address in its name.
      sums.set(way, (sums.get(way) ?? 0) + sizeOf(one))
      if (steps < deep) walk(one, `${way}/`, steps + 1)
    }
  }
  walk(root, '', 1)
  return [...sums].filter(([, bytes]) => bytes >= least).sort(([a], [b]) => (a < b ? -1 : 1))
}

export interface MapKind { name: string; private: number; shared: number; swapped: number; count: number }
/** Bytes that a process has here, by what they are a map of. Without a name by how large the map is: a memory of WebAssembly is one of its own. */
export function mapsOf(id: number): MapKind[] {
  let text = ''
  try {
    text = readFileSync(`/proc/${id}/smaps`, 'utf8')
  } catch {
    return []
  }
  const all = new Map<string, MapKind>()
  let now: MapKind | null = null
  for (const line of text.split('\n')) {
    const head = /^([\da-f]+)-([\da-f]+) (\S+) \S+ \S+ \d+\s*(.*)$/.exec(line)
    if (head) {
      const size = parseInt(head[2]!, 16) - parseInt(head[1]!, 16), own = head[4]!.replace(/^.*\//, '').replace(/ \(deleted\)$/, '').replace(/[.\d]{6,}|\.[A-Za-z0-9]{6}$/g, '*')
      const name = own || `no name, ${head[3]}, ${size >= 1 << 26 ? 'over 64 MB' : size >= 1 << 22 ? '4 to 64 MB' : size >= 1 << 18 ? '256 KB to 4 MB' : 'small'}`
      now = all.get(name) ?? { name, private: 0, shared: 0, swapped: 0, count: 0 }
      now.count++
      all.set(name, now)
      continue
    }
    const [, field, kilobytes] = /^(\w+):\s+(\d+) kB/.exec(line) ?? []
    if (!now || !field) continue
    if (field.startsWith('Private_')) now.private += 1024 * Number(kilobytes)
    else if (field === 'Pss') now.shared += 1024 * Number(kilobytes)
    else if (field === 'SwapPss') now.swapped += 1024 * Number(kilobytes)
  }
  // What it shares with others in part: all that counts for it, without what is its own.
  for (const map of all.values()) map.shared = Math.max(0, map.shared - map.private)
  return [...all.values()].sort((a, b) => b.private + b.shared + b.swapped - a.private - a.shared - a.swapped)
}

const GIGA = 2 ** 30
/**
 * Bytes that a page's process has here, by what it has them for: Chromium gives its maps names. The objects of all workers lie in the first four gigabytes of V8's sandbox. Each memory of WebAssembly has eight gigabytes of addresses for
 * itself, of which the part behind it is closed: "program" and a number that stays as long as it is there. Behind the objects lie the buffers, and outside of it is what the browser has for itself.
 */
export function sharesOf(id: number): Map<string, number> {
  let text = ''
  try {
    text = readFileSync(`/proc/${id}/smaps`, 'utf8')
  } catch {
    return new Map()
  }
  const maps: { from: number; to: number; rights: string; name: string; bytes: number }[] = []
  for (const line of text.split('\n')) {
    const head = /^([\da-f]+)-([\da-f]+) (\S+) \S+ \S+ \d+\s*(.*)$/.exec(line), here = /^(?:Pss|SwapPss):\s+(\d+) kB/.exec(line)
    if (head) maps.push({ from: parseInt(head[1]!, 16), to: parseInt(head[2]!, 16), rights: head[3]!, name: head[4]!, bytes: 0 })
    else if (here) maps.at(-1)!.bytes += 1024 * Number(here[1])
  }
  const SANDBOX = '[anon:v8-sandbox]', closed = '---p', first = maps.find(({ name, rights }) => name === SANDBOX && rights !== closed)?.from ?? 0, begin = first - first % (4 * GIGA)
  const shares = new Map<string, number>()
  for (const [at, { from, to, rights, name, bytes }] of maps.entries()) {
    if (bytes === 0) continue
    const next = maps[at + 1], isProgram = name === SANDBOX && from >= begin + 4 * GIGA && next?.from === to && next.rights === closed && next.to - from > 7 * GIGA
    const what = isProgram ? `program ${Math.round((from - begin) / GIGA)}` : name === SANDBOX && from < begin + 4 * GIGA ? 'objects' : first > 0 && from >= begin && from < begin + 1024 * GIGA ? 'buffers'
      : name === '[anon:partition_alloc]' || name === '[heap]' ? "the browser's own" : /chrom|headless/i.test(name) ? "the browser's program" : rights.includes('x') ? 'code' : name.includes('shared') || rights.endsWith('s') ? 'shared' : 'other'
    shares.set(what, (shares.get(what) ?? 0) + bytes)
  }
  return shares
}
