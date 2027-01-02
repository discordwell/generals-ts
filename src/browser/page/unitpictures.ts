// The pictures that the game has on its buttons, for windows of the page: cut out of the player's own files, in the worker. Nothing of them is kept.

import { FileFactoryFile, G, ImageStatus } from '../../engine/all.ts'
import { DDSFileClass, decodeDXT } from '../../formats/dds.ts'
import { Targa, TGAF_IMAGE, TGAIDF_YORIGIN } from '../../formats/tga.ts'

interface Sheet { width: number; height: number; points: Uint8ClampedArray<ArrayBuffer> }

function readFile(name: string): Uint8Array | null {
  const factory = FileFactoryFile._TheFileFactory!, file = factory.Get_File(name)
  if (!file) return null
  try {
    return file.Is_Available() && file.Open() ? file.Read_All() : null
  } finally {
    factory.Return_File(file)
  }
}
/** Red, green, blue, alpha, from the left upper corner */
function sheetOf(name: string): Sheet | null {
  const packed = new DDSFileClass(readFile(`${name.slice(0, -3)}dds`), 0)
  if (packed.Is_Available() && packed.Load()) {
    const width = packed.Get_Width(0), height = packed.Get_Height(0), points = decodeDXT(packed.Get_Memory_Pointer(0), width, height, packed.Get_Format())
    return points.length === 0 ? null : { width, height, points: new Uint8ClampedArray(points) }
  }
  const file = readFile(name), targa = new Targa()
  if (!file || targa.Open(file)) return null
  targa.Header.ImageDescriptor ^= TGAIDF_YORIGIN // Else it comes from below.
  const { Width: width, Height: height, PixelDepth } = targa.Header, size = PixelDepth >> 3
  if (size < 3 || targa.Load(file, TGAF_IMAGE, false)) return null
  const from = targa.GetImage()!, points = new Uint8ClampedArray(4 * width * height)
  for (let i = 0; i < width * height; i++) points.set([from[i * size + 2]!, from[i * size + 1]!, from[i * size]!, size === 4 ? from[i * size + 3]! : 255], 4 * i)
  return { width, height, points }
}

/** Of each name that the game has a picture for. One sheet has many of them. */
export async function picturesOf(names: readonly string[]): Promise<Map<string, ImageBitmap>> {
  const images = names.flatMap(name => G.TheMappedImageCollection!.findImageByName(name) ?? []), files = new Set(images.map(image => image.getFilename())), out = new Map<string, ImageBitmap>()
  for (const file of files) {
    const sheet = sheetOf(file)
    if (!sheet) continue
    const whole = new ImageData(sheet.points, sheet.width, sheet.height)
    for (const image of images) {
      if (image.getFilename() !== file) continue
      const { lo, hi } = image.getUV(), [x, y, right, bottom] = [lo.x * sheet.width, lo.y * sheet.height, hi.x * sheet.width, hi.y * sheet.height].map(Math.round) as [number, number, number, number]
      if (right <= x || bottom <= y || (image.getStatus() & ImageStatus.IMAGE_STATUS_ROTATED_90_CLOCKWISE) !== 0) continue
      out.set(image.getName(), await createImageBitmap(whole, x, y, right - x, bottom - y))
    }
  }
  return out
}
