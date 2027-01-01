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

//! Translated to Rust and changed: of AIPlayer.cpp and AISkirmishPlayer.cpp where a computer player aims a superweapon: where most money stands close together.

use crate::*;
use math::basetype::{REAL_TO_INT, REAL_TO_INT_CEIL, RTS, sqr};
use math::trig::Sqrt;
use members::members;
use rules::PATHFIND_CELL_SIZE_F;

/// Something of the other player, where it stands and what it is worth for this power
struct Worth {
    pos: Coord3D,
    value: Real,
    /// It defends: extremely undesired
    isHostile: bool,
}
/// What of a player counts, and how much. `includeMilitaryUnits`: else this is for a sneak attack, which keeps away from them.
fn worthOf(w: &W, player: Idx<Player>, includeMilitaryUnits: bool) -> Vec<Worth> {
    let is = |obj: Obj, kind: KindOfType| Object::isKindOf(w, obj, kind);
    let isHostile = |obj: Obj| {
        is(obj, KindOfType::KINDOF_FS_BASE_DEFENSE)
            || is(obj, KindOfType::KINDOF_TECH_BASE_DEFENSE)
            || (is(obj, KindOfType::KINDOF_VEHICLE) || is(obj, KindOfType::KINDOF_INFANTRY))
                && !is(obj, KindOfType::KINDOF_DOZER)
                && !is(obj, KindOfType::KINDOF_HARVESTER)
    };
    // Don't target flying aircraft.  OK if in the airstrip.
    let counts = |obj: &Obj| !(includeMilitaryUnits && is(*obj, KindOfType::KINDOF_AIRCRAFT) && Object::isSignificantlyAboveTerrain(w, *obj));
    let worth = |obj: Obj| {
        let mut value = ThingTemplate::calcCostToBuild(w, w[obj].m_template, Some(player)) as Real;
        // Command centers and superweapons cannot be killed by any superweapon, so we don't want to target them as highly. jba. But they are prime targets for sneak attacks.
        let most = |value: Real| if includeMilitaryUnits { value / 10.0 } else { value * 5.0 };
        if is(obj, KindOfType::KINDOF_COMMANDCENTER) {
            value = most(value)
        }
        if if RTS::GENERALS() { value > 3000.0 } else { is(obj, KindOfType::KINDOF_FS_SUPERWEAPON) } {
            value = most(value)
        }
        Worth { pos: *w[obj].getPosition(), value, isHostile: !includeMilitaryUnits && isHostile(obj) }
    };
    Player::objects(w, player).filter(counts).map(worth).collect()
}
/// AIPlayer::getPlayerSuperweaponValue: Get the target value for structures in an area.
fn valueAround(all: &[Worth], x: Real, y: Real, radius: Real) -> i32 {
    let radius = if radius < 4.0 * PATHFIND_CELL_SIZE_F { 4.0 * PATHFIND_CELL_SIZE_F } else { radius };
    let radSqr = sqr(radius);
    let mut cash: Real = 0.0;
    for it in all {
        let (dx, dy) = (x - it.pos.x, y - it.pos.y);
        let distSqr = dx * dx + dy * dy;
        if distSqr < radSqr {
            let factor = 1.0 - Sqrt(distSqr) / (2.0 * radius); // 1.0 in center, 0.5 on edges.
            if it.isHostile { cash -= factor * it.value * 5.0 } else { cash += factor * it.value }
        }
    }
    REAL_TO_INT(cash)
}

#[members(Superweapons)]
impl AIPlayer {
    /// Find a good spot to fire a superweapon.
    pub fn computeSuperweaponTarget(
        w: &mut Now,
        this: Idx<AIPlayer>,
        power: SpecialPowerTemplateRef,
        player: Idx<Player>,
        weaponRadius: Real,
    ) -> Option<Coord3D> {
        let kind = rules(w).specialPower(power).m_type;
        let isMines = kind == SpecialPowerType::SPECIAL_CLUSTER_MINES || kind == SpecialPowerType::NUKE_SPECIAL_CLUSTER_MINES;
        if let Some(this) = w.down::<AIPlayer, AISkirmishPlayer>(this).filter(|_| isMines) {
            return Some(mineTheEntrance(w, this));
        }
        let mut bounds = getPlayerStructureBounds(w, player);
        if !RTS::GENERALS() && bounds.hi.x == 0.0 && bounds.lo.x == 0.0 && bounds.hi.y == 0.0 && bounds.lo.y == 0.0 {
            // Degenerate bounds because he has no buildings.  Don't give up, scan the whole map for the leftovers.
            bounds = TerrainLogic_getExtent(w).asRegion2D()
        }
        let weaponRadius = if weaponRadius < 1.0 { 1.0 } else { weaponRadius }; // sanity to avoid divide by 0.
        bounds.lo.x += weaponRadius;
        bounds.hi.x -= weaponRadius;
        if bounds.hi.x < bounds.lo.x {
            bounds.lo.x = (bounds.hi.x + bounds.lo.x) / 2.0;
            bounds.hi.x = bounds.lo.x
        }
        if bounds.hi.y < bounds.lo.y {
            bounds.lo.y = (bounds.hi.y + bounds.lo.y) / 2.0;
            bounds.hi.y = bounds.lo.y
        }
        let count = |size: Real| (REAL_TO_INT_CEIL(size / weaponRadius) + 1).min(10);
        let (xCount, yCount) = (count(bounds.width()), count(bounds.height()));
        // Military units will have a negative effect on where to drop the special power. We want to target rich areas that are poorly defended or undefended.
        let all = worthOf(w, player, kind != SpecialPowerType::SPECIAL_SNEAK_ATTACK);

        // Randomize which way we iterate the grid. We don't always want to start in the bottom left corner incase of a bad calculation, it'll would always end up there.
        let way = if RTS::GENERALS() { 1 } else { w.int(1, 4) };
        let along = |isBackwards: bool, count: i32, i: i32| if isBackwards { count - i } else { i };
        // Calculate the generally best position
        let mut best = (-1, None);
        for x in 0..xCount {
            for y in 0..yCount {
                let (xIndex, yIndex) = (along(way == 2 || way == 4, xCount, x), along(way >= 3, yCount, y));
                let px = bounds.lo.x + bounds.width() * xIndex as Real / xCount as Real;
                let py = bounds.lo.y + bounds.height() * yIndex as Real / yCount as Real;
                let curCash = valueAround(&all, px, py, 2.0 * weaponRadius);
                if curCash > best.0 {
                    best = (curCash, Some((px, py)))
                }
            }
        }
        // The original goes on with a bestPos that nobody has set. The reference gives up.
        let (bestX, bestY) = best.1?;

        // Fine tune that position by looking at a even smaller radius.
        let (mut cash, mut sumX, mut sumY, mut found) = (-1, 0.0, 0.0, 0);
        for x in 0..11 {
            for y in 0..11 {
                // Zero Hour has x here too: it only looks along the diagonal, eleven times at each place.
                let y = if RTS::GENERALS() { y } else { x };
                let (px, py) = (bestX + (x - 5) as Real * (weaponRadius / 10.0), bestY + (y - 5) as Real * (weaponRadius / 10.0));
                let curCash = valueAround(&all, px, py, weaponRadius);
                if curCash > cash {
                    (cash, sumX, sumY, found) = (curCash, px, py, 1)
                } else if curCash == cash {
                    (sumX, sumY, found) = (sumX + px, sumY + py, found + 1)
                }
            }
        }
        let (x, y) = if found > 1 { (sumX / found as Real, sumY / found as Real) } else { (sumX, sumY) };
        (cash > -1).then(|| Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND) })
    }
}
/// hackus brutus - mine the entrances to our base.
fn mineTheEntrance(w: &mut Now, this: Idx<AISkirmishPlayer>) -> Coord3D {
    let approach = [Approach::Center, Approach::Flank, Approach::Backdoor][w.int(0, 2) as usize];
    let base = w[this].m_baseCenter;
    let goalPos = approachTo(w, this.up(), approach).unwrap_or_else(|| {
        let bounds = AISkirmishPlayer::getMyEnemy(w, this).map(|enemy| getPlayerStructureBounds(w, enemy)).unwrap_or_default();
        Coord3D { x: bounds.lo.x + bounds.width() / 2.0, y: bounds.lo.y + bounds.height() / 2.0, z: base.z }
    });
    let mut offset = math::basetype::Coord2D::new(goalPos.x - base.x, goalPos.y - base.y);
    offset.normalize();
    let (x, y) = (base.x + offset.x * w[this].m_baseRadius, base.y + offset.y * w[this].m_baseRadius);
    Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND) }
}
