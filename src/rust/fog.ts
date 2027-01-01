// What the players see of the map, under the engine in Rust (rust/partition/src/sight.rs). The twins do not look around: for each cell Rust says whether the one who sits here looks at it and knows it, and the fog, the radar
// and the pointer go by that. What others see nobody asks here.

import { CellShroudStatus, G, Object as Thing } from '../engine/all.ts'

const { handlePartitionCellMaintenance } = Thing.prototype

/** From now on Rust says what somebody sees, or the twins look around themselves again. */
export function seeThroughRust(is: boolean): void {
  Thing.prototype.handlePartitionCellMaintenance = is ? () => {} : handlePartitionCellMaintenance
}

const LOOKED_AT = 1 << 30, KNOWN = 1 << 31
/** A cell as `readFog` reads it. */
export const fogWord = (cell: number, isLookedAt: boolean, isKnown: boolean): number => cell | (isLookedAt ? LOOKED_AT : 0) | (isKnown ? KNOWN : 0)

const statusOf = (word: number): CellShroudStatus => (word & LOOKED_AT ? CellShroudStatus.CELLSHROUD_CLEAR : word < 0 ? CellShroudStatus.CELLSHROUD_FOGGED : CellShroudStatus.CELLSHROUD_SHROUDED)

/**
 * As `Twins::write` has them: which part of the map is the whole of it, how many cells, and of each its number with two bits above it: whether the player who sits here looks at it, and whether he knows it. Then the same of those that lie beyond
 * a border that the map has just got, with their column and, from the twelfth bit on, their row: a script has made them dark before, and no frame was told between.
 */
export function readFog(words: { readonly int: number }): void {
  // Does nothing when it is the same one.
  G.TheTerrainLogic!.setActiveBoundary(words.int)
  const { m_cells } = G.ThePartitionManager!, player = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
  for (let left = words.int; left > 0; left--) {
    const word = words.int
    m_cells[word & LOOKED_AT - 1]!.setShroudStatusForPlayer(player, statusOf(word))
  }
  for (let left = words.int; left > 0; left--) {
    const word = words.int
    G.TheDisplay!.setShroudLevel(word & 0xfff, word >> 12 & 0xfff, statusOf(word))
  }
}
