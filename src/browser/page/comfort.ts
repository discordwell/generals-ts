// The part of the settings (settings.ts) that the worker looks after.

import { Comfort, ComfortTranslator, G } from '../../engine/all.ts'

export interface ComfortSettings {
  /** How high the camera may stand: as in the original, so high that a wide picture shows as much from top to bottom as one of 4:3, or half as high again. */
  camera: 'original' | 'wide' | 'far'
  /** How many notches of the wheel lie between the lowest camera and the highest. */
  wheel: 'original' | 'quick'
  text: 'original' | 'large'
  /** Where the mouse at the edge of the picture scrolls. */
  edge: 'always' | 'full' | 'never'
  moreKeys: boolean
  /** The sound goes on while another window has the keys. */
  soundBehind: boolean
}

/** When the engine is ready, and again when the player has chosen otherwise or has changed to full screen. */
export function applyComfort({ camera, wheel, text, edge, moreKeys }: ComfortSettings, isFull: boolean): void {
  Comfort.m_fitWideScreens = camera !== 'original'
  Comfort.m_cameraHeight = camera === 'far' ? 1.5 : 1
  Comfort.m_wheelSteps = wheel === 'quick' ? 6 : 0
  Comfort.m_largeText = text === 'large'
  Comfort.m_edgeScroll = edge === 'always' || (edge === 'full' && isFull)
  Comfort.m_moreKeys = moreKeys
  if (Comfort.m_translator === null) G.TheMessageStream?.attachTranslator(new ComfortTranslator(), 15) // before the game's own keys
  limitCamera()
}

/** A camera that stood as high as it could still does. */
export function limitCamera(): void {
  const view = G.TheTacticalView
  if (!view) return
  const isHighest = view.m_heightAboveGround >= view.m_maxHeightAboveGround
  view.limitHeight()
  if (isHighest || view.m_heightAboveGround > view.m_maxHeightAboveGround) view.m_heightAboveGround = view.m_maxHeightAboveGround
}
