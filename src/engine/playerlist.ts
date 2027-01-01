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

// Translated to TypeScript and changed: PlayerList.h and PlayerList.cpp.

import {
  AllowPlayerRelationship, type Dict, G, MAX_PLAYER_COUNT, NAMEKEY, type NameKeyType, Player, PlayerType, type Ref, Relationship, type Snapshot, SubsystemInterface, type Team,
  TheKey_multiplayerIsLocal, TheKey_playerAllies, TheKey_playerEnemies, TheKey_playerIsHuman, TheKey_playerName, type Xfer, nextToken, ref, refTo,
} from './all.ts'

/** This is a singleton class that maintains the list of Players. */
export class PlayerList extends SubsystemInterface implements Snapshot {
  m_local: Player | null = null
  m_playerCount: number = 0
  m_players: Player[] = []

  constructor() {
    super()
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) this.m_players[i] = new Player(i)
    this.init()
  }

  /** The total number of players (including the neutral player). */
  getPlayerCount(): number { return this.m_playerCount }

  getNthPlayer(i: number): Player | null {
    if (i < 0 || i >= MAX_PLAYER_COUNT) return null
    return this.m_players[i]!
  }

  /** There is always a player that is "neutral" to all other players, so that everything has a player. */
  getNeutralPlayer(): Player | null { return this.m_players[0]! }

  findPlayerWithNameKey(key: NameKeyType): Player | null {
    for (let i = 0; i < this.m_playerCount; i++) {
      if (this.m_players[i]!.getPlayerNameKey() === key) return this.m_players[i]!
    }
    return null
  }

  getLocalPlayer(): Player | null { return this.m_local }

  override reset(): void {
    // The reference's repair, Player::deletePlayerAI: the computer's players go before the teams that they point to.
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) {
      this.m_players[i]!.m_ai?.destroy()
      this.m_players[i]!.m_ai = null
    }

    G.TheTeamFactory!.clear() // cleans up energy, among other things
    this.init()
  }

  /** Not in the C++: does a computer play a side in this skirmish? */
  hasComputer(): boolean {
    for (let i = 0; i < this.m_playerCount; i++) if (this.m_players[i]!.isSkirmishAIPlayer()) return true
    return false
  }

  /** called during GameLogic::startNewGame() */
  newGame(): void {
    // first, re-init ourselves.
    this.reset()

    // ok, now create the rest of players we need.
    let setLocal = false
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const d: Dict = G.TheSidesList!.getSideInfo(i)!.getDict()!
      const pname = d.getAsciiString(TheKey_playerName.key())
      if (pname === '') continue // it's neutral, which we've already done, so skip it.

      const p = this.m_players[this.m_playerCount++]!
      p.initFromDict(d)

      // Multiplayer override
      if (d.getBool(TheKey_multiplayerIsLocal.key())) {
        this.setLocalPlayer(p)
        setLocal = true
      }

      if (!setLocal && (!G.TheNetwork || G.TheCrew) && d.getBool(TheKey_playerIsHuman.key())) {
        this.setLocalPlayer(p)
        setLocal = true
      }

      // Set the build list.
      p.setBuildList(G.TheSidesList!.getSideInfo(i)!.getBuildList())
      // Build list is attached to player now, so release it from the side info.
      G.TheSidesList!.getSideInfo(i)!.releaseBuildList()
    }

    // Somebody who watches a game over a network sees it as one does a recording.
    if (!setLocal && G.TheNetwork && !G.TheCrew) {
      this.setLocalPlayer(this.findPlayerWithNameKey(NAMEKEY('ReplayObserver')))
      setLocal = true
    }

    if (!setLocal) {
      for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
        const p = this.getNthPlayer(i)!
        if (p !== this.getNeutralPlayer()) {
          p.setPlayerType(PlayerType.PLAYER_HUMAN, false)
          this.setLocalPlayer(p)
          setLocal = true
          break
        }
      }
    }

    // must reset teams *after* creating players.
    G.TheTeamFactory!.initFromSides(G.TheSidesList!)

    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const d: Dict = G.TheSidesList!.getSideInfo(i)!.getDict()!
      const p = this.findPlayerWithNameKey(NAMEKEY(d.getAsciiString(TheKey_playerName.key())))!

      const tok = ref('')

      const enemies = ref(d.getAsciiString(TheKey_playerEnemies.key()))
      while (nextToken(enemies, tok)) {
        const p2 = this.findPlayerWithNameKey(NAMEKEY(tok.value))
        if (p2) p.setPlayerRelationship(p2, Relationship.ENEMIES)
      }

      const allies = ref(d.getAsciiString(TheKey_playerAllies.key()))
      while (nextToken(allies, tok)) {
        const p2 = this.findPlayerWithNameKey(NAMEKEY(tok.value))
        if (p2) p.setPlayerRelationship(p2, Relationship.ALLIES)
      }

      // finally, make sure self & neutral are correct.
      p.setPlayerRelationship(p, Relationship.ALLIES)
      if (p !== this.getNeutralPlayer()) p.setPlayerRelationship(this.getNeutralPlayer(), Relationship.NEUTRAL)

      p.setDefaultTeam()
    }
  }

  override init(): void {
    this.m_playerCount = 1
    this.m_players[0]!.init(null)

    for (let i = 1; i < MAX_PLAYER_COUNT; i++) this.m_players[i]!.init(null)

    // call setLocalPlayer so that becomingLocalPlayer() gets called appropriately
    this.setLocalPlayer(this.m_players[0]!)
  }

  override update(): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) this.m_players[i]!.update()
  }

  /** Called after a new map is loaded. */
  newMap(): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) this.m_players[i]!.newMap()
  }

  teamAboutToBeDeleted(team: Team | null): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) this.m_players[i]!.removeTeamRelationship(team)
  }

  updateTeamStates(): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) this.m_players[i]!.updateTeamStates()
  }

  validateTeam(owner: string): Team | null {
    // owner could be a player or team. first, check team names.
    let t = G.TheTeamFactory!.findTeam(owner)
    if (!t) t = this.getNeutralPlayer()!.getDefaultTeam()
    return t
  }

  /** can't set local player to null -- if you try, you get neutral. */
  setLocalPlayer(player: Player | null): void {
    if (player === null) player = this.getNeutralPlayer()!

    if (player !== this.m_local) {
      // m_local can be null the very first time we call this.
      if (this.m_local) this.m_local.becomingLocalPlayer(false)
      this.m_local = player
      player.becomingLocalPlayer(true)
    }
  }

  getPlayerFromMask(mask: number): Player | null {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) {
      const player = this.getNthPlayer(i)
      if (player && player.getPlayerMask() === mask) return player
    }

    return null // mask not found
  }

  /** Get each player in numerical order that this mask represents. The player's mask is taken out of maskToAdjust. */
  getEachPlayerFromMask(maskToAdjust: Ref<number>): Player | null {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) {
      const player = this.getNthPlayer(i)
      if (player && (player.getPlayerMask() & maskToAdjust.value) !== 0) {
        maskToAdjust.value &= ~player.getPlayerMask()
        return player
      }
    }

    maskToAdjust.value = 0
    return null // mask not found
  }

  /** The players who srcPlayer considers to have one of the relationships in allowedRelationships, which is a bitwise OR of AllowPlayerRelationship flags. */
  getPlayersWithRelationship(srcPlayerIndex: number, allowedRelationships: number): number {
    let retVal = 0

    if (allowedRelationships === 0) return retVal

    const srcPlayer = this.getNthPlayer(srcPlayerIndex)
    if (!srcPlayer) return retVal

    if (allowedRelationships & AllowPlayerRelationship.ALLOW_SAME_PLAYER) retVal |= srcPlayer.getPlayerMask()

    for (let i = 0; i < this.getPlayerCount(); ++i) {
      const player = this.getNthPlayer(i)
      if (!player) continue

      if (player === srcPlayer) continue

      switch (srcPlayer.getRelationship(player.getDefaultTeam())) {
        case Relationship.ENEMIES:
          if (allowedRelationships & AllowPlayerRelationship.ALLOW_ENEMIES) retVal |= player.getPlayerMask()
          break
        case Relationship.ALLIES:
          if (allowedRelationships & AllowPlayerRelationship.ALLOW_ALLIES) retVal |= player.getPlayerMask()
          break
        case Relationship.NEUTRAL:
          if (allowedRelationships & AllowPlayerRelationship.ALLOW_NEUTRAL) retVal |= player.getPlayerMask()
          break
      }
    }

    return retVal
  }

  crc(xfer: Xfer): void {
    xfer.xferInt(refTo(this, 'm_playerCount'))

    for (let i = 0; i < this.m_playerCount; ++i) xfer.xferSnapshot(this.m_players[i]!)
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer the player count
    const playerCount = ref(this.m_playerCount)
    xfer.xferInt(playerCount)

    // sanity, the player count read from the file should match our player count that was setup from the bare bones map load since that data can't change during run time
    if (playerCount.value !== this.m_playerCount) throw new Error('SC_INVALID_DATA')

    // xfer each of the player data
    for (let i = 0; i < playerCount.value; ++i) xfer.xferSnapshot(this.m_players[i]!)
  }

  loadPostProcess(): void {}
}
