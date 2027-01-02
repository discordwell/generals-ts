// models/store.json: what of our own models lies on the branch `models-built`, and what each file is (store.ts, docs/own-models.md).

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { OwnTread } from '../../src/formats/ownmodel.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
/** Where the list lies in the repository, and the files on the branch */
export const LIST = 'models/store.json', FILES = 'files'

/** A file of the store, by its name below models/. What has no `replaces` is a picture, which the models of its folder share. */
export interface Stored {
  name: string
  /** SHA-256 of what lies there */
  sum: string
  /** So many bytes go over the line. */
  size: number
  /** It lies there packed (gzip.ts), and this is the SHA-256 of the file itself. */
  packed?: string
  /** The game's models in whose place it stands */
  replaces?: string[]
  /** The pictures beside it that it needs */
  pictures?: string[]
  isMan?: boolean
  isTree?: boolean
  treads?: OwnTread[]
  /** The letters before the names of its meshes, each once, as `b:1/12`: who checks the table of traits has not the file */
  traits?: string[]
}
export const readStore = (path = join(root, LIST)): Stored[] => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as Stored[] : [])
/** A line for each, so that two who add something do not get in each other's way. */
export const storeText = (list: readonly Stored[]): string => `[\n${[...list].sort((a, b) => (a.name < b.name ? -1 : 1)).map(one => JSON.stringify(one)).join(',\n')}\n]\n`
/** What it is called on the branch */
export const fileOf = ({ name, sum, packed }: Pick<Stored, 'name' | 'sum' | 'packed'>): string => `${sum}${extname(name).toLowerCase()}${packed ? '.gz' : ''}`
/** Where everybody can have it. Whoever hands out models of his own puts his address into package.json, with a / at its end. */
export const addressOf = (one: Pick<Stored, 'name' | 'sum' | 'packed'>): string => `${onBranch()}${fileOf(one)}`
const onBranch = (): string => `${(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { models: string }).models}${FILES}/`
/** What the packed form of a model of models/ itself is called there, by git's own number of the model: every commit has that of each of its files, so no list is needed. */
export const packedName = (blob: string): string => `${blob.slice(0, 16)}.glb.gz`
/** Where everybody can have that, if it is there already: `store.ts armies` */
export const packedAddress = (model: Uint8Array): string => `${onBranch()}${packedName(createHash('sha1').update(`blob ${model.length}\0`).update(model).digest('hex'))}`
/** The picture of this name that lies beside the model `of`. */
export function besideOf(list: readonly Stored[], of: string, picture: string): Stored {
  const name = posix.join(posix.dirname(of), picture), found = list.find(one => one.name === name)
  if (!found) throw new Error(`${of} needs ${name}, and the store has no such picture.`)
  return found
}

/** The list with these in it, and what is wrong with it */
export function listWith(before: readonly Stored[], fresh: readonly Stored[]): { list: Stored[]; wrong: string[] } {
  const all = [...before.filter(({ name }) => !fresh.some(one => one.name === name)), ...fresh], wrong: string[] = [], needed = new Set<string>(), owner = new Map<string, string>()
  for (const { name, replaces = [], pictures = [] } of all) {
    for (const picture of pictures) {
      try {
        needed.add(besideOf(all, name, picture).name)
      } catch (error) {
        wrong.push((error as Error).message)
      }
    }
    const taken = replaces.filter(model => owner.has(model))
    if (taken.length > 0) wrong.push(`${name} and ${owner.get(taken[0]!)} stand in the place of the same model of the game, ${taken.join(', ')}.`)
    for (const model of replaces) owner.set(model, name)
  }
  for (const { name, replaces } of fresh) if (!replaces && !needed.has(name)) wrong.push(`${name}: no model names this picture.`)
  return { list: all.filter(({ name, replaces }) => replaces || needed.has(name)), wrong }
}
