import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DisplayStringDummy, G, GameFont, HIWORD, InGameUI_MilitarySubtitleData, MAKELONG, NameKeyGenerator, ref } from '../src/engine/all.ts'
import { changeSize } from '../src/browser/page/size.ts'

const LAYOUT = { text: 'original', windows: 'original', bar: 'large' } as const

/** The window of the radar in the control bar that is made anew */
const NEW_RADAR = {}

const fontOf = (nameString: string, pointSize: number, bold: boolean): GameFont => Object.assign(new GameFont(), { nameString, pointSize, bold, height: pointSize })

/** A letter is as wide as its font is high. */
class Line extends DisplayStringDummy {
  override getSize(width: ReturnType<typeof ref<number>> | null, height: ReturnType<typeof ref<number>> | null): void {
    if (width) width.value = this.getTextLength() * this.getFont()!.pointSize
    if (height) height.value = this.getFont()!.pointSize
  }
}

/** A game of 800x600 whose control bar can be seen or not, with a caption of two lines. */
function start(isBarHidden: boolean): { caption: InGameUI_MilitarySubtitleData; bar: { isHidden: boolean }; mouse: { x: number; y: number }; event: { lParam: number } } {
  let size = [800, 600]
  const bar = { isHidden: isBarHidden }
  const mouse = { x: 400, y: 599 }
  const event = { lParam: MAKELONG(400, 599) }
  const nothing = (): void => {}
  const window = { winIsHidden: () => bar.isHidden, winHide: (hide: boolean) => void (bar.isHidden = hide) }
  const TheNameKeyGenerator = new NameKeyGenerator()
  TheNameKeyGenerator.init()
  // What a change of the size asks of the engine.
  Object.assign(G, {
    TheNameKeyGenerator,
    TheWritableGlobalData: {},
    TheDisplay: { getWidth: () => size[0], getHeight: () => size[1], getUILayoutWidth: () => size[0], getUILayoutOriginX: () => 0, isMoviePlaying: () => false, getBitDepth: () => 32, getWindowed: () => true, setDisplayMode: (x: number, y: number) => ((size = [x, y]), true) },
    TheGameLogic: { isLoadingMap: () => false, isInGame: () => true, isInShellGame: () => false, isInReplayGame: () => false },
    TheGameEngine: { isWaiting: () => false, serviceWindowsOS: nothing },
    TheGlobalLanguageData: { adjustFontSize: (points: number) => (points * size[0]!) / 800 },
    TheHeaderTemplateManager: { headerNotifyResolutionChange: nothing },
    TheMouse: { mouseNotifyResolutionChange: nothing, setMouseLimits: nothing, m_eventBuffer: [event], getMouseStatus: () => ({ pos: mouse }) },
    TheTacticalView: { m_heightAboveGround: 100, m_maxHeightAboveGround: 300, getUsualHeight: () => 300, limitHeight: nothing, setHeight: nothing },
    ThePlayerList: { getLocalPlayer: () => null },
    TheWindowManager: { winGetWindowFromId: (_window: unknown, id: number) => (id === TheNameKeyGenerator.nameToKey('ControlBar.wnd:ControlBarParent') ? window : id === TheNameKeyGenerator.nameToKey('ControlBar.wnd:LeftHUD') ? NEW_RADAR : null), winGetWindowList: () => null, winFindFont: fontOf },
    TheRadar: { m_radarWindow: {} },
    TheControlBar: { setControlBarSchemeByPlayer: () => void (bar.isHidden = false), initSpecialPowershortcutBar: nothing, hideSpecialPowerShortcut: nothing, hidePurchaseScience: nothing, markUIDirty: nothing },
  })

  const caption = new InGameUI_MilitarySubtitleData()
  caption.position.x = caption.blockPos.x = 10
  caption.position.y = 300
  caption.currentDisplayString = 1
  for (const [i, text] of ['first', 'two'].entries()) {
    const line = (caption.displayStrings[i] = new Line())
    line.setFont(fontOf('Courier', 12, false))
    line.setText(text)
  }
  caption.displayStrings[0]!.m_next = caption.displayStrings[1]!
  Object.assign(G, { TheDisplayStringManager: { m_stringList: caption.displayStrings[0] }, TheInGameUI: { m_militarySubtitle: caption, recreateControlBar: nothing, m_currentIdleWorkerDisplay: 2 } })
  return { caption, bar, mouse, event }
}

test('a window of another size leaves the control bar out of a scene that has none', () => {
  for (const isHidden of [true, false]) {
    const { bar } = start(isHidden)
    assert.equal(changeSize(1600, 900, LAYOUT), true)
    assert.equal(bar.isHidden, isHidden)
  }
})

test('a caption keeps its place and its share of the picture, with the block behind its last letter', () => {
  const { caption } = start(true)
  changeSize(1600, 900, LAYOUT)
  assert.deepEqual([caption.position.x, caption.position.y], [20, 450])
  assert.deepEqual(caption.displayStrings.slice(0, 2).map(line => line!.getFont()!.pointSize), [24, 24])
  assert.deepEqual([caption.blockPos.x, caption.blockPos.y], [20 + 3 * 24, 450 + 24])
})

test('a mouse at the lower edge is not at the edge of a picture of another size, or the view would scroll until it moves', () => {
  for (const height of [500, 700]) {
    const { mouse, event } = start(false)
    changeSize(800, height, LAYOUT)
    for (const y of [mouse.y, HIWORD(event.lParam)]) assert.ok(y > height / 2 && y < height - 3)
  }
})

test('the radar draws what the camera sees into the new control bar, and its button for idle workers is looked at anew', () => {
  start(false)
  changeSize(1600, 900, LAYOUT)
  assert.equal(G.TheRadar!.m_radarWindow, NEW_RADAR)
  assert.equal(G.TheInGameUI!.m_currentIdleWorkerDisplay, -1)
})

// The names in the menu of a skirmish were cut off when the window became larger: a combo box gives its font to its parts, and these grew a second time.
test('the letters of a list grow once, as the list does', () => {
  start(false)
  class Box {
    font = fontOf('Arial', 12, false)
    readonly part: Box | null
    readonly parent: Box | null = null
    constructor(part: Box | null) {
      this.part = part
      if (part) Object.assign(part, { parent: this })
    }
    winGetPosition(): void {}
    winGetSize(): void {}
    winSetPosition(): void {}
    winSetSize(): void {}
    winGetNext(): null { return null }
    winGetChild(): Box | null { return this.part }
    winGetParent(): Box | null { return this.parent }
    winGetInstanceData(): object { return { m_headerTemplateName: '' } }
    winGetFont(): GameFont { return this.font }
    winSetFont(font: GameFont): void {
      this.font = font
      this.part?.winSetFont(font)
    }
  }
  const text = new Box(null), list = new Box(text)
  Object.assign(G.TheWindowManager!, { winGetWindowList: () => list })
  changeSize(1600, 900, LAYOUT)
  assert.deepEqual([list.font.pointSize, text.font.pointSize], [24, 24])
})
