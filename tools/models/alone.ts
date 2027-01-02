// One of our own models without any file of the game, for anywhere.ts and forty.ts: what the page would say of the game's model is made up. Bones where ours has them, and a flash at the muzzle. The rest goes the way of the page.

import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { HOUSES } from '../../src/browser/cratemodels.ts'
import { type OwnModel, plainName, type Theirs } from '../../src/formats/ownmodel.ts'
import type { TraitLine } from '../../src/formats/traitstable.ts'
import { USUAL } from '../../src/rust/enhance.ts'
import { built } from '../rust/built.ts'
import { asAddresses } from './beside.ts'
import type { ShowOrder } from './show.ts'
import { waitsForRow } from './table.ts'

/** `state` of rust/draw/src/men_play.rs */
export const MOVING = 1, DYING = 2, ATTACKING = 64, FIRING = 256
export const words = (bytes: ArrayBufferView): string => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')

/** A model of the game's in the words of ModelParts::read (rust/draw/src/model.rs): in the place of its body a sliver that nobody sees, from one end of ours to the other, since nothing is drawn of a model whose own size lies beside the picture. And a flash on the last bone. */
function standIn(bones: readonly (readonly number[])[], least: readonly number[], most: readonly number[], hasShadow: boolean): Uint32Array {
  const all: number[] = [], bits = new Uint32Array(1), float = new Float32Array(bits.buffer)
  const whole = (...list: number[]): void => void all.push(...list), real = (...list: number[]): void => { for (const value of list) { float[0] = value; all.push(bits[0]!) } }
  const SOLID = 3 | 1 << 3 | 1 << 10 | 1 << 14 | 1 << 16 | 1 << 19, ADDED = 3 | 1 << 5 | 1 << 10 | 1 << 14 | 1 << 16 | 1 << 19
  /** `CASTS` of rust/draw/src/model.rs */
  const CASTS = 4
  const mesh = (bone: number, places: readonly (readonly number[])[], shader: number, flags = 0): void => {
    const count = places.length
    whole(bone, flags, 0, count, 1, 1)
    places.forEach(place => real(...place))
    places.forEach(() => real(1, 0, 0))
    whole(0, 1, 2)
    real(...new Array<number>(4 * count).fill(0))
    whole(1)
    real(1, 1, 1, 1, 1, 1, 1, 0, 0, 0)
    whole(1, 0, 0, 0, 0, 0)
    real(...new Array<number>(8).fill(0)) // how its two pictures move, and from where
    whole(...new Array<number>(count).fill(0), ...new Array<number>(count).fill(0xffffffff), 1, shader, 1, 0, 0)
  }
  whole(bones.length, 0xffffffff, ...bones.slice(1).map(() => 0), 2, 0, 0, 0, 0, 0)
  bones.forEach(([x, y, z]) => real(0, 0, 0, 1, x!, y!, z!, 1))
  whole(2)
  mesh(0, [least, most, least.map(value => value + 0.01)], SOLID, hasShadow ? CASTS : 0)
  mesh(bones.length - 1, [[0, -1, -1], [0, 1, -1], [0, 0, 1]], ADDED)
  return Uint32Array.from(all)
}

/** An afternoon, as `weather` of src/browser/cratelook.ts says it of a map. By night the suns are weaker, and lamps shine. */
function weatherAt(isNight: boolean): Float32Array {
  const all = new Float32Array(4 * (3 * 7 + HOUSES + 3)), by = isNight ? 0.35 : 1
  for (let set = 0; set < 3; set++) all.set([-0.5, -0.4, 0.77, 0, 0.8, 0.3, 0.5, 0, 0, 0.9, 0.4, 0, 0.9 * by, 0.86 * by, 0.76 * by, 1, 0.25 * by, 0.25 * by, 0.3 * by, 1, 0, 0, 0, 0, 0.32 * by, 0.32 * by, 0.36 * by, isNight ? 1 : 0], 28 * set)
  all.set([0, 0, 0, 0, 0.16, 0.38, 1, 0.4], 4 * 21)
  all.set([0.6, 0.6, 0.6, 1, -1500, -1200, 2300, 1], 4 * (21 + HOUSES))
  return all
}

/** All of an order but what is to be seen. `least` and `most`: how far it reaches */
export interface Alone { order: Omit<ShowOrder, 'size' | 'rows' | 'heads' | 'names'>; isMan: boolean; least: readonly number[]; most: readonly number[] }

let crate: string | null = null, movements: string | null = null
export function alone(own: OwnModel, folder: string, file: string, traits: readonly TraitLine[] = [], thing = '', men = join(import.meta.dirname, '../../models/men/movements.glb'), hasShadow = false): Alone {
  if (crate === null) {
    const program = built('drawpage')
    if (!program) throw new Error('the crate that draws is not built: rust/x wasm drawpage')
    crate = Buffer.from(program[0]!).toString('base64')
  }
  const isMan = own.carries !== '', muzzle = own.bones.find(({ name }) => name === 'muzzle')?.place ?? [0, 0, 0]
  if (isMan) movements ??= readFileSync(men).toString('base64')
  // What hangs on no bone hangs on the root.
  const bones: { name: string; place: readonly number[] }[] = [{ name: 'ROOTTRANSFORM', place: [0, 0, 0] }, ...(isMan ? [] : own.bones), { name: 'MUZZLE01', place: muzzle }]
  const theirs: Theirs = {
    scale: 1, bones: bones.map(({ name, place }) => ({ name, place, turn: [0, 0, 0, 1] })),
    parts: [{ name: 'BODY', bone: 0, isSkin: true, isSeen: true, isSolid: true, size: 3 }, { name: 'MUZZLEFX01', bone: bones.length - 1, isSkin: false, isSeen: true, isSolid: false, size: 3 },
      // What hangs on no bone stands in the place of a part, and hangs where that does.
      ...[...new Set(own.meshes.filter(({ links, bone }) => !links && bone < 0).map(({ name }) => plainName(name)))].map(name => ({ name, bone: 0, isSkin: false, isSeen: true, isSolid: true, size: 3 }))],
  }
  const ends = (of: (...all: number[]) => number): number[] => [0, 1, 2].map(axis => own.meshes.filter(({ name }) => plainName(name) !== 'shadow').reduce((end, { places }) => places.reduce((end, value, i) => (i % 3 === axis ? of(end, value) : end), end), of()))
  const [least, most] = isMan ? [[-9, -9, 0], [9, 9, 14]] as const : [ends(Math.min), ends(Math.max)]
  const white = { width: 1, height: 1, levels: 1, layers: 1, internal: 0x8058, format: 0x1908, type: 0x1401, minFilter: 0x2600, magFilter: 0x2600, wrapU: 0x2901, wrapV: 0x2901 }
  return {
    isMan, least, most, order: {
      wasm: crate, model: words(standIn(bones.map(({ place }) => place), least, most, hasShadow && !isMan)), animations: [], skins: [{ ...white, number: 1, bytes: words(new Uint8Array([255, 220, 120, 255])) }], weather: words(weatherAt(false)), night: words(weatherAt(true)),
      file: readFileSync(join(folder, basename(file))).toString('base64'), men: isMan ? movements : null, wish: { ...theirs, pictures: asAddresses(own, folder), traits: waitsForRow(traits), thing }, enhance: USUAL, background: [0.44, 0.39, 0.31],
    },
  }
}
