import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  _ComboBoxData, _EntryData, EnableSlotListUpdates, G, GadgetTextEntrySystem, GameInfo, GameSlot, GameWindow, GameWindowManagerDummy, GWS_COMBO_BOX, GWS_ENTRY_FIELD, LANGameOptionsMenuFile as file, lanUpdateSlotList, Money, SlotState,
} from '../src/engine/all.ts'

class TestWindow extends GameWindow {
  override winDrawBorder(): void {}
  override winSetText(): number { return 0 }
}
function list(): GameWindow {
  const line = new TestWindow(), entry = new TestWindow()
  entry.winGetInstanceData().m_style = GWS_ENTRY_FIELD
  entry.winSetSystemFunc(GadgetTextEntrySystem as never)
  const text = { setText: () => {}, appendChar: () => {}, getText: () => 'Host', getTextLength: () => 4 }
  entry.winSetUserData(Object.assign(new _EntryData(), { text, sText: text, constructText: text }))
  line.winGetInstanceData().m_style = GWS_COMBO_BOX
  line.winSetUserData(Object.assign(new _ComboBoxData(), { editBox: entry }))
  return line
}

test('a host who is back in his room while the others still play can set all of it again when they have finished', () => {
  G.TheWindowManager = new GameWindowManagerDummy()
  G.TheGameText = { fetch: (name: string) => name } as unknown as typeof G.TheGameText
  G.TheMapCache = Object.assign(new Map(), { findMap: () => ({ m_isOfficial: true }) }) as unknown as typeof G.TheMapCache
  G.TheMultiplayerSettings = { getNumColors: () => 0, getColor: () => ({ getColor: () => 0 }) } as unknown as typeof G.TheMultiplayerSettings
  G.TheWritableGlobalData = { m_defaultStartingCash: new Money() } as unknown as typeof G.TheWritableGlobalData
  const game = new GameInfo()
  for (let i = 0; i < 8; i++) game.setSlotPointer(i, new GameSlot())
  game.getSlot(0)!.setState(SlotState.SLOT_PLAYER, 'Host')
  Object.assign(game, { amIHost: () => true, getLocalSlotNum: () => 0, getHostSlotNum: () => 0 })
  let isOpen = true
  G.TheLAN = { GetMyGame: () => game, GetMyName: () => 'Host', isOpen: () => isOpen } as unknown as typeof G.TheLAN
  const window = (): GameWindow => new TestWindow(), eight = (make: () => GameWindow): GameWindow[] => Array.from({ length: 8 }, make)
  Object.assign(file, {
    parentLanGameOptions: window(), buttonStart: window(), buttonSelectMap: window(), checkboxLimitSuperweapons: window(), comboBoxStartingCash: window(), localSlot: -1,
    comboBoxPlayer: eight(list), comboBoxColor: eight(list), comboBoxPlayerTemplate: eight(list), comboBoxTeam: eight(list), buttonAccept: eight(window), buttonMapStartPosition: eight(window),
  })
  const own = (): boolean[] => [file.checkboxLimitSuperweapons, file.comboBoxStartingCash, file.buttonSelectMap, file.comboBoxPlayer[1]!, file.comboBoxPlayer[7]!].map(window => window!.winGetEnabled())
  EnableSlotListUpdates(true)
  lanUpdateSlotList()
  assert.deepEqual(own(), [true, true, true, true, true])
  isOpen = false
  lanUpdateSlotList()
  assert.deepEqual(own(), [false, false, false, false, false])
  isOpen = true
  lanUpdateSlotList()
  assert.deepEqual(own(), [true, true, true, true, true])
})
