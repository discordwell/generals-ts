//! Several people who play a mission together, each with an army of his own (docs/own-armies.md): the party. The map knows one person, and its scripts name him. Here stands what each of their sentences means when he is several. What is not
//! in a list goes for the first alone, who is the map's own, as in the original. Where one person plays alone there is no party, and nobody asks here. src/engine/party.ts has the same lists.

use crate::engine::*;
use crate::scripts::*;
use enums::{Condition_ConditionType as C, Parameter_ParameterType as P, ScriptAction_ScriptActionType as A};
use object::*;
use teams::*;
use text::AsciiString;
use world::{Idx, Now, W};

/// So many can play one mission.
pub const MOST_MEMBERS: usize = 4;

/// Of whom a question about the player is asked
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Asks {
    First,
    /// Does one of them?
    One,
    /// Do all?
    All,
    /// It counts what all have together: `together`.
    Together,
}
pub fn asks(condition: C) -> Asks {
    match condition {
        C::PLAYER_ALL_DESTROYED
        | C::PLAYER_ALL_BUILDFACILITIES_DESTROYED
        | C::PLAYER_HAS_NO_POWER
        | C::SKIRMISH_PLAYER_IS_OUTSIDE_AREA
        | C::TEAM_DESTROYED
        | C::TEAM_STATE_IS_NOT
        | C::TEAM_INSIDE_AREA_ENTIRELY
        | C::TEAM_OUTSIDE_AREA_ENTIRELY
        | C::TEAM_EXITED_AREA_ENTIRELY
        | C::TEAM_ALL_HAS_OBJECT_STATUS => Asks::All,
        C::PLAYER_HAS_CREDITS
        | C::PLAYER_HAS_N_OR_FEWER_BUILDINGS
        | C::PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS
        | C::PLAYER_HAS_OBJECT_COMPARISON
        | C::PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA
        | C::PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA
        | C::SKIRMISH_VALUE_IN_AREA
        | C::SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED
        | C::SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS => Asks::Together,
        // Which of its words a battle against a general says: once.
        C::SKIRMISH_PLAYER_FACTION | C::START_POSITION_IS => Asks::First,
        _ => Asks::One,
    }
}

/// To whom an action goes that names the player
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Goes {
    First,
    /// Each of them gets it, as much as the one would get.
    ToEach,
    /// A team, a building, a unit: this time one, next time the other
    ByTurns,
}
/// `isOfHim`: it is he whom its first parameter names, or his team: he does something, or it is done with what is his.
pub fn goes(action: A, isOfHim: bool) -> Goes {
    match action {
        A::TEAM_TRANSFER_TO_PLAYER
        | A::NAMED_TRANSFER_OWNERSHIP_PLAYER
        | A::CREATE_REINFORCEMENT_TEAM
        | A::CREATE_OBJECT
        | A::CREATE_NAMED_ON_TEAM_AT_WAYPOINT
        | A::CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT
        | A::UNIT_SPAWN_NAMED_LOCATION_ORIENTATION => Goes::ByTurns,
        A::PLAYER_TRANSFER_OWNERSHIP_PLAYER | A::TEAM_MERGE_INTO_TEAM | A::TEAM_ATTACK_TEAM | A::NAMED_ATTACK_TEAM if !isOfHim => Goes::ByTurns,
        // A look at the map that has a name is for all of them by itself, and ends for all.
        A::MAP_REVEAL_PERMANENTLY_AT_WAYPOINT | A::SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST | A::PLAYER_REPAIR_NAMED_STRUCTURE => Goes::First,
        _ => Goes::ToEach,
    }
}

impl ScriptEngine {
    pub fn isParty(&self) -> bool {
        self.m_party.len() > 1
    }
    /// The player of this number, or, where he is the first of a party, the member whose turn it is
    pub(crate) fn memberFor(&self, player: u8) -> u8 {
        if self.m_party.first() == Some(&player) { self.m_party[self.m_member as usize] } else { player }
    }
    /// Does one of these parameters name the map's person, or his team?
    fn named(&self, parameters: &[Parameter]) -> Option<usize> {
        parameters.iter().position(|it| matches!(it.m_paramType, P::SIDE | P::TEAM) && self.m_partyNames.contains(&it.m_string))
    }
    /// How scripts call the first
    pub(crate) fn namesOfFirst(&self) -> Vec<AsciiString> {
        let Some(name) = self.m_party.first().and_then(|first| self.m_playerNames.get(*first as usize)) else { return Vec::new() };
        let dummy = if self.m_isChallengeCampaign { &[THE_PLAYER, TEAM_THE_PLAYER][..] } else { &[] };
        let team = [b"team", &name[..]].concat();
        [name.clone(), team.into(), LOCAL_PLAYER.into()].into_iter().chain(dummy.iter().map(|it| (*it).into())).collect()
    }
}

/// All of the party where the first is meant, else him alone
pub(crate) fn together(w: &W, player: Idx<Player>) -> [Option<Idx<Player>>; MOST_MEMBERS] {
    let (it, mut all) = (engine(w), [None; MOST_MEMBERS]);
    all[0] = Some(player);
    if it.isParty() && it.m_party[0] == w[player].m_playerIndex {
        for (place, member) in all.iter_mut().zip(&it.m_party) {
            *place = Some(w.the::<PlayerList>().getNthPlayer(*member))
        }
    }
    all
}
pub(crate) fn evaluate(w: &mut Now, condition: &Condition, ask: fn(&mut Now, &Condition) -> bool) -> bool {
    let whom = if engine(w).named(&condition.m_parms).is_some() { asks(condition.m_conditionType) } else { Asks::First };
    if matches!(whom, Asks::First | Asks::Together) {
        return ask(w, condition);
    }
    // Each is asked, also when the answer is known: some questions note what they have seen.
    let mut count = 0;
    let members = engine(w).m_party.len() as u8;
    for member in 0..members {
        w.the_mut::<ScriptEngine>().m_member = member;
        count += ask(w, condition) as u8
    }
    w.the_mut::<ScriptEngine>().m_member = 0;
    if whom == Asks::All { count == members } else { count > 0 }
}
pub(crate) fn act(w: &mut Now, action: &ScriptAction, does: impl Fn(&mut Now)) {
    let named = engine(w).named(&action.m_parms);
    // What the map makes for him belongs to a team of his.
    let team = if action.m_actionType == A::CREATE_REINFORCEMENT_TEAM { teamForThem(w, &action.m_parms[0]) } else { None };
    let whom = if named.is_some() || team.is_some() { goes(action.m_actionType, named == Some(0)) } else { Goes::First };
    let members = engine(w).m_party.len() as u8;
    let of = |w: &mut Now, member: u8| {
        w.the_mut::<ScriptEngine>().m_member = member;
        does(w);
        w.the_mut::<ScriptEngine>().m_member = 0
    };
    match whom {
        Goes::First => does(w),
        Goes::ToEach => (0..members).for_each(|member| of(w, member)),
        Goes::ByTurns => {
            let it = w.the_mut::<ScriptEngine>();
            // The first has begun with more: so the second is the first who gets something.
            it.m_gifts = it.m_gifts.wrapping_add(1);
            let member = (it.m_gifts % members as u32) as u8;
            if let Some(team) = team {
                let player = w.the::<PlayerList>().getNthPlayer(engine(w).m_party[member as usize]);
                TeamPrototype::setControllingPlayer(w, team, player)
            }
            of(w, member)
        }
    }
}
/// A kind of team of one of them of which nobody is there any more or yet: who comes now can be another one's. While there are some the next ones go where they have gone, since scripts call all of them by one name.
fn teamForThem(w: &W, name: &Parameter) -> Option<Idx<TeamPrototype>> {
    let team = TeamFactory::findTeamPrototype(w, name.getString())?;
    let isFree = w[team].m_teamInstances.iter().all(|team| !Team::hasAnyObjects(w, *team));
    (isFree && engine(w).m_party.contains(&w[team].m_owningPlayer)).then_some(team)
}
