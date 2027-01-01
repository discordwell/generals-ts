import { writeScripts } from './scripts.ts'
import { AISkirmishPlayer, G, ref, refTo, Snapshot, SnapshotType, SaveFileType, StoredFiles, type TeamPrototype, type TeamTemplateInfo, type Xfer, XferDisk, XferSave } from '../engine/all.ts'

/** A class that is only written: the engine in Rust reads it. */
abstract class ForRust extends Snapshot {
  override crc(_xfer: Xfer): void {}
  override loadPostProcess(): void {}
}

/** Who plays: what the map and the room have said. rust/saves/src/playerlist.rs reads it in the same order. */
class Sides extends ForRust {
  override xfer(xfer: Xfer): void {
    const count = G.ThePlayerList!.getPlayerCount()
    xfer.xferUnsignedInt(ref(count))
    for (let i = 0; i < count; i++) {
      const player = G.ThePlayerList!.getNthPlayer(i)!
      xfer.xferAsciiString(refTo(player, 'm_playerName'))
      xfer.xferUnicodeString(refTo(player, 'm_playerDisplayName'))
      xfer.xferAsciiString(ref(player.m_playerTemplate?.getName() ?? ''))
      xfer.xferInt(ref<number>(player.m_playerType))
      xfer.xferBool(ref(player.m_ai instanceof AISkirmishPlayer))
      xfer.xferBool(ref(player.m_ai !== null))
      xfer.xferInt(refTo(player, 'm_color'))
      xfer.xferInt(refTo(player, 'm_nightColor'))
      xfer.xferInt(refTo(player, 'm_mpStartIndex'))
      for (const handicaps of player.m_handicap.m_handicaps) for (const handicap of handicaps) xfer.xferReal(ref(handicap))
    }
  }
}

/** The kinds of teams that the map and the scripts of the skirmish have, and which team is each player's own. rust/saves/src/teamfactory.rs reads them in the same order. */
class TeamKinds extends ForRust {
  override xfer(xfer: Xfer): void {
    const all = [...G.TheTeamFactory!.m_prototypes.values()]
    xfer.xferUnsignedInt(ref(all.length))
    for (const kind of all) this.write(xfer, kind, kind.m_teamTemplate)
    const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!)
    xfer.xferUnsignedInt(ref(players.length))
    for (const player of players) xfer.xferUnsignedInt(ref(player.getDefaultTeam()?.getID() ?? 0))
  }

  private write(xfer: Xfer, kind: TeamPrototype, info: TeamTemplateInfo): void {
    const text = (field: keyof { [K in keyof TeamTemplateInfo as TeamTemplateInfo[K] extends string ? K : never]: 1 }): void => xfer.xferAsciiString(refTo(info, field))
    const int = (field: keyof { [K in keyof TeamTemplateInfo as TeamTemplateInfo[K] extends number ? K : never]: 1 }): void => xfer.xferInt(refTo(info, field))
    const bool = (field: keyof { [K in keyof TeamTemplateInfo as TeamTemplateInfo[K] extends boolean ? K : never]: 1 }): void => xfer.xferBool(refTo(info, field))
    xfer.xferUnsignedInt(ref(kind.m_id))
    xfer.xferAsciiString(ref(kind.m_name))
    xfer.xferBool(ref(kind.getIsSingleton()))
    xfer.xferInt(ref(kind.m_owningPlayer!.getPlayerIndex()))
    int('m_productionPriority')
    xfer.xferInt(ref(info.m_numUnitsInfo))
    for (const unit of info.m_unitsInfo.slice(0, info.m_numUnitsInfo)) {
      xfer.xferInt(refTo(unit, 'minUnits'))
      xfer.xferInt(refTo(unit, 'maxUnits'))
      xfer.xferAsciiString(refTo(unit, 'unitThingName'))
    }
    xfer.xferCoord3D(info.m_homeLocation)
    bool('m_hasHomeLocation')
    text('m_scriptOnCreate')
    text('m_scriptOnIdle')
    int('m_initialIdleFrames')
    text('m_scriptOnEnemySighted')
    text('m_scriptOnAllClear')
    text('m_scriptOnUnitDestroyed')
    text('m_scriptOnDestroyed')
    xfer.xferReal(refTo(info, 'm_destroyedThreshold'))
    bool('m_isAIRecruitable')
    bool('m_isBaseDefense')
    bool('m_isPerimeterDefense')
    bool('m_automaticallyReinforce')
    bool('m_transportsReturn')
    bool('m_avoidThreats')
    bool('m_attackCommonTarget')
    int('m_maxInstances')
    int('m_productionPrioritySuccessIncrease')
    int('m_productionPriorityFailureDecrease')
    int('m_initialTeamAttitude')
    text('m_transportUnitType')
    text('m_startReinforceWaypoint')
    bool('m_teamStartsFull')
    bool('m_transportsExit')
    int('m_veterancy')
    text('m_productionCondition')
    bool('m_executeActions')
    info.m_teamGenericScripts.forEach((_, i) => xfer.xferAsciiString(refTo(info.m_teamGenericScripts, i)))
  }
}

/** The scripts of all sides: src/rust/scripts.ts. */
class Scripts extends ForRust {
  private readonly hasPage: boolean
  constructor(hasPage: boolean) {
    super()
    this.hasPage = hasPage
  }
  override xfer(xfer: Xfer): void {
    const bytes = writeScripts(this.hasPage)
    xfer.xferUser(bytes, bytes.length)
  }
}

/**
 * What no saved game says, since the original loads the map again before it reads one: blocks of our own beside those of a saved game, for the engine in Rust. The page puts them into the game that it hands over, and
 * judge/port.ts writes them into a file of their own, --beside. `hasPage`: somebody shows what the scripts do, and answers them.
 */
export const beside = (hasPage: boolean): readonly { blockName: string, snapshot: Snapshot }[] => [
  { blockName: 'CHUNK_Sides', snapshot: new Sides() },
  { blockName: 'CHUNK_Teams', snapshot: new TeamKinds() },
  { blockName: 'CHUNK_Scripts', snapshot: new Scripts(hasPage) },
]
export const BESIDE = beside(false)

/** Some blocks in the form of a saved game, as GameState::xferSaveData writes it into a file, but kept nowhere. */
export function written(blocks: readonly { blockName: string, snapshot: Snapshot }[]): Uint8Array {
  const { files } = XferDisk, state = G.TheGameState!, before = state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD]!
  const file = new XferSave()
  try {
    XferDisk.files = new StoredFiles()
    state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD] = [...blocks]
    file.open('for Rust')
    state.getSaveGameInfo().saveFileType = SaveFileType.SAVE_FILE_TYPE_NORMAL
    state.xferSaveData(file, SnapshotType.SNAPSHOT_SAVELOAD)
    return file.m_fileFP!.data.slice(0, file.m_fileFP!.length)
  } finally {
    file.destroy()
    state.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD] = before
    XferDisk.files = files
  }
}
