//! What is to be seen or heard and is no thing: a shot, a burst, a cry. A rule writes it down with [`show`], the picture reads it behind the frame, and no rule ever asks for it.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use std::ops::Range;
use world::{Class, One, World};
use xfer::State;

/// For whom it is. The place and the thing are in the row itself.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Audience {
    /// All who see the place
    Place,
    /// All who see the thing
    Thing,
    /// A player alone, by his number
    Player(u8),
    All,
}

#[derive(Clone, PartialEq, Debug)]
pub enum Seen {
    /// `who` has fired one of his weapons at `victim`, or at the place alone. The picture has the flash, the recoil, the tracer and the sound from the weapon's own effects.
    Shot { who: ObjectID, weapon: WeaponTemplateRef, slot: WeaponSlotType, barrel: i32, victim: ObjectID, pos: Coord3D },
    /// The same of a weapon whose effect is held back for a while (SuspendFXDelay): nobody sees or hears it, and it does its harm. For whoever counts shots.
    SilentShot { who: ObjectID, weapon: WeaponTemplateRef, slot: WeaponSlotType, victim: ObjectID, pos: Coord3D },
    /// What a weapon has at the place where it bursts: its ProjectileDetonationFX.
    Burst { who: ObjectID, weapon: WeaponTemplateRef, pos: Coord3D },
    /// `victim` has got this much damage of this kind. `isOwn`: a shot of his own player's was it. Who burns is his own `source`, but nobody's shot.
    Hit { victim: ObjectID, source: ObjectID, damageType: DamageType, amount: Real, isOwn: bool },
    /// He has just died. What is left of him goes later, or at once.
    Died { who: ObjectID, killer: ObjectID, damageType: DamageType, deathType: DeathType },
    /// An FXList by its name, on a thing or at a place
    Effect { fx: NameKeyType, who: ObjectID, pos: Coord3D },
    /// A sound by its name, from a thing or from a place. `owner`: whose it is when no thing says so, 0 for nobody. The files say of many sounds that only he hears them.
    Sound { name: AsciiString, who: ObjectID, pos: Coord3D, owner: u8 },
    /// A line for a player by its label in the texts of the game
    Message { label: AsciiString },
    /// The voice of the headquarters, EvaMessage
    Eva { message: i32 },
    /// A number that rises from a place and fades: what somebody has earned or lost. `label` is that of the text around it, the colour has red in its highest byte but one, as GameMakeColor.
    Floating { label: AsciiString, amount: i32, pos: Coord3D, color: u32 },
    /// A thing that is a laser goes from one thing, or from `start`, to another one, or to `end`, from now on.
    Laser { laser: ObjectID, from: ObjectID, to: ObjectID, start: Coord3D, end: Coord3D, bone: AsciiString },
    /// ProjectileStreamUpdate::addProjectile: one more drop of a stream
    Stream { stream: ObjectID, source: ObjectID, projectile: ObjectID, victim: ObjectID, pos: Coord3D },
    /// A particle system by its name, on a thing for so many frames, or for 0 as long as the system itself goes on
    Particles { system: NameKeyType, who: ObjectID, offset: Coord3D, frames: u32 },
    /// A particle system by its name at a place, and turned like this
    ParticlesAt { system: NameKeyType, at: Matrix3D },
    /// A sound that goes on from a thing until the same comes with `isOn` false
    /// `again`: the original asks in each frame whether it is heard, and begins it anew when it is not. So a train is heard that one comes near later.
    Loop { name: AsciiString, who: ObjectID, isOn: bool, again: bool },
    /// The animation in which it is takes so many frames: once (setAnimationCompletionTime), or each time anew (setAnimationLoopDuration).
    Animation { who: ObjectID, frames: u32, isLoop: bool },
    /// The animation in which it is stands at this one of its pictures (setAnimationFrame).
    AnimationAt { who: ObjectID, frame: u32 },
    /// What a piece of debris looks like: its thing has no model.
    Debris { who: ObjectID, look: Box<DebrisSeen> },
    /// It comes out of nothing, or goes into it, in so many frames.
    Fade { who: ObjectID, frames: u32, isIn: bool },
    /// Drawable::flashAsSelected: it shines up for a moment. In the colour of whoever this is, or white for 0.
    Flash { who: ObjectID, by: ObjectID },
    /// A particle cannon: its PUCStatus, LaserStatus, and where its beam burns now. `scorch`: it leaves a mark there.
    Uplink { who: ObjectID, status: PUCStatus, laser: LaserStatus, at: Coord3D, scorch: bool },
    /// A particle system by its name in the model of a thing, until it ends or the thing is gone: number `slot` of that thing, in the place of the one that had this number. `isEndless`: it does not end by itself, so whoever comes later sees it too.
    Smoke { system: NameKeyType, who: ObjectID, pos: Coord3D, slot: u32, isEndless: bool },
    /// Those of them with these numbers bring forth nothing more.
    SmokeEnds { who: ObjectID, slots: Range<u32> },
    /// A circle on the ground. One with the same number of the same thing goes.
    Decal { decal: Box<DecalSeen> },
    /// Shots of the guns of a plane meet the ground about there.
    Strafed { system: NameKeyType, pos: Coord3D },
    /// It lies there from now on.
    DecalMoves { who: ObjectID, place: u8, pos: Coord3D },
    /// It goes, and nothing comes for it.
    DecalEnds { who: ObjectID, place: u8 },
    /// The great wave is here now: its spray, the water that it pushes and the shore that it meets. `isOver`: the water stays as it is.
    Wave { who: ObjectID, isOver: bool },
    /// A rope of a helicopter, by its number there: from where it hangs, how long it is now and will be
    Rope { who: ObjectID, number: u8, pos: Coord3D, length: Real, most: Real },
    /// It lets go of all of them, and they are gone after so many frames.
    RopesFall { who: ObjectID, frames: u32 },
    /// A superweapon is being launched at a place. Only for the camera of whoever watches and sees all: it tells where it will strike, so nobody who plays hears of it.
    Launch { player: u8, pos: Coord3D },
    /// The ground is burnt there.
    Scorch { pos: Coord3D, size: Real },
    /// Its colour: green for who is poisoned, and the like
    Tint { who: ObjectID, tint: TintStatus, isOn: bool },
    /// For one player: he has selected it, without doing anything for it.
    Selected { who: ObjectID },
    /// Nobody has it selected any more.
    Deselected { who: ObjectID },
    /// So far from where it stands it is seen from now on, turned with it: one that collapses, a missile that shakes while its engine starts
    Offset { who: ObjectID, offset: Coord3D },
    /// Drawable::setDrawableHidden: nobody sees it, or everybody again.
    Hidden { who: ObjectID, isHidden: bool },
    /// A sound by its name from a thing, if it does not still hear itself saying the same
    Once { name: AsciiString, who: ObjectID },
    /// What looks around over a place lays a grid of light on the ground while it begins (DynamicShroudClearingRangeUpdate): so far of the whole it sees, and for so many of the original's frames it is at it.
    Grid { who: ObjectID, isOn: bool, range: Real, whole: Real, frames: u32 },
    /// Something at a place that a player should look at: RadarEventType
    Radar { event: i32, who: ObjectID, pos: Coord3D },
    /// In the base of a player something is done: words, voices, floating numbers and marks on the radar are the page's (src/rust/base.ts). What `who`, `by` and `number` are says each kind.
    Done { what: Done, who: ObjectID, by: ObjectID, number: i32 },
    /// A sound that the files know by what it is for: the name of its field in MiscAudio
    MiscSound { what: &'static str, who: ObjectID, pos: Coord3D },
    /// The small picture over somebody who has just been healed as a whole
    Healed { who: ObjectID },
    /// Somebody who hides has just been found out: for the player who has found him, or, with `isMine`, for the one whose he is.
    Detected { who: ObjectID, isMine: bool },
    /// A detector looks around, and has found these.
    Ping { who: ObjectID, found: Vec<ObjectID> },
    /// A small picture that moves (Anim2D), by its name: it rises from a place for so many seconds and fades.
    Icon { name: AsciiString, pos: Coord3D, seconds: Real, risePerSecond: Real },
    /// Parts of the model of a thing that are seen from now on, and others that are not, whatever its animations say
    SubObjects { who: ObjectID, show: Vec<AsciiString>, hide: Vec<AsciiString> },
    /// A parachute leans so far now, and whom it carries with it.
    Sway { who: ObjectID, pitch: Real, roll: Real },
    /// The guns that look out of the windows of a house: all that it has from now on
    Guns { who: ObjectID, guns: Vec<GunSeen> },
    /// An action of a script that only the page can do, or that it does too: camera, films, sounds, texts. Which one, by its place among all scripts of the game
    /// `numbers`: how the counters stand of which its words speak, for a page that has none
    Script { script: u32, isFalse: bool, place: u16, whom: Whom, numbers: Vec<i32> },
    /// Scripts call this thing by this name from now on.
    Named { who: ObjectID, name: AsciiString },
}

impl Seen {
    /// Whose look this changes, and whether it stays so. What is over in a moment is for nobody who does not see him; what somebody far away can hear or see beside him is not among these.
    pub fn about(&self) -> Option<(ObjectID, bool)> {
        match *self {
            Seen::Shot { who, .. } | Seen::Flash { who, .. } | Seen::Healed { who } => Some((who, false)),
            Seen::Smoke { who, isEndless, .. } => Some((who, isEndless)),
            Seen::Particles { who, .. }
            | Seen::Loop { who, .. }
            | Seen::Animation { who, .. }
            | Seen::AnimationAt { who, .. }
            | Seen::Debris { who, .. }
            | Seen::SmokeEnds { who, .. }
            | Seen::Tint { who, .. }
            | Seen::Offset { who, .. }
            | Seen::Hidden { who, .. }
            | Seen::SubObjects { who, .. }
            | Seen::Laser { laser: who, .. } => Some((who, true)),
            _ => None,
        }
    }
}

impl Seen {
    /// By their numbers, those without whom it cannot be shown as it was: whoever shoots has the flash at his gun
    pub fn names(&self, to: &mut Vec<u32>) {
        let (one, other) = match *self {
            Seen::Shot { who, victim, .. } => (who, victim),
            Seen::Hit { victim, source, .. } => (victim, source),
            Seen::Flash { who, by } | Seen::Done { who, by, .. } => (who, by),
            Seen::Died { who, .. }
            | Seen::Effect { who, .. }
            | Seen::Sound { who, .. }
            | Seen::MiscSound { who, .. }
            | Seen::Once { who, .. }
            | Seen::Healed { who }
            | Seen::Particles { who, .. }
            | Seen::Fade { who, .. } => (who, ObjectID::INVALID_ID),
            _ => return,
        };
        to.extend([one, other].iter().filter(|it| **it != ObjectID::INVALID_ID).map(|it| it.0 as u32))
    }
}

/// DebrisDrawInterface: setModelName and setAnimNames
#[derive(Clone, PartialEq, Debug)]
pub struct DebrisSeen {
    pub model: AsciiString,
    /// In the colour of whoever it comes from
    pub isColored: bool,
    /// ShadowType
    pub shadowType: u32,
    /// At first, while it flies, and when it lies
    pub animations: [AsciiString; 3],
    /// An FXList for when it has come to rest
    pub fxFinal: NameKeyType,
}

/// Whom a script means by <This Team>, <This Object> and <This Player>: numbers of teams and of an object, or 0, and the place of a player, or -1
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Whom {
    pub callingTeam: u32,
    pub conditionTeam: u32,
    pub object: ObjectID,
    pub player: i32,
}

fields! {
    #[derive(Clone, PartialEq)]
    pub struct GunSeen, state {
        /// Which of its garrison points
        place: u8, state;
        pos: Coord3D, state;
        angle: Real, state;
        /// It flashes just now.
        isFiring: bool, state;
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Done {
    /// The dozer `by` begins to hammer on the building `who`, and ends.
    WorkBegins,
    WorkEnds,
    /// The building `who` stands, by the dozer `by`.
    Built,
    /// The same of every finished building, also of one that no dozer has built
    Stands,
    Repaired,
    /// The unit `who` comes out of `by`. `number` is 1 for the first of those that were ordered together.
    Made,
    /// The upgrade at the place `number` of TheUpgradeCenter is there, in the building `who`.
    Researched,
    /// The truck `who` has brought `number` dollars to `by`.
    Paid,
    /// The truck `who` has taken the last box, and there is no other pile near by.
    NoMoreSupplies,
    /// `who` has got `number` dollars for somebody he has shot down.
    Bounty,
    /// The player `number` has a higher rank.
    Promoted,
    /// The beacon `who` of the player `number`, or why there is none
    BeaconPlaced,
    BeaconFailed,
    TooManyBeacons,
    /// `who` has the VeterancyLevel `number` now, and had a lower one.
    Veteran,
    /// `who` wears the suit of an upgrade from now on, and has the mark of it below him.
    Suited,
    /// The crate `who` lies there, left behind by somebody who has died, and has its mark.
    Dropped,
}

pub const GREEN: u32 = 0xff00_ff00;
pub const RED: u32 = 0xffff_0000;

#[derive(Default)]
pub struct Shown(pub Vec<(Audience, Seen)>);
impl One for Shown {
    const NUMBER: usize = ones::SHOWN;
}
/// It is no part of the state.
impl State for Shown {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}

/// From a turn or a deed. It changes nothing for any rule, so it comes behind all else that the batch has left.
pub fn show(w: &mut W, audience: Audience, seen: Seen) {
    match w.asDeed() {
        // It may be nobody's turn: that of a script, or of an order to a player.
        Some(w) => w.the_mut::<Shown>().0.push((audience, seen)),
        None => {
            let me = w.me().idx();
            w.then(rank::SHOWN, me, move |w| w.the_mut::<Shown>().0.push((audience, seen)))
        }
    }
}
/// Somebody sees this game who has not seen it so far, since it came as the state of another machine. What was said once of a thing and holds until something ends it says each of its modules for which that is so once more: out of the state, in
/// which it writes nothing, and without a random number.
pub fn sayAgain<T: Class>(w: &mut World, holds: impl Fn(&T) -> bool, says: impl Fn(&mut W, Mine<T>)) {
    for this in w.all::<T>().filter(|this| holds(&w[*this])).collect::<Vec<_>>() {
        if let Some(it) = w.owner::<_, Object>(this) {
            w.now(it, |w| {
                let this = w.mine(this);
                says(w, this)
            })
        }
    }
}
/// Whether the files give one
fn isSound(name: &AsciiString) -> bool {
    !name.is_empty() && name[..] != b"NoSound"[..]
}
/// A sound by its name, from whose turn it is. Nothing where the files give none.
pub fn sound(w: &mut W, name: &AsciiString) {
    let me = w.me().idx();
    let (who, pos) = (w.getID(me), *w[me].getPosition());
    if isSound(name) {
        show(w, Audience::Thing, Seen::Sound { name: name.clone(), who, pos, owner: 0 })
    }
}
/// ParticleSystemManager::createAttachedParticleSystemID, on whose turn it is
pub fn particlesOn(w: &mut W, system: ParticleSystemTemplateRef) {
    if system.is_some() {
        let (system, who) = (rules(w).TheParticleSystemManager.keyOf(system), w.getID(w.me().idx()));
        show(w, Audience::Thing, Seen::Particles { system, who, offset: Coord3D::default(), frames: 0 })
    }
}
/// UnitSpecificSounds of his template
pub fn unitSound(w: &mut W, name: &str) {
    let me = w.me().idx();
    if let Some(name) = Object::getTemplate(w, me).getPerUnitSound(name.as_bytes()) {
        sound(w, name)
    }
}
pub fn soundAt(w: &mut W, name: &AsciiString, pos: &Coord3D) {
    if isSound(name) {
        show(w, Audience::Place, Seen::Sound { name: name.clone(), who: ObjectID::INVALID_ID, pos: *pos, owner: 0 })
    }
}
/// At a place, and it belongs to the player whose turn it is. The files say of many sounds that only he hears them: without an owner nobody does.
pub fn soundOfMineAt(w: &mut W, name: &AsciiString, pos: &Coord3D) {
    let owner = Object::getPlayerIndex(w, w.me().idx()).unwrap_or(0);
    if isSound(name) {
        show(w, Audience::Place, Seen::Sound { name: name.clone(), who: ObjectID::INVALID_ID, pos: *pos, owner })
    }
}
/// A sound that goes on with whoever's turn it is, or that ends.
pub fn soundLoop(w: &mut W, name: &AsciiString, isOn: bool) {
    let who = w.getID(w.me().idx());
    if isSound(name) {
        show(w, Audience::Thing, Seen::Loop { name: name.clone(), who, isOn, again: false })
    }
}
/// The same where the original asks for it in each frame
pub fn soundKept(w: &mut W, name: &AsciiString, isOn: bool) {
    let who = w.getID(w.me().idx());
    if isSound(name) {
        show(w, Audience::Thing, Seen::Loop { name: name.clone(), who, isOn, again: true })
    }
}
/// How long the animation takes that he begins now
pub fn animationTakes(w: &mut W, frames: u32, isLoop: bool) {
    let who = w.getID(w.me().idx());
    show(w, Audience::Thing, Seen::Animation { who, frames, isLoop })
}
/// FXList::doFXObj
pub fn effectOn(w: &mut W, fx: FXListRef, on: Obj) {
    if fx.is_some() {
        let (fx, who, pos) = (rules(w).TheFXListStore.keyOf(fx), w.getID(on), *w[on].getPosition());
        show(w, Audience::Thing, Seen::Effect { fx, who, pos })
    }
}
/// FXList::doFXPos
pub fn effectAt(w: &mut W, fx: FXListRef, pos: &Coord3D) {
    if fx.is_some() {
        let fx = rules(w).TheFXListStore.keyOf(fx);
        show(w, Audience::Place, Seen::Effect { fx, who: ObjectID::INVALID_ID, pos: *pos })
    }
}
/// What the headquarters says to the player of this object: only to him.
pub fn evaTo(w: &mut W, whose: Obj, message: EvaMessage) {
    if let Some(player) = Object::getPlayerIndex(w, whose) {
        show(w, Audience::Player(player), Seen::Eva { message: message.0 })
    }
}
/// `+$1000` so high above the one for whom it counts
pub fn cashText(w: &mut W, label: &str, amount: u32, over: Obj, height: Real, color: u32) {
    let mut pos = *w[over].getPosition();
    pos.z += height;
    show(w, Audience::Place, Seen::Floating { label: label.as_bytes().into(), amount: amount as i32, pos, color })
}
/// Radar::tryInfiltrationEvent: the player whose thing it is sees on his radar that somebody is at work on it.
pub fn infiltration(w: &mut W, at: Obj) {
    if let Some(player) = Object::getPlayerIndex(w, at) {
        let (who, pos) = (w.getID(at), *w[at].getPosition());
        show(w, Audience::Player(player), Seen::Radar { event: RadarEventType::RADAR_EVENT_INFILTRATION.0, who, pos })
    }
}
pub fn showDone(w: &mut W, what: Done, who: Obj, by: Option<Obj>, number: i32) {
    let (who, by) = (w.getID(who), by.map_or(ObjectID::INVALID_ID, |by| w.getID(by)));
    show(w, Audience::All, Seen::Done { what, who, by, number })
}
/// A sound of MiscAudio, from a thing
pub fn miscSound(w: &mut W, what: &'static str, from: Obj) {
    let (who, pos) = (w.getID(from), *w[from].getPosition());
    show(w, Audience::Thing, Seen::MiscSound { what, who, pos })
}
/// InGameUI::addWorldAnimation
pub fn icon(w: &mut W, name: &AsciiString, pos: &Coord3D, seconds: Real, risePerSecond: Real) {
    if !name.is_empty() {
        show(w, Audience::Place, Seen::Icon { name: name.clone(), pos: *pos, seconds, risePerSecond })
    }
}
