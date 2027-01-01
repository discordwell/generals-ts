// This is ours and not translated: files that are needed next come from the player's disk together. The original reads each by itself, and in a browser a small file takes as long as a megabyte.

import { type ArchiveFile, type DiskFolder, type DiskPiece, G, GameFileClass, expectPieces, findDiskFile } from './all.ts'

type Found = { folder: DiskFolder; piece: DiskPiece }

/** A part of a file that lies in this archive. */
function pieceIn(archive: ArchiveFile | undefined, path: string, part: (size: number) => [from: number, size: number] = size => [0, size]): Found | null {
  const info = archive?.getArchivedFileInfo(path), file = info && findDiskFile(archive!.m_file!.getName())
  if (!file) return null
  const [from, size] = part(info.m_size)
  return { folder: file.folder, piece: { path: file.path, offset: info.m_offset + from, size } }
}
function pieceOf(path: string): Found | null {
  const file = findDiskFile(path)
  if (file) return { folder: file.folder, piece: { path: file.path, offset: 0, size: file.entry.size } }
  const archives = G.TheArchiveFileSystem!
  return pieceIn(archives.m_archiveFileMap.get(archives.getArchiveFilenameForFile(path)), path)
}
function expectAll(all: Iterable<Found | null>): void {
  const pieces = new Map<DiskFolder, DiskPiece[]>()
  for (const found of all) {
    if (!found) continue
    const list = pieces.get(found.folder)
    if (list) list.push(found.piece)
    else pieces.set(found.folder, [found.piece])
  }
  expectPieces(pieces)
}

/** These files are read next, and not any more what was expected before. */
export function expectFiles(names: Iterable<string>): void {
  const archives = G.TheArchiveFileSystem!, paths = [...new Set(names)]
  // Of a texture that two archives have the head and the end of both settle which one is taken.
  const twice = paths.filter(path => archives.candidatesFor(path))
  if (twice.length > 0) {
    expectAll(twice.flatMap(path => archives.candidatesFor(path)!.flatMap(archive => [pieceIn(archive, path, () => [0, HEAD]), pieceIn(archive, path, size => [Math.max(0, size - END), Math.min(size, END)])])))
    for (const path of twice) archives.lookForLarger(path)
  }
  expectAll(paths.map(pieceOf))
}
/** More than lookForLarger reads at either end */
const HEAD = 128, END = 256

/** Where the library for 3D finds a model: NAME.w3d. Null if there is none. */
export function pathOfArt(name: string): string | null {
  const file = new GameFileClass(name)
  return file.Is_Available() ? file.Get_Path() : null
}
/** The same for a texture, which lies there as .dds or as .tga. */
export const pathOfTexture = (name: string): string | null => pathOfArt(`${name.slice(0, -3)}dds`) ?? pathOfArt(name)
