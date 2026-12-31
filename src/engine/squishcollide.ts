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

// Translated to TypeScript and changed: SquishCollide.cpp and SquishCollide.h.

import {
  CollideModule, Coord3D, DamageInfo, DamageType, DeathType, G, GeometryInfo, GeometryType, HUGE_DAMAGE_AMOUNT, type HijackerUpdate, type Module, type ModuleData, type NameKeyType, type Object,
  Relationship, SpecialPowerType, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SquishCollide')
const key_HijackerUpdate = new StaticNameKey('HijackerUpdate')

// scratch of onCollide, done with before it does damage
const myGeom = new GeometryInfo(GeometryType.GEOMETRY_SPHERE, false, 0, 0, 0)
const to = new Coord3D()

export class SquishCollide extends CollideModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SquishCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  /** Do the collision */
  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    // Note that other == null means "collide with ground"
    if (other === null) return

    const self = this.getObject()!
    const ai = self.getAI()
    if (ai && ai.getGoalObject() === other) {
      // We are actually targeting the other object to do something to! Don't allow them to crush us in the following special circumstances:

      // Hijacking!
      const hijackUpdate = self.findUpdateModule(key_HijackerUpdate.key()) as HijackerUpdate | null
      if (hijackUpdate) {
        return
      }

      // TNT hunter placing a charge!
      const saUpdate = self.findSpecialAbilityUpdate(SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK)
      if (saUpdate && saUpdate.isActive()) {
        return
      }
    }

    // order matters: we want to know if IT considers ME to be an ally (a reversal of the usual situation)
    if (other.getCrusherLevel() > 0 && other.getRelationship(this.getObject()) !== Relationship.ALLIES) {
      const otherPhysics = other.getPhysics()
      if (otherPhysics === null) return

      // use a 1.0 crush radius so the tank has to actually hit the infantry.
      myGeom.assign(self.getGeometryInfo())
      myGeom.setMajorRadius(1)
      myGeom.setMinorRadius(1)
      if (!G.ThePartitionManager!.geomCollidesWithGeom(other.getPosition()!, other.getGeometryInfo(), other.getOrientation(), self.getPosition()!, myGeom, self.getOrientation())) {
        return
      }

      // only squish if tank is moving toward victim
      const vel = otherPhysics.getVelocity()!
      const pos = other.getPosition()!
      const myPos = this.getObject()!.getPosition()!

      to.x = fround(myPos.x - pos.x)
      to.y = fround(myPos.y - pos.y)
      to.z = fround(myPos.z - pos.z)

      if (fround(fround(to.x * vel.x) + fround(to.y * vel.y)) > 0) {
        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = DamageType.DAMAGE_CRUSH
        damageInfo.in.m_deathType = DeathType.DEATH_CRUSHED
        damageInfo.in.m_sourceID = other.getID()
        damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT // make sure they die
        this.getObject()!.attemptDamage(damageInfo)
        this.getObject()!.friend_setUndetectedDefector(false) // My secret is out
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
