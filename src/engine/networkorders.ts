// How an order of a player travels, and which orders are let into the game. The original sends any GameMessage and believes what comes (NetGameCommandMsg in NetCommandMsg.cpp, NetPacket.cpp).

import {
  Coord3D, G, GUICommandType, GameMessage, GameMessageArgumentDataType, GameMessage_Type, GuardMode, KindOfType, MAX_COMMANDS_PER_SET, type Object, ObjectScriptStatusBit, type Player, RTS, Pro, CommandOption, StaticNameKey, UpgradeType, isAnswer, patternOfAnswer,
} from './all.ts'

const T = GameMessage_Type
const A = GameMessageArgumentDataType
const key_OCLUpdate = new StaticNameKey('OCLUpdate')

/**
 * Some numbers that the client puts into an order are given out while the engine runs, so another machine may have others: a map can bring sciences, upgrades, powers and things of its own, and they count on through all games
 * that somebody has played before. These go by their names: which argument of the order it is, and its letter below.
 */
const NAMED = new Map<GameMessage_Type, [index: number, letter: string]>([
  [T.MSG_PURCHASE_SCIENCE, [0, 'S']], [T.MSG_CANCEL_UPGRADE, [0, 'U']], [T.MSG_QUEUE_UPGRADE, [1, 'U']], [T.MSG_QUEUE_UNIT_CREATE, [0, 'T']], [T.MSG_DOZER_CONSTRUCT, [0, 'T']],
  [T.MSG_DOZER_CONSTRUCT_LINE, [0, 'T']], [T.MSG_DO_SPECIAL_POWER, [0, 'P']], [T.MSG_DO_SPECIAL_POWER_AT_LOCATION, [0, 'P']], [T.MSG_DO_SPECIAL_POWER_AT_OBJECT, [0, 'P']],
])
function nameOf(letter: string, value: number): string | undefined {
  switch (letter) {
    case 'S': return G.TheScienceStore!.getInternalNameForScience(value)
    case 'U': return G.TheUpgradeCenter!.findUpgradeByKey(value)?.getUpgradeName()
    case 'T': return G.TheThingFactory!.findByTemplateID(value)?.getName()
    case 'P': return G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(value)?.getName()
  }
  return undefined
}
function numberOf(letter: string, name: string): number | undefined {
  switch (letter) {
    case 'S': return G.TheScienceStore!.m_sciences.find(({ m_science }) => G.TheScienceStore!.getInternalNameForScience(m_science) === name)?.m_science
    case 'U': return G.TheUpgradeCenter!.findUpgrade(name)?.getUpgradeNameKey()
    case 'T': return G.TheThingFactory!.findTemplateInternal(name, false)?.getTemplateID()
    case 'P': return G.TheSpecialPowerStore!.findSpecialPowerTemplate(name)?.getID()
  }
  return undefined
}

/** Which argument of an order is such a number, and what it stands for: its letter and its name. */
export function namedArgument(msg: GameMessage): [index: number, name: string] | null {
  const named = NAMED.get(msg.getType())
  if (!named) return null
  const [index, letter] = named, argument = msg.getArgument(index), name = argument && nameOf(letter, argument.integer)
  return name ? [index, letter + name] : null
}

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
add(/^b[bo]*$/, T.MSG_CREATE_SELECTED_GROUP, T.MSG_CREATE_SELECTED_GROUP_NO_SOUND) // A mob that has a new member says a flag before each unit (SpawnBehavior). It counts as the number of no unit.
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
add(/^i$/, T.MSG_CANCEL_UNIT_CREATE, T.MSG_SWITCH_WEAPONS)
add(/^S$/, T.MSG_PURCHASE_SCIENCE)
add(/^U$/, T.MSG_CANCEL_UPGRADE)
add(/^ii$/, T.MSG_DO_WEAPON)
add(/^Ti$/, T.MSG_QUEUE_UNIT_CREATE)
add(/^ib$/, T.MSG_ENABLE_RETALIATION_MODE)
add(/^ol$/, T.MSG_SET_RALLY_POINT)
add(/^oU$/, T.MSG_QUEUE_UPGRADE)
add(/^oi$/, T.MSG_DO_GUARD_OBJECT)
add(/^li$/, T.MSG_DO_GUARD_POSITION)
add(/^lio$/, T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION)
add(/^ilio?$/, T.MSG_DO_WEAPON_AT_LOCATION)
add(/^ioi$/, T.MSG_DO_WEAPON_AT_OBJECT)
add(/^Pio$/, T.MSG_DO_SPECIAL_POWER)
add(/^Poio$/, T.MSG_DO_SPECIAL_POWER_AT_OBJECT)
add(/^Tlr$/, T.MSG_DOZER_CONSTRUCT)
add(/^Tlrl$/, T.MSG_DOZER_CONSTRUCT_LINE)
add(/^w{0,257}$/, T.MSG_SET_BEACON_TEXT) // As many as a text field of the game takes, and a 0.

export function patternOf(type: GameMessage_Type): RegExp | undefined {
  if (isAnswer(type)) return patternOfAnswer(type)
  if (type === T.MSG_DO_SPECIAL_POWER_AT_LOCATION) return RTS.GENERALS ? /^Ploio$/ : /^Plroio$/ // The first game says no angle.
  return ORDERS.get(type)
}

/** Nothing of a map is farther from its corner. Greater numbers and what is no number would be carried through the whole game. */
const FARTHEST = 100000
/** The only numbers with a fraction are angles, and the greatest that the client says is INVALID_ANGLE. The logic takes a turn after the other away from an angle. */
const WIDEST = 100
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
  name(name: string): void {
    this.int(name.length)
    this.text(name)
  }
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
  name(): string {
    let name = ''
    for (let left = this.int(); left > 0 && !this.isAtEnd(); left--) name += String.fromCharCode(this.byte())
    return name
  }
  isAtEnd(): boolean { return this.at >= this.bytes.length }
}

/** The type, then the arguments in rows of the same kind: letter, how many, and they themselves. null for what is no order. */
export function orderToBytes(msg: GameMessage): Uint8Array | null {
  const count = msg.getArgumentCount()
  let kinds = ''
  const named = NAMED.get(msg.getType())
  for (let i = 0; i < count; i++) kinds += named?.[0] === i ? named[1] : LETTERS.get(msg.getArgumentDataType(i)) ?? '?'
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
          break
        default: {
          const name = nameOf(row[0]!, data.integer)
          if (!name) return null
          to.name(name)
        }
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
      const isName = kind >= 'A' && kind <= 'Z'
      const value = kind === 'r' ? from.real() : kind === 'o' ? from.id() : isName ? numberOf(kind, from.name()) : from.int()
      if (value === undefined || !Number.isFinite(value)) return null
      if (kind === 'i' || isName) msg.appendIntegerArgument(value)
      else if (kind === 'r') {
        if (Math.abs(value) > WIDEST) return null
        msg.appendRealArgument(value)
      }
      else if (kind === 'b') msg.appendBooleanArgument(value !== 0)
      else if (kind === 'o') msg.appendObjectIDArgument(value)
      else if (kind === 'w') msg.appendWideCharArgument(value)
      else return null
    }
  }
  return pattern.test(kinds) ? msg : null
}

/**
 * An order may be well formed and still be one that the client would not let its player give. Most of them the logic refuses by itself, as in the original. The others are left out here, right before they would be carried
 * out, by everybody alike and also when a recording of the game is played.
 */
export function isOrderHarmless(msg: GameMessage): boolean {
  const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())
  if (!player) return false
  const isOwn = (object: Object | null): boolean => object !== null && object.getControllingPlayer() === player
  const objectOf = (index: number): Object | null => G.TheGameLogic!.findObjectByID(msg.getArgument(index).objectID)
  const isMode = (mode: number): boolean => mode >= GuardMode.GUARDMODE_NORMAL && mode <= GuardMode.GUARDMODE_GUARD_FLYING_UNITS_ONLY
  switch (msg.getType()) {
    case T.MSG_ENABLE_RETALIATION_MODE:
      return msg.getArgument(0).integer === player.getPlayerIndex()
    case T.MSG_SET_RALLY_POINT:
      return objectOf(0) === null || isOwn(objectOf(0))
    // The building or unit that uses its power is named or, with no such object, the chosen ones do.
    case T.MSG_DO_SPECIAL_POWER:
    case T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION:
      return objectOf(2) === null || isOwn(objectOf(2))
    case T.MSG_DO_SPECIAL_POWER_AT_OBJECT:
      return objectOf(3) === null || isOwn(objectOf(3))
    case T.MSG_DO_SPECIAL_POWER_AT_LOCATION: {
      const last = msg.getArgumentCount() - 1
      return objectOf(last) === null || isOwn(objectOf(last))
    }
    case T.MSG_DO_GUARD_POSITION:
    case T.MSG_DO_GUARD_OBJECT:
      return isMode(msg.getArgument(1).integer)
    // What has no button for it, such as a building of nobody's that was captured, would be sold for money too.
    case T.MSG_SELL:
      return chosenBy(player).every(isForSale)
    // A weapon that an upgrade brings is there from the start, and only its button is not.
    case T.MSG_DO_WEAPON:
    case T.MSG_DO_WEAPON_AT_OBJECT:
    case T.MSG_DO_WEAPON_AT_LOCATION:
      return !Pro.repairs || chosenBy(player).every(object => hasWeapon(object, msg.getArgument(0).integer))
    // Whatever else is chosen would have it at once and for nothing. When the dozer has died since, the order does nothing.
    case T.MSG_DOZER_CONSTRUCT:
    case T.MSG_DOZER_CONSTRUCT_LINE: {
      const builder = builderOf(player)
      if (!builder) return true
      const isLine = G.TheBuildAssistant!.isLineBuildTemplate(G.TheThingFactory!.findByTemplateID(msg.getArgument(0).integer))
      return isLine === (msg.getType() === T.MSG_DOZER_CONSTRUCT_LINE) && builder.isKindOf(KindOfType.KINDOF_DOZER)
    }
    default:
      return true
  }
}

/** getSingleObjectFromSelection of the logic, behind removeAnyObjectsNotOwnedByPlayer. */
function builderOf(player: Player): Object | undefined {
  return chosenBy(player)[0]
}
function chosenBy(player: Player): Object[] {
  return player.getCurrentSelection()?.getLiveObjects().filter(object => object.getControllingPlayer() === player) ?? []
}
/** ControlBar shows one of two buttons: that of the window with the timer, for what makes something every so often, such as a supply drop zone, which has no other buttons; or that of its command set. */
function isForSale(object: Object): boolean {
  if (object.findUpdateModule(key_OCLUpdate.key())) return RTS.GENERALS || !object.isKindOf(KindOfType.KINDOF_TECH_BUILDING)
  const buttons = G.TheControlBar!.findCommandSet(object.getCommandSetString())
  for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) if (buttons?.getCommandButton(i)?.getCommandType() === GUICommandType.GUI_COMMAND_SELL) return !object.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSELLABLE)
  return false
}
function hasWeapon(object: Object, slot: number): boolean {
  const buttons = G.TheControlBar!.findCommandSet(object.getCommandSetString())
  for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
    const button = buttons?.getCommandButton(i), upgrade = button?.getUpgradeTemplate()
    if (!upgrade || button!.getCommandType() !== GUICommandType.GUI_COMMAND_FIRE_WEAPON || button!.getWeaponSlot() !== slot || !(button!.getOptions() & CommandOption.NEED_UPGRADE)) continue
    return upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER ? object.getControllingPlayer()!.hasUpgradeComplete(upgrade) : object.hasUpgrade(upgrade)
  }
  return true
}
