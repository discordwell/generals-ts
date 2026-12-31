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

// Translated to TypeScript and changed: MessageStream.cpp, MessageStream.h.
//
// Left out: isInvalidDebugCommand, which only a debug build has, and isRedundantNetworkMessage of the reference, which takes messages out that Electronic Arts' code sends.

import { Coord3D, type DrawableID, G, GameMessageArgumentDataType, GameMessageDisposition, GameMessage_Type, ICoord2D, IRegion2D, type ObjectID, SubsystemInterface } from './all.ts'

/** A union, and read as one: a location as an ID, a region as its first corner, a flag as a number. What it takes and gives is a copy. */
export class GameMessageArgumentType {
  readonly ints = new Int32Array(4)
  readonly reals = new Float32Array(this.ints.buffer)

  get integer(): number { return this.ints[0]! }
  set integer(value: number) { this.ints[0] = value }
  get real(): number { return this.reals[0]! }
  set real(value: number) { this.reals[0] = value }
  get boolean(): boolean { return (this.ints[0]! & 0xff) !== 0 }
  set boolean(value: boolean) { this.ints[0] = (this.ints[0]! & ~0xff) | (value ? 1 : 0) }
  get objectID(): ObjectID { return this.ints[0]! }
  set objectID(value: ObjectID) { this.ints[0] = value }
  get drawableID(): DrawableID { return this.ints[0]! }
  set drawableID(value: DrawableID) { this.ints[0] = value }
  get teamID(): number { return this.ints[0]! >>> 0 }
  set teamID(value: number) { this.ints[0] = value }
  get squadID(): number { return this.ints[0]! >>> 0 }
  set squadID(value: number) { this.ints[0] = value }
  get location(): Coord3D { return new Coord3D(this.reals[0], this.reals[1], this.reals[2]) }
  set location(value: Coord3D) {
    this.reals[0] = value.x
    this.reals[1] = value.y
    this.reals[2] = value.z
  }
  get pixel(): ICoord2D { return new ICoord2D(this.ints[0], this.ints[1]) }
  set pixel(value: ICoord2D) {
    this.ints[0] = value.x
    this.ints[1] = value.y
  }
  get pixelRegion(): IRegion2D {
    const region = new IRegion2D()
    region.lo.x = this.ints[0]!
    region.lo.y = this.ints[1]!
    region.hi.x = this.ints[2]!
    region.hi.y = this.ints[3]!
    return region
  }
  set pixelRegion(value: IRegion2D) {
    this.ints[0] = value.lo.x
    this.ints[1] = value.lo.y
    this.ints[2] = value.hi.x
    this.ints[3] = value.hi.y
  }
  get timestamp(): number { return this.ints[0]! >>> 0 }
  set timestamp(value: number) { this.ints[0] = value }
  get wChar(): number { return this.ints[0]! & 0xffff }
  set wChar(value: number) { this.ints[0] = (this.ints[0]! & ~0xffff) | (value & 0xffff) }
}

export class GameMessageArgument {
  m_next: GameMessageArgument | null = null
  readonly m_data = new GameMessageArgumentType()
  m_type: GameMessageArgumentDataType = GameMessageArgumentDataType.ARGUMENTDATATYPE_INTEGER
  destroy(): void {}
}

/** What getArgument gives for an argument that is not there. */
const junk = new GameMessageArgumentType()

/** The C++ has no CHECK_IF for these. */
const commandsWithoutName = ['MSG_IMPOSSIBLE_ATTACK_HINT', 'MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION_HINT', 'MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION', 'MSG_BEGIN_DEBUG_NETWORK_MESSAGES', 'MSG_COUNT']

export class GameMessage {
  m_next: GameMessage | null = null
  m_prev: GameMessage | null = null
  m_list: GameMessageList | null = null
  m_type: GameMessage_Type
  m_playerIndex: number
  /** An UnsignedByte: the 256th argument makes it 0. */
  m_argCount: number = 0
  m_argList: GameMessageArgument | null = null
  m_argTail: GameMessageArgument | null = null

  constructor(type: GameMessage_Type) {
    this.m_playerIndex = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    this.m_type = type
  }

  destroy(): void {
    // free all arguments
    let nextArg: GameMessageArgument | null
    for (let arg = this.m_argList; arg; arg = nextArg) {
      nextArg = arg.m_next
      arg.destroy()
    }

    // detach message from list
    if (this.m_list) this.m_list.removeMessage(this)
  }

  next(): GameMessage | null { return this.m_next }
  prev(): GameMessage | null { return this.m_prev }
  getType(): GameMessage_Type { return this.m_type }
  getArgumentCount(): number { return this.m_argCount }
  getPlayerIndex(): number { return this.m_playerIndex }
  friend_setNext(m: GameMessage | null): void { this.m_next = m }
  friend_setPrev(m: GameMessage | null): void { this.m_prev = m }
  friend_setList(m: GameMessageList | null): void { this.m_list = m }
  friend_setPlayerIndex(i: number): void { this.m_playerIndex = i }

  getArgument(argIndex: number): GameMessageArgumentType {
    let i = 0
    for (let a = this.m_argList; a; a = a.m_next, i++) if (i === argIndex) return a.m_data
    return junk
  }

  getArgumentDataType(argIndex: number): GameMessageArgumentDataType {
    if (argIndex >= this.m_argCount) return GameMessageArgumentDataType.ARGUMENTDATATYPE_UNKNOWN
    let i = 0
    let a = this.m_argList
    for (; a && i < argIndex; a = a.m_next, ++i);
    if (a !== null) return a.m_type
    return GameMessageArgumentDataType.ARGUMENTDATATYPE_UNKNOWN
  }

  /** Allocate a new argument, add it to the argument list, and increment the total arg count. */
  allocArg(): GameMessageArgument {
    const arg = new GameMessageArgument()

    // add to end of argument list
    if (this.m_argTail) this.m_argTail.m_next = arg
    else {
      this.m_argList = arg
      this.m_argTail = arg
    }

    arg.m_next = null
    this.m_argTail = arg

    this.m_argCount = (this.m_argCount + 1) & 0xff

    return arg
  }

  appendIntegerArgument(arg: number): void {
    const a = this.allocArg()
    a.m_data.integer = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_INTEGER
  }

  appendRealArgument(arg: number): void {
    const a = this.allocArg()
    a.m_data.real = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_REAL
  }

  appendBooleanArgument(arg: boolean): void {
    const a = this.allocArg()
    a.m_data.boolean = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_BOOLEAN
  }

  appendObjectIDArgument(arg: ObjectID): void {
    const a = this.allocArg()
    a.m_data.objectID = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_OBJECTID
  }

  appendDrawableIDArgument(arg: DrawableID): void {
    const a = this.allocArg()
    a.m_data.drawableID = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_DRAWABLEID
  }

  appendTeamIDArgument(arg: number): void {
    const a = this.allocArg()
    a.m_data.teamID = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_TEAMID
  }

  appendLocationArgument(arg: Coord3D): void {
    const a = this.allocArg()
    a.m_data.location = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_LOCATION
  }

  appendPixelArgument(arg: ICoord2D): void {
    const a = this.allocArg()
    a.m_data.pixel = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_PIXEL
  }

  appendPixelRegionArgument(arg: IRegion2D): void {
    const a = this.allocArg()
    a.m_data.pixelRegion = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_PIXELREGION
  }

  appendTimestampArgument(arg: number): void {
    const a = this.allocArg()
    a.m_data.timestamp = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_TIMESTAMP
  }

  appendWideCharArgument(arg: number): void {
    const a = this.allocArg()
    a.m_data.wChar = arg
    a.m_type = GameMessageArgumentDataType.ARGUMENTDATATYPE_WIDECHAR
  }

  getCommandAsAsciiString(): string { return GameMessage.getCommandTypeAsAsciiString(this.m_type) }

  static getCommandTypeAsAsciiString(t: GameMessage_Type): string {
    for (const [name, type] of Object.entries(GameMessage_Type)) if (t === type && !commandsWithoutName.includes(name)) return name
    return t >= GameMessage_Type.MSG_COUNT ? 'Invalid command' : 'UnknownMessage'
  }
}

/** The manipulation of lists of GameMessages. Both MessageStream and CommandList derive from this class. */
export class GameMessageList extends SubsystemInterface {
  m_firstMessage: GameMessage | null = null
  m_lastMessage: GameMessage | null = null

  override destroy(): void {
    // destroy all messages currently on the list
    let nextMsg: GameMessage | null
    for (let msg = this.m_firstMessage; msg; msg = nextMsg) {
      nextMsg = msg.next()
      // set list ptr to null to avoid it trying to remove itself from the list
      // that we are in the process of nuking...
      msg.friend_setList(null)
      msg.destroy()
    }
    super.destroy()
  }

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  getFirstMessage(): GameMessage | null { return this.m_firstMessage }

  /** Append message to end of message list. */
  appendMessage(msg: GameMessage): void {
    msg.friend_setNext(null)

    if (this.m_lastMessage) {
      this.m_lastMessage.friend_setNext(msg)
      msg.friend_setPrev(this.m_lastMessage)
      this.m_lastMessage = msg
    } else {
      // first message
      this.m_firstMessage = msg
      this.m_lastMessage = msg
      msg.friend_setPrev(null)
    }

    // note containment within message itself
    msg.friend_setList(this)
  }

  insertMessage(msg: GameMessage, messageToInsertAfter: GameMessage): void {
    // First, set msg's next to be messageToInsertAfter's next.
    msg.friend_setNext(messageToInsertAfter.next())

    // Next, set msg's prev to be messageToInsertAfter
    msg.friend_setPrev(messageToInsertAfter)

    // Now update the next message's prev to be msg
    if (msg.next()) msg.next()!.friend_setPrev(msg)
    // if the friend wasn't there, then messageToInsertAfter is the last message. Update it to be msg.
    else this.m_lastMessage = msg

    // Finally, update the messageToInsertAfter's next to be msg
    messageToInsertAfter.friend_setNext(msg)

    // note containment within the message itself
    msg.friend_setList(this)
  }

  removeMessage(msg: GameMessage): void {
    if (msg.next()) msg.next()!.friend_setPrev(msg.prev())
    else this.m_lastMessage = msg.prev()

    if (msg.prev()) msg.prev()!.friend_setNext(msg.next())
    else this.m_firstMessage = msg.next()

    msg.friend_setList(null)
  }

  /** Return whether or not a message of the given type is in the message list. */
  containsMessageOfType(type: GameMessage_Type): boolean {
    let msg = this.getFirstMessage()
    while (msg) {
      if (msg.getType() === type) return true
      msg = msg.next()
    }
    return false
  }
}

export abstract class GameMessageTranslator {
  abstract translateGameMessage(msg: GameMessage): GameMessageDisposition
  destroy(): void {}
}

export class MessageStream_TranslatorData {
  m_next: MessageStream_TranslatorData | null = null
  m_prev: MessageStream_TranslatorData | null = null
  m_id: number = 0
  m_translator: GameMessageTranslator | null = null
  m_priority: number = 0
  destroy(): void { this.m_translator?.destroy() }
}

/** An ordered list of messages which can have one or more prioritized message handler functions ("translators") attached to it. */
export class MessageStream extends GameMessageList {
  m_firstTranslator: MessageStream_TranslatorData | null = null
  m_lastTranslator: MessageStream_TranslatorData | null = null
  m_nextTranslatorID: number = 1

  override destroy(): void {
    // destroy all translators
    let nextTrans: MessageStream_TranslatorData | null
    for (let trans = this.m_firstTranslator; trans; trans = nextTrans) {
      nextTrans = trans.m_next
      trans.destroy()
    }
    super.destroy()
  }

  override init(): void { super.init() }
  override reset(): void { super.reset() }
  override update(): void { super.update() }

  /** From the reference: whoever puts input into the stream asks first, since a message needs a local player. */
  isReadyForMessages(): boolean { return G.ThePlayerList !== null }

  /**
   * Create a new message of the given message type and append it
   * to this message stream.  Return the message such that any data
   * associated with this message can be attached to it.
   */
  appendMessage_GameMessage_Type(type: GameMessage_Type): GameMessage {
    const msg = new GameMessage(type)
    super.appendMessage(msg)
    return msg
  }

  insertMessage_GameMessage_Type_GameMessage(type: GameMessage_Type, messageToInsertAfter: GameMessage): GameMessage {
    const msg = new GameMessage(type)
    super.insertMessage(msg, messageToInsertAfter)
    return msg
  }

  /**
   * Attach the given Translator to the message stream, and return a
   * unique TranslatorID identifying it.
   * Translators are placed on a list, sorted by priority order.  If two
   * Translators share a priority, they are kept in the same order they
   * were attached.
   */
  attachTranslator(translator: GameMessageTranslator | null, priority: number): number {
    const newSS = new MessageStream_TranslatorData()

    newSS.m_translator = translator
    newSS.m_priority = priority
    newSS.m_id = this.m_nextTranslatorID++

    if (this.m_firstTranslator === null) {
      // first Translator to be attached
      newSS.m_prev = null
      newSS.m_next = null
      this.m_firstTranslator = newSS
      this.m_lastTranslator = newSS
      return newSS.m_id
    }

    // search the Translator list for our priority location
    let ss: MessageStream_TranslatorData | null
    for (ss = this.m_firstTranslator; ss; ss = ss.m_next) if (ss.m_priority > newSS.m_priority) break

    if (ss) {
      // insert new Translator just BEFORE this one,
      // therefore, m_lastTranslator cannot be affected
      if (ss.m_prev) {
        ss.m_prev.m_next = newSS
        newSS.m_prev = ss.m_prev
        newSS.m_next = ss
        ss.m_prev = newSS
      } else {
        // insert at head of list
        newSS.m_prev = null
        newSS.m_next = this.m_firstTranslator
        this.m_firstTranslator.m_prev = newSS
        this.m_firstTranslator = newSS
      }
    } else {
      // append Translator to end of list
      this.m_lastTranslator!.m_next = newSS
      newSS.m_prev = this.m_lastTranslator
      newSS.m_next = null
      this.m_lastTranslator = newSS
    }

    return newSS.m_id
  }

  findTranslator(id: number): GameMessageTranslator | null {
    for (let translatorData = this.m_firstTranslator; translatorData; translatorData = translatorData.m_next) {
      if (translatorData.m_id === id) return translatorData.m_translator
    }
    return null
  }

  removeTranslator(id: number): void {
    for (let ss = this.m_firstTranslator; ss; ss = ss.m_next) {
      if (ss.m_id === id) {
        // found the translator - remove it
        if (ss.m_prev) ss.m_prev.m_next = ss.m_next
        else this.m_firstTranslator = ss.m_next

        if (ss.m_next) ss.m_next.m_prev = ss.m_prev
        else this.m_lastTranslator = ss.m_prev

        // delete the translator data
        ss.destroy()

        break
      }
    }
  }

  /**
   * Propagate messages thru attached Translators, invoking each Translator's
   * callback for each message in the stream.
   * Once all Translators have evaluated the message stream, all messages
   * in the stream are destroyed.
   */
  propagateMessages(): void {
    let next: GameMessage | null

    // process each Translator
    for (let ss = this.m_firstTranslator; ss; ss = ss.m_next) {
      for (let msg = this.m_firstMessage; msg; msg = next) {
        if (ss.m_translator) {
          const disp = ss.m_translator.translateGameMessage(msg)
          next = msg.next()
          if (disp === GameMessageDisposition.DESTROY_MESSAGE) msg.destroy()
        } else {
          next = msg.next()
        }
      }
    }

    // transfer all messages that reached the end of the stream to TheCommandList
    G.TheCommandList!.appendMessageList(this.m_firstMessage)

    // clear the stream
    this.m_firstMessage = null
    this.m_lastMessage = null
  }
}

/**
 * The CommandList is the final set of messages that have made their way through
 * all of the Translators of the MessageStream, and reached the end.
 * This set of commands will be executed by the GameLogic on its next iteration.
 */
export class CommandList extends GameMessageList {
  override destroy(): void {
    this.destroyAllMessages()
    super.destroy()
  }

  override init(): void { super.init() }

  /** Destroy all messages on the list, and reset list to empty. */
  override reset(): void {
    super.reset()

    // destroy all messages
    this.destroyAllMessages()
  }

  override update(): void { super.update() }

  destroyAllMessages(): void {
    let next: GameMessage | null
    for (let msg = this.m_firstMessage; msg; msg = next) {
      next = msg.next()
      msg.destroy()
    }

    this.m_firstMessage = null
    this.m_lastMessage = null
  }

  /**
   * Adds messages to the end of TheCommandList.
   * Primarily used by TheMessageStream to put the final messages that reach the end of the
   * stream on TheCommandList. Since TheGameClient will update faster than TheNetwork
   * and TheGameLogic, messages will accumulate on this list.
   */
  appendMessageList(list: GameMessage | null): void {
    let next: GameMessage | null
    for (let msg = list; msg; msg = next) {
      next = msg.next()
      this.appendMessage(msg)
    }
  }
}

/**
 * Given an "anchor" point and the current mouse position (dest),
 * construct a valid 2D bounding region.
 */
export function buildRegion(anchor: ICoord2D, dest: ICoord2D, region: IRegion2D): void {
  // build rectangular region defined by the drag selection
  if (anchor.x < dest.x) {
    region.lo.x = anchor.x
    region.hi.x = dest.x
  } else {
    region.lo.x = dest.x
    region.hi.x = anchor.x
  }

  if (anchor.y < dest.y) {
    region.lo.y = anchor.y
    region.hi.y = dest.y
  } else {
    region.lo.y = dest.y
    region.hi.y = anchor.y
  }
}
