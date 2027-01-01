// For tests of the editor: a map with nothing on it.

import type { MapData } from '../src/editor/map.ts'

export function empty(): MapData {
  const none = new Int16Array(0)
  return {
    ground: { width: 100, height: 100, border: 0, sizes: [], heights: new Uint8Array(0), tiles: none, blends: none, thirds: none, cliffs: new Uint16Array(0), closed: new Uint8Array(0), textures: [], edgeTextures: [], blendKinds: [], cliffKinds: [] },
    world: {}, lights: { hour: 2, lights: [], shadow: null }, rest: null,
    things: new Map(), areas: new Map(), links: new Map(), sides: new Map(), teams: new Map(), folders: new Map(), scripts: new Map(), texts: new Map(),
  }
}
