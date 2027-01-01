// What of a thing can be a file of a pack: its model, its pictures, what it says. The list of a game names them (the line ^ of src/engine/changes.ts), and only the client takes them, so no state of a game goes by any of this. docs/packs.md

import type { Change } from '../engine/changes.ts'

export type Sort = 'model' | 'picture' | 'sound'
/** The endings that the reader of each sort knows, and how many bytes a file of it may have */
export const SORTS: Record<Sort, { endings: readonly string[]; most: number }> = {
  model: { endings: ['glb'], most: 16 << 20 },
  picture: { endings: ['png', 'jpg', 'jpeg', 'webp'], most: 4 << 20 },
  sound: { endings: ['ogg', 'mp3', 'wav'], most: 8 << 20 },
}
/** Points of a side, and of the whole: a file of a few kilobytes can have a billion. */
export const PICTURE = { side: 4096, points: 4 << 20 }
/** Seconds of what a thing says, and of a piece of music */
export const SECONDS = { sound: 20, music: 600 }

/** The words for a thing, and for what its author writes them: `pnpm` tools make the table of docs/packs.md out of it. */
export const LOOKS = {
  model: { sort: 'model', says: 'What it looks like: a `.glb`' },
  picture: { sort: 'picture', says: 'On its button' },
  portrait: { sort: 'picture', says: 'Below, when it is chosen. Without one it is the picture of the button' },
  made: { sort: 'sound', says: 'When it comes out of its factory' },
  select: { sort: 'sound', says: 'When it is chosen' },
  move: { sort: 'sound', says: 'When it is sent somewhere' },
  attack: { sort: 'sound', says: 'When it is sent against somebody' },
  die: { sort: 'sound', says: 'When it dies' },
} as const satisfies Record<string, { sort: Sort; says: string }>
export type Look = keyof typeof LOOKS
export const isLook = (what: string): what is Look => Object.hasOwn(LOOKS, what)

/** Of a file below assets/, with / between its folders. No way leads out of there, and nothing in it means something in an address. */
const FILE = /^(?![./])(?!.*(?:\.\.|\/[./]|\/\/))[\p{L}\p{N} _.\-/]{1,120}$/u
export const sortOf = (file: string): Sort | null => {
  const ending = /\.(\w+)$/.exec(file)?.[1]?.toLowerCase() ?? ''
  return (Object.keys(SORTS) as Sort[]).find(sort => SORTS[sort].endings.includes(ending)) ?? null
}
export const isAsset = (file: string, sort: Sort): boolean => FILE.test(file) && sortOf(file) === sort

/** Whether a pack could say this of a thing. */
export const mayLook = ({ kind, what, file }: Extract<Change, { does: '^' }>): boolean => kind === 'Object' && isLook(what) && isAsset(file, LOOKS[what].sort)
