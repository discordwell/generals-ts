//! What the people of such a game order: what the rules forbid, from anything that has a button for it, whatever the button looks like, and each power that they have against somebody else.

use crate::{Dice, ask};
use economy::{ProductionUpdate, buttonsOf};
use enums::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;
use orders::{Argument, Message};
use world::{Idx, Now, World};

type Type = GameMessage_Type;

pub struct People {
    /// Everybody who plays, computers too
    pub all: Vec<Idx<Player>>,
    people: Vec<Idx<Player>>,
    /// The part of the frames, at 30 a second, in which one of them gives a forged order
    cheats: f32,
    given: usize,
    /// Of those given how many wanted a superweapon to strike
    strikes: usize,
}

fn word(it: u32) -> Argument {
    Argument([it, 0, 0, 0])
}
fn place(at: Coord3D) -> Argument {
    Argument([at.x.to_bits(), at.y.to_bits(), at.z.to_bits(), 0])
}
struct Hand<'a, 'w, 'v> {
    w: &'a mut Now<'w>,
    dice: &'v mut Dice,
    me: u8,
    mine: Vec<Obj>,
    given: Vec<Message>,
    strikes: usize,
}
impl Hand<'_, '_, '_> {
    fn say(&mut self, kind: Type, arguments: Vec<Argument>) {
        self.given.push(Message { kind, player: self.me, arguments })
    }
    fn select(&mut self, who: &[Obj]) {
        let ids = who.iter().map(|it| word(self.w.number(*it)));
        let arguments = std::iter::once(word(1)).chain(ids).collect();
        self.say(Type::MSG_CREATE_SELECTED_GROUP, arguments)
    }
    fn one(&mut self, is: impl Fn(&Now, Obj) -> bool) -> Option<Obj> {
        let those: Vec<Obj> = self.mine.iter().copied().filter(|it| is(self.w, *it)).collect();
        self.dice.one(&those)
    }
    fn kinds(&self, thing: ThingTemplateRef) -> u16 {
        if thing.is_none() { 0 } else { kindsOfTemplate(rules(self.w), rules(self.w).thing(thing)) }
    }

    /// An order for what the rules speak of
    fn cheat(&mut self) {
        let what = self.dice.between(0.0, 1.0);
        if what < 0.15 {
            let rider = self.one(|w, it| kindsOfTemplate(rules(w), Object::getTemplate(w, it)) & forbiddenKinds::TERRORIST != 0);
            let bike = self.one(|w, it| w[it].m_contain.is_some_and(|contain| ContainModuleInterface::isRiderChangeContain(w, contain)));
            if let (Some(rider), Some(bike)) = (rider, bike) {
                let id = self.w.number(bike);
                self.select(&[rider]);
                self.say(Type::MSG_ENTER, vec![word(0), word(id)])
            }
            return;
        }
        if what < 0.25 {
            let bombs = rules(self.w).TheSpecialPowerStore.iter().filter(|(_, it)| it.m_type == SpecialPowerType::AIRF_SPECIAL_CARPET_BOMB);
            let sciences: Vec<ScienceType> = bombs.map(|(_, it)| it.m_requiredScience).collect();
            if let Some(science) = self.dice.one(&sciences) {
                self.say(Type::MSG_PURCHASE_SCIENCE, vec![word(science.0 as u32)])
            }
            return;
        }
        if what < 0.35 {
            // A plane that cannot leave a command center holds up all behind it.
            let finished = |w: &Now, it: Obj| {
                let first = ProductionUpdate::of(w, it).and_then(|factory| w[factory].m_productionQueue.first());
                first.filter(|first| first.m_type == ProductionType::PRODUCTION_UNIT && first.m_percentComplete >= 100.0).map(|first| first.m_productionID)
            };
            if let Some(factory) = self.one(|w, it| finished(w, it).is_some())
                && let Some(id) = finished(self.w, factory)
            {
                self.select(&[factory]);
                self.say(Type::MSG_CANCEL_UNIT_CREATE, vec![word(id.0 as u32)])
            }
            return;
        }
        let isRuled = |hand: &Self, it: Obj, button: &CommandButton| {
            let power = button.m_specialPower;
            hand.kinds(button.m_thingTemplate) != 0
                || button.m_upgradeTemplate.is_some()
                    && (UPGRADES.iter().any(|(name, _)| rules(hand.w).TheUpgradeCenter[button.m_upgradeTemplate].m_name == **name)
                        || hand.kinds(replacementOf(hand.w, it, button.m_upgradeTemplate)) != 0)
                || power.is_some() && isSuperweapon(rules(hand.w).specialPower(power).m_type)
        };
        let offers: Vec<(Obj, &CommandButton)> =
            self.mine.iter().flat_map(|it| buttonsOf(self.w, *it).map(|button| (*it, button))).filter(|(it, button)| isRuled(self, *it, button)).collect();
        let Some((it, button)) = self.dice.one(&offers) else { return };
        let near = *self.w[it].getPosition();
        self.select(&[it]);
        if button.m_thingTemplate.is_some() {
            let id = rules(self.w).thing(button.m_thingTemplate).m_templateID as u32;
            if Object::isKindOf(self.w, it, KindOfType::KINDOF_DOZER) {
                let (far, angle) = (self.dice.between(60.0, 460.0), self.dice.between(-3.0, 3.0));
                let at = Coord3D { x: near.x + far * Cos(angle), y: near.y + far * Sin(angle), z: 0.0 };
                return self.say(Type::MSG_DOZER_CONSTRUCT, vec![word(id), place(at), word(angle.to_bits())]);
            }
            for i in 0..1 + self.dice.below(4) as u32 {
                let number = 1000 + i + self.dice.below(1_000_000) as u32;
                self.say(Type::MSG_QUEUE_UNIT_CREATE, vec![word(id), word(number)])
            }
        } else if button.m_upgradeTemplate.is_some() {
            let (id, key) = (self.w.number(it), rules(self.w).TheUpgradeCenter[button.m_upgradeTemplate].m_nameKey);
            self.say(Type::MSG_QUEUE_UPGRADE, vec![word(id), word(key.0 as u32)])
        } else {
            self.power(it, button)
        }
    }
    /// It is chosen, or named as by a shortcut.
    fn power(&mut self, it: Obj, button: &CommandButton) {
        let Some(at) = self.others() else { return };
        self.strikes += isSuperweapon(rules(self.w).specialPower(button.m_specialPower).m_type) as usize;
        let goal = *self.w[at].getPosition();
        let named = if self.dice.chance(0.5) { self.w.number(it) } else { 0 };
        let (id, options) = (rules(self.w).specialPower(button.m_specialPower).m_id, button.m_options);
        let by = self.dice.between(0.0, 1.0);
        if by < 0.5 {
            self.say(Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, vec![word(id), place(goal), word((-100.0f32).to_bits()), word(0), word(options), word(named)])
        } else if by < 0.85 {
            let at = self.w.number(at);
            self.say(Type::MSG_DO_SPECIAL_POWER_AT_OBJECT, vec![word(id), word(at), word(options), word(named)])
        } else {
            self.say(Type::MSG_DO_SPECIAL_POWER, vec![word(id), word(options), word(named)])
        }
    }
    /// Something of somebody else
    fn others(&mut self) -> Option<Obj> {
        let isOthers = |w: &Now, it: Obj| {
            let player = Object::getControllingPlayer(w, it);
            player.is_some_and(|player| w[player].m_playerIndex != self.me && w[player].m_isPlayableSide) && !w[it].isEffectivelyDead()
        };
        let all: Vec<Obj> = self.w.the::<GameLogic>().objects.iter().copied().filter(|it| isOthers(self.w, *it)).collect();
        self.dice.one(&all)
    }
    /// An order against somebody else, in any way there is to harm him
    fn fight(&mut self) {
        let Some(target) = self.others() else { return };
        let Some(it) = self.one(|w, it| w[it].m_ai.is_some()) else { return };
        let (at, id) = (*self.w[target].getPosition(), self.w.number(target));
        let powers: Vec<&CommandButton> = buttonsOf(self.w, it).filter(|button| button.m_specialPower.is_some()).collect();
        self.select(&[it]);
        if let Some(button) = self.dice.one(&powers)
            && self.dice.chance(0.6)
        {
            return self.power(it, button);
        }
        let slot = self.dice.below(3) as u32;
        let (kind, arguments) = match self.dice.below(9) {
            0 => (Type::MSG_DO_FORCE_ATTACK_OBJECT, vec![word(id)]),
            1 => (Type::MSG_DO_ATTACK_OBJECT, vec![word(id)]),
            2 => (Type::MSG_DO_FORCE_ATTACK_GROUND, vec![place(at)]),
            3 | 4 => (Type::MSG_ENTER, vec![word(0), word(id)]),
            5 => (Type::MSG_COMBATDROP_AT_OBJECT, vec![word(id)]),
            6 => (Type::MSG_DO_WEAPON_AT_OBJECT, vec![word(slot), word(id), word(i32::MAX as u32)]),
            7 => (Type::MSG_DO_WEAPON_AT_LOCATION, vec![word(slot), place(at), word(i32::MAX as u32)]),
            _ => (Type::MSG_DO_FORCEMOVETO, vec![place(at)]),
        };
        self.say(kind, arguments)
    }
}
pub fn isSuperweapon(kind: SpecialPowerType) -> bool {
    use forbiddenKinds::*;
    kindOfPower(kind) & (CANNON | SILO | OTHER_SUPERWEAPON) != 0
}

impl People {
    pub fn new(w: &mut World, cheats: f32) -> People {
        let all = ask(w, |w| {
            let list = w.the::<PlayerList>();
            list.m_players.iter().copied().filter(|player| w[*player].m_isPlayableSide && !w[*player].m_observer).collect::<Vec<_>>()
        });
        let people = all.iter().copied().filter(|player| !w[*player].m_isSkirmishAI).collect();
        People { all, people, cheats, given: 0, strikes: 0 }
    }
    /// Of this frame
    pub fn orders(&mut self, w: &mut World, dice: &mut Dice) -> Vec<Message> {
        let often = self.cheats * 30.0 / w.steps() as f32;
        let mut given = Vec::new();
        for player in &self.people {
            if !dice.chance(often) {
                continue;
            }
            w.now_nobody(|w| {
                let mine =
                    Player::objects(w, *player).filter(|it| !w[*it].isEffectivelyDead() && !Object::isKindOf(w, *it, KindOfType::KINDOF_PROJECTILE)).collect();
                let me = w[*player].m_playerIndex;
                let mut hand = Hand { w, dice, me, mine, given: Vec::new(), strikes: 0 };
                if hand.dice.chance(0.6) {
                    hand.cheat()
                } else {
                    hand.fight()
                }
                given.append(&mut hand.given);
                self.strikes += hand.strikes
            })
        }
        self.given += given.len();
        given
    }
}
impl std::fmt::Display for People {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "{} orders, {} of them to fire a superweapon", self.given, self.strikes)
    }
}
