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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/MessageStream.h. Take this line away when the file is translated.

import { Coord3D, DrawableID, GameMessageArgumentDataType, GameMessageDisposition, GameMessage_Type, ICoord2D, IRegion2D, ObjectID, SubsystemInterface, blank, untranslated } from './all.ts'

export class GameMessageArgumentType {
  integer: number = 0
  real: number = 0
  boolean: boolean = false
  objectID: ObjectID = 0 as ObjectID
  drawableID: DrawableID = 0 as DrawableID
  teamID: number = 0
  squadID: number = 0
  location: Coord3D = blank(() => new Coord3D())
  pixel: ICoord2D = blank(() => new ICoord2D())
  pixelRegion: IRegion2D = blank(() => new IRegion2D())
  timestamp: number = 0
  wChar: number = 0
}

export class GameMessageArgument {
  m_next: GameMessageArgument | null = null
  m_data: GameMessageArgumentType = blank(() => new GameMessageArgumentType())
  m_type: GameMessageArgumentDataType = 0 as GameMessageArgumentDataType
  destroy(): void { return untranslated('GameMessageArgument::~GameMessageArgument') }
}

export class GameMessage {
  m_next: GameMessage | null = null
  m_prev: GameMessage | null = null
  m_list: GameMessageList | null = null
  m_type: GameMessage_Type = 0 as GameMessage_Type
  m_playerIndex: number = 0
  m_argCount: number = 0
  m_argList: GameMessageArgument | null = null
  m_argTail: GameMessageArgument | null = null
  constructor(type: GameMessage_Type) { untranslated('GameMessage::GameMessage') }
  destroy(): void { return untranslated('GameMessage::~GameMessage') }
  next(): GameMessage | null { return untranslated('GameMessage::next') }
  prev(): GameMessage | null { return untranslated('GameMessage::prev') }
  getType(): GameMessage_Type { return untranslated('GameMessage::getType') }
  getArgumentCount(): number { return untranslated('GameMessage::getArgumentCount') }
  getCommandAsAsciiString(): string { return untranslated('GameMessage::getCommandAsAsciiString') }
  static getCommandTypeAsAsciiString(t: GameMessage_Type): string { return untranslated('GameMessage::getCommandTypeAsAsciiString') }
  getPlayerIndex(): number { return untranslated('GameMessage::getPlayerIndex') }
  appendIntegerArgument(arg: number): void { return untranslated('GameMessage::appendIntegerArgument') }
  appendRealArgument(arg: number): void { return untranslated('GameMessage::appendRealArgument') }
  appendBooleanArgument(arg: boolean): void { return untranslated('GameMessage::appendBooleanArgument') }
  appendDrawableIDArgument(arg: DrawableID): void { return untranslated('GameMessage::appendDrawableIDArgument') }
  appendObjectIDArgument(arg: ObjectID): void { return untranslated('GameMessage::appendObjectIDArgument') }
  appendTeamIDArgument(arg: number): void { return untranslated('GameMessage::appendTeamIDArgument') }
  appendLocationArgument(arg: Coord3D): void { return untranslated('GameMessage::appendLocationArgument') }
  appendPixelArgument(arg: ICoord2D): void { return untranslated('GameMessage::appendPixelArgument') }
  appendPixelRegionArgument(arg: IRegion2D): void { return untranslated('GameMessage::appendPixelRegionArgument') }
  appendWideCharArgument(arg: number): void { return untranslated('GameMessage::appendWideCharArgument') }
  appendTimestampArgument(arg: number): void { return untranslated('GameMessage::appendTimestampArgument') }
  getArgument(argIndex: number): GameMessageArgumentType | null { return untranslated('GameMessage::getArgument') }
  getArgumentDataType(argIndex: number): GameMessageArgumentDataType { return untranslated('GameMessage::getArgumentDataType') }
  friend_setNext(m: GameMessage | null): void { return untranslated('GameMessage::friend_setNext') }
  friend_setPrev(m: GameMessage | null): void { return untranslated('GameMessage::friend_setPrev') }
  friend_setList(m: GameMessageList | null): void { return untranslated('GameMessage::friend_setList') }
  friend_setPlayerIndex(i: number): void { return untranslated('GameMessage::friend_setPlayerIndex') }
  allocArg(): GameMessageArgument | null { return untranslated('GameMessage::allocArg') }
}

export class GameMessageList extends SubsystemInterface {
  m_firstMessage: GameMessage | null = null
  m_lastMessage: GameMessage | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameMessageList::~GameMessageList') }
  override init(): void { return untranslated('GameMessageList::init') }
  override reset(): void { return untranslated('GameMessageList::reset') }
  override update(): void { return untranslated('GameMessageList::update') }
  getFirstMessage(): GameMessage | null { return untranslated('GameMessageList::getFirstMessage') }
  appendMessage(msg: GameMessage | null): void { return untranslated('GameMessageList::appendMessage') }
  insertMessage(msg: GameMessage | null, messageToInsertAfter: GameMessage | null): void { return untranslated('GameMessageList::insertMessage') }
  removeMessage(msg: GameMessage | null): void { return untranslated('GameMessageList::removeMessage') }
  containsMessageOfType(type: GameMessage_Type): boolean { return untranslated('GameMessageList::containsMessageOfType') }
}

export class GameMessageTranslator {
  translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('GameMessageTranslator::translateGameMessage = 0') }
  destroy(): void { return untranslated('GameMessageTranslator::~GameMessageTranslator') }
}

export class MessageStream extends GameMessageList {
  m_firstTranslator: MessageStream_TranslatorData | null = null
  m_lastTranslator: MessageStream_TranslatorData | null = null
  m_nextTranslatorID: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameMessageList>));  }
  override destroy(): void { return untranslated('MessageStream::~MessageStream') }
  override init(): void { return untranslated('MessageStream::init') }
  override reset(): void { return untranslated('MessageStream::reset') }
  override update(): void { return untranslated('MessageStream::update') }
  appendMessage_GameMessage_Type(type: GameMessage_Type): GameMessage | null { return untranslated('MessageStream::appendMessage(GameMessage::Type)') }
  insertMessage_GameMessage_Type_GameMessage(type: GameMessage_Type, messageToInsertAfter: GameMessage | null): GameMessage | null { return untranslated('MessageStream::insertMessage(GameMessage::Type, GameMessage *)') }
  propagateMessages(): void { return untranslated('MessageStream::propagateMessages') }
  attachTranslator(translator: GameMessageTranslator | null, priority: number): number { return untranslated('MessageStream::attachTranslator') }
  findTranslator(id: number): GameMessageTranslator | null { return untranslated('MessageStream::findTranslator') }
  removeTranslator(arg0: number): void { return untranslated('MessageStream::removeTranslator') }
}

export class MessageStream_TranslatorData {
  m_next: MessageStream_TranslatorData | null = null
  m_prev: MessageStream_TranslatorData | null = null
  m_id: number = 0
  m_translator: GameMessageTranslator | null = null
  m_priority: number = 0
  constructor() {  }
  destroy(): void { return untranslated('MessageStream::TranslatorData::~TranslatorData') }
}

export class CommandList extends GameMessageList {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameMessageList>));  }
  override destroy(): void { return untranslated('CommandList::~CommandList') }
  override init(): void { return untranslated('CommandList::init') }
  override reset(): void { return untranslated('CommandList::reset') }
  override update(): void { return untranslated('CommandList::update') }
  appendMessageList(list: GameMessage | null): void { return untranslated('CommandList::appendMessageList') }
  destroyAllMessages(): void { return untranslated('CommandList::destroyAllMessages') }
}

export function buildRegion(anchor: ICoord2D | null, dest: ICoord2D | null, region: IRegion2D | null): void { return untranslated('buildRegion') }
