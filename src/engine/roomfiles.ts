// What the players' own files say of themselves, so that a room can compare them before the game. The original compares the rules in the INI files and the scripts of computer players, and with them its program.
// Here the files stand for what the program's checksum said of the patches: the last patch brings models with other bones, by which the logic aims, and a mod may bring more.

import { addFileToCRC, CRC, FileInfo, G, GetRegistryLanguage, RTS } from './all.ts'

const leafOf = (path: string): string => path.slice(path.lastIndexOf('\\') + 1)
/** What the first game has beside its own models is for its last patch, and no rule of Zero Hour asks for their bones. */
const isOfFirstGame = (archive: string): boolean => !RTS.GENERALS && /^(c:\\generals|zh_generals)\\/i.test(archive)

/** The German edition has soldiers of its own, and plays with all others. */
function isOfLanguage(archive: string): boolean {
  const language = GetRegistryLanguage().toLowerCase()
  return leafOf(archive).toLowerCase().includes(language) || G.TheArchiveFileSystem!.m_archiveFileMap.get(archive)!.getFileInfo(`Data\\${language}\\Language.ini`, new FileInfo())
}

/** The models that do not come out of the game's own archives of them, which are the same in all editions: each with its size. */
function otherModels(): string[] {
  const models = G.TheArchiveFileSystem!.m_rootDirectory.m_directories.get('art')?.m_directories.get('w3d')?.m_files ?? new Map<string, string>()
  const isOwn = (archive: string): boolean => /^w3d(zh)?\.big$/i.test(leafOf(archive)) || isOfFirstGame(archive) || isOfLanguage(archive)
  const own = new Set([...new Set(models.values())].filter(isOwn)), names = new Set([...models].filter(([, archive]) => !own.has(archive)).map(([name]) => name))
  const loose: string[] = []
  G.TheLocalFileSystem!.getFileListInDirectory('Art\\W3D\\', '', '*.w3d', loose, false)
  for (const path of loose) names.add(leafOf(path).toLowerCase())
  const info = new FileInfo()
  return [...names].sort().map(name => `${name} ${G.TheFileSystem!.getFileInfo(`Art\\W3D\\${name}`, info) ? info.sizeLow : 0}`)
}

let of: unknown = null
let sum = ''
/** One word for each part. It stays the same as long as the engine runs. */
export function ownFiles(): string {
  if (of === G.TheArchiveFileSystem) return sum
  const { m_iniCRC, m_exeCRC } = G.TheWritableGlobalData!
  // Which buttons a building has says what it can make, and the original's checksum leaves that out.
  const others = new CRC(), models = new TextEncoder().encode(otherModels().join())
  for (const name of ['Default\\CommandButton', 'CommandButton', 'CommandSet']) addFileToCRC(others, `Data\\INI\\${name}.ini`)
  others.computeCRC(models, models.length)
  of = G.TheArchiveFileSystem
  return (sum = [m_iniCRC, m_exeCRC, others.get()].map(part => part >>> 0).join(' '))
}
