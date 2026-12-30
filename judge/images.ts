/**
 * Holds the port's reading of pictures against the C++, byte by byte, over pictures of plain ramps and noise that it makes itself.
 *
 *   node judge/images.ts <folder of GeneralsX, or of Electronic Arts' source> [number of pictures] [--fault]
 *
 * Among them are broken files, runs that are too long, odd sizes, palettes, and one picture with every pair of alphas and every first colour.
 * Electronic Arts' own code gets whole files with ordinary sizes only, since it reads and writes beyond its memory for the others.
 * --fault changes the last bit of one byte in the port. The comparison has to find it.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { DDSFileClass, DDSType, decodeDXT, WW3DFormat } from '../src/formats/dds.ts'
import { Targa, TGA_CMAPPED, TGA_CMAPPED_ENCODED, TGA_MONO, TGA_MONO_ENCODED, TGA_NOIMAGE, TGA_TRUECOLOR, TGA_TRUECOLOR_ENCODED, TGAF_IMAGE, TGAF_PAL, TGAIDF_YORIGIN } from '../src/formats/tga.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { fault: { type: 'boolean' } } })
const folder = positionals[0]
if (!folder) throw new Error('usage: node judge/images.ts <folder of GeneralsX or of Electronic Arts> [pictures] [--fault]')
const count = Number(positionals[1] ?? 4000)
const ea = existsSync(join(folder, 'GeneralsMD/Code/Libraries/Source/WWVegas/WWLib/TARGA.CPP'))

function compile(): void {
  mkdirSync('build/images', { recursive: true })
  const core = ea ? 'GeneralsMD/Code/Libraries/Source/WWVegas' : 'Core/Libraries/Source/WWVegas'
  const zero = 'GeneralsMD/Code/Libraries/Source/WWVegas/WW3D2'
  const sources: Record<string, string> = {
    'TARGA.h': `${core}/WWLib/TARGA.${ea ? 'H' : 'h'}`, 'TARGA.cpp': `${core}/WWLib/TARGA.${ea ? 'CPP' : 'cpp'}`,
    'ww3dformat.h': `${core}/WW3D2/ww3dformat.h`, 'bitmaphandler.h': `${core}/WW3D2/bitmaphandler.h`, 'ddsfile.h': `${zero}/ddsfile.h`, 'ddsfile.cpp': `${zero}/ddsfile.cpp`,
  }
  if (!ea) sources['D3D8FormatUtils.cpp'] = 'Core/GeneralsX/Drivers/Graphics/Common/Source/D3D8FormatUtils.cpp'
  for (const [name, path] of Object.entries(sources)) {
    let text = readFileSync(join(folder!, path), 'latin1').replaceAll('\r', '').replace(/^\s*#\s*(include|pragma once).*$/gm, '').replace('class DDSFileClass\n{', 'class DDSFileClass\n{\npublic:')
    if (ea) {
      // What Visual C++ 6 took and clang for 64 bits does not: a loop's variable that lives on after the loop, a cast without parentheses, a pointer of 32 bits.
      text = text.replaceAll('unsigned short(', '(unsigned short)(').replace(/for \(level=0/g, 'for (unsigned level=0').replace('void* Surface;', 'unsigned Surface;')
      text = text.replace(/_asm\s*\{[\s\S]*?done:\s*\}/, asm => asm.replace(/\be(si|di)\b/g, 'r$1'))
    }
    writeFileSync(join('build/images', name), text, 'latin1')
  }
  execFileSync('clang++', ['-std=c++17', '-O1', '-w', '-fms-extensions', '-fno-strict-aliasing', ...(ea ? ['-DEA'] : ['-fsanitize=address,undefined', '-fno-sanitize=alignment']),
    'tools/original/images.cpp', '-o', 'build/images/images'], { stdio: 'inherit' })
}

let state = 1
function random(below: number): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return (state >>> 0) % below
}
const pick = <T>(...from: T[]): T => from[random(from.length)]!
/** A ramp, noise, or noise of few values, so that runs arise. */
function fill(bytes: Uint8Array): Uint8Array {
  const kind = random(3)
  const step = random(7) + 1
  for (let i = 0; i < bytes.length; i++) bytes[i] = kind === 0 ? i * step : kind === 1 ? random(256) : random(3) * 100
  return bytes
}

function makeTga(): Uint8Array {
  const type = pick(TGA_CMAPPED, TGA_TRUECOLOR, TGA_TRUECOLOR, TGA_MONO, TGA_CMAPPED_ENCODED, TGA_TRUECOLOR_ENCODED, TGA_TRUECOLOR_ENCODED, TGA_MONO_ENCODED, TGA_NOIMAGE)
  const odd = !ea && random(20) === 0
  const depth = odd ? pick(1, 15, 40, 0, 200) : type === TGA_TRUECOLOR || type === TGA_TRUECOLOR_ENCODED ? pick(16, 24, 32) : 8
  const bytes = Math.max((depth + 7) >> 3, 1)
  const width = ea ? 16 * (random(3) + 1) : random(40) + (odd ? 0 : 1)
  const height = random(20) + 1
  const id = ea ? random(100) : random(140)
  const map = random(2)
  const start = ea ? 0 : random(4) && random(9)
  const length = !ea && random(10) === 0 ? 0 : random(5) ? random(247) + 1 : 256
  const mapDepth = random(20) || ea ? pick(16, 24, 32) : pick(0, 15, 48)

  const head = fill(new Uint8Array(18 + id))
  const view = new DataView(head.buffer)
  head[0] = id
  head[1] = map
  head[2] = type
  view.setUint16(3, start, true)
  view.setUint16(5, length, true)
  head[7] = mapDepth
  view.setUint16(12, width, true)
  view.setUint16(14, height, true)
  head[16] = depth
  const parts = [head]
  if (map === 1) parts.push(fill(new Uint8Array(length * (mapDepth >> 3))))

  const pixels = fill(new Uint8Array(width * height * bytes))
  if (type <= TGA_MONO) parts.push(pixels)
  else {
    for (let left = width * height; left > 0;) {
      let run = Math.min(random(128) + 1, left)
      if (!ea && random(400) === 0) run = random(128) + 1
      const same = random(2)
      parts.push(new Uint8Array([(same << 7) | (run - 1)]), fill(new Uint8Array((same ? 1 : run) * bytes)))
      left -= run
    }
  }

  // The end that newer files have, with and without the extension, and with one that points to nowhere.
  const end = random(4)
  if (end) {
    const size = parts.reduce((sum, p) => sum + p.length, 0)
    if (end === 2) parts.push(fill(new Uint8Array(495)))
    const footer = new Uint8Array(26)
    footer.set(new TextEncoder().encode('TRUEVISION-XFILE.'), 8)
    new DataView(footer.buffer).setInt32(0, end === 1 ? 0 : end === 2 ? size : random(1000) - 200, true)
    parts.push(footer)
  } else parts.push(new Uint8Array(26))
  const file = Buffer.concat(parts)
  return !ea && random(20) === 0 ? file.subarray(0, random(file.length)) : file
}

function makeDds(all = false): Uint8Array {
  const code = all ? 'DXT5' : pick('DXT1', 'DXT1', 'DXT2', 'DXT3', 'DXT4', 'DXT5', 'DXT5', ea ? 'DXT5' : 'ABCD')
  const width = all ? 1024 : !ea && random(5) === 0 ? random(70) + 1 : 4 << random(5)
  const height = all || ea ? width : random(5) === 0 ? random(70) + 1 : 4 << random(5)
  const caps = all ? 0 : pick(0, 0, 0, 0x200, ea ? 0 : 0x200000)
  const head = fill(new Uint8Array(128))
  const view = new DataView(head.buffer)
  view.setUint32(4, random(50) || all ? 124 : 100, true)
  view.setUint32(12, height, true)
  view.setUint32(16, width, true)
  view.setUint32(24, caps === 0x200000 ? random(4) + 1 : random(100), true)
  view.setUint32(28, all ? 1 : ea ? Math.log2(width) + 1 : random(9), true)
  head.set(new TextEncoder().encode(code), 84)
  view.setUint32(112, caps, true)
  // More than any level takes, so that the C++ never reads beyond the end.
  const blocks = fill(new Uint8Array(all ? width * height : (width + 4) * (height + 4) * 2 * (caps === 0x200 ? 6 : 1) * (caps === 0x200000 ? 4 : 1) + 4096))
  if (all) for (let i = 0; i < 65536; i++) blocks.set([i & 255, i >> 8, random(256), random(256), random(256), random(256), random(256), random(256), i & 255, i >> 8], i * 16)
  const file = Buffer.concat([head, blocks])
  return !all && random(50) === 0 ? file.subarray(0, random(3) * 64) : file
}

const parts: Uint8Array[] = []
const put = (...numbers: number[]): void => void parts.push(new Uint8Array(new Int32Array(numbers).buffer))

function tga(option: number, file: Uint8Array): void {
  const targa = new Targa()
  let error = targa.Open(file)
  put(error)
  if (error) return
  if (option & 2) targa.Header.ImageDescriptor ^= TGAIDF_YORIGIN
  if (option & 8) targa.SetPalette(new Uint8Array(256 * 4))
  error = targa.Load(file, TGAF_IMAGE | (option & 4 ? TGAF_PAL : 0), (option & 1) !== 0)
  put(error)
  if (error) return
  const h = targa.Header
  put(h.IDLength, h.ColorMapType, h.ImageType, h.CMapStart, h.CMapLength, h.CMapDepth, h.XOffset, h.YOffset, h.Width, h.Height, h.PixelDepth, h.ImageDescriptor)
  parts.push(targa.GetImage()!)
  const palette = targa.GetPalette()
  if (palette) parts.push(palette)
}

function dds(reduction: number, bytes: Uint8Array): void {
  const file = new DDSFileClass(bytes, reduction)
  put(Number(file.Is_Available()))
  if (!file.Is_Available()) return
  put(Number(file.Load()))
  const format = file.Get_Format()
  put(format, file.Get_Type(), file.Get_Mip_Level_Count(), file.Get_Full_Width(), file.Get_Full_Height(), file.Get_Full_Depth())
  for (let level = 0; level < file.Get_Mip_Level_Count(); ++level) {
    const [w, h] = [file.Get_Width(level), file.Get_Height(level)]
    const pitch = w * 4 + 8
    put(w, h, file.Get_Depth(level), file.Get_Level_Size(level))
    const blocks = new Uint8Array(file.Get_Level_Size(level) + 1).fill(0xcd)
    const pixels = new Uint8Array(pitch * ((h + 3) & ~3) + 16).fill(0xcd)
    file.Copy_Level_To_Surface(level, format, w, h, blocks, 0)
    file.Copy_Level_To_Surface(level, WW3DFormat.WW3D_FORMAT_A8R8G8B8, w, h, pixels, pitch)
    parts.push(blocks, pixels)
    if (bytes.length < 136) continue
    for (let face = 1; face < 6 && file.Get_Type() === DDSType.DDS_CUBEMAP; ++face) parts.push(file.Get_CubeMap_Memory_Pointer(face, level))
    put(Number(file.Get_4x4_Block(pixels.slice(), 0, pitch, WW3DFormat.WW3D_FORMAT_X8R8G8B8, level, (w - 4) & ~3, (h - 4) & ~3)))
    if (!ea && format !== WW3DFormat.WW3D_FORMAT_UNKNOWN) for (const less of [0, 3]) parts.push(decodeDXT(file.Get_Memory_Pointer(level), w - less, h - less, format))
  }
}

compile()
const pictures = Array.from({ length: count }, (_, number) => {
  const kind = number === 0 ? 1 : random(2)
  const option = kind ? (number && random(4) ? 0 : random(4)) : random(16)
  let file = kind ? makeDds(number === 0) : makeTga()
  // One that ends within the levels that are left out.
  if (!ea && kind && option && file[84] === 68 && file[28]! > option && file[114] === 0 && random(9) === 0) file = file.subarray(0, 135)
  return { kind, option, file }
})
writeFileSync('build/images/in', Buffer.concat(pictures.flatMap(p => [Buffer.from(new Uint32Array([p.kind, p.option, p.file.length]).buffer), p.file])))
execFileSync('build/images/images', ['build/images/in', 'build/images/out'], { stdio: 'inherit' })
const theirs = readFileSync('build/images/out')

let at = 0
let bad = 0
let opened = 0
pictures.forEach(({ kind, option, file }, number) => {
  parts.length = 0
  put(-1, number)
  if (kind) dds(option, file)
  else tga(option, file)
  const ours = Buffer.concat(parts)
  if (values.fault && number === count >> 1) ours[ours.length - 1]! ^= 1
  if (ours.length > 16) opened++
  // The next result begins with -1 and its number.
  const mark = Buffer.from(new Int32Array([-1, number + 1]).buffer)
  const next = number + 1 < count ? theirs.indexOf(mark, at + 8) : theirs.length
  if (Buffer.compare(ours, theirs.subarray(at, next)) !== 0 && bad++ < 10) {
    const first = ours.findIndex((byte, i) => byte !== theirs[at + i])
    console.log(`picture ${number} DIFFERS at byte ${first} of ${ours.length} (theirs ${next - at}): ${kind ? 'DDS' : 'TGA'}, option ${option}, ${file.length} bytes, begins ${Buffer.from(file.subarray(0, 32)).toString('hex')}`)
  }
  at = next
})
console.log(`${count - bad} of ${count} pictures are the same as ${ea ? "Electronic Arts'" : "the reference's"} (${opened} of them could be read), ${theirs.length} bytes`)
process.exitCode = bad ? 1 : 0
