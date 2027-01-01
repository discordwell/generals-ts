// What a worker's memory is taken by: reads a heap snapshot of Chromium's as it comes, which may have a gigabyte, and adds it up.

/** Numbers that come one after the other, as many as there are. */
class Numbers {
  all = new Float64Array(1 << 20)
  length = 0
  push(number: number): void {
    if (this.length === this.all.length) {
      const more = new Float64Array(2 * this.length)
      more.set(this.all)
      this.all = more
    }
    this.all[this.length++] = number
  }
}

export class Snapshot {
  private head = ''
  private readonly nodes = new Numbers()
  private readonly edges = new Numbers()
  private tail = ''
  private part: 'head' | 'nodes' | 'between' | 'edges' | 'tail' = 'head'
  private number = 0
  private isNumber = false

  /** A piece of its text. */
  hear(text: string): void {
    let at = 0
    while (at < text.length) {
      if (this.part === 'head' || this.part === 'between') {
        // The marks may lie across two pieces.
        const mark = this.part === 'head' ? '"nodes":[' : '"edges":[', all = this.head + text.slice(at), found = all.indexOf(mark)
        if (found < 0) {
          this.head = all
          return
        }
        at = text.length - (all.length - found - mark.length)
        if (this.part === 'head') this.meta = JSON.parse(`${all.slice(0, found).replace(/,\s*$/, '')}}`) as Meta
        this.head = ''
        this.part = this.part === 'head' ? 'nodes' : 'edges'
      } else if (this.part === 'tail') {
        this.tail += text.slice(at)
        return
      } else {
        const list = this.part === 'nodes' ? this.nodes : this.edges
        for (; at < text.length; at++) {
          const code = text.charCodeAt(at)
          if (code >= 48 && code <= 57) {
            this.number = this.number * 10 + code - 48
            this.isNumber = true
          } else {
            if (this.isNumber) list.push(this.number)
            this.number = 0
            this.isNumber = false
            if (code === 93) { // ]
              this.part = this.part === 'nodes' ? 'between' : 'tail'
              at++
              break
            }
          }
        }
      }
    }
  }
  private meta: Meta | null = null

  /** Bytes by class, by the way on which each thing is reached first from the beginning, as far as `deep` names, and those of buffers and lists by the class and the field that has them. Of each the largest. */
  sum(deep: number, most: number): { all: number; classes: [string, number, number][]; ways: [string, number][]; holders: [string, number, number][]; buffers: [string, number][] } {
    const { node_fields, node_types, edge_fields, edge_types } = this.meta!.snapshot.meta
    const strings = JSON.parse(this.tail.slice(this.tail.indexOf('"strings":') + 10, this.tail.lastIndexOf(']') + 1)) as string[]
    const nodes = this.nodes.all, edges = this.edges.all, wide = node_fields.length, high = edge_fields.length, count = this.nodes.length / wide
    const [TYPE, NAME, SIZE, EDGES] = ['type', 'name', 'self_size', 'edge_count'].map(name => node_fields.indexOf(name)) as [number, number, number, number]
    const [KIND, LABEL, TO] = ['type', 'name_or_index', 'to_node'].map(name => edge_fields.indexOf(name)) as [number, number, number]
    const kinds = node_types[0] as string[], ways = edge_types[0] as string[], WEAK = ways.indexOf('weak'), ELEMENT = ways.indexOf('element'), HIDDEN = ways.indexOf('hidden')
    const first = new Float64Array(count + 1)
    for (let i = 0; i < count; i++) first[i + 1] = first[i]! + nodes[i * wide + EDGES]! * high
    const above = new Int32Array(count).fill(-1), by = new Float64Array(count), line = new Int32Array(count)
    let end = 1
    above[0] = 0
    for (let at = 0; at < end; at++) {
      const node = line[at]!
      for (let edge = first[node]!; edge < first[node + 1]!; edge += high) {
        const to = edges[edge + TO]! / wide
        if (edges[edge + KIND] === WEAK || above[to] !== -1) continue
        above[to] = node
        by[to] = edge
        line[end++] = to
      }
    }
    const nameOf = (node: number): string => `${strings[nodes[node * wide + NAME]!]}`.slice(0, 60)
    const wayOf = (node: number): string => {
      const names: string[] = []
      for (let at = node; at > 0; at = above[at]!) {
        const edge = by[at]!, kind = edges[edge + KIND]!
        if (kind !== ELEMENT && kind !== HIDDEN) names.push(strings[edges[edge + LABEL]!]!)
        else if (names.at(-1) !== '[]') names.push('[]')
      }
      const named = names.reverse().filter(name => !/^(elements|properties|table|context|previous|global|native_context|extension|backing_store|<symbol.*)$/.test(name)), global = named.findIndex(name => name.endsWith('global_object'))
      return named.slice(global + 1).slice(0, deep).join('.')
    }
    const TYPED = /^(D3DPOINTER|ArrayBuffer|SharedArrayBuffer|DataView|Array|Map|Set|(Uint|Int|Float|BigInt|BigUint)\d+(Clamped)?Array|system \/.*)$/
    /** What has it, past the array that it is a part of: `_MeshClass.Model` */
    const holderOf = (node: number): string => {
      let at = node, field = ''
      for (; at > 0; at = above[at]!) {
        const edge = by[at]!, kind = edges[edge + KIND]!, over = above[at]!
        if (kind !== ELEMENT && kind !== HIDDEN) {
          const name = strings[edges[edge + LABEL]!]!
          if (!/^(elements|properties|table|buffer|backing_store)$/.test(name)) field = name
        }
        if (kinds[nodes[over * wide + TYPE]!] === 'object' && !TYPED.test(nameOf(over))) return `${nameOf(over)}.${field}`
      }
      return field
    }
    const classes = new Map<string, [number, number]>(), byWay = new Map<string, number>(), byHolder = new Map<string, [number, number]>(), buffers: [string, number][] = []
    let all = 0
    for (let node = 0; node < count; node++) {
      const size = nodes[node * wide + SIZE]!
      if (size === 0) continue
      all += size
      const kind = kinds[nodes[node * wide + TYPE]!]!, name = kind === 'object' || kind === 'native' ? nameOf(node) : `(${kind})`, sum = classes.get(name) ?? [0, 0]
      classes.set(name, [sum[0] + size, sum[1] + 1])
      if (above[node] !== -1 && (name === '(array)' || name === '(number)' || TYPED.test(name))) {
        const holder = `${name.startsWith('(') ? name : 'buffers'} ${holderOf(node)}`, sum = byHolder.get(holder) ?? [0, 0]
        byHolder.set(holder, [sum[0] + size, sum[1] + 1])
      }
      const way = above[node] === -1 ? 'nobody' : wayOf(node)
      byWay.set(way, (byWay.get(way) ?? 0) + size)
      if (size > 2e6) buffers.push([`${name} ${way}`, size])
    }
    const largest = (sums: Map<string, [number, number]>): [string, number, number][] => [...sums].map(([name, [size, count]]) => [name, size, count] as [string, number, number]).sort((a, b) => b[1] - a[1]).slice(0, most)
    return {
      all, classes: largest(classes), holders: largest(byHolder),
      ways: [...byWay].sort((a, b) => b[1] - a[1]).slice(0, most), buffers: buffers.sort((a, b) => b[1] - a[1]).slice(0, most),
    }
  }
}

interface Meta { snapshot: { meta: { node_fields: string[]; node_types: (string | string[])[]; edge_fields: string[]; edge_types: (string | string[])[] } } }
