/**
 * Makes a small mod for the old program out of a player's own copy, with something of each kind that mods bring, turns it into a pack (tools/modpack.ts), and asks whether all of it has come through: each number, its model, picture and voice, its map and its
 * name in two languages. Nothing of it is kept but with --keep, and that folder stays at home, since most lines of the mod are copies of the game's.
 *
 *   node judge/modpack.ts <folder of Zero Hour, with Generals in ZH_Generals> [--keep FOLDER]
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { ChunkSaveClass, MemoryFile } from '../src/formats/chunkio.ts'
import { encodeWav } from '../src/formats/wav.ts'
import * as F from '../src/formats/w3d_file.ts'
import { writeBig } from '../tools/guests/big.ts'
import { writeCSF } from '../tools/guests/shapes.ts'
import { writeTga } from '../tools/maps/picture.ts'
import { filesIn } from '../tools/modpack/files.ts'
import { read } from '../tools/modpack/read.ts'
import { filesAt } from '../tools/pack.ts'
import { openPack } from '../src/packs/pack.ts'

const { values: { keep }, positionals: [game] } = parseArgs({ allowPositionals: true, options: { keep: { type: 'string' } } })
if (!game) throw new Error('usage: node judge/modpack.ts <folder of Zero Hour> [--keep FOLDER]')
const folder = keep ? resolve(keep) : mkdtempSync(join(tmpdir(), 'modpack-'))
mkdirSync(folder, { recursive: true })

// ---- a mod

const theirs = filesIn(resolve(game)), before = read(game), latin = (path: string): string => Buffer.from(theirs.get(path)!.read()).toString('latin1')
const blockOf = (kind: string, name: string): string[] => [...before.blocks.findLast(block => block.kind === kind && block.name.toLowerCase() === name.toLowerCase())!.lines]
const thingOf = (name: string): (typeof before.things)[number] => before.things.find(thing => thing.name === name)!
/** Who builds something and has room on his bar for one more */
const barOf = (name: string): string => /^\s*CommandSet\s*=\s*(\S+)/m.exec(blockOf('Object', name).join('\n'))?.[1] ?? ''
const isPlain = (thing: (typeof before.things)[number]): boolean => !thing.isMan && !thing.isBuilding && thing.cells.some(({ path, isLater }) => path === 'primary.damage' && !isLater) && thing.cells.some(({ path }) => path === 'speed')
const like = before.things.find(thing => isPlain(thing) && !thing.cells.some(({ path, isLater }) => isLater && /^(primary|speed|turn)/.test(path)) && thing.builders.some(name => thingOf(name).isBuilding && blockOf('CommandSet', barOf(name)).filter(line => /=/.test(line)).length < 11))!
const factory = like.builders.find(name => thingOf(name).isBuilding)!, bar = barOf(factory), other = before.things.find(thing => isPlain(thing) && thing.builders.length > 0 && thing !== like)!
const taken = new Set(blockOf('CommandSet', bar).flatMap(line => /^\s*(\d+)\s*=/.exec(line)?.[1] ?? [])), place = Array.from({ length: 12 }, (_, i) => String(i + 1)).find(number => !taken.has(number))!

const put = (lines: string[], word: string, value: string): string[] => { const at = lines.findIndex(line => new RegExp(`^\\s*${word}\\s*=`, 'i').test(line)), line = `  ${word} = ${value}`; return at < 0 ? [line, ...lines] : lines.with(at, line) }
const valueOf = (lines: readonly string[], word: string): string => lines.map(line => new RegExp(`^\\s*${word}\\s*=\\s*(.*)$`, 'i').exec(line)?.[1]?.trim()).find(value => value !== undefined) ?? ''
const weapon = blockOf('Object', like.name).map(line => /^\s*Weapon\s*=\s*PRIMARY\s+(\S+)/i.exec(line)?.[1]).find(name => name !== undefined)!, way = /^\s*Locomotor\s*=\s*SET_NORMAL\s+(.*)$/im.exec(blockOf('Object', like.name).join('\n'))![1]!.trim()
const body = (lines: string[]): string[] => lines.map(line => line.replace(new RegExp(`(Weapon\\s*=\\s*PRIMARY\\s+)${weapon}\\b`, 'i'), '$1TrialGun').replace(/^(\s*Locomotor\s*=\s*SET_NORMAL\s+).*/i, '$1TrialWay').replace(/^(\s*Model\s*=\s*)(?!none\b).*/i, '$1TrialCar'))
const title = 'Trial Car', about = 'It is there so that somebody tries it'
const own: [string, string][] = [['DisplayName', 'OBJECT:TrialCar'], ['ButtonImage', 'TrialIcon'], ['SelectPortrait', 'TrialIcon'], ['BuildCost', '1234'], ['BuildTime', '7.0'], ['VisionRange', '222'], ['VoiceSelect', 'TrialYes']]
const object = own.reduce((lines, [word, value]) => put(lines, word, value), body(blockOf('Object', like.name)))
const gun = [['PrimaryDamage', '77.0'], ['AttackRange', '211.0']].reduce((lines, [word, value]) => put(lines, word!, value!), blockOf('Weapon', weapon)), wheels = put(blockOf('Locomotor', way), 'Speed', '55')
const button = [...before.blocks].find(({ kind, lines }) => kind === 'CommandButton' && valueOf(lines, 'Object').toLowerCase() === like.name.toLowerCase() && /UNIT_BUILD/i.test(valueOf(lines, 'Command')))!.lines
const ownButton = [['Object', 'TrialCar'], ['TextLabel', 'OBJECT:TrialCar'], ['ButtonImage', 'TrialIcon'], ['DescriptLabel', 'CONTROLBAR:TrialCar']].reduce((lines, [word, value]) => put(lines, word!, value!), [...button])
const text = (kind: string, name: string, lines: readonly string[]): string => `\r\n${kind} ${name}\r\n${lines.join('\r\n')}\r\n`

const size = 64, rgb = new Uint8Array(3 * size * size).map((_, i) => (((i / 3) ^ (i / (3 * size) | 0)) & 8 ? 200 : 60) + (i % 3) * 20), rate = 22050
const yes = encodeWav(1, rate, Int16Array.from({ length: rate / 2 }, (_, i) => 9000 * Math.sin(i * 0.1)))
/** A box of 20 by 12 by 8 with one picture on it */
function box(): Uint8Array {
  const file = new MemoryFile(), save = new ChunkSaveClass(file), put = (id: number, ...parts: (() => void)[]): void => { save.Begin_Chunk(id); parts.forEach(part => part()); save.End_Chunk() }
  const bytes = (data: ArrayBufferView) => (): void => save.Write(new Uint8Array(data.buffer, data.byteOffset, data.byteLength)), word = (text: string): Uint8Array => new Uint8Array(Buffer.from(`${text}\0`))
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const, half = [10, 6, 4], places: number[] = [], normals: number[] = [], uv: number[] = [], triangles: number[] = []
  for (const [axis, side] of faces) {
    const first = places.length / 3, [a, b] = [(axis + 1) % 3, (axis + 2) % 3]
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const at = [0, 0, 0]
      at[axis] = side * half[axis]!
      at[a] = s * half[a]!
      at[b] = t * side * half[b]!
      places.push(at[0]!, at[1]!, at[2]! + 4)
      normals.push(...[0, 1, 2].map(k => (k === axis ? side : 0)))
      uv.push((s + 1) / 2, (t + 1) / 2)
    }
    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const header = new DataView(new ArrayBuffer(116)), name = word('TRIALCAR')
  ;[0x40002, 0].forEach((value, i) => header.setUint32(4 * i, value, true))
  new Uint8Array(header.buffer).set(name, 8)
  ;[[40, triangles.length / 3], [44, places.length / 3], [48, 1], [68, 3], [72, 1]].forEach(([at, value]) => header.setUint32(at!, value!, true))
  ;[-10, -6, 0, 10, 6, 8, 0, 0, 4, 13].forEach((value, i) => header.setFloat32(76 + 4 * i, value, true))
  const faceOf = new DataView(new ArrayBuffer((32 * triangles.length) / 3))
  for (let i = 0; i < triangles.length; i += 3) {
    const at = (32 * i) / 3, v = triangles[i]!
    for (let k = 0; k < 3; k++) faceOf.setUint32(at + 4 * k, triangles[i + k]!, true)
    for (let k = 0; k < 3; k++) faceOf.setFloat32(at + 16 + 4 * k, normals[3 * v + k]!, true)
    faceOf.setFloat32(at + 28, normals[3 * v]! * places[3 * v]! + normals[3 * v + 1]! * places[3 * v + 1]! + normals[3 * v + 2]! * places[3 * v + 2]!, true)
  }
  put(F.W3D_CHUNK_MESH,
    () => put(F.W3D_CHUNK_MESH_HEADER3, bytes(header)), () => put(F.W3D_CHUNK_VERTICES, bytes(Float32Array.from(places))), () => put(F.W3D_CHUNK_VERTEX_NORMALS, bytes(Float32Array.from(normals))), () => put(F.W3D_CHUNK_TRIANGLES, bytes(faceOf)),
    () => put(F.W3D_CHUNK_VERTEX_SHADE_INDICES, bytes(Uint32Array.from(places.slice(0, places.length / 3), (_, i) => i))), () => put(F.W3D_CHUNK_MATERIAL_INFO, bytes(Uint32Array.of(1, 1, 1, 1))),
    () => put(F.W3D_CHUNK_VERTEX_MATERIALS, () => put(F.W3D_CHUNK_VERTEX_MATERIAL, () => put(F.W3D_CHUNK_VERTEX_MATERIAL_NAME, bytes(word('plain'))), () => put(F.W3D_CHUNK_VERTEX_MATERIAL_INFO, bytes(Uint8Array.of(0, 0, 0, 0, 255, 255, 255, 0, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 128, 63, 0, 0, 128, 63, 0, 0, 0, 0))))),
    () => put(F.W3D_CHUNK_SHADERS, bytes(Uint8Array.of(3, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0))), () => put(F.W3D_CHUNK_TEXTURES, () => put(F.W3D_CHUNK_TEXTURE, () => put(F.W3D_CHUNK_TEXTURE_NAME, bytes(word('trialpaint.tga'))))),
    () => put(F.W3D_CHUNK_MATERIAL_PASS, () => put(F.W3D_CHUNK_VERTEX_MATERIAL_IDS, bytes(Uint32Array.of(0))), () => put(F.W3D_CHUNK_SHADER_IDS, bytes(Uint32Array.of(0))), () => put(F.W3D_CHUNK_TEXTURE_STAGE, () => put(F.W3D_CHUNK_TEXTURE_IDS, bytes(Uint32Array.of(0))), () => put(F.W3D_CHUNK_STAGE_TEXCOORDS, bytes(Float32Array.from(uv))))),
  )
  return file.bytes.slice(0, file.size)
}

const pathWith = (kind: string, name: string): string => [...theirs.keys()].filter(path => /^data\/ini\/.*\.ini$/.test(path)).find(path => new RegExp(`^${kind}[ \\t]+${name}\\b`, 'm').test(latin(path)))!
const files = new Map<string, string | Uint8Array>(), change = (path: string, act: (text: string) => string): void => void files.set(path, act((files.get(path) as string | undefined) ?? latin(path)))
files.set('data/ini/object/trialcar.ini', text('Object', 'TrialCar', object))
change('data/ini/weapon.ini', old => old + text('Weapon', 'TrialGun', gun))
change('data/ini/locomotor.ini', old => old + text('Locomotor', 'TrialWay', wheels))
change('data/ini/commandbutton.ini', old => old + text('CommandButton', 'Command_ConstructTrialCar', ownButton))
change('data/ini/commandset.ini', old => old.replace(new RegExp(`^(CommandSet[ \\t]+${bar}\\b[^\\n]*\\n)`, 'm'), `$1  ${place} = Command_ConstructTrialCar\r\n`))
change('data/ini/voice.ini', old => `${old}\r\nAudioEvent TrialYes\r\n  Sounds = trialyes\r\n  Type = ui voice player\r\nEnd\r\n`)
change(pathWith('Object', other.name), old => old.replace(new RegExp(`(^Object[ \\t]+${other.name}\\b[\\s\\S]*?^\\s*BuildCost\\s*=\\s*)\\S+`, 'm'), '$14321'))
files.set('data/ini/mappedimages/handcreated/trial.ini', `MappedImage TrialIcon\r\n  Texture = trialicon.tga\r\n  TextureWidth = ${size}\r\n  TextureHeight = ${size}\r\n  Coords = Left:0 Top:0 Right:60 Bottom:48\r\n  Status = NONE\r\nEnd\r\n`)
files.set('art/textures/trialicon.tga', writeTga({ width: size, height: size, rgb }))
files.set('art/textures/trialpaint.tga', writeTga({ width: size, height: size, rgb: rgb.map(value => 255 - value) }))
files.set('art/w3d/trialcar.w3d', box())
files.set('data/audio/sounds/trialyes.wav', yes)
const language = [...theirs.keys()].map(path => /^data\/([a-z]+)\/generals\.csf$/.exec(path)?.[1]).find(name => name !== undefined)!, words = (name: string, says: string): [string, string][] => [['OBJECT:TrialCar', name], ['CONTROLBAR:TrialCar', says]]
files.set(`data/${language}/generals.csf`, writeCSF(new Map([...before.texts, ...words(title, about)])))
if (language !== 'german') files.set('data/german/generals.csf', writeCSF(new Map(words('Versuchswagen', 'Damit jemand es versucht'))))
for (const [name, file] of filesIn(join(import.meta.dirname, '../maps/Whitehorn'))) files.set(`maps/trial hill/${name.replace('whitehorn.', 'trial hill.')}`, file.read())
const mod = join(folder, '!Trial.big'), out = join(folder, 'trial')
writeFileSync(mod, writeBig([...files].map(([name, content]) => ({ name: name.replaceAll('/', '\\'), content }))))

// ---- and the pack

console.log(execFileSync(process.execPath, [join(import.meta.dirname, '../tools/modpack.ts'), mod, out, '--game', resolve(game), '--name', 'Trial', '--author', 'somebody'], { encoding: 'utf8' }).trimEnd())
const missing = readFileSync(`${out}.missing.txt`, 'utf8'), { pack, mistakes } = openPack(await filesAt(out))
assert.deepEqual(mistakes, [])
const [, same, all] = /^(\d+) of (\d+) numbers/m.exec(missing)!
assert.equal(same, all, missing)
assert.ok(!/^ +\d+ {2}/m.test(missing), `not all of it is in the pack:\n${missing}`)
assert.deepEqual([...pack!.assets.keys()].sort(), ['models/trialcar.glb', 'pictures/trialicon.png', 'sounds/trialyes.wav'])
assert.ok([...pack!.maps.keys()].some(path => /\.map$/.test(path)))
if (language !== 'german') assert.equal(pack!.texts.get('de')?.get(title), 'Versuchswagen')
console.log(execFileSync(process.execPath, [join(import.meta.dirname, '../tools/pack.ts'), 'check', out, resolve(game)], { encoding: 'utf8' }).trimEnd())
console.log('All of it has come through.')
if (!keep) rmSync(folder, { recursive: true })
