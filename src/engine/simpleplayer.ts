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

// Translated to TypeScript and changed: simpleplayer.cpp, simpleplayer.h.

import { LaunchURL, MakeEscapedURL, type Ref, ref } from './all.ts'

// winerror.h and nserror.h of Windows. An HRESULT is a signed number of 32 bits.
export const S_OK = 0
export const E_NOINTERFACE = 0x80004002 | 0
export const E_UNEXPECTED = 0x8000ffff | 0
export const E_OUTOFMEMORY = 0x8007000e | 0
const NS_E_NO_STREAM = 0xc00d0033 | 0
export const SUCCEEDED = (hr: number): boolean => hr >= 0
export const FAILED = (hr: number): boolean => hr < 0

// mmsystem.h of Windows
const WAVE_MAPPER = 0xffffffff
const CALLBACK_FUNCTION = 0x00030000
const WOM_DONE = 0x3bd
const sizeof_WAVEFORMATEX = 18
const offsetof_cbSize = 16

// wmsdkidl.h of the Windows Media Format SDK
const IID_IWMHeaderInfo = '96406bda-2b2b-11d3-b36b-00c04f6108ff'
const WMMEDIATYPE_Audio = '73647561-0000-0010-8000-00aa00389b71'
const WMT_OPENED = 1
const WMT_EOF = 4
const WMT_END_OF_SEGMENT = 5
const WMT_NO_RIGHTS = 9
const WMT_CLOSED = 13
const WMT_SOURCE_SWITCH = 22

export type HANDLE = object
export type HWAVEOUT = object

export class WAVEHDR {
  lpData: Uint8Array = new Uint8Array(0)
  dwBufferLength: number = 0
  dwBytesRecorded: number = 0
  dwUser: number = 0
  dwFlags: number = 0
  dwLoops: number = 0
}

/** pbFormat holds a WAVEFORMATEX and the cbSize bytes behind it. */
export interface WM_MEDIA_TYPE {
  majortype: string
  pbFormat: Uint8Array
}

export interface IUnknown {
  QueryInterface(riid: string, ppvObject: Ref<unknown>): number
  AddRef(): number
  Release(): number
}

export interface INSSBuffer extends IUnknown {
  GetBufferAndLength(ppdwBuffer: Ref<Uint8Array>, pdwLength: Ref<number>): number
}

export interface IWMOutputMediaProps extends IUnknown {
  GetMediaType(pType: WM_MEDIA_TYPE | null, pcbType: Ref<number>): number
}

export interface IWMHeaderInfo extends IUnknown {
  GetAttributeCount(wStreamNum: number, pcAttributes: Ref<number>): number
  GetAttributeByIndex(wIndex: number, pwStreamNum: Ref<number>, pwszName: Uint16Array | null, pcchNameLen: Ref<number>, pType: Ref<number>, pValue: Uint8Array | null, pcbLength: Ref<number>): number
}

export interface IWMReaderCallback extends IUnknown {
  OnSample(dwOutputNum: number, cnsSampleTime: bigint, cnsSampleDuration: bigint, dwFlags: number, pSample: INSSBuffer, pvContext: unknown): number
  /** pValue is the address of the licence with WMT_NO_RIGHTS. Nobody reads it otherwise. */
  OnStatus(Status: number, hr: number, dwType: number, pValue: string | null, pvContext: unknown): number
}

export interface IWMReader extends IUnknown {
  Open(pwszURL: string, pCallback: IWMReaderCallback, pvContext: unknown): number
  Close(): number
  GetOutputCount(pcOutputs: Ref<number>): number
  GetOutputProps(dwOutputNum: number, ppOutput: Ref<IWMOutputMediaProps | null>): number
  Start(cnsStart: bigint, cnsDuration: bigint, fRate: number, pvContext: unknown): number
}

/** What the player asks of Windows. */
export interface WindowsMedia {
  CreateEvent(bManualReset: boolean, bInitialState: boolean, lpName: string): HANDLE | null
  SetEvent(hEvent: HANDLE | null): void
  /** Comes back when the event is set. The reader's thread sets it by way of OnStatus, so whoever waits here has to let that call through. */
  WaitForSingleObject(hHandle: HANDLE | null): void
  CloseHandle(hObject: HANDLE): void
  /** null for a path that is longer than MAX_PATH. */
  _wfullpath(relPath: string): string | null
  WMCreateReader(pUnkReserved: null, dwRights: number, ppReader: Ref<IWMReader | null>): number
  waveOutOpen(phwo: Ref<HWAVEOUT | null>, uDeviceID: number, pwfx: Uint8Array, dwCallback: typeof CSimplePlayer.WaveProc, dwInstance: CSimplePlayer, fdwOpen: number): void
  waveOutClose(hwo: HWAVEOUT): void
  waveOutPrepareHeader(hwo: HWAVEOUT | null, pwh: WAVEHDR): void
  waveOutUnprepareHeader(hwo: HWAVEOUT | null, pwh: WAVEHDR): void
  waveOutWrite(hwo: HWAVEOUT | null, pwh: WAVEHDR): void
}

/** Whoever wants to use the player puts Windows Media in here first. Nobody in the original makes a player, and its project files leave simpleplayer.cpp out. */
export const SimplePlayerFile = { Windows: null as unknown as WindowsMedia }

/** The list of wave headers that wait for the caller to unprepare and free them. */
export class WAVEHDR_LIST {
  pwh: WAVEHDR
  next: WAVEHDR_LIST | null = null
  constructor(pwh: WAVEHDR) { this.pwh = pwh }
}

export const SIMPLE_PLAYER_OPEN_EVENT = '45ab58e0-382e-4d1c-ac50-88a5f9601851'
export const SIMPLE_PLAYER_CLOSE_EVENT = '276095fa-a8e0-48e6-ac61-8b0002345607'
export const WMAPLAY_EVENT = '9e828a72-64f3-48f0-9de8-13dafd0cbd3a'

/** Left out: the critical section, since there is one thread here, and what follows when `new` gives NULL. */
export class CSimplePlayer implements IWMReaderCallback {
  m_whdrHead: WAVEHDR_LIST | null
  m_cRef: number
  m_cBuffersOutstanding: number
  m_fEof: boolean
  m_hCompletionEvent: HANDLE | null
  m_pReader: IWMReader | null
  m_pHeader: IWMHeaderInfo | null
  m_hwo: HWAVEOUT | null
  m_phrCompletion: Ref<number> | null = null
  m_hrOpen: number
  m_hOpenEvent: HANDLE | null
  m_hCloseEvent: HANDLE | null
  /** Its first bytes are m_wfx, a union in the C++. */
  m_WfxBuf: Uint8Array = new Uint8Array(1024)
  m_pszUrl: string | null

  constructor(phr: Ref<number>) {
    const Windows = SimplePlayerFile.Windows
    this.m_cRef = 1
    this.m_cBuffersOutstanding = 0

    this.m_pReader = null

    this.m_pHeader = null
    this.m_hwo = null

    this.m_fEof = false
    this.m_pszUrl = null

    phr.value = S_OK

    this.m_hOpenEvent = Windows.CreateEvent(false, false, SIMPLE_PLAYER_OPEN_EVENT)
    if (null === this.m_hOpenEvent) phr.value = E_OUTOFMEMORY
    this.m_hCloseEvent = Windows.CreateEvent(false, false, SIMPLE_PLAYER_CLOSE_EVENT)
    if (null === this.m_hCloseEvent) phr.value = E_OUTOFMEMORY

    this.m_hrOpen = S_OK

    this.m_hCompletionEvent = null

    this.m_whdrHead = null
  }

  destroy(): void {
    const Windows = SimplePlayerFile.Windows
    this.Close()

    // final remove of everything in the wave header list
    this.RemoveWaveHeaders()

    if (this.m_pHeader !== null) {
      this.m_pHeader.Release()
      this.m_pHeader = null
    }

    if (this.m_pReader !== null) {
      this.m_pReader.Release()
      this.m_pReader = null
    }

    if (this.m_hwo !== null) Windows.waveOutClose(this.m_hwo)

    if (this.m_hOpenEvent) Windows.CloseHandle(this.m_hOpenEvent)
    if (this.m_hCloseEvent) Windows.CloseHandle(this.m_hCloseEvent)
  }

  QueryInterface(riid: string, ppvObject: Ref<unknown>): number {
    return E_NOINTERFACE
  }

  AddRef(): number {
    return ++this.m_cRef >>> 0
  }

  Release(): number {
    const uRet = --this.m_cRef >>> 0

    if (0 === uRet) this.destroy()

    return uRet
  }

  OnSample(dwOutputNum: number, cnsSampleTime: bigint, cnsSampleDuration: bigint, dwFlags: number, pSample: INSSBuffer, pvContext: unknown): number {
    if (0 !== dwOutputNum) return S_OK

    const pData = ref(new Uint8Array(0))
    const cbData = ref(0)

    // first UnprepareHeader and remove everything in the ready list
    this.RemoveWaveHeaders()

    const hr = pSample.GetBufferAndLength(pData, cbData)
    if (FAILED(hr)) return E_UNEXPECTED

    const pwh = new WAVEHDR()
    pwh.lpData = new Uint8Array(pData.value.subarray(0, cbData.value)) // slice() of a Buffer of Node copies nothing
    pwh.dwBufferLength = cbData.value
    pwh.dwBytesRecorded = cbData.value
    pwh.dwUser = 0
    pwh.dwLoops = 0
    pwh.dwFlags = 0

    // The original overwrites the results of the waveOut functions with MMSYSERR_NOERROR, here and in Play, so its branches for their errors never run.
    SimplePlayerFile.Windows.waveOutPrepareHeader(this.m_hwo, pwh)

    SimplePlayerFile.Windows.waveOutWrite(this.m_hwo, pwh)

    ++this.m_cBuffersOutstanding

    return S_OK
  }

  Play(pszUrl: string, dwSecDuration: number, hCompletionEvent: HANDLE | null, phrCompletion: Ref<number> | null): number {
    const Windows = SimplePlayerFile.Windows
    let hr: number

    // If the URL is not a UNC path, a full path, or an Internet-style URL then assume it is
    // a relative local file name that needs to be expanded to a full path.
    if (!pszUrl.includes('\\\\') && !pszUrl.includes(':\\') && !pszUrl.includes('://')) {
      const pszCheck = Windows._wfullpath(pszUrl)

      if (null === pszCheck) return E_UNEXPECTED

      pszUrl = pszCheck
    }

    this.m_pszUrl = pszUrl

    // Attempt to open the URL
    this.m_hCompletionEvent = hCompletionEvent

    this.m_phrCompletion = phrCompletion

    const pReader = ref(this.m_pReader)
    hr = Windows.WMCreateReader(null, 0, pReader)
    this.m_pReader = pReader.value

    if (FAILED(hr)) return hr

    // Open the file
    hr = this.m_pReader!.Open(this.m_pszUrl, this, null)
    if (SUCCEEDED(hr)) {
      Windows.WaitForSingleObject(this.m_hOpenEvent)
      hr = this.m_hrOpen
    }
    if (NS_E_NO_STREAM === hr) {
      // Waiting for transmission to begin...
      Windows.WaitForSingleObject(this.m_hOpenEvent)
      hr = this.m_hrOpen
    }
    if (FAILED(hr)) return hr

    // It worked! The original writes the attributes into its log, and gives up when one cannot be read.
    const pHeader = ref(this.m_pHeader)
    hr = this.m_pReader!.QueryInterface(IID_IWMHeaderInfo, pHeader)
    this.m_pHeader = pHeader.value
    if (FAILED(hr)) return hr

    const wAttrCnt = ref(0)

    hr = this.m_pHeader!.GetAttributeCount(0, wAttrCnt)
    if (FAILED(hr)) return hr

    for (let i = 0; i < wAttrCnt.value; i++) {
      const wStream = ref(0)
      const cchNamelen = ref(0)
      const type = ref(0)
      const cbLength = ref(0)

      hr = this.m_pHeader!.GetAttributeByIndex(i, wStream, null, cchNamelen, type, null, cbLength)
      if (FAILED(hr)) break

      const pwszName = new Uint16Array(cchNamelen.value)
      const pValue = new Uint8Array(cbLength.value)

      hr = this.m_pHeader!.GetAttributeByIndex(i, wStream, pwszName, cchNamelen, type, pValue, cbLength)
      if (FAILED(hr)) break
    }

    if (FAILED(hr)) return hr

    // "Make sure we're audio only", but more than one output is only logged
    const cOutputs = ref(0)

    hr = this.m_pReader!.GetOutputCount(cOutputs)
    if (FAILED(hr)) return hr

    const pProps = ref<IWMOutputMediaProps | null>(null)
    hr = this.m_pReader!.GetOutputProps(0, pProps)
    if (FAILED(hr)) return hr

    const cbBuffer = ref(0)

    hr = pProps.value!.GetMediaType(null, cbBuffer)
    if (FAILED(hr)) {
      pProps.value!.Release()
      return hr
    }

    const pMediaType: WM_MEDIA_TYPE = { majortype: '', pbFormat: new Uint8Array(0) }

    hr = pProps.value!.GetMediaType(pMediaType, cbBuffer)
    if (FAILED(hr)) {
      pProps.value!.Release()
      return hr
    }

    pProps.value!.Release()

    if (pMediaType.majortype !== WMMEDIATYPE_Audio) return E_UNEXPECTED

    // Set up for audio playback
    const pwfx = pMediaType.pbFormat
    const cbSize = pwfx[offsetof_cbSize]! | (pwfx[offsetof_cbSize + 1]! << 8)
    this.m_WfxBuf.set(pwfx.subarray(0, sizeof_WAVEFORMATEX + cbSize))

    const hwo = ref(this.m_hwo)
    Windows.waveOutOpen(hwo, WAVE_MAPPER, this.m_WfxBuf, CSimplePlayer.WaveProc, this, CALLBACK_FUNCTION)
    this.m_hwo = hwo.value

    // Start reading the data (and rendering the audio)
    const cnsDuration = BigInt(dwSecDuration) * 10000000n
    hr = this.m_pReader!.Start(0n, cnsDuration, 1.0, null)

    return hr
  }

  OnStatus(Status: number, hr: number, dwType: number, pValue: string | null, pvContext: unknown): number {
    const Windows = SimplePlayerFile.Windows
    // The other cases of the original only write into its log.
    switch (Status) {
      case WMT_OPENED:
      case WMT_SOURCE_SWITCH:
        this.m_hrOpen = hr
        Windows.SetEvent(this.m_hOpenEvent)
        break

      case WMT_EOF:
      case WMT_END_OF_SEGMENT:
        // cleanup and exit
        this.m_fEof = true

        if (0 === this.m_cBuffersOutstanding) Windows.SetEvent(this.m_hCompletionEvent)

        break

      case WMT_NO_RIGHTS: {
        const pwszEscapedURL = ref<string | null>(null)

        hr = MakeEscapedURL(this.m_pszUrl, pwszEscapedURL)

        if (SUCCEEDED(hr)) LaunchURL(`${pValue}&filename=${pwszEscapedURL.value}&embedded=false`)
        break
      }

      case WMT_CLOSED:
        Windows.SetEvent(this.m_hCloseEvent)
        break
    }

    return S_OK
  }

  Close(): number {
    let hr = S_OK

    if (null !== this.m_pReader) {
      hr = this.m_pReader.Close()

      if (SUCCEEDED(hr)) SimplePlayerFile.Windows.WaitForSingleObject(this.m_hCloseEvent)
    }

    return hr
  }

  OnWaveOutMsg(uMsg: number, dwParam1: unknown, dwParam2: unknown): void {
    if (WOM_DONE === uMsg) {
      // add the wave header to ready-to-free list for the caller
      // to pick up and free in the next OnSample call
      this.AddWaveHeader(dwParam1 as WAVEHDR)

      --this.m_cBuffersOutstanding

      if (this.m_fEof && 0 === this.m_cBuffersOutstanding) SimplePlayerFile.Windows.SetEvent(this.m_hCompletionEvent)
    }
  }

  static WaveProc(hwo: HWAVEOUT, uMsg: number, dwInstance: CSimplePlayer, dwParam1: unknown, dwParam2: unknown): void {
    const pThis = dwInstance

    pThis.OnWaveOutMsg(uMsg, dwParam1, dwParam2)
  }

  AddWaveHeader(pwh: WAVEHDR): number {
    const tmp = new WAVEHDR_LIST(pwh)

    tmp.next = this.m_whdrHead
    this.m_whdrHead = tmp
    return S_OK
  }

  RemoveWaveHeaders(): void {
    while (null !== this.m_whdrHead) {
      const tmp = this.m_whdrHead.next
      SimplePlayerFile.Windows.waveOutUnprepareHeader(this.m_hwo, this.m_whdrHead.pwh)
      this.m_whdrHead = tmp
    }
  }
}
