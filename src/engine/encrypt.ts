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

// Translated to TypeScript and changed: encrypt.cpp and encrypt.h.

import { MAX_ENCRYPTED_STRING } from './all.ts'

const Base_String = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789./'

/** Behind a short string it keeps what the call before has left, as in the C++. */
const Temp_Buffer = new Uint8Array(8)

/**
 * This function is a simple one-way encryption that is portable across many platforms.
 * The string to encrypt MUST be up to 8 chars long and should be no shorter than 4 characters. It can contain letters and numbers and '.' and '/'.
 */
export function EncryptString(String: string | null): string | null {
  let Length = String!.length

  if (Length > MAX_ENCRYPTED_STRING) Length = MAX_ENCRYPTED_STRING

  for (let UpCnt = 0, DnCnt = Length; UpCnt < Length; UpCnt++, DnCnt--) {
    const up = String!.charCodeAt(UpCnt)
    const down = DnCnt < String!.length ? String!.charCodeAt(DnCnt) : 0
    Temp_Buffer[UpCnt] = up & 0x01 ? (up << 1) & down : up ^ down
  }

  let Return_Buffer = ''
  for (let Cnt = 0; Cnt < MAX_ENCRYPTED_STRING; Cnt++) Return_Buffer += Base_String[Temp_Buffer[Cnt]! & 0x3f]!
  return Return_Buffer
}
