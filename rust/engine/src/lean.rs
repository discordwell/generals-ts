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

//! How a vehicle that this engine draws leans, sways and bounces, how its wheels and treads turn and where its turrets look. Translated from Drawable.cpp (calcPhysicsXform...), W3DTankDraw.cpp, W3DTruckDraw.cpp and W3DTankTruckDraw.cpp of
//! GeneralsMD, by way of src/engine/drawable.ts and the draw modules beside it, and changed: all that it remembers is a row of numbers, which the page hands over when it lends somebody and gets back with him (src/rust/lent.ts). It is the
//! client's, for 30 pictures a second, whatever the steps of the game are.

use draw::format::{Control, MOVE, Plain, TURN};
use enums::{KindOfType, Locomotor_LocoFlag, ObjectID, PhysicsTurningType};
use ground::TerrainLogic;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin, Sqrt};
use math::wwmath::WWMath;
use object::*;

const PI: f32 = std::f32::consts::PI;

/// How a vehicle leans, all its models alike: first what its locomotor says, then how it stands by now
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Sway {
    /// Its locomotor: LocomotorAppearance, and how fast it may go now
    pub appearance: u32,
    pub max_speed: f32,
    pub accel_pitch_limit: f32,
    pub decel_pitch_limit: f32,
    pub bounce_kick: f32,
    pub pitch_stiffness: f32,
    pub roll_stiffness: f32,
    pub pitch_damping: f32,
    pub roll_damping: f32,
    pub pitch_by_z_vel: f32,
    pub thrust_roll: f32,
    pub wobble_rate: f32,
    pub max_wobble: f32,
    pub min_wobble: f32,
    pub forward_vel: f32,
    pub lateral_vel: f32,
    pub forward_accel: f32,
    pub lateral_accel: f32,
    pub uniform_axial_damping: f32,
    pub max_wheel_extension: f32,
    pub wheel_turn_angle: f32,
    pub has_suspension: u32,
    pub rudder_degree: f32,
    pub rudder_rate: f32,
    pub elevator_degree: f32,
    pub elevator_rate: f32,

    /// DrawableLocoInfo
    pub pitch: f32,
    pub pitch_rate: f32,
    pub roll: f32,
    pub roll_rate: f32,
    pub yaw: f32,
    pub accel_pitch: f32,
    pub accel_pitch_rate: f32,
    pub accel_roll: f32,
    pub accel_roll_rate: f32,
    pub overlap_z_vel: f32,
    pub overlap_z: f32,
    pub wobble: f32,
    pub yaw_modulator: f32,
    pub pitch_modulator: f32,
    /// TWheelInfo: front left and right, rear left and right
    pub offsets: [f32; 4],
    pub wheel_angle: f32,
    pub frames_airborne_counter: u32,
    pub frames_airborne: u32,
}

/// What the page says of a model of a vehicle, and what goes back to it: the order is that of NAMES in src/rust/drive.ts.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Drive {
    pub sway: Sway,

    /// Treads: 0 none, 1 those of a tank, which turn it on the spot, 2 those of a truck. How fast they go, and what part of its speed it needs for that
    pub treads: u32,
    pub tread_rate: f32,
    pub tread_pivot: f32,
    pub tread_drive: f32,
    /// How far the left and the right one have gone
    pub tread_at: [f32; 2],
    /// Where the tank looked in the last picture
    pub looked: [f32; 2],

    /// Wheels: how fast they turn by its speed, what is added when it slides, whether it can slide, and whether they turn backwards with it
    pub wheel_rate: f32,
    pub slide_rate: f32,
    pub can_slide: u32,
    pub turns_back: u32,
    /// How far the front ones, the rear ones, and those between them have turned
    pub turned: [f32; 4],
    pub is_sliding: u32,

    /// Its shadow ends so far below it: as long as it is on the ground, and in the air so far above the lowest point of the map, both with what is added to them. 0 for whoever throws none
    pub has_volume: u32,
    pub reach: f32,
    pub lowest: f32,
    /// Where this model sits on the thing: on a bone of another one
    pub seat: [f32; 3],
}
impl Plain for Drive {}

/// A bone that is not where its movement has it
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Joint {
    pub bone: u32,
    /// What turns it: a number of `part`
    pub part: u32,
    /// Of a turret: so far it is turned in the model itself. Of a barrel: so far it is pushed along its axis now, as the page says it
    pub art: f32,
}
impl Plain for Joint {}
/// `Joint::part`. Wheels: one of these, and which of `Drive::offsets` and of `Drive::turned` is theirs (8 and 64 times)
mod part {
    /// Both turrets
    pub const ANGLE: u32 = 0;
    pub const PITCH: u32 = 2;
    pub const FRONT_WHEEL: u32 = 4;
    pub const REAR_WHEEL: u32 = 5;
    pub const BARREL: u32 = 6;
}

/// The random numbers of the picture. No rule hears of them.
#[derive(Clone, Debug)]
pub struct Chance(pub u32);
impl Chance {
    fn next(&mut self) -> u32 {
        self.0 = self.0.wrapping_mul(1664525).wrapping_add(1013904223);
        self.0 >> 8
    }
    fn of(&mut self, count: u32) -> u32 {
        self.next() % count
    }
    fn between(&mut self, lo: f32, hi: f32) -> f32 {
        lo + (hi - lo) * (self.next() as f32 / (1 << 24) as f32)
    }
}

/// What the picture has to know of a thing behind a frame. The rules may be at work on the next one while the page draws, on a thread of their own, so nothing of it is asked of the world later.
#[derive(Clone, Debug)]
pub struct Stand {
    pub number: u32,
    pub matrix: Matrix3D,
    /// Nobody tells the page where it is: it was lent when the frame was told.
    pub isLent: bool,
    /// The angle and the pitch of its two turrets
    turrets: [(f32, f32); 2],
    /// Of whatever has physics
    moves: Option<Moves>,
}
/// How many steps a frame of the page has, and which step this is
#[derive(Clone, Copy)]
pub struct Beat {
    pub steps: u32,
    pub frame: u32,
}
impl Stand {
    pub fn of(w: &Now, who: Obj, number: u32, isLent: bool, beat: Beat) -> Stand {
        let it = &w[who];
        let turrets = it.m_ai.map_or([None; MAX_TURRETS], |ai| w[ai].m_turretAI).map(|it| it.map_or((0.0, 0.0), |it| (w[it].m_angle, w[it].m_pitch)));
        Stand { number, matrix: *it.getTransformMatrix(), isLent, turrets, moves: Moves::of(w, who, beat) }
    }
    /// It goes nowhere, and no motor pulls that could stop by itself.
    pub fn stands_still(&self) -> bool {
        self.moves.as_ref().is_none_or(|it| it.speed == 0.0 && !it.isMotive && it.vel == Coord3D::default())
    }
    /// So far it goes in a frame of the page.
    pub fn speed(&self) -> f32 {
        self.moves.as_ref().map_or(0.0, |it| it.speed)
    }
}

/// What of the thing counts, for a frame of the page
#[derive(Clone, Default, Debug)]
struct Moves {
    pos: Coord3D,
    dir: [f32; 2],
    vel: Coord3D,
    accel: Coord3D,
    speed: f32,
    turning: PhysicsTurningType,
    isMotive: bool,
    /// Whether its locomotor drives it backwards
    isBack: bool,
    /// The ground or the bridge below it: how high, and how it lies
    height: f32,
    normal: Coord3D,
    /// The same without any bridge, for its shadow
    ground: f32,
    /// Object::isSignificantlyAboveTerrain
    isAbove: bool,
    /// How long and how wide it is
    length: f32,
    width: f32,
    /// What it rolls over, and whether it did so a frame before
    below: Option<Below>,
    hadBelow: bool,
}
#[derive(Clone, Copy, Debug)]
struct Below {
    dx: f32,
    dy: f32,
    /// As long as its middle is nearer than this
    most: f32,
    isFlat: bool,
    height: f32,
}
impl Moves {
    fn of(w: &Now, who: Obj, beat: Beat) -> Option<Moves> {
        let it = &w[who];
        let physics = &w[it.m_physics?];
        let steps = beat.steps as f32;
        let (v, a, angle, pos) = (&physics.m_vel, &physics.m_prevAccel, it.getOrientation(), *it.getPosition());
        let vel = Coord3D { x: v.x * steps, y: v.y * steps, z: v.z * steps };
        let accel = Coord3D { x: a.x * (steps * steps), y: a.y * (steps * steps), z: a.z * (steps * steps) };
        let speed = Sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z);
        let locomotor = it.m_ai.and_then(|ai| w[ai].m_locomotorSet.zip(w[ai].m_curLocomotor)).and_then(|(set, at)| w[set].m_locomotors.get(at as usize));
        let (height, normal) = w.the::<TerrainLogic>().getLayerHeightAndNormal(w, pos.x, pos.y, it.m_layer);
        Some(Moves {
            pos,
            dir: [Cos(angle), Sin(angle)],
            vel,
            accel,
            speed,
            turning: physics.m_turning,
            isMotive: physics.isMotive(beat.frame),
            isBack: locomotor.is_some_and(|it| it.getFlag(Locomotor_LocoFlag::MOVING_BACKWARDS)),
            height,
            normal,
            ground: w.the::<TerrainLogic>().m_map.getGroundHeight(pos.x, pos.y),
            isAbove: Object::isSignificantlyAboveTerrain(w, who),
            length: it.m_geometryInfo.getMajorRadius(),
            width: it.m_geometryInfo.getMinorRadius(),
            below: Below::of(w, who, &pos, physics.m_currentOverlap),
            hadBelow: physics.m_previousOverlap != ObjectID::INVALID_ID,
        })
    }
}
impl Below {
    fn of(w: &Now, who: Obj, pos: &Coord3D, overlap: ObjectID) -> Option<Below> {
        const OVERLAP_SHRINK_FACTOR: f32 = 0.8;
        let has = |thing: Obj, kind: KindOfType| w.rules::<Rules>().TheThingFactory[w[thing].m_template].m_kindof.test(kind);
        // We just smash through shrubbery.  jba.
        let below = w.find::<Object>(overlap.0 as u32).filter(|it| !has(*it, KindOfType::KINDOF_SHRUBBERY))?;
        let (over, size) = (w[below].getPosition(), &w[below].m_geometryInfo);
        let crushed =
            w[below].m_body.and_then(|body| w.down::<BodyModule, ActiveBody>(body)).is_some_and(|body| w[body].m_frontCrushed && w[body].m_backCrushed);
        // do not "go up" flattened crushed things
        let isFlat = has(below, KindOfType::KINDOF_LOW_OVERLAPPABLE) || has(below, KindOfType::KINDOF_INFANTRY) || crushed;
        Some(Below {
            dx: over.x - pos.x,
            dy: over.y - pos.y,
            // shrink the overlap distance a bit to avoid floating
            most: (size.getBoundingCircleRadius() + w[who].m_geometryInfo.getBoundingCircleRadius()) * OVERLAP_SHRINK_FACTOR,
            isFlat,
            height: size.getMaxHeightAbovePosition(),
        })
    }
}

/// Drawable::PhysicsXformInfo
#[derive(Default, Clone, Copy, Debug)]
struct Lean {
    pitch: f32,
    roll: f32,
    yaw: f32,
    z: f32,
}

const WHEELS_FOUR: u32 = 1;
const TREADS: u32 = 2;
const HOVER: u32 = 3;
const THRUST: u32 = 4;
const WINGS: u32 = 5;
const MOTORCYCLE: u32 = 8;
const WHEEL_SMOOTHNESS: f32 = 10.0;

/// The pitch and the roll of ground that lies like this, for whoever looks there
fn slope(normal: &Coord3D, [x, y]: [f32; 2]) -> (f32, f32) {
    ((normal.x * x + normal.y * y) * (PI / 2.0), (normal.x * -y + normal.y * x) * (PI / 2.0))
}

impl Sway {
    /// Drawable::applyPhysicsXform
    pub fn lean(&mut self, stand: &Stand, chance: &mut Chance, to: &mut Matrix3D) {
        let Some(it) = &stand.moves else { return };
        let mut lean = match self.appearance {
            WHEELS_FOUR => self.on_wheels(it, chance),
            MOTORCYCLE => self.on_two_wheels(it, chance),
            TREADS => self.on_treads(it, chance),
            HOVER | WINGS => self.in_the_air(it),
            THRUST => self.by_thrust(),
            _ => Lean::default(),
        };
        // Not so small that a processor is slow with it
        const TINY: f32 = 1e-20;
        for part in [&mut lean.pitch, &mut lean.roll, &mut lean.yaw, &mut lean.z] {
            if part.abs() < TINY {
                *part = 0.0
            }
        }
        to.Translate(0.0, 0.0, lean.z);
        to.Rotate_Y(lean.pitch);
        to.Rotate_X(-lean.roll);
        to.Rotate_Z(lean.yaw)
    }

    fn by_thrust(&mut self) -> Lean {
        let mut lean = Lean::default();
        if self.wobble_rate != 0.0 {
            let (rate, half) = (self.wobble_rate, self.wobble_rate / 2.0);
            if self.wobble >= 1.0 {
                let by = if self.pitch < self.max_wobble - rate * 2.0 { rate } else { half };
                self.pitch += by;
                self.yaw += by;
                if self.pitch >= self.max_wobble {
                    self.wobble = -1.0
                }
            } else {
                let by = if self.pitch >= self.min_wobble + rate * 2.0 { rate } else { half };
                self.pitch -= by;
                self.yaw -= by;
                if self.pitch <= self.min_wobble {
                    self.wobble = 1.0
                }
            }
            (lean.pitch, lean.yaw) = (self.pitch, self.yaw)
        }
        if self.thrust_roll != 0.0 {
            self.roll += self.thrust_roll;
            lean.roll = self.roll
        }
        lean
    }

    /// process chassis acceleration dynamics - damp back towards zero
    fn settle_accel(&mut self) {
        self.accel_pitch_rate += -self.pitch_stiffness * self.accel_pitch + -self.pitch_damping * self.accel_pitch_rate;
        self.accel_pitch += self.accel_pitch_rate;
        self.accel_roll_rate += -self.roll_stiffness * self.accel_roll + -self.roll_damping * self.accel_roll_rate;
        self.accel_roll += self.accel_roll_rate
    }
    fn sway(&mut self) {
        self.pitch += self.pitch_rate * self.uniform_axial_damping;
        self.roll += self.roll_rate * self.uniform_axial_damping
    }
    /// cause the chassis to pitch & roll in reaction to acceleration/deceleration
    fn react(&mut self, it: &Moves) {
        let [x, y] = it.dir;
        self.accel_pitch_rate += -(self.forward_accel * (x * it.accel.x + y * it.accel.y));
        self.accel_roll_rate += -(self.lateral_accel * (-y * it.accel.x + x * it.accel.y))
    }
    fn limit_accel(&mut self) {
        let (lo, hi) = (-self.accel_pitch_limit, self.decel_pitch_limit);
        for part in [&mut self.accel_pitch, &mut self.accel_roll] {
            if *part > hi {
                *part = hi
            } else if *part < lo {
                *part = lo
            }
        }
    }

    fn in_the_air(&mut self, it: &Moves) -> Lean {
        self.pitch_rate += -self.pitch_stiffness * self.pitch + -self.pitch_damping * self.pitch_rate;
        self.roll_rate += -self.roll_stiffness * self.roll + -self.roll_damping * self.roll_rate;
        self.sway();
        self.settle_accel();
        let mut lean = Lean { pitch: self.pitch + self.accel_pitch, roll: self.roll + self.accel_roll, ..Lean::default() };
        if it.isMotive {
            let ([x, y], vel) = (it.dir, &it.vel);
            if self.pitch_by_z_vel != 0.0 && vel.z.abs() > 0.001 {
                self.pitch -= self.pitch_by_z_vel * WWMath::Atan2(vel.z, Sqrt(vel.x * vel.x + vel.y * vel.y))
            }
            self.pitch += -(self.forward_vel * (x * vel.x + y * vel.y));
            self.roll += -(self.lateral_vel * (-y * vel.x + x * vel.y));
            self.react(it)
        }
        self.limit_accel();
        self.yaw_modulator += self.rudder_rate;
        lean.yaw = self.rudder_degree * Sin(self.yaw_modulator);
        self.pitch_modulator += self.elevator_rate;
        lean.pitch += self.elevator_degree * Cos(self.pitch_modulator);
        lean
    }

    fn on_treads(&mut self, it: &Moves, chance: &mut Chance) -> Lean {
        const FLATTENED_OBJECT_HEIGHT: f32 = 0.5;
        const LEAVE_OVERLAP_PITCH_KICK: f32 = PI / 128.0;
        let mut normal = it.normal;

        // override surface normal if we are overlapping another object - crushing it
        let mut overlapZ = 0.0;
        if let Some(Below { dx, dy, most, isFlat, height }) = it.below {
            let far = dx * dx + dy * dy;
            if far < most * most {
                let far = Sqrt(far);
                let amount = 1.0 - far / most; // Between 0 and 1, since it is nearer
                // rough vibrations proportional to speed when we drive over something
                let rough = (it.vel.x * it.vel.x + it.vel.y * it.vel.y) * 5.0;
                let rough = if rough > 0.5 { 0.5 } else { rough };
                let height = if isFlat { FLATTENED_OBJECT_HEIGHT } else { height };
                let mut up = Coord3D { x: chance.between(-rough, rough), y: chance.between(-rough, rough), z: 1.0 };
                up.normalize();
                if amount < FLATTENED_OBJECT_HEIGHT && !isFlat {
                    overlapZ = height * 2.0 * amount;
                    // compute vector along "surface"
                    // not proportional to actual geometry to avoid overlay steep inclines, etc
                    let v = Coord3D { x: dx / far, y: dy / far, z: 0.2 };
                    normal = Coord3D::crossProduct(&Coord3D::crossProduct(&v, &up), &v);
                    normal.normalize()
                } else {
                    // sitting on top of object
                    overlapZ = height;
                    normal = up
                }
            }
        } else if it.hadBelow && self.overlap_z > 0.0 {
            // if we had an overlap last frame, and we're now in the air, give a kick to the pitch for effect
            self.pitch_rate += LEAVE_OVERLAP_PITCH_KICK
        }
        let (groundPitch, groundRoll) = slope(&normal, it.dir);

        // the ground can only push back if we're touching it
        if it.below.is_some() || self.overlap_z <= 0.0 {
            self.push_back(groundPitch, groundRoll)
        }
        self.sway();
        self.settle_accel();
        let mut lean = Lean { pitch: self.pitch + self.accel_pitch, roll: self.roll + self.accel_roll, ..Lean::default() };
        if it.isMotive {
            self.react(it)
        }
        self.limit_accel();

        // adjust z
        if overlapZ > self.overlap_z {
            self.overlap_z = overlapZ;
            self.overlap_z_vel = 0.0
        }
        lean.z = self.overlap_z / 2.0;
        // do fake Z physics
        if self.overlap_z > 0.0 {
            self.overlap_z_vel -= 0.2;
            self.overlap_z += self.overlap_z_vel
        }
        if self.overlap_z <= 0.0 {
            (self.overlap_z, self.overlap_z_vel) = (0.0, 0.0)
        }
        lean
    }
    /// process chassis suspension dynamics - damp back towards groundPitch
    fn push_back(&mut self, groundPitch: f32, groundRoll: f32) {
        self.pitch_rate += -self.pitch_stiffness * (self.pitch - groundPitch) + -self.pitch_damping * self.pitch_rate;
        if self.pitch_rate > 0.0 {
            self.pitch_rate *= 0.5
        }
        self.roll_rate += -self.roll_stiffness * (self.roll - groundRoll) + -self.roll_damping * self.roll_rate
    }

    fn bounce(&mut self, it: &Moves, chance: &mut Chance) {
        if it.speed <= self.max_speed / 10.0 {
            return;
        }
        let (factor, kick) = (it.speed / self.max_speed, self.bounce_kick);
        if self.pitch_rate.abs() < factor * kick / 4.0 && self.roll_rate.abs() < factor * kick / 8.0 {
            // do the bouncy.
            let which = chance.of(4);
            let (pitch, roll) = (kick * factor, kick * factor / 2.0);
            self.pitch_rate += if which & 1 == 0 { -pitch } else { pitch };
            self.roll_rate += if which < 2 { -roll } else { roll }
        }
    }
    /// If we are > 22 degrees, need to raise height;
    fn raised(pitch: f32, pitchHeight: f32, rollHeight: f32) -> f32 {
        let pitch = pitch.abs();
        let divisor = if pitch > PI / 8.0 { (4.0 * PI / 8.0 + 1.0 * (pitch - PI / 8.0)) / pitch } else { 4.0 };
        pitchHeight.abs() / divisor + rollHeight.abs() / divisor
    }

    fn on_wheels(&mut self, it: &Moves, chance: &mut Chance) -> Lean {
        let (groundPitch, groundRoll) = slope(&it.normal, it.dir);
        let (height, length, width) = (it.height, it.length, it.width);
        let extension = self.max_wheel_extension;
        if it.isAbove {
            if self.has_suspension != 0 {
                // Wheels extend when airborne.
                self.frames_airborne = 0;
                self.frames_airborne_counter += 1;
                let to = if it.pos.z - height > -extension { extension } else { 0.0 };
                for offset in &mut self.offsets[2..] {
                    *offset += (to - *offset) / 2.0
                }
            }
            // Calculate suspension info.
            let pitchHeight = length * Sin(self.pitch + self.accel_pitch - groundPitch);
            let rollHeight = width * Sin(self.roll + self.accel_roll - groundRoll);
            // maintain the same orientation while we fly through the air.
            return Lean { z: pitchHeight.abs() / 4.0 + rollHeight.abs() / 4.0, ..Lean::default() };
        }
        self.bounce(it, chance);
        self.push_back(groundPitch, groundRoll);
        self.sway();
        self.settle_accel();
        let mut lean = Lean { pitch: self.pitch + self.accel_pitch, roll: self.roll + self.accel_roll, ..Lean::default() };
        if it.isMotive {
            self.react(it)
        }
        self.limit_accel();

        // Calculate suspension info.
        let pitchHeight = length * Sin(lean.pitch - groundPitch);
        let rollHeight = width * Sin(lean.roll - groundRoll);
        if self.has_suspension != 0 {
            self.steer(it);
            const SPRING_FACTOR: f32 = 0.9;
            let (third, half, quarter) = (pitchHeight / 3.0, pitchHeight / 2.0, pitchHeight / 4.0);
            // Front raising up, or back rasing up.
            let [front, rear] =
                if pitchHeight < 0.0 { [SPRING_FACTOR * (third + half), -half + quarter] } else { [-quarter + half, SPRING_FACTOR * (-half + -third)] };
            let mut wanted = [front, front, rear, rear];
            let (third, half, quarter) = (rollHeight / 3.0, rollHeight / 2.0, rollHeight / 4.0);
            let [left, right] = if rollHeight > 0.0 {
                // Right raising up
                [half - quarter, -SPRING_FACTOR * (third + half)]
            } else {
                // Left rasing up.
                [SPRING_FACTOR * (third + half), -half + quarter]
            };
            for (at, offset) in wanted.iter_mut().enumerate() {
                *offset += if at & 1 == 0 { left } else { right }
            }
            self.spring(wanted)
        }
        lean.z = Self::raised(lean.pitch - groundPitch, pitchHeight, rollHeight);
        lean
    }
    /// calculate each wheel position
    fn steer(&mut self, it: &Moves) {
        self.frames_airborne = self.frames_airborne_counter;
        self.frames_airborne_counter = 0;
        let mut angle = match it.turning {
            PhysicsTurningType::TURN_NEGATIVE => -self.wheel_turn_angle,
            PhysicsTurningType::TURN_POSITIVE => self.wheel_turn_angle,
            _ => 0.0,
        };
        // if we're moving backwards, the wheels rotate in the opposite direction.
        if it.vel.x * it.dir[0] + it.vel.y * it.dir[1] < 0.0 {
            angle = -angle
        }
        // we're going to add the angle to the current wheel rotation ... but we're going to
        // divide that number to add small angles.  This allows for "smoother" wheel turning
        self.wheel_angle += (angle - self.wheel_angle) / WHEEL_SMOOTHNESS
    }
    fn spring(&mut self, wanted: [f32; 4]) {
        for (offset, wanted) in self.offsets.iter_mut().zip(wanted) {
            // If it's going down, dampen the movement a bit
            *offset = if wanted < *offset { *offset + (wanted - *offset) / 2.0 } else { wanted };
            if *offset < self.max_wheel_extension {
                *offset = self.max_wheel_extension
            }
        }
    }

    fn on_two_wheels(&mut self, it: &Moves, chance: &mut Chance) -> Lean {
        let (groundPitch, groundRoll) = slope(&it.normal, it.dir);
        let (height, length, width, isAirborne) = (it.height, it.length, it.width, it.isAbove);
        if isAirborne {
            if self.has_suspension != 0 {
                self.frames_airborne = 0;
                self.frames_airborne_counter += 1;
                let to = if it.pos.z - height > -self.max_wheel_extension { self.max_wheel_extension } else { 0.0 };
                self.offsets[2] += (to - self.offsets[2]) / 2.0;
                self.offsets[3] = self.offsets[2]
            }
            // Autolevel
            self.pitch_rate += -self.pitch_stiffness * self.pitch + -self.pitch_damping * self.pitch_rate;
            self.roll_rate += -self.roll_stiffness * self.roll + -self.roll_damping * self.roll_rate
        } else {
            self.bounce(it, chance);
            self.pitch_rate += -self.pitch_stiffness * (self.pitch - groundPitch) + -self.pitch_damping * self.pitch_rate;
            self.roll_rate += -self.roll_stiffness * (self.roll - groundRoll) + -self.roll_damping * self.roll_rate
        }
        self.sway();
        self.settle_accel();
        // The original means to clamp the roll, and by a slip they never roll.
        let mut lean = Lean { pitch: self.pitch + self.accel_pitch, ..Lean::default() };
        if it.isMotive {
            self.react(it)
        }
        self.limit_accel();
        let pitchHeight = length * Sin(lean.pitch - groundPitch);
        let rollHeight = width * Sin(lean.roll - groundRoll);
        if self.has_suspension != 0 {
            self.steer(it);
            const SPRING_FACTOR: f32 = 0.9;
            let (third, half, quarter) = (pitchHeight / 3.0, pitchHeight / 2.0, pitchHeight / 4.0);
            let [front, rear] =
                if pitchHeight < 0.0 { [SPRING_FACTOR * (third + half), -half + quarter] } else { [-quarter + half, SPRING_FACTOR * (-half + -third)] };
            self.spring([front, front, rear, rear])
        }
        if !isAirborne {
            lean.z = Self::raised(lean.pitch - groundPitch, pitchHeight, rollHeight)
        }
        lean
    }
}

impl Drive {
    /// What is this model's own, when it leans: its treads, its wheels, and where it sits
    pub fn go_on(&mut self, stand: &Stand, to: &mut Matrix3D) {
        let [x, y, z] = self.seat;
        to.Translate(x, y, z);
        let Some(it) = &stand.moves else { return };
        self.move_treads(it);
        self.turn_wheels(it)
    }

    /// Of W3DTankDraw::doDrawModule and W3DTankTruckDraw::doDrawModule
    fn move_treads(&mut self, it: &Moves) {
        // ensures that the offset is in [0, 1] range
        let wrapped = |offset: f32| offset - offset.floor();
        if self.treads == 0 {
            return;
        }
        let part = it.speed / self.sway.max_speed;
        let turns = it.turning != PhysicsTurningType::TURN_NONE;
        if self.treads == 1 && turns && part < self.tread_pivot {
            // Check if we have turned enough since last draw to require animation
            let toGoal = it.dir[0] * self.looked[0] + it.dir[1] * self.looked[1];
            if (1.0 - toGoal).abs() > 0.00001 {
                let by = if it.turning == PhysicsTurningType::TURN_NEGATIVE { -self.tread_rate } else { self.tread_rate };
                self.tread_at = [wrapped(self.tread_at[0] + by), wrapped(self.tread_at[1] - by)]
            }
            self.looked = it.dir
        } else if it.isMotive && part >= self.tread_drive {
            self.tread_at = self.tread_at.map(|at| wrapped(at - self.tread_rate))
        }
    }
    /// Of W3DTruckDraw::doDrawModule and W3DTankTruckDraw::doDrawModule
    fn turn_wheels(&mut self, it: &Moves) {
        if self.wheel_rate == 0.0 {
            return;
        }
        let (speed, slide) = if it.isBack && self.turns_back != 0 { (-it.speed, -self.slide_rate) } else { (it.speed, self.slide_rate) };
        let (front, rear) = (self.wheel_rate * speed, self.wheel_rate * if self.is_sliding != 0 { speed + slide } else { speed });
        self.turned[0] += front;
        self.turned[1] += rear;
        if self.turns_back != 0 {
            // For now, just use the same values for mid wheels. The other kind of vehicle never turns them.
            (self.turned[2], self.turned[3]) = (self.turned[0], self.turned[1])
        }
        let canSlide = self.can_slide != 0 && it.isMotive && !it.isAbove;
        self.is_sliding = (canSlide && it.turning != PhysicsTurningType::TURN_NONE) as u32
    }

    /// W3DVolumetricShadow::getReach
    pub fn shadow(&self, stand: &Stand, place: &[f32; 3]) -> f32 {
        const AIRBORNE_UNIT_GROUND_DELTA: f32 = 2.0;
        const SHADOW_EXTRUSION_BUFFER: f32 = 0.1;
        if self.has_volume == 0 {
            return 0.0;
        }
        // A model that sits beside the middle of the thing has the ground as it goes on there.
        let height = stand.moves.as_ref().map_or(place[2], |it| {
            let (dx, dy, n) = (place[0] - it.pos.x, place[1] - it.pos.y, &it.normal);
            if n.z > 0.0 { it.ground - (n.x * dx + n.y * dy) / n.z } else { it.ground }
        });
        if (place[2] - height).abs() >= AIRBORNE_UNIT_GROUND_DELTA { (place[2] - self.lowest).abs() + SHADOW_EXTRUSION_BUFFER } else { self.reach }
    }

    /// Where its turrets, its barrels and its wheels are beside what its movement says
    pub fn joints(&self, stand: &Stand, joints: &[Joint], to: &mut Vec<Control>) {
        let look = |at: u32| stand.turrets[at as usize & 1];
        for joint in joints {
            let mut put = |kind: u16, amount: f32| to.push(Control { bone: joint.bone as u16, kind, amount });
            match joint.part & 7 {
                at @ (part::ANGLE | 1) => put(TURN + 2, look(at).0 + joint.art),
                at @ (part::PITCH | 3) => put(TURN + 1, -(look(at - part::PITCH).1 + joint.art)),
                wheel @ (part::FRONT_WHEEL | part::REAR_WHEEL) => {
                    let (offset, turned) = (self.sway.offsets[joint.part as usize >> 3 & 3], self.turned[joint.part as usize >> 6 & 3]);
                    put(MOVE + 2, offset);
                    if wheel == part::FRONT_WHEEL {
                        put(TURN + 2, self.sway.wheel_angle)
                    }
                    put(TURN + 1, turned)
                }
                part::BARREL if joint.art != 0.0 => put(MOVE, joint.art),
                _ => {}
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn moves(speed: f32, turning: PhysicsTurningType, dir: [f32; 2]) -> Moves {
        Moves { dir, vel: Coord3D { x: speed * dir[0], y: speed * dir[1], z: 0.0 }, speed, turning, isMotive: speed > 0.0, ..Moves::default() }
    }

    #[test]
    fn treads_go_with_the_speed_and_against_each_other_when_it_turns_on_the_spot() {
        let mut it = Drive {
            treads: 1,
            sway: Sway { max_speed: 2.0, ..Sway::default() },
            tread_rate: 0.25,
            tread_pivot: 0.6,
            tread_drive: 0.3,
            looked: [1.0, 0.0],
            ..Drive::default()
        };
        it.move_treads(&moves(1.0, PhysicsTurningType::TURN_NONE, [1.0, 0.0]));
        assert_eq!(it.tread_at, [0.75, 0.75]);
        it.move_treads(&moves(0.1, PhysicsTurningType::TURN_NONE, [1.0, 0.0]));
        assert_eq!(it.tread_at, [0.75, 0.75]);
        it.move_treads(&moves(0.1, PhysicsTurningType::TURN_POSITIVE, [0.8, 0.6]));
        assert_eq!((it.tread_at, it.looked), ([0.0, 0.5], [0.8, 0.6]))
    }

    #[test]
    fn what_was_pushed_comes_to_rest() {
        let mut it = Sway {
            appearance: HOVER,
            pitch: 0.3,
            roll: -0.2,
            pitch_stiffness: 0.1,
            roll_stiffness: 0.1,
            pitch_damping: 0.5,
            roll_damping: 0.5,
            uniform_axial_damping: 1.0,
            accel_pitch_limit: 1.0,
            decel_pitch_limit: 1.0,
            ..Sway::default()
        };
        let still = moves(0.0, PhysicsTurningType::TURN_NONE, [1.0, 0.0]);
        let first = it.in_the_air(&still);
        assert!(first.pitch > 0.2 && first.roll < -0.1);
        let last = (0..200).fold(first, |_, _| it.in_the_air(&still));
        assert!(last.pitch.abs() < 0.01 && last.roll.abs() < 0.01, "{last:?}")
    }

    #[test]
    fn wheels_steer_by_and_by() {
        let mut it = Sway { wheel_turn_angle: 0.5, ..Sway::default() };
        (0..100).for_each(|_| it.steer(&moves(1.0, PhysicsTurningType::TURN_POSITIVE, [1.0, 0.0])));
        assert!((it.wheel_angle - 0.5).abs() < 0.01);
        it.steer(&moves(1.0, PhysicsTurningType::TURN_NEGATIVE, [1.0, 0.0]));
        assert!(it.wheel_angle > 0.3 && it.wheel_angle < 0.5)
    }

    #[test]
    fn chance_stays_between_its_ends() {
        let mut chance = Chance(7);
        let all: Vec<f32> = (0..1000).map(|_| chance.between(-2.0, 3.0)).collect();
        assert!(all.iter().all(|it| (-2.0..=3.0).contains(it)));
        assert!(all.iter().any(|it| *it < -1.5) && all.iter().any(|it| *it > 2.5));
        assert!((0..1000).all(|_| chance.of(4) < 4))
    }
}
