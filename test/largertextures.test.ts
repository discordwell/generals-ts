import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type ArchiveFile, ArchiveFileSystem, Comfort, type File, type FileInfo, File_seekMode } from '../src/engine/all.ts'

const PATH = 'Art\\Textures\\wall.dds'

/** A .dds file of DXT1, of one colour in 5, 6 and 5 bits. */
function picture(levels: number, colour: number): Uint8Array {
  const bytes = new Uint8Array(128 + 8 * levels), view = new DataView(bytes.buffer)
  view.setUint32(84, 0x31545844, true)
  for (let at = 128; at < bytes.length; at += 8) view.setUint32(at, colour * 0x10001, true)
  return bytes
}

function open(bytes: Uint8Array): File {
  let at = 0
  return {
    read: (to: Uint8Array, length: number) => {
      const part = bytes.subarray(at, at + length)
      to.set(part)
      at += part.length
      return part.length
    },
    seek: (by: number, mode: number) => (at = mode === File_seekMode.END ? bytes.length + by : by),
    close: () => {},
  } as unknown as File
}

class Archives extends ArchiveFileSystem {
  override init(): void {}
  override update(): void {}
  override reset(): void {}
  override postProcessLoad(): void {}
  override openArchiveFile(): null { return null }
  override loadBigFilesFromDirectory(): boolean { return false }
  add(name: string, bytes: Uint8Array): this {
    const archive = {
      getFileListInDirectory: (_from: string, _original: string, _mask: string, list: string[]) => void list.push(PATH),
      getFileInfo: (_path: string, info: FileInfo) => ((info.sizeLow = bytes.length), true),
      openFile: () => open(bytes),
    } as unknown as ArchiveFile
    this.loadIntoDirectoryTree(archive, name)
    this.m_archiveFileMap.set(name, archive)
    return this
  }
  taken(): string {
    this.openFile(PATH)
    return this.getArchiveFilenameForFile(PATH)
  }
}

test('the larger texture of the first game takes the place of the same one of Zero Hour, and never that of a mod', () => {
  Comfort.m_sharpTextures = true
  const [red, green] = [0xf800, 0x07e0], first = 'C:\\Generals\\Textures.big'
  assert.equal(new Archives().add('TexturesZH.big', picture(4, red)).add(first, picture(8, red)).taken(), first)
  assert.equal(new Archives().add('TexturesZH.big', picture(4, red)).add(first, picture(8, green)).taken(), 'TexturesZH.big')
  assert.equal(new Archives().add('!mod.big', picture(4, red)).add('TexturesZH.big', picture(4, red)).add(first, picture(8, red)).taken(), '!mod.big')
  assert.equal(new Archives().add('!mod.big', picture(4, red)).add('TexturesZH.big', picture(6, red)).taken(), '!mod.big')
})
