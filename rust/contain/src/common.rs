//! What several kinds of containers do in the same way.

use crate::opencontain::owner;
use ai::*;
use damage::*;
use enums::*;
use math::basetype::Coord3D;
use moving::*;
use object::*;

use ContainModuleInterface as Contain;

/// Object::setDisabled(DISABLED_HELD): nobody who is carried acts by himself.
pub fn hold(w: &mut Now, rider: Obj) {
    Object_setDisabledUntil(w, rider, DisabledType::DISABLED_HELD, UPDATE_SLEEP_FOREVER)
}
/// The team of whoever has no other one, of the player whose thing it is
pub fn defaultTeamOf(w: &W, it: Obj) -> Option<Idx<Team>> {
    Object::getControllingPlayer(w, it).and_then(|player| w[player].m_defaultTeam)
}
/// What the first player thinks of the second one
pub fn isAlly(w: &W, player: u8, other: u8) -> bool {
    w.the::<PlayerList>().getRelationship(player, other) == Relationship::ALLIES
}
/// It is dead, or goes with this step without dying, as who sits in the last tunnel when that falls.
pub fn isGoing(w: &W, it: Obj) -> bool {
    w[it].isEffectivelyDead() || w[it].isDestroyed()
}
/// ThingFactory::findTemplate
pub fn findTemplate(w: &W, name: &[u8]) -> Option<ThingTemplateRef> {
    let key = rules(w).TheNameKeyGenerator.findKey(name)?;
    Some(rules(w).TheThingFactory.find(key)).filter(|it| it.is_some())
}
/// A garrison or a transport that comes with somebody inside. What does not fit stays in the world.
pub fn load(w: &mut Now, this: Idx<OpenContain>, name: &AsciiString, count: i32) {
    let object = owner(w, this);
    if let Some(template) = findTemplate(w, name) {
        loadAll(w, this, (0..count).map(|_| template), defaultTeamOf(w, object))
    }
}
/// The same for a list of things
pub fn loadAll(w: &mut Now, this: Idx<OpenContain>, templates: impl Iterator<Item = ThingTemplateRef>, team: Option<Idx<Team>>) {
    // Of a saved game all come out of the file. The original makes new ones beside them.
    if w.the::<GameLogic>().isInLoadGame {
        return;
    }
    w[this].m_loadSoundsEnabled = false;
    for template in templates {
        let payload = TheThingFactory_newObject(w, template, team);
        if Contain::isValidContainerFor(w, this, payload, true) {
            Contain::addToContain(w, this, payload)
        }
    }
    w[this].m_loadSoundsEnabled = true
}

/// One step of healing for somebody who is well again after so many frames: all of it if he has been in there for so long, or else, given the *whole* time it would take to heal this object, lets pretend that the object is at zero
/// health ... and give it a sliver of health as if it were at 0 health and would be fully healed at 'framesForFullHeal'. Whether he is done.
pub fn healOne(w: &mut Now, obj: Obj, framesForFullHeal: Real, source: Option<Obj>) -> bool {
    let Some(body) = Object::getActiveBody(w, obj) else { return false };
    let isDone = (w.getFrame().wrapping_sub(w[obj].m_containedByFrame)) as Real >= framesForFullHeal;
    let most = w[body].m_maxHealth;
    Object::attemptHealing(w, obj, if isDone { most } else { most / framesForFullHeal }, source);
    isDone
}
pub fn healInside(w: &mut Now, who: Vec<Obj>, framesForFullHeal: Real) {
    for obj in who {
        healOne(w, obj, framesForFullHeal, None);
    }
}
/// Of transports and mobs, which have so many percent of it in a second: all who need it get some health.
pub fn regenerate(w: &mut Now, me: Obj, who: Vec<Obj>, healthRegen: Real) {
    for object in who {
        // Determine if we need healing or not.
        let Some(body) = Object::getActiveBody(w, object).filter(|body| w[*body].m_currentHealth < w[*body].m_maxHealth) else { continue };
        // Calculate the health to be regenerated on each unit.
        let regen = w[body].m_maxHealth * healthRegen / 100.0 * (1.0 / w.steps() as Real);
        // Perform the actual healing for this frame.
        Object::attemptHealing(w, object, regen, Some(me))
    }
}
/// Where and how somebody leaves it: at the bone, turned as it is turned, and as fast as it is, with this pitch rate
pub fn putOut(w: &mut Now, me: Obj, rider: Obj, exitBone: &AsciiString, orientLikeContainer: bool, keepVelocity: Option<Real>) {
    if !exitBone.is_empty() {
        let bone = Object::getSingleLogicalBonePosition(w, me, exitBone);
        if bone.found {
            setPosition(&mut w.be(rider), &bone.pos)
        }
    }
    if orientLikeContainer {
        let angle = w[me].getOrientation();
        setOrientation(&mut w.be(rider), angle)
    }
    if let (Some(exitPitchRate), Some(parent), Some(child)) = (keepVelocity, w[me].m_physics, w[rider].m_physics) {
        let velocity = w[parent].m_vel;
        let pitchRate = data::<PhysicsBehaviorModuleData>(w, child).m_centerOfMassOffset * exitPitchRate;
        let mut w = w.be(rider);
        let child = w.mine(child);
        let mass = PhysicsBehavior::getMass(&w, child);
        PhysicsBehavior::applyMotiveForce(&mut w, child, &Coord3D { x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass });
        w[child].setPitchRate(pitchRate)
    }
}
/// Whether the object could stand or drive at the place of the container: for who comes out of something that does not fly
pub fn couldBeThere(w: &mut Now, me: Obj, specificObject: Obj) -> bool {
    let (pos, layer) = (*w[me].getPosition(), w[me].m_layer);
    let him = w.be(specificObject);
    let Some(ai) = him[specificObject].m_ai.map(|ai| him.mine(ai)) else { return false };
    AIUpdateInterface::getCurLocomotor(&him, ai).is_some_and(|loco| Pathfinder_validMovementTerrain(&him, layer, loco, &pos))
}
