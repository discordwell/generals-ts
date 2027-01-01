// Says which pictures the engine asks for and who asks: one line for each use, read by the program of rust/artset, which makes the set of enlarged pictures.
//
//   node tools/art/uses.ts FOLDER [--generals] > build/art/uses.txt
//
// FOLDER holds Zero Hour, and Generals in ZH_Generals; with --generals it is the folder of the first game. The list holds names of the game's files, so it stays on the machine: below build/.
//
// The engine starts as for a game, with a card that draws nothing, and has read all definitions then. Every text in them that is the name of a picture is a use. Lines, with tabs between:
//   model NAME SIDE KIND      a kind of object of this side has this model
//   picture NAME CLASS.FIELD  a definition of this class names it, or CODE.FILE for a name that stands in the code itself
//   cut NAME X Y WIDTH HEIGHT a picture of its own in it, such as that of a button, in parts of the whole

import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { nodeFolder } from '../../judge/disk.ts'
import { installDirect3D } from '../../src/browser/d3d8.ts'
import * as Engine from '../../src/engine/all.ts'
import { IdleCard } from '../idlecard.ts'
import { idleFonts } from '../idlefonts.ts'

const { G, KindOfType, ModuleData, ThingTemplate, Version, W3DModelDrawModuleData, Win32GameEngine, WinMainFile, mountFolder, playGenerals, setStringInRegistry } = Engine

const { values, positionals } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false } } })
const [folder] = positionals
if (!folder) throw new Error('usage: node tools/art/uses.ts FOLDER [--generals]')

// What the engine says goes to stderr: the list is all that comes out here.
console.log = console.info = console.warn = console.error
const card = new IdleCard()
const canvas = { width: 1024, height: 768, getContext: () => card.gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
installDirect3D({ canvas, present: () => card.present() })
idleFonts()
WinMainFile.clientWidth = 1024
WinMainFile.clientHeight = 768
mountFolder('', nodeFolder(resolve(folder)))
if (values.generals) playGenerals()
else {
  mountFolder('C:\\Generals\\', nodeFolder(resolve(folder, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'C:\\Generals\\')
}
G.TheVersion = new Version()
G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
G.TheGameEngine = new Win32GameEngine()
G.TheGameEngine.init_int_char(7, ['generals', '-xres', '1024', '-yres', '768', '-noshellmap', '-quickstart'])

const lines = new Set<string>()

/** Every picture that lies in the folders where textures and the ground's tiles are looked for, without its ending. */
const pictures = new Set<string>()
for (const directory of ['Art\\Textures\\', 'Art\\Terrain\\', 'Data\\English\\Art\\Textures\\']) for (const mask of ['*.dds', '*.tga']) {
  const found: string[] = []
  G.TheFileSystem!.getFileListInDirectory(directory, mask, found, false)
  for (const path of found) pictures.add(path.split(/[\\/]/).at(-1)!.toLowerCase().slice(0, -4))
}
/** null if the text is no picture's name. Where a field is there for nothing else its ending may be missing. */
const pictureOf = (text: string, isExpected: boolean): string | null => {
  const name = text.toLowerCase().split(/[\\/]/).at(-1)!
  const stem = name.replace(/\.(tga|dds|bmp|psd)$/, '')
  return (isExpected || stem !== name) && pictures.has(stem) ? stem : null
}

const KINDS = ['STRUCTURE', 'INFANTRY', 'VEHICLE', 'AIRCRAFT', 'PROJECTILE', 'SHRUBBERY', 'CRATE', 'DRAWABLE_ONLY'] as const
const kindOf = (thing: InstanceType<typeof ThingTemplate>): string => KINDS.find(kind => thing.isKindOf(KindOfType[`KINDOF_${kind}`])) ?? 'OTHER'

// The tables of the archives have every name, and that is no use of it.
const seen = new Set<unknown>([G.TheArchiveFileSystem, G.TheLocalFileSystem, G.TheFileSystem])
/** Definitions name each other. Whoever has them all in a list goes through every one, with what lies in it. */
function walk(value: object, holder: string): void {
  const rest: { value: object; holder: string }[] = [{ value, holder }]
  while (rest.length) {
    const { value, holder } = rest.pop()!
    if (seen.has(value)) continue
    seen.add(value)
    if (ArrayBuffer.isView(value)) continue
    const own = Object.getPrototypeOf(value) === Object.prototype || Array.isArray(value) || value instanceof Map || value instanceof Set ? holder : value.constructor.name
    const parts: Iterable<[unknown, unknown]> = value instanceof Map ? value.entries() : value instanceof Set ? [...value].map(part => ['', part] as [unknown, unknown]) : Object.entries(value)
    for (const [field, part] of parts) {
      const name = Array.isArray(value) || value instanceof Map ? own : `${own}.${String(field)}`
      if (typeof part === 'string') {
        const picture = pictureOf(part, /texture|shadow|decal/i.test(name))
        if (picture) lines.add(`picture\t${picture}\t${name}`)
      } else if (typeof part === 'object' && part !== null) rest.push({ value: part, holder: name })
    }
  }
}
walk(G, 'G')

for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) {
  const side = thing.getDefaultOwningSide() || '-'
  const info = thing.getDrawModuleInfo()
  for (let i = 0; i < info.getCount(); i++) {
    const data = info.getNthData(i)!
    if (!(data instanceof ModuleData)) continue
    const models = data instanceof W3DModelDrawModuleData ? data.m_conditionStates.map(state => state.m_modelName) : []
    for (const model of models) if (model) lines.add(`model\t${model.toLowerCase()}\t${side}\t${kindOf(thing)}`)
  }
}

for (const image of G.TheMappedImageCollection!.m_imageMap.values()) {
  const picture = pictureOf(image.getFilename(), true), { lo, hi } = image.getUV()
  if (picture) lines.add(`cut\t${picture}\t${lo.x}\t${lo.y}\t${hi.x - lo.x}\t${hi.y - lo.y}`)
}

const code = new URL('../../src/engine/', import.meta.url)
for (const file of readdirSync(code)) for (const [, name] of readFileSync(new URL(file, code), 'utf8').matchAll(/['"`]([\w ]+\.tga|[A-Z]{2}\w+)['"`]/g)) {
  const picture = pictureOf(name!, true)
  if (picture) lines.add(`picture\t${picture}\tCODE.${file.replace('.ts', '')}`)
}

// The small pictures of the maps in the menus: MapUtil's getMapPreviewImage.
for (const map of G.TheMapCache!.keys()) {
  const picture = map.slice(0, -4)
  if (G.TheFileSystem!.doesFileExist(`${picture}.tga`)) lines.add(`picture\t${picture.toLowerCase()}\tMapPreview`)
}

process.stdout.write([...lines].sort().join('\n') + '\n', () => process.exit(0))
