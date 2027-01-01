// A game as the original saves it: what Rust begins with, and what it gives back when the player saves.

import {
  G, GameState_SnapshotBlock, isNetworkGame, SaveFileType, type Snapshot, SnapshotType, StoredFiles, type Xfer, XferDisk, XferSave,
} from '../engine/all.ts'
import { beside } from './beside.ts'
import { allThings, withoutLooks } from './looks.ts'

/** What Rust reads of a saved game. The others are the picture and the windows. */
export const BLOCKS: ReadonlySet<string> = new Set(['CHUNK_GameState', 'CHUNK_Campaign', 'CHUNK_GameStateMap', 'CHUNK_Rules', 'CHUNK_ProRules', 'CHUNK_TerrainLogic', 'CHUNK_TeamFactory', 'CHUNK_Players', 'CHUNK_GameLogic', 'CHUNK_GameClient', 'CHUNK_ScriptEngine', 'CHUNK_SidesList', 'CHUNK_Partition', 'CHUNK_GhostObject'])

/** Those that Rust writes anew. What campaign it is stands in CHUNK_GameLogic once more, and Rust looks whether both say the same: here the closed places of a challenge count as ready once they were loaded. */
const BY_RUST: ReadonlySet<string> = new Set(['CHUNK_Campaign', 'CHUNK_GameLogic', 'CHUNK_ScriptEngine', 'CHUNK_SidesList', 'CHUNK_Players', 'CHUNK_TeamFactory', 'CHUNK_Partition'])
/** Beside them, how many steps a second the game has: all frames in them are such steps. */
const STEPS = 'CHUNK_RustSteps'

/** The blocks of a saved game by their names. Of a file that is cut off those that are there: whoever loads it says then what is wrong with it. */
function blocksOf(bytes: Uint8Array): Map<string, Uint8Array> {
  const blocks = new Map<string, Uint8Array>(), view = new DataView(bytes.buffer, bytes.byteOffset)
  for (let at = 0; at < bytes.length;) {
    const length = bytes[at]!, name = String.fromCharCode(...bytes.subarray(at + 1, at + 1 + length))
    at += 1 + length
    if (name === 'SG_EOF' || at + 4 > bytes.length) break
    const size = view.getInt32(at, true)
    if (size < 0) break
    blocks.set(name, bytes.subarray(at + 4, at + 4 + size))
    at += 4 + size
  }
  return blocks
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
export function savedGame(loaded: Uint8Array | null): Uint8Array {
  return loaded ? withBlocksOf(loaded, 0, () => blocksHere(BLOCKS)) : blocksHere(BLOCKS)
}
/** What Rust cannot know of a game that it begins by itself, in the same form */
export const savedRules = (): Uint8Array => blocksHere(new Set(['CHUNK_Campaign', 'CHUNK_Rules']))
/** Of a file that Rust has written: how many steps a second. 0: this engine has written it. */
export function stepsOfFile(file: Uint8Array): number {
  const steps = blocksOf(file).get(STEPS)
  return steps?.[0] ?? 0
}
function blocksHere(names: ReadonlySet<string>): Uint8Array {
  const { files } = XferDisk, state = G.TheGameState!, blocks = state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD]!
  const file = new XferSave()
  try {
    XferDisk.files = new NowhereFiles(files)
    state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD] = [...(names === BLOCKS ? beside(!isNetworkGame()) : []), ...blocks.filter(({ blockName }) => names.has(blockName))]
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

/** While `write` saves the game the blocks that Rust has are those of `saved`, and if there are `steps` they stand beside them. */
export function withBlocksOf<T>(saved: Uint8Array, steps: number, write: () => T): T {
  const written = blocksOf(saved), all = G.TheGameState!.m_snapshotBlockList, blocks = all[SnapshotType.SNAPSHOT_SAVELOAD]!
  const snapshotOf = (data: Uint8Array): Snapshot => ({ xfer: (to: Xfer) => to.xferUser(data, data.length) }) as Snapshot
  try {
    all[SnapshotType.SNAPSHOT_SAVELOAD] = blocks.map(block => {
      const data = BY_RUST.has(block.blockName) ? written.get(block.blockName) : undefined
      return data ? new GameState_SnapshotBlock(snapshotOf(data), block.blockName) : block
    })
    if (steps !== 0) all[SnapshotType.SNAPSHOT_SAVELOAD]!.push(new GameState_SnapshotBlock(snapshotOf(Uint8Array.of(steps)), STEPS))
    return write()
  } finally {
    all[SnapshotType.SNAPSHOT_SAVELOAD] = blocks
  }
}
