import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type DisplayString, G, InGameUI, InGameUI_MilitarySubtitleData } from '../src/engine/all.ts'

test('a caption is typed in the same time however few pictures a machine shows', () => {
  const { TheAudio, TheDisplayStringManager, TheFontLibrary, TheGlobalLanguageData } = G
  const line = (): DisplayString => {
    let text = ''
    return { appendChar: (code: number) => void (text += String.fromCharCode(code)), getText: () => text, getSize() {}, reset() {}, setFont() {} } as unknown as DisplayString
  }
  Object.assign(G, { TheAudio: { addAudioEvent() {} }, TheDisplayStringManager: { newDisplayString: line }, TheFontLibrary: { getFont: () => null }, TheGlobalLanguageData: { m_militaryCaptionSpeed: 2, m_militaryCaptionDelayMS: 750, adjustFontSize: (size: number) => size } })
  const ui = Object.assign(Object.create(InGameUI.prototype) as InGameUI, { m_militaryCaptionFont: 'Courier', m_militaryCaptionPointSize: 12, m_militaryCaptionBold: true })
  /** What stands there at frame 200, with a picture for each so many frames */
  const typed = (frames: number): (string | undefined)[] => {
    const caption = Object.assign(new InGameUI_MilitarySubtitleData(), { subtitle: 'Objective\nDestroy the base before the rocket is ready', lifetime: 300, incrementOnFrame: 10 })
    caption.displayStrings[0] = line()
    for (let frame = 0; frame <= 200; frame += frames) ui.typeSubtitle(caption, frame)
    return caption.displayStrings.map(line => line?.getText())
  }
  try {
    assert.equal(typed(1)[1], 'Destroy the base before the rocket is ready')
    assert.deepEqual(typed(2), typed(1))
    assert.deepEqual(typed(5), typed(1))
  } finally { Object.assign(G, { TheAudio, TheDisplayStringManager, TheFontLibrary, TheGlobalLanguageData }) }
})
