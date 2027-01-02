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

// Translated to TypeScript and changed: GameInfo.cpp and GameInfo.h. strtok_r stands in WWLib.
//
// Left out: the second isSlotLocalAlly(game, slot), which nobody calls. Added: the rules of the game (large.ts, prorules.ts).

import {
  BRUTAL,
  Clock, FirewallHelperClass_tFirewallBehaviorType, G, GetAssetUsageFromMap, GetReadmeFromMap, GetSoloINIFromMap, GetStrFileFromMap, MAX_PACKET_SIZE, MAX_SLOTS, ROWS, Money,
  MultiByteToWideCharSingleLine, PLAYERTEMPLATE_MIN, PLAYERTEMPLATE_OBSERVER, PLAYERTEMPLATE_RANDOM, type Ref, SlotState, type Snapshot, WideCharStringToMultiByte, type Xfer, XferMode, atoi,
  compareNoCase, format, nextToken, ref, refTo, strtoul, translate_AsciiString, RTS, RULES_COUNT, RULES_ORIGINAL, readChanges, readProRules, REPAIRS, repairsOf, USUAL_REACH, withinReach,
} from './all.ts'

// Network.cpp
const NET_CRC_INTERVAL = 100

// LANAPI.h
const g_lanPlayerNameLength = 12
const g_lanLoginNameLength = 1
const g_lanHostNameLength = 1
const g_lanGameNameLength = 16
const m_lanMaxOptionsLength =
  MAX_PACKET_SIZE - (8 + (g_lanGameNameLength + 1) * 2 + 4 + (g_lanPlayerNameLength + 1) * 2 + (g_lanLoginNameLength + 1) + (g_lanHostNameLength + 1))

/** Maintains information about the contents of a game slot. This persists throughout the game. */
export class GameSlot {
  m_state: SlotState = SlotState.SLOT_CLOSED
  m_isAccepted: boolean = false
  m_hasMap: boolean = true
  m_isMuted: boolean = false
  /** color, or -1 for random */
  m_color: number = -1
  /** start position, or -1 for random */
  m_startPos: number = -1
  m_playerTemplate: number = -1
  /** alliance, -1 for none */
  m_teamNumber: number = -1
  m_origColor: number = -1
  m_origStartPos: number = -1
  m_origPlayerTemplate: number = -1
  /** Only valid for human players */
  m_name: string = ''
  /** Only valid for human players in LAN/WOL, as the two behind it */
  m_IP: number = 0
  m_port: number = 0
  m_NATBehavior: FirewallHelperClass_tFirewallBehaviorType = FirewallHelperClass_tFirewallBehaviorType.FIREWALL_TYPE_SIMPLE
  m_lastFrameInGame: number = 0
  m_disconnected: boolean = false

  constructor() {
    GameSlot.prototype.reset.call(this)
  }

  /** operator= */
  set(that: GameSlot): this {
    this.m_state = that.m_state
    this.m_isAccepted = that.m_isAccepted
    this.m_hasMap = that.m_hasMap
    this.m_isMuted = that.m_isMuted
    this.m_color = that.m_color
    this.m_startPos = that.m_startPos
    this.m_playerTemplate = that.m_playerTemplate
    this.m_teamNumber = that.m_teamNumber
    this.m_origColor = that.m_origColor
    this.m_origStartPos = that.m_origStartPos
    this.m_origPlayerTemplate = that.m_origPlayerTemplate
    this.m_name = that.m_name
    this.m_IP = that.m_IP
    this.m_port = that.m_port
    this.m_NATBehavior = that.m_NATBehavior
    this.m_lastFrameInGame = that.m_lastFrameInGame
    this.m_disconnected = that.m_disconnected
    return this
  }

  /** The name stays, as in the C++. That m_IP is set here is the reference's repair. */
  reset(): void {
    this.m_state = SlotState.SLOT_CLOSED // decent default
    this.m_isAccepted = false
    this.m_hasMap = true
    this.m_color = -1
    this.m_startPos = -1
    this.m_playerTemplate = -1
    this.m_teamNumber = -1
    this.m_NATBehavior = FirewallHelperClass_tFirewallBehaviorType.FIREWALL_TYPE_SIMPLE
    this.m_lastFrameInGame = 0
    this.m_disconnected = false
    this.m_IP = 0
    this.m_port = 0
    this.m_isMuted = false
    this.m_origPlayerTemplate = -1
    this.m_origStartPos = -1
    this.m_origColor = -1
  }

  /** Accept the current options */
  setAccept(): void { this.m_isAccepted = true }

  /** Unaccept (options changed, etc) */
  unAccept(): void {
    if (this.isHuman()) this.m_isAccepted = false
  }

  /** Non-human slots are always accepted */
  isAccepted(): boolean { return this.m_isAccepted }

  /** Set whether the slot has the map */
  setMapAvailability(hasMap: boolean): void {
    if (this.isHuman()) this.m_hasMap = hasMap
  }

  /** Non-human slots always have the map */
  hasMap(): boolean { return this.m_hasMap }

  /** Set the slot's state (human, AI, open, etc) */
  setState(state: SlotState, name = '', IP = 0): void {
    if (!(this.isAI() && (state === SlotState.SLOT_EASY_AI || state === SlotState.SLOT_MED_AI || state === SlotState.SLOT_BRUTAL_AI || state === SlotState.SLOT_HARDEST_AI))) {
      this.m_color = -1
      this.m_startPos = -1
      this.m_playerTemplate = -1
      this.m_teamNumber = -1
    }
    if (state === SlotState.SLOT_PLAYER) {
      this.reset()
      this.m_state = state
      this.m_name = name
    } else {
      this.m_state = state
      this.m_isAccepted = true
      this.m_hasMap = true
      switch (state) {
        case SlotState.SLOT_OPEN:
          this.m_name = G.TheGameText!.fetch('GUI:Open')
          break
        case SlotState.SLOT_EASY_AI:
          this.m_name = G.TheGameText!.fetch('GUI:EasyAI')
          break
        case SlotState.SLOT_MED_AI:
          this.m_name = G.TheGameText!.fetch('GUI:MediumAI')
          break
        case SlotState.SLOT_BRUTAL_AI:
          this.m_name = G.TheGameText!.fetch('GUI:HardAI')
          break
        case SlotState.SLOT_HARDEST_AI:
          this.m_name = BRUTAL
          break
        case SlotState.SLOT_CLOSED:
        default:
          this.m_name = G.TheGameText!.fetch('GUI:Closed')
          break
      }
    }

    this.m_IP = IP >>> 0
  }

  getState(): SlotState { return this.m_state }

  setColor(color: number): void { this.m_color = color }
  getColor(): number { return this.m_color }

  setStartPos(startPos: number): void { this.m_startPos = startPos }
  getStartPos(): number { return this.m_startPos }

  setPlayerTemplate(playerTemplate: number): void {
    this.m_playerTemplate = playerTemplate
    if (playerTemplate <= PLAYERTEMPLATE_MIN) this.m_startPos = -1
  }
  getPlayerTemplate(): number { return this.m_playerTemplate }

  setTeamNumber(teamNumber: number): void { this.m_teamNumber = teamNumber }
  getTeamNumber(): number { return this.m_teamNumber }

  setName(name: string): void { this.m_name = name }
  getName(): string { return this.m_name }

  setIP(IP: number): void { this.m_IP = IP >>> 0 }
  getIP(): number { return this.m_IP }

  setPort(port: number): void { this.m_port = port & 0xffff }
  getPort(): number { return this.m_port }

  setNATBehavior(NATBehavior: FirewallHelperClass_tFirewallBehaviorType): void { this.m_NATBehavior = NATBehavior }
  getNATBehavior(): FirewallHelperClass_tFirewallBehaviorType { return this.m_NATBehavior }

  saveOffOriginalInfo(): void {
    this.m_origPlayerTemplate = this.m_playerTemplate
    this.m_origStartPos = this.m_startPos
    this.m_origColor = this.m_color
  }
  getOriginalPlayerTemplate(): number { return this.m_origPlayerTemplate }
  getOriginalColor(): number { return this.m_origColor }
  getOriginalStartPos(): number { return this.m_origStartPos }

  getApparentColor(): number {
    if (G.TheMultiplayerSettings && this.m_origPlayerTemplate === PLAYERTEMPLATE_OBSERVER) return G.TheMultiplayerSettings.getColor(PLAYERTEMPLATE_OBSERVER)!.getColor()

    if (G.TheMultiplayerSettings && G.TheMultiplayerSettings.showRandomColor() && !isSlotLocalAlly(this)) return this.m_origColor
    return this.m_color
  }

  getApparentStartPos(): number {
    if (G.TheMultiplayerSettings && G.TheMultiplayerSettings.showRandomStartPos() && !isSlotLocalAlly(this)) return this.m_origStartPos
    return this.m_startPos
  }

  getApparentPlayerTemplateDisplayName(): string {
    if (
      G.TheMultiplayerSettings && G.TheMultiplayerSettings.showRandomPlayerTemplate() &&
      this.m_origPlayerTemplate === PLAYERTEMPLATE_RANDOM && !isSlotLocalAlly(this)
    ) {
      return G.TheGameText!.fetch('GUI:Random')
    } else if (this.m_origPlayerTemplate === PLAYERTEMPLATE_OBSERVER) {
      return G.TheGameText!.fetch('GUI:Observer')
    }
    if (this.m_playerTemplate < 0) return G.TheGameText!.fetch('GUI:Random')
    return G.ThePlayerTemplateStore!.getNthPlayerTemplate(this.m_playerTemplate)!.getDisplayName()
  }

  /** Is this slot occupied by a human player? */
  isHuman(): boolean {
    return this.m_state === SlotState.SLOT_PLAYER
  }

  /** Is this slot occupied (by a human or an AI)? */
  isOccupied(): boolean {
    return this.m_state === SlotState.SLOT_PLAYER || this.isAI()
  }

  /** Is this slot occupied by an AI? */
  isAI(): boolean {
    return this.m_state === SlotState.SLOT_EASY_AI || this.m_state === SlotState.SLOT_MED_AI || this.m_state === SlotState.SLOT_BRUTAL_AI || this.m_state === SlotState.SLOT_HARDEST_AI
  }

  /** Does this slot contain the given user? */
  isPlayer_UnicodeString(userName: string): boolean {
    return this.m_state === SlotState.SLOT_PLAYER && !compareNoCase(this.m_name, userName)
  }

  /** Is this slot at this IP? */
  isPlayer_UnsignedInt(ip: number): boolean {
    return this.m_state === SlotState.SLOT_PLAYER && this.m_IP === ip
  }

  setLastFrameInGame(frame: number): void { this.m_lastFrameInGame = frame }

  mute(isMuted: boolean): void { this.m_isMuted = isMuted }
  isMuted(): boolean { return this.m_isMuted }
}

function getSlotIndex(slot: GameSlot): number {
  for (let i = 0; i < MAX_SLOTS; ++i) {
    if (G.TheGameInfo!.getConstSlot(i) === slot) return i
  }
  return -1
}

function isSlotLocalAlly(slot: GameSlot): boolean {
  const slotIndex = getSlotIndex(slot)
  const localIndex = G.TheGameInfo!.getLocalSlotNum()
  const localSlot = G.TheGameInfo!.getConstSlot(localIndex)

  // if either doesn't exist, not an ally
  if (slotIndex < 0 || localIndex < 0) return false

  // if slot is us, ally
  if (slotIndex === localIndex) return true

  // if slot is same team as us, ally
  if (slot.getTeamNumber() === localSlot!.getTeamNumber() && slot.getTeamNumber() >= 0) return true

  // if we're an observer, we see all
  if (localSlot!.getOriginalPlayerTemplate() === PLAYERTEMPLATE_OBSERVER) return true

  // nope
  return false
}

/**
 * All the tokens except the last one: only the name of the directory, since the filename is just the directory name with the file extension added onto it.
 * The C++ has this twice.
 */
function directoryOfMap(mapName: string): string {
  let newMapName = ''
  if (mapName.length > 0) {
    const rest = ref(mapName)
    const token = ref('')
    nextToken(rest, token, '\\/')
    while (rest.value.includes('\\')) {
      if (newMapName.length > 0) newMapName += '/'
      newMapName += token.value
      nextToken(rest, token, '\\/')
    }
  }
  return newMapName
}

function canOpen(path: string): boolean {
  const fp = G.TheFileSystem!.openFile(path)
  if (!fp) return false
  fp.close()
  return true
}

/** check the map cache: the end of setMapCRC and of setMapSize */
function checkMapAvailability(game: GameInfo): void {
  if (!G.TheMapCache) return

  if (game.m_inGame && game.getLocalSlotNum() >= 0) {
    const mapData = G.TheMapCache.findMap(game.m_mapName)
    if (!mapData) game.getSlot(game.getLocalSlotNum())!.setMapAvailability(false)
    else if (game.m_mapCRC !== mapData.m_CRC) game.getSlot(game.getLocalSlotNum())!.setMapAvailability(false)
    else game.getSlot(game.getLocalSlotNum())!.setMapAvailability(true)
  }
}

/** Maintains information about the game setup and the contents of its slot list throughout the game. */
export class GameInfo {
  m_preorderMask: number = 0
  m_crcInterval: number = 0
  m_inGame: boolean = false
  m_inProgress: boolean = false
  m_surrendered: boolean = false
  m_gameID: number = 0
  m_slot: (GameSlot | null)[] = Array.from({ length: MAX_SLOTS }, () => null)

  m_localIP: number = 0

  // Game options
  m_mapName: string = ''
  m_mapCRC: number = 0
  m_mapSize: number = 0
  m_mapMask: number = 0
  m_seed: number = 0
  m_useStats: number = 0
  m_startingCash: Money = new Money()
  m_superweaponRestriction: number = 0
  /** Only USA, China, GLA -- not USA Air Force General, GLA Toxic General, et al */
  m_oldFactionsOnly: boolean = false
  /** Not in the C++: RULES_... */
  m_rules: number = RULES_ORIGINAL
  /** Not in the C++: writeProRules */
  m_proRules: string = ''
  /** Not in the C++: what the players have changed in the numbers of the game, as writeChanges says it */
  m_balance: string = ''
  /** Not in the C++: how far out the camera may go: reach.ts */
  m_reach: number = USUAL_REACH
  /** Not in the C++: the number of the repairs (prorules.ts), or null for a game that has not begun: it gets those that belong to its rules */
  m_repairs: number | null = null
  /** Not in the C++: of a recording, who has made it: PlayedBy in large.ts */
  m_engine: string = ''

  constructor() {
    GameInfo.prototype.reset.call(this)
  }

  /** The reference's repair: Electronic Arts' code leaves TheGameInfo pointing at what is gone. */
  destroy(): void {
    if (G.TheGameInfo === this) G.TheGameInfo = null
  }

  init(): void {
    this.reset()
  }

  reset(): void {
    this.setCRCInterval(NET_CRC_INTERVAL)
    this.m_inGame = false
    this.m_inProgress = false
    this.m_gameID = 0
    this.m_mapName = 'NOMAP'
    this.m_mapMask = 0
    this.m_seed = Clock.timeGetTime() | 0 // GetTickCount()
    this.m_useStats = 1
    this.m_surrendered = false
    this.m_oldFactionsOnly = false
    this.m_mapCRC = 0
    this.m_mapSize = 0
    this.m_superweaponRestriction = 0
    this.m_rules = RULES_ORIGINAL
    this.m_proRules = ''
    this.m_balance = ''
    this.m_reach = USUAL_REACH
    this.m_repairs = null
    this.m_engine = ''
    this.m_startingCash.set(G.TheWritableGlobalData!.m_defaultStartingCash)

    for (let i = 0; i < MAX_SLOTS; ++i) this.m_slot[i]?.reset()

    this.m_preorderMask = 0
  }

  isPlayerPreorder(index: number): boolean {
    if (index >= 0 && index < MAX_SLOTS) return (this.m_preorderMask & (1 << index)) !== 0
    return false
  }

  markPlayerAsPreorder(index: number): void {
    if (index >= 0 && index < MAX_SLOTS) this.m_preorderMask |= 1 << index
  }

  clearSlotList(): void {
    for (let i = 0; i < MAX_SLOTS; ++i) this.m_slot[i]?.setState(SlotState.SLOT_CLOSED)
  }

  /** How many players (human and AI) are in the game? */
  getNumPlayers(): number {
    let numPlayers = 0
    for (let i = 0; i < MAX_SLOTS; ++i) {
      if (this.m_slot[i] && this.m_slot[i]!.isOccupied()) numPlayers++
    }
    return numPlayers
  }

  /** Mark us as having entered the game */
  enterGame(): void {
    this.reset()
    this.m_inGame = true
    this.m_inProgress = false
  }

  /** Mark our game as started, and record the game ID */
  startGame(gameID: number): void {
    this.m_gameID = gameID
    this.closeOpenSlots()
    this.m_inProgress = true
  }

  /** Mark us as out of game */
  endGame(): void {
    this.m_inGame = false
    this.m_inProgress = false
  }

  /** Are we (in game or in game setup)?  As opposed to chatting, matching, etc */
  isInGame(): boolean { return this.m_inGame }
  isGameInProgress(): boolean { return this.m_inProgress }

  /** Set the slot state (human, open, AI, etc) */
  setSlot(slotNum: number, slotInfo: GameSlot): void {
    if (slotNum < 0 || slotNum >= MAX_SLOTS) return

    if (!this.m_slot[slotNum]) return

    slotInfo = new GameSlot().set(slotInfo)
    if (slotNum === 0) {
      slotInfo.setAccept()
      slotInfo.setMapAvailability(true)
    }
    this.m_slot[slotNum].set(slotInfo)
  }

  getSlot(slotNum: number): GameSlot | null {
    if (slotNum < 0 || slotNum >= MAX_SLOTS) return null

    return this.m_slot[slotNum]!
  }

  getConstSlot(slotNum: number): GameSlot | null {
    if (slotNum < 0 || slotNum >= MAX_SLOTS) return null

    return this.m_slot[slotNum]!
  }

  /** Convenience function - is the local player the game host? */
  amIHost(): boolean {
    if (!this.m_inGame) return false

    return this.getConstSlot(0)!.isPlayer_UnsignedInt(this.m_localIP)
  }

  /** Whose word counts, and who needs no mark that he is ready. */
  getHostSlotNum(): number { return 0 }

  /** Get the local slot number, or -1 if we're not present */
  getLocalSlotNum(): number {
    if (!this.m_inGame) return -1

    for (let i = 0; i < MAX_SLOTS; ++i) {
      const slot = this.getConstSlot(i)
      if (slot === null) continue
      if (slot.isPlayer_UnsignedInt(this.m_localIP)) return i
    }
    return -1
  }

  /** Get the slot number corresponding to a specific user, or -1 if he's not present */
  getSlotNum(userName: string): number {
    if (!this.m_inGame) return -1

    const uName = translate_AsciiString(userName)
    for (let i = 0; i < MAX_SLOTS; ++i) {
      const slot = this.getConstSlot(i)!
      if (slot.isPlayer_UnicodeString(uName)) return i
    }
    return -1
  }

  /** Set the map to play on */
  setMap(mapName: string): void {
    this.m_mapName = mapName
    if (this.m_inGame && this.amIHost()) {
      const mapData = G.TheMapCache!.findMap(mapName)
      if (mapData) {
        this.m_mapMask = 1
        if (canOpen(`${mapName.slice(0, -3)}tga`)) this.m_mapMask |= 2
        if (canOpen(`${directoryOfMap(mapName)}/map.ini`)) this.m_mapMask |= 4
        if (canOpen(GetStrFileFromMap(this.m_mapName))) this.m_mapMask |= 8
        if (canOpen(GetSoloINIFromMap(this.m_mapName))) this.m_mapMask |= 16
        if (canOpen(GetAssetUsageFromMap(this.m_mapName))) this.m_mapMask |= 32
        if (canOpen(GetReadmeFromMap(this.m_mapName))) this.m_mapMask |= 64
      } else {
        this.m_mapMask = 0
      }
    }
  }

  setMapCRC(mapCRC: number): void {
    this.m_mapCRC = mapCRC >>> 0
    checkMapAvailability(this)
  }

  setMapSize(mapSize: number): void {
    this.m_mapSize = mapSize >>> 0
    checkMapAvailability(this)
  }

  /** Set the map contents mask (1=map,2=preview,4=map.ini) */
  setMapContentsMask(mask: number): void {
    this.m_mapMask = mask
  }

  getMap(): string { return this.m_mapName }
  getMapCRC(): number { return this.m_mapCRC }
  getMapSize(): number { return this.m_mapSize }
  getMapContentsMask(): number { return this.m_mapMask }

  /** Set the random seed for the game */
  setSeed(seed: number): void {
    this.m_seed = seed | 0
  }
  getSeed(): number { return this.m_seed }

  /** Does this game count towards gamespy stats? */
  getUseStats(): number { return this.m_useStats }
  setUseStats(useStats: number): void { this.m_useStats = useStats }

  /** Get any optional limits on superweapons */
  getSuperweaponRestriction(): number { return this.m_superweaponRestriction }
  setSuperweaponRestriction(restriction: number): void {
    this.m_superweaponRestriction = restriction & 0xffff
  }

  getStartingCash(): Money { return this.m_startingCash }
  setStartingCash(startingCash: Money): void {
    this.m_startingCash.set(startingCash)
  }

  /** Set the slot info pointer */
  setSlotPointer(index: number, slot: GameSlot | null): void {
    if (index < 0 || index >= MAX_SLOTS) return

    this.m_slot[index] = slot
  }

  setLocalIP(ip: number): void { this.m_localIP = ip >>> 0 }

  isColorTaken(colorIdx: number, slotToIgnore = -1): boolean {
    for (let i = 0; i < MAX_SLOTS; ++i) {
      const slot = this.getConstSlot(i)
      if (slot && slot.getColor() === colorIdx && i !== slotToIgnore) return true
    }
    return false
  }

  isStartPositionTaken(positionIdx: number, slotToIgnore = -1): boolean {
    for (let i = 0; i < MAX_SLOTS; ++i) {
      const slot = this.getConstSlot(i)
      if (slot && slot.getStartPos() === positionIdx && i !== slotToIgnore) return true
    }
    return false
  }

  /** close all slots that are currently unoccupied. */
  closeOpenSlots(): void {
    for (let i = 0; i < MAX_SLOTS; ++i) {
      const slot = this.getSlot(i)!
      if (!slot.isOccupied()) {
        const newSlot = new GameSlot()
        newSlot.setState(SlotState.SLOT_CLOSED)
        this.setSlot(i, newSlot)
      }
    }
  }

  /** CRC checking hack. The logic divides by this number, so 0 and less give the greatest one: the reference's repair. */
  setCRCInterval(val: number): void { this.m_crcInterval = val > 0 && val < 100 ? val : 100 }
  getCRCInterval(): number { return this.m_crcInterval }

  /** TRUE if 1 human & 1+ AI are present && !isSandbox(). Whether the AI is an ally is asked of TheGameInfo, whatever game this is. */
  isSkirmish(): boolean {
    let sawAI = false

    for (let i = 0; i < MAX_SLOTS; ++i) {
      if (i === this.getLocalSlotNum()) continue

      if (this.getConstSlot(i)!.isHuman()) return false

      if (this.getConstSlot(i)!.isAI()) {
        if (isSlotLocalAlly(this.getConstSlot(i)!)) return false
        sawAI = true
      }
    }
    return sawAI
  }

  /** TRUE if 2+ human are present */
  isMultiPlayer(): boolean {
    for (let i = 0; i < MAX_SLOTS; ++i) {
      if (i === this.getLocalSlotNum()) continue

      if (this.getConstSlot(i)!.isHuman()) return true
    }

    return false
  }

  /** TRUE if everybody is on the same team */
  isSandbox(): boolean {
    const localSlotNum = this.getLocalSlotNum()
    if (localSlotNum < 0) return false // Somebody who watches a game over a network.
    const localTeam = this.getConstSlot(localSlotNum)!.getTeamNumber()
    for (let i = 0; i < MAX_SLOTS; ++i) {
      if (i === localSlotNum) continue

      const slot = this.getConstSlot(i)!
      if (slot.isOccupied() && (slot.getTeamNumber() < 0 || slot.getTeamNumber() !== localTeam)) return false
    }
    return true
  }

  oldFactionsOnly(): boolean { return this.m_oldFactionsOnly }
  setOldFactionsOnly(oldFactionsOnly: boolean): void { this.m_oldFactionsOnly = oldFactionsOnly }

  getRules(): number { return this.m_rules }
  setRules(rules: number): void { this.m_rules = rules }

  getProRules(): string { return this.m_proRules }
  setProRules(proRules: string): void { this.m_proRules = proRules }
  getBalance(): string { return this.m_balance }
  setBalance(balance: string): void { this.m_balance = balance }

  getReach(): number { return this.m_reach }
  setReach(reach: number): void { this.m_reach = reach }

  getRepairs(): number { return this.m_repairs ?? repairsOf(this.m_rules) }
  setRepairs(repairs: number | null): void { this.m_repairs = repairs }

  getEngine(): string { return this.m_engine }
  setEngine(engine: string): void { this.m_engine = engine }
}

const slotListID = 'S'
/** Stands like a slot behind the last one, where the original no longer reads. Only a game with other rules than the original's has it. */
const rulesID = 'R'
/** Behind it, or in its place: only a game that has some of the rules of prorules.ts */
export const proRulesID = 'P'
/** And only a game in which known faults are repaired */
const repairsID = 'F'
const engineID = 'E'
/** And only a game with other numbers. It is the first letter of the list itself. */
const balanceID = 'B'
/** And only a game whose host lets the camera go farther out than usual */
const reachID = 'Z'

/**
 * How many slots the settings of a game name. Not in the C++, which has eight: of those behind them only as many as are not closed. So a game of eight is the same on a page that has room for more.
 * In a room for more than eight two may play with colors that no game of eight has: then there is a ninth slot, closed or not, by which both engines know that.
 * And none of the map's places lies behind the last slot, however few play on it: whoever stood there would be unknown to the engine in Rust, and that would not begin.
 */
export function slotsOf(game: GameInfo): number {
  const hasMoreColors = Array.from({ length: ROWS }, (_, i) => game.getConstSlot(i)).some(slot => slot?.isOccupied() && slot.getColor() >= ROWS)
  const least = Math.min(MAX_SLOTS, Math.max(hasMoreColors ? ROWS + 1 : ROWS, G.TheMapCache?.findMap(game.getMap())?.m_numStarts ?? 0))
  let count = MAX_SLOTS
  while (count > least && game.getConstSlot(count - 1)?.getState() === SlotState.SLOT_CLOSED) --count
  return count
}
/** The number of a place as it stands behind the names of scripts and teams, with as many digits as the last slot has, as in the Rust engine (m_digits): else "A1" of place 2 would be "A" of place 12. */
export const numberOfPlace = (place: number): string => `${place}`.padStart(G.TheGameInfo ? `${slotsOf(G.TheGameInfo) - 1}`.length : 1, '0')

export function GameInfoToAsciiString(game: GameInfo | null): string {
  if (!game) return ''

  const mapName = G.TheGameState!.realMapPathToPortableMapPath(game.getMap())
  const newMapName = directoryOfMap(mapName)

  const map = format('M=%2.2x%s;MC=%X;MS=%d;SD=%d;C=%d;', game.getMapContentsMask(), newMapName, game.getMapCRC(), game.getMapSize(), game.getSeed(), game.getCRCInterval())
  // Generals refuses a string with a key that it does not know.
  let optionsString = RTS.GENERALS ? map : format('US=%d;%sSR=%u;SC=%u;O=%c;', game.getUseStats(), map, game.getSuperweaponRestriction(),
    game.getStartingCash().countMoney(), game.oldFactionsOnly() ? 'Y' : 'N')

  // add player info for each slot
  optionsString += slotListID
  optionsString += '='
  const count = slotsOf(game)
  for (let i = 0; i < count; ++i) {
    const slot = game.getConstSlot(i)

    let str: string
    if (slot && slot.isHuman()) {
      // all this data goes after name
      const tmp = format(',%X,%d,%c%c,%d,%d,%d,%d,%d:',
        slot.getIP(), slot.getPort(),
        slot.isAccepted() ? 'T' : 'F',
        slot.hasMap() ? 'T' : 'F',
        slot.getColor(), slot.getPlayerTemplate(),
        slot.getStartPos(), slot.getTeamNumber(),
        slot.getNATBehavior())
      // make sure name doesn't cause overflow of m_lanMaxOptionsLength
      const lenCur = tmp.length + optionsString.length + 2 // +2 for H and trailing ;
      const lenRem = m_lanMaxOptionsLength - lenCur // length remaining before overflowing
      const lenMax = Math.trunc(lenRem / (count - i)) // share lenRem with all remaining slots
      // Without any room for the name the C++ never ends here. The reference repaired that, and here the name is empty then.
      const name = WideCharStringToMultiByte(slot.getName()).slice(0, Math.max(lenMax, 0))

      str = format('H%s%s', name, tmp)
    } else if (slot && slot.isAI()) {
      let c: string
      if (slot.getState() === SlotState.SLOT_EASY_AI) c = 'E'
      else if (slot.getState() === SlotState.SLOT_MED_AI) c = 'M'
      else if (slot.getState() === SlotState.SLOT_HARDEST_AI) c = 'B'
      else c = 'H'
      str = format('C%c,%d,%d,%d,%d:', c,
        slot.getColor(), slot.getPlayerTemplate(),
        slot.getStartPos(), slot.getTeamNumber())
    } else if (slot && slot.getState() === SlotState.SLOT_OPEN) {
      str = 'O:'
    } else if (slot && slot.getState() === SlotState.SLOT_CLOSED) {
      str = 'X:'
    } else {
      str = 'X:'
    }
    optionsString += str
  }
  if (game.getRules() !== RULES_ORIGINAL) optionsString += `${rulesID}${game.getRules()}:`
  if (game.getProRules() !== '') optionsString += `${proRulesID}${game.getProRules()}:`
  if (game.getRepairs() !== 0) optionsString += `${repairsID}${game.getRepairs()}:`
  if (game.getReach() !== USUAL_REACH) optionsString += `${reachID}${game.getReach()}:`
  if (game.getEngine() !== '') optionsString += `${engineID}${game.getEngine()}:`
  if (game.getBalance() !== '') optionsString += `${game.getBalance()}:`
  optionsString += ';'

  return optionsString
}

/** strtok_r.cpp: `lasts` keeps what is left. */
function strtok_r(strptr: string | null, delimiters: string, lasts: Ref<string>): string | null {
  if (strptr !== null) lasts.value = strptr

  const rest = lasts.value
  let start = 0
  while (start < rest.length && delimiters.includes(rest[start]!)) ++start
  let end = start
  while (end < rest.length && !delimiters.includes(rest[end]!)) ++end

  lasts.value = rest.slice(end + 1)
  return end > start ? rest.slice(start, end) : null
}

/** strtol and sscanf("%x"): 0 where there is no number. */
const hex = (s: string): number => parseInt(s, 16) >>> 0

const grabHexInt = (s: string): number => hex(`0x${s.slice(0, 2)}`)

export function ParseAsciiStringToGameInfo(game: GameInfo | null, options: string): boolean {
  // Parse game options
  let bufPtr: string | null = options
  const strPos = ref('')
  let keyValPair: string | null
  const newSlot = Array.from({ length: MAX_SLOTS }, () => new GameSlot())
  let optionsOk = true
  let mapName = ''
  let mapContentsMask = 0
  let mapCRC = 0
  let mapSize = 0
  let seed = 0
  let crc = 100
  let sawCRC = false
  let oldFactionsOnly = false
  let useStats = 1
  const startingCash = new Money().set(G.TheWritableGlobalData!.m_defaultStartingCash)
  let restriction = 0 // Always the default
  let rules = RULES_ORIGINAL
  let engine = ''
  let proRules = ''
  let balance = ''
  let reach = USUAL_REACH
  let repairs = 0

  let sawMap = false
  let sawMapCRC = false
  let sawMapSize = false
  let sawSeed = false
  let sawSlotlist = false
  let sawUseStats = false
  let sawSuperweaponRestriction = false
  let sawStartingCash = false
  let sawOldFactions = false

  while ((keyValPair = strtok_r(bufPtr, ';', strPos)) !== null) {
    bufPtr = null // strtok within the same string

    const pos = ref('')
    const key = strtok_r(keyValPair, '=', pos) ?? ''
    const val = strtok_r(null, '\n', pos) ?? ''

    if (val === '') {
      optionsOk = false
      break
    }

    if (key === 'US') {
      useStats = atoi(val)
      sawUseStats = true
    } else if (key === 'M') {
      if (val.length < 3) {
        optionsOk = false
        break
      }
      mapContentsMask = grabHexInt(val)
      const token = ref('')
      const tempstr = ref(val.slice(2))
      nextToken(tempstr, token, '\\/')
      while (tempstr.value.length > 0) {
        mapName += token.value
        mapName += '\\'
        nextToken(tempstr, token, '\\/')
      }
      mapName += token.value
      mapName += '\\'
      mapName += token.value
      mapName += '.'
      mapName += G.TheMapCache!.getMapExtension()
      mapName = G.TheGameState!.portableMapPathToRealMapPath(mapName)
      // The reference's repair: a path that leads out of the folders for maps comes back empty, and the game is refused.
      if (mapName === '') {
        optionsOk = false
        break
      }
      sawMap = true
    } else if (key === 'MC') {
      mapCRC = hex(val)
      sawMapCRC = true
    } else if (key === 'MS') {
      mapSize = atoi(val) >>> 0
      sawMapSize = true
    } else if (key === 'SD') {
      seed = atoi(val)
      sawSeed = true
    } else if (key === 'C') {
      crc = atoi(val)
      // The reference's repair, since the logic divides by this number.
      if (crc <= 0) {
        optionsOk = false
        break
      }
      sawCRC = true
    } else if (key === 'SR') {
      restriction = atoi(val) & 0xffff
      sawSuperweaponRestriction = true
    } else if (key === 'SC') {
      const startingCashAmount = strtoul(val)
      startingCash.init()
      startingCash.deposit(startingCashAmount, false)
      sawStartingCash = true
    } else if (key === 'O') {
      oldFactionsOnly = compareNoCase(val, 'Y') === 0
      sawOldFactions = true
    } else if (key === slotListID) {
      sawSlotlist = true
      let rawSlotBuf: string | null = val
      // Not in the C++: a recording of a match of many, or its settings, names colors that the menu for eight has taken back.
      if (MAX_SLOTS > ROWS && val.split(':').filter(slot => /^[HCOX]/.test(slot)).length > ROWS) G.TheMultiplayerSettings!.addColorsForMany()
      for (let i = 0; i < MAX_SLOTS; ++i) {
        const slot = newSlot[i]!
        if (i >= ROWS && !/^:*[HCOX]/.test(pos.value)) continue // It is closed.
        const rawSlot = strtok_r(rawSlotBuf, ':', pos) ?? ''
        rawSlotBuf = null
        const slotPos = ref('')
        const next = (): string => strtok_r(null, ',', slotPos) ?? ''
        switch (rawSlot[0]) {
          case 'H': {
            // Parse out the Name
            let slotValue = strtok_r(rawSlot, ',', slotPos) ?? ''
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const name = MultiByteToWideCharSingleLine(slotValue.slice(1))

            // Parse out the IP
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const playerIP = hex(slotValue)

            // set the state of the slot
            slot.setState(SlotState.SLOT_PLAYER, name, playerIP)

            // parse out the port
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            slot.setPort(atoi(slotValue))

            // Read if it's accepted or not
            slotValue = next()
            if (slotValue.length !== 2) {
              optionsOk = false
              break
            }
            if (slotValue[0] === 'T') slot.setAccept()
            else if (slotValue[0] === 'F') slot.unAccept()
            if (slotValue[1] === 'T') slot.setMapAvailability(true)
            else slot.setMapAvailability(false)

            // Read color index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const color = atoi(slotValue)
            if (color < -1 || color >= G.TheMultiplayerSettings!.getNumColors()) {
              optionsOk = false
              break
            }
            slot.setColor(color)

            // Read playerTemplate index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const playerTemplate = atoi(slotValue)
            if (playerTemplate < PLAYERTEMPLATE_MIN || playerTemplate >= G.ThePlayerTemplateStore!.getPlayerTemplateCount()) {
              optionsOk = false
              break
            }
            slot.setPlayerTemplate(playerTemplate)

            // Read start position index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const startPos = atoi(slotValue)
            if (startPos < -1 || startPos >= MAX_SLOTS) {
              optionsOk = false
              break
            }
            slot.setStartPos(startPos)

            // Read team index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const team = atoi(slotValue)
            if (team < -1 || team >= MAX_SLOTS / 2) {
              optionsOk = false
              break
            }
            slot.setTeamNumber(team)

            // Read the NAT behavior
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const NATType = atoi(slotValue)
            if (NATType < FirewallHelperClass_tFirewallBehaviorType.FIREWALL_MIN || NATType > FirewallHelperClass_tFirewallBehaviorType.FIREWALL_MAX) {
              optionsOk = false
              break
            }
            slot.setNATBehavior(NATType as FirewallHelperClass_tFirewallBehaviorType)
            break
          }
          case 'C': {
            // Parse out the Name
            let slotValue = strtok_r(rawSlot, ',', slotPos) ?? ''
            if (slotValue === '') {
              optionsOk = false
              break
            }

            switch (slotValue[1]) {
              case 'E':
                slot.setState(SlotState.SLOT_EASY_AI)
                break
              case 'M':
                slot.setState(SlotState.SLOT_MED_AI)
                break
              case 'H':
                slot.setState(SlotState.SLOT_BRUTAL_AI)
                break
              case 'B':
                slot.setState(SlotState.SLOT_HARDEST_AI)
                break
              default:
                optionsOk = false
                break
            }

            // Read color index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const color = atoi(slotValue)
            if (color < -1 || color >= G.TheMultiplayerSettings!.getNumColors()) {
              optionsOk = false
              break
            }
            slot.setColor(color)

            // Read playerTemplate index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const playerTemplate = atoi(slotValue)
            if (playerTemplate < PLAYERTEMPLATE_MIN || playerTemplate >= G.ThePlayerTemplateStore!.getPlayerTemplateCount()) {
              optionsOk = false
              break
            }
            slot.setPlayerTemplate(playerTemplate)

            // Read start pos
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const startPos = atoi(slotValue)
            let isStartPosBad = false
            if (startPos < -1 || startPos >= MAX_SLOTS) isStartPosBad = true
            for (let j = 0; j < i; ++j) {
              // can't have multiple people using the same start pos. The C++ asks slot i and means slot j, so it never finds one.
              if (startPos >= 0 && startPos === newSlot[i]!.getStartPos()) isStartPosBad = true
            }
            if (isStartPosBad) {
              optionsOk = false
              break
            }
            slot.setStartPos(startPos)

            // Read team index
            slotValue = next()
            if (slotValue === '') {
              optionsOk = false
              break
            }
            const team = atoi(slotValue)
            if (team < -1 || team >= MAX_SLOTS / 2) {
              optionsOk = false
              break
            }
            slot.setTeamNumber(team)
            break
          }
          case 'O':
            slot.setState(SlotState.SLOT_OPEN)
            break
          case 'X':
            slot.setState(SlotState.SLOT_CLOSED)
            break
          default:
            optionsOk = false
            break
        }
      }
      for (let behind; (behind = strtok_r(null, ':', pos)) !== null;) {
        if (behind[0] === rulesID) rules = atoi(behind.slice(1))
        else if (behind[0] === proRulesID) proRules = behind.slice(1)
        else if (behind[0] === repairsID) repairs = atoi(behind.slice(1))
        else if (behind[0] === reachID) reach = withinReach(atoi(behind.slice(1)))
        else if (behind[0] === engineID) engine = behind.slice(1)
        else if (behind[0] === balanceID) balance = behind
      }
      if (rules < 0 || rules >= RULES_COUNT || readProRules(proRules) === null || (balance !== '' && readChanges(balance) === null) || repairs < 0 || repairs > REPAIRS) optionsOk = false
    } else {
      optionsOk = false
      break
    }
  }

  if (optionsOk && sawMap && sawMapCRC && sawMapSize && sawSeed && sawSlotlist && sawCRC && (RTS.GENERALS || (sawUseStats && sawSuperweaponRestriction && sawStartingCash && sawOldFactions))) {
    // We were setting the Global Data directly here, but Instead, I'm now
    // first setting the data in game.  We'll set the global data when
    // we start a game.
    if (!game) return true

    for (let i = 0; i < MAX_SLOTS; i++) game.setSlot(i, newSlot[i]!)

    game.setMap(mapName)
    game.setMapCRC(mapCRC)
    game.setMapSize(mapSize)
    game.setMapContentsMask(mapContentsMask)
    game.setSeed(seed)
    game.setCRCInterval(crc)
    game.setUseStats(useStats)
    game.setSuperweaponRestriction(restriction)
    game.setStartingCash(startingCash)
    game.setOldFactionsOnly(oldFactionsOnly)
    game.setRules(rules)
    game.setProRules(proRules)
    game.setBalance(balance)
    game.setReach(reach)
    game.setRepairs(repairs)
    game.setEngine(engine)

    return true
  }

  return false
}

/** Holds information about the skirmish game and the contents of its slot list. */
export class SkirmishGameInfo extends GameInfo implements Snapshot {
  m_skirmishSlot: GameSlot[] = Array.from({ length: MAX_SLOTS }, () => new GameSlot())

  constructor() {
    super()
    for (let i = 0; i < MAX_SLOTS; ++i) this.setSlotPointer(i, this.m_skirmishSlot[i]!)
  }

  crc(_xfer: Xfer): void {}

  xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 2 : 4
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferInt(refTo(this, 'm_preorderMask'))
    xfer.xferInt(refTo(this, 'm_crcInterval'))
    // The reference's repair, as in setCRCInterval.
    if (this.m_crcInterval <= 0) throw new Error('SC_INVALID_DATA')
    xfer.xferBool(refTo(this, 'm_inGame'))
    xfer.xferBool(refTo(this, 'm_inProgress'))
    xfer.xferBool(refTo(this, 'm_surrendered'))
    xfer.xferInt(refTo(this, 'm_gameID'))

    xfer.xferInt(ref<number>(MAX_SLOTS))

    for (let slot = 0; slot < MAX_SLOTS; slot++) {
      const theSlot = this.m_slot[slot]!
      const state = ref<number>(theSlot.getState())
      xfer.xferInt(state)

      const name = ref(theSlot.getName())
      if (version.value >= 2) xfer.xferUnicodeString(name)

      const isAccepted = ref(theSlot.isAccepted())
      xfer.xferBool(isAccepted)

      const isMuted = ref(theSlot.isMuted())
      xfer.xferBool(isMuted)
      theSlot.mute(isMuted.value)

      const color = ref(theSlot.getColor())
      xfer.xferInt(color)

      const startPos = ref(theSlot.getStartPos())
      xfer.xferInt(startPos)

      const playerTemplate = ref(theSlot.getPlayerTemplate())
      xfer.xferInt(playerTemplate)

      const teamNumber = ref(theSlot.getTeamNumber())
      xfer.xferInt(teamNumber)

      const origColor = ref(theSlot.getOriginalColor())
      xfer.xferInt(origColor)

      const origStartPos = ref(theSlot.getOriginalStartPos())
      xfer.xferInt(origStartPos)

      const origPlayerTemplate = ref(theSlot.getOriginalPlayerTemplate())
      xfer.xferInt(origPlayerTemplate)

      if (xfer.getXferMode() === XferMode.XFER_LOAD) {
        theSlot.setState(state.value as SlotState, name.value)
        if (isAccepted.value) theSlot.setAccept()

        theSlot.setPlayerTemplate(origPlayerTemplate.value)
        theSlot.setStartPos(origStartPos.value)
        theSlot.setColor(origColor.value)
        theSlot.saveOffOriginalInfo()

        theSlot.setTeamNumber(teamNumber.value)
        theSlot.setColor(color.value)
        theSlot.setStartPos(startPos.value)
        theSlot.setPlayerTemplate(playerTemplate.value)
      }
    }

    // Ours: a match of many that comes back, perhaps behind a game of eight.
    if (xfer.getXferMode() === XferMode.XFER_LOAD && this.getNumPlayers() > ROWS) G.TheMultiplayerSettings!.addColorsForMany()

    xfer.xferUnsignedInt(refTo(this, 'm_localIP'))

    xfer.xferMapName(refTo(this, 'm_mapName'))
    xfer.xferUnsignedInt(refTo(this, 'm_mapCRC'))
    xfer.xferUnsignedInt(refTo(this, 'm_mapSize'))
    xfer.xferInt(refTo(this, 'm_mapMask'))
    xfer.xferInt(refTo(this, 'm_seed'))

    if (version.value >= 3) {
      xfer.xferUnsignedShort(refTo(this, 'm_superweaponRestriction'))

      if (version.value === 3) {
        // Version 3 had a bool which is now gone
        xfer.xferBool(ref(false))
      }

      xfer.xferSnapshot(this.m_startingCash)
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_superweaponRestriction = 0
      this.m_startingCash.set(G.TheWritableGlobalData!.m_defaultStartingCash)
    }
  }

  loadPostProcess(): void {}
}
