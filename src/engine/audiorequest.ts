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

// Translated to TypeScript and changed: AudioRequest.cpp and AudioRequest.h.

import { type AudioEventRTS, RequestType } from './all.ts'

export class AudioRequest {
  m_request: RequestType = RequestType.AR_Play
  /** One place for both in the C++. m_usePendingEvent says which of the two counts. */
  m_pendingEvent: AudioEventRTS | null = null
  m_handleToInteractOn: number = 0
  m_usePendingEvent: boolean = false
  m_requiresCheckForSample: boolean = false
  /** Ours: its sound was stopped while it waited here. */
  m_isStopped: boolean = false
  destroy(): void {}
}
