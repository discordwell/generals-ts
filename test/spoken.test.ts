import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AudioHandleSpecialValues, Clock, Comfort, type DisplayString, G, drawSpoken, forgetSpoken, showSpoken, spokenWords } from '../src/engine/all.ts'

// The lines are made up.

test('of a spoken line only what is said is shown', () => {
  assert.equal(spokenWords('*The bridge is open'), 'The bridge is open')
  assert.equal(spokenWords('*(a door slams) Wait\x85 <whispers> who \n is there?'), 'Wait… who is there?')
  for (const empty of ['*', '**', '*(a dog barks)']) assert.equal(spokenWords(empty), '')
})

test('a spoken line is shown while its voice speaks, two at once if two do, and clear of the goals', () => {
  const { TheAudio, TheDisplay, TheDisplayStringManager, TheFontLibrary, TheGameLogic, TheGlobalLanguageData, TheInGameUI } = G, { timeGetTime } = Clock
  const [first, second] = [AudioHandleSpecialValues.AHSV_FirstHandle, AudioHandleSpecialValues.AHSV_FirstHandle + 1]
  let time = 0, isSpeechOn = true, isPaused = false, drawn: [number, string][] = [], strings = 0
  const speaking = new Set<number>()
  const row = (): DisplayString => {
    let text = ''
    strings++
    return { setText: (to: string) => void (text = to), setFont() {}, getWidth: () => 10 * text.length, getSize: (_: unknown, height: { value: number }) => void (height.value = 20), draw: (_: number, y: number) => void drawn.unshift([y, text]) } as unknown as DisplayString
  }
  const ui = { m_messageFont: 'Arial', m_militaryCaptionPointSize: 12, m_militarySubtitle: null as { position: { y: number }; subtitle: string } | null }
  Object.assign(G, {
    TheAudio: { isOn: () => isSpeechOn, isCurrentlyPlaying: (handle: number) => speaking.has(handle) }, TheDisplay: { getWidth: () => 800, getHeight: () => 600, getUILayoutWidth: () => 800, isLetterBoxed: () => false },
    TheDisplayStringManager: { newDisplayString: row, freeDisplayString: () => void strings-- }, TheFontLibrary: { getFont: () => null }, TheGameLogic: { isGamePaused: () => isPaused }, TheGlobalLanguageData: { adjustFontSize: (size: number) => size }, TheInGameUI: ui,
  })
  Clock.timeGetTime = () => time
  const after = (milliseconds: number): string[] => {
    time += milliseconds
    drawn = []
    drawSpoken()
    return drawn.map(([, text]) => text)
  }
  try {
    showSpoken('*Nobody asked for this', first)
    assert.deepEqual(after(0), [])
    Comfort.m_showSpoken = true
    showSpoken('*The bridge is open', first)
    assert.deepEqual(after(0), ['The bridge is open'])
    showSpoken('*Nobody hears this', AudioHandleSpecialValues.AHSV_NoSound)
    assert.deepEqual(after(0), ['The bridge is open'])
    isPaused = true
    assert.deepEqual(after(60_000), ['The bridge is open'])
    isPaused = false
    speaking.add(first)
    assert.deepEqual(after(60_000), ['The bridge is open'])

    showSpoken('*Then we go across', second)
    assert.deepEqual(after(0), ['The bridge is open', 'Then we go across'])
    speaking.clear()
    assert.deepEqual(after(0), ['Then we go across'])
    ui.m_militarySubtitle = { position: { y: 350 }, subtitle: 'GOAL:\nCross the river\nbefore the night' }
    after(0)
    assert.ok(drawn[0]![0] + 20 <= 350)
    assert.deepEqual(after(60_000), [])

    showSpoken('*We have waited the whole night for somebody to come over that bridge, and all that came was a dog with a letter around its neck', first)
    assert.deepEqual(after(0), ['We have waited the whole night for somebody to', 'come over that bridge, and all that came was a'])
    assert.deepEqual(after(7000), ['dog with a letter around its neck'])
    isSpeechOn = false
    showSpoken('*Is anybody there?', AudioHandleSpecialValues.AHSV_NoSound)
    assert.deepEqual(after(0), ['Is anybody there?'])
    forgetSpoken()
    assert.equal(strings, 0)
  } finally {
    Comfort.m_showSpoken = false
    Clock.timeGetTime = timeGetTime
    Object.assign(G, { TheAudio, TheDisplay, TheDisplayStringManager, TheFontLibrary, TheGameLogic, TheGlobalLanguageData, TheInGameUI })
  }
})
