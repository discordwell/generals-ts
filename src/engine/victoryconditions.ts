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

// Translated to TypeScript and changed: VictoryConditions.h and VictoryConditions.cpp.

import {
  AudioEventRTS, VICTORY_BY_EVENTS, G, InGameChatType, KindOfType, MAKE_KINDOF_MASK, MAX_PLAYER_COUNT, MAX_SLOTS, NAMEKEY, type Player, PopulateInGameDiplomacyPopup, ROWS, Relationship, SetInGameChatType, SubsystemInterface,
  VictoryType,
} from './all.ts'

const { VICTORY_NOBUILDINGS, VICTORY_NOUNITS } = VictoryType

/** The sound that VictoryConditions::update keeps. */
export const VictoryConditionsFile = { leftGameSound: null as AudioEventRTS | null }

/** What hasSinglePlayerBeenDefeated makes anew in each call. Nobody changes it. */
const mask = MAKE_KINDOF_MASK(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)

function areAllies(p1: Player, p2: Player): boolean {
  return p1 !== p2 && p1.getRelationship(p2.getDefaultTeam()) === Relationship.ALLIES && p2.getRelationship(p1.getDefaultTeam()) === Relationship.ALLIES
}

export abstract class VictoryConditionsInterface extends SubsystemInterface {
  /** Bits of VictoryType. */
  m_victoryConditions: number = 0

  abstract override init(): void
  abstract override reset(): void
  abstract override update(): void

  setVictoryConditions(victoryConditions: number): void { this.m_victoryConditions = victoryConditions }

  /** has a specific player and his allies won? */
  abstract hasAchievedVictory(player: Player | null): boolean
  /** has a specific player and his allies lost? */
  abstract hasBeenDefeated(player: Player | null): boolean
  /** has a specific player lost? */
  abstract hasSinglePlayerBeenDefeated(player: Player | null): boolean

  /** players have been created - cache the ones of interest */
  abstract cachePlayerPtrs(): void
  /** a game is loaded: who has fallen already? */
  abstract keepFallen(): void

  abstract isLocalAlliedVictory(): boolean
  abstract isLocalAlliedDefeat(): boolean
  abstract isLocalDefeat(): boolean
  /** Am I an observer? (need this for scripts) */
  abstract amIObserver(): boolean
}

export class VictoryConditions extends VictoryConditionsInterface {
  m_players: (Player | null)[] = new Array<Player | null>(MAX_PLAYER_COUNT).fill(null)
  m_localSlotNum: number = -1
  m_isDefeated: boolean[] = new Array<boolean>(MAX_PLAYER_COUNT).fill(false)
  /** prevents condition from being signaled each frame */
  m_localPlayerDefeated: boolean = false
  /** prevents condition from being signaled each frame */
  m_singleAllianceRemaining: boolean = false
  m_isObserver: boolean = false

  constructor() {
    super()
    this.reset()
  }

  override init(): void {
    this.reset()
  }

  override reset(): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_players[i] = null
      this.m_isDefeated[i] = false
    }
    this.m_localSlotNum = -1

    this.m_localPlayerDefeated = false
    this.m_singleAllianceRemaining = false
    this.m_isObserver = false

    this.m_victoryConditions = VICTORY_NOBUILDINGS | VICTORY_NOUNITS
  }

  override update(): void {
    if (!G.TheRecorder!.isMultiplayer() || (this.m_localSlotNum === -1 && !this.m_isObserver)) return

    // Check for a single winning alliance
    if (!this.m_singleAllianceRemaining) {
      let multipleAlliances = false
      let alive: Player | null = null
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const player = this.m_players[i]
        if (player && !this.hasSinglePlayerBeenDefeated(player)) {
          if (alive) {
            // check to verify they are on the same team
            if (!areAllies(alive, player)) {
              multipleAlliances = true
              break
            }
          } else {
            alive = player // save this pointer to check against
          }
        }
      }

      if (!multipleAlliances) {
        this.m_singleAllianceRemaining = true // don't check again
      }
    }

    // check for player eliminations
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      const p = this.m_players[i]
      if (p && !this.m_isDefeated[i] && this.hasSinglePlayerBeenDefeated(p)) {
        this.m_isDefeated[i] = true
        if (G.TheGameLogic!.getFrame() > 1) {
          G.ThePartitionManager!.revealMapForPlayerPermanently(p.getPlayerIndex())
          G.TheGameClient!.updateFakeDrawables()

          G.TheInGameUI!.message_AsciiString('GUI:PlayerHasBeenDefeated', p.getPlayerDisplayName())
          // People are boneheads. Also play a sound
          G.TheAudio!.addAudioEvent(VictoryConditionsFile.leftGameSound ??= new AudioEventRTS('GUIMessageReceived'))
        }

        for (let idx = 0; idx < MAX_SLOTS; ++idx) {
          if (p.getPlayerNameKey() === NAMEKEY(`player${idx}`)) {
            const slot = G.TheGameInfo ? G.TheGameInfo.getSlot(idx) : null
            if (slot && slot.isAI()) slot.setLastFrameInGame(G.TheGameLogic!.getFrame())
          }
        }

        // destroy any remaining units (infantry if its a short game, for example)
        p.killPlayer()
        PopulateInGameDiplomacyPopup()
      }
    }

    // Check if the local player has been eliminated
    if (!this.m_localPlayerDefeated && !this.m_isObserver) {
      const localPlayer = this.m_players[this.m_localSlotNum]!
      if (this.hasSinglePlayerBeenDefeated(localPlayer)) {
        this.m_localPlayerDefeated = true // don't check again
        G.TheRadar!.forceOn(true)
        SetInGameChatType(InGameChatType.INGAME_CHAT_EVERYONE) // can't chat to allies after death.  Only to other observers.
      }
    }
  }

  /**
   * Not in the C++, where whoever had fallen before a game was saved is beaten once more when it is loaded, with a line of words and a sound: of eight that is at most seven, of sixty-four some fifty at once. With
   * eight it stays so. Of who sits here the usual way goes on, which shows him the map.
   */
  keepFallen(): void {
    if (this.m_players.filter(Boolean).length <= ROWS) return
    for (const [i, player] of this.m_players.entries()) if (player && !player.isLocalPlayer() && player.m_isPlayerDead) this.m_isDefeated[i] = true
  }

  /**
   * Not in the C++: what is shown goes on from an earlier moment, when more than one side was alive. So whoever gave up as the last one and then sees the rest minutes late is alive there again, and would have won: of all others only the
   * winner was left, and that was not asked again.
   */
  goBack(): void { this.m_singleAllianceRemaining = false }

  hasAchievedVictory(player: Player | null): boolean {
    if (!player) return false

    if (this.m_singleAllianceRemaining) {
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const other = this.m_players[i]
        if (other && !this.hasSinglePlayerBeenDefeated(other) && (player === other || areAllies(other, player))) return true
      }
    }

    return false
  }

  hasBeenDefeated(player: Player | null): boolean {
    if (!player) return false

    if (this.m_singleAllianceRemaining && !this.hasAchievedVictory(player)) return true

    return false
  }

  hasSinglePlayerBeenDefeated(player: Player | null): boolean {
    if (!player) return false

    if (this.m_victoryConditions & VICTORY_NOUNITS && this.m_victoryConditions & VICTORY_NOBUILDINGS) {
      if (!player.hasAnyObjects()) return true
    } else if (this.m_victoryConditions & VICTORY_NOUNITS) {
      if (!player.hasAnyUnits()) return true
    } else if (this.m_victoryConditions & VICTORY_NOBUILDINGS) {
      if (!player.hasAnyBuildings_KindOfMaskType(mask)) return true
    } else if (this.m_victoryConditions === VICTORY_BY_EVENTS && player.m_isPlayerDead) return true

    return false
  }

  cachePlayerPtrs(): void {
    if (!G.TheRecorder!.isMultiplayer()) return

    let playerCount = 0
    const civTemplate = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionCivilian'))
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      const player = G.ThePlayerList!.getNthPlayer(i)
      if (player && player !== G.ThePlayerList!.getNeutralPlayer() && player.getPlayerTemplate() && player.getPlayerTemplate() !== civTemplate && !player.isPlayerObserver()) {
        this.m_players[playerCount] = player
        if (player.isLocalPlayer()) this.m_localSlotNum = playerCount
        ++playerCount
      }
    }
    while (playerCount < MAX_PLAYER_COUNT) this.m_players[playerCount++] = null

    if (this.m_localSlotNum < 0) {
      this.m_localPlayerDefeated = true // if we have no local player, don't check for defeat
      G.TheRadar!.forceOn(true)
      this.m_isObserver = true
    }
  }

  // In a single player game m_localSlotNum stays -1. Nobody has won or lost there, whatever the C++ reads in front of the array.

  isLocalAlliedVictory(): boolean {
    if (this.m_isObserver) return false

    return this.hasAchievedVictory(this.m_players[this.m_localSlotNum] ?? null)
  }

  isLocalAlliedDefeat(): boolean {
    if (this.m_isObserver) return this.m_singleAllianceRemaining

    return this.hasBeenDefeated(this.m_players[this.m_localSlotNum] ?? null)
  }

  isLocalDefeat(): boolean {
    if (this.m_isObserver) return false

    return this.m_localPlayerDefeated
  }

  amIObserver(): boolean { return this.m_isObserver }
}

export function createVictoryConditions(): VictoryConditionsInterface {
  return new VictoryConditions()
}
