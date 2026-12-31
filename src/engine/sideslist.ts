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

// Translated to TypeScript and changed: SidesList.h, SidesList.cpp.

import {
  type AISideBuildList, BuildListInfo_MAX_RESOURCE_GATHERERS, BuildListInfo_UNLIMITED_REBUILDS, CachedFileInputStream, Coord2D, Coord3D, type DataChunkInfo, DataChunkInput, type DataChunkOutput, Dict,
  type FieldParse, G, INI, MAX_PLAYER_COUNT, ObjectID, type Ref, ScriptList, type Shadow, Snapshot, SubsystemInterface, TheKey_playerAllies, TheKey_playerDisplayName, TheKey_playerEnemies,
  TheKey_playerFaction, TheKey_playerIsHuman, TheKey_playerName, TheKey_teamIsSingleton, TheKey_teamName, TheKey_teamOwner, type Xfer, nextToken, ref, refTo, translate_AsciiString,
} from './all.ts'

const K_SIDES_DATA_VERSION_2 = 2 // includes Team list.
const K_SIDES_DATA_VERSION_3 = 3 // includes Team list.

const K_PLAYERS_NAMES_FOR_SCRIPTS_VERSION_2 = 2

const UNLIMITED_REBUILDS = BuildListInfo_UNLIMITED_REBUILDS >>> 0

/** The variables of the file. */
export const SidesListFile = {
  static_readPlayerNames: new Array<string>(MAX_PLAYER_COUNT).fill(''),
}

/** A side corresponds to a Player in the game. */
export class SidesInfo {
  /** linked list. */
  m_pBuildList: BuildListInfo | null = null
  /** general player dict. */
  m_dict = new Dict()
  /** linked list. */
  m_scripts: ScriptList | null = null

  /** The copy constructor. */
  clone(): SidesInfo {
    return new SidesInfo().set(this)
  }

  destroy(): void {
    this.clear()
    this.m_dict.destroy()
  }

  init(d: Dict | null): void {
    this.m_pBuildList?.destroy()
    this.m_pBuildList = null
    this.m_dict.clear()
    this.m_scripts?.destroy()
    this.m_scripts = null
    if (d) this.m_dict.set(d)
  }

  clear(): void { this.init(null) }

  getDict(): Dict { return this.m_dict }

  /** operator= */
  set(that: SidesInfo): this {
    if (this !== that) {
      this.clear()
      this.m_dict.set(that.m_dict)

      let thisBLTail: BuildListInfo | null = null
      for (let thatBL = that.m_pBuildList; thatBL; thatBL = thatBL.getNext()) {
        const thisBL: BuildListInfo = new BuildListInfo().set(thatBL)
        thisBL.setNextBuildList(null)

        if (thisBLTail) thisBLTail.setNextBuildList(thisBL)
        else this.m_pBuildList = thisBL

        thisBLTail = thisBL
      }

      if (that.m_scripts) this.m_scripts = that.m_scripts.duplicate()
      else this.m_scripts = null
    }
    return this
  }

  /** Adds a build list entry as the nth entry. */
  addToBuildList(pBuildList: BuildListInfo, position: number): void {
    let pCur: BuildListInfo | null = null
    while (position) {
      position--
      if (pCur === null) {
        pCur = this.m_pBuildList
      } else {
        if (pCur.getNext()) pCur = pCur.getNext()
        else break // at end of list.
      }
    }
    if (pCur === null) {
      // add to front of list.
      pBuildList.setNextBuildList(this.m_pBuildList)
      this.m_pBuildList = pBuildList
    } else {
      pBuildList.setNextBuildList(pCur.getNext())
      pCur.setNextBuildList(pBuildList)
    }
  }

  /** Reorders a build list entry as the nth entry. */
  reorderInBuildList(pBuildList: BuildListInfo, newPosition: number): void {
    this.removeFromBuildList(pBuildList)
    this.addToBuildList(pBuildList, newPosition)
  }

  /** Removes a build list entry. Returns the position in the list that the item occupied. */
  removeFromBuildList(pBuildList: BuildListInfo | null): number {
    if (pBuildList === null) return 0

    let position = 0

    if (pBuildList === this.m_pBuildList) {
      // First item in list, so update head.
      this.m_pBuildList = pBuildList.getNext()
    } else {
      position = 1
      // Not the first item, so find the preceding list element.
      let pPrev = this.m_pBuildList
      while (pPrev && pPrev.getNext() !== pBuildList) {
        pPrev = pPrev.getNext()
        position++
      }
      if (pPrev) pPrev.setNextBuildList(pBuildList.getNext())
    }
    pBuildList.setNextBuildList(null)
    return position
  }

  getBuildList(): BuildListInfo | null { return this.m_pBuildList }
  /** Used when the build list is passed to class Player. */
  releaseBuildList(): void { this.m_pBuildList = null }
  getScriptList(): ScriptList | null { return this.m_scripts }
  setScriptList(pScriptList: ScriptList | null): void { this.m_scripts = pScriptList }
}

export class TeamsInfo {
  m_dict = new Dict()

  destroy(): void { this.m_dict.destroy() }
  /** operator= */
  set(that: TeamsInfo): this {
    this.m_dict.set(that.m_dict)
    return this
  }
  getDict(): Dict { return this.m_dict }
  init(d: Dict | null): void {
    this.m_dict.clear()
    if (d) this.m_dict.set(d)
  }
  clear(): void { this.init(null) }
}

/** a wrapper class to make this a little cleaner. */
export class TeamsInfoRec {
  m_numTeams = 0
  m_numTeamsAllocated = 0
  m_teams: TeamsInfo[] | null = null

  /** The copy constructor. */
  clone(): TeamsInfoRec {
    return new TeamsInfoRec().set(this)
  }

  destroy(): void {
    this.clear()
  }

  /** operator= */
  set(that: TeamsInfoRec): this {
    if (this !== that) {
      this.clear()
      for (let i = 0; i < that.m_numTeams; i++) this.addTeam(that.m_teams![i]!.getDict())
    }
    return this
  }

  clear(): void {
    for (let i = 0; i < this.m_numTeamsAllocated; i++) this.m_teams![i]!.clear()

    this.m_numTeams = 0
    this.m_numTeamsAllocated = 0
    this.m_teams = null
  }

  findTeamInfo(name: string, index: Ref<number> | null): TeamsInfo | null {
    for (let i = 0; i < this.m_numTeams; i++) {
      if (this.m_teams![i]!.getDict().getAsciiString(TheKey_teamName.key()) === name) {
        if (index) index.value = i
        return this.m_teams![i]!
      }
    }
    return null
  }

  addTeam(d: Dict | null): void {
    const TEAM_ALLOC_CHUNK = 8 // how many teams to alloc at a time

    if (this.m_numTeams >= this.m_numTeamsAllocated) {
      const nti = Array.from({ length: this.m_numTeamsAllocated + TEAM_ALLOC_CHUNK }, () => new TeamsInfo())

      for (let i = 0; i < this.m_numTeams; i++) nti[i]!.set(this.m_teams![i]!)

      this.m_teams?.forEach(team => team.destroy())

      this.m_teams = nti
      this.m_numTeamsAllocated += TEAM_ALLOC_CHUNK
    }

    this.m_teams![this.m_numTeams++]!.init(d)
  }

  removeTeam(i: number): void {
    if (i < 0 || i >= this.m_numTeams || this.m_numTeams <= 1) return

    for (; i < this.m_numTeams - 1; i++) this.m_teams![i]!.set(this.m_teams![i + 1]!)

    for (; i < this.m_numTeamsAllocated; i++) this.m_teams![i]!.clear()

    --this.m_numTeams
  }

  getNumTeams(): number { return this.m_numTeams }
  getTeamInfo(team: number): TeamsInfo {
    if (team >= 0 && team < this.m_numTeams) return this.m_teams![team]!
    throw new Error('ERROR_BAD_ARG')
  }
}

/** read players names data chunk. */
function ParsePlayersDataChunk(file: DataChunkInput, info: DataChunkInfo, _userData: unknown): boolean {
  let readDicts = 0
  if (info.version >= K_PLAYERS_NAMES_FOR_SCRIPTS_VERSION_2) readDicts = file.readInt()
  const numNames = file.readInt()
  for (let i = 0; i < numNames; i++) {
    if (i >= MAX_PLAYER_COUNT) break
    SidesListFile.static_readPlayerNames[i] = file.readAsciiString()
    if (readDicts) file.readDict()
  }
  return true
}

/** read teams data chunk. */
function ParseTeamsDataChunk(file: DataChunkInput, _info: DataChunkInfo, userData: unknown): boolean {
  const sides = userData as SidesList
  while (!file.atEndOfChunk()) {
    const teamDict = file.readDict()
    teamDict.getAsciiString(TheKey_teamName.key()) // The C++ only logs this name, but the key gets its number here if it has none yet.
    const player = teamDict.getAsciiString(TheKey_teamOwner.key())
    // player exists, so just add it.
    if (sides.findSkirmishSideInfo(player)) sides.addSkirmishTeam(teamDict)
  }
  return true
}

/** The list of Sides. */
export class SidesList extends SubsystemInterface implements Snapshot {
  m_numSides = 0
  m_sides: SidesInfo[] = Array.from({ length: MAX_PLAYER_COUNT }, () => new SidesInfo())

  m_numSkirmishSides = 0
  m_skirmishSides: SidesInfo[] = Array.from({ length: MAX_PLAYER_COUNT }, () => new SidesInfo())

  m_teamrec = new TeamsInfoRec()
  m_skirmishTeamrec = new TeamsInfoRec()

  override destroy(): void {
    this.m_skirmishTeamrec.destroy()
    this.m_teamrec.destroy()
    for (const side of this.m_skirmishSides) side.destroy()
    for (const side of this.m_sides) side.destroy()
    super.destroy()
  }

  override init(): void {}
  override update(): void {}

  override reset(): void {
    this.clear()
  }

  clear(): void {
    this.emptySides()
    this.emptyTeams()
  }

  /** read a Sides chunk. See WriteSidesDataChunk for the writer. */
  static ParseSidesDataChunk(file: DataChunkInput, info: DataChunkInfo, _userData: unknown): boolean {
    const TheSidesList = G.TheSidesList
    if (TheSidesList === null) return false

    TheSidesList.clear()
    let count = file.readInt()
    TheSidesList.emptySides()
    for (let i = 0; i < count; i++) {
      if (i >= MAX_PLAYER_COUNT) break
      const d = file.readDict()
      TheSidesList.addSide(d)
      const count = file.readInt()
      for (let j = 0; j < count; j++) {
        const pBuildList = new BuildListInfo()
        pBuildList.setBuildingName(file.readAsciiString())
        pBuildList.setTemplateName(file.readAsciiString())
        const loc = new Coord3D()
        loc.x = file.readReal()
        loc.y = file.readReal()
        loc.z = file.readReal()
        loc.z = 0 // force to ground level
        pBuildList.setLocation(loc)
        pBuildList.setAngle(file.readReal())
        pBuildList.setInitiallyBuilt(file.readByte() !== 0)
        pBuildList.setNumRebuilds(file.readInt())
        if (info.version >= K_SIDES_DATA_VERSION_3) {
          pBuildList.setScript(file.readAsciiString())
          pBuildList.setHealth(file.readInt())
          pBuildList.setWhiner(file.readByte() !== 0)
          pBuildList.setUnsellable(file.readByte() !== 0)
          pBuildList.setRepairable(file.readByte() !== 0)
        }
        TheSidesList.getSideInfo(i).addToBuildList(pBuildList, j)
      }
    }
    if (info.version >= K_SIDES_DATA_VERSION_2) {
      count = file.readInt()
      TheSidesList.emptyTeams()
      for (let i = 0; i < count; i++) {
        const d = file.readDict()
        TheSidesList.addTeam(d)
      }
    }

    file.registerParser('PlayerScriptsList', info.label, ScriptList.ParseScriptsDataChunk)
    if (!file.parse(null)) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    const scripts = new Array<ScriptList | null>(MAX_PLAYER_COUNT).fill(null)
    count = ScriptList.getReadScripts(scripts)
    for (let i = 0; i < count; i++) {
      if (i < TheSidesList.getNumSides()) {
        TheSidesList.getSideInfo(i).getScriptList()?.destroy()
        TheSidesList.getSideInfo(i).setScriptList(scripts[i]!)
        scripts[i] = null
      } else {
        // Read in more players worth than we have.
        scripts[i]?.destroy()
        scripts[i] = null
      }
    }
    TheSidesList.validateSides()

    return true
  }

  /** Writes a Sides chunk. See ParseSidesDataChunk for the reader. */
  static WriteSidesDataChunk(chunkWriter: DataChunkOutput): void {
    const TheSidesList = G.TheSidesList
    if (TheSidesList === null) return
    chunkWriter.openDataChunk('SidesList', K_SIDES_DATA_VERSION_3)

    chunkWriter.writeInt(TheSidesList.getNumSides())
    for (let i = 0; i < TheSidesList.getNumSides(); i++) {
      chunkWriter.writeDict(TheSidesList.getSideInfo(i).getDict())
      let pBuildList = TheSidesList.getSideInfo(i).getBuildList()
      let count = 0
      while (pBuildList) {
        count++
        pBuildList = pBuildList.getNext()
      }
      chunkWriter.writeInt(count)
      pBuildList = TheSidesList.getSideInfo(i).getBuildList()
      while (pBuildList) {
        chunkWriter.writeAsciiString(pBuildList.getBuildingName())
        chunkWriter.writeAsciiString(pBuildList.getTemplateName())
        chunkWriter.writeReal(pBuildList.getLocation().x)
        chunkWriter.writeReal(pBuildList.getLocation().y)
        chunkWriter.writeReal(pBuildList.getLocation().z)
        chunkWriter.writeReal(pBuildList.getAngle())
        chunkWriter.writeByte(pBuildList.isInitiallyBuilt() ? 1 : 0)
        chunkWriter.writeInt(pBuildList.getNumRebuilds())
        // BEGIN stuff new to K_SIDES_DATA_VERSION_3
        chunkWriter.writeAsciiString(pBuildList.getScript())
        chunkWriter.writeInt(pBuildList.getHealth())
        chunkWriter.writeByte(pBuildList.getWhiner() ? 1 : 0)
        chunkWriter.writeByte(pBuildList.getUnsellable() ? 1 : 0)
        chunkWriter.writeByte(pBuildList.getRepairable() ? 1 : 0)
        // END stuff new to K_SIDES_DATA_VERSION_3

        pBuildList = pBuildList.getNext()
      }
    }

    // BEGIN stuff new to K_SIDES_DATA_VERSION_2
    chunkWriter.writeInt(TheSidesList.getNumTeams())
    for (let i = 0; i < TheSidesList.getNumTeams(); i++) chunkWriter.writeDict(TheSidesList.getTeamInfo(i).getDict())
    // END stuff new to K_SIDES_DATA_VERSION_2

    const scripts = new Array<ScriptList | null>(MAX_PLAYER_COUNT).fill(null)
    for (let i = 0; i < TheSidesList.getNumSides(); i++) scripts[i] = TheSidesList.getSideInfo(i).getScriptList()
    ScriptList.WriteScriptsDataChunk(chunkWriter, scripts, TheSidesList.getNumSides())
    chunkWriter.closeDataChunk()

    TheSidesList.validateSides()
  }

  findTeamInfo(name: string, index: Ref<number> | null = null): TeamsInfo | null {
    return this.m_teamrec.findTeamInfo(name, index)
  }

  findSideInfo(name: string, index: Ref<number> | null = null): SidesInfo | null {
    for (let i = 0; i < this.m_numSides; i++) {
      if (this.m_sides[i]!.getDict().getAsciiString(TheKey_playerName.key()) === name) {
        if (index) index.value = i
        return this.m_sides[i]!
      }
    }
    return null
  }

  findSkirmishSideInfo(name: string, index: Ref<number> | null = null): SidesInfo | null {
    for (let i = 0; i < this.m_numSkirmishSides; i++) {
      if (this.m_skirmishSides[i]!.getDict().getAsciiString(TheKey_playerName.key()) === name) {
        if (index) index.value = i
        return this.m_skirmishSides[i]!
      }
    }
    return null
  }

  /** After a map is loaded, save & clear any players. */
  prepareForMP_or_Skirmish(): void {
    this.m_skirmishTeamrec.clear()
    for (let i = 0; i < this.getNumTeams(); i++) {
      const tdict = this.getTeamInfo(i).getDict()
      this.m_skirmishTeamrec.addTeam(tdict)
    }
    this.m_teamrec.clear()

    for (let i = 0; i < MAX_PLAYER_COUNT; i++) this.m_skirmishSides[i]!.clear()
    this.m_numSkirmishSides = 0

    for (let i = 0; i < this.m_numSides; i++) {
      this.m_skirmishSides[this.m_numSkirmishSides]!.set(this.m_sides[i]!)
      this.m_numSkirmishSides++
      // Don't remove FactionCivilian.
      if (this.m_sides[i]!.getDict().getAsciiString(TheKey_playerFaction.key()) === 'FactionCivilian') continue
      if (this.m_numSides === 1) break // can't remove the last side.
      this.removeSide(i)
      i--
    }
    let gotScripts = false
    for (let i = 0; i < this.m_numSkirmishSides; i++) {
      // Don't consider FactionCivilian.
      if (this.m_skirmishSides[i]!.getDict().getAsciiString(TheKey_playerFaction.key()) === 'FactionCivilian') continue
      const scripts = this.m_skirmishSides[i]!.getScriptList()
      if (scripts === null) continue
      if (scripts.getScript() !== null || scripts.getScriptGroup() !== null) gotScripts = true
    }
    if (!gotScripts) {
      const path = 'data\\Scripts\\SkirmishScripts.scb'
      this.m_skirmishTeamrec.clear()
      const theInputStream = new CachedFileInputStream()
      if (theInputStream.open(path)) {
        const file = new DataChunkInput(theInputStream)
        file.registerParser('PlayerScriptsList', '', ScriptList.ParseScriptsDataChunk)
        file.registerParser('ScriptsPlayers', '', ParsePlayersDataChunk)
        file.registerParser('ScriptTeams', '', ParseTeamsDataChunk)
        if (!file.parse(this)) return
        const scripts = new Array<ScriptList | null>(MAX_PLAYER_COUNT).fill(null)
        const count = ScriptList.getReadScripts(scripts)
        for (let i = 0; i < count; i++) {
          let curSide = -1
          for (let j = 0; j < this.m_numSkirmishSides; j++) {
            const name = this.getSkirmishSideInfo(j).getDict().getAsciiString(TheKey_playerName.key())
            if (name === SidesListFile.static_readPlayerNames[i]) {
              curSide = j
              break
            }
          }
          if (curSide === -1) {
            scripts[i]?.destroy()
            scripts[i] = null
            continue
          }

          const pSL = this.getSkirmishSideInfo(curSide).getScriptList()
          this.getSkirmishSideInfo(curSide).setScriptList(scripts[i]!)
          scripts[i] = null
          pSL?.destroy()
        }
        SidesListFile.static_readPlayerNames.fill('')
      }
    }
  }

  isPlayerDefaultTeam(t: TeamsInfo): boolean {
    // if our name is "teamfoo" and there is a player named "foo", we are a player-default team.
    const tname = t.getDict().getAsciiString(TheKey_teamName.key())
    if (tname.startsWith('team')) {
      const rest = tname.slice(4)
      for (let j = 0; j < this.m_numSides; j++) {
        const pname = this.m_sides[j]!.getDict().getAsciiString(TheKey_playerName.key())
        if (pname === rest) return true
      }
    }
    return false
  }

  emptySides(): void {
    this.m_numSides = 0
    this.m_numSkirmishSides = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) {
      this.m_sides[i]!.clear()
      this.m_skirmishSides[i]!.clear()
    }
  }

  emptyTeams(): void {
    this.m_teamrec.clear()
    this.m_skirmishTeamrec.clear()
  }

  addSide(d: Dict | null): void {
    if (this.m_numSides < MAX_PLAYER_COUNT) this.m_sides[this.m_numSides++]!.init(d)
  }

  addTeam(d: Dict | null): void {
    this.m_teamrec.addTeam(d)
  }

  addSkirmishTeam(d: Dict | null): void {
    this.m_skirmishTeamrec.addTeam(d)
  }

  removeSide(i: number): void {
    if (i < 0 || i >= this.m_numSides || this.m_numSides <= 1) return

    for (; i < this.m_numSides - 1; i++) this.m_sides[i]!.set(this.m_sides[i + 1]!)

    for (; i < MAX_PLAYER_COUNT; i++) this.m_sides[i]!.clear()

    --this.m_numSides
  }

  removeTeam(i: number): void {
    this.m_teamrec.removeTeam(i)
  }

  validateAllyEnemyList(tname: string, allies: Ref<string>): boolean {
    // owners/allies/enemies must be players.

    let modified = false

    const str = ref(allies.value), token = ref('')
    let newstr = ''
    while (nextToken(str, token)) {
      if (token.value === tname) {
        modified = true
        continue // no allies/enemies with self
      }

      const si = this.findSideInfo(token.value)
      if (!si) {
        modified = true
        continue // player not found.
      }

      if (newstr !== '') newstr += ' '
      newstr += token.value
    }

    allies.value = newstr
    return modified
  }

  addPlayerByTemplate(playerTemplateName: string): void {
    let playerName: string
    let playerDisplayName: string
    let isHuman: boolean

    if (playerTemplateName === '') {
      playerName = '' // magic code for "neutral"
      playerDisplayName = 'Neutral'
      isHuman = false
    } else {
      playerName = 'Plyr'
      if (playerTemplateName.startsWith('Faction')) playerName += playerTemplateName.slice(7)
      else playerName += playerTemplateName
      playerDisplayName = translate_AsciiString(playerName)
      isHuman = true
      // special-case "civilian"...
      if (playerName === 'PlyrCivilian') isHuman = false
    }

    const d = new Dict()

    d.clear()
    d.setAsciiString(TheKey_playerName.key(), playerName)
    d.setBool(TheKey_playerIsHuman.key(), isHuman)
    d.setUnicodeString(TheKey_playerDisplayName.key(), playerDisplayName)
    d.setAsciiString(TheKey_playerFaction.key(), playerTemplateName)
    d.setAsciiString(TheKey_playerAllies.key(), '')
    d.setAsciiString(TheKey_playerEnemies.key(), '')

    this.addSide(d)

    const playerTeamName = 'team' + playerName

    d.clear()
    d.setAsciiString(TheKey_teamName.key(), playerTeamName)
    d.setAsciiString(TheKey_teamOwner.key(), playerName)
    d.setBool(TheKey_teamIsSingleton.key(), true)
    this.addTeam(d)
  }

  validateSides(): boolean {
    let modified = false

    // ensure we have at least one player, and at least one neutral player.
    let neutral = -1
    const num = this.getNumSides()
    for (let i = 0; i < num; i++) {
      if (this.getSideInfo(i).getDict().getAsciiString(TheKey_playerName.key()) === '') {
        neutral = i
        break
      }
    }
    if (neutral === -1) {
      this.addPlayerByTemplate('')
      modified = true
    }

    // now ensure that every player has a proper "default team"
    for (let i = 0; i < this.getNumSides(); i++) {
      const pdict = this.getSideInfo(i).getDict()
      const pname = pdict.getAsciiString(TheKey_playerName.key())
      const tname = 'team' + pname
      const ti = this.findTeamInfo(tname)
      if (ti) {
        // make sure the team owner points back to the player.
        if (ti.getDict().getAsciiString(TheKey_teamOwner.key()) !== pname) {
          ti.getDict().setAsciiString(TheKey_teamOwner.key(), pname)
          modified = true
        }
        // default teams are always singletons.
        if (!ti.getDict().getBool(TheKey_teamIsSingleton.key())) {
          ti.getDict().setBool(TheKey_teamIsSingleton.key(), true)
          modified = true
        }
      } else {
        const d = new Dict()
        d.setAsciiString(TheKey_teamName.key(), tname)
        d.setAsciiString(TheKey_teamOwner.key(), pname)
        d.setBool(TheKey_teamIsSingleton.key(), true)
        this.addTeam(d)
        modified = true
      }

      const allies = ref(pdict.getAsciiString(TheKey_playerAllies.key()))
      const enemies = ref(pdict.getAsciiString(TheKey_playerEnemies.key()))

      // ensure all teams have valid allies & enemies.
      // (note that owners can be teams or players, but allies/enemies can only be teams.)
      if (this.validateAllyEnemyList(pname, allies)) {
        pdict.setAsciiString(TheKey_playerAllies.key(), allies.value)
        modified = true
      }

      if (this.validateAllyEnemyList(pname, enemies)) {
        pdict.setAsciiString(TheKey_playerEnemies.key(), enemies.value)
        modified = true
      }
    }

    // ensure there's no overlap between team names and player names.
    // (if there is, the player wins and the team is whacked.)
    validate_team_names: for (;;) {
      for (let i = 0; i < this.getNumTeams(); i++) {
        const tdict = this.getTeamInfo(i).getDict()
        const tname = tdict.getAsciiString(TheKey_teamName.key())
        if (this.findSideInfo(tname)) {
          this.removeTeam(i)
          modified = true
          continue validate_team_names
        }
      }
      break
    }

    for (let i = 0; i < this.getNumTeams(); i++) {
      const tdict = this.getTeamInfo(i).getDict()
      const tname = tdict.getAsciiString(TheKey_teamName.key())
      const towner = tdict.getAsciiString(TheKey_teamOwner.key())
      const si = this.findSideInfo(towner)
      if (si === null || towner === tname) {
        tdict.setAsciiString(TheKey_teamOwner.key(), '')
        modified = true
      }
    }

    return modified
  }

  getNumSides(): number { return this.m_numSides }
  getNumSkirmishSides(): number { return this.m_numSkirmishSides }
  getNumTeams(): number { return this.m_teamrec.getNumTeams() }
  getNumSkirmishTeams(): number { return this.m_skirmishTeamrec.getNumTeams() }

  getTeamInfo(team: number): TeamsInfo {
    return this.m_teamrec.getTeamInfo(team)
  }

  getSkirmishTeamInfo(team: number): TeamsInfo {
    return this.m_skirmishTeamrec.getTeamInfo(team)
  }

  getSideInfo(side: number): SidesInfo {
    if (side >= 0 && side < this.m_numSides) return this.m_sides[side]!
    throw new Error('ERROR_BAD_ARG')
  }

  getSkirmishSideInfo(side: number): SidesInfo {
    if (side >= 0 && side < this.m_numSkirmishSides) return this.m_skirmishSides[side]!
    throw new Error('ERROR_BAD_ARG')
  }

  crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer num sides
    const sideCount = ref(this.getNumSides())
    xfer.xferInt(sideCount)
    if (sideCount.value !== this.getNumSides()) throw new Error('SC_INVALID_DATA')

    // side data
    for (let i = 0; i < sideCount.value; ++i) {
      // xfer script list data that can change
      const scriptList = this.getSideInfo(i).getScriptList()
      const scriptListPresent = ref(scriptList ? true : false)
      xfer.xferBool(scriptListPresent)
      if ((scriptList === null && scriptListPresent.value === true) || (scriptList !== null && scriptListPresent.value === false)) throw new Error('SC_INVALID_DATA')
      if (scriptListPresent.value) xfer.xferSnapshot(scriptList)
    }
  }

  loadPostProcess(): void {}
}

/** an entry in the build list. */
export class BuildListInfo extends Snapshot {
  /** The name of this building. */
  m_buildingName = ''
  /** The thing template name for this model's info. */
  m_templateName = ''
  m_location = new Coord3D()
  /** Offset to the natural rally point. */
  m_rallyPointOffset = new Coord2D()
  /** Initial orientation of the building. */
  m_angle = 0
  /** Whether the building is built at the start of the game. */
  m_isInitiallyBuilt = false
  /** Number of rebuilds allowed. */
  m_numRebuilds = 0
  /** linked list. */
  m_nextBuildList: BuildListInfo | null = null
  m_script = ''
  m_health = 100
  m_whiner = true
  m_unsellable = false
  m_repairable = true
  /** If true, the ai will build.  If false, script has to enable this. */
  m_automaticallyBuild = true

  // For WorldBuilder use only:
  m_renderObj: unknown = null
  m_shadowObj: Shadow | null = null
  m_selected = false

  // For solo AI use only:
  /** the object on the map instantiated by this info */
  m_objectID: ObjectID = ObjectID.INVALID_ID
  /** frame when object was built */
  m_objectTimestamp = 0
  /** True if being constructed by dozer. */
  m_underConstruction = false
  /** gatherers for this supply center type building. All INVALID_ID, which is 0. */
  readonly m_resourceGatherers = new Int32Array(BuildListInfo_MAX_RESOURCE_GATHERERS)
  /** Uses gatherers to get supplies. */
  m_isSupplyBuilding = false
  m_desiredGatherers = 0
  m_currentGatherers = 0
  m_priorityBuild = false

  /** if linked, deletes linked items. */
  override destroy(): void {
    let cur = this.m_nextBuildList
    while (cur) {
      const next = cur.getNext()
      cur.setNextBuildList(null) // prevents recursion.
      cur.destroy()
      cur = next
    }
    super.destroy()
  }

  /** operator= */
  set(that: BuildListInfo): this {
    this.m_buildingName = that.m_buildingName
    this.m_templateName = that.m_templateName
    this.m_location.set(that.m_location)
    this.m_rallyPointOffset.set(that.m_rallyPointOffset)
    this.m_angle = that.m_angle
    this.m_isInitiallyBuilt = that.m_isInitiallyBuilt
    this.m_numRebuilds = that.m_numRebuilds
    this.m_nextBuildList = that.m_nextBuildList
    this.m_script = that.m_script
    this.m_health = that.m_health
    this.m_whiner = that.m_whiner
    this.m_unsellable = that.m_unsellable
    this.m_repairable = that.m_repairable
    this.m_automaticallyBuild = that.m_automaticallyBuild
    this.m_renderObj = that.m_renderObj
    this.m_shadowObj = that.m_shadowObj
    this.m_selected = that.m_selected
    this.m_objectID = that.m_objectID
    this.m_objectTimestamp = that.m_objectTimestamp
    this.m_underConstruction = that.m_underConstruction
    this.m_resourceGatherers.set(that.m_resourceGatherers)
    this.m_isSupplyBuilding = that.m_isSupplyBuilding
    this.m_desiredGatherers = that.m_desiredGatherers
    this.m_currentGatherers = that.m_currentGatherers
    this.m_priorityBuild = that.m_priorityBuild
    return this
  }

  static parseStructure(ini: INI, instance: AISideBuildList, _store: unknown, _userData: unknown): void {
    const tTemplateName = ini.getNextToken()

    const buildInfo = new BuildListInfo()
    buildInfo.setTemplateName(tTemplateName)
    ini.initFromINI(buildInfo, myFieldParse)
    instance.addInfo(buildInfo)
  }

  /** if linked, duplicates linked items. */
  duplicate(): BuildListInfo {
    const first = new BuildListInfo().set(this)
    first.m_nextBuildList = null
    let next = this.m_nextBuildList
    let cur = first
    while (next) {
      const link = new BuildListInfo().set(next)
      link.m_nextBuildList = null
      cur.m_nextBuildList = link
      cur = link
      next = next.m_nextBuildList
    }
    return first
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferAsciiString(refTo(this, 'm_buildingName'))
    xfer.xferAsciiString(refTo(this, 'm_templateName'))
    xfer.xferCoord3D(this.m_location)
    xfer.xferCoord2D(this.m_rallyPointOffset)
    xfer.xferReal(refTo(this, 'm_angle'))
    xfer.xferBool(refTo(this, 'm_isInitiallyBuilt'))
    xfer.xferUnsignedInt(refTo(this, 'm_numRebuilds'))
    xfer.xferAsciiString(refTo(this, 'm_script'))
    xfer.xferInt(refTo(this, 'm_health'))
    xfer.xferBool(refTo(this, 'm_whiner'))
    xfer.xferBool(refTo(this, 'm_unsellable'))
    xfer.xferBool(refTo(this, 'm_repairable'))
    xfer.xferBool(refTo(this, 'm_automaticallyBuild'))
    // m_renderObj, m_shadowObj and m_selected we don't need to xfer, they are for the editor only
    xfer.xferObjectID(refTo(this, 'm_objectID'))
    xfer.xferUnsignedInt(refTo(this, 'm_objectTimestamp'))
    xfer.xferBool(refTo(this, 'm_underConstruction'))
    xfer.xferUser(this.m_resourceGatherers, 4 * BuildListInfo_MAX_RESOURCE_GATHERERS)
    xfer.xferBool(refTo(this, 'm_isSupplyBuilding'))
    xfer.xferInt(refTo(this, 'm_desiredGatherers'))
    xfer.xferBool(refTo(this, 'm_priorityBuild'))
    if (version.value >= 2) xfer.xferInt(refTo(this, 'm_currentGatherers'))
  }

  override loadPostProcess(): void {}

  setNumRebuilds(numRebuilds: number): void { this.m_numRebuilds = numRebuilds >>> 0 }
  setNextBuildList(pNext: BuildListInfo | null): void { this.m_nextBuildList = pNext }
  setLocation(loc: Coord3D): void { this.m_location.set(loc) }
  setAngle(angle: number): void { this.m_angle = angle }
  setInitiallyBuilt(built: boolean): void { this.m_isInitiallyBuilt = built }
  setBuildingName(name: string): void { this.m_buildingName = name }
  setScript(script: string): void { this.m_script = script }
  setHealth(health: number): void { this.m_health = health }
  setWhiner(whiner: boolean): void { this.m_whiner = whiner }
  setUnsellable(unsellable: boolean): void { this.m_unsellable = unsellable }
  setRepairable(repairable: boolean): void { this.m_repairable = repairable }

  getNext(): BuildListInfo | null { return this.m_nextBuildList }
  getBuildingName(): string { return this.m_buildingName }
  getTemplateName(): string { return this.m_templateName }
  setTemplateName(name: string): void { this.m_templateName = name }
  getNumRebuilds(): number { return this.m_numRebuilds | 0 }
  decrementNumRebuilds(): void {
    if (this.m_numRebuilds > 0 && this.m_numRebuilds !== UNLIMITED_REBUILDS) this.m_numRebuilds--
  }
  incrementNumRebuilds(): void {
    if (this.m_numRebuilds !== UNLIMITED_REBUILDS) this.m_numRebuilds++
  }
  getLocation(): Coord3D { return this.m_location }
  getRallyOffset(): Coord2D { return this.m_rallyPointOffset }
  getAngle(): number { return this.m_angle }
  isInitiallyBuilt(): boolean { return this.m_isInitiallyBuilt }
  getScript(): string { return this.m_script }
  getHealth(): number { return this.m_health }
  getWhiner(): boolean { return this.m_whiner }
  getUnsellable(): boolean { return this.m_unsellable }
  getRepairable(): boolean { return this.m_repairable }

  setRenderObj(pObj: unknown): void { this.m_renderObj = pObj }
  getRenderObj(): unknown { return this.m_renderObj }
  setShadowObj(pObj: Shadow | null): void { this.m_shadowObj = pObj }
  getShadowObj(): Shadow | null { return this.m_shadowObj }

  setSelected(sel: boolean): void { this.m_selected = sel }
  isSelected(): boolean { return this.m_selected }

  // used by the solo AI
  setObjectID(objID: ObjectID): void { this.m_objectID = objID }
  getObjectID(): ObjectID { return this.m_objectID }
  setObjectTimestamp(frame: number): void { this.m_objectTimestamp = frame }
  getObjectTimestamp(): number { return this.m_objectTimestamp }
  /** returns true if has enough rebuilds left to build again */
  isBuildable(): boolean {
    if (this.getNumRebuilds() > 0 || this.getNumRebuilds() === BuildListInfo_UNLIMITED_REBUILDS) return true

    return false
  }
  isUnderConstruction(): boolean { return this.m_underConstruction }
  setUnderConstruction(construction: boolean): void { this.m_underConstruction = construction }
  markPriorityBuild(): void { this.m_priorityBuild = true }
  isPriorityBuild(): boolean { return this.m_priorityBuild }
  isAutomaticBuild(): boolean { return this.m_automaticallyBuild }

  isSupplyBuilding(): boolean { return this.m_isSupplyBuilding }
  setSupplyBuilding(isSupply: boolean): void { this.m_isSupplyBuilding = isSupply }
  getGathererID(ndx: number): ObjectID {
    if (ndx >= 0 && ndx < BuildListInfo_MAX_RESOURCE_GATHERERS) return this.m_resourceGatherers[ndx]!
    return ObjectID.INVALID_ID
  }
  setGathererID(ndx: number, id: ObjectID): void {
    if (ndx >= 0 && ndx < BuildListInfo_MAX_RESOURCE_GATHERERS) this.m_resourceGatherers[ndx] = id
  }
  getDesiredGatherers(): number { return this.m_desiredGatherers }
  setDesiredGatherers(desired: number): void { this.m_desiredGatherers = desired }
  getCurrentGatherers(): number { return this.m_currentGatherers }
  setCurrentGatherers(cur: number): void { this.m_currentGatherers = cur }
}

// The C++ reads m_numRebuilds with parseInt: -1 is UNLIMITED_REBUILDS.
const myFieldParse: readonly FieldParse<BuildListInfo>[] = [
  ['Name', INI.parseAsciiString, null, 'm_buildingName'],
  ['Location', INI.parseCoord2D, null, 'm_location'],
  ['Rebuilds', INI.parseUnsignedInt, null, 'm_numRebuilds'],
  ['Angle', INI.parseAngleReal, null, 'm_angle'],
  ['InitiallyBuilt', INI.parseBool, null, 'm_isInitiallyBuilt'],
  ['RallyPointOffset', INI.parseCoord2D, null, 'm_rallyPointOffset'],
  ['AutomaticallyBuild', INI.parseBool, null, 'm_automaticallyBuild'],
  [null, null, null, 0], // keep this last
]
