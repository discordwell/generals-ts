// How a pack wants to be played (Play of pack.ts): its map, how many, in one team or not, without computers, with how much money. It stands in the menu of a skirmish or in the room of a host as if he had chosen it, and he can choose otherwise.

import { G, MAX_SLOTS, Money, PopulateStartingCashComboBox, ROWS, RTS, SkirmishGameOptionsMenuFile, SlotState, toLower, skirmishPositionStartSpots, skirmishUpdateSlotList } from '../engine/all.ts'
import type { Play } from './pack.ts'

/** The path of a map by the name of its folder, or null */
function pathOf(name: string): string | null {
  const path = toLower(`${G.TheMapCache!.getMapDir()}\\${name}\\${name}.${G.TheMapCache!.getMapExtension()}`)
  return G.TheMapCache!.findMap(path) ? path : null
}
const moneyOf = (amount: number): Money => {
  const money = new Money()
  money.deposit(amount, false)
  return money
}

/** The game of the skirmish menu. A map that is not there stays as it was: gives its name then. */
export function playSkirmish({ map, players, allied, computers, money }: Play): string {
  const game = G.TheSkirmishGameInfo!, path = map === undefined ? null : pathOf(map), md = path === null ? null : G.TheMapCache!.findMap(path)
  if (path !== null && md) {
    game.setMap(path)
    game.setMapCRC(md.m_CRC)
    game.setMapSize(md.m_filesize)
    for (let i = 0; i < ROWS; i++) game.getSlot(i)!.setStartPos(-1)
  }
  const most = Math.min(players?.[1] ?? MAX_SLOTS, md?.m_numPlayers ?? MAX_SLOTS)
  for (let i = 1; i < ROWS; i++) {
    const slot = game.getSlot(i)!
    if (i >= most || (computers === false && slot.isAI())) slot.setState(SlotState.SLOT_CLOSED)
  }
  if (allied) for (let i = 0; i < ROWS; i++) if (game.getSlot(i)!.isOccupied()) game.getSlot(i)!.setTeamNumber(0)
  if (money !== undefined && !RTS.GENERALS) {
    game.setStartingCash(moneyOf(money))
    PopulateStartingCashComboBox(SkirmishGameOptionsMenuFile.comboBoxStartingCash, game)
  }
  skirmishPositionStartSpots()
  skirmishUpdateSlotList()
  return map !== undefined && path === null ? map : ''
}

/** The same for the room of this host */
export function playRoom({ map, players, money }: Play): string {
  const lan = G.TheLAN!, path = map === undefined ? null : pathOf(map), md = path === null ? null : G.TheMapCache!.findMap(path)
  if (path !== null) lan.RequestMap(path, players?.[1])
  const most = Math.min(players?.[1] ?? MAX_SLOTS, md?.m_numPlayers ?? MAX_SLOTS)
  for (const { place, kind } of lan.getRoom()!.seats) if (place >= most && place < ROWS && (kind === 'open' || kind === 'computer')) lan.RequestSlotState(place, SlotState.SLOT_CLOSED)
  if (money !== undefined && !RTS.GENERALS) lan.RequestGameSetting('cash', money)
  return map !== undefined && path === null ? map : ''
}
