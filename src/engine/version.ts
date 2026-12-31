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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/version.h. Take this line away when the file is translated.

import { untranslated } from './all.ts'

export class Version {
  m_major: number = 0
  m_minor: number = 0
  m_buildNum: number = 0
  m_localBuildNum: number = 0
  m_buildLocation: string = ''
  m_buildUser: string = ''
  m_buildTime: string = ''
  m_buildDate: string = ''
  m_showFullVersion: boolean = false
  constructor() {  }
  getVersionNumber(): number { return untranslated('Version::getVersionNumber') }
  getAsciiVersion(): string { return untranslated('Version::getAsciiVersion') }
  getUnicodeVersion(): string { return untranslated('Version::getUnicodeVersion') }
  getFullUnicodeVersion(): string { return untranslated('Version::getFullUnicodeVersion') }
  getAsciiBuildTime(): string { return untranslated('Version::getAsciiBuildTime') }
  getUnicodeBuildTime(): string { return untranslated('Version::getUnicodeBuildTime') }
  getAsciiBuildLocation(): string { return untranslated('Version::getAsciiBuildLocation') }
  getUnicodeBuildLocation(): string { return untranslated('Version::getUnicodeBuildLocation') }
  getAsciiBuildUser(): string { return untranslated('Version::getAsciiBuildUser') }
  getUnicodeBuildUser(): string { return untranslated('Version::getUnicodeBuildUser') }
  showFullVersion(): boolean { return untranslated('Version::showFullVersion') }
  setShowFullVersion(val: boolean): void { return untranslated('Version::setShowFullVersion') }
  setVersion(major: number, minor: number, buildNum: number, localBuildNum: number, user: string, location: string, buildTime: string, buildDate: string): void { return untranslated('Version::setVersion') }
}
