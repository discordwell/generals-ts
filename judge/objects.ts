// Every object of the game in each of its states, ours against the reference's picture, by numbers.
//
//   node judge/objects.ts plan TEMPLATES OUT --map NAME --place X,Y,SIZE [--sky 0] [--only TEXT] [--without TEXT] [--all] [--act move,0.3] [--from 30]    writes a folder below OUT for each run of the game: its orders and a list of what stands where
//   node judge/objects.ts compare REFERENCE OURS [--worst 40]  writes a line for each cell into OURS/scores.txt, the worst first, and their pictures into OURS/cells
//   node judge/objects.ts sum FILE...                                           how many cells lie below which difference, from several scores.txt
//
// TEMPLATES is what the order "templates" of the reference wrote. The orders place the objects in a grid on a flat place of a map that is empty for SIZE around X,Y, the same in both programs
// (judge/pictures-objects.ts), and take a picture soon after that and one later, when what opens has opened. --sky is 0 by day, 1 at night, 2 with snow, 3 for both. States that show the same models with the same movements are taken once, also from different templates;
// --all takes each. --act lets every template live once and do something, one of the words of the order "all" with a number, for move and attack in widths of a cell; then there are three moments. Every picture between is drawn as well, since what opens and changes does so while it is drawn. --only and --without choose templates by a pattern. --from is the frame of the game at which it begins, for a map whose scripts have a scene first. After that the reference carries the orders out, then judge/pictures.ts does, then compare.
//
// The difference of a point is the smallest one to the nine points around it in the other picture, so that edges which stand half a point apart count nothing. Only points count in which one of the two pictures differs from
// the empty place: "mean" is their mean difference, 0 to 255, "bad" the share of them that differ by more than 24, "covers" their number, for the reference and for ours.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { type Picture, readPng, writePng } from './png.ts'

// ----------------------------------------------------------- the plan

const [WIDTH, HEIGHT] = [1600, 1200]
const PITCH = 50
const HALF_WIDTH = Math.tan((25 * Math.PI) / 180) // half of what a camera of the game sees, at a distance of 1
/** Widths of a cell of the grid. */
const SIZES = [30, 50, 80, 130, 200, 310, 600]
const PICTURES_A_RUN = 24

interface State { flags: string[], look: string, extent: number }
interface Template { name: string, isDrawn: boolean, isFlying: boolean, isUnit: boolean, isFixed: boolean, look: string, states: State[][] }

function readTemplates(file: string): Template[] {
  const templates: Template[] = []
  let infos = new Map<string, string>()
  /** How far each model goes from its middle, to the side and up. */
  const models = new Map<string, number>()
  let [size, scale] = [0, 1]
  for (const line of readFileSync(file, 'latin1').split('\n')) {
    const [what, ...words] = line.split(' ')
    if (what === 'B') {
      const [x0, y0, , x1, y1, z1] = words.slice(1).map(Number)
      models.set(words[0]!, Math.max(2.2 * Math.max(-x0!, -y0!, x1!, y1!), 1.2 * z1!))
    } else if (what === 'T') {
      const [name, factor, shadow, , major, minor, height, kinds, modules] = words
      scale = Number(factor)
      infos = new Map()
      // What draws without a model of its own list of states: trees, ropes, lasers.
      const isDrawn = modules!.split(',').some(module => module !== '-' && /Tree|Rope|Laser|Stream|Tracer|Debris/.test(module))
      size = isDrawn ? Math.max(25, 3.2 * Number(major), 3.2 * Number(minor), 1.7 * Number(height)) : 25
      const is = (kind: RegExp): boolean => kinds!.split(',').some(name => new RegExp(`^(${kind.source})$`).test(name))
      templates.push({ name: name!, isDrawn, isFlying: is(/PROJECTILE/), isUnit: is(/VEHICLE|INFANTRY|AIRCRAFT|HUGE_VEHICLE|DRONE/), isFixed: is(/PROP|OPTIMIZED_TREE/), look: [isDrawn ? name : '', factor, shadow, modules].join(' '), states: [[], [], [], []] })
    } else if (what === 'I') {
      const [module, state, ...look] = words
      infos.set(`${module} ${state}`, look.join(' '))
      if (look[0] !== '-') templates.at(-1)!.isDrawn = true
    } else if (what === 'S') {
      const [night, snow, flags, states] = words
      const looks = states!.split(',').map((state, module) => infos.get(`${module} ${state}`) ?? '-')
      const extent = Math.max(size, ...looks.map(look => scale * (models.get(look.split(' ')[0]!) ?? 0)))
      templates.at(-1)!.states[Number(night) + 2 * Number(snow)]!.push({ flags: flags === '-' ? [] : flags!.split('+'), look: looks.join(' | '), extent })
    }
  }
  return templates.filter(({ isDrawn }) => isDrawn)
}

/** What makes a state of the model true in the game as well. */
function wordsOf(flags: string[]): string {
  const words = flags.map(flag => `+${flag}`)
  if (flags.some(flag => /CONSTRUCT/.test(flag) && flag !== 'CONSTRUCTION_COMPLETE')) words.push('percent=40')
  const damage = ['DAMAGED', 'REALLYDAMAGED', 'RUBBLE'].findLastIndex(flag => flags.includes(flag))
  if (damage >= 0) words.push(`damage=${damage + 1}`)
  return words.join(' ')
}

interface Place { map: string, x: number, y: number, size: number }

function plan(templates: Template[], out: string, place: Place, sky: number, only: string, without: string, isAll: boolean, act: string, from: number): void {
  const seen = new Set<string>()
  // At night and with snow: once each template as it is, and beyond that only what is not to be seen by day.
  if (sky !== 0 && !isAll) for (const { look, states } of templates) for (const state of states[0]!) seen.add(`${look} ${state.look}`)
  const bySize = new Map<number, string[]>()
  const [deed, reach] = act.split(',')
  for (const { name, isFlying, isUnit, isFixed, look, states } of templates) {
    if ((only !== '' && !new RegExp(only).test(name)) || (without !== '' && new RegExp(without).test(name))) continue
    if (deed !== '' && (isFixed || ((deed === 'move' || deed === 'attack') && !isUnit))) continue
    states[sky]!.forEach((state, at) => {
      if (deed !== '') {
        const size = SIZES.find(size => size >= 1.5 * state.extent) ?? SIZES.at(-1)!
        if (at === 0) bySize.set(size, [...(bySize.get(size) ?? []), `${name} free`])
        return
      }
      const key = `${look} ${state.look}`
      if (seen.has(key) && !isAll && (sky === 0 || at > 0)) return
      seen.add(key)
      const size = SIZES.find(size => size >= state.extent) ?? SIZES.at(-1)!
      bySize.set(size, [...(bySize.get(size) ?? []), `${name} ${isFlying ? 'up=15 ' : ''}${wordsOf(state.flags)}`.trim()])
    })
  }
  for (const [size, things] of bySize) {
    const columns = Math.max(1, Math.min(8, Math.floor(place.size / size)))
    const rows = Math.max(1, Math.floor(columns * 0.75))
    const depth = 1.25 * size
    const distance = (columns * size) / (2 * HALF_WIDTH) + 0.5 * rows * depth * Math.cos((PITCH * Math.PI) / 180) + 0.4 * size
    const toPicture = (x: number, y: number): [number, number] => {
      const pitch = (PITCH * Math.PI) / 180
      const away = distance + y * Math.cos(pitch)
      return [WIDTH / 2 + (x / away / HALF_WIDTH) * (WIDTH / 2), HEIGHT / 2 - ((y * Math.sin(pitch)) / away / HALF_WIDTH) * (WIDTH / 2)]
    }
    const perRun = columns * rows * PICTURES_A_RUN
    for (let run = 0; run * perRun < things.length; run++) {
      const orders = [`# ${WIDTH}x${HEIGHT} -noshellmap`, `draw 45 mission 1 ${place.map}`, 'game 1 reveal', 'game 1 bare', 'game 1 quiet', `game 1 sky ${sky & 1 ? 4 : 2} ${sky >> 1}`]
      orders.push(`game 2 camera ${place.x} ${place.y} 0 ${PITCH} ${distance.toFixed(1)}`, `game ${from} picture empty`, `game ${from + 1} ahead 40`)
      const cells: string[] = []
      const mine = things.slice(run * perRun, (run + 1) * perRun)
      let frame = from + 10
      for (let group = 0; group * columns * rows < mine.length; group++, frame += 44) {
        orders.push(`game ${frame} clear`)
        mine.slice(group * columns * rows, (group + 1) * columns * rows).forEach((thing, at) => {
          const [x, y] = [((at % columns) - (columns - 1) / 2) * size, ((rows - 1) / 2 - Math.floor(at / columns)) * depth]
          const [name, ...words] = thing.split(' ')
          orders.push(`game ${frame + 2} thing ${place.x + x} ${place.y + y} -60 ${at % 8} ${name} ${words.join(' ')}`.trim())
          const corners = [toPicture(x - size / 2, y - depth / 2), toPicture(x + size / 2, y - depth / 2), toPicture(x - size / 2, y + depth / 2)]
          const box = [Math.min(corners[0]![0], corners[2]![0]), corners[2]![1], corners[1]![0], corners[0]![1]].map((value, side) => Math.max(0, Math.min(side % 2 ? HEIGHT : WIDTH, Math.round(value))))
          cells.push(`g${group} ${box.join(' ')} ${thing}`)
        })
        if (deed === '') orders.push(`game ${frame + 8} picture g${group}-early`, `game ${frame + 40} picture g${group}-late`)
        else orders.push(`game ${frame + 4} all ${deed} ${reach ? (deed === 'move' || deed === 'attack' ? size : 1) * Number(reach) : ''}`.trim(), ...[8, 20, 40].map(after => `game ${frame + after} picture g${group}-${after}`))
      }
      const folder = join(out, `${deed === '' ? '' : `${deed}-`}sky${sky}-size${size}-${run}`)
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, 'orders.txt'), orders.map(line => `${line}\n`).join(''))
      writeFileSync(join(folder, 'things.txt'), cells.map(line => `${line}\n`).join(''))
      console.log(folder, mine.length)
    }
  }
}

// ----------------------------------------------------------- the comparison

const NEAR = 4 // what counts as the same
const BAD = 24
const COVERS = 12

const most = (a: Uint8Array, i: number, b: Uint8Array, j: number): number => Math.max(Math.abs(a[i]! - b[j]!), Math.abs(a[i + 1]! - b[j + 1]!), Math.abs(a[i + 2]! - b[j + 2]!))

/** The smallest difference of the point at i to the nine around it in the other picture. */
function least(a: Uint8Array, i: number, b: Uint8Array, row: number): number {
  let found = 255
  for (let up = -row; up <= row; up += row) for (let side = -3; side <= 3; side += 3) if (i + up + side >= 0 && i + up + side < b.length) found = Math.min(found, most(a, i, b, i + up + side))
  return found
}

interface Score { mean: number, bad: number, reference: number, ours: number }

function scoreOf(ours: Picture, theirs: Picture, ourEmpty: Picture, theirEmpty: Picture, [x0, y0, x1, y1]: number[]): Score {
  const row = theirs.width * 3
  let [sum, bad, count, reference, own] = [0, 0, 0, 0, 0]
  for (let y = y0!; y < y1!; y++) {
    for (let x = x0!; x < x1!; x++) {
      const i = y * row + x * 3
      const isTheirs = most(theirs.rgb, i, theirEmpty.rgb, i) > COVERS
      const isOurs = most(ours.rgb, i, ourEmpty.rgb, i) > COVERS
      if (!isTheirs && !isOurs) continue
      count++
      if (isTheirs) reference++
      if (isOurs) own++
      if (most(ours.rgb, i, theirs.rgb, i) <= NEAR) continue
      const difference = Math.max(least(ours.rgb, i, theirs.rgb, row), least(theirs.rgb, i, ours.rgb, row))
      sum += difference
      if (difference > BAD) bad++
    }
  }
  // Under a hundred points a cell counts as if it had them, so that one point is no fault.
  return { mean: sum / Math.max(count, 100), bad: bad / Math.max(count, 100), reference, ours: own }
}

/** Ours, the reference's, and the difference four times as strong, side by side. */
function sideBySide(ours: Picture, theirs: Picture, [x0, y0, x1, y1]: number[]): Picture {
  const [width, height] = [x1! - x0!, y1! - y0!]
  const rgb = new Uint8Array((3 * width + 4) * height * 3).fill(255)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width * 3; x++) {
      const from = ((y0! + y) * theirs.width + x0!) * 3 + x
      const to = y * (3 * width + 4) * 3 + x
      rgb[to] = ours.rgb[from]!
      rgb[to + (width + 2) * 3] = theirs.rgb[from]!
      rgb[to + (2 * width + 4) * 3] = Math.min(255, 4 * Math.abs(ours.rgb[from]! - theirs.rgb[from]!))
    }
  }
  return { width: 3 * width + 4, height, rgb }
}

function compare(reference: string, out: string, worst: number): void {
  const read = (folder: string, name: string): Picture => readPng(readFileSync(join(folder, `${name}.png`)))
  const things = new Map<string, string[][]>()
  for (const line of readFileSync(join(reference, 'things.txt'), 'latin1').split('\n').filter(line => line !== '')) {
    const [group, ...rest] = line.split(' ')
    things.set(group!, [...(things.get(group!) ?? []), rest])
  }
  const taken = readdirSync(reference).filter(name => name.endsWith('.png')).map(name => name.slice(0, -4))
  const [ourEmpty, theirEmpty] = [read(out, 'empty'), read(reference, 'empty')]
  const lines: { value: number, line: string, picture: () => Picture, file: string }[] = []
  for (const [group, cells] of things) {
    for (const name of taken.filter(name => name.startsWith(`${group}-`))) {
      if (!existsSync(join(out, `${name}.png`))) {
        console.log(`not there: ${name}`)
        continue
      }
      const [ours, theirs] = [read(out, name), read(reference, name)]
      const kept: typeof lines = []
      cells.forEach((words, at) => {
        const box = words.slice(0, 4).map(Number)
        const { mean, bad, reference: a, ours: b } = scoreOf(ours, theirs, ourEmpty, theirEmpty, box)
        kept.push({ value: mean, line: `${mean.toFixed(2)} ${(100 * bad).toFixed(1)} ${a} ${b} ${name}-${at} ${words.slice(4).join(' ')}`, picture: () => sideBySide(ours, theirs, box), file: `${name}-${at}` })
      })
      lines.push(...kept)
      lines.sort((a, b) => b.value - a.value)
      // Lets go of the pictures that nobody will ask for.
      for (const line of lines.slice(worst)) line.picture = () => ours
    }
  }
  mkdirSync(join(out, 'cells'), { recursive: true })
  writeFileSync(join(out, 'scores.txt'), lines.map(({ line }) => `${line}\n`).join(''))
  for (const { picture, file, value } of lines.slice(0, worst)) if (value > 1) writeFileSync(join(out, 'cells', `${file}.png`), writePng(picture()))
}

function sum(files: string[]): void {
  const values: number[] = []
  let [nothing, onlyOne] = [0, 0]
  for (const file of files) {
    for (const line of readFileSync(file, 'latin1').split('\n').filter(line => line !== '')) {
      const [mean, , theirs, ours] = line.split(' ').map(Number)
      if (theirs! < 20 && ours! < 20) nothing++
      else values.push(mean!)
      if (theirs! < 20 !== ours! < 20) onlyOne++
    }
  }
  console.log(`${values.length} cells with something to see, ${nothing} empty in both, ${onlyOne} only in one`)
  for (const limit of [0.5, 1, 2, 4, 8, 16, 32]) console.log(`below ${String(limit).padEnd(4)} ${values.filter(value => value < limit).length} (${((100 * values.filter(value => value < limit).length) / values.length).toFixed(1)} of 100)`)
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { sky: { type: 'string', default: '0' }, only: { type: 'string', default: '' }, without: { type: 'string', default: '' }, all: { type: 'boolean', default: false }, act: { type: 'string', default: '' }, from: { type: 'string', default: '30' }, map: { type: 'string', default: '' }, place: { type: 'string', default: '' }, worst: { type: 'string', default: '40' } } })
const [what, ...paths] = positionals
if (what === 'plan' && paths.length === 2 && values.map !== '') {
  const [x, y, size] = values.place.split(',').map(Number)
  plan(readTemplates(paths[0]!), paths[1]!, { map: values.map, x: x!, y: y!, size: size! }, Number(values.sky), values.only, values.without, values.all, values.act, Number(values.from))
} else if (what === 'compare' && paths.length === 2) compare(paths[0]!, paths[1]!, Number(values.worst))
else if (what === 'sum' && paths.length > 0) sum(paths.flatMap(path => (path.endsWith('.txt') ? [path] : readdirSync(path).map(name => join(path, name, 'scores.txt')).filter(existsSync))))
else throw new Error('see the head of this file')
