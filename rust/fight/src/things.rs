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

//! What there is in the small fight. Units and numbers are made up.

use fields::fields;
use math::gamemath::{gm_cosf, gm_sinf};
use world::{BehaviorModule, Class, ClassInfo, Idx, Mine, UpdateModule, W, class};

pub const TANK: u8 = 0;
pub const SOLDIER: u8 = 1;
pub const BUGGY: u8 = 2;
pub const SHELL: u8 = 3;
pub const ROCKET: u8 = 4;
pub const DEBRIS: u8 = 5;
pub const OBSTACLE: u8 = 6;
pub const D_FIRE: u32 = 3;
pub const PI: f32 = 3.14159265359;
pub const TWO_PI: f32 = 6.28318530718;

#[derive(Copy, Clone)]
pub struct Kind {
    pub radius: f32,
    pub height: f32,
    pub mass: f32,
    pub health: f32,
    pub speed: f32,
    pub accel: f32,
    pub turnRate: f32,
    pub range: f32,
    pub sight: f32,
    pub damage: f32,
    pub damageType: u32,
    pub inner: f32,
    pub outer: f32,
    pub projectileSpeed: f32,
    pub reload: f32,
    pub reloadVar: i32,
    pub clip: i32,
    pub clipReload: u32,
    pub aimTolerance: f32,
    pub turretRate: f32,
    pub heal: f32,
    pub burn: u32,
    pub debris: i32,
    pub xp: i32,
}
const NOBODY: Kind = Kind {
    radius: 0.0,
    height: 0.0,
    mass: 1.0,
    health: 1.0,
    speed: 0.0,
    accel: 0.0,
    turnRate: 0.0,
    range: 0.0,
    sight: 0.0,
    damage: 0.0,
    damageType: 0,
    inner: 0.0,
    outer: 0.0,
    projectileSpeed: 0.0,
    reload: 0.0,
    reloadVar: 0,
    clip: 0,
    clipReload: 0,
    aimTolerance: 0.0,
    turretRate: 0.0,
    heal: 0.0,
    burn: 0,
    debris: 0,
    xp: 0,
};
pub static KINDS: [Kind; 7] = [
    Kind {
        radius: 9.0,
        height: 8.0,
        mass: 40.0,
        health: 480.0,
        speed: 1.6,
        accel: 0.12,
        turnRate: 0.05,
        range: 150.0,
        sight: 210.0,
        damage: 62.0,
        damageType: 0,
        inner: 0.0,
        outer: 0.0,
        projectileSpeed: 9.0,
        reload: 42.0,
        reloadVar: 8,
        clip: 1,
        clipReload: 42,
        aimTolerance: 0.06,
        turretRate: 0.07,
        heal: 6.0,
        burn: 120,
        debris: 4,
        xp: 50,
    },
    Kind {
        radius: 4.0,
        height: 6.0,
        mass: 4.0,
        health: 110.0,
        speed: 1.1,
        accel: 0.3,
        turnRate: 0.2,
        range: 105.0,
        sight: 170.0,
        damage: 9.0,
        damageType: 1,
        inner: 0.0,
        outer: 0.0,
        projectileSpeed: 0.0,
        reload: 9.0,
        reloadVar: 3,
        clip: 6,
        clipReload: 45,
        aimTolerance: 0.15,
        turretRate: 0.0,
        heal: 2.0,
        burn: 60,
        debris: 1,
        xp: 15,
    },
    Kind {
        radius: 7.0,
        height: 7.0,
        mass: 18.0,
        health: 230.0,
        speed: 2.3,
        accel: 0.18,
        turnRate: 0.06,
        range: 190.0,
        sight: 230.0,
        damage: 48.0,
        damageType: 2,
        inner: 12.0,
        outer: 28.0,
        projectileSpeed: 6.0,
        reload: 75.0,
        reloadVar: 15,
        clip: 2,
        clipReload: 110,
        aimTolerance: 0.1,
        turretRate: 0.0,
        heal: 3.0,
        burn: 90,
        debris: 3,
        xp: 35,
    },
    Kind { radius: 1.5, height: 1.5, ..NOBODY },
    Kind { radius: 2.0, height: 2.0, ..NOBODY },
    Kind { radius: 1.0, height: 1.0, ..NOBODY },
    Kind { height: 60.0, mass: 1000.0, ..NOBODY },
];
/// Rows: tank, soldier, buggy. Columns: shell, bullet, blast, fire.
pub static ARMOR: [[f32; 4]; 3] = [[1.0, 0.25, 0.6, 0.3], [0.5, 1.0, 1.1, 1.0], [1.0, 0.6, 0.8, 0.7]];
/// How gladly the row shoots at the column.
pub static LIKES: [[f32; 3]; 3] = [[1.5, 0.6, 1.2], [1.0, 1.0, 1.0], [0.8, 1.4, 1.0]];
pub static LEVEL_XP: [i32; 4] = [0, 60, 160, 340];
pub static LEVEL_HEALTH: [f32; 4] = [1.0, 1.2, 1.3, 1.5];
pub static LEVEL_DAMAGE: [f32; 4] = [1.0, 1.1, 1.2, 1.3];
pub static LEVEL_RELOAD: [f32; 4] = [1.0, 0.95, 0.9, 0.8];
pub mod R {
    pub const cell: f32 = 32.0;
    pub const gravity: f32 = 0.09;
    pub const steer: f32 = 18.0;
    pub const steerAngle: f32 = 0.9;
    pub const brake: f32 = 0.4;
    pub const forwardFriction: f32 = 0.04;
    pub const lateralFriction: f32 = 0.3;
    pub const stopSpeed: f32 = 0.02;
    pub const seekEvery: i32 = 8;
    pub const seekVar: i32 = 6;
    pub const arrive: f32 = 40.0;
    pub const fleeHealth: f32 = 0.3;
    pub const fleeChance: i32 = 20;
    pub const fleeFor: u32 = 60;
    pub const fleeVar: i32 = 60;
    pub const fleeWay: f32 = 220.0;
    pub const healDelay: u32 = 100;
    pub const healEvery: u32 = 20;
    pub const frenzy: f32 = 1.25;
    pub const frenzyFor: u32 = 60;
    pub const frenzyVar: i32 = 60;
    pub const burnEvery: u32 = 10;
    pub const burnDamage: f32 = 5.0;
    pub const burnRadius: f32 = 20.0;
    pub const push: f32 = 0.3;
    pub const pushMost: f32 = 1.2;
}

fields! {
    /// The base class of Object: where it is and how it moves.
    #[derive(Clone, Copy)]
    pub struct Thing, state {
        /// Three rows of four, the place in the last column
        m: [f32; 12], state;
        angle: f32, state;
        vx: f32, state;
        vy: f32, state;
        vz: f32, state;
    }
}
impl Thing {
    pub fn new() -> Thing {
        let mut t = Thing::default();
        t.setOrientation(0.0);
        t
    }
    #[inline(always)]
    pub fn x(&self) -> f32 {
        self.m[3]
    }
    #[inline(always)]
    pub fn y(&self) -> f32 {
        self.m[7]
    }
    #[inline(always)]
    pub fn z(&self) -> f32 {
        self.m[11]
    }
    pub fn setPosition(&mut self, x: f32, y: f32, z: f32) {
        (self.m[3], self.m[7], self.m[11]) = (x, y, z)
    }
    pub fn setOrientation(&mut self, angle: f32) {
        let (c, s) = (gm_cosf(angle), gm_sinf(angle));
        self.angle = angle;
        let m = &mut self.m;
        (m[0], m[1], m[2]) = (c, -s, 0.0);
        (m[4], m[5], m[6]) = (s, c, 0.0);
        (m[8], m[9], m[10]) = (0.0, 0.0, 1.0)
    }
}

fields! {
    #[derive(Clone)]
    pub struct Object : Thing, state {
        kind: u8, state;
        team: u8, state;
        dead: bool, state;
        destroyed: bool, state;
        radius: f32, state;
        health: f32, state;
        maxHealth: f32, state;
        level: u32, state;
        xp: i32, state;
        lastDamage: u32, state;
        lastAttacker: u32, state;
        physics: Option<Idx<Physics>>, state;
        ai: Option<Idx<AI>>, state;
        turret: Option<Idx<Turret>>, state;
        healer: Option<Idx<Healer>>, state;
        veteran: Option<Idx<Veteran>>, state;
        death: Option<Idx<Death>>, state;
        projectile: Option<Idx<Projectile>>, state;
        debris: Option<Idx<Debris>>, state;
    }
}
pub type Obj = Idx<Object>;
impl Object {
    pub fn new(kind: u8, team: u8, thing: Thing) -> Object {
        let k = &KINDS[kind as usize];
        Object { base: thing, kind, team, radius: k.radius, health: k.health, maxHealth: k.health, ..Object::default() }
    }
    #[inline(always)]
    pub fn info(&self) -> &'static Kind {
        &KINDS[self.kind as usize]
    }
    #[inline(always)]
    pub fn isUnit(&self) -> bool {
        self.kind <= BUGGY
    }
    #[inline(always)]
    pub fn isProjectile(&self) -> bool {
        self.kind == SHELL || self.kind == ROCKET
    }
    #[inline(always)]
    pub fn isImmobile(&self) -> bool {
        self.kind == OBSTACLE
    }
    /// Debris touches nobody.
    #[inline(always)]
    pub fn noCollide(&self) -> bool {
        self.kind == DEBRIS
    }
    /// In the order in which the original has them.
    pub fn modules(&self) -> impl Iterator<Item = Idx<UpdateModule>> + use<> {
        let up = [
            self.physics.map(Idx::up),
            self.ai.map(Idx::up),
            self.turret.map(Idx::up),
            self.healer.map(Idx::up),
            self.veteran.map(Idx::up),
            self.death.map(Idx::up),
            self.projectile.map(Idx::up),
            self.debris.map(Idx::up),
        ];
        up.into_iter().flatten()
    }
}

pub const S_MARCH: u32 = 0;
pub const S_AIM: u32 = 1;
pub const S_FIRE: u32 = 2;
pub const S_FLEE: u32 = 3;
pub const S_WAIT: u32 = 4;
pub const S_DEAD: u32 = 5;

fields! {
    #[derive(Clone)]
    pub struct Physics : UpdateModule, state { ax: f32, state; ay: f32, state; }
}
fields! {
    #[derive(Clone)]
    pub struct AI : UpdateModule, state {
        state: u32, state;
        target: u32, state;
        goalX: f32, state;
        goalY: f32, state;
        fleeX: f32, state;
        fleeY: f32, state;
        nextSeek: u32, state;
        until: u32, state;
        side: f32, state;
        slow: f32, state;
        blocked: u32, state;
        aimed: bool, state;
        ready: u32, state;
        clip: i32, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct Turret : UpdateModule, state { angle: f32, state; }
}
fields! {
    #[derive(Clone)]
    pub struct Healer : UpdateModule, state {}
}
fields! {
    /// A while after a promotion the unit does more damage.
    #[derive(Clone)]
    pub struct Veteran : UpdateModule, state { promoted: bool, state; bonus: f32 = 1.0, state; until: u32, state; }
}
fields! {
    /// Sleeps for ever until the unit dies. Then the wreck burns for a while and vanishes.
    #[derive(Clone)]
    pub struct Death : UpdateModule, state { until: u32, state; }
}
fields! {
    #[derive(Clone)]
    pub struct Projectile : UpdateModule, state {
        launcher: u32, state;
        end: u32, state;
        damage: f32, state;
        damageType: u32, state;
        inner: f32, state;
        outer: f32, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct Debris : UpdateModule, state { end: u32, state; spin: f32, state; }
}

// The number of a module's class is also the occasion of its random numbers in the fast order.
class!(Object = 10, shared);
class!(Physics = 11, private, is UpdateModule BehaviorModule);
class!(AI = 12, private, is UpdateModule BehaviorModule);
class!(Turret = 13, private, is UpdateModule BehaviorModule);
class!(Healer = 14, private, is UpdateModule BehaviorModule);
class!(Veteran = 15, private, is UpdateModule BehaviorModule);
class!(Death = 16, private, is UpdateModule BehaviorModule);
class!(Projectile = 17, private, is UpdateModule BehaviorModule);
class!(Debris = 18, private, is UpdateModule BehaviorModule);

/// All of them, for a world that takes the state of another one.
pub const CLASSES: [&ClassInfo; 9] =
    [Object::INFO, Physics::INFO, AI::INFO, Turret::INFO, Healer::INFO, Veteran::INFO, Death::INFO, Projectile::INFO, Debris::INFO];

/// Whose turn it is.
pub trait Turn {
    fn me(&self) -> Mine<Object>;
    /// Whoever is no more is not found.
    fn findObjectByID(&self, id: u32) -> Option<Obj>;
}
impl Turn for W<'_> {
    #[inline(always)]
    fn me(&self) -> Mine<Object> {
        self.whose()
    }
    #[inline(always)]
    fn findObjectByID(&self, id: u32) -> Option<Obj> {
        self.find(id)
    }
}
