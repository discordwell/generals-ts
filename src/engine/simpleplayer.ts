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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/simpleplayer.h. Take this line away when the file is translated.

import { untranslated } from './all.ts'

export class WAVEHDR_LIST {
  pwh: number = 0
  next: WAVEHDR_LIST | null = null
}

export class CSimplePlayer {
  STDMETHODCALLTYPE: number = 0
  m_CriSec: unknown = null
  m_whdrHead: WAVEHDR_LIST | null = null
  m_cRef: number = 0
  m_cBuffersOutstanding: number = 0
  m_fEof: number = 0
  m_hCompletionEvent: unknown = null
  m_pReader: number | null = null
  m_pHeader: number | null = null
  m_hwo: number = 0
  m_phrCompletion: number | null = null
  m_hrOpen: number = 0
  m_hOpenEvent: unknown = null
  m_hCloseEvent: unknown = null
  m_pszUrl: unknown = null
  constructor(phr: number | null) { untranslated('CSimplePlayer::CSimplePlayer') }
  destroy(): void { return untranslated('CSimplePlayer::~CSimplePlayer') }
  Play(pszUrl: unknown, dwSecDuration: number, hCompletionEvent: unknown, phrCompletion: number | null): number { return untranslated('CSimplePlayer::Play') }
  Close(): number { return untranslated('CSimplePlayer::Close') }
  OnWaveOutMsg(uMsg: number, dwParam1: number, dwParam2: number): void { return untranslated('CSimplePlayer::OnWaveOutMsg') }
  static WaveProc(hwo: number, uMsg: number, dwInstance: number, dwParam1: number, dwParam2: number): void { return untranslated('CSimplePlayer::WaveProc') }
  AddWaveHeader(pwh: number): number { return untranslated('CSimplePlayer::AddWaveHeader') }
  RemoveWaveHeaders(): void { return untranslated('CSimplePlayer::RemoveWaveHeaders') }
}
