/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: KeyboardOptionsMenu.cpp, and what GUICallbacks.h declares of it. The original never finished this menu: nothing keeps the key that the player enters.

import {
  CategoryListName, type _EntryData, G, GWS_MOUSE_TRACK, GadgetComboBoxAddEntry, GadgetComboBoxGetSelectedPos, GadgetComboBoxReset, GadgetComboBoxSetSelectedPos, GadgetGameMessage,
  GadgetListBoxAddEntryText, GadgetListBoxGetSelected, GadgetListBoxGetText, GadgetListBoxReset, GadgetStaticTextSetText, GameMakeColor, type GameWindow, GameWindowMessage, KEY_STATE_DOWN, KEY_STATE_UP,
  KeyDefType, KeyNames, MappableKeyCategories, NAMEKEY, NameKeyType, type Ref, WIN_STATE_HILITED, type WindowLayout, type WindowMsgData, WindowMsgHandledType, ref,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType
const { CATEGORY_CONTROL, CATEGORY_NUM_CATEGORIES } = MappableKeyCategories

/** VK_RETURN of Windows */
const VK_RETURN = 0x0d

export const KeyboardOptionsMenuFile = {
  buttonBackID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  comboBoxCategoryListID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  listBoxCommandListID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonResetAllID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  parentKeyboardOptionsMenu: null as GameWindow | null,
  comboBoxCategoryList: null as GameWindow | null,
  listBoxCommandList: null as GameWindow | null,
  staticTextDescription: null as GameWindow | null,
  staticTextCurrentHotkey: null as GameWindow | null,
  textEntryAssignHotkey: null as GameWindow | null,

  // use Bools to test if modifiers are used
  shiftDown: false,
  altDown: false,
  ctrlDown: false,

  /** shows whether or not a correctly formatted hotkey assignment is in the text area */
  absolute: false,

  // initialize these, they will be used a lot
  alt: '',
  ctrl: '',
  shift: '',
}
const file = KeyboardOptionsMenuFile

const fetch = (label: string): string => G.TheGameText!.fetch(label)

export function populateCategoryBox(): void {
  const color = GameMakeColor(255, 255, 255, 255)
  GadgetComboBoxReset(file.comboBoxCategoryList)
  for (let i = 0; i < CATEGORY_NUM_CATEGORIES; ++i) GadgetComboBoxAddEntry(file.comboBoxCategoryList, fetch(`GUI:${CategoryListName[i]!.name}`), color)

  GadgetComboBoxSetSelectedPos(file.comboBoxCategoryList, 0)
}

/** keeps track of whether or not each text modifier is being currently displayed in the text entry field */
export function setKeyDown(mod: string, b: boolean): void {
  if (mod === fetch('KEYBOARD:Shift+')) file.shiftDown = b
  else if (mod === fetch('KEYBOARD:Ctrl+')) file.ctrlDown = b
  else file.altDown = b
}

/** initialized the command list box */
export function fillCommandListBox(cat: MappableKeyCategories): void {
  if (!file.listBoxCommandList) return

  GadgetListBoxReset(file.listBoxCommandList)
  const color = GameMakeColor(255, 255, 255, 255)

  for (let rec = G.TheMetaMap!.getFirstMetaMapRec(); rec; rec = rec.m_next) {
    if (rec.m_category === cat) GadgetListBoxAddEntryText(file.listBoxCommandList, rec.m_displayName, color, -1, -1)
  }
}

function setEntry(e: _EntryData, text: string): void {
  e.text!.setText(text)
  e.charPos = e.text!.getTextLength()
}

export function doKeyUp(e: _EntryData, mod: string): void {
  const { alt, ctrl, shift, altDown, ctrlDown, shiftDown } = file
  // if there are modifiers, check which ones exist and act accordingly
  if (!e.text!.getText().endsWith('+')) {
    // this absolute thang will/might need more than one test
    file.absolute = true
    return
  }

  let rest: string | null = null
  if (altDown && ctrlDown && shiftDown) {
    // if all of the mods are down, make string out of other two
    if (mod === shift) rest = alt + ctrl
    else if (mod === alt) rest = ctrl + shift
    else if (mod === ctrl) rest = alt + shift
  } else if (altDown && ctrlDown) {
    // if alt and ctrl are both down. The original leaves ctrl for both.
    if (mod === alt || mod === ctrl) rest = ctrl
  } else if (altDown && shiftDown) {
    // if alt and shift are both down
    if (mod === alt) rest = shift
    else if (mod === shift) rest = alt
  } else if (ctrlDown && shiftDown) {
    // if ctrl and shift are both down
    if (mod === ctrl) rest = shift
    else if (mod === shift) rest = ctrl
  } else {
    // else only one mod, just clear everything
    rest = ''
    e.sText!.setText('')
  }
  if (rest === null) return

  setEntry(e, rest)
  setKeyDown(mod, false)
}

/** preforms the correct action when a modifier key is pressed down */
export function doKeyDown(e: _EntryData, mod: string): void {
  const { alt, ctrl, shift } = file
  if (e.text!.getTextLength() <= 1) {
    // reset text
    setEntry(e, mod)
    e.sText!.setText(mod)
    setKeyDown(mod, true)
  } else if (!e.text!.getText().endsWith('+') && file.absolute) {
    setEntry(e, mod)
    e.sText!.setText(mod)
    // try reseting all mods first
    setKeyDown(shift, false)
    setKeyDown(alt, false)
    setKeyDown(ctrl, false)

    setKeyDown(mod, true)
    file.absolute = false
  } else {
    // else only allow modifiers are present
    const { altDown, ctrlDown, shiftDown } = file
    if ((mod === shift && shiftDown) || (mod === ctrl && ctrlDown) || (mod === alt && altDown)) return

    // figure out the cases for which mod goes first: alt, then ctrl, then shift
    let text: string
    if (altDown && ctrlDown) text = alt + ctrl + mod
    else if (altDown && shiftDown) text = alt + ctrl + shift
    else if (altDown) text = alt + mod
    else if (ctrlDown && shiftDown) text = alt + ctrl + shift
    else if (ctrlDown) text = mod === alt ? mod + ctrl : ctrl + mod
    else if (shiftDown) text = mod + shift
    else return

    setEntry(e, text)
    setKeyDown(mod, true)
  }
}

/** What all changes of the category and the button for all keys begin with. */
function clearTextEntry(): void {
  setEntry(file.textEntryAssignHotkey!.winGetUserData() as _EntryData, '')
}

/** Initialize the options menu */
export function KeyboardOptionsMenuInit(layout: WindowLayout | null, userData: unknown): void {
  const windowOf = (parent: GameWindow | null, name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY(`KeyboardOptionsMenu.wnd:${name}`))

  // set keyboard focus to main parent
  file.parentKeyboardOptionsMenu = windowOf(null, 'ParentKeyboardOptionsMenu')

  // get ids for our children controls
  file.buttonBackID = NAMEKEY('KeyboardOptionsMenu.wnd:ButtonBack')
  file.comboBoxCategoryListID = NAMEKEY('KeyboardOptionsMenu.wnd:ComboBoxCategoryList')
  file.listBoxCommandListID = NAMEKEY('KeyboardOptionsMenu.wnd:ListBoxCommandList')
  file.buttonResetAllID = NAMEKEY('KeyboardOptionsMenu.wnd:ButtonResetAll')

  file.comboBoxCategoryList = windowOf(null, 'ComboBoxCategoryList')
  file.listBoxCommandList = windowOf(null, 'ListBoxCommandList')
  file.staticTextDescription = windowOf(null, 'StaticTextDescription')
  file.staticTextCurrentHotkey = windowOf(null, 'StaticTextCurrentHotkey')
  const textEntryAssignHotkey = (file.textEntryAssignHotkey = windowOf(null, 'TextEntryAssignHotkey'))

  // special text entry box that needs its own function
  textEntryAssignHotkey!.winSetInputFunc(KeyboardTextEntryInput)

  // populate category combo box
  populateCategoryBox()

  // populate command list
  fillCommandListBox(CATEGORY_CONTROL)

  // disable textEntry until specific command is chosen
  textEntryAssignHotkey!.winEnable(false)

  // clear textEntry field
  clearTextEntry()

  // set up these strings because they will be called a lot
  file.alt = fetch('KEYBOARD:Alt+')
  file.ctrl = fetch('KEYBOARD:Ctrl+')
  file.shift = fetch('KEYBOARD:Shift+')

  // show menu
  layout!.hide(false)

  // set keyboard focus to main parent
  G.TheWindowManager!.winSetFocus(file.parentKeyboardOptionsMenu)
}

/** options menu shutdown method */
export function KeyboardOptionsMenuShutdown(layout: WindowLayout | null, userData: unknown): void {
  // hide menu
  layout!.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

/** options menu update method */
export function KeyboardOptionsMenuUpdate(layout: WindowLayout | null, userData: unknown): void {}

/** Options menu input callback */
export function KeyboardOptionsMenuInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    //
    // send a simulated selected event to the parent window of the
    // back/exit button
    //
    if ((mData2 as number) & KEY_STATE_UP) {
      const buttonID = NAMEKEY('KeyboardOptionsMenu.wnd:ButtonBack')
      const button = G.TheWindowManager!.winGetWindowFromId(window, buttonID)

      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, button, buttonID)
    }

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** options menu window system callback */
export function KeyboardOptionsMenuSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true

      return MSG_HANDLED

    case GadgetGameMessage.GCM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.comboBoxCategoryListID) {
        const selected = ref(0)
        GadgetComboBoxGetSelectedPos(file.comboBoxCategoryList, selected)

        fillCommandListBox(CategoryListName[selected.value]!.value as MappableKeyCategories)

        // reset current hotkey description
        GadgetStaticTextSetText(file.staticTextDescription, fetch('GUI:NULL'))

        // reset current hotkey text
        GadgetStaticTextSetText(file.staticTextCurrentHotkey, fetch('GUI:NULL'))

        // clear textEntry field
        clearTextEntry()

        // disable textEntry until specific command is chosen
        file.textEntryAssignHotkey!.winEnable(false)
      }
      break
    }

    case GadgetGameMessage.GLM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.listBoxCommandListID) {
        const selected = ref(0)
        GadgetListBoxGetSelected(file.listBoxCommandList, selected)
        const str = GadgetListBoxGetText(file.listBoxCommandList, selected.value)
        for (let rec = G.TheMetaMap!.getFirstMetaMapRec(); rec; rec = rec.m_next) {
          if (rec.m_displayName === str) {
            // set text in description window
            GadgetStaticTextSetText(file.staticTextDescription, rec.m_description)
            // enable text entry for assigning different hotkey
            file.textEntryAssignHotkey!.winEnable(true)
            // set text in current hotkey text
            const keyName = KeyNames.find(({ name, value }) => name !== null && value === rec!.m_key)
            if (keyName) GadgetStaticTextSetText(file.staticTextCurrentHotkey, keyName.name!)
            break
          }
        }
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.buttonBackID) {
        // go back one screen
        G.TheShell!.pop()
      } else if (controlID === file.buttonResetAllID) {
        // populate category combo box
        populateCategoryBox()

        // populate command list
        fillCommandListBox(CATEGORY_CONTROL)

        // reset current hotkey text
        GadgetStaticTextSetText(file.staticTextCurrentHotkey, fetch('GUI:NULL'))

        // clear textEntry field
        clearTextEntry()

        // set all mods to false
        setKeyDown(file.alt, false)
        setKeyDown(file.ctrl, false)
        setKeyDown(file.shift, false)

        // disable text entry
        file.textEntryAssignHotkey!.winEnable(false)
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Handle input for text entry field */
export function KeyboardTextEntryInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const e = window.winGetUserData() as _EntryData
  const instData = window.winGetInstanceData()
  const TheWindowManager = G.TheWindowManager!
  const sendUpdate = (): void => { TheWindowManager.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GEM_UPDATE_TEXT, window, 0) }

  if (G.TheIMEManager && G.TheIMEManager.isAttachedTo(window) && G.TheIMEManager.isComposing()) {
    // ignore input while IME has focus
    return MSG_HANDLED
  }

  switch (msg) {
    case GameWindowMessage.GWM_IME_CHAR: {
      const ch = (mData1 as number) & 0xffff

      if (ch === VK_RETURN) {
        // Done with this edit
        TheWindowManager.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GEM_EDIT_DONE, window, 0)
        return MSG_HANDLED
      }

      if (ch) {
        // Constrain keys based on rules for entry box.
        if (e.numericalOnly) {
          if (TheWindowManager.winIsDigit(ch) === 0) return MSG_HANDLED
        } else if (e.alphaNumericalOnly) {
          if (TheWindowManager.winIsAlNum(ch) === 0) return MSG_HANDLED
        } else if (e.aSCIIOnly) {
          if (TheWindowManager.winIsAscii(ch) === 0) return MSG_HANDLED
        }

        const text = e.text!.getText()
        if (text.length <= 1) {
          setEntry(e, String.fromCharCode(ch))
        } else if (text.endsWith('+')) {
          // modifiers are persent
          e.text!.appendChar(ch)
          e.charPos++
        } else if ((file.shiftDown || file.ctrlDown || file.altDown) && !file.absolute) {
          // if any of the modifiers are down, just replace letter, but only if not the same as last char of string (removes flickering)
          if (text.charCodeAt(text.length - 1) === ch) return MSG_HANDLED
          e.text!.removeLastChar()
          e.text!.appendChar(ch)
        } else {
          // else reset textEntry
          setEntry(e, String.fromCharCode(ch))
        }
        sendUpdate()
        return MSG_HANDLED
      }
      break
    }

    case GameWindowMessage.GWM_CHAR: {
      const state = mData2 as number
      const modifier = (mod: string): boolean => {
        if (state & KEY_STATE_DOWN) doKeyDown(e, mod)
        else if (state & KEY_STATE_UP) doKeyUp(e, mod)
        else return false
        sendUpdate()
        return true
      }

      switch (mData1) {
        // modifier cases
        case KeyDefType.KEY_LCTRL:
          if (modifier(file.ctrl)) return MSG_HANDLED
          break

        case KeyDefType.KEY_RSHIFT:
        case KeyDefType.KEY_LSHIFT:
          if (modifier(file.shift)) return MSG_HANDLED
          break

        case KeyDefType.KEY_LALT:
          if (modifier(file.alt)) return MSG_HANDLED
          break

        // Don't process these keys
        case KeyDefType.KEY_ESC:
        case KeyDefType.KEY_PGUP:
        case KeyDefType.KEY_PGDN:
        case KeyDefType.KEY_HOME:
        case KeyDefType.KEY_END:
        case KeyDefType.KEY_F1:
        case KeyDefType.KEY_F2:
        case KeyDefType.KEY_F3:
        case KeyDefType.KEY_F4:
        case KeyDefType.KEY_F5:
        case KeyDefType.KEY_F6:
        case KeyDefType.KEY_F7:
        case KeyDefType.KEY_F8:
        case KeyDefType.KEY_F9:
        case KeyDefType.KEY_F10:
        case KeyDefType.KEY_F11:
        case KeyDefType.KEY_F12:
        case KeyDefType.KEY_CAPS:
          return MSG_IGNORED

        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (state & KEY_STATE_DOWN) window.winNextTab()
          break

        case KeyDefType.KEY_UP:
        case KeyDefType.KEY_LEFT:
          if (state & KEY_STATE_DOWN) window.winPrevTab()
          break

        case KeyDefType.KEY_BACKSPACE:
          setEntry(e, '')
          sendUpdate()
          setKeyDown(file.shift, false)
          setKeyDown(file.ctrl, false)
          setKeyDown(file.alt, false)
          return MSG_HANDLED

        case KeyDefType.KEY_DEL:
          // it should be noted that conCharPos can only != 0 in Jap & Kor
          if (state & KEY_STATE_DOWN && e.conCharPos === 0 && e.charPos > 0) {
            e.text!.removeLastChar()
            e.sText!.removeLastChar()
            e.charPos--
            sendUpdate()
          }
          break
      }
      break
    }

    case GameWindowMessage.GWM_LEFT_DOWN:
      instData.m_state |= WIN_STATE_HILITED
      TheWindowManager.winSetFocus(window)
      break

    case GameWindowMessage.GWM_MOUSE_ENTERING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state |= WIN_STATE_HILITED
        TheWindowManager.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, 0)
        TheWindowManager.winSetFocus(window)
      }
      break

    case GameWindowMessage.GWM_MOUSE_LEAVING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state &= ~WIN_STATE_HILITED
        TheWindowManager.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, 0)
      }
      break

    case GameWindowMessage.GWM_LEFT_DRAG:
      if (instData.getStyle() & GWS_MOUSE_TRACK) TheWindowManager.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, 0)
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
