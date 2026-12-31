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

// Translated to TypeScript and changed: version.cpp and version.h.

import { G, format, translate_AsciiString } from './all.ts'

/** The Version class formats the version number into integer and string values for different parts of the game. */
export class Version {
  m_major: number = 1
  m_minor: number = 0
  m_buildNum: number = 0
  m_localBuildNum: number = 0
  m_buildLocation: string = 'somewhere'
  m_buildUser: string = 'somebody'
  m_buildTime: string = ''
  m_buildDate: string = ''
  m_showFullVersion: boolean = false

  showFullVersion(): boolean { return this.m_showFullVersion }
  setShowFullVersion(val: boolean): void { this.m_showFullVersion = val }

  /** Set version info */
  setVersion(major: number, minor: number, buildNum: number, localBuildNum: number, user: string, location: string, buildTime: string, buildDate: string): void {
    this.m_major = major
    this.m_minor = minor
    this.m_buildNum = buildNum
    this.m_localBuildNum = localBuildNum
    this.m_buildUser = user
    this.m_buildLocation = location
    this.m_buildTime = buildTime
    this.m_buildDate = buildDate
  }

  /** Return a 4-byte integer suitable for WOLAPI */
  getVersionNumber(): number {
    return ((this.m_major << 16) | this.m_minor) >>> 0
  }

  /** Return a human-readable version number */
  getAsciiVersion(): string {
    return format('%d.%d', this.m_major, this.m_minor)
  }

  /** Return a human-readable version number */
  getUnicodeVersion(): string {
    return format(G.TheGameText!.fetch('Version:Format2'), this.m_major, this.m_minor)
  }

  /** Return a human-readable version number */
  getFullUnicodeVersion(): string {
    if (!this.m_localBuildNum) return format(G.TheGameText!.fetch('Version:Format3'), this.m_major, this.m_minor, this.m_buildNum)
    else {
      return format(G.TheGameText!.fetch('Version:Format4'), this.m_major, this.m_minor, this.m_buildNum, this.m_localBuildNum,
        this.m_buildUser.charAt(0), this.m_buildUser.charAt(1))
    }
  }

  /** Return a formated date/time string for build time */
  getAsciiBuildTime(): string {
    return format('%s %s', this.m_buildDate, this.m_buildTime)
  }

  /** Return a formated date/time string for build time */
  getUnicodeBuildTime(): string {
    const dateStr = translate_AsciiString(this.m_buildDate)
    const timeStr = translate_AsciiString(this.m_buildTime)
    return format(G.TheGameText!.fetch('Version:BuildTime'), dateStr, timeStr)
  }

  /** Return a string with the build location */
  getAsciiBuildLocation(): string {
    return this.m_buildLocation
  }

  /** Return a string with the build location */
  getUnicodeBuildLocation(): string {
    const machine = translate_AsciiString(this.m_buildLocation)
    return format(G.TheGameText!.fetch('Version:BuildMachine'), machine)
  }

  /** Return a string with the build user */
  getAsciiBuildUser(): string {
    return this.m_buildUser
  }

  /** Return a string with the build user */
  getUnicodeBuildUser(): string {
    const user = translate_AsciiString(this.m_buildUser)
    return format(G.TheGameText!.fetch('Version:BuildUser'), user)
  }
}
