// From a map's file to the map that is edited, and back. The file (src/formats/map.ts) has its things in lists, and here each has a number by which the document knows it: they are given in the order of the file, so the same file always gives the same ones.

import { type GameMap, type Group, Kind, type Properties, readMap as readFile, type Script as InFile, writeMap as writeFile } from '../formats/map.ts'
import { inOrder } from './doc.ts'
import type { Build, Folder, MapData, Props, Script, Value } from './map.ts'
import { readTexts, writeTexts } from './texts.ts'

/** What the file says besides, for the way back */
type Rest = Pick<GameMap, 'file'> & { readonly tileCount: number; readonly edgeCount: number; readonly noCliffs: number }

const valueOf = ({ kind, value }: Properties[number]): Value => (kind === Kind.real ? { real: value as number } : kind === Kind.unicode ? { text: value as string } : value)
const propsOf = (all: Properties): Props => Object.fromEntries(all.map(one => [one.name, valueOf(one)]))
const listOf = (props: Props): Properties => Object.entries(props).map(([name, value]) =>
  typeof value === 'string' ? { name, kind: Kind.ascii, value } : typeof value === 'number' ? { name, kind: Kind.int, value } : typeof value === 'boolean' ? { name, kind: Kind.bool, value }
    : 'real' in value ? { name, kind: Kind.real, value: value.real } : { name, kind: Kind.unicode, value: value.text })

/** A file in the folder of the map */
type Beside = { readonly name: string; readonly bytes: Uint8Array }
const TEXTS = 'map.str'
const isTexts = ({ name }: Beside): boolean => name.toLowerCase() === TEXTS
/** What lies beside the map, with its texts as they are now */
export const besideOf = <T extends Beside>(map: MapData, beside: readonly T[]): (T | Beside)[] => [...beside.filter(file => !isTexts(file)), ...map.texts.size > 0 ? [{ name: TEXTS, bytes: writeTexts(map.texts) }] : []]

export function readMap(bytes: Uint8Array, beside: readonly Beside[] = []): MapData {
  const file = readFile(bytes)
  let last = 0
  const numbered = <T, U extends { id: number }>(all: readonly T[], make: (one: T, id: number) => U): Map<number, U> => new Map(all.map(one => { const made = make(one, ++last); return [made.id, made] }))
  const folders = new Map<number, Folder>(), scripts = new Map<number, Script>(), { tiles } = file
  const sides = numbered(file.sides, ({ properties, buildings }, id) => ({ id, props: propsOf(properties), builds: buildings as readonly Build[] }))
  ;[...sides.keys()].forEach((side, n) => {
    const add = (one: InFile, folder: number, at: number): void => {
      const id = ++last
      scripts.set(id, { ...one, id, side, folder, at })
    }
    file.sides[n]!.scripts.forEach((one, at) => {
      if (!('scripts' in one)) return add(one, 0, at)
      const id = ++last
      folders.set(id, { id, side, at, name: one.name, isActive: one.isActive, isSubroutine: one.isSubroutine })
      one.scripts.forEach((script, at) => add(script, id, at))
    })
  })
  const rest: Rest = { file: file.file, tileCount: tiles.count, edgeCount: tiles.edgeCount, noCliffs: tiles.noCliffs }
  const texts = beside.find(isTexts)
  return {
    ground: {
      width: file.ground.width, height: file.ground.height, border: file.ground.border, sizes: file.ground.sizes, heights: file.ground.heights, tiles: tiles.tiles, blends: tiles.blendOf, thirds: tiles.extraOf, cliffs: tiles.cliffOf, closed: tiles.closed,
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
  const { ground } = map, { file, tileCount, edgeCount, noCliffs } = map.rest as Rest
  const byPlace = (a: { at: number; id: number }, b: { at: number; id: number }): number => a.at - b.at || a.id - b.id
  const scriptOf = ({ id: _, side: _s, folder: _f, at: _a, ...script }: Script): InFile => script
  const scriptsIn = (side: number, folder: number): Script[] => [...map.scripts.values()].filter(one => one.side === side && one.folder === folder).sort(byPlace)
  return {
    file, world: listOf(map.world), lights: map.lights,
    ground: { width: ground.width, height: ground.height, border: ground.border, sizes: ground.sizes, heights: ground.heights },
    tiles: {
      tiles: ground.tiles, blendOf: ground.blends, extraOf: ground.thirds, cliffOf: ground.cliffs, closed: ground.closed, count: tileCount, textures: ground.textures, edgeCount, edges: ground.edgeTextures, blends: ground.blendKinds, cliffs: ground.cliffKinds, noCliffs,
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
