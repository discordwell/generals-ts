// What is wrong with a model of our own (docs/own-models.md), in words, and how it looks beside the game's in whose place it stands: near by and from where one plays, in each of the game's movements, in two armies' colours.
//
//   node tools/models/check.ts FILE.glb FOLDER [--out build/models] [--size 320] [--only MODEL] [--enhance 324] [--looks] [--quick] [--words] [--found] [--men models/men/movements.glb]
//
// FOLDER holds Generals and Zero Hour. --size: points of each picture, 720 for a building. --only: of several models whose place it takes, the pictures of this one. --looks: also chosen, half seen, found while it hides, and behind something. --words: only what is wrong, in some seconds and without pictures. --quick: one small picture, NAME-quick.png, while one tries: near by and from where one plays, in one state and for one army. --found: also NAME-found.json, a soldier as the real game shows him, for whoever counts how soon one finds him. The pictures show the game's own model too, so they stay at home.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { weather } from '../../src/browser/cratelook.ts'
import * as Engine from '../../src/engine/all.ts'
import { type Men, readMen } from '../../src/formats/movements.ts'
import { type OwnModel, readOwnModel } from '../../src/formats/ownmodel.ts'
import { byTable, checkFile } from '../../src/formats/traitstable.ts'
import type { Skin } from '../../src/rust/drawing.ts'
import { enhanceFrom } from '../../src/rust/enhance.ts'
import { FrameWriter, Intake, type UnitLook } from '../draw/intake.ts'
import { built } from '../rust/built.ts'
import { asAddresses } from './beside.ts'
import { askedBy, tooMuch } from './faces.ts'
import { add, type GameModel, isOf, movementOf, rotate, startGame, textures } from './game.ts'
import type { Cell, ShowOrder } from './show.ts'
import { ShowPage } from './showpage.ts'
import { allSo, calledWith, shownAt, stepsIn, TABLE, tableIn, traitsFor, waitsForRow } from './table.ts'
import { viewOf } from './view.ts'
import { type Box, boxOf, otherLetters, outfitsToSee, type Place, wordsOn } from './words.ts'

const { values, positionals: [file, folder] } = parseArgs({ allowPositionals: true, options: { quick: { type: 'boolean', default: false }, found: { type: 'boolean', default: false }, words: { type: 'boolean', default: false }, out: { type: 'string', default: 'build/models' }, size: { type: 'string', default: '320' }, only: { type: 'string', default: '' }, enhance: { type: 'string', default: '324' }, looks: { type: 'boolean', default: false }, men: { type: 'string', default: 'models/men/movements.glb' } } })
if (!file || !folder) throw new Error('usage: node tools/models/check.ts FILE.glb FOLDER')

const { G } = Engine

const bytes = readFileSync(file)
let own: OwnModel | null = null
let men: Men | null = null
/** Of the pictures beside it, by their names */
let beside: Record<string, string> = {}
try {
  own = readOwnModel(bytes, basename(file))
  beside = asAddresses(own, dirname(file))
  if (own.carries) men = readMen(readFileSync(values.men))
} catch (error) {
  console.log(`${file} CANNOT BE USED: ${(error as Error).message}`)
  process.exit(1)
}

const { table, mistakes } = tableIn(dirname(file)), lines = traitsFor(table, file), inTable = checkFile(table, basename(file), own.traits)
/** What stands in the table goes before the names of the meshes. */
const asTold = (model: OwnModel, name: string): OwnModel => {
  try {
    return byTable(model, traitsFor(table, name).traits ?? [])
  } catch {
    return model // checkFile says why.
  }
}
own = asTold(own, file)

startGame(folder)
const { bad, odd, good, places } = wordsOn(own, bytes, men)
bad.push(...[...mistakes, ...inTable.wrong].map(({ line, text }) => `${TABLE}, line ${line}: ${text}`))
if (lines.traits && inTable.silent.length > 0) odd.push(`${TABLE} has no line for ${inTable.silent.join(', ')}: how often they come their own names say.`)
const stemOf = (name: string): string => name.replace(/(_[de]\d?)?\.glb$/i, '').toLowerCase()
for (const name of readdirSync(dirname(file)).filter(name => /\.glb$/i.test(name) && name !== basename(file) && stemOf(name) === stemOf(basename(file)))) {
  const other = otherLetters(own, asTold(readOwnModel(readFileSync(join(dirname(file), name)), name), name), name)
  if (other) odd.push(other)
}
const asks = built('drawpage') ? tooMuch(await askedBy(file)) : null
if (asks) odd.push(`${asks}. Fewer seams and hard edges, or paint in place of faces: node tools/models/faces.ts ${basename(file, '.glb')}`)
if (values.words) {
  for (const line of bad) console.log(`WRONG: ${line}`)
  process.exit(bad.length > 0 ? 1 : 0)
}

// ---- Pictures

const textOf = (words: ArrayBufferView): string => Buffer.from(words.buffer, words.byteOffset, words.byteLength).toString('base64')
const ARMIES = [0x3060ff, 0xff2818] as const
const SIZE = values.quick ? 240 : Number(values.size), FOUND = 64, BACKGROUND: [number, number, number] = [0.44, 0.39, 0.31]
/** Points of the screen for a step of the world where one usually plays, on a screen with small points */
const USUAL = 8
/** `Unit::marks` of rust/draw/src/format.rs */
const CASTS = 1, GLOWS_ONLY = 8, HIDES = 16, SHINES_THROUGH = 32
/** `state` of rust/draw/src/men_play.rs */
const STATE = { MOVING: 1, DYING: 2, FREEFALL: 16, ATTACKING: 64, FIRING: 256, PRONE: 8192, RAISING_FLAG: 16384, ARMED: 1 << 29 }
/** In the game's words: he has the weapon that an upgrade gives him */
const ARMED = /\+?WEAPONSET_PLAYER_UPGRADE/
/** What one of our men does in a picture: for so many seconds, so fast, and a shot so long before its end */
interface Does { states: number; seconds: number; speed?: number; shot?: number }
/** The first one is as most are. All other traits are shown once behind the movements. */
const OUTFITS = outfitsToSee(own)
const LOOKS: Record<string, UnitLook> = {
  'is chosen': { tint: [0.4, 0.4, 0.4] }, 'is half seen': { opacity: 0.45 }, 'hides, and was found': { opacity: 0.6, glow: 1 }, 'hides: only its heat': { glow: 1, marks: GLOWS_ONLY }, 'stands behind something': { marks: CASTS | SHINES_THROUGH },
}

/** Around the game's model in this frame of a movement */
function boxAt({ name, meshes, bones }: GameModel, movement: string | null, frame: number): Box {
  const moved = movement && movementOf(name, movement)?.frames[frame]
  // Of some bridges all is drawn with holes, and nothing counts as solid.
  const solid = meshes.filter(({ isSolid }) => isSolid), all = (solid.length ? solid : meshes).flatMap(({ places, bones: links }) => places.map((place, v) => {
    const rest = bones[links[v]!]!, [x, y, z, w] = rest.turn, now = moved ? moved[links[v]!]! : rest
    return add(now.place, rotate(now.turn, rotate([-x, -y, -z, w], add(place, rest.place.map(value => -value) as [number, number, number]))))
  }))
  // What a movement does not show lies far below the ground, or far to the side: `Model::away` of rust/draw/src/model.rs
  return boxOf(all.filter(place => place[2] > -50 && Math.hypot(...place) < 1000))
}

async function picture({ name, theirs, uses }: Place): Promise<void> {
  const crate = built('drawpage')
  if (!crate) return void odd.push('There are no pictures without the crate (tools/rust/built.ts).')
  const skins: ShowOrder['skins'] = [], animations: string[] = []
  let model = ''
  const kind = uses.units.map(unit => G.TheThingFactory!.findTemplate(unit, false)).find(kind => kind) ?? null
  const intake = new Intake(Engine, textures(), ARMIES, {
    addModel: words => { model = textOf(words); return 0 },
    addAnimation: (_, poses) => animations.push(textOf(poses)),
    addSkin: (number, { bytes, ...skin }: Skin) => void skins.push({ ...skin, number, bytes: textOf(bytes) }),
  }, new Map([[name, { address: '', men: null, treads: [] }]]))
  const robj = Engine.WW3DAssetManager.Get_Instance()!.Create_Render_Obj(name)!, known = intake.know(robj, kind, false)
  if (known.look === null) return void bad.push(`${name} is one of the few models that the crate does not draw: ${[...intake.unknown.keys()].join(', ')}.`)

  // One movement for each thing that it can do
  const wanted: [what: string, state: RegExp, at: number, own: Does][] = [
    ['stands', /^STANDING$/, 0, { states: 0, seconds: 1 }], ['walks', /(^|\+)MOVING/, 0.3, { states: STATE.MOVING, seconds: 0.9, speed: 20 }], ['fires', /FIRING/, 0.2, { states: STATE.ATTACKING | STATE.FIRING, seconds: 1, shot: 0.1 }], ['lies', /PRONE/, 0.5, { states: STATE.PRONE, seconds: 1 }],
    ['dies', /DYING/, 0.45, { states: STATE.DYING, seconds: 0.8 }], ['is dead', /DYING/, 1, { states: STATE.DYING, seconds: 5 }], ['falls', /FREEFALL|PARACHUTING/, 0.5, { states: STATE.FREEFALL, seconds: 1 }],
    ['does more', /RAISING_FLAG|UNPACKING|SPECIAL_CHEERING/, 0.5, { states: STATE.RAISING_FLAG, seconds: 1.5 }],
  ]
  const poses: { what: string; animation: number; frame: number; box: Box; look?: UnitLook; own: Does; isNight?: boolean; outfit?: number; answers?: number }[] = [{ what: 'at rest', animation: 0, frame: 0, box: boxAt(theirs, null, 0), own: { states: 0, seconds: 0 } }], movements = [...uses.movements]
  for (const isArmed of own!.brings.some(({ by }) => by === 'armed') ? [false, true] : [false]) for (const [what, state, at, own] of wanted) {
    const plain = movements.find(([, states]) => [...states].some(one => state.test(one)))
    const movement = (isArmed && movements.find(([, states]) => [...states].some(one => ARMED.test(one) && state.test(one.replace(ARMED, '') || 'STANDING')))) || plain, anim = movement && Engine.WW3DAssetManager.Get_Instance()!.Get_HAnim(movement[0])
    const frame = anim ? Math.floor(at * (anim.Get_Num_Frames() - 1)) : 0
    if (anim) poses.push({ what: isArmed ? `${what}, armed` : what, animation: intake.animation(known, anim), frame, box: boxAt(theirs, movement[0], frame), own: isArmed ? { ...own, states: own.states | STATE.ARMED } : own })
  }

  if (values.looks) for (const [what, look] of Object.entries(LOOKS)) poses.push({ ...(poses[1] ?? poses[0]!), what, look })

  // What waits for something is seen here, and nowhere else.
  for (const { outfit, worn } of OUTFITS.filter(({ worn }, at) => at > 0 || worn.some(({ when }) => when.length > 0))) for (let step = 0; step < stepsIn(worn); step++) {
    poses.push({ ...(poses[1] ?? poses[0]!), what: shownAt(worn, step).map(calledWith).join(' '), outfit, answers: allSo(lines.traits ?? [], step) })
  }

  const isSoldier = theirs.parts.some(({ isSkin }) => isSkin)
  /** From the side and from above, its middle and how large it can be in the picture */
  const placed = kind?.isKindOf(Engine.KindOfType.KINDOF_STRUCTURE) ? -Math.PI / 2 - kind.getPlacementViewAngle() : null // A building as whoever builds it sees it
  const shots = ([[placed ?? 0.6, 0.4, 1], [(placed ?? 0.358) + Math.PI, 0.5, 1], [placed ?? 0.6, 0.65, 0]] as const).map(([turn, pitch, isNear]) => ({ turn, pitch, points: ({ box: [least, most] }: (typeof poses)[number]) => {
    const near = (0.94 * SIZE) / Math.hypot(...most.map((value, k) => value - least[k]!))
    return isNear ? near : Math.min(USUAL, near)
  } }))
  const writer = new FrameWriter()
  const frameOf = (look: number, house: number, { what, animation, frame, look: how, own: { states, seconds, speed = 0, shot = -1 }, outfit = OUTFITS[0]!.outfit, answers = 0 }: (typeof poses)[number], who = 7, way = 0): string[] => {
    const hidden = theirs.parts.reduce((bits, part, i) => bits | (i < 32 && isOf(uses.flashes, part.name) && !what.startsWith('fires') ? 1 << i : 0), 0) >>> 0
    const row = { place: [0, 0, 0] as [number, number, number], turn: [0, 0, Math.sin(way / 2), Math.cos(way / 2)] as [number, number, number, number], scale: 1, look, animation, frame, hidden, treads: [0, 0] as [number, number], house, controls: [] }
    // One of our men begins to do it while he stands, and then goes on for so long.
    const before = men ? 15 : 0, count = men ? before + Math.round(30 * seconds) + 1 : 2
    return Array.from({ length: count }, (_, number) => {
      const left = (count - 1 - number) / 30, did = { states: number < before ? states & STATE.ARMED : states, shots: shot >= left ? 1 : 0, lasts: 0, number: who }
      writer.begin()
      writer.unit({ ...row, place: [-speed * left, 0, 0] }, 1, 0, { set: isSoldier ? 1 : 0, outfit, answers, ...how, ...(men && look === 1 && { did }) })
      // The game's model stands before it, and hides half of it.
      if (how?.marks! & SHINES_THROUGH) writer.unit({ ...row, look: 2, place: [6, 4, 0] }, 2, 1, { set: isSoldier ? 1 : 0, marks: HIDES })
      return textOf(writer.end(number + 1, 1000 + Math.round((number * 1000) / 30)))
    })
  }
  const columns = [[0, 1, 0], [0, 1, 1], [1, 2, 0], [1, 2, 1], [2, 1, 0], [2, 1, 1], [2, 2, 0], [2, 2, 1]] as const
  // What shines by night is seen by night alone.
  if (own!.materials.some(({ glow }) => glow.some(Boolean))) poses.push({ ...poses[0]!, what: 'by night', isNight: true })
  const rows = poses.map(pose => columns.map(([way, house, look]): Cell => ({ isOurs: look === 1, isNight: pose.isNight === true, frames: frameOf(look, house, pose), view: textOf(viewOf(pose.box[0].map((value, k) => (value + pose.box[1][k]!) / 2), shots[way]!.turn, shots[way]!.pitch, shots[way]!.points(pose), SIZE)) })))

  if (values.quick) {
    const one = rows[poses[1] && !poses[1].isNight ? 1 : 0]!
    rows.splice(0, rows.length, one.slice(0, 2), one.slice(4, 6))
  }

  /** The light of an afternoon without a map, or that of a map; and that of a night, whose suns are a third as bright, as on most maps. */
  const lightOf = (map: string | null, isNight = false): string => {
    const data = G.TheWritableGlobalData!, hour = data.m_timeOfDay
    if (map) {
      const stream = new Engine.CachedFileInputStream()
      if (!stream.open(`Maps\\${map}\\${map}.map`)) throw new Error(`There is no map ${map}.`)
      const file = new Engine.DataChunkInput(stream)
      file.registerParser('GlobalLighting', '', Engine.WorldHeightMap.ParseLightingDataChunk)
      file.parse(null)
      G.TheDisplay!.setTimeOfDay(data.m_timeOfDay)
    }
    const scene = Engine.W3DDisplay.m_3DScene as Engine.RTS3DScene
    ;(scene as unknown as { updateFixedLightEnvironments(): void }).updateFixedLightEnvironments()
    const terrain = G.TheTerrainRenderObject
    if (!terrain) G.TheTerrainRenderObject = { getShroud: () => null } as unknown as NonNullable<typeof terrain>
    if (isNight) data.m_timeOfDay = Engine.TimeOfDay.TIME_OF_DAY_NIGHT
    const light = weather(scene, intake.palette)
    data.m_timeOfDay = hour
    G.TheTerrainRenderObject = terrain
    return textOf(isNight ? light.map((value, i) => (i < 84 && i % 4 < 3 && i % 28 >= 12 ? value * 0.35 : value)) : light)
  }

  const lowest = poses[0]!.box[0][2]!
  const order: ShowOrder = {
    wasm: Buffer.from(crate[0]!).toString('base64'), model, animations, skins, weather: lightOf(null), night: lightOf(null, true), file: bytes.toString('base64'), wish: { traits: waitsForRow(lines.traits ?? []), pictures: beside, scale: 1, bones: theirs.bones.map(({ name, place, turn }) => ({ name, place, turn })), parts: theirs.parts },
    men: men && readFileSync(values.men).toString('base64'),
    // What flies reaches below 0, and the ground would hide its belly and its tail.
    ground: (lowest < -1 ? lowest : 0) - 0.05, enhance: enhanceFrom(values.enhance), background: BACKGROUND, size: SIZE, rows, names: values.quick ? ['near', 'where one plays'] : poses.map(({ what }) => what), heads: values.quick ? ["the game's", 'ours'] : ["the game's, near", 'ours', "the game's, from behind", 'ours', "the game's, where one plays", 'ours', "the game's, another army", 'ours'],
  }
  const page = new ShowPage()
  const { picture, cells, said } = await page.show(order)
  if (values.found && isSoldier && !values.quick) {
    // As tools/draw/outline.ts has them in the real game on a screen 1,440 wide, by the light of three maps: the game's as the original draws it, ours with the better graphics. First from where that camera stands, then from all around: he turns, and the camera and the sun stay.
    const TURNS = [-0.2, -0.45, -0.7, 0.8, 2.1, 3.4, 4.7], SOUTH = -Math.PI / 2, pose = poses[1] ?? poses[0]!, maps: Record<string, string[]> = {}
    for (const map of ['tournament desert', 'winter wolf', 'green pastures']) {
      const { cells } = await page.show({
        ...order, weather: lightOf(map), size: FOUND, heads: Array<string>(6 * TURNS.length).fill(''), names: [''],
        // The third of each: how ours covers the picture where no edge is mixed with the ground.
        rows: [[0, 1].flatMap(look => TURNS.flatMap((turn, number) => ([[1, order.enhance], [2, order.enhance], [1, order.enhance & ~15]] as const).map(([house, enhance]): Cell => ({ isOurs: look === 1, isNight: false, enhance: look === 1 ? enhance : 0, onGround: true, frames: frameOf(look, house, pose, 7 + number, SOUTH - turn), view: textOf(viewOf([0, 0, 7.4], SOUTH, 0.565, 2.25, FOUND)) }))))],
      })
      maps[map] = cells[0]!.map(({ points }) => points)
    }
    mkdirSync(values.out, { recursive: true })
    writeFileSync(join(values.out, `${name}-found.json`), JSON.stringify({ size: FOUND, background: BACKGROUND, armies: ARMIES, turns: TURNS, maps }))
  }
  bad.push(...said.map(text => text.replace(/^blob:\S+/, 'The file')))
  if (values.quick) {
    mkdirSync(values.out, { recursive: true })
    const path = join(values.out, `${name}-quick.png`)
    writeFileSync(path, Buffer.from(picture, 'base64'))
    return void good.push(`A QUICK PICTURE: ${path}. It shows the game's model too: it stays at home.`)
  }

  // From where one plays: how much of the picture it covers, and how much of it has the colour of its army
  const apart = (a: Buffer, b: Buffer, i: number): boolean => [0, 1, 2].some(k => Math.abs(a[3 * i + k]! - b[3 * i + k]!) > 16)
  const shares = cells.map((row, i) => ({ row, ...poses[i]! })).filter(({ look, isNight }) => !look && !isNight).map(({ row, what }) => {
    const [theirsOne, oursOne, theirsOther, oursOther] = row.slice(4).map(({ points }) => Buffer.from(points, 'base64')) as [Buffer, Buffer, Buffer, Buffer]
    const count = (one: Buffer, other: Buffer): number => Array.from({ length: SIZE * SIZE }, (_, i) => Number(apart(one, other, i))).reduce((sum, is) => sum + is, 0)
    return { what, size: row[5]!.covered / row[4]!.covered, theirs: count(theirsOne, theirsOther) / row[4]!.covered, ours: count(oursOne, oursOther) / row[5]!.covered }
  })
  const percent = (value: number): string => `${Math.round(100 * value)} %`, mean = (of: (share: (typeof shares)[number]) => number): number => shares.reduce((sum, share) => sum + of(share), 0) / shares.length
  const text = `From where one plays it covers ${percent(mean(({ size }) => size))} of the points that the game's covers (${shares.map(({ what, size }) => `${what} ${percent(size)}`).join(', ')}).`
  ;(shares.some(({ size }) => size > 1.12 || size < 0.85) ? odd : good).push(text)
  const [army, before] = [mean(({ ours }) => ours), mean(({ theirs }) => theirs)]
  ;(army < 0.75 * before || army > 1.6 * before ? odd : good).push(`The colour of its army is on ${percent(army)} of its points, and on ${percent(before)} of the game's.`)
  mkdirSync(values.out, { recursive: true })
  const path = join(values.out, `${name}.png`)
  writeFileSync(path, Buffer.from(picture, 'base64'))
  if (page.asBefore) good.push('Nothing of it has changed since these pictures were taken, so they are as before.')
  good.push(`PICTURES: ${path}. They show the game's model too: they stay at home.`)
}
const shown = places.filter(({ name }) => !values.only || name.toLowerCase() === values.only.toLowerCase())
for (const place of values.quick ? shown.slice(0, 1) : shown) await picture(place)

const say = (head: string, lines: string[]): void => { if (lines.length) console.log(`\n${head}\n${[...new Set(lines)].map(line => `  - ${line}`).join('\n')}`) }
console.log(bad.length ? `${file} IS NOT READY.` : odd.length ? `${file} can be used. Some of it could be better.` : `${file} is right.`)
say('WRONG:', bad)
say('BETTER OTHERWISE:', odd)
say('AS IT IS:', good)
process.exit(bad.length ? 1 : 0)
