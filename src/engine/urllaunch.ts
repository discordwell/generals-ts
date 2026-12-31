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

// Translated to TypeScript and changed: urllaunch.cpp and urllaunch.h.

import { type Ref } from './all.ts'

const S_OK = 0
const E_INVALIDARG = 0x80070057 | 0
const E_NOTIMPL = 0x80004001 | 0

/** The C++ takes the command that Windows has for .html files from the registry and starts it. Here whoever runs the engine opens the address, and gives an HRESULT. */
export const URLLaunchFile = { open: (url: string): number => E_NOTIMPL }

export function MakeEscapedURL(pszInURL: string | null, ppszOutURL: Ref<string | null> | null): number {
  if (pszInURL === null || ppszOutURL === null) return E_INVALIDARG

  // Do we need to pre-pend file://?
  const prefix = pszInURL.includes('://') ? '' : 'file://'
  ppszOutURL.value = prefix + pszInURL.replace(/[ #$%&\\+,;=@[\]^{}]/g, c => `%${c.charCodeAt(0).toString(16)}`)
  return S_OK
}

export function LaunchURL(pszURL: string): number {
  return URLLaunchFile.open(pszURL)
}
