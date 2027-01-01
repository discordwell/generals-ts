// What is wrong with a model of our own (docs/own-models.md), in words, and how it looks beside the game's in whose place it stands: near by and from where one plays, in each of the game's movements, in two armies' colours.
//
//   node tools/models/check.ts FILE.glb FOLDER [--out build/models] [--enhance 324] [--looks] [--words] [--men models/men/movements.glb]
//
// FOLDER holds Generals and Zero Hour. --looks: also chosen, half seen, found while it hides, and behind something. --words: only what is wrong, in some seconds and without pictures. The pictures show the game's own model too, so they stay at home.

import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { weather } from '../../src/browser/cratelook.ts'
import * as Engine from '../../src/engine/all.ts'
import { Glb } from '../../src/formats/glb.ts'
import { type Men, readMen } from '../../src/formats/movements.ts'
import { fitOwnModel, type OwnMesh, type OwnModel, plainName, readOwnModel } from '../../src/formats/ownmodel.ts'
import type { Skin } from '../../src/rust/drawing.ts'
import { enhanceFrom } from '../../src/rust/enhance.ts'
import { FrameWriter, Intake, type UnitLook } from '../draw/intake.ts'
import { built } from '../rust/built.ts'
import { add, type GameModel, isOf, modelOf, movementOf, rotate, startGame, textures, type Uses, usesOf } from './game.ts'
import type { Cell, Shown, ShowOrder } from './show.ts'

const { values, positionals: [file, folder] } = parseArgs({ allowPositionals: true, options: { words: { type: 'boolean', default: false }, out: { type: 'string', default: 'build/models' }, enhance: { type: 'string', default: '324' }, looks: { type: 'boolean', default: false }, men: { type: 'string', default: 'models/men/movements.glb' } } })
if (!file || !folder) throw new Error('usage: node tools/models/check.ts FILE.glb FOLDER')

/** So many triangles are plenty for a soldier, and for anything else. */
const PLENTY = [6000, 20_000] as const
const { G } = Engine
const bad: string[] = [], odd: string[] = [], good: string[] = []
const round = (value: number): string => value.toFixed(1)

const bytes = readFileSync(file)
let own: OwnModel | null = null
let men: Men | null = null
try {
  own = readOwnModel(bytes, basename(file))
  if (own.carries) men = readMen(readFileSync(values.men))
} catch (error) {
  console.log(`${file} CANNOT BE USED: ${(error as Error).message}`)
  process.exit(1)
}

/** What the reader passes over without a word. */
function lookAtFile(): void {
  const { json } = new Glb(bytes), primitives = (json.meshes ?? []).flatMap(({ primitives }) => primitives), has = (name: string): boolean => primitives.some(({ attributes }) => attributes[name] !== undefined)
  if (json.animations?.length) bad.push(`There are ${json.animations.length} movements in the file. They are Electronic Arts': export it without animations.`)
  const names = [...(json.nodes ?? []), ...(json.meshes ?? []), ...(json.materials ?? []), ...(json.images ?? [])].map(({ name = '' }) => name).filter(name => /^THEIRS /i.test(name))
  if (names.length) bad.push(`The pattern is still in the file (${[...new Set(names)].slice(0, 4).join(', ')}). It is Electronic Arts': export only your own.`)
  if (has('JOINTS_1')) odd.push('Some corners hang on more than four bones. Only four of them count: limit the weights to four.')
  if (has('COLOR_0')) odd.push('Corners have colours. They are not shown.')
  if (primitives.some(primitive => (primitive as { targets?: unknown }).targets)) odd.push('There are shape keys. They are not shown.')
  for (const { name = '', alphaMode } of json.materials ?? []) if (alphaMode === 'BLEND') odd.push(`The material ${name} can be seen through (BLEND). It is shown as solid: leave the alpha socket of the shader alone, or use MASK for holes.`)
  const more = (json.extensionsUsed ?? []).filter(name => name !== 'EXT_texture_webp')
  if (more.length) odd.push(`The file uses ${more.join(', ')}. Nothing of that is shown.`)
  if (bytes.length > 3e6) odd.push(`The file has ${round(bytes.length / 1e6)} MB, and each player fetches it. Pictures of 1,024 points and WebP or JPEG where no alpha is needed make it small.`)
}

type Box = [least: number[], most: number[]]
const boxOf = (places: readonly ArrayLike<number>[]): Box => [0, 1].map(end => [0, 1, 2].map(axis => places.reduce((best, place) => (end ? Math.max(best, place[axis]!) : Math.min(best, place[axis]!)), end ? -Infinity : Infinity))) as Box
const isShadow = ({ name }: OwnMesh): boolean => plainName(name) === 'shadow'
const cornersOf = ({ meshes }: OwnModel, isOfShadow = false): number[][] => meshes.filter(mesh => isShadow(mesh) === isOfShadow).flatMap(({ places }) => Array.from({ length: places.length / 3 }, (_, v) => [places[3 * v]!, places[3 * v + 1]!, places[3 * v + 2]!]))

function lookAt(own: OwnModel, name: string, theirs: GameModel, uses: Uses): void {
  const parts = theirs.parts.filter(({ isSeen }) => isSeen), partNames = parts.map(({ name }) => name.toLowerCase())
  const isSoldier = parts.some(({ isSkin }) => isSkin), body = own.meshes.filter(mesh => !partNames.includes(plainName(mesh.name)))
  /** Our own tracks stand in the place of no part (docs/vehicles.md). */
  const strange = body.filter(({ name }) => !/^(track_(left|right)|shadow)$/.test(plainName(name)))
  /** Nothing of ours stands in its place. */
  const kept = (part: string): boolean => !own.without.includes(part) && !(own.without.includes('solid') && !own.keep.includes(part) && parts.some(({ name, isSolid }) => isSolid && name.toLowerCase() === part)) && !own.meshes.some(mesh => plainName(mesh.name) === part) && !(body.length > 0 && parts.some(({ name, isSkin }) => isSkin && name.toLowerCase() === part))
  try {
    fitOwnModel(own, theirs, own.pictures.map((_, i) => i + 1), men)
    good.push(`It fits on ${name}, which ${uses.units.length} kinds of units show.`)
  } catch (error) {
    bad.push(`In the place of ${name}: ${(error as Error).message}`)
  }

  // What only throws the shadow
  const shade = cornersOf(own, true)
  if (shade.length) {
    const [[least, most], [from, to]] = [boxOf(cornersOf(own)), boxOf(shade)], faces = own.meshes.filter(isShadow).reduce((sum, { corners }) => sum + corners.length / 3, 0)
    if (from.some((value, axis) => axis < 2 && value < least[axis]! - 0.1) || to.some((value, axis) => value > most[axis]! + 0.1)) bad.push('The shadow body reaches out of the model, and would lay a shadow on its walls and its roof. It has to lie a little inside them.')
    if (faces > 1000) odd.push(`The shadow body has ${faces} triangles. 1,000 are plenty.`)
  }

  // Bones
  const used = new Set(own.meshes.flatMap(({ links, weights, bone }) => (links ? [...new Set(links.filter((_, i) => weights![i]! > 0))] : [bone])))
  if (!own.carries) own.bones.forEach((bone, i) => {
    const there = theirs.bones.find(({ name }) => name.toLowerCase() === bone.name.toLowerCase())
    if (!there) return void (!used.has(i) && odd.push(`${name} has no bone ${bone.name}. Nothing hangs on it, so it does no harm.`))
    const away = Math.hypot(...bone.place.map((value, k) => value - there.place[k]!))
    if (away > 0.05) (used.has(i) ? bad : odd).push(`The bone ${bone.name} lies ${away.toFixed(2)} away from where ${name} has it at rest: the rest pose has been changed.`)
  })
  const places = cornersOf(own)
  if (!own.carries) for (const { name: bone, place } of theirs.bones.filter(({ name }) => isOf(uses.shots, name))) {
    const near = places.reduce((least, corner) => Math.min(least, Math.hypot(...corner.map((value, k) => value - place[k]!))), Infinity)
    if (near > 1) odd.push(`Shots start at the bone ${bone} (${place.map(round).join(', ')}), and the nearest corner is ${round(near)} away: the end of the barrel has to lie there.`)
  }

  // Parts
  if (strange.length && !isSoldier && !own.without.includes('solid')) odd.push(`${[...new Set(strange.map(({ name }) => name))].join(', ')}: ${name} has no part of this name, so it stands beside the game's and not in its place. Parts: ${parts.map(({ name }) => name).join(', ')}.`)
  for (const part of [...own.without, ...own.keep]) if (part !== 'solid' && !partNames.includes(part)) odd.push(`'without' or 'keep' names ${part}, and ${name} has no such part.`)
  for (const part of partNames) {
    const why = isOf(uses.flashes, part) ? 'flashes when it fires' : uses.hidden.has(part) ? 'is hidden and shown by the game' : ''
    if (own.without.includes(part)) (why ? odd : good).push(`The part ${part}${why && `, which ${why},`} is not seen any more, as the file wants it.`)
    else if (kept(part)) good.push(`The part ${part}${why && `, which ${why},`} stays as the game has it.`)
  }

  // Size
  const [ours, game] = [boxOf(places), boxOf(theirs.meshes.filter(({ isSolid, name }) => isSolid && !kept(name.toLowerCase())).flatMap(({ places }) => places))]
  const ways = ['to its back', 'to its right', 'down', 'to its front', 'to its left', 'up']
  ;[...ours[0].map((value, axis) => game[0][axis]! - value), ...ours[1].map((value, axis) => value - game[1][axis]!)].forEach((more, way) => {
    if (!own.carries && more > Math.max(0.3, 0.02 * (game[1][way % 3]! - game[0][way % 3]!))) odd.push(`At rest it reaches ${round(more)} further ${ways[way]} than ${name}. Nothing may get larger.`)
  })
  good.push(`Size at rest: ${[0, 1, 2].map(axis => round(ours[1][axis]! - ours[0][axis]!)).join(' x ')}, the game's ${[0, 1, 2].map(axis => round(game[1][axis]! - game[0][axis]!)).join(' x ')} (along, across, high).`)

  // Whose work it is
  const near = new Set(places.map(place => place.map(value => value.toFixed(2)).join(' ')))
  for (const { name: part, places: pattern } of theirs.meshes.filter(({ isSolid }) => isSolid)) {
    const same = new Set(pattern.map(place => place.map(value => value.toFixed(2)).join(' '))), count = [...same].filter(place => near.has(place)).length
    if (same.size > 20 && count > same.size / 4) bad.push(`${count} of the ${same.size} corners of the game's ${part} are in the file: that is Electronic Arts' work and not ours.`)
  }

  // Faces and matter
  // Of what takes turns from man to man one is seen: the largest of each letter.
  const most = new Map<number, number>()
  for (const { corners, choice } of own.meshes) {
    const key = choice ? 256 * choice[0] + choice[1] : 0
    most.set(key, (most.get(key) ?? 0) + corners.length / 3)
  }
  const letters = new Set([...most.keys()].map(key => key >> 8))
  const triangles = [...letters].reduce((sum, letter) => sum + Math.max(...[...most].flatMap(([key, count]) => (key >> 8 === letter ? [count] : []))), 0), plenty = PLENTY[isSoldier ? 0 : 1]
  good.push(`${triangles} triangles, ${own.meshes.length} meshes, ${own.materials.length} materials, ${own.pictures.length} pictures.`)
  if (triangles > plenty) odd.push(`${triangles} triangles are more than one sees: ${plenty} are plenty.`)
  const armies = own.materials.filter(({ isArmy }) => isArmy)
  if (theirs.meshes.some(({ hasArmy, name }) => hasArmy && !kept(name.toLowerCase())) && armies.length === 0) odd.push("No material's name ends in _army, so nobody sees whose it is.")
  let turned = 0
  for (const { corners, places, normals, name: mesh } of own.meshes) {
    for (let t = 0; t < corners.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => places.subarray(3 * corners[t + k]!, 3 * corners[t + k]! + 3)) as [Float32Array, Float32Array, Float32Array], n = normals.subarray(3 * corners[t]!, 3 * corners[t]! + 3)
      const [u, v] = [b, c].map(end => [0, 1, 2].map(k => end[k]! - a[k]!)) as [number[], number[]]
      if ((u[1]! * v[2]! - u[2]! * v[1]!) * n[0]! + (u[2]! * v[0]! - u[0]! * v[2]!) * n[1]! + (u[0]! * v[1]! - u[1]! * v[0]!) * n[2]! < 0) turned++
    }
    if (normals.some(value => !Number.isFinite(value))) bad.push(`Normals of ${mesh} are no numbers.`)
  }
  if (turned > triangles / 50) odd.push(`${turned} faces look to the inside: recalculate the normals.`)
}

startGame(folder)
lookAtFile()
if (own.replaces.length === 0) bad.push("Nobody knows whose place it takes: the file has to have the name of one of the game's models, or 'replaces' in its extras.")
const places = own.replaces.flatMap(name => {
  const theirs = modelOf(name)
  if (!theirs?.meshes.length) bad.push(`The game has no model ${name}.`)
  return theirs?.meshes.length ? [{ name, theirs, uses: usesOf(name) }] : []
})
for (const { name, theirs, uses } of places) lookAt(own, name, theirs, uses)
if (values.words) {
  for (const line of bad) console.log(`WRONG: ${line}`)
  process.exit(bad.length > 0 ? 1 : 0)
}

// ---- Pictures

const textOf = (words: ArrayBufferView): string => Buffer.from(words.buffer, words.byteOffset, words.byteLength).toString('base64')
const ARMIES = [0x3060ff, 0xff2818] as const
const SIZE = 320, BACKGROUND: [number, number, number] = [0.44, 0.39, 0.31]
/** Points of the screen for a step of the world where one usually plays, on a screen with small points */
const USUAL = 8
/** `Unit::marks` of rust/draw/src/format.rs */
const CASTS = 1, GLOWS_ONLY = 8, HIDES = 16, SHINES_THROUGH = 32
/** `state` of rust/draw/src/men_play.rs */
const STATE = { MOVING: 1, DYING: 2, FREEFALL: 16, ATTACKING: 64, FIRING: 256, PRONE: 8192, RAISING_FLAG: 16384 }
/** What one of our men does in a picture: for so many seconds, so fast, and a shot so long before its end */
interface Does { states: number; seconds: number; speed?: number; shot?: number }
const LOOKS: Record<string, UnitLook> = {
  'is chosen': { tint: [0.4, 0.4, 0.4] }, 'is half seen': { opacity: 0.45 }, 'hides, and was found': { opacity: 0.6, glow: 1 }, 'hides: only its heat': { glow: 1, marks: GLOWS_ONLY }, 'stands behind something': { marks: CASTS | SHINES_THROUGH },
}

/** Around the game's model in this frame of a movement */
function boxAt({ name, meshes, bones }: GameModel, movement: string | null, frame: number): Box {
  const moved = movement && movementOf(name, movement)?.frames[frame]
  const all = meshes.filter(({ isSolid }) => isSolid).flatMap(({ places, bones: links }) => places.map((place, v) => {
    const rest = bones[links[v]!]!, [x, y, z, w] = rest.turn, now = moved ? moved[links[v]!]! : rest
    return add(now.place, rotate(now.turn, rotate([-x, -y, -z, w], add(place, rest.place.map(value => -value) as [number, number, number]))))
  }))
  // What a movement does not show yet lies far below the ground.
  return boxOf(all.filter(([, , z]) => z > -50))
}

/** `View` of scene.rs, from far away through a long lens */
function viewOf(middle: readonly number[], turn: number, pitch: number, points: number): Float32Array {
  const FAR = 400, wide = (2 * points * FAR) / SIZE, [near, far] = [FAR - 200, FAR + 200]
  const forward = [-Math.cos(pitch) * Math.cos(turn), -Math.cos(pitch) * Math.sin(turn), -Math.sin(pitch)], right = [-Math.sin(turn), Math.cos(turn), 0], up = [-Math.sin(pitch) * Math.cos(turn), -Math.sin(pitch) * Math.sin(turn), Math.cos(pitch)]
  const eye = middle.map((value, k) => value - FAR * forward[k]!), row = (axis: number[], k: number): number[] => [...axis.map(value => value * k), -k * axis.reduce((sum, value, i) => sum + value * eye[i]!, 0)]
  const depth = row(forward, far / (far - near))
  depth[3]! -= (far * near) / (far - near)
  const view = new Float32Array([...row(right, wide), ...row(up, wide), ...depth, ...row(forward, 1), ...eye, 1, ...right, 0, ...up, 0, 0, 0, 0, 1, 0, 0, 0, 0])
  new Int32Array(view.buffer).set([0, 0, SIZE, SIZE], 32)
  return view
}

async function picture({ name, theirs, uses }: (typeof places)[number]): Promise<void> {
  const crate = built('drawpage')
  if (!crate) return void odd.push('There are no pictures without the crate (tools/rust/built.ts).')
  const skins: ShowOrder['skins'] = [], animations: string[] = []
  let model = ''
  const kind = uses.units.map(unit => G.TheThingFactory!.findTemplate(unit, false)).find(kind => kind) ?? null
  const intake = new Intake(Engine, textures(), ARMIES, {
    addModel: words => { model = textOf(words); return 0 },
    addAnimation: (_, poses) => animations.push(textOf(poses)),
    addSkin: (number, { bytes, ...skin }: Skin) => void skins.push({ ...skin, number, bytes: textOf(bytes) }),
  }, new Map([[name, { address: '', men: null, tread: null }]]))
  const robj = Engine.WW3DAssetManager.Get_Instance()!.Create_Render_Obj(name)!, known = intake.know(robj, kind, false)
  if (known.look === null) return void bad.push(`${name} is one of the few models that the crate does not draw: ${[...intake.unknown.keys()].join(', ')}.`)

  // One movement for each thing that it can do
  const wanted: [what: string, state: RegExp, at: number, own: Does][] = [
    ['stands', /^STANDING$/, 0, { states: 0, seconds: 1 }], ['walks', /(^|\+)MOVING/, 0.3, { states: STATE.MOVING, seconds: 0.9, speed: 20 }], ['fires', /FIRING/, 0.2, { states: STATE.ATTACKING | STATE.FIRING, seconds: 1, shot: 0.1 }], ['lies', /PRONE/, 0.5, { states: STATE.PRONE, seconds: 1 }],
    ['dies', /DYING/, 0.45, { states: STATE.DYING, seconds: 0.8 }], ['is dead', /DYING/, 1, { states: STATE.DYING, seconds: 5 }], ['falls', /FREEFALL|PARACHUTING/, 0.5, { states: STATE.FREEFALL, seconds: 1 }],
    ['does more', /RAISING_FLAG|UNPACKING|SPECIAL_CHEERING/, 0.5, { states: STATE.RAISING_FLAG, seconds: 1.5 }],
  ]
  const poses: { what: string; animation: number; frame: number; box: Box; look?: UnitLook; own: Does; isNight?: boolean }[] = [{ what: 'at rest', animation: 0, frame: 0, box: boxAt(theirs, null, 0), own: { states: 0, seconds: 0 } }], movements = [...uses.movements]
  for (const [what, state, at, own] of wanted) {
    const movement = movements.find(([, states]) => [...states].some(one => state.test(one))), anim = movement && Engine.WW3DAssetManager.Get_Instance()!.Get_HAnim(movement[0])
    const frame = anim ? Math.floor(at * (anim.Get_Num_Frames() - 1)) : 0
    if (anim) poses.push({ what, animation: intake.animation(known, anim), frame, box: boxAt(theirs, movement[0], frame), own })
  }

  if (values.looks) for (const [what, look] of Object.entries(LOOKS)) poses.push({ ...(poses[1] ?? poses[0]!), what, look })

  const isSoldier = theirs.parts.some(({ isSkin }) => isSkin)
  /** From the side and from above, its middle and how large it can be in the picture */
  const shots = ([[0.6, 0.4, 1], [3.5, 0.5, 1], [0.6, 0.65, 0]] as const).map(([turn, pitch, isNear]) => ({ turn, pitch, points: ({ box: [least, most] }: (typeof poses)[number]) => {
    const near = (0.94 * SIZE) / Math.hypot(...most.map((value, k) => value - least[k]!))
    return isNear ? near : Math.min(USUAL, near)
  } }))
  const writer = new FrameWriter()
  const frameOf = (look: number, house: number, { what, animation, frame, look: how, own: { states, seconds, speed = 0, shot = -1 } }: (typeof poses)[number]): string[] => {
    const hidden = theirs.parts.reduce((bits, part, i) => bits | (i < 32 && isOf(uses.flashes, part.name) && what !== 'fires' ? 1 << i : 0), 0) >>> 0
    const row = { place: [0, 0, 0] as [number, number, number], turn: [0, 0, 0, 1] as [number, number, number, number], scale: 1, look, animation, frame, hidden, treads: [0, 0] as [number, number], house, controls: [] }
    // One of our men begins to do it while he stands, and then goes on for so long.
    const before = men ? 15 : 0, count = men ? before + Math.round(30 * seconds) + 1 : 2
    return Array.from({ length: count }, (_, number) => {
      const left = (count - 1 - number) / 30, did = { states: number < before ? 0 : states, shots: shot >= left ? 1 : 0, lasts: 0, number: 7 }
      writer.begin()
      writer.unit({ ...row, place: [-speed * left, 0, 0] }, 1, 0, { set: isSoldier ? 1 : 0, ...how, ...(men && look === 1 && { did }) })
      // The game's model stands before it, and hides half of it.
      if (how?.marks! & SHINES_THROUGH) writer.unit({ ...row, look: 2, place: [6, 4, 0] }, 2, 1, { set: isSoldier ? 1 : 0, marks: HIDES })
      return textOf(writer.end(number + 1, 1000 + Math.round((number * 1000) / 30)))
    })
  }
  const columns = [[0, 1, 0], [0, 1, 1], [1, 2, 0], [1, 2, 1], [2, 1, 0], [2, 1, 1], [2, 2, 0], [2, 2, 1]] as const
  // What shines by night is seen by night alone.
  if (own!.materials.some(({ glow }) => glow.some(Boolean))) poses.push({ ...poses[0]!, what: 'by night', isNight: true })
  const rows = poses.map(pose => columns.map(([way, house, look]): Cell => ({ isOurs: look === 1, isNight: pose.isNight === true, frames: frameOf(look, house, pose), view: textOf(viewOf(pose.box[0].map((value, k) => (value + pose.box[1][k]!) / 2), shots[way]!.turn, shots[way]!.pitch, shots[way]!.points(pose))) })))

  // The light of an afternoon, without a map
  const scene = Engine.W3DDisplay.m_3DScene as Engine.RTS3DScene
  ;(scene as unknown as { updateFixedLightEnvironments(): void }).updateFixedLightEnvironments()
  const terrain = G.TheTerrainRenderObject
  if (!terrain) G.TheTerrainRenderObject = { getShroud: () => null } as unknown as NonNullable<typeof terrain>
  const light = weather(scene, intake.palette), night = Float32Array.from(light), data = G.TheWritableGlobalData!, hour = data.m_timeOfDay
  data.m_timeOfDay = Engine.TimeOfDay.TIME_OF_DAY_NIGHT
  // Its suns are a third as bright, as on most maps by night.
  night.set(weather(scene, intake.palette).map((value, i) => (i < 84 && i % 4 < 3 && i % 28 >= 12 ? value * 0.35 : value)))
  data.m_timeOfDay = hour
  G.TheTerrainRenderObject = terrain

  const order: ShowOrder = {
    wasm: Buffer.from(crate[0]!).toString('base64'), model, animations, skins, weather: textOf(light), night: textOf(night), file: bytes.toString('base64'), wish: { scale: 1, bones: theirs.bones.map(({ name, place, turn }) => ({ name, place, turn })), parts: theirs.parts },
    men: men && readFileSync(values.men).toString('base64'),
    enhance: enhanceFrom(values.enhance), background: BACKGROUND, size: SIZE, rows, names: poses.map(({ what }) => what), heads: ["the game's, near", 'ours', "the game's, from behind", 'ours', "the game's, where one plays", 'ours', "the game's, another army", 'ours'],
  }
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('show.ts', import.meta.url))], bundle: true, format: 'iife', target: 'es2023', write: false, logLevel: 'warning' })
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('pageerror', error => console.log(String(error)))
  await page.addScriptTag({ content: outputFiles[0]!.text })
  const { picture, cells, said } = await page.evaluate(order => (globalThis as unknown as { show(order: ShowOrder): Promise<Shown> }).show(order), order)
  await browser.close()
  bad.push(...said.map(text => text.replace(/^blob:\S+/, 'The file')))

  // From where one plays: how much of the picture it covers, and how much of it has the colour of its army
  const apart = (a: Buffer, b: Buffer, i: number): boolean => [0, 1, 2].some(k => Math.abs(a[3 * i + k]! - b[3 * i + k]!) > 16)
  const shares = cells.filter((_, i) => !poses[i]!.look && !poses[i]!.isNight).map(row => {
    const [theirsOne, oursOne, theirsOther, oursOther] = row.slice(4).map(({ points }) => Buffer.from(points, 'base64')) as [Buffer, Buffer, Buffer, Buffer]
    const count = (one: Buffer, other: Buffer): number => Array.from({ length: SIZE * SIZE }, (_, i) => Number(apart(one, other, i))).reduce((sum, is) => sum + is, 0)
    return { size: row[5]!.covered / row[4]!.covered, theirs: count(theirsOne, theirsOther) / row[4]!.covered, ours: count(oursOne, oursOther) / row[5]!.covered }
  })
  const percent = (value: number): string => `${Math.round(100 * value)} %`, mean = (of: (share: (typeof shares)[number]) => number): number => shares.reduce((sum, share) => sum + of(share), 0) / shares.length
  const text = `From where one plays it covers ${percent(mean(({ size }) => size))} of the points that the game's covers (${shares.map(({ size }, i) => `${poses[i]!.what} ${percent(size)}`).join(', ')}).`
  ;(shares.some(({ size }) => size > 1.12 || size < 0.85) ? odd : good).push(text)
  const [army, before] = [mean(({ ours }) => ours), mean(({ theirs }) => theirs)]
  ;(army < 0.75 * before || army > 1.6 * before ? odd : good).push(`The colour of its army is on ${percent(army)} of its points, and on ${percent(before)} of the game's.`)
  mkdirSync(values.out, { recursive: true })
  const path = join(values.out, `${name}.png`)
  writeFileSync(path, Buffer.from(picture, 'base64'))
  good.push(`PICTURES: ${path}. They show the game's model too: they stay at home.`)
}
for (const place of places) await picture(place)

const say = (head: string, lines: string[]): void => { if (lines.length) console.log(`\n${head}\n${[...new Set(lines)].map(line => `  - ${line}`).join('\n')}`) }
console.log(bad.length ? `${file} IS NOT READY.` : odd.length ? `${file} can be used. Some of it could be better.` : `${file} is right.`)
say('WRONG:', bad)
say('BETTER OTHERWISE:', odd)
say('AS IT IS:', good)
process.exit(bad.length ? 1 : 0)
