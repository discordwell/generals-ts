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

// Translated to TypeScript and changed: FileTransfer.cpp and FileTransfer.h.
//
// Left out: doFileTransfer and DoAnyMapTransfers, which send a map to the other players of a network game.

export function GetBasePathFromPath(path: string): string {
  const s = path.lastIndexOf('\\')
  if (s >= 0) return path.slice(0, s)
  return ''
}

export function GetFileFromPath(path: string): string {
  const s = path.lastIndexOf('\\')
  if (s >= 0) return path.slice(s + 1)
  return path
}

export function GetExtensionFromFile(fname: string): string {
  const s = fname.lastIndexOf('.')
  if (s >= 0) return fname.slice(s + 1)
  return fname
}

export function GetBaseFileFromFile(fname: string): string {
  const s = fname.lastIndexOf('.')
  if (s >= 0) return fname.slice(0, s)
  return ''
}

export function GetPreviewFromMap(path: string): string {
  const fname = GetBaseFileFromFile(GetFileFromPath(path))
  const base = GetBasePathFromPath(path)

  return `${base}\\${fname}.tga`
}

export const GetINIFromMap = (path: string): string => `${GetBasePathFromPath(path)}\\map.ini`
export const GetStrFileFromMap = (path: string): string => `${GetBasePathFromPath(path)}\\map.str`
export const GetSoloINIFromMap = (path: string): string => `${GetBasePathFromPath(path)}\\solo.ini`
export const GetAssetUsageFromMap = (path: string): string => `${GetBasePathFromPath(path)}\\assetusage.txt`
export const GetReadmeFromMap = (path: string): string => `${GetBasePathFromPath(path)}\\readme.txt`
