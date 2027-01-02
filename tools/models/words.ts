// What is wrong with a model of our own (docs/own-models.md), in words: whether it fits on the game's in whose place it stands, and whether any of it is the game's. check.ts says it to whoever makes one, and store.ts asks before anything is pushed.

import { G, KindOfType } from '../../src/engine/all.ts'
import { Glb } from '../../src/formats/glb.ts'
import type { Men } from '../../src/formats/movements.ts'
import { BESIDE, fitOwnModel, type OwnMesh, type OwnModel, plainName, stillOn, wayOf } from '../../src/formats/ownmodel.ts'
import { wordsOfTree } from '../../src/formats/owntree.ts'
import { type Drawn, keyOf, OUTFIT_BITS, RANKS, wornBy } from '../../src/formats/traits.ts'
import { sharesOf } from '../../src/formats/traitstable.ts'
import { type GameModel, isOf, modelOf, type Uses, usesOf } from './game.ts'
import { calledWith } from './table.ts'
import { darkWhenTurned } from './upright.ts'

/** What may not be, what could be better, and how it is */
interface Words { bad: string[]; odd: string[]; good: string[] }
/** A model of the game in whose place it stands */
export interface Place { name: string; theirs: GameModel; uses: Uses }

/** So many triangles are plenty for a soldier, and for anything else. */
const PLENTY = [6000, 20_000] as const
const round = (value: number): string => value.toFixed(1)

/** What the reader passes over without a word. */
function lookAtFile(bytes: Uint8Array, { bad, odd }: Words): void {
  const { json } = new Glb(bytes), primitives = (json.meshes ?? []).flatMap(({ primitives }) => primitives), has = (name: string): boolean => primitives.some(({ attributes }) => attributes[name] !== undefined)
  if (json.animations?.length) bad.push(`There are ${json.animations.length} movements in the file. They are Electronic Arts': export it without animations.`)
  const names = [...(json.nodes ?? []), ...(json.meshes ?? []), ...(json.materials ?? []), ...(json.images ?? [])].map(({ name = '' }) => name).filter(name => /^THEIRS /i.test(name))
  if (names.length) bad.push(`The pattern is still in the file (${[...new Set(names)].slice(0, 4).join(', ')}). It is Electronic Arts': export only your own.`)
  if (has('JOINTS_1')) odd.push('Some corners hang on more than four bones. Only four of them count: limit the weights to four.')
  if (has('COLOR_0') && !json.scenes?.some(({ extras }) => (extras as { tree?: unknown } | undefined)?.tree)) odd.push('Corners have colours. They are not shown.')
  if (primitives.some(primitive => (primitive as { targets?: unknown }).targets)) odd.push('There are shape keys. They are not shown.')
  // The ends of a bridge run out on the bank. All else that stands is drawn in no order that would be right behind a pane.
  const isBridge = (json.nodes ?? []).some(({ name = '' }) => name === 'bridge_left')
  for (const { name = '', alphaMode } of json.materials ?? []) if (alphaMode === 'BLEND' && !isBridge) odd.push(`The material ${name} can be seen through (BLEND). That is right for an edge that runs out on the ground and for nothing else, since what stands behind it may be missing: leave the alpha socket of the shader alone, or use MASK for holes.`)
  const more = (json.extensionsUsed ?? []).filter(name => name !== 'EXT_texture_webp' && name !== 'KHR_mesh_quantization')
  if (more.length) odd.push(`The file uses ${more.join(', ')}. Nothing of that is shown.`)
  if (bytes.length > 3e6) odd.push(`The file has ${round(bytes.length / 1e6)} MB, and each player fetches it. Pictures of 1,024 points and WebP or JPEG where no alpha is needed make it small.`)
}

export type Box = [least: number[], most: number[]]
export const boxOf = (places: readonly ArrayLike<number>[]): Box => [0, 1].map(end => [0, 1, 2].map(axis => places.reduce((best, place) => (end ? Math.max(best, place[axis]!) : Math.min(best, place[axis]!)), end ? -Infinity : Infinity))) as Box
const isShadow = ({ name }: OwnMesh): boolean => plainName(name) === 'shadow'
const cornersOf = ({ meshes }: OwnModel, isOfShadow = false): number[][] => meshes.filter(mesh => isShadow(mesh) === isOfShadow).flatMap(({ places }) => Array.from({ length: places.length / 3 }, (_, v) => [places[3 * v]!, places[3 * v + 1]!, places[3 * v + 2]!]))

function lookAt(own: OwnModel, men: Men | null, { name, theirs, uses }: Place, { bad, odd, good }: Words): void {
  const parts = theirs.parts.filter(({ isSeen }) => isSeen), partNames = parts.map(({ name }) => plainName(name))
  const isSoldier = parts.some(({ isSkin }) => isSkin), isBuilding = uses.units.some(unit => G.TheThingFactory!.findTemplate(unit, false)?.isKindOf(KindOfType.KINDOF_STRUCTURE)), body = own.meshes.filter(mesh => !partNames.includes(plainName(mesh.name)))
  /** Our own tracks stand in the place of no part (docs/vehicles.md), nor does the body of a building (docs/buildings.md). */
  const strange = body.filter(({ name }) => !/^(track_(left|right)|body|wire|shadow)$/.test(plainName(name)))
  /** Nothing of ours stands in its place. */
  const kept = (part: string): boolean => !own.without.includes(part) && !(own.without.includes('solid') && !own.keep.includes(part) && parts.some(({ name, isSolid }) => isSolid && plainName(name) === part)) && !own.meshes.some(mesh => plainName(mesh.name) === part) && !(body.length > 0 && parts.some(({ name, isSkin }) => isSkin && plainName(name) === part))
  // A tree has no bones, and another reader.
  if (own.tree) {
    try {
      wordsOfTree(own, 1, [0, 0, 0])
      good.push(`It stands as a tree in the place of ${name}.`)
    } catch (error) {
      bad.push(`In the place of ${name}: ${(error as Error).message}`)
    }
    return
  }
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
  const still = stillOn(own, theirs)
  for (const { name: cloth } of still) odd.push(`The cloth ${cloth} hangs still on ${name}: one of its bones is not there, or lies more than ${BESIDE} elsewhere.`)
  const used = new Set(own.meshes.filter(mesh => !still.includes(mesh)).flatMap(({ links, weights, bone }) => (links ? [...new Set(links.filter((_, i) => weights![i]! > 0))] : [bone])))
  if (!own.carries) own.bones.forEach((bone, i) => {
    const there = theirs.bones.find(({ name }) => plainName(name) === bone.name.toLowerCase())
    if (!there) return void (!used.has(i) && still.length === 0 && odd.push(`${name} has no bone ${bone.name}. Nothing hangs on it, so it does no harm.`))
    const away = Math.hypot(...bone.place.map((value, k) => value - there.place[k]!))
    if (away > BESIDE && used.has(i)) bad.push(`The bone ${bone.name} lies ${away.toFixed(2)} away from where ${name} has it at rest: that is another skeleton, and the page does not take it.`)
    else if (away > 0.05) odd.push(`The bone ${bone.name} lies ${away.toFixed(2)} away from where ${name} has it at rest. The page takes it: look at how it moves.`)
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
    else if (isMissing(own, part)) odd.push(`Not everybody has a ${part}: the game's own is not seen where the file has one of this name, so each outfit wants one of ours.`)
    else if (kept(part)) good.push(`The part ${part}${why && `, which ${why},`} stays as the game has it.`)
  }

  // Size
  const [ours, game] = [boxOf(places), boxOf(theirs.meshes.filter(({ isSolid, name }) => isSolid && !kept(plainName(name))).flatMap(({ places }) => places))]
  const ways = ['to its back', 'to its right', 'down', 'to its front', 'to its left', 'up']
  ;[...ours[0].map((value, axis) => game[0][axis]! - value), ...ours[1].map((value, axis) => value - game[1][axis]!)].forEach((more, way) => {
    if (way === 2 && isBuilding && more < 4) return // Its foot goes into the earth.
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
  const { triangles, worn } = heaviest(own), plenty = PLENTY[isSoldier ? 0 : 1]
  lookAtTraits(own, { bad, odd, good })
  good.push(`${triangles} triangles${worn.length > 0 ? ` with ${worn.join(', ')}, more than with anything else` : ''}, ${own.meshes.length} meshes, ${own.materials.length} materials, ${own.pictures.length} pictures.`)
  if (triangles > plenty) odd.push(`${triangles} triangles are more than one sees: ${plenty} are plenty.`)
  // The card goes through those of all traits for each of a kind, also through what he does not wear.
  const all = own.meshes.reduce((sum, { corners }) => sum + corners.length / 3, 0)
  if (all > 2 * plenty) odd.push(`With all its traits it has ${all} triangles, and the card goes through all of them for each one that is in sight: ${2 * plenty} are plenty.`)
  for (const { name, always = 0, glow } of own.materials) if (always > 0) (glow.some(Boolean) ? good : odd).push(glow.some(Boolean) ? `'${name}' shines by day too, with ${Math.round(100 * always)} % of its light.` : `'${name}' says always, and nothing of it shines.`)
  const armies = own.materials.filter(({ isArmy }) => isArmy)
  if (theirs.meshes.some(({ hasArmy, name }) => hasArmy && !kept(plainName(name))) && armies.length === 0) odd.push("No material's name ends in _army, so nobody sees whose it is.")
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
  if (isBuilding) {
    // Where a picture of normals takes the lean back, most of the light is right. What has holes is wire and icicles, and no plate.
    const dark = [true, false].map(isBent => darkWhenTurned(own.meshes.filter(({ material }) => own.materials[material]!.holes === 0 && (own.materials[material]!.pictures[1] !== -1) === isBent)))
    for (const [to, said] of [[odd, dark[0]], [bad, dark[1]]] as const) if (said && !to.includes(said)) to.push(said)
  }
}

/** What brings him other ways to carry what he has, and what these lack */
function lookAtWays({ carries, brings, traits }: OwnModel, men: Men | null, { bad, odd, good }: Words): void {
  const of = (way: string): string[] => (men?.movements ?? []).flatMap(({ name }) => (name.startsWith(`${way}/`) ? [name.slice(way.length + 1)] : [])), usual = of(carries)
  for (const { by, carries: word } of brings) {
    const way = men ? wayOf(carries, word, men) : word, has = of(way), lacks = usual.filter(name => !has.includes(name) && !/^(ready|strike|reload|load)|_[23]$/.test(name))
    if (!carries) bad.push("'brings' stands beside 'carries', and this file has none.")
    else if (by !== 'armed' && !traits.some(one => keyOf(one) === by)) bad.push(`'brings' names ${by}, and nothing in the file is called so.`)
    else if (has.length === 0) bad.push(`${by} brings him ${word}, and no movement is called ${carries}_${word}/... or ${word}/...`)
    else if (lacks.length) odd.push(`${by} brings him ${way}, which lacks ${lacks.join(', ')}: these are those of ${carries}, with what he has in his hands there.`)
    else good.push(`${by} brings him ${way}, which has all that ${carries} has.`)
  }
}

/** So many outfits say how often something comes. */
const SAMPLE = 20_000
const lettersOf = ({ traits }: OwnModel): string => traits.map(one => [keyOf(one), ...one.shares.map(share => `1/${+(1 / share).toFixed(1)}`)].join(' ')).join(', ') || 'no letters'
/** The file of the same one when he is hit, or whole, has other letters: then he would be another one from that moment on. */
export function otherLetters(own: OwnModel, other: OwnModel, name: string): string | null {
  const [here, there] = [own, other].map(lettersOf)
  return here === there ? null : `${name} has ${there}, and this file ${here}: whoever is hit would look like another one.`
}
/** As few outfits as will do to see each trait once, and which ones they have. First one without anything rare, as most are. Behind them come the heroic ones with their rank (`Unit::rank`), for what comes with it. */
export function outfitsToSee({ traits }: OwnModel): { outfit: number; worn: Drawn[] }[] {
  const some = [0, RANKS - 1].flatMap(rank => Array.from({ length: SAMPLE }, (_, outfit) => ({ outfit: outfit | (rank << OUTFIT_BITS), worn: wornBy(outfit, traits, rank) }))), seen = new Set<Drawn>(), shown: typeof some = []
  const best = (worth: (one: Drawn) => number): (typeof some)[number] => some.map(one => ({ one, sum: one.worn.reduce((sum, trait) => sum + worth(trait), 0) })).reduce((a, b) => (b.sum > a.sum ? b : a)).one
  for (let next = best(({ shares }) => -shares.length); shown.length === 0 || next.worn.some(one => !seen.has(one)); next = best(one => (seen.has(one) ? 0 : 1))) {
    shown.push(next)
    next.worn.forEach(one => seen.add(one))
  }
  return shown
}
/** In the place of this part of the game's there are only meshes of traits, and some have none of these. */
function isMissing({ traits, meshes }: OwnModel, part: string): boolean {
  const ours = meshes.filter(({ name }) => plainName(name) === part).map(({ trait }) => trait)
  return ours.length > 0 && !ours.includes(null) && Array.from({ length: SAMPLE }, (_, outfit) => wornBy(outfit, traits)).some(worn => !worn.some(one => ours.includes(keyOf(one))))
}
function lookAtTraits({ traits }: OwnModel, { odd, good }: Words): void {
  const ranks = Array.from({ length: RANKS }, (_, rank) => sharesOf(traits, rank)), say = (part: number): string => (part > 0.999 ? 'everybody' : part === 0 ? 'nobody' : `one in ${+(1 / part).toFixed(1)}`)
  const all = traits.map(({ name, movements, when }) => ({ name, movements, when, parts: ranks.map(shares => shares.get(name)!) }))
  if (all.length > 0) good.push(`No two quite alike: ${all.map(({ name, movements, when, parts }) => `${calledWith({ name, when })} ${parts.every(part => part === parts[0]) ? say(parts[0]!) : `by rank ${parts.map(say).join(', ')}`}${movements ? ` and moves by ${movements}` : ''}`).join('; ')}.`)
  for (const { name, when, parts } of all) if (parts.at(-1) === 0 || (parts[0]! > 0.999 && when.length === 0)) odd.push(parts[0] === 0 ? `Nobody ever has ${name}.` : `Everybody has ${name}: a mesh without a letter says the same.`)
}
/** The most triangles that one thing can show, and with which traits: of each letter one, and no two that do not go together. */
export function heaviest({ meshes, traits }: Pick<OwnModel, 'meshes' | 'traits'>): { triangles: number; worn: string[] } {
  const count = (trait: string | null): number => meshes.reduce((sum, mesh) => sum + (mesh.trait === trait ? mesh.corners.length / 3 : 0), 0), letters = [...new Set(traits.map(({ letter }) => letter))], letterOf = new Map(traits.map(({ name, letter }) => [name, letter]))
  const own = letters.map(letter => traits.filter(one => one.letter === letter).map(one => ({ ...one, count: count(keyOf(one)), wants: new Set(one.needs.map(need => letterOf.get(need))).size })).sort((a, b) => b.count - a.count))
  /** What is still to come at most: whoever cannot reach the best any more need not be looked at. */
  const rest = own.map((_, at) => own.slice(at).reduce((sum, [first]) => sum + first!.count, 0))
  let best = { triangles: -1, worn: [] as string[] }, left = 200_000
  const go = (at: number, triangles: number, worn: typeof own[number]): void => {
    if (triangles > best.triangles && at === own.length) best = { triangles, worn: worn.map(({ name }) => name) }
    if (at === own.length || triangles + rest[at]! <= best.triangles || left-- < 0) return
    for (const one of own[at]!) if (one.needs.filter(need => worn.some(({ name }) => name === need)).length === one.wants && !worn.some(other => one.excludes.includes(other.name) || other.excludes.includes(one.name))) go(at + 1, triangles + one.count, [...worn, one])
    go(at + 1, triangles, worn)
  }
  go(0, 0, [])
  return { triangles: best.triangles + count(null), worn: best.worn }
}

/** startGame has to have been there. `men`: the movements, if it is one of our men. */
export function wordsOn(own: OwnModel, bytes: Uint8Array, men: Men | null): Words & { places: Place[] } {
  const words: Words = { bad: [], odd: [], good: [] }
  lookAtFile(bytes, words)
  if (own.replaces.length === 0) words.bad.push("Nobody knows whose place it takes: the file has to have the name of one of the game's models, or 'replaces' in its extras.")
  // Behind a blank stands which of them it is: `x rider`, or the picture that lies on a bridge.
  const places = own.replaces.map(name => name.split(' ')[0]!).flatMap((name): Place[] => {
    const theirs = modelOf(name)
    if (!theirs?.meshes.length) words.bad.push(`The game has no model ${name}.`)
    return theirs?.meshes.length ? [{ name, theirs, uses: usesOf(name) }] : []
  })
  lookAtWays(own, men, words)
  for (const place of places) lookAt(own, men, place, words)
  return { ...words, places }
}
