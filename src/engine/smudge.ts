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

// Translated to TypeScript and changed: Smudge.h and Smudge.cpp. The lists of used and free smudges are arrays that keep their objects, so that a picture makes no garbage.

import { SmudgeManager_HardwareSmudgeSupport } from './enums.ts'
import { Vector2 } from './vector2.ts'
import { Vector3 } from './vector3.ts'

export class Smudge_smudgeVertex {
  /** position of vertex in view space */
  readonly pos = new Vector3()
  /** uv coordinates of vertex */
  readonly uv = new Vector2()
}

/** Where the picture behind is drawn a little displaced: hot air. */
export class Smudge {
  /** position of smudge center */
  readonly m_pos = new Vector3()
  /** difference in position between "texture" extraction and re-insertion for center vertex */
  readonly m_offset = new Vector2()
  /** size of smudge in world space. */
  m_size = 0
  /** alpha of center vertex, corners are assumed at 0 */
  m_opacity = 0
  /** 5 vertices of this smudge (in counter-clockwise order, starting at top-left, ending in center.) */
  readonly m_verts = Array.from({ length: 5 }, () => new Smudge_smudgeVertex())
}

export class SmudgeSet {
  /** The first m_usedSmudgeCount are in use. */
  private readonly m_usedSmudgeList: Smudge[] = []
  private m_usedSmudgeCount = 0

  reset(): void { this.m_usedSmudgeCount = 0 }
  addSmudgeToSet(): Smudge { return (this.m_usedSmudgeList[this.m_usedSmudgeCount++] ??= new Smudge()) }
  getUsedSmudgeList(): readonly Smudge[] { return this.m_usedSmudgeList }
  /** active smudges that need rendering. */
  getUsedSmudgeCount(): number { return this.m_usedSmudgeCount }
}

export class SmudgeManager {
  /** flag whether we verified that the effect is supported by hardware. */
  protected m_hardwareSupportStatus: SmudgeManager_HardwareSmudgeSupport = SmudgeManager_HardwareSmudgeSupport.SMUDGE_SUPPORT_UNKNOWN
  protected readonly m_usedSmudgeSetList: SmudgeSet[] = []
  private readonly m_freeSmudgeSetList: SmudgeSet[] = []
  private m_smudgeCountLastFrame = 0

  destroy(): void { this.reset() }
  init(): void {}
  /** Return all smudgeSets back to free pool. */
  reset(): void {
    for (let set = this.m_usedSmudgeSetList.pop(); set; set = this.m_usedSmudgeSetList.pop()) {
      set.reset() // free all smudges.
      this.m_freeSmudgeSetList.push(set)
    }
  }
  ReleaseResources(): void {}
  ReAcquireResources(): void {}

  addSmudgeSet(): SmudgeSet {
    const set = this.m_freeSmudgeSetList.pop() ?? new SmudgeSet()
    this.m_usedSmudgeSetList.push(set)
    return set
  }

  /** return number of smudges submitted last frame. */
  getSmudgeCountLastFrame(): number { return this.m_smudgeCountLastFrame }
  setSmudgeCountLastFrame(count: number): void { this.m_smudgeCountLastFrame = count }
  getHardwareSupport(): boolean { return this.m_hardwareSupportStatus !== SmudgeManager_HardwareSmudgeSupport.SMUDGE_SUPPORT_NO }
}
