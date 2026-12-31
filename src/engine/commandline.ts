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

// Translated to TypeScript and changed: CommandLine.cpp and CommandLine.h.
//
// The options of the game as it was sold, and two more: -file, which the original has in its debug build only, since nothing else plays a map or a recording from the command line,
// and the reference's -headless. The other options of the debug build are left out.

import { G, atoi, compareNoCase, endsWithNoCase, nextToken, ref } from './all.ts'

/** What the C++ asks the C library, _stat(): is this name a folder? Whoever runs the engine sets it. Without it a mod is always one archive. */
export const CommandLineFile = { isDirectory: (path: string): boolean => false }

/** Retval is number of cmd-line args eaten */
type FuncPtr = (args: readonly string[], num: number) => number

/** Maps\Name.map becomes Maps\Name\Name.map. A name that is no map in a folder stays as it is: the original spoils it when it has a folder, the reference does not. */
function ConvertShortMapPathToLongMapPath(mapName: string): string {
  const path = ref(mapName)
  const token = ref('')
  let actualpath = ''

  if (!path.value.includes('\\') && !path.value.includes('/')) return mapName
  nextToken(path, token, '\\/')
  while (!endsWithNoCase(token.value, '.map') && token.value.length > 0) {
    actualpath += token.value
    actualpath += '\\'
    nextToken(path, token, '\\/')
  }

  if (!endsWithNoCase(token.value, '.map')) return mapName

  // remove the .map from the end.
  const name = token.value.slice(0, -4)
  return `${actualpath}${name}\\${name}.map`
}

function parseWin(): number {
  G.TheWritableGlobalData!.m_windowed = true
  return 1
}

function parseNoWin(): number {
  G.TheWritableGlobalData!.m_windowed = false
  return 1
}

function parseFullVersion(args: readonly string[], num: number): number {
  if (G.TheVersion && num > 1) G.TheVersion.setShowFullVersion(atoi(args[1]!) !== 0)
  return 1
}

function parseXRes(args: readonly string[], num: number): number {
  if (num > 1) {
    G.TheWritableGlobalData!.m_xResolution = atoi(args[1]!)
    return 2
  }
  return 1
}

function parseYRes(args: readonly string[], num: number): number {
  if (num > 1) {
    G.TheWritableGlobalData!.m_yResolution = atoi(args[1]!)
    return 2
  }
  return 1
}

function parseScriptDebug(): number {
  G.TheWritableGlobalData!.m_scriptDebug = true
  G.TheWritableGlobalData!.m_winCursors = true
  return 1
}

function parseParticleEdit(): number {
  G.TheWritableGlobalData!.m_particleEdit = true
  G.TheWritableGlobalData!.m_winCursors = true
  G.TheWritableGlobalData!.m_windowed = true
  return 1
}

/** Load a specific map or recording */
function parseFile(args: readonly string[], num: number): number {
  if (num > 1) G.TheWritableGlobalData!.m_initialFile = ConvertShortMapPathToLongMapPath(args[1]!)
  return 2
}

/** The reference's: run without a window, graphics, input and audio. */
function parseHeadless(): number {
  G.TheWritableGlobalData!.m_headless = true
  G.TheWritableGlobalData!.m_playIntro = false
  G.TheWritableGlobalData!.m_playSizzle = false
  return 1
}

function parseNoShellMap(): number {
  G.TheWritableGlobalData!.m_shellMapOn = false
  return 1
}

function parseNoShaders(): number {
  G.TheWritableGlobalData!.m_chipSetType = 1 // force to a voodoo card which uses least amount of features.
  return 1
}

function parseNoSizzle(): number {
  G.TheWritableGlobalData!.m_playSizzle = false
  return 1
}

function parseNoWindowAnimation(): number {
  G.TheWritableGlobalData!.m_animateWindows = false
  return 1
}

function parseQuickStart(): number {
  // Kris: Patch 1.01 -- Allow release builds to skip the sizzle video, but still force the EA logo to show up.
  parseNoSizzle()
  parseNoShellMap()
  parseNoWindowAnimation()
  return 1
}

function parsePlayStats(args: readonly string[], num: number): number {
  if (num > 1) G.TheWritableGlobalData!.m_playStats = atoi(args[1]!)
  return 2
}

function parseMod(args: readonly string[], num: number): number {
  if (num > 1) {
    let modPath = args[1]!
    // With a full path the base path isn't put before it.
    if (!modPath.includes(':') && !modPath.startsWith('/') && !modPath.startsWith('\\')) modPath = G.TheWritableGlobalData!.getPath_UserData() + modPath

    if (!G.TheLocalFileSystem!.doesFileExist(modPath)) return 2 // no such file/dir.

    // now check for dir-ness
    if (CommandLineFile.isDirectory(modPath)) {
      if (!modPath.endsWith('\\') && !modPath.endsWith('/')) modPath += '\\'
      G.TheWritableGlobalData!.m_modDir = modPath
    } else {
      G.TheWritableGlobalData!.m_modBIG = modPath
    }

    return 2
  }
  return 1
}

const params: readonly (readonly [name: string, func: FuncPtr])[] = [
  ['-noshellmap', parseNoShellMap],
  ['-win', parseWin],
  ['-xres', parseXRes],
  ['-yres', parseYRes],
  ['-fullscreen', parseNoWin],
  ['-fullVersion', parseFullVersion],
  ['-particleEdit', parseParticleEdit],
  ['-scriptDebug', parseScriptDebug],
  ['-playStats', parsePlayStats],
  ['-mod', parseMod],
  ['-noshaders', parseNoShaders],
  ['-quickstart', parseQuickStart],
  ['-file', parseFile],
  ['-headless', parseHeadless],
]

/** Parse command-line parameters. The first is the name of the program. */
export function parseCommandLine(argc: number, argv: string[]): void {
  let arg = 1
  while (arg < argc) {
    // Look at arg #i
    const param = params.find(([name]) => compareNoCase(name, argv[arg]!) === 0)
    arg += param ? param[1](argv.slice(arg), argc - arg) : 1
  }

  G.TheArchiveFileSystem!.loadMods()
}
