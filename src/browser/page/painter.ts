// UNTIL THE DRAWING IS THERE: the running game from above, the ground's heights in grey and each object as a mark in the colour of its player. Goes away with the first real picture.

import { G, KindOfType, Region3D } from '../../engine/all.ts'

export class Painter {
  readonly context: OffscreenCanvasRenderingContext2D
  #ground: OffscreenCanvas | null = null
  #map = ''

  constructor(canvas: OffscreenCanvas) {
    this.context = canvas.getContext('2d')!
  }

  draw(): void {
    const { context } = this
    const { width, height } = context.canvas
    context.fillStyle = '#000'
    context.fillRect(0, 0, width, height)
    const TheGameLogic = G.TheGameLogic!
    context.font = '14px sans-serif'
    if (!TheGameLogic.isInGame() || !TheGameLogic.getFirstObject()) {
      context.fillStyle = '#ccc'
      context.fillText('The engine runs, no game yet.', 12, 24)
      return
    }
    const extent = new Region3D()
    G.TheTerrainLogic!.getExtent(extent)
    const wide = extent.hi.x - extent.lo.x
    const high = extent.hi.y - extent.lo.y
    const scale = Math.min(width / wide, height / high)
    const left = (width - wide * scale) / 2
    const top = (height - high * scale) / 2
    if (this.#map !== G.TheWritableGlobalData!.m_mapName) {
      this.#map = G.TheWritableGlobalData!.m_mapName
      this.#ground = this.#paintGround(extent, Math.ceil(wide * scale), Math.ceil(high * scale))
    }
    context.drawImage(this.#ground!, left, top)
    for (let object = TheGameLogic.getFirstObject(); object; object = object.getNextObject()) {
      const { x, y } = object.getPosition()
      const isBig = object.isKindOf(KindOfType.KINDOF_STRUCTURE)
      const isSmall = object.isKindOf(KindOfType.KINDOF_INFANTRY) || object.isKindOf(KindOfType.KINDOF_PROJECTILE)
      const color = object.getControllingPlayer()?.getPlayerColor() ?? 0
      const size = isBig ? 9 : isSmall ? 3 : 5
      context.fillStyle = object.getControllingPlayer() === G.ThePlayerList!.getNeutralPlayer() ? '#776' : `#${(color & 0xffffff).toString(16).padStart(6, '0')}`
      context.fillRect(left + (x - extent.lo.x) * scale - size / 2, top + (extent.hi.y - y) * scale - size / 2, size, size)
    }
    context.fillStyle = '#ff8'
    context.fillText(`frame ${TheGameLogic.getFrame()}, money ${G.ThePlayerList!.getLocalPlayer()!.getMoney().countMoney()}`, 12, 24)
  }

  #paintGround(extent: Region3D, width: number, height: number): OffscreenCanvas {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')!
    const picture = context.createImageData(width, height)
    const heights = new Float32Array(width * height)
    let lowest = Infinity
    let highest = -Infinity
    const place = (index: number): [number, number] => [
      extent.lo.x + ((index % width) / width) * (extent.hi.x - extent.lo.x), extent.hi.y - (Math.floor(index / width) / height) * (extent.hi.y - extent.lo.y),
    ]
    for (let index = 0; index < heights.length; index++) {
      const ground = G.TheTerrainLogic!.getGroundHeight(...place(index))
      heights[index] = ground
      lowest = Math.min(lowest, ground)
      highest = Math.max(highest, ground)
    }
    for (let index = 0; index < heights.length; index++) {
      const light = 40 + (140 * (heights[index]! - lowest)) / Math.max(1, highest - lowest)
      const isWater = G.TheTerrainLogic!.isUnderwater(...place(index))
      picture.data.set(isWater ? [20, 50, 90, 255] : [light, light * 0.95, light * 0.8, 255], index * 4)
    }
    context.putImageData(picture, 0, 0)
    return canvas
  }
}
