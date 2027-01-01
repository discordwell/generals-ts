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

//! Translated to Rust and changed: SquishCollide.cpp: a soldier is driven over by whoever is heavy enough and comes towards him.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SquishCollide : CollideModule, version 1 {

    }
}
class!(SquishCollide = classes::SQUISH_COLLIDE, private, is CollideModule BehaviorModule);

impl SquishCollide {
    pub const MODULE: ModuleClass = ModuleClass { onCollide: Some(|w, _, other, _, _| Self::onCollide(w, other)), ..ModuleClass::of::<Self>() };

    fn onCollide(w: &mut W, other: Option<Obj>) {
        let Some(other) = other else { return };
        let me = w.me().idx();
        if let Some(ai) = w[me].m_ai
            && AIUpdateInterface_getGoalObject(w, ai) == Some(other)
        {
            // We are actually targeting the other object to do something to! Don't allow them to crush us in the following special circumstances: hijacking, and the TNT hunter placing a charge.
            let isHijacker = w[me].m_behaviors.iter().any(|module| module.class() == classes::HIJACKER_UPDATE);
            if isHijacker || Object_isUsingAbility(w, me, SpecialPowerType::SPECIAL_TANKHUNTER_TNT_ATTACK) {
                return;
            }
        }
        // order matters: we want to know if IT considers ME to be an ally (a reversal of the usual situation)
        if Object::getTemplate(w, other).m_crusherLevel == 0 || Object::getRelationship(w, other, me) == Relationship::ALLIES {
            return;
        }
        let Some(physics) = w[other].m_physics else { return };
        let (it, mine) = (&w[other], &w[me]);
        // use a 1.0 crush radius so the tank has to actually hit the infantry.
        let mut geom = mine.m_geometryInfo.clone();
        geom.setMajorRadius(1.0);
        geom.setMinorRadius(1.0);
        let (pos, myPos) = (*it.getPosition(), *mine.getPosition());
        if !PartitionManager_geomCollidesWithGeom(w, &pos, &it.m_geometryInfo, it.getOrientation(), &myPos, &geom, mine.getOrientation()) {
            return;
        }
        // only squish if tank is moving toward victim
        let (vel, to) = (w[physics].m_vel, Coord3D { x: myPos.x - pos.x, y: myPos.y - pos.y, z: myPos.z - pos.z });
        if to.x * vel.x + to.y * vel.y > 0.0 {
            let m_sourceID = w.getID(other);
            w.then(rank::DAMAGE, me, move |w| {
                let in_ = DamageInfoInput {
                    m_damageType: DamageType::DAMAGE_CRUSH,
                    m_deathType: DeathType::DEATH_CRUSHED,
                    m_sourceID,
                    m_amount: HUGE_DAMAGE_AMOUNT, // make sure they die
                    ..Default::default()
                };
                Object::attemptDamage(w, me, &mut DamageInfo { in_, ..Default::default() });
                w[me].setUndetectedDefector(false) // My secret is out
            })
        }
    }
}
