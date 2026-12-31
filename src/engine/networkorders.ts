// How an order of a player travels, and which orders are let into the game. The original sends any GameMessage and believes what comes (NetGameCommandMsg in NetCommandMsg.cpp, NetPacket.cpp).

import { Coord3D, G, GameMessage, GameMessageArgumentDataType, GameMessage_Type, type Player, RTS } from './all.ts'

const T = GameMessage_Type
const A = GameMessageArgumentDataType

/** The kinds of arguments that orders have, as letters for the patterns below. */
const LETTERS = new Map<GameMessageArgumentDataType, string>([
  [A.ARGUMENTDATATYPE_INTEGER, 'i'], [A.ARGUMENTDATATYPE_REAL, 'r'], [A.ARGUMENTDATATYPE_BOOLEAN, 'b'], [A.ARGUMENTDATATYPE_OBJECTID, 'o'],
  [A.ARGUMENTDATATYPE_LOCATION, 'l'], [A.ARGUMENTDATATYPE_WIDECHAR, 'w'],
])

/** Every order that somebody at a screen can give, with the arguments that the client gives it. */
const ORDERS = new Map<GameMessage_Type, RegExp>()
const add = (pattern: RegExp, ...types: GameMessage_Type[]): void => types.forEach(type => ORDERS.set(type, pattern))
add(/^$/, T.MSG_DOZER_CANCEL_CONSTRUCT, T.MSG_SELL, T.MSG_EXECUTE_RAILED_TRANSPORT, T.MSG_DO_STOP, T.MSG_DO_SCATTER, T.MSG_INTERNET_HACK, T.MSG_DO_CHEER, T.MSG_TOGGLE_OVERCHARGE,
  T.MSG_REMOVE_BEACON, T.MSG_CREATE_FORMATION, T.MSG_SET_MINE_CLEARING_DETAIL)
add(/^bo*$/, T.MSG_CREATE_SELECTED_GROUP, T.MSG_CREATE_SELECTED_GROUP_NO_SOUND)
add(/^o*$/, T.MSG_REMOVE_FROM_SELECTED_GROUP)
add(/^b$/, T.MSG_DESTROY_SELECTED_GROUP, T.MSG_SELF_DESTRUCT)
for (let i = 0; i < 10; i++) {
  add(/^o*$/, (T.MSG_CREATE_TEAM0 + i) as GameMessage_Type)
  add(/^$/, (T.MSG_SELECT_TEAM0 + i) as GameMessage_Type, (T.MSG_ADD_TEAM0 + i) as GameMessage_Type)
}
add(/^o$/, T.MSG_EXIT, T.MSG_COMBATDROP_AT_OBJECT, T.MSG_DO_ATTACK_OBJECT, T.MSG_DO_FORCE_ATTACK_OBJECT, T.MSG_GET_REPAIRED, T.MSG_GET_HEALED, T.MSG_DO_REPAIR, T.MSG_RESUME_CONSTRUCTION, T.MSG_DOCK)
add(/^oo$/, T.MSG_ENTER)
add(/^l$/, T.MSG_COMBATDROP_AT_LOCATION, T.MSG_DO_FORCE_ATTACK_GROUND, T.MSG_DO_MOVETO, T.MSG_DO_ATTACKMOVETO, T.MSG_DO_FORCEMOVETO, T.MSG_ADD_WAYPOINT, T.MSG_DO_SALVAGE, T.MSG_PLACE_BEACON)
add(/^l?$/, T.MSG_EVACUATE)
add(/^i$/, T.MSG_PURCHASE_SCIENCE, T.MSG_CANCEL_UPGRADE, T.MSG_CANCEL_UNIT_CREATE, T.MSG_SWITCH_WEAPONS)
add(/^ii$/, T.MSG_DO_WEAPON, T.MSG_QUEUE_UNIT_CREATE)
add(/^ib$/, T.MSG_ENABLE_RETALIATION_MODE)
add(/^ol$/, T.MSG_SET_RALLY_POINT)
add(/^oi$/, T.MSG_QUEUE_UPGRADE, T.MSG_DO_GUARD_OBJECT)
add(/^li$/, T.MSG_DO_GUARD_POSITION)
add(/^lio$/, T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION)
add(/^ilio?$/, T.MSG_DO_WEAPON_AT_LOCATION)
add(/^ioi$/, T.MSG_DO_WEAPON_AT_OBJECT)
add(/^iio$/, T.MSG_DO_SPECIAL_POWER)
add(/^ioio$/, T.MSG_DO_SPECIAL_POWER_AT_OBJECT)
add(/^ilr$/, T.MSG_DOZER_CONSTRUCT)
add(/^ilrl$/, T.MSG_DOZER_CONSTRUCT_LINE)
add(/^w*$/, T.MSG_SET_BEACON_TEXT)

function patternOf(type: GameMessage_Type): RegExp | undefined {
  if (type === T.MSG_DO_SPECIAL_POWER_AT_LOCATION) return RTS.GENERALS ? /^iloio$/ : /^ilroio$/ // The first game says no angle.
  return ORDERS.get(type)
}

/** Nothing of a map is farther from its corner. Greater numbers and what is no number would be carried through the whole game. */
const FARTHEST = 100000
const isPlace = ({ x, y, z }: Coord3D): boolean => Math.abs(x) <= FARTHEST && Math.abs(y) <= FARTHEST && Math.abs(z) <= FARTHEST

/** Whole numbers with 7 bits in a byte. An ID says how far it is from the one before: units that are chosen together were often made together. */
class OrderWriter {
  private readonly bytes: number[] = []
  private last = 0

  int(value: number): void {
    let n = ((value << 1) ^ (value >> 31)) >>> 0
    for (; n > 0x7f; n >>>= 7) this.bytes.push((n & 0x7f) | 0x80)
    this.bytes.push(n)
  }
  id(value: number): void {
    this.int((value - this.last) | 0)
    this.last = value
  }
  real(value: number): void { this.bytes.push(...new Uint8Array(new Float32Array([value]).buffer)) }
  text(letters: string): void { for (let i = 0; i < letters.length; i++) this.bytes.push(letters.charCodeAt(i)) }
  all(): Uint8Array { return Uint8Array.from(this.bytes) }
}

class OrderReader {
  private readonly bytes: Uint8Array
  private at = 0
  private last = 0
  constructor(bytes: Uint8Array) { this.bytes = bytes }

  /** Behind the end NaN, which no number that is asked for can be. */
  byte(): number { return this.at < this.bytes.length ? this.bytes[this.at++]! : NaN }
  int(): number {
    let n = 0
    for (let shift = 0; shift < 35; shift += 7) {
      const byte = this.byte()
      n |= (byte & 0x7f) << shift
      if (!(byte & 0x80)) return Number.isNaN(byte) ? NaN : (n >>> 1) ^ -(n & 1)
    }
    return NaN
  }
  id(): number {
    const step = this.int()
    return Number.isNaN(step) ? NaN : (this.last = (this.last + step) | 0)
  }
  real(): number {
    const { buffer, byteOffset, length } = this.bytes, at = this.at
    this.at += 4
    return this.at <= length ? new DataView(buffer, byteOffset + at, 4).getFloat32(0, true) : NaN
  }
  isAtEnd(): boolean { return this.at >= this.bytes.length }
}

/** The type, then the arguments in rows of the same kind: letter, how many, and they themselves. null for what is no order. */
export function orderToBytes(msg: GameMessage): Uint8Array | null {
  const count = msg.getArgumentCount()
  let kinds = ''
  for (let i = 0; i < count; i++) kinds += LETTERS.get(msg.getArgumentDataType(i)) ?? '?'
  if (!patternOf(msg.getType())?.test(kinds)) return null

  const to = new OrderWriter()
  to.int(msg.getType())
  let arg = msg.m_argList
  for (const [row] of kinds.matchAll(/(.)\1*/g)) {
    to.text(row[0]!)
    to.int(row.length)
    for (let i = 0; i < row.length; i++, arg = arg!.m_next) {
      const data = arg!.m_data
      switch (row[0]) {
        case 'i': to.int(data.integer); break
        case 'r': to.real(data.real); break
        case 'b': to.int(data.boolean ? 1 : 0); break
        case 'o': to.id(data.objectID); break
        case 'w': to.int(data.wChar); break
        case 'l':
          to.real(data.location.x)
          to.real(data.location.y)
          to.real(data.location.z)
      }
    }
  }
  return to.all()
}

/** The bytes may come from anybody. What the client of no player would have sent is null, for everybody alike. */
export function orderFromBytes(bytes: Uint8Array): GameMessage | null {
  const from = new OrderReader(bytes)
  const type = from.int() as GameMessage_Type
  const pattern = patternOf(type)
  if (!pattern) return null

  const msg = new GameMessage(type)
  let kinds = ''
  while (!from.isAtEnd()) {
    const kind = String.fromCharCode(from.byte())
    let left = from.int()
    if (!(left > 0)) return null
    for (; left > 0; left--) {
      kinds += kind
      if (kind === 'l') {
        const place = new Coord3D(from.real(), from.real(), from.real())
        if (!isPlace(place)) return null
        msg.appendLocationArgument(place)
        continue
      }
      const value = kind === 'r' ? from.real() : kind === 'o' ? from.id() : from.int()
      if (!Number.isFinite(value)) return null
      if (kind === 'i') msg.appendIntegerArgument(value)
      else if (kind === 'r') msg.appendRealArgument(value)
      else if (kind === 'b') msg.appendBooleanArgument(value !== 0)
      else if (kind === 'o') msg.appendObjectIDArgument(value)
      else if (kind === 'w') msg.appendWideCharArgument(value)
      else return null
    }
  }
  return pattern.test(kinds) ? msg : null
}

/** An order may be well formed and still be one that the client would not let its player give. Everybody asks this at the start of the frame, with the same answer. */
export function isOrderHarmless(msg: GameMessage, player: Player): boolean {
  switch (msg.getType()) {
    case T.MSG_ENABLE_RETALIATION_MODE:
      return msg.getArgument(0).integer === player.getPlayerIndex()
    case T.MSG_SET_RALLY_POINT:
      return G.TheGameLogic!.findObjectByID(msg.getArgument(0).objectID)?.getControllingPlayer() === player
    default:
      return true
  }
}
