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

// Translated to TypeScript and changed: Overridable.h.

export class Overridable {
  m_nextOverride: Overridable | null = null
  m_isOverride: boolean = false

  /** cleans up and dangling overrides. */
  destroy(): void {
    if (this.m_nextOverride) this.m_nextOverride.destroy()
  }

  /** null if there is no override */
  getNextOverride(): Overridable | null { return this.m_nextOverride }

  /** recursively ask if there is a next override, and if not, return this. */
  getFinalOverride(): this {
    if (this.m_nextOverride) return this.m_nextOverride.getFinalOverride() as this
    return this
  }

  /** This currently makes no attempt to prevent leaks. */
  setNextOverride(nextOverridable: Overridable | null): void { this.m_nextOverride = nextOverridable }

  friend_getNextOverride(): Overridable | null { return this.m_nextOverride }

  /** useful for the LocomotorStore to create an override dangling off the final override. */
  friend_getFinalOverride(): this {
    if (this.m_nextOverride) return this.m_nextOverride.friend_getFinalOverride() as this
    return this
  }

  /** used by ini-parsing functions to mark specific Overridables as overrides */
  markAsOverride(): void { this.m_isOverride = true }

  /** used in factory reset() calls at the end of a game to clean up overrides. null if the first Overridable is itself an override */
  deleteOverrides(): Overridable | null {
    if (this.m_isOverride) {
      this.destroy()
      return null
    } else if (this.m_nextOverride) {
      this.m_nextOverride = this.m_nextOverride.deleteOverrides()
    }
    return this
  }
}
