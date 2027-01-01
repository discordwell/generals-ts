// On which layer a twin stands: on the ground, on a bridge or on a wall. Rust says only where it stands. Without its layer whoever drives over a bridge would be taken for one that flies: he would lean as the river bed below him does, and leave no track.

import { Coord3D, G, KindOfType, type Matrix3D, type Object as Thing } from '../engine/all.ts'

const place = new Coord3D()

/** Before it is put there */
export function findLayer(thing: Thing, { Row }: Matrix3D): void {
  if (thing.isKindOf(KindOfType.KINDOF_AIRCRAFT) || thing.isKindOf(KindOfType.KINDOF_PROJECTILE)) return
  place.x = Row[3]!
  place.y = Row[7]!
  place.z = Row[11]!
  thing.m_layer = G.TheTerrainLogic!.getLayerForDestination(place) // Not by setLayer: in the page's own map of cells no twin has a place.
}
