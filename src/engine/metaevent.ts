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

// Translated in part to TypeScript and changed: MetaEvent.h and MetaEvent.cpp. MetaEventTranslator can be made and lets everything through that is no key and no mouse. The rest is for whoever has a keyboard.

import {
  type CommandUsableInType, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, ICoord2D, type INI, type MappableKeyCategories, type MappableKeyModState,
  type MappableKeyTransition, MappableKeyType, SubsystemInterface, untranslated,
} from './all.ts'

export class MetaMapRec {
  m_next: MetaMapRec | null = null
  m_meta: GameMessage_Type = 0 as GameMessage_Type
  m_key: MappableKeyType = 0 as MappableKeyType
  m_transition: MappableKeyTransition = 0 as MappableKeyTransition
  m_modState: MappableKeyModState = 0 as MappableKeyModState
  m_usableIn: CommandUsableInType = 0 as CommandUsableInType
  m_category: MappableKeyCategories = 0 as MappableKeyCategories
  m_description: string = ''
  m_displayName: string = ''
  destroy(): void { return untranslated('MetaMapRec::~MetaMapRec') }
}

export class MetaEventTranslator extends GameMessageTranslator {
  m_lastKeyDown: number = 0
  m_lastModState: number = 0
  m_mouseDownPosition: (ICoord2D)[] = Array.from({ length: 3 }, () => new ICoord2D())
  m_nextUpShouldCreateDoubleClick: boolean[] = Array.from({ length: 3 }, () => false)
  constructor() {
    super()
    this.m_lastKeyDown = MappableKeyType.MK_NONE
    this.m_lastModState = 0
  }
  override destroy(): void { super.destroy() }
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    const t = msg.getType()

    if (t === GameMessage_Type.MSG_RAW_KEY_DOWN || t === GameMessage_Type.MSG_RAW_KEY_UP) return untranslated('MetaEventTranslator::translateGameMessage, keys')

    if (t > GameMessage_Type.MSG_RAW_MOUSE_BEGIN && t < GameMessage_Type.MSG_RAW_MOUSE_END) return untranslated('MetaEventTranslator::translateGameMessage, mouse')

    return GameMessageDisposition.KEEP_MESSAGE
  }
}

export class MetaMap extends SubsystemInterface {
  m_metaMaps: MetaMapRec | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  findGameMessageMetaType(name: string | null): GameMessage_Type { return untranslated('MetaMap::findGameMessageMetaType') }
  getMetaMapRec(t: GameMessage_Type): MetaMapRec | null { return untranslated('MetaMap::getMetaMapRec') }
  override destroy(): void { return untranslated('MetaMap::~MetaMap') }
  override init(): void { return untranslated('MetaMap::init') }
  override reset(): void { return untranslated('MetaMap::reset') }
  override update(): void { return untranslated('MetaMap::update') }
  static parseMetaMap(ini: INI | null): void { return untranslated('MetaMap::parseMetaMap') }
  getFirstMetaMapRec(): MetaMapRec | null { return untranslated('MetaMap::getFirstMetaMapRec') }
}
