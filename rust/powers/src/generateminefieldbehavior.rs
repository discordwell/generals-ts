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

//! Translated to Rust and changed: GenerateMinefieldBehavior.cpp and GenerateMinefieldBehavior.h: lays mines around its object, when it is upgraded or when it dies.

use crate::*;
use damage::ExperienceTrackerMembers;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use math::basetype::{Coord3D, PI, REAL_TO_INT_CEIL};
use math::trig::{Cos, Sin};
use math::wwmath::WWMath;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct GenerateMinefieldBehavior : UpdateModule, state {
        m_upgradeMux: UpgradeMux, state;
        m_generated: bool, state;
        m_hasTarget: bool, state;
        m_upgraded: bool, state;
        m_target: Coord3D, state;
        m_mineList: Vec<ObjectID>, state;
    }
}
impl Snapshot for GenerateMinefieldBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        // Past UpdateModule, in the C++ too
        self.base.base.xfer(xfer)?;
        self.m_upgradeMux.xfer(xfer)?;
        self.m_generated.xfer(xfer)?;
        self.m_hasTarget.xfer(xfer)?;
        if !RTS::GENERALS() {
            self.m_upgraded.xfer(xfer)?
        }
        self.m_target.xfer(xfer)?;
        if RTS::GENERALS() {
            return Ok(());
        }
        xfer::counted::<u8, _>(&mut self.m_mineList, xfer)
    }
}
class!(GenerateMinefieldBehavior = classes::GENERATE_MINEFIELD_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl GenerateMinefieldBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, _| {
            if data::<GenerateMinefieldBehaviorModuleData>(w, this).m_onDeath {
                Self::placeMines(w, own(this))
            }
        }),
        upgradeMux: Some(upgradeMux!(GenerateMinefieldBehavior, GenerateMinefieldBehaviorModuleData)),
        upgradeImplementation: Some(|w, this| Self::placeMines(w, own(this))),
        ..ModuleClass::of::<Self>()
    };

    /// Updates mines with upgraded ones
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let data = data::<GenerateMinefieldBehaviorModuleData>(w, this.idx());
        if w[this].m_upgraded || !data.m_upgradable {
            return UPDATE_SLEEP_FOREVER;
        }
        if !w[this].m_generated {
            return UPDATE_SLEEP_NONE;
        }
        let rules = rules(w);
        let upgrade = rules.TheNameKeyGenerator.findKey(&data.m_mineUpgradeTrigger).map_or(UpgradeTemplateRef::NONE, |name| rules.TheUpgradeCenter.find(name));
        let me = w.me();
        if upgrade.is_some() && w[me].m_objectUpgradesCompleted.testForAny(rules.TheUpgradeCenter[upgrade].m_upgradeMask) {
            (w[this].m_upgraded, w[this].m_generated) = (true, false);
            // Remove all old mine objects if present, and place new mines down
            let (old, it) = (std::mem::take(&mut w[this].m_mineList), this.idx());
            let me = me.idx();
            w.then(rank::MAKE, me, move |w| {
                for mine in old {
                    if let Some(mine) = w.findObjectByID(mine) {
                        TheGameLogic_destroyObject(w, mine)
                    }
                }
                Self::placeMines(&mut w.be(me), it)
            });
            return UPDATE_SLEEP_NONE;
        }
        // Until its object has the upgrade
        w.dozesBeside(UPDATE_SLEEP_FOREVER)
    }

    /// Around another place than where its object stands: a bomber's
    pub fn setMinefieldTarget(w: &mut Now, this: Idx<Self>, pos: Option<Coord3D>) {
        (w[this].m_hasTarget, w[this].m_target) = (pos.is_some(), pos.unwrap_or_default())
    }

    fn placeMines(w: &mut Now, this: Idx<Self>) {
        let Some(me) = w.owner::<_, Object>(this).filter(|_| !w[this].m_generated) else { return };
        w[this].m_generated = true;
        let data = data::<GenerateMinefieldBehaviorModuleData>(w, this);
        let template = findTemplate(w, if w[this].m_upgraded { &data.m_mineNameUpgraded } else { &data.m_mineName });
        let Some(player) = Object::getControllingPlayer(w, me).filter(|_| template.is_some()) else { return };
        let shape = rules(w).thing(template).m_geometryInfo.clone();
        let target = if w[this].m_hasTarget { w[this].m_target } else { *w[me].getPosition() };
        let mut lay = Layer { this, me, template, team: w[player].m_defaultTeam, radius: shape.getBoundingCircleRadius(), shape, data, target };
        let circle = |geom: &GeometryInfo| {
            let radius = geom.getBoundingCircleRadius();
            GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, false, 1.0, radius, radius)
        };
        let mut geom = w[me].m_geometryInfo.clone();
        if data.m_smartBorder {
            if !data.m_smartBorderSkipInterior {
                geom = lay.shape.clone();
                lay.placeMineAt(w, target);
            }
            if data.m_alwaysCircular {
                geom = circle(&geom)
            }
            geom.expandFootprint(lay.radius);
            for _ in 0..MOST_RINGS {
                lay.around(w, &geom);
                geom.expandFootprint(lay.radius * 2.0);
                if geom.getBoundingCircleRadius() >= data.m_distanceAroundObject {
                    break;
                }
            }
        } else {
            geom.expandFootprint(data.m_distanceAroundObject);
            if data.m_borderOnly {
                lay.around(w, &geom)
            } else {
                if data.m_alwaysCircular {
                    geom = circle(&geom)
                }
                lay.inFootprint(w, &geom)
            }
        }
        effectOn(&mut w.be(me), data.m_genFX, me)
    }
}

/// Not in the C++, where a mine of no size goes on for ever. In a row, or in a footprint; those of the game have some tens.
const MOST_MINES: i32 = 1000;
/// Of a smart border. Those of the game have two or three.
const MOST_RINGS: i32 = 100;

/// Who lays which mines where
struct Layer<'a> {
    this: Idx<GenerateMinefieldBehavior>,
    me: Obj,
    template: ThingTemplateRef,
    team: Option<Idx<Team>>,
    /// A mine's
    radius: Real,
    shape: GeometryInfo,
    data: &'a GenerateMinefieldBehaviorModuleData,
    target: Coord3D,
}
impl Layer<'_> {
    fn placeMineAt(&mut self, w: &mut Now, pt: Coord3D) -> Option<Obj> {
        let layer = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: 99999.0, ..pt });
        let isGround = layer == PathfindLayerEnum::LAYER_GROUND;
        if isGround && (TerrainLogic_isUnderwater(w, pt.x, pt.y).is_some() || TerrainLogic_isCliffCell(w, pt.x, pt.y)) {
            return None;
        }
        let orient = w.real(-PI, PI);
        // if the mine will be "mostly" under a structure, don't place it. for now, "mostly" means "central third of radius would overlap"
        let mut geom = self.shape.clone();
        geom.expandFootprint(self.radius * -(1.0 - self.data.m_skipIfThisMuchUnderStructure));
        let touched = PartitionManager_iteratePotentialCollisions(w, &pt, &geom, orient, false);
        if touched.into_iter().any(|it| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE)) {
            return None;
        }
        let mine = TheThingFactory_newObject(w, self.template, self.team);
        setPosition(&mut w.be(mine), &pt);
        setOrientation(&mut w.be(mine), orient);
        w[mine].m_producerID = w.getID(self.me);
        if w.repairs() >= 4 {
            ExperienceTracker::learnFrom(w, self.me, mine)
        }
        if let Some(field) = Object::findModule::<MinefieldBehavior>(w, mine) {
            let from = *w[self.me].getPosition();
            MinefieldBehavior::setScootParms(w, field, &from, &pt)
        }
        // Keep track of the mines
        if self.data.m_upgradable {
            let id = w.getID(mine);
            w[self.this].m_mineList.push(id)
        }
        Some(mine)
    }
    /// On the ground, and not quite where it should be
    fn jittered(&self, w: &mut Now, x: Real, y: Real) -> Coord3D {
        let jitter = self.radius * self.data.m_randomJitter;
        let mut pt = Coord3D { x, y, z: groundHeight(w, x, y) };
        pt.x += w.real(-jitter, jitter);
        pt.y += w.real(-jitter, jitter);
        pt
    }
    fn around(&mut self, w: &mut Now, geom: &GeometryInfo) {
        if geom.m_type != GeometryType::GEOMETRY_BOX || self.data.m_alwaysCircular {
            return self.circle(w, geom.m_majorRadius);
        }
        let m = *w[self.me].getTransformMatrix();
        let (major, minor) = (geom.m_majorRadius, geom.m_minorRadius);
        // By the matrix of the object, so the mines go around it and not around a target.
        let corner = |x: Real, y: Real| Coord3D { x: m[0][0] * x + m[0][1] * y + m[0][3], y: m[1][0] * x + m[1][1] * y + m[1][3], z: 0.0 };
        let corners = [corner(major, minor), corner(-major, minor), corner(-major, -minor), corner(major, -minor)];
        for at in 0..4 {
            self.line(w, corners[at], corners[(at + 1) % 4])
        }
    }
    /// Without one at its start, where the line before has ended
    fn line(&mut self, w: &mut Now, from: Coord3D, to: Coord3D) {
        let (dx, dy) = (to.x - from.x, to.y - from.y);
        let len = WWMath::Sqrt(dx * dx + dy * dy);
        if len.is_nan() || len <= 0.0 {
            return;
        }
        let numMines = REAL_TO_INT_CEIL(len / (self.radius * 2.0)).clamp(1, MOST_MINES);
        let inc = len / numMines as Real;
        let mut place = inc;
        while place <= len {
            let pt = self.jittered(w, from.x + place * dx / len, from.y + place * dy / len);
            self.placeMineAt(w, pt);
            place += inc
        }
    }
    fn circle(&mut self, w: &mut Now, radius: Real) {
        let circum = 2.0 * PI * radius;
        let numMines = REAL_TO_INT_CEIL(circum / (self.radius * 2.0)).clamp(1, MOST_MINES);
        let angleInc = 2.0 * PI / numMines as Real;
        let angleLim = 2.0 * PI - angleInc * 0.5;
        let mut angle = 0.0;
        while angle < angleLim {
            let pt = self.jittered(w, self.target.x + radius * Cos(angle), self.target.y + radius * Sin(angle));
            self.placeMineAt(w, pt);
            angle += angleInc
        }
    }
    fn inFootprint(&mut self, w: &mut Now, geom: &GeometryInfo) {
        let numMines = REAL_TO_INT_CEIL(self.data.m_minesPerSquareFoot * geom.getFootprintArea()).clamp(1, MOST_MINES);
        let near = (self.radius * 2.0) * (self.radius * 2.0);
        let mut soFar: Vec<Coord3D> = Vec::new();
        for _ in 0..numMines {
            let mut maxRetry = 100;
            let pt = loop {
                let offset = randomOffsetWithin(w, geom);
                let pt = Coord3D { x: offset.x + self.target.x, y: offset.y + self.target.y, z: offset.z + self.target.z };
                maxRetry -= 1;
                let isTooClose = soFar.iter().any(|it| (it.x - pt.x) * (it.x - pt.x) + (it.y - pt.y) * (it.y - pt.y) < near);
                if !isTooClose || maxRetry <= 0 {
                    break pt;
                }
            };
            if !w[self.me].m_geometryInfo.isPointInFootprint(&self.target, &pt)
                && let Some(mine) = self.placeMineAt(w, pt)
            {
                soFar.push(*w[mine].getPosition())
            }
        }
    }
}
