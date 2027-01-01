// Recordings of the program of 2005 play in an engine that calculates as it did, where the page has one (tools/sold.ts). All others play as they always have.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Elsewhere, G, GadgetGameMessage, type GameWindow, GWS_SCROLL_LISTBOX, RecorderClass, type RecorderClass_ReplayHeader, ReplayMenuFile, ReplayMenuSystem, RTS } from '../src/engine/all.ts'

const SOLD = { versionNumber: 0x10004, versionTimeString: 'Mar 10 2005 13:47:03', iniCRC: 0xfeed }
const heads: Record<string, Partial<RecorderClass_ReplayHeader> | null> = {
  'sold.rep': SOLD,
  'later build.rep': { ...SOLD, versionTimeString: 'Oct 9 2026 10:00:00' },
  'ours.rep': { ...SOLD, versionTimeString: '' },
  'patch before.rep': { ...SOLD, versionNumber: 0x10003 },
  'other rules.rep': { ...SOLD, iniCRC: 0xbad },
  'broken.rep': null,
}
const begun: string[] = []
G.TheVersion = { getVersionNumber: () => 0x10004 } as unknown as typeof G.TheVersion
G.TheWritableGlobalData = { m_iniCRC: 0xfeed, m_defaultStartingCash: { m_money: 0 } } as unknown as typeof G.TheWritableGlobalData
G.TheMapCache = { findMap: () => ({}) } as unknown as typeof G.TheMapCache
const recorder: RecorderClass = Object.assign(Object.create(RecorderClass.prototype), {
  readReplayHeader: (header: RecorderClass_ReplayHeader) => heads[header.filename] ? Boolean(Object.assign(header, heads[header.filename])) : false,
  playbackFile: (name: string) => Boolean(begun.push(`here: ${name}`)),
})
G.TheRecorder = recorder

test('only what the program of 2005 has written with these rules is its recording', () => {
  assert.deepEqual(Object.keys(heads).filter(name => recorder.isOfSoldProgram(name)), ['sold.rep'])
  RTS.GENERALS = true
  assert.equal(recorder.isOfSoldProgram('sold.rep'), false, 'the first game was compiled by itself, and its last bits are not known')
  RTS.GENERALS = false
})

test('the list of recordings hands those over where there is an engine for them, and plays all others itself', () => {
  const list = { winGetWindowId: () => 7, winGetStyle: () => GWS_SCROLL_LISTBOX } as unknown as GameWindow
  Object.assign(ReplayMenuFile, { listboxReplayFilesID: 7, listboxReplayFiles: list, parentReplayMenu: null })
  let row = ''
  G.TheGameText = { fetch: (label: string) => label } as unknown as typeof G.TheGameText
  Object.assign(recorder, { getReplayExtention: () => '.rep', getLastReplayFileName: () => 'last' })
  G.TheWindowManager = { winSendSystemMsg: (_: unknown, __: unknown, ___: unknown, to: { string: string }) => void (to.string = row) } as unknown as typeof G.TheWindowManager
  const open = (name: string): string[] => {
    begun.length = 0
    row = name
    ReplayMenuSystem(list, GadgetGameMessage.GLM_DOUBLE_CLICKED, list, 0)
    return [...begun]
  }
  assert.deepEqual(open('sold'), ['here: sold.rep'])
  Elsewhere.play = name => void begun.push(`there: ${name}`)
  assert.deepEqual([...open('sold'), ...open('later build'), ...open('ours')], ['there: sold.rep', 'here: later build.rep', 'here: ours.rep'])
  Elsewhere.play = null
})
