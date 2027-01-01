// What the players see of the map, under the engine in Rust (rust/partition/src/sight.rs). The twins do not look around: for each cell Rust says who looks at it and who knows it, and the fog, the radar and the pointer go by that.

import { CellShroudStatus, G, Object as Thing } from '../engine/all.ts'

const { handlePartitionCellMaintenance } = Thing.prototype

/** From now on Rust says what somebody sees, or the twins look around themselves again. */
export function seeThroughRust(is: boolean): void {
  Thing.prototype.handlePartitionCellMaintenance = is ? () => {} : handlePartitionCellMaintenance
}

/** As `Twins::write` has them: which part of the map is the whole of it, how many cells, and of each its number, the players who look at it and the players who know it. */
export function readFog(words: { readonly int: number }): void {
  // Does nothing when it is the same one.
  G.TheTerrainLogic!.setActiveBoundary(words.int)
  const { m_cells } = G.ThePartitionManager!, players = G.ThePlayerList!.getPlayerCount()
  for (let left = words.int; left > 0; left--) {
    const cell = m_cells[words.int]!, sees = words.int
    for (let player = 0; player < players; player++) {
      cell.setShroudStatusForPlayer(player, sees >> player & 1 ? CellShroudStatus.CELLSHROUD_CLEAR : sees >> player + 16 & 1 ? CellShroudStatus.CELLSHROUD_FOGGED : CellShroudStatus.CELLSHROUD_SHROUDED)
    }
  }
}
