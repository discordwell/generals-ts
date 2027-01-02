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

// Translated to TypeScript and changed: ControlBarBeacon.cpp. Methods specific to the control bar beacon display.

import { ControlBar, G, GadgetTextEntryGetText, GadgetTextEntrySetText, type GameWindow, GameWindowMessage, KeyDefType, mixin, type Object, StaticNameKey, WindowMsgHandledType } from './all.ts'

const textID = new StaticNameKey('ControlBar.wnd:EditBeaconText')
const staticTextID = new StaticNameKey('ControlBar.wnd:StaticTextBeaconLabel')
const clearButtonID = new StaticNameKey('ControlBar.wnd:ButtonClearBeaconText')

/** The beacon in the bar, and what was written on it when it came there */
let shown: { beacon: Object | null; caption: string } = { beacon: null, caption: '' }
/** What somebody has typed for it and not sent yet */
let typed: string | null = null

/** Before the bar is emptied and filled anew, as it is whenever something has been destroyed anywhere. A fault of the original: there half a message is gone then. */
export function keepBeaconText(): void {
  const manager = G.TheWindowManager!, box = manager.winGetWindowFromId(null, textID.key())
  typed = box && manager.winGetFocus() === box ? GadgetTextEntryGetText(box) : null
}

/** The functions of ControlBar that stand in ControlBarBeacon.cpp. */
export class ControlBar_Beacon {
  populateBeacon(this: ControlBar, beacon: Object | null): void {
    // set the portrait for the thing being constructed
    this.setPortraitByObject(beacon)

    const manager = G.TheWindowManager!
    const textEntryWin = manager.winGetWindowFromId(null, textID.key())
    const staticTextWin = manager.winGetWindowFromId(null, staticTextID.key())
    const buttonWin = manager.winGetWindowFromId(null, clearButtonID.key())

    const isOurs = beacon!.isLocallyControlled()
    if (textEntryWin) {
      textEntryWin.winHide(!isOurs)
      if (isOurs) {
        const caption = beacon!.getDrawable()!.getCaptionText()
        // What he has sent comes back some frames later, and he may have gone on by then.
        const goesOn = typed !== null && shown.beacon === beacon && (shown.caption === caption || (caption !== '' && typed.startsWith(caption)))
        GadgetTextEntrySetText(textEntryWin, goesOn ? typed! : caption)
        shown = { beacon, caption }
        typed = null
        manager.winSetFocus(textEntryWin)
      }
    }
    staticTextWin?.winHide(!isOurs)
    buttonWin?.winHide(!isOurs)
  }
}
mixin(ControlBar, ControlBar_Beacon)

export function BeaconWindowInput(window: GameWindow | null, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && mData1 === KeyDefType.KEY_ESC) {
    G.TheInGameUI!.deselectAllDrawables(true) // there should only be one beacon and nothing else selected
    return WindowMsgHandledType.MSG_HANDLED
  }

  return WindowMsgHandledType.MSG_IGNORED
}
