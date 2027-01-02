// The part of the settings (settings.ts) that the worker looks after.

import { Comfort, ComfortTranslator, G, setSimpleColors } from '../../engine/all.ts'

export interface ComfortSettings {
  /** How high the camera may stand: as in the original, so high that a wide picture shows as much from top to bottom as one of 4:3, or half as high again. */
  camera: 'original' | 'wide' | 'far'
  /** How many notches of the wheel lie between the lowest camera and the highest. */
  wheel: 'original' | 'quick'
  /** Text grows with the picture and stays in its window, or is as large as in the original. */
  text: 'original' | 'large'
  /** Menus and the control bar on a screen wider than 16:9. */
  windows: 'original' | 'middle'
  /** How large the control bar is: by itself smaller on a large screen, as in the original, or smaller on any. */
  bar: keyof typeof BARS
  /** Where the mouse at the edge of the picture scrolls. */
  edge: 'always' | 'full' | 'never'
  moreKeys: boolean
  /** Zero Hour shows some hundred textures of the first game at half their size, unless the larger ones of that game are taken. */
  textures: 'original' | 'sharp'
  /** The sound goes on while another window has the keys. */
  soundBehind: boolean
  /** Oneself, allies and enemies in one colour each: src/engine/simplecolours.ts */
  simpleColors: boolean
  /** What is spoken in a mission of Zero Hour stands below the picture too: src/engine/spoken.ts */
  subtitles: boolean
}

/** 2027-01-01: the owner's side asks for a size that one can choose, and a smaller one by itself from 1440 lines on. */
export const BARS = { auto: 0, large: 1, medium: 0.8, small: 0.65 } as const
/** What `applyLayout` needs */
export type Layout = Pick<ComfortSettings, 'text' | 'windows' | 'bar'>

/** The size of texts and of the control bar, and the place of windows. What is there already has to be laid out anew afterwards, see size.ts. */
export function applyLayout({ text, windows, bar }: Layout): void {
  Comfort.m_largeText = text === 'large'
  Comfort.m_centerWindows = windows === 'middle'
  Comfort.m_barScale = BARS[bar]
}

/** When the engine is ready, and again when the player has chosen otherwise or has changed to full screen. */
export function applyComfort({ camera, wheel, edge, moreKeys, simpleColors, subtitles }: ComfortSettings, isFull: boolean): void {
  Comfort.m_fitWideScreens = camera !== 'original'
  Comfort.m_cameraHeight = camera === 'far' ? 1.5 : 1
  Comfort.m_wheelSteps = wheel === 'quick' ? 6 : 0
  Comfort.m_edgeScroll = edge === 'always' || (edge === 'full' && isFull)
  Comfort.m_moreKeys = moreKeys
  setSimpleColors(simpleColors)
  Comfort.m_showSpoken = subtitles
  Comfort.m_repairSounds = true
  Comfort.m_noMissions = 'No maps yet. Add some under “Saves” on the start page.'
  if (Comfort.m_translator === null) G.TheMessageStream?.attachTranslator(new ComfortTranslator(), 15) // before the game's own keys
  limitCamera()
}

/** A camera that stood as high as usual still does. */
export function limitCamera(): void {
  const view = G.TheTacticalView
  if (!view) return
  const times = view.m_heightAboveGround / view.getUsualHeight()
  view.limitHeight()
  view.m_heightAboveGround = Math.min(times >= 1 ? times * view.getUsualHeight() : view.m_heightAboveGround, view.m_maxHeightAboveGround)
}
