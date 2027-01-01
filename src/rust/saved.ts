// A game as the original saves it: what Rust begins with, and what it gives back when the player saves.

import {
  G, GameState_SnapshotBlock, isNetworkGame, SaveFileType, type Snapshot, SnapshotType, StoredFiles, type Xfer, XferDisk, XferSave,
} from '../engine/all.ts'
import { beside } from './beside.ts'
import { allThings, withoutLooks } from './looks.ts'

/** What Rust reads of a saved game. The others are the picture and the windows. */
const BLOCKS: ReadonlySet<string> = new Set(['CHUNK_GameState', 'CHUNK_Campaign', 'CHUNK_GameStateMap', 'CHUNK_Rules', 'CHUNK_TerrainLogic', 'CHUNK_TeamFactory', 'CHUNK_Players', 'CHUNK_GameLogic', 'CHUNK_GameClient', 'CHUNK_ScriptEngine', 'CHUNK_SidesList', 'CHUNK_Partition'])

/** Those that Rust writes anew. TODO: the players, as soon as the crate saves has them: until then the twins' money and sciences are right, and what no window asks for is old. */
const BY_RUST: ReadonlySet<string> = new Set(['CHUNK_GameLogic', 'CHUNK_ScriptEngine', 'CHUNK_SidesList'])
/** The blocks of a saved game by their names */
function blocksOf(bytes: Uint8Array): Map<string, Uint8Array> {
  const blocks = new Map<string, Uint8Array>(), view = new DataView(bytes.buffer, bytes.byteOffset)
  for (let at = 0; ;) {
    const length = bytes[at]!, name = String.fromCharCode(...bytes.subarray(at + 1, at + 1 + length))
    at += 1 + length
    if (name === 'SG_EOF') return blocks
    const size = view.getInt32(at, true)
    blocks.set(name, bytes.subarray(at + 4, at + 4 + size))
    at += 4 + size
  }
}

/** What is written goes nowhere. What is read may be there: the map of a game that was loaded. */
class NowhereFiles extends StoredFiles {
  private readonly below: StoredFiles
  constructor(below: StoredFiles) {
    super()
    this.below = below
  }
  override get(name: string): Uint8Array | undefined { return super.get(name) ?? this.below.get(name) }
}

/** The game as it stands, as GameState::xferSaveData writes it into a file, but kept nowhere. */
export function savedGame(): Uint8Array {
  const { files } = XferDisk, state = G.TheGameState!, blocks = state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD]!
  const file = new XferSave()
  try {
    XferDisk.files = new NowhereFiles(files)
    state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD] = [...beside(!isNetworkGame()), ...blocks.filter(({ blockName }) => BLOCKS.has(blockName))]
    file.open('handed over')
    state.getSaveGameInfo().saveFileType = SaveFileType.SAVE_FILE_TYPE_NORMAL
    withoutLooks(allThings(G.TheGameLogic!), () => state.xferSaveData(file, SnapshotType.SNAPSHOT_SAVELOAD))
    return file.m_fileFP!.data.slice(0, file.m_fileFP!.length)
  } finally {
    file.destroy()
    state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD] = blocks
    XferDisk.files = files
  }
}

/** While `write` saves the game the blocks that Rust has are those of `saved`. */
export function withBlocksOf(saved: Uint8Array, write: () => void): void {
  const written = blocksOf(saved), all = G.TheGameState!.m_snapshotBlockList, blocks = all[SnapshotType.SNAPSHOT_SAVELOAD]!
  const snapshotOf = (data: Uint8Array): Snapshot => ({ xfer: (to: Xfer) => to.xferUser(data, data.length) }) as Snapshot
  try {
    all[SnapshotType.SNAPSHOT_SAVELOAD] = blocks.map(block => {
      const data = BY_RUST.has(block.blockName) ? written.get(block.blockName) : undefined
      return data ? new GameState_SnapshotBlock(snapshotOf(data), block.blockName) : block
    })
    write()
  } finally {
    all[SnapshotType.SNAPSHOT_SAVELOAD] = blocks
  }
}
