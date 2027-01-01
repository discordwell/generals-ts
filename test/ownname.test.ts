import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  _ComboBoxData, _EntryData, G, GadgetComboBoxSystem, GadgetTextEntryGetText, GadgetTextEntryInput, GadgetTextEntrySystem, GameWindow, GameWindowManagerDummy, GameWindowMessage, GWS_COMBO_BOX, GWS_ENTRY_FIELD, KEY_STATE_DOWN, KEY_STATE_UP,
  KeyDefType, LANGameOptionsMenuFile as file, LanGameOptionsMenuInput, LanGameOptionsMenuUpdate, GadgetTextEntryMark,
} from '../src/engine/all.ts'

G.TheWindowManager = new GameWindowManagerDummy()
class TestWindow extends GameWindow {
  override winDrawBorder(): void {}
}
/** What holds a text, without a font. */
class Text {
  text = ''
  setText(text: string): void { this.text = text }
  getText(): string { return this.text }
  getTextLength(): number { return this.text.length }
  appendChar(letter: number): void { this.text += String.fromCharCode(letter) }
  removeLastChar(): void { this.text = this.text.slice(0, -1) }
}

/** The room's window with the own line, and what it asks of the room. */
function room(): { entry: GameWindow; parent: GameWindow; renamed: string[]; write(text: string): void; press(key: number, state?: number): void } {
  const parent = new TestWindow(), line = new TestWindow(), entry = new TestWindow()
  entry.winGetInstanceData().m_style = GWS_ENTRY_FIELD
  line.winGetInstanceData().m_style = GWS_COMBO_BOX
  entry.winSetSystemFunc(GadgetTextEntrySystem as never)
  entry.winSetInputFunc(GadgetTextEntryInput as never)
  line.winSetSystemFunc(GadgetComboBoxSystem as never)
  entry.winSetUserData(Object.assign(new _EntryData(), { text: new Text(), sText: new Text(), constructText: new Text(), maxTextLen: 13 }))
  line.winSetUserData(Object.assign(new _ComboBoxData(), { editBox: entry }))
  const renamed: string[] = []
  Object.assign(file, { parentLanGameOptions: parent, localSlot: 0, written: null, asksName: false, LANisShuttingDown: false, LANbuttonPushed: false })
  file.comboBoxPlayer[0] = line
  G.TheLAN = { GetMyName: () => 'Player 12', RequestNameChange: (name: string) => void renamed.push(name) } as unknown as typeof G.TheLAN
  const data = entry.winGetUserData() as _EntryData
  data.text!.setText('Player 12')
  data.charPos = 9
  return {
    entry, parent, renamed,
    write(text) { for (const letter of text) GadgetTextEntryInput(entry, GameWindowMessage.GWM_IME_CHAR, letter.charCodeAt(0), 0) },
    press(key, state = KEY_STATE_DOWN) { if (GadgetTextEntryInput(entry, GameWindowMessage.GWM_CHAR, key, state) === 0) LanGameOptionsMenuInput(parent, GameWindowMessage.GWM_CHAR, key, state) },
  }
}
const round = (): void => LanGameOptionsMenuUpdate(null as never, null)

test('whoever has no name is asked for it when the menu has come up, but not from under something else that he writes', () => {
  const { entry, parent } = room(), chat = new TestWindow()
  chat.winSetSystemFunc(((_window: unknown, message: number, _a: unknown, wants: { value: boolean }) => (message === GameWindowMessage.GWM_INPUT_FOCUS ? ((wants.value = true), 1) : 0)) as never)
  let isUp = false
  G.TheTransitionHandler = { isFinished: () => isUp } as unknown as typeof G.TheTransitionHandler
  const isMarked = (): boolean => (entry.winGetUserData() as _EntryData).isMarked
  for (const [where, expected] of [[null, true], [parent, true], [chat, false]] as const) {
    isUp = false
    file.asksName = true
    G.TheWindowManager!.winSetFocus(null)
    G.TheWindowManager!.winSetFocus(where)
    round()
    assert.equal(isMarked(), false)
    isUp = true
    round()
    assert.deepEqual([isMarked(), G.TheWindowManager!.winGetFocus() === entry], [expected, expected])
  }
})

test('the first letter takes the place of the marked name, and a click elsewhere takes what is written', () => {
  const { entry, parent, renamed, write } = room()
  GadgetTextEntryMark(entry)
  round()
  write('Fr')
  write('ed')
  round()
  assert.equal(GadgetTextEntryGetText(entry), 'Fred')
  assert.deepEqual(renamed, [])
  G.TheWindowManager!.winSetFocus(parent)
  round()
  round()
  assert.deepEqual(renamed, ['Fred'])
})

test('who writes nothing stays who he was, and Escape leaves the line and not the room', () => {
  const { entry, parent, renamed, write, press } = room()
  GadgetTextEntryMark(entry)
  round()
  G.TheWindowManager!.winSetFocus(parent)
  round()
  assert.deepEqual([renamed, GadgetTextEntryGetText(entry)], [[], 'Player 12'])
  GadgetTextEntryMark(entry)
  write('Fre')
  round()
  for (const state of [KEY_STATE_DOWN, KEY_STATE_UP]) press(KeyDefType.KEY_ESC, state)
  round()
  assert.deepEqual([renamed, GadgetTextEntryGetText(entry), G.TheWindowManager!.winGetFocus() === entry], [[], 'Player 12', false])
})

test('the key that takes a letter away takes a marked name away at once', () => {
  const { entry, write, press } = room()
  GadgetTextEntryMark(entry)
  press(KeyDefType.KEY_BACKSPACE)
  assert.equal(GadgetTextEntryGetText(entry), '')
  write('Jo')
  press(KeyDefType.KEY_BACKSPACE)
  assert.equal(GadgetTextEntryGetText(entry), 'J')
})
