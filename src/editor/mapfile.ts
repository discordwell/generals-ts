// From a map's file to the map that is edited, and back. The file (src/formats/map.ts) has its things in lists, and here each has a number by which the document knows it: they are given in the order of the file, so the same file always gives the same ones.

import { aboutSentence, type Kind, THEN, WHEN } from './blanks.ts'
import { type GameMap, type Group, Kind as Sort, type Properties, readMap as readFile, type Script as InFile, writeMap as writeFile } from '../formats/map.ts'
import { inOrder } from './doc.ts'
import { readTexts, writeTexts } from './texts.ts'
import { isCliff } from '../../tools/maps/cliffs.ts'
import type { Build, Folder, Ground, MapData, Props, Script, Sentence, Value } from './map.ts'

/** What the file says besides, for the way back. `closed` is as it stands there, and `wide` what the ground had in its place when the map was read. */
type Rest = Pick<GameMap, 'file'> & { readonly tileCount: number; readonly edgeCount: number; readonly noCliffs: number; readonly closed: Uint8Array; readonly wide: Uint8Array; readonly blendKinds: Ground['blendKinds']; readonly cliffKinds: Ground['cliffKinds'] }

/** Which cells are closed, with a bit for each and whole bytes for a row. Files of version 7 have a byte too few in many rows, and older ones none of it: there the heights say it. */
function closedOf({ ground: { width, height, heights }, tiles: { closed }, file }: GameMap): Uint8Array {
  const version = file.versions.BlendTileData ?? 0, row = (width + 7) >> 3, had = version === 7 ? (width + 1) >> 3 : row
  if (version >= 7 && had === row) return closed
  const wide = new Uint8Array(row * height)
  if (version >= 7) for (let j = 0; j < height; j++) wide.set(closed.subarray(j * had, (j + 1) * had), j * row)
  else for (let j = 0; j < height - 1; j++) for (let i = 0; i < width - 1; i++) if (isCliff(heights, width, j * width + i)) wide[j * row + (i >> 3)]! |= 1 << (i & 7)
  return wide
}

const valueOf = ({ kind, value }: Properties[number]): Value => (kind === Sort.real ? { real: value as number } : kind === Sort.unicode ? { text: value as string } : value)
const propsOf = (all: Properties): Props => Object.fromEntries(all.map(one => [one.name, valueOf(one)]))
const listOf = (props: Props): Properties => Object.entries(props).map(([name, value]) =>
  typeof value === 'string' ? { name, kind: Sort.ascii, value } : typeof value === 'number' ? { name, kind: Sort.int, value } : typeof value === 'boolean' ? { name, kind: Sort.bool, value }
    : 'real' in value ? { name, kind: Sort.real, value: value.real } : { name, kind: Sort.unicode, value: value.text })

/** A file in the folder of the map */
type Beside = { readonly name: string; readonly bytes: Uint8Array }
const TEXTS = 'map.str'
const isTexts = ({ name }: Beside): boolean => name.toLowerCase() === TEXTS
/** What lies beside the map, with its texts as they are now */
export const besideOf = <T extends Beside>(map: MapData, beside: readonly T[]): (T | Beside)[] => [...beside.filter(file => !isTexts(file)), ...map.texts.size > 0 ? [{ name: TEXTS, bytes: writeTexts(map.texts) }] : []]

/** In the map that is edited each sentence has its name, also where the file has its number alone. Such a file is written without the names again. */
const nameIn = (all: ReadonlyMap<string, Kind>) => (one: Sentence): Sentence => one.name === '' ? { ...one, name: aboutSentence(all, one)?.name ?? '' } : one
const [condition, deed] = [nameIn(WHEN), nameIn(THEN)]
const named = (script: InFile): InFile => ({ ...script, when: script.when.map(all => all.map(condition)), then: script.then.map(deed), otherwise: script.otherwise.map(deed) })

/** The first game knows a sentence by its number alone. A file that says its name too holds nothing but sentences that do nothing there. */
const BY_NUMBER = { Condition: 3, ScriptAction: 1, ScriptActionFalse: 1 } as const

/** `isGenerals`: for the first game, which reads what comes out of it again */
export function readMap(bytes: Uint8Array, beside: readonly Beside[] = [], isGenerals = false): MapData {
  const read = readFile(bytes), { versions } = read.file
  const file = !isGenerals ? read : { ...read, file: { ...read.file, versions: { ...versions, ...Object.fromEntries(Object.entries(BY_NUMBER).map(([name, most]) => [name, Math.min(most, versions[name] ?? most)])) } } }
  let last = 0
  const numbered = <T, U extends { id: number }>(all: readonly T[], make: (one: T, id: number) => U): Map<number, U> => new Map(all.map(one => { const made = make(one, ++last); return [made.id, made] }))
  const folders = new Map<number, Folder>(), scripts = new Map<number, Script>(), { tiles } = file
  const sides = numbered(file.sides, ({ properties, buildings }, id) => ({ id, props: propsOf(properties), builds: buildings as readonly Build[] }))
  ;[...sides.keys()].forEach((side, n) => {
    const add = (one: InFile, folder: number, at: number): void => {
      const id = ++last
      scripts.set(id, { ...named(one), id, side, folder, at })
    }
    file.sides[n]!.scripts.forEach((one, at) => {
      if (!('scripts' in one)) return add(one, 0, at)
      const id = ++last
      folders.set(id, { id, side, at, name: one.name, isActive: one.isActive, isSubroutine: one.isSubroutine })
      one.scripts.forEach((script, at) => add(script, id, at))
    })
  })
  const wide = closedOf(file), rest: Rest = { file: file.file, tileCount: tiles.count, edgeCount: tiles.edgeCount, noCliffs: tiles.noCliffs, closed: tiles.closed, wide, blendKinds: tiles.blends, cliffKinds: tiles.cliffs }
  const texts = beside.find(isTexts)
  return {
    ground: {
      width: file.ground.width, height: file.ground.height, border: file.ground.border, sizes: file.ground.sizes, heights: file.ground.heights, tiles: tiles.tiles, blends: tiles.blendOf, thirds: tiles.extraOf, cliffs: tiles.cliffOf, closed: wide,
      textures: tiles.textures, edgeTextures: tiles.edges, blendKinds: tiles.blends, cliffKinds: tiles.cliffs,
    },
    world: propsOf(file.world), lights: file.lights, folders, scripts, sides, rest,
    teams: numbered(file.teams, (properties, id) => ({ id, props: propsOf(properties) })),
    things: numbered(file.things, ({ properties, ...thing }, id) => ({ ...thing, id, props: propsOf(properties) })),
    areas: numbered(file.areas, (area, id) => ({ ...area, id })),
    links: numbered(file.links, (link, id) => ({ ...link, id })),
    texts: numbered(texts ? readTexts(texts.bytes) : [], (text, id) => ({ ...text, id })),
  }
}

const without = <T extends { id: number }>({ id: _, ...one }: T): Omit<T, 'id'> => one
function fileOf(map: MapData): GameMap {
  const { ground } = map, { file: before, tileCount, edgeCount, noCliffs, closed, wide, blendKinds, cliffKinds } = map.rest as Rest
  // Ground on which somebody has worked is written as the newest files are. All else stays in the form that it had.
  const isNew = ground.closed !== wide || ground.blendKinds !== blendKinds || ground.cliffKinds !== cliffKinds, file = isNew ? { ...before, versions: { ...before.versions, BlendTileData: 8 } } : before
  const byPlace = (a: { at: number; id: number }, b: { at: number; id: number }): number => a.at - b.at || a.id - b.id
  const scriptOf = ({ id: _, side: _s, folder: _f, at: _a, ...script }: Script): InFile => script
  const scriptsIn = (side: number, folder: number): Script[] => [...map.scripts.values()].filter(one => one.side === side && one.folder === folder).sort(byPlace)
  return {
    file, world: listOf(map.world), lights: map.lights,
    ground: { width: ground.width, height: ground.height, border: ground.border, sizes: ground.sizes, heights: ground.heights },
    tiles: {
      tiles: ground.tiles, blendOf: ground.blends, extraOf: ground.thirds, cliffOf: ground.cliffs, closed: isNew ? ground.closed : closed, count: ground.textures.reduce((most, { first, count }) => Math.max(most, first + count), tileCount), textures: ground.textures, edgeCount, edges: ground.edgeTextures, blends: isNew ? ground.blendKinds.map(blend => (blend.sides.length < 6 ? { ...blend, sides: Uint8Array.of(...blend.sides, 0) } : blend)) : ground.blendKinds, cliffs: ground.cliffKinds, noCliffs,
    },
    sides: inOrder(map.sides).map(({ id, props, builds }) => ({
      properties: listOf(props), buildings: builds,
      scripts: [
        ...[...map.folders.values()].filter(one => one.side === id).map(({ at, id: folder, name, isActive, isSubroutine }) => ({ at, id: folder, one: { name, isActive, isSubroutine, scripts: scriptsIn(id, folder).map(scriptOf) } as InFile | Group })),
        ...scriptsIn(id, 0).map(script => ({ at: script.at, id: script.id, one: scriptOf(script) as InFile | Group })),
      ].sort(byPlace).map(({ one }) => one),
    })),
    teams: inOrder(map.teams).map(({ props }) => listOf(props)),
    things: inOrder(map.things).map(({ props, ...thing }) => ({ ...without(thing), properties: listOf(props) })),
    areas: inOrder(map.areas).map(without),
    links: inOrder(map.links).map(without),
  }
}
export const writeMap = (map: MapData): Uint8Array => writeFile(fileOf(map))
