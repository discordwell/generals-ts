// The skeleton of one of the game's models for whoever models a better one in its place (docs/own-models.md): its bones by name at rest, the game's own mesh beside them as a pattern for size and outline, and all movements
// that its units make with it, as one .glb for Blender or any other program.
//
//   node tools/models/template.ts FOLDER NAME OUT.glb
//
// FOLDER holds Generals and Zero Hour. NAME is that of a model, or of a unit in the game's rules: then it says which models that one has.
//
// WHAT IT WRITES IS MADE OUT OF THE PLAYER'S OWN FILES, WHICH ARE ELECTRONIC ARTS' WORK. It stays at home: never into a repository, never to anybody else.

import { writeFileSync } from 'node:fs'
import { writePng } from '../../judge/png.ts'
import { type Gltf, GlbWriter } from '../../src/formats/glb.ts'
import * as Engine from '../../src/engine/all.ts'
import { add, isOf, modelOf, movementOf, pictureOf, rotate, startGame, usesOf } from './game.ts'

const [folder, name, out] = process.argv.slice(2)
if (!folder || !name || !out?.endsWith('.glb')) throw new Error('usage: node tools/models/template.ts FOLDER NAME OUT.glb')

type Vector = [number, number, number]
type Turn = [number, number, number, number]
interface Standing { place: Vector; turn: Turn }

/** glTF has Y up. */
const lay = ([x, y, z]: Vector): Vector => [x, z, -y]
const laid = ({ place, turn: [x, y, z, w] }: Standing): Standing => ({ place: lay(place), turn: [x, z, -y, w] })
const times = ([ax, ay, az, aw]: Turn, [bx, by, bz, bw]: Turn): Turn => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
const back = ({ place, turn: [x, y, z, w] }: Standing): Standing => {
  const turn: Turn = [-x, -y, -z, w], [a, b, c] = rotate(turn, place)
  return { turn, place: [-a, -b, -c] }
}
const on = (outer: Standing, inner: Standing): Standing => ({ turn: times(outer.turn, inner.turn), place: add(outer.place, rotate(outer.turn, inner.place)) })

startGame(folder)
const model = modelOf(name)
if (!model || model.meshes.length === 0) {
  const kind = Engine.G.TheThingFactory!.findTemplate(name, false)
  const models = new Set<string>()
  for (let i = 0; kind && i < kind.getDrawModuleInfo().getCount(); i++) for (const { m_modelName } of (kind.getDrawModuleInfo().getNthData(i) as Partial<Engine.W3DModelDrawModuleData>).m_conditionStates ?? []) if (m_modelName) models.add(m_modelName)
  console.log(models.size ? `${name} is a unit. Its models are: ${[...models].join(', ')}` : `The game has no model and no unit of the name ${name}.`)
  process.exit(1)
}
const uses = usesOf(name), { bones, meshes } = model

const json: Gltf = {
  asset: { version: '2.0', generator: 'generals-ts tools/models/template.ts', extras: { note: 'Made out of files of Electronic Arts. Not to be given to anybody.' } },
  scene: 0, scenes: [{ name, nodes: [0], extras: { replaces: name.toLowerCase() } }], nodes: [{ name: `skeleton ${name.toLowerCase()}`, children: [1] }], meshes: [], skins: [], materials: [], textures: [], images: [], animations: [],
}
const glb = new GlbWriter(json), nodes = json.nodes!
/** The bone `i` is the node `i + 1`. */
const localOf = (all: readonly Standing[], i: number): Standing => (bones[i]!.parent < 0 ? all[i]! : on(back(all[bones[i]!.parent]!), all[i]!))
const rest = bones.map(laid), locals = rest.map((_, i) => localOf(rest, i))
bones.forEach(({ name, parent }, i) => {
  nodes.push({ name, translation: locals[i]!.place, rotation: locals[i]!.turn })
  if (parent >= 0) (nodes[parent + 1]!.children ??= []).push(i + 1)
})
const inverse = new Float32Array(rest.flatMap(bone => {
  const { place, turn } = back(bone), [x, y, z] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vector[]).map(axis => rotate(turn, axis)) as [Vector, Vector, Vector]
  return [...x, 0, ...y, 0, ...z, 0, ...place, 1]
}))
json.skins!.push({ joints: bones.map((_, i) => i + 1), skeleton: 1, inverseBindMatrices: glb.numbers(inverse, 'MAT4') })

// The pattern
const materials = new Map<string, number>()
for (const { picture } of meshes.flatMap(({ skins }) => skins)) {
  if (materials.has(picture)) continue
  const kept = picture ? pictureOf(picture) : null
  if (kept) {
    const rgb = Uint8Array.from({ length: 3 * kept.width * kept.height }, (_, i) => kept.points[4 * Math.floor(i / 3) + (i % 3)]!)
    json.images!.push({ name: `THEIRS ${picture}`, mimeType: 'image/png', bufferView: glb.bytes(writePng({ width: kept.width, height: kept.height, rgb })) })
    json.textures!.push({ source: json.images!.length - 1 })
  }
  materials.set(picture, json.materials!.push({ name: `THEIRS ${picture}`, doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8, ...(kept && { baseColorTexture: { index: json.textures!.length - 1 } }) } }) - 1)
}
for (const { name, bone, isSkin, places, normals, bones: links, skins } of meshes) {
  const own = back(bones[bone]!)
  const attributes: Record<string, number> = {
    POSITION: glb.numbers(new Float32Array(places.flatMap(place => lay(isSkin ? place : add(own.place, rotate(own.turn, place))))), 'VEC3'),
    NORMAL: glb.numbers(new Float32Array(normals.flatMap(normal => lay(isSkin ? normal : rotate(own.turn, normal)))), 'VEC3'),
  }
  if (isSkin) {
    attributes.JOINTS_0 = glb.numbers(new Uint8Array(links.flatMap(link => [link, 0, 0, 0])), 'VEC4')
    attributes.WEIGHTS_0 = glb.numbers(new Float32Array(links.flatMap(() => [1, 0, 0, 0])), 'VEC4')
  }
  json.meshes!.push({
    name: `THEIRS ${name}`,
    primitives: skins.map(({ picture, coordinates, corners }) => ({
      attributes: { ...attributes, TEXCOORD_0: glb.numbers(new Float32Array(coordinates.flat()), 'VEC2') }, indices: glb.numbers(new Uint32Array(corners), 'SCALAR'), material: materials.get(picture)!,
    })),
  })
  nodes.push({ name: `THEIRS ${name}`, mesh: json.meshes!.length - 1, ...(isSkin && { skin: 0 }) })
  ;((isSkin ? nodes[0]! : nodes[bone + 1]!).children ??= []).push(nodes.length - 1)
}

// Movements
const length = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((value, i) => value - b[i]!))
for (const [movement, states] of uses.movements) {
  const moved = movementOf(name, movement)
  if (!moved) continue
  const frames = moved.frames.map(frame => frame.map(bone => laid(bone))), input = glb.numbers(Float32Array.from(frames, (_, frame) => frame / moved.rate), 'SCALAR')
  const animation: NonNullable<Gltf['animations']>[number] = { name: `${movement.replace(/^.*\./, '')} ${[...states].join(' | ').toLowerCase()}`.slice(0, 60), channels: [], samplers: [] }
  const put = (node: number, path: string, values: number[], type: string): void => {
    animation.samplers.push({ input, output: glb.numbers(new Float32Array(values), type), interpolation: 'LINEAR' })
    animation.channels.push({ sampler: animation.samplers.length - 1, target: { node, path } })
  }
  bones.forEach((_, i) => {
    const own = frames.map(frame => localOf(frame, i))
    // A turn and its opposite are the same one: none of them may jump to the other.
    own.forEach(({ turn }, frame) => { if (frame > 0 && turn.reduce((sum, part, k) => sum + part * own[frame - 1]!.turn[k]!, 0) < 0) own[frame]!.turn = turn.map(part => -part) as Turn })
    if (own.some(({ place }) => length(place, locals[i]!.place) > 1e-4)) put(i + 1, 'translation', own.flatMap(({ place }) => place), 'VEC3')
    if (own.some(({ turn }) => Math.min(length(turn, locals[i]!.turn), length(turn.map(part => -part), locals[i]!.turn)) > 1e-4)) put(i + 1, 'rotation', own.flatMap(({ turn }) => turn), 'VEC4')
  })
  if (animation.channels.length) json.animations!.push(animation)
}
for (const list of ['materials', 'textures', 'images', 'animations'] as const) if (json[list]!.length === 0) delete json[list]
writeFileSync(out, glb.end())

const box = [0, 1, 2].map(axis => meshes.filter(({ isSolid }) => isSolid).flatMap(({ places }) => places.map(place => place[axis]!)))
console.log(`${out}: ${name}, which ${uses.units.length} kinds of units show: ${uses.units.join(', ')}`)
console.log(`\nSize at rest: ${['along', 'across', 'high'].map((way, axis) => `${way} ${Math.min(...box[axis]!).toFixed(1)} to ${Math.max(...box[axis]!).toFixed(1)}`).join(', ')}`)
console.log('\nParts (in the file their names have THEIRS before them):')
for (const { name, bone, isSkin, isSolid, corners, hasArmy } of meshes) {
  console.log(`  ${name}: ${corners.length / 3} triangles, ${isSkin ? 'the skin, which your body takes the place of' : `on the bone ${bones[bone]!.name}`}${hasArmy ? ', has the colour of the army' : ''}${isSolid ? '' : ', shines or is half seen through'}${isOf(uses.flashes, name) ? ', FLASHES when it fires' : ''}${uses.hidden.has(name.toLowerCase()) ? ', HIDDEN AND SHOWN by the game' : ''}`)
}
console.log(`\nShots start at: ${bones.filter(({ name }) => isOf(uses.shots, name)).map(({ name, place }) => `${name} (${place.map(k => k.toFixed(1)).join(', ')})`).join(', ') || 'no bone'}`)
console.log(`\nBones: ${bones.map(({ name }) => name).join(', ')}`)
console.log(`\n${uses.movements.size} movements:`)
for (const [movement, states] of uses.movements) console.log(`  ${movement}: ${[...states].join(', ').toLowerCase()}`)
console.log('\nTHIS FILE IS MADE OUT OF ELECTRONIC ARTS\' WORK. Keep it at home. The new model goes out without the pattern, its picture and the movements; node tools/models/check.ts says whether it does.')
process.exit(0)
