/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: W3DTreeDraw.h and W3DTreeDraw.cpp.

import {
  type Coord3D, DrawModule, type FXList, type FieldParse, G, INI, LOGICFRAMES_PER_SECOND, type Matrix3D, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing,
  type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DTreeDraw')

const dataFieldParse: readonly FieldParse<W3DTreeDrawModuleData>[] = [
  ['ModelName', INI.parseAsciiString, null, 'm_modelName'],
  ['TextureName', INI.parseAsciiString, null, 'm_textureName'],
  ['MoveOutwardTime', INI.parseDurationUnsignedInt, null, 'm_framesToMoveOutward'],
  ['MoveInwardTime', INI.parseDurationUnsignedInt, null, 'm_framesToMoveInward'],
  ['MoveOutwardDistanceFactor', INI.parseReal, null, 'm_maxOutwardMovement'],
  ['DarkeningFactor', INI.parseReal, null, 'm_darkening'],

  // Topple parameters
  ['ToppleFX', INI.parseFXList, null, 'm_toppleFX'],
  ['BounceFX', INI.parseFXList, null, 'm_bounceFX'],
  ['StumpName', INI.parseAsciiString, null, 'm_stumpName'],
  ['KillWhenFinishedToppling', INI.parseBool, null, 'm_killWhenToppled'],
  ['DoTopple', INI.parseBool, null, 'm_doTopple'],
  ['InitialVelocityPercent', INI.parsePercentToReal, null, 'm_initialVelocityPercent'],
  ['InitialAccelPercent', INI.parsePercentToReal, null, 'm_initialAccelPercent'],
  ['BounceVelocityPercent', INI.parsePercentToReal, null, 'm_bounceVelocityPercent'],
  ['MinimumToppleSpeed', INI.parsePositiveNonZeroReal, null, 'm_minimumToppleSpeed'],
  ['SinkDistance', INI.parsePositiveNonZeroReal, null, 'm_sinkDistance'],
  ['SinkTime', INI.parseDurationUnsignedInt, null, 'm_sinkFrames'],
  ['DoShadow', INI.parseBool, null, 'm_doShadow'],
  [null, null, null, 0],
]

export class W3DTreeDrawModuleData extends ModuleData {
  m_modelName = ''
  m_textureName = ''
  // Push aside parameters.
  m_framesToMoveOutward = 1
  m_framesToMoveInward = 1
  m_maxOutwardMovement = 1
  m_darkening = 0

  // Topple parameters.
  m_toppleFX: FXList | null = null
  m_bounceFX: FXList | null = null
  m_stumpName = ''
  m_initialVelocityPercent = fround(0.2)
  m_initialAccelPercent = fround(0.01)
  /** multiply the velocity by this when you bounce */
  m_bounceVelocityPercent = fround(0.3)
  /** Won't let trees fall slower than this */
  m_minimumToppleSpeed = 0.5
  m_killWhenToppled = true
  m_doTopple = false
  /** How long it takes to sink after toppling. */
  m_sinkFrames = 10 * LOGICFRAMES_PER_SECOND
  /** How far it sinks. */
  m_sinkDistance = 20

  m_doShadow = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  // ugh, hack
  override getAsW3DTreeDrawModuleData(): W3DTreeDrawModuleData | null { return this }
}

/** W3D tree draw: hands the tree over to the ground, which draws all of them. */
export class W3DTreeDraw extends DrawModule {
  m_treeAdded = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DTreeDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DTreeDrawModuleData(): W3DTreeDrawModuleData { return this.getModuleData() as W3DTreeDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DTreeDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DTreeDrawModuleData.buildFieldParse)
    return data
  }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    const draw = this.getDrawable()!
    if (this.m_treeAdded) return
    if (draw.getPosition()!.x === 0 && draw.getPosition()!.y === 0) return
    this.m_treeAdded = true
    const moduleData = this.getW3DTreeDrawModuleData()
    if (!moduleData) return
    const scale = draw.getScale()
    // We use the scale fuzziness inside WB to generate random scales, so they don't change at load time.
    const scaleRandomness = 0
    G.TheTerrainRenderObject?.addTree(draw.getID(), draw.getPosition()!.clone(), scale, draw.getOrientation(), scaleRandomness, moduleData)
  }

  override doDrawModule(transformMtx: Matrix3D | null): void {}

  override setShadowsEnabled(enable: boolean): void {}
  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}
  override setFullyObscuredByShroud(fullyObscured: boolean): void {}
  override reactToGeometryChange(): void {}

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // no data to save here, nobody will ever notice
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
