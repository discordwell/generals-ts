// The pictures that lie beside models of our own, for several of them to share (docs/own-models.md).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { OwnModel } from '../../src/formats/ownmodel.ts'
import { pictureSize } from '../../src/formats/picturesize.ts'

/** The names that the file has for them */
export const picturesBeside = ({ pictures }: Pick<OwnModel, 'pictures'>): string[] => pictures.flatMap(picture => ('beside' in picture ? [picture.beside] : []))

/** Addresses that hold the pictures themselves, for a page that no server stands behind. */
export const asAddresses = (model: OwnModel, folder: string): Record<string, string> => Object.fromEntries(picturesBeside(model).map(name => {
  const bytes = readFileSync(join(folder, name)), type = pictureSize(bytes)?.type
  if (!type) throw new Error(`${name} beside it is no PNG, JPEG or WebP.`)
  return [name, `data:${type};base64,${bytes.toString('base64')}`]
}))
