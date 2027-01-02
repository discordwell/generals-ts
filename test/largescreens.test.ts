import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pointerScale } from '../src/browser/pointerscale.ts'
import {
  _ListboxData, _ListEntryRow, AnimateWindow, Clock, Comfort, Display, DisplayString, DisplayStringDummy, G, GadgetListBoxAddEntryText, GadgetListBoxSystem, GameWindow, GameWindowManagerDummy, GlobalLanguage, frameOf, heightAboveBar, isBarOpen, sizeOfLine, sizeOfPart,
  ProcessAnimateWindowSlideFromLeft, ProcessAnimateWindowSlideFromRight, type Ref,
} from '../src/engine/all.ts'

const SIZES = [[800, 600], [1024, 768], [1280, 720], [1366, 768], [1600, 1200], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160]] as const

/** A screen of this size, laid out as the page does it with its best settings. */
function screen(width: number, height: number): Display {
  Comfort.m_largeText = Comfort.m_centerWindows = true
  const display = Object.assign(Object.create(Display.prototype) as Display, { m_width: width, m_height: height })
  G.TheDisplay = display
  G.TheWritableGlobalData = { m_xResolution: width, m_yResolution: height } as typeof G.TheWritableGlobalData
  return display
}

test('text never grows more than the windows in which it stands', () => {
  const language = new GlobalLanguage()
  for (const [width, height] of SIZES) {
    const display = screen(width, height)
    for (const points of [8, 10, 14, 20]) {
      const grown = language.adjustFontSize(points) / points
      assert.ok(grown <= height / 600 && grown <= display.getUILayoutWidth() / 800, `${points} points at ${width}x${height}`)
    }
  }
})

test('nothing is smaller on a screen with more points than on a usual one of the same shape: letters, parts of windows, lines and the pointer', () => {
  const language = new GlobalLanguage()
  const sizesOn = (width: number, height: number): number[] => {
    screen(width, height)
    // The pointer on a screen that has one point for each of the page's.
    return [...[8, 10, 14, 20].map(points => language.adjustFontSize(points)), ...[10, 21, 45].map(sizeOfPart), sizeOfLine(1), 32 * pointerScale(height)]
  }
  for (const [width, height] of [[1920, 1080], [1920, 1200], [1440, 1080], [1350, 1080], [2560, 1080], [3840, 1080]] as const) for (const times of [2, 8 / 3, 3]) {
    const usual = sizesOn(width, height), fine = sizesOn(Math.round(width * times), Math.round(height * times))
    // What is rounded to whole points may miss one.
    fine.forEach((size, i) => assert.ok(size >= usual[i]! * times - 1, `${i}: ${usual[i]} at ${width}x${height}, ${size} with ${times} times as many`))
  }
})

test('one sees the map through the holes of a control bar that a mod has made for a wide screen, and not behind that of the game', () => {
  const barMadeFor = (x: number, y: number): void => void (G.TheControlBar = { getControlBarSchemeManager: () => ({ m_currentScheme: { m_ScreenCreationRes: { x, y } } }) } as unknown as typeof G.TheControlBar)
  Comfort.m_barScale = 1
  for (const [width, height] of SIZES) if (screen(width, height).getUILayoutOriginX() === 0) {
    barMadeFor(800, 600)
    assert.equal(isBarOpen(), false)
    barMadeFor(3840, 2160)
    assert.equal(isBarOpen(), true)
  }
  G.TheControlBar = null
  Comfort.m_barScale = 0
})

test('the control bar is smaller on a large screen, in the middle of its lower edge, and has as many points for each button and letter as on one of 1080 lines', () => {
  const usual = screen(1920, 1080).getHeight()
  for (const [width, height] of SIZES) {
    screen(width, height)
    Comfort.m_barScale = 0
    const all = frameOf('MainMenu.wnd'), bar = frameOf('ControlBar.wnd'), beside = frameOf('GenPowersShortcutBarUS.wnd')
    if (height < 1440) assert.deepEqual(bar, all)
    else assert.ok(bar.scale < 1 && bar.scale * height >= usual, `${bar.scale} of ${height}`)
    assert.ok(bar.y + bar.height === height && Math.abs(2 * bar.x + bar.width - width) <= 1)
    assert.ok(beside.y === bar.y && beside.x + beside.width === all.x + all.width)
    assert.ok(heightAboveBar() >= Math.trunc(height * 0.8) - 1 && heightAboveBar() < height)
    Comfort.m_barScale = 0.65
    assert.equal(frameOf('ControlBarPopupDescription.wnd').width, Math.round(all.width * 0.65))
    Comfort.m_barScale = 1
    assert.deepEqual(frameOf('ControlBar.wnd'), all)
  }
})

test('windows stand in the middle of a screen that is wider than 16:9', () => {
  assert.deepEqual([screen(3440, 1440).getUILayoutWidth(), screen(3440, 1440).getUILayoutOriginX()], [2560, 440])
  for (const [width, height] of SIZES.filter(([width]) => width !== 3440)) assert.deepEqual([screen(width, height).getUILayoutWidth(), screen(width, height).getUILayoutOriginX()], [width, 0])
})

test('a window that slides in ends at its place, and does not take longer on a larger screen', () => {
  Clock.timeGetTime = () => 1000
  const counts = SIZES.flatMap(([width, height]) => {
    screen(width, height)
    return [new ProcessAnimateWindowSlideFromRight(), new ProcessAnimateWindowSlideFromLeft()].map(process => {
      const at = { x: 37, y: 12 }
      const window = { winGetPosition: (x: Ref<number>, y: Ref<number>) => ((x.value = at.x), (y.value = at.y)), winSetPosition: (x: number, y: number) => ((at.x = x), (at.y = y)) }
      const animation = new AnimateWindow()
      animation.m_win = window as unknown as GameWindow
      process.initAnimateWindow(animation)
      let count = 0
      while (!process.updateAnimateWindow(animation)) assert.ok(++count < 1000)
      assert.deepEqual(at, { x: 37, y: 12 })
      return count
    })
  })
  assert.ok(Math.max(...counts) <= counts[0]! + 5, counts.join(' '))
})

test('a row of several lines of large text is as high as they are', () => {
  G.TheWindowManager = new GameWindowManagerDummy()
  G.TheDisplayStringManager = { newDisplayString: () => Object.assign(new DisplayStringDummy(), { getSize: (_width: null, height: Ref<number>) => void (height.value = 130) }) as DisplayString } as unknown as typeof G.TheDisplayStringManager
  const box = new (class extends GameWindow { override winDrawBorder(): void {} })()
  const list = new _ListboxData()
  Object.assign(list, { listLength: 3, columns: 1, columnWidth: [100], displayHeight: 400, listData: Array.from({ length: 3 }, () => new _ListEntryRow()) })
  box.winSetUserData(list)
  box.winSetSystemFunc(GadgetListBoxSystem)
  for (let row = 0; row < 2; row++) GadgetListBoxAddEntryText(box, 'text', 0, -1, 0)
  assert.deepEqual(list.listData!.slice(0, 2).map(row => row.height), [130, 130])
  assert.ok(list.totalHeight >= 260)
})
