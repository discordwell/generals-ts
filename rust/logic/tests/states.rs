//! What a unit does between two states: when it comes out of a factory, clears one mine after the other, guards tunnels, or belongs to somebody whom another player has taken.

#![cfg(not(target_family = "wasm"))]

mod field;
use ai::*;
use enums::*;
use field::*;
use object::*;
use world::Order;

const THINGS: &str = "
GameData
  MaxTunnelCapacity = 4
End
AIData
  GuardInnerModifierHuman = 1.0
  GuardOuterModifierHuman = 2.0
  GuardChaseUnitsDuration = 10000
  GuardEnemyScanRate = 500
  GuardEnemyReturnScanRate = 1000
End
Locomotor Treads
  Surfaces = GROUND
  Speed = 40
  Acceleration = 100
  Braking = 100
  TurnRate = 360
  Appearance = TREADS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 1
  AttackRange = 100
  AcceptableAimDelta = 10
  DelayBetweenShots = 200
End
Weapon Broom
  PrimaryDamage = 100
  AttackRange = 20
  AcceptableAimDelta = 180
  DelayBetweenShots = 200
  ContinueAttackRange = 100
  DamageType = DISARM
  AntiMine = Yes
End
Object Tunnel
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = TunnelContain ModuleTag_02
    TimeForFullHeal = 2000
  End
End
Object Trap
  KindOf = DEMOTRAP IMMOBILE
  VisionRange = 10
  Geometry = CYLINDER
  GeometryMajorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = DestroyDie ModuleTag_02
  End
End
";
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
const FROM_AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;

fn vehicle(name: &str, weapon: &str, own: &str) -> String {
    let kind = if name == "Guard" { "INFANTRY" } else { "VEHICLE" };
    let gun = if weapon.is_empty() { String::new() } else { format!(" WeaponSet\n Conditions = None\n Weapon = PRIMARY {weapon}\n End\n") };
    format!(
        "Object {name}\n KindOf = {kind} SELECTABLE CAN_ATTACK\n VisionRange = 300\n ShroudClearingRange = 300\n TransportSlotCount = 1\n Geometry = CYLINDER\n GeometryMajorRadius = 8\n GeometryHeight = 10\n{gun} \
         Body = ActiveBody ModuleTag_01\n MaxHealth = 1000\n InitialHealth = 1000\n End\n Behavior = PhysicsBehavior ModuleTag_02\n Mass = 50\n End\n Behavior = DestroyDie ModuleTag_03\n End\n \
         Behavior = AIUpdateInterface ModuleTag_04\n End\n{own} Locomotor = SET_NORMAL Treads\nEnd\n"
    )
}
/// A field on which ways are looked for
fn ground(game: (Order, u32, usize), things: &str) -> Field {
    let mut f = field(game, things);
    paths::newMap(&mut f.w);
    f.enemies();
    f
}
fn state(w: &W, it: Obj) -> AIStateType {
    AIStateType(w[w[it].m_ai.unwrap()].getCurrentStateID() as i32)
}
impl Field {
    fn run(&mut self, tenths: i32) {
        (0..tenths * self.steps / 10).for_each(|_| logic::update(&mut self.w))
    }
    fn enemies(&mut self) {
        let list = self.w.the_mut::<PlayerList>();
        list.setPlayerRelationship(1, 2, Relationship::ENEMIES);
        list.setPlayerRelationship(2, 1, Relationship::ENEMIES)
    }
    fn order<T>(&mut self, it: Obj, does: impl FnOnce(&mut W, Mine<AIUpdateInterface>) -> T) -> T {
        self.w.now(it, |w| {
            let mut w = w.be(it);
            let ai = w.mine(w[it].m_ai.unwrap());
            does(&mut w, ai)
        })
    }
    /// The machine inside of the state in which he is, and what it knows
    fn guards(&mut self, it: Obj) -> (i32, u32) {
        self.order(it, |w, ai| {
            let states = AIStateMachine::states(w, ai);
            (w[states].m_machine.m_currentState as i32, w[states].m_guard.m_exitConditions.m_attackGiveUpFrame)
        })
    }
}

/// Of a factory without a rally point everybody gets the same place before the door. Who comes out while somebody stands there who cannot make room goes on to a free place, and does not stay inside of him.
#[test]
fn nobody_stops_before_the_door_of_a_factory() {
    let things = [THINGS, &vehicle("Tank", "", "")].concat();
    for game in GAMES.into_iter().filter(|(order, ..)| *order != Order::Exact) {
        let mut f = ground(game, &things);
        let (stands, comes) = (f.put(b"Tank", 1, 305.0, 305.0), f.put(b"Tank", 1, 265.0, 305.0));
        f.run(10);
        let door = *f.w[stands].getPosition();
        f.order(stands, |w, ai| AIUpdateInterface::aiBusy(w, ai, PLAYER));
        f.order(comes, |w, ai| AIUpdateInterface::aiFollowExitProductionPath(w, ai, vec![door, door], None, FROM_AI));
        f.until(20, "he is out", |w| state(w, comes) == AIStateType::AI_IDLE);
        f.run(20);
        let away = (*f.w[comes].getPosition() - *f.w[stands].getPosition()).length();
        assert!(away > 12.0, "{game:?}: {away}")
    }
}

/// Who has cleared a mine goes on to the next one near it: to one that he sees and that lies on the map, though another one is nearer.
#[test]
fn who_clears_mines_goes_on_to_what_he_sees() {
    let things = [THINGS, &vehicle("Cleaner", "Broom", "")].concat();
    for game in GAMES {
        for (isHidden, x) in [(true, 20.0), (false, -5.0)] {
            let mut f = ground(game, &things);
            let cleaner = f.put(b"Cleaner", 1, 100.0, 300.0);
            let [first, nearer, next] = [(40.0, 300.0), (x, 310.0), (100.0, 330.0)].map(|(x, y)| f.put(b"Trap", 2, x, y));
            f.w.now(nearer, |w| w[nearer].setStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED, isHidden));
            f.run(10);
            f.order(cleaner, |w, ai| AIUpdateInterface::aiAttackObject(w, ai, first, i32::MAX, PLAYER));
            f.run(100);
            assert_eq!([first, nearer, next].map(|it| f.w.isThere(it)), [false, true, false], "{game:?}: {isHidden}")
        }
    }
}

/// Who guards the tunnels and is shot at calls the others once. That is over after four seconds, also while he goes on shooting.
#[test]
fn a_guard_of_the_tunnels_calls_the_others_once() {
    let things = [THINGS, &vehicle("Guard", "Gun", ""), &vehicle("Enemy", "", "")].concat();
    for game in GAMES {
        let mut f = ground(game, &things);
        f.put(b"Tunnel", 1, 300.0, 300.0);
        let (guard, enemy) = (f.put(b"Guard", 1, 700.0, 300.0), f.put(b"Enemy", 2, 760.0, 300.0));
        f.run(5);
        let order = AICommandParms { m_intValue: GuardMode::GUARDMODE_NORMAL.0, ..AICommandParms::new(AICommandType::AICMD_GUARD_TUNNEL_NETWORK, PLAYER) };
        f.w.now(guard, |w| groupDo(w, &[guard], &order));
        f.run(2);
        f.w.now(guard, |w| {
            let m_sourceID = w.getID(enemy);
            Object_attemptDamage(w, guard, &mut DamageInfo { in_: DamageInfoInput { m_sourceID, m_amount: 1.0, ..Default::default() }, ..Default::default() })
        });
        let nemesis = |w: &W| TunnelTracker_getCurNemesis(w, w.the::<PlayerList>().getNthPlayer(1));
        f.until(2, "he calls the others", |w| nemesis(w) == Some(enemy));
        f.run(60);
        assert_eq!(f.guards(guard).0, AI_TN_GUARD_ATTACK_AGGRESSOR, "{game:?}: he is at it still");
        assert!(f.w.ask(|w| w[guard].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)), "{game:?}");
        assert!(f.w.ask(|w| nemesis(w).is_none()), "{game:?}: and nobody else comes any more")
    }
}

/// Who pursues somebody does so for a while. When that one is gone and his team has another victim he goes after him, but not longer for it.
#[test]
fn a_pursuit_does_not_begin_anew_with_the_teams_victim() {
    // He is gone while the other one pursues him already.
    const MORTAL: &str = " Behavior = LifetimeUpdate ModuleTag_05\n MinLifetime = 13000\n MaxLifetime = 13000\n End\n";
    let things = [THINGS, &vehicle("Guard", "Gun", ""), &vehicle("Enemy", "", ""), &vehicle("Mortal", "", MORTAL)].concat();
    for game in GAMES {
        let mut f = ground(game, &things);
        f.put(b"Tunnel", 1, 300.0, 300.0);
        let (guard, one, two) = (f.put(b"Guard", 1, 700.0, 300.0), f.put(b"Mortal", 2, 760.0, 300.0), f.put(b"Enemy", 2, 760.0, 340.0));
        f.run(5);
        let ours = f.w[guard].m_team.unwrap();
        let order = AICommandParms { m_intValue: GuardMode::GUARDMODE_NORMAL.0, ..AICommandParms::new(AICommandType::AICMD_GUARD_TUNNEL_NETWORK, PLAYER) };
        f.w.now(guard, |w| groupDo(w, &[guard], &order));
        let player = f.w.the::<PlayerList>().getNthPlayer(1);
        f.w.now(guard, |w| TunnelTracker_updateNemesis(w, player, one));
        for _ in 0..150 {
            if f.guards(guard).0 != AI_TN_GUARD_OUTER {
                f.run(1)
            }
        }
        let (state, until) = f.guards(guard);
        assert_eq!(state, AI_TN_GUARD_OUTER, "{game:?}: he pursues him");
        let prototype = f.w[ours].m_proto;
        f.w[prototype].m_teamTemplate.m_attackCommonTarget = true;
        f.w[ours].m_commonAttackTarget = f.w.ask(|w| w.getID(two));
        f.until(5, "he is gone", |w| !w.isThere(one));
        f.run(3);
        let victim = f.order(guard, |w, ai| w[ai].m_currentVictimID);
        assert_eq!(victim, f.w.ask(|w| w.getID(two)), "{game:?}");
        assert_eq!(f.guards(guard), (AI_TN_GUARD_OUTER, until), "{game:?}")
    }
}

/// A drone whose master has been taken by somebody else goes over to him, and says so.
#[test]
fn a_drone_goes_over_with_its_master() {
    let things = [
        THINGS,
        &vehicle("Master", "", ""),
        &vehicle("Drone", "", " VoiceDefect = Traitor\n Behavior = SlavedUpdate ModuleTag_05\n GuardMaxRange = 60\n End\n"),
    ]
    .concat();
    for game in GAMES {
        let mut f = ground(game, &things);
        let (master, drone) = (f.put(b"Master", 1, 300.0, 300.0), f.put(b"Drone", 1, 310.0, 300.0));
        f.w.now(drone, |w| {
            let slaved = w[drone].m_behaviors.iter().copied().find_map(|it| Some((it, moduleClass(w, it).slaved?))).unwrap();
            (slaved.1.onEnslave)(w, slaved.0, master)
        });
        f.run(5);
        let theirs = f.w[f.w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam;
        f.w.now(master, |w| Object_setTeam(w, master, theirs));
        f.run(5);
        assert_eq!(f.w[drone].m_team, theirs, "{game:?}");
        let isSaid = |it: &Seen| matches!(it, Seen::Sound { name, .. } if name[..] == *b"Traitor");
        assert!(f.w.the::<Shown>().0.iter().any(|(_, it)| isSaid(it)), "{game:?}")
    }
}
