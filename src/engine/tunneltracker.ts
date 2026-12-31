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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/TunnelTracker.h. Take this line away when the file is translated.

import { Object, ObjectID, Snapshot, Xfer, untranslated } from './all.ts'

export class TunnelTracker extends Snapshot {
  m_tunnelIDs: (ObjectID)[] = []
  m_containList: (Object | null)[] = []
  m_xferContainList: (ObjectID)[] = []
  m_containListSize: number = 0
  m_tunnelCount: number = 0
  m_curNemesisID: ObjectID = 0 as ObjectID
  m_nemesisTimestamp: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TunnelTracker::~TunnelTracker') }
  iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void { return untranslated('TunnelTracker::iterateContained') }
  getContainCount(): number { return untranslated('TunnelTracker::getContainCount') }
  getContainMax(): number { return untranslated('TunnelTracker::getContainMax') }
  swapContainedItemsList(newList: (Object | null)[]): void { return untranslated('TunnelTracker::swapContainedItemsList') } // the reference's, against a crash: both arrays keep their identity
  getContainedItemsList(): (Object | null)[] | null { return untranslated('TunnelTracker::getContainedItemsList') }
  isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('TunnelTracker::isValidContainerFor') }
  addToContainList(obj: Object | null): void { return untranslated('TunnelTracker::addToContainList') }
  removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('TunnelTracker::removeFromContain') }
  isInContainer(obj: Object | null): boolean { return untranslated('TunnelTracker::isInContainer') }
  onTunnelCreated(newTunnel: Object | null): void { return untranslated('TunnelTracker::onTunnelCreated') }
  onTunnelDestroyed(deadTunnel: Object | null): void { return untranslated('TunnelTracker::onTunnelDestroyed') }
  static destroyObject(obj: Object | null, userData: void | null): void { return untranslated('TunnelTracker::destroyObject') }
  static healObject(obj: Object | null, frames: void | null): void { return untranslated('TunnelTracker::healObject') }
  healObjects(frames: number): void { return untranslated('TunnelTracker::healObjects') }
  friend_getTunnelCount(): number { return untranslated('TunnelTracker::friend_getTunnelCount') }
  getContainerList(): (ObjectID)[] | null { return untranslated('TunnelTracker::getContainerList') }
  getCurNemesis(): Object | null { return untranslated('TunnelTracker::getCurNemesis') }
  updateNemesis(target: Object | null): void { return untranslated('TunnelTracker::updateNemesis') }
  override crc(xfer: Xfer | null): void { return untranslated('TunnelTracker::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TunnelTracker::xfer') }
  override loadPostProcess(): void { return untranslated('TunnelTracker::loadPostProcess') }
}
