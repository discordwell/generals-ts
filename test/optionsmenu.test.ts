import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CopyFile, CreateDirectory, DX8Wrapper, MAKELONG, WM_MOUSEMOVE, WinMainFile, WndProc, XferDisk, readWholeFile } from '../src/engine/all.ts'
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
