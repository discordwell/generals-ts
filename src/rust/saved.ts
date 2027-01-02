// A game as the original saves it: what Rust begins with, and what it gives back when the player saves.

import {
  blocksOf, G, GameState_SnapshotBlock, isNetworkGame, ORIGINAL_PLAYERS, PARTY_BLOCK_STRING, SaveFileType, STEPS_BLOCK_STRING, STORIES_BLOCK_STRING, type Snapshot, SnapshotType, StoredFiles, type Xfer,
  XferDisk, XferSave,
} from '../engine/all.ts'
import { beside } from './beside.ts'
import { allThings, withoutLooks } from './looks.ts'

/** What Rust reads of a saved game. The others are the picture and the windows. */
export const BLOCKS: ReadonlySet<string> = new Set(['CHUNK_ManyPlayers', 'CHUNK_GameState', 'CHUNK_Campaign', 'CHUNK_GameStateMap', 'CHUNK_Rules', 'CHUNK_ProRules', 'CHUNK_Balance', PARTY_BLOCK_STRING, 'CHUNK_TerrainLogic', 'CHUNK_TeamFactory', 'CHUNK_Players', 'CHUNK_GameLogic', STORIES_BLOCK_STRING, 'CHUNK_GameClient', 'CHUNK_ScriptEngine', 'CHUNK_SidesList', 'CHUNK_Partition', 'CHUNK_GhostObject'])

/** Those that Rust writes anew. What campaign it is stands in CHUNK_GameLogic once more, and Rust looks whether both say the same: here the closed places of a challenge count as ready once they were loaded. */
const BY_RUST: ReadonlySet<string> = new Set(['CHUNK_Campaign', PARTY_BLOCK_STRING, 'CHUNK_GameLogic', STORIES_BLOCK_STRING, 'CHUNK_ScriptEngine', 'CHUNK_SidesList', 'CHUNK_Players', 'CHUNK_TeamFactory', 'CHUNK_Partition'])
/** Large, and the same for Rust as they stand in the file of a game that is just loaded. Not CHUNK_GameClient: which pictures of its models a thing goes by is settled behind the loading. */
const AS_LOADED: ReadonlySet<string> = new Set(['CHUNK_GameStateMap', 'CHUNK_GhostObject'])
/** For how many players the others have room. A file that does not have it: for the original's 16. */
const MANY_PLAYERS = 'CHUNK_ManyPlayers'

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
export const savedRules = (): Uint8Array => blocksHere(new Set(['CHUNK_Campaign', 'CHUNK_Rules', PARTY_BLOCK_STRING]))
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

/** While `write` saves the game the blocks that Rust has are those of `saved`, and if there are `steps` they stand beside them. Without: `saved` is the file of a game that is just loaded. */
export function withBlocksOf<T>(saved: Uint8Array, steps: number, write: () => T): T {
  const written = blocksOf(saved), all = G.TheGameState!.m_snapshotBlockList, blocks = all[SnapshotType.SNAPSHOT_SAVELOAD]!
  const snapshotOf = (data: Uint8Array): Snapshot => ({ xfer: (to: Xfer) => to.xferUser(data, data.length) }) as Snapshot
  const many = written.get(MANY_PLAYERS), players = many ? new DataView(many.buffer, many.byteOffset).getUint32(1, true) : ORIGINAL_PLAYERS
  // It stands before all others, and what this engine writes behind it has room for as many.
  const manyPlayers = { xfer: (to: Xfer) => {
    to.m_players = players
    to.xferUser(Uint8Array.of(1), 1)
    to.xferUser(Uint32Array.of(players), 4)
  } } as Snapshot
  try {
    all[SnapshotType.SNAPSHOT_SAVELOAD] = blocks.map(block => {
      if (block.blockName === MANY_PLAYERS) return new GameState_SnapshotBlock(manyPlayers, MANY_PLAYERS)
      const data = BY_RUST.has(block.blockName) || steps === 0 && AS_LOADED.has(block.blockName) ? written.get(block.blockName) : undefined
      return data ? new GameState_SnapshotBlock(snapshotOf(data), block.blockName) : block
    })
    if (steps !== 0) all[SnapshotType.SNAPSHOT_SAVELOAD]!.push(new GameState_SnapshotBlock(snapshotOf(Uint8Array.of(steps)), STEPS_BLOCK_STRING))
    return write()
  } finally {
    all[SnapshotType.SNAPSHOT_SAVELOAD] = blocks
  }
}
