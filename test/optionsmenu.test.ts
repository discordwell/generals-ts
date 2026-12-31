import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CopyFile, CreateDirectory, DX8Wrapper, G, GadgetGameMessage, GameWindowMessage, MAKELONG, OptionPreferences, OptionsMenuFile, OptionsMenuInit, OptionsMenuSystem, type Ref, Shell, WM_MOUSEMOVE, WinMainFile, WndProc, XferDisk,
  readWholeFile,
} from '../src/engine/all.ts'
import { standIn } from '../judge/stand-in.ts'

test('the mouse reaches all of a picture that has become larger', t => {
  const seen: unknown[] = []
  WinMainFile.TheWin32Mouse = standIn<NonNullable<typeof WinMainFile.TheWin32Mouse>>({ addWin32Event: (_message: number, _wParam: number, lParam: number) => void seen.push(lParam) })
  DX8Wrapper.D3DDevice = standIn<NonNullable<typeof DX8Wrapper.D3DDevice>>({})
  t.mock.method(DX8Wrapper, 'Reset_Device', () => true)
  const place = MAKELONG(1000, 700)
  WndProc(WM_MOUSEMOVE, 0, place)
  assert.deepEqual(seen, [])
  DX8Wrapper.Set_Device_Resolution(1024, 768, 32, 1, true)
  WndProc(WM_MOUSEMOVE, 0, place)
  assert.deepEqual(seen, [place])
})

test('a file is not copied to a name that Windows refuses, or into a folder that is not there', () => {
  CreateDirectory('C:\\Replays')
  XferDisk.files.set('C:\\Replays\\last.rep', new Uint8Array([1, 2]))
  for (const name of ['a/b', 'a\\b', 'a?', 'a:b', '"a"']) assert.equal(CopyFile('C:\\Replays\\last.rep', `C:\\Replays\\${name}.rep`, false), false, name)
  assert.equal(CopyFile('C:\\Replays\\last.rep', 'C:\\Replays\\a b.rep', false), true)
  assert.deepEqual(readWholeFile('C:\\Replays\\a b.rep'), new Uint8Array([1, 2]))
})

/** A part of the engine that does nothing but this. */
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

test('a resolution that was once accepted has a way back to a picture as large as the window', t => {
  const kept = new Map<string, string>()
  t.mock.method(OptionPreferences.prototype, 'load', function (this: OptionPreferences) { return kept.forEach((value, key) => this.set(key, value)), true })
  t.mock.method(OptionPreferences.prototype, 'write', function (this: OptionPreferences) { return kept.clear(), this.forEach((value, key) => kept.set(key, value)), true })
  t.mock.method(Shell.prototype, 'init', () => {})
  t.mock.method(Shell.prototype, 'push', () => {})
  t.mock.method(Shell.prototype, 'destroy', () => {})
  const modes = [[800, 600], [1024, 768]] as const
  let size: [number, number] = [1500, 850]
  let rows: string[] = []
  let row = -1
  const window = (id: string): never => quiet({
    winGetWindowId: () => id,
    winGetParent: () => null,
    winGetInstanceData: () => ({ m_state: 0 }),
    winGetUserData: () => ({ position: 0 }),
  })
  Object.assign(G, {
    TheNameKeyGenerator: { nameToKey: (name: string) => name },
    TheWindowManager: quiet({
      winGetWindowFromId: (_parent: unknown, id: string) => window(id),
      winSendSystemMsg: (of: { winGetWindowId(): string } | null, message: number, a: unknown, b: unknown) => {
        if (!of?.winGetWindowId().endsWith('Resolution')) return
        if (message === GadgetGameMessage.GCM_DEL_ALL) rows = []
        else if (message === GadgetGameMessage.GCM_ADD_ENTRY) rows.push((a as Ref<string>).value)
        else if (message === GadgetGameMessage.GCM_SET_SELECTION) row = a as number
        else if (message === GadgetGameMessage.GCM_GET_SELECTION) (b as Ref<number>).value = row
      },
    }),
    TheDisplay: quiet({
      getWidth: () => size[0], getHeight: () => size[1], getDisplayModeCount: () => modes.length,
      getDisplayModeDescription: (i: number, x: Ref<number>, y: Ref<number>) => void ([x.value, y.value] = modes[i]!),
      setDisplayMode: (x: number, y: number) => ((size = [x, y]), true),
    }),
    TheWritableGlobalData: quiet({ m_xResolution: size[0], m_yResolution: size[1] }),
    TheAudio: quiet({ getAudioSettings: () => ({ m_relative2DVolume: 0 }) }), TheVersion: quiet(), TheGameEngine: quiet(), TheGameLogic: quiet(), TheGameText: quiet({ fetch: () => '' }), TheGameLODManager: quiet(), TheInGameUI: quiet(),
    TheShell: quiet(), TheHeaderTemplateManager: quiet(), TheMouse: quiet(), TheScriptEngine: quiet(),
  })
  OptionsMenuFile.windowSize = { width: 1500, height: 850 }
  const press = (button: string): void => void OptionsMenuSystem(quiet(), GadgetGameMessage.GBM_SELECTED, window(`OptionsMenu.wnd:${button}`), 0)
  OptionsMenuSystem(quiet(), GameWindowMessage.GWM_CREATE, 0, 0)

  OptionsMenuInit(quiet(), null)
  assert.deepEqual([rows, row], [['as the window', '800 x 600', '1024 x 768'], 0])
  row = 2
  press('ButtonAccept')
  assert.deepEqual([size, kept.get('Resolution')], [[1024, 768], '1024 768'])

  OptionsMenuInit(quiet(), null)
  assert.equal(row, 2)
  OptionsMenuFile.windowSize = { width: 1400, height: 900 }
  row = 0
  press('ButtonAccept')
  assert.deepEqual([size, kept.has('Resolution')], [[1400, 900], false])
})
