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

// Translated to TypeScript and changed: INIWebpageURL.cpp.

import { format, G, GetRegistryLanguage, type INI, theTypeTable, type WebBrowserURL } from './all.ts'

export function encodeURL(source: string): string {
  if (source === '') return ''

  let target = ''
  const allowedChars = "$-_.+!*'(),\\"
  for (const c of source) {
    if (/[0-9A-Za-z]/.test(c) || allowedChars.includes(c)) {
      target += c
    } else {
      // A char has a sign in the C++, so one above 127 gets eight digits.
      target += '%' + format('%2.2x', (c.charCodeAt(0) << 24) >> 24)
    }
  }

  return target
}

/** INI::parseWebpageURLDefinition */
export function parseWebpageURLDefinition(ini: INI): void {
  let url: WebBrowserURL | null = null

  // read the name
  const tag = ini.getNextToken()

  if (G.TheWebBrowser !== null) {
    url = G.TheWebBrowser.findURL(tag)

    if (url === null) url = G.TheWebBrowser.makeNewURL(tag)
  }

  // parse the ini definition. Without a browser the C++ never sets url; as null it is an error here.
  ini.initFromINI(url, url && url.getFieldParse())

  if (url!.m_url.startsWith('file://')) {
    // getcwd writes the working directory over this. The port has none.
    const cwd = '\\'

    url!.m_url = format('file://%s\\Data\\%s\\%s', encodeURL(cwd), GetRegistryLanguage(), url!.m_url.slice(7))
  }
}
theTypeTable.WebpageURL = parseWebpageURLDefinition
