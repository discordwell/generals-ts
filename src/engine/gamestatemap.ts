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

// Translated to TypeScript and changed: GameStateMap.cpp, GameStateMap.h.

import { File_access, File_seekMode, G, GAME_SKIRMISH, SkirmishGameInfo, type Snapshot, SubsystemInterface, type Xfer, XferDisk, XferFile, XferMode, endsWithNoCase, ref, refTo, startsWithNoCase } from './all.ts'

/** Embed the pristine map into the xfer stream */
function embedPristineMap(map: string, xfer: Xfer): void {
  // open the map file
  const file = G.TheFileSystem!.openFile(map, File_access.READ | File_access.BINARY)
  if (file === null) throw new Error('SC_INVALID_DATA')

  // how big is the map file
  const fileSize = file.seek(0, File_seekMode.END)

  // rewind to beginning of file
  file.seek(0, File_seekMode.START)

  // copy the file to the buffer
  const buffer = new Uint8Array(fileSize)
  if (file.read(buffer, fileSize) !== fileSize) throw new Error('SC_INVALID_DATA')

  // close the BIG file
  file.close()

  // write the contents to the save file
  xfer.beginBlock()
  xfer.xferUser(buffer, fileSize)
  xfer.endBlock()
}

/**
 * Embed an "in use" map into the xfer stream. An "in use" map is one that has already
 * been pulled out of a save game file and parked in a temporary file in the save directory
 */
function embedInUseMap(map: string, xfer: Xfer): void {
  const fp = XferFile.fopen(map, 'rb')

  // sanity
  if (fp === null) throw new Error('SC_INVALID_DATA')

  // how big is the file
  const fileSize = fp.length

  // read the entire file
  const buffer = new Uint8Array(fileSize)
  if (fileSize !== 0 && fp.fread(buffer, fileSize) !== 1) throw new Error('SC_INVALID_DATA')

  // embed file into xfer stream
  xfer.beginBlock()
  xfer.xferUser(buffer, fileSize)
  xfer.endBlock()

  // close the file
  fp.fclose()
}

/** Extract the map from the xfer stream and save as a file with filename 'mapToSave' */
function extractAndSaveMap(mapToSave: string, xfer: Xfer): void {
  // open handle to output file
  const fp = XferFile.fopen(mapToSave, 'w+b')
  if (fp === null) throw new Error('SC_INVALID_DATA')

  // read data size from file
  const dataSize = xfer.beginBlock() >>> 0

  // read map file
  const buffer = new Uint8Array(dataSize)
  xfer.xferUser(buffer, dataSize)

  // write contents of buffer to new file
  if (dataSize !== 0 && fp.fwrite(buffer, dataSize) !== 1) throw new Error('SC_INVALID_DATA')

  // close the new file
  fp.fclose()

  // end of data block
  xfer.endBlock()
}

export class GameStateMap extends SubsystemInterface implements Snapshot {
  override destroy(): void {
    //
    // clear the save directory of any temporary "scratch pad" maps that were extracted
    // from any previously loaded save game files
    //
    this.clearScratchPadMaps()

    super.destroy()
  }

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   * 2: Now storing the game mode from logic. Storing that here cause TheGameLogic->startNewGame
   *    needs to set up the player list based on it.
   */
  xfer(xfer: Xfer): void {
    // An error below leaves this set, as in the original, where nobody asks for it.
    if (xfer.getXferMode() === XferMode.XFER_LOAD) G.TheGameLogic!.setLoadingSave(true)

    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // get save game info
    const saveGameInfo = G.TheGameState!.getSaveGameInfo()

    //
    // map filename, for purposes of saving we will always be saving with a map filename
    // that refers to a map in the save directory so we must always save a filename into
    // the file that is in the save directory
    //
    let firstSave = false // true if we haven't yet saved a pristine load of a new map
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      const mapLeafName = G.TheGameState!.getMapLeafName(G.TheWritableGlobalData!.m_mapName)

      // construct filename to map in the save directory
      saveGameInfo.saveGameMapName = G.TheGameState!.getFilePathInSaveDirectory(mapLeafName)

      // write map name. For cross-machine compatibility, we always write
      // it as just "Save\filename", not a full path.
      xfer.xferAsciiString(ref(G.TheGameState!.realMapPathToPortableMapPath(saveGameInfo.saveGameMapName)))

      //
      // write pristine map name which is already in the member 'pristineMapName' from
      // a previous load, or in the instance where we are saving for the first time
      // and the global data map name refers to a pristine map we will copy it in there first
      //
      if (!G.TheGameState!.isInSaveDirectory(G.TheWritableGlobalData!.m_mapName)) {
        // copy the pristine name
        saveGameInfo.pristineMapName = G.TheWritableGlobalData!.m_mapName

        //
        // this is also an indication that we are saving for the first time a brand new
        // map that has never been saved into this save file before (a save is also considered
        // to be a first save as long as we are writing data to disk without having loaded
        // this particular map from the save file ... so if you load USA01 for the first
        // time and save, that is a first save ... then, without quitting, if you save
        // again that is *also* considered a first save).  First save just determines
        // whether the map file we embed in the save file is taken from the maps directory
        // or from the temporary map extracted to the save directory from a load
        //
        firstSave = true
      }

      // save the pristine name
      xfer.xferAsciiString(ref(G.TheGameState!.realMapPathToPortableMapPath(saveGameInfo.pristineMapName)))

      // save the game mode.
      const gameMode = ref(G.TheGameLogic!.getGameMode())
      xfer.xferInt(gameMode)
    } else {
      // read the save game map name
      const tmp = ref('')
      xfer.xferAsciiString(tmp)

      saveGameInfo.saveGameMapName = G.TheGameState!.portableMapPathToRealMapPath(tmp.value)

      if (!G.TheGameState!.isInSaveDirectory(saveGameInfo.saveGameMapName)) throw new Error('SC_INVALID_DATA')

      // set this map as the map to load in the global data
      G.TheWritableGlobalData!.m_mapName = saveGameInfo.saveGameMapName

      // read the pristine map filename
      xfer.xferAsciiString(refTo(saveGameInfo, 'pristineMapName'))
      saveGameInfo.pristineMapName = G.TheGameState!.portableMapPathToRealMapPath(saveGameInfo.pristineMapName)

      // get the game mode. The C++ asks for currentVersion and not for the version of the file, so a file of version 1 is read as one of version 2.
      const gameMode = ref(0)
      xfer.xferInt(gameMode)
      G.TheGameLogic!.setGameMode(gameMode.value)
    }

    // map data
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      //
      // if this is a first save from a pristine map load, we need to copy the pristine
      // map into the save game file
      //
      if (firstSave) embedPristineMap(saveGameInfo.pristineMapName, xfer)
      //
      // this is *NOT* a first save from a pristine map, just read the map file
      // that was extracted from the save game file during the last load and embed
      // that into the save game file
      //
      else embedInUseMap(saveGameInfo.saveGameMapName, xfer)
    } else {
      //
      // take the embedded map file out of the save file, and save as its own .map file
      // in the save directory temporarily
      //
      extractAndSaveMap(saveGameInfo.saveGameMapName, xfer)
    }

    //
    // it's important that early in the load process, we xfer the object ID counter
    // in the game logic ... this is necessary because there are flows of code that
    // create objects during the load of a save game that is *NOT FROM THE OBJECT BLOCK* of
    // code, such as loading bridges (which creates the bridge and tower objects).  We
    // are fancy and "do the right thing" in those situations, but we don't want to run
    // the risk of these objects being created and having overlapping IDs of anything
    // that we will load from the save file
    //
    const highObjectID = ref(G.TheGameLogic!.getObjectIDCounter())
    xfer.xferObjectID(highObjectID)
    G.TheGameLogic!.setObjectIDCounter(highObjectID.value)

    //
    // it is also equally important to xfer the drawable id counter early in the load process
    // because the act of creating objects also creates drawables, so when it comes time
    // to load the block of drawables we want to make sure that newly created drawables
    // at that time will never overlap IDs with any drawable created as part of an object
    // which then had its ID transferred in from the save file
    //
    const highDrawableID = ref(G.TheGameClient!.getDrawableIDCounter())
    xfer.xferDrawableID(highDrawableID)
    G.TheGameClient!.setDrawableIDCounter(highDrawableID.value)

    // Save the Game Info so the game can be started with the correct players on load
    if (G.TheGameLogic!.getGameMode() === GAME_SKIRMISH) {
      if (G.TheSkirmishGameInfo === null) {
        G.TheSkirmishGameInfo = new SkirmishGameInfo()
        G.TheSkirmishGameInfo.init()
        G.TheSkirmishGameInfo.clearSlotList()
        G.TheSkirmishGameInfo.reset()
      }
      xfer.xferSnapshot(G.TheSkirmishGameInfo)
    } else {
      if (G.TheSkirmishGameInfo) {
        G.TheSkirmishGameInfo.destroy()
        G.TheSkirmishGameInfo = null
      }
    }

    //
    // for loading, start a new game (flagged from a save game) ... this will load the map and all the
    // things in the map file that don't change (terrain, triggers, teams, script
    // definitions) etc
    //
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      G.TheGameLogic!.startNewGame(true)
      G.TheGameLogic!.setLoadingSave(false)
    }
  }

  loadPostProcess(): void {}

  /**
   * Delete any scratch pad maps in the save directory. Scratch pad maps are maps that
   * were embedded in previously loaded save game files and temporarily written out as
   * their own file so that those map files could be loaded as a part of the load game
   * process. The C++ asks Windows for what is in the save directory; here it is what XferFile can open.
   */
  clearScratchPadMaps(): void {
    const saveDirectory = G.TheGameState!.getSaveDirectory()
    for (const path of [...XferDisk.files.keys()]) {
      // see if this is a file in the directory itself with a ".map" at end of its filename
      if (startsWithNoCase(path, saveDirectory) && !path.includes('\\', saveDirectory.length) && endsWithNoCase(path, '.map')) XferDisk.files.delete(path)
    }
  }
}
