//! A helicopter that is made up here: it lands for whoever wants to get in, takes off with them, and brings them to where the player wants them; it fetches supplies; and who is told something at the door does it when he is out.

#![allow(clippy::unwrap_used)]

use economy::SupplyTruckAIUpdate;
use enums::*;
use math::basetype::{Coord3D, Region3D};
use object::*;
use partition::PartitionManager;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

const FAST: Order = Order::Fast(1);
const GAMES: [(Order, u32, usize); 3] = [(Order::Exact, 30, 1), (FAST, 30, 3), (FAST, 60, 8)];

const THINGS: &str = "
Locomotor Rotor
  Surfaces = AIR
  Speed = 150
  Acceleration = 120
  Braking = 120
  Apply2DFrictionWhenAirborne = Yes
  TurnRate = 180
  Lift = 120
  SpeedLimitZ = 90
  PreferredHeight = 80
  PreferredHeightDamping = 0.6
  Appearance = HOVER
  ZAxisBehavior = SURFACE_RELATIVE_HEIGHT
  AllowAirborneMotiveForce = Yes
  AirborneTargetingHeight = 30
End
Locomotor Feet
  Surfaces = GROUND
  Speed = 40
  Acceleration = 100
  Braking = 100
  TurnRate = 500
  Appearance = TWO_LEGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Object Ship
  KindOf = VEHICLE AIRCRAFT TRANSPORT HARVESTER
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    Slots = 4
    AllowInsideKindOf = INFANTRY
    ExitDelay = 100
  End
  Behavior = ChinookAIUpdate ModuleTag_04
    MaxBoxes = 4
    SupplyCenterActionDelay = 500
    SupplyWarehouseActionDelay = 500
    SupplyWarehouseScanDistance = 700
  End
  Locomotor = SET_NORMAL Rotor
  Locomotor = SET_TAXIING Rotor
End
Object Man
  KindOf = INFANTRY SELECTABLE
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Feet
End
Object Store
  KindOf = STRUCTURE IMMOBILE SUPPLY_SOURCE
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 500
  End
  Behavior = SupplyWarehouseDockUpdate ModuleTag_02
    NumberApproachPositions = -1
    StartingBoxes = 40
  End
  Behavior = SupplyWarehouseCreate ModuleTag_03
  End
End
Object Center
  KindOf = STRUCTURE IMMOBILE CASH_GENERATOR
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 500
  End
  Behavior = SupplyCenterDockUpdate ModuleTag_02
    NumberApproachPositions = -1
  End
  Behavior = SupplyCenterCreate ModuleTag_03
  End
  Behavior = SupplyCenterProductionExitUpdate ModuleTag_04
    UnitCreatePoint = X:0 Y:0 Z:0
    NaturalRallyPoint = X:60 Y:0 Z:0
  End
End
";

struct Field {
    w: World,
    steps: i32,
}
fn field((order, steps, threads): (Order, u32, usize)) -> Field {
    let mut rules = Rules::default();
    (rules.TheGlobalData.m_gravity, rules.TheGlobalData.m_baseValuePerSupplyBox) = (-0.07, 100);
    INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let mut w = logic::begin(order, 7, Arc::new(rules.finish(steps)), 3, Arc::new(Threads::new(threads)));
    let corner = |x: Real, z: Real| Coord3D { x, y: x, z };
    w.put(PartitionManager::new(Region3D { lo: corner(0.0, 0.0), hi: corner(2000.0, 1.0) }, 40.0, order == Order::Exact));
    let list = w.the_mut::<PlayerList>();
    list.setPlayerRelationship(1, 1, Relationship::ALLIES);
    list.setPlayerRelationship(0, 1, Relationship::NEUTRAL);
    list.setPlayerRelationship(1, 0, Relationship::NEUTRAL);
    Field { w, steps: steps as i32 }
}
impl Field {
    fn put(&mut self, name: &[u8], player: i32, x: Real, y: Real) -> Obj {
        let rules = self.w.rules::<Rules>();
        let kind = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name).unwrap());
        let team = self.w[self.w.the::<PlayerList>().getNthPlayer(player as u8)].m_defaultTeam;
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x, y, z: 0.0 });
            for module in w[it].m_behaviors.clone().iter().copied() {
                if let Some(onBuildComplete) = moduleClass(w, module).onBuildComplete {
                    onBuildComplete(w, module)
                }
            }
            it
        })
    }
    #[track_caller]
    fn until(&mut self, seconds: i32, what: &str, is: impl Fn(&World) -> bool) {
        for _ in 0..seconds * self.steps {
            if is(&self.w) {
                return;
            }
            logic::update(&mut self.w)
        }
        let all = self.w.all::<Object>().filter_map(|it| Some((*self.w[it].getPosition(), self.w[self.w[it].m_ai?].getCurrentStateID())));
        panic!("not in {seconds} seconds: {what}. {:?}", all.collect::<Vec<_>>())
    }
}
fn inside(w: &World, ship: Obj) -> usize {
    w[w[ship].m_contain.unwrap()].m_containList.len()
}
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;

/// They want to get in: it comes down to them, and up again when nobody is waited for. Where the player wants them it lets them out.
#[test]
fn it_lands_for_whoever_gets_in() {
    for game in GAMES {
        let mut f = field(game);
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        let men = [0.0, 20.0, 40.0].map(|y| f.put(b"Man", 1, 400.0, 300.0 + y));
        f.until(10, "up", |w| w[ship].getPosition().z > 70.0);
        f.w.now(ship, |w| AIGroup_groupEnter(w, &men, ship, PLAYER));
        f.until(15, "down", |w| w[ship].getPosition().z < 3.0);
        f.until(20, "all in", |w| inside(w, ship) == 3);
        f.until(10, "up with them", |w| w[ship].getPosition().z > 70.0);

        f.w.now(ship, |w| AIGroup_groupMoveToPosition(w, &[ship], &Coord3D { x: 900.0, y: 300.0, z: 0.0 }, false, PLAYER));
        f.until(20, "there", |w| w[ship].getPosition().x > 895.0);
        f.w.now(ship, |w| AIGroup_groupEvacuate(w, &[ship], PLAYER));
        f.until(10, "all out", |w| inside(w, ship) == 0);
        f.until(10, "up without them", |w| w[ship].getPosition().z > 70.0);
        for man in men {
            let at = f.w[man].getPosition();
            assert!(at.z < 1.0 && (at.x - 900.0).abs() < 60.0 && f.w[man].m_containedBy.is_none(), "{game:?}: {at:?}")
        }
    }
}

/// Made by a center it is told at the door to fetch supplies. It does so when it has come out, without another word, and for as long as there are some.
#[test]
fn it_fetches_supplies_when_it_has_come_out() {
    for game in GAMES {
        let mut f = field(game);
        let (center, _) = (f.put(b"Center", 1, 300.0, 300.0), f.put(b"Store", 0, 700.0, 300.0));
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        let player = f.w.the::<PlayerList>().getNthPlayer(1);
        f.w[player].m_money.m_money = 0;
        f.w.now(center, |w| {
            let exit = Object::getObjectExitInterface(w, center).unwrap();
            ExitInterface::exitObjectViaDoor(w, exit, ship, ExitDoorType::DOOR_1)
        });
        let truck: Idx<SupplyTruckAIUpdate> = f.w[ship].m_ai.unwrap().cast();
        f.until(40, "loaded", |w| w[truck].m_numberBoxes == 4);
        f.until(40, "sold", |w| w[player].m_money.m_money > 0);
        let once = f.w[player].m_money.m_money;
        f.until(60, "and again", |w| w[player].m_money.m_money > once);
        assert!(once <= 400 && once.is_multiple_of(100), "{game:?}: {once} for four boxes")
    }
}
