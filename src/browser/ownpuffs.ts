// "Upscaled": which of the puffs that we have drawn ourselves (rust/paint/src/puff.rs) stands for a picture that the player's rules name for smoke, fire, dust or flying earth, and how much his own one covers, how bright and how wide
// it is and how solid, for ours to be the same. What is a ring, a flare, a spark or water stays the game's.

import { D3DLOCKED_RECT, D3DLOCK_READONLY, D3DSURFACE_DESC, type IDirect3DTexture8, TextureClass, MIP_LEVELS_ALL } from '../engine/all.ts'
import { formatInfo, unpackDXT, unpackRow } from '../engine/d3dformat.ts'

/** In the order of rust/paint/src/puff.rs */
export const PUFFS = ['smoke', 'dust', 'fire', 'earth'] as const
/** The first words that fit count. */
const BY_WORDS: [RegExp, (typeof PUFFS)[number] | null][] = [
  [/ring|spark|embr|ember|flare|flar|wave|snow|water|scorch|light|big|small/i, null],
  [/smok|smolder/i, 'smoke'],
  [/cloud|dust|mist/i, 'dust'],
  [/explo|fireball|fire|flame|thrower/i, 'fire'],
  [/dirt|drt|debris|earth/i, 'earth'],
]

/** It is looked at no larger than this. */
const LARGEST = 64
const desc = new D3DSURFACE_DESC(), rect = new D3DLOCKED_RECT()

/** Red, green, blue and alpha of each point. Null when it has none to be read. */
function pointsOf(texture: TextureClass): { width: number; height: number; points: Uint8Array } | null {
  // The engine lets the bytes of a picture go as soon as it has loaded it, so it is loaded once more.
  const again = new TextureClass(texture.Get_Texture_Name(), texture.Get_Full_Path(), MIP_LEVELS_ALL, undefined, texture.Is_Compression_Allowed(), false)
  const loaded = again.Peek_D3D_Texture() as IDirect3DTexture8 | null
  let found = null
  if (loaded) {
    let level = 0
    while (loaded.GetLevelDesc(level, desc) === 0 && Math.max(desc.Width, desc.Height) > LARGEST && level + 1 < loaded.GetLevelCount()) level++
    const { Width: width, Height: height, Format: format } = desc, points = new Uint8Array(4 * (width + 3) * (height + 3))
    if (loaded.LockRect(level, rect, null, D3DLOCK_READONLY) === 0) {
      if (formatInfo(format).block) unpackDXT(format, rect.u8, rect.offset, width, height, points)
      else for (let y = 0; y < height; y++) unpackRow(format, rect.u8, rect.offset + y * rect.Pitch, width, points, 4 * y * width)
      loaded.UnlockRect(level)
      found = { width, height, points }
    }
  }
  again.Release_Ref()
  return found
}

/** `Theirs` of rust/draw/src/enhance_effects.rs, or null: we have nothing like it. */
export function ownPuff(texture: TextureClass): Uint32Array | null {
  const kind = BY_WORDS.find(([words]) => words.test(texture.Get_Texture_Name()))?.[1], picture = kind && pointsOf(texture)
  if (!kind || !picture) return null
  const { width, height, points } = picture, isShining = kind === 'fire', sum = [0, 0, 0]
  let cover = 0, squares = 0, all = 0, wide = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = 4 * (y * width + x), alpha = isShining ? 1 : points[at + 3]! / 255, [r, g, b] = [points[at]! / 255, points[at + 1]! / 255, points[at + 2]! / 255]
    const weight = isShining ? (r + g + b) / 3 : alpha, across = (2 * x + 1) / width - 1, down = (2 * y + 1) / height - 1
    sum[0]! += r * alpha
    sum[1]! += g * alpha
    sum[2]! += b * alpha
    cover += alpha
    squares += alpha * alpha
    all += weight
    wide += weight * (across * across + down * down)
  }
  if (all <= 0) return null
  const words = new Uint32Array(7), numbers = new Float32Array(words.buffer)
  words[0] = PUFFS.indexOf(kind)
  numbers.set(sum.map(k => k / cover), 1)
  numbers[4] = isShining ? 0 : cover / (width * height)
  numbers[5] = Math.sqrt(wide / all)
  numbers[6] = isShining ? 0 : squares / cover
  return words
}
