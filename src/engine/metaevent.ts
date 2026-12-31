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

// Translated to TypeScript and changed: MetaEvent.h and MetaEvent.cpp.
//
// Left out: findGameMessageNameByType, which only comments name. Of generateMetaMap of the reference, which adds keys that the original does not have, only fast forward is here.

import {
  CategoryListName, CommandUsableInType, type FieldParse, G, type GameMessage, GameMessageDisposition, GameMessageMetaTypeNames, GameMessageTranslator, GameMessage_Type, ICoord2D, INI, IRegion2D,
  KEY_STATE_ALT, KEY_STATE_AUTOREPEAT, KEY_STATE_CONTROL, KEY_STATE_DOWN, KEY_STATE_SHIFT, KEY_STATE_UP, KeyNames, MappableKeyCategories, MappableKeyModState, MappableKeyTransition, MappableKeyType,
  MetaEventTranslator_NUM_MOUSE_BUTTONS as NUM_MOUSE_BUTTONS, ModifierNames, SubsystemInterface, TheCommandUsableInNames, TransitionNames, buildRegion, stricmp, theTypeTable,
} from './all.ts'

export class MetaMapRec {
  m_next: MetaMapRec | null = null
  /** the meta-event to emit */
  m_meta: GameMessage_Type = 0 as GameMessage_Type
  /** the key we want */
  m_key: MappableKeyType = 0 as MappableKeyType
  /** the state of the key */
  m_transition: MappableKeyTransition = 0 as MappableKeyTransition
  /** the required state of the ctrl-alt-shift keys */
  m_modState: MappableKeyModState = 0 as MappableKeyModState
  /** the allowed place the command can be used in: any of the flags */
  m_usableIn: number = 0
  m_category: MappableKeyCategories = 0 as MappableKeyCategories
  m_description: string = ''
  m_displayName: string = ''
}

const TheMetaMapFieldParseTable: readonly FieldParse<MetaMapRec>[] = [
  ['Key', INI.parseLookupList, KeyNames, 'm_key'],
  ['Transition', INI.parseLookupList, TransitionNames, 'm_transition'],
  ['Modifiers', INI.parseLookupList, ModifierNames, 'm_modState'],
  ['UseableIn', INI.parseBitString32, TheCommandUsableInNames, 'm_usableIn'],
  ['Category', INI.parseLookupList, CategoryListName, 'm_category'],
  ['Description', INI.parseAndTranslateLabel, null, 'm_description'],
  ['DisplayName', INI.parseAndTranslateLabel, null, 'm_displayName'],
  [null, null, null, 0], // keep this last
]

const pixelRegion = new IRegion2D()

export class MetaEventTranslator extends GameMessageTranslator {
  /** really a MappableKeyModState */
  declare m_lastModState: number
  m_mouseDownPosition: ICoord2D[] = Array.from({ length: NUM_MOUSE_BUTTONS }, () => new ICoord2D())
  m_nextUpShouldCreateDoubleClick: boolean[] = Array.from({ length: NUM_MOUSE_BUTTONS }, () => false)

  constructor() {
    super()
    this.m_lastModState = 0
  }

  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    const t = msg.getType()

    if (t === GameMessage_Type.MSG_RAW_KEY_DOWN || t === GameMessage_Type.MSG_RAW_KEY_UP) {
      const key = msg.getArgument(0).integer
      const keyState = msg.getArgument(1).integer

      // for our purposes here, we don't care to distinguish between right and left keys,
      // so just fudge a little to simplify things.
      let newModState = 0

      if (keyState & KEY_STATE_CONTROL) newModState |= MappableKeyModState.CTRL

      if (keyState & KEY_STATE_SHIFT) newModState |= MappableKeyModState.SHIFT

      if (keyState & KEY_STATE_ALT) newModState |= MappableKeyModState.ALT

      for (let map = G.TheMetaMap!.getFirstMetaMapRec(); map; map = map.m_next) {
        //
        // if this command is *only* usable in the game, we will ignore it if the game client
        // has not yet incremented to frame 1 (keeps us from doing in-game commands during
        // a map load, which throws the input system into wack because there isn't a
        // client frame for the input event, and in the case of a command that pauses the
        // game, like the quit menu, the client frame will never get beyond 0 and we
        // lose the ability to process any input
        //
        if (map.m_usableIn === CommandUsableInType.COMMANDUSABLE_GAME && G.TheGameClient!.getFrame() < 1) continue

        // if the shell is active, and this command is not usable in shell, continue
        if (G.TheShell && G.TheShell.isShellActive() && !(map.m_usableIn & CommandUsableInType.COMMANDUSABLE_SHELL)) continue

        // if the shell is not active and this command is not usable in the game, continue
        if (G.TheShell && !G.TheShell.isShellActive() && !(map.m_usableIn & CommandUsableInType.COMMANDUSABLE_GAME)) continue

        // check for the special case of mods-only-changed.
        if (
          map.m_key === MappableKeyType.MK_NONE &&
          newModState !== this.m_lastModState &&
          ((map.m_transition === MappableKeyTransition.UP && map.m_modState === this.m_lastModState) ||
            (map.m_transition === MappableKeyTransition.DOWN && map.m_modState === newModState))
        ) {
          G.TheMessageStream!.appendMessage_GameMessage_Type(map.m_meta)
          disp = GameMessageDisposition.DESTROY_MESSAGE
          break
        }

        // ok, now check for "normal" key transitions.
        if (
          map.m_key === key &&
          map.m_modState === newModState &&
          ((map.m_transition === MappableKeyTransition.UP && keyState & KEY_STATE_UP) || (map.m_transition === MappableKeyTransition.DOWN && keyState & KEY_STATE_DOWN))
        ) {
          if (keyState & KEY_STATE_AUTOREPEAT) {
            // if it's an autorepeat of a "known" key, don't generate the meta-event,
            // but DO eat the keystroke so no one else can mess with it
          } else {
            // THIS IS A GREASY HACK... MESSAGE SHOULD BE HANDLED IN A TRANSLATOR, BUT DURING CINEMATICS THE TRANSLATOR IS DISABLED
            if (map.m_meta === GameMessage_Type.MSG_META_TOGGLE_FAST_FORWARD_REPLAY) {
              const TheWritableGlobalData = G.TheWritableGlobalData
              if (TheWritableGlobalData && G.TheGameLogic!.isInReplayGame()) {
                TheWritableGlobalData.m_TiVOFastMode = !TheWritableGlobalData.m_TiVOFastMode

                const fetch = (label: string, text: string): string => G.TheGameText!.fetchOrSubstitute(label, text)
                if (G.TheInGameUI) G.TheInGameUI.message(TheWritableGlobalData.m_TiVOFastMode ? fetch('GUI:FF_ON', 'Fast Forward is on') : fetch('GUI:FF_OFF', 'Fast Forward is off'))
              }
              disp = GameMessageDisposition.KEEP_MESSAGE // cause for goodness sake, this key gets used a lot by non-replay hotkeys
              break
            }

            G.TheMessageStream!.appendMessage_GameMessage_Type(map.m_meta)
          }
          disp = GameMessageDisposition.DESTROY_MESSAGE
          break
        }
      }

      this.m_lastModState = newModState
    }

    if (t > GameMessage_Type.MSG_RAW_MOUSE_BEGIN && t < GameMessage_Type.MSG_RAW_MOUSE_END) {
      let index = 0
      switch (t) {
        case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN:
        case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN:
        case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN: {
          // Fill out which the current mouse down position
          if (t === GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN) index = 1
          else if (t === GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN) index = 2
          // else index == 0
          this.m_mouseDownPosition[index]!.set(msg.getArgument(0).pixel)
          this.m_nextUpShouldCreateDoubleClick[index] = false

          break
        }

        case GameMessage_Type.MSG_RAW_MOUSE_LEFT_DOUBLE_CLICK:
        case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DOUBLE_CLICK:
        case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DOUBLE_CLICK: {
          if (t === GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DOUBLE_CLICK) index = 1
          else if (t === GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DOUBLE_CLICK) index = 2
          // else index == 0

          this.m_nextUpShouldCreateDoubleClick[index] = true
          break
        }

        case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP:
        case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP:
        case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP: {
          const location = msg.getArgument(0).pixel

          // Fill out which the current mouse down position
          if (t === GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP) index = 1
          else if (t === GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP) index = 2
          // else index == 0

          let newMessage: GameMessage
          if (t === GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP) {
            if (this.m_nextUpShouldCreateDoubleClick[index]) newMessage = G.TheMessageStream!.insertMessage_GameMessage_Type_GameMessage(GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK, msg)
            else newMessage = G.TheMessageStream!.insertMessage_GameMessage_Type_GameMessage(GameMessage_Type.MSG_MOUSE_LEFT_CLICK, msg)
          } else if (t === GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP) {
            if (this.m_nextUpShouldCreateDoubleClick[index]) newMessage = G.TheMessageStream!.insertMessage_GameMessage_Type_GameMessage(GameMessage_Type.MSG_MOUSE_MIDDLE_DOUBLE_CLICK, msg)
            else newMessage = G.TheMessageStream!.insertMessage_GameMessage_Type_GameMessage(GameMessage_Type.MSG_MOUSE_MIDDLE_CLICK, msg)
          } else {
            if (this.m_nextUpShouldCreateDoubleClick[index]) newMessage = G.TheMessageStream!.insertMessage_GameMessage_Type_GameMessage(GameMessage_Type.MSG_MOUSE_RIGHT_DOUBLE_CLICK, msg)
            else newMessage = G.TheMessageStream!.insertMessage_GameMessage_Type_GameMessage(GameMessage_Type.MSG_MOUSE_RIGHT_CLICK, msg)
          }
          this.m_nextUpShouldCreateDoubleClick[index] = false

          buildRegion(this.m_mouseDownPosition[index]!, location, pixelRegion)
          if (
            Math.abs((pixelRegion.hi.x - pixelRegion.lo.x) | 0) < G.TheMouse!.m_dragTolerance &&
            Math.abs((pixelRegion.hi.y - pixelRegion.lo.y) | 0) < G.TheMouse!.m_dragTolerance
          ) {
            pixelRegion.hi.x = pixelRegion.lo.x
            pixelRegion.hi.y = pixelRegion.lo.y
          }

          newMessage.appendPixelRegionArgument(pixelRegion)

          // append the modifier keys to the message.
          newMessage.appendIntegerArgument(msg.getArgument(1).integer)
          break
        }
      }
    }

    return disp
  }
}

export class MetaMap extends SubsystemInterface {
  m_metaMaps: MetaMapRec | null = null

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  findGameMessageMetaType(name: string): GameMessage_Type {
    for (const metaNames of GameMessageMetaTypeNames) if (metaNames.name !== null && stricmp(metaNames.name, name) === 0) return metaNames.value

    return GameMessage_Type.MSG_INVALID
  }

  /** Is the key held down that this message belongs to? */
  isKeyDown(t: GameMessage_Type): boolean {
    let map = this.m_metaMaps
    while (map && map.m_meta !== t) map = map.m_next
    return map !== null && G.TheKeyboard!.getKeyStateBit(map.m_key, KEY_STATE_DOWN)
  }

  getMetaMapRec(t: GameMessage_Type): MetaMapRec {
    for (let map = this.m_metaMaps; map; map = map.m_next) if (map.m_meta === t) return map

    // not found.. create a new one.
    const m = new MetaMapRec()
    m.m_meta = t
    m.m_key = MappableKeyType.MK_NONE
    m.m_transition = MappableKeyTransition.DOWN
    m.m_modState = MappableKeyModState.NONE
    m.m_usableIn = CommandUsableInType.COMMANDUSABLE_NONE
    m.m_category = MappableKeyCategories.CATEGORY_MISC
    m.m_description = ''
    m.m_displayName = ''
    m.m_next = this.m_metaMaps
    this.m_metaMaps = m

    return m
  }

  static parseMetaMap(ini: INI): void {
    // read and ignore the meta-map name
    const c = ini.getNextToken()

    const t = G.TheMetaMap!.findGameMessageMetaType(c)
    if (t === GameMessage_Type.MSG_INVALID) throw new Error(`INI_INVALID_DATA: MetaTypeName ${c} not found`)

    const map = G.TheMetaMap!.getMetaMapRec(t)

    ini.initFromINI(map, TheMetaMapFieldParseTable)
  }

  /** Generals can play a recording fast, but its CommandMap.ini has no key for it. */
  generateMetaMap(): void {
    const map = this.getMetaMapRec(GameMessage_Type.MSG_META_TOGGLE_FAST_FORWARD_REPLAY)
    if (map.m_key !== MappableKeyType.MK_NONE) return
    map.m_key = MappableKeyType.MK_F
    map.m_transition = MappableKeyTransition.DOWN
    map.m_modState = MappableKeyModState.NONE
    map.m_usableIn = CommandUsableInType.COMMANDUSABLE_GAME
  }

  getFirstMetaMapRec(): MetaMapRec | null { return this.m_metaMaps }
}

/** INI::parseMetaMapDefinition */
export function parseMetaMapDefinition(ini: INI): void {
  MetaMap.parseMetaMap(ini)
}

theTypeTable.CommandMap = parseMetaMapDefinition
