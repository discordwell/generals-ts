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

// Translated to TypeScript and changed: the constants of the engine's headers, written by tools/constants.ts. Do not edit by hand.

// Common/AcademyStats.h
export const MAX_ADVICE_TIPS = 1

// Common/BezierSegment.h
export const USUAL_TOLERANCE = 1

// Common/FileSystem.h
export const W3D_DIR_PATH = 'Art/W3D/'
export const TGA_DIR_PATH = 'Art/Textures/'
export const TERRAIN_TGA_DIR_PATH = 'Art/Terrain/'
export const MAP_PREVIEW_DIR_PATH = '%sMapPreviews/'
export const USER_W3D_DIR_PATH = '%sW3D/'
export const USER_TGA_DIR_PATH = '%sTextures/'
export const TEST_STRING = '***TESTING'
export const TEST_W3D_DIR_PATH = '../TestArt/'
export const TEST_TGA_DIR_PATH = '../TestArt/'

// Common/GameCommon.h
export const PLAYERMASK_ALL = 65535

// Common/GameEngine.h
export const DEFAULT_MAX_FPS = 45

// Common/GameLOD.h
export const MAX_LOD_PRESETS_PER_LEVEL = 32
export const MAX_BENCH_PROFILES = 16

// Common/GameType.h
export const DEFAULT_WORLD_WIDTH = 64
export const DEFAULT_WORLD_HEIGHT = 64
export const INVALID_ANGLE = -100

// Common/GlobalData.h
export const MAX_GLOBAL_LIGHTS = 3

// Common/MapObject.h
export const MAP_XY_FACTOR = 10
export const MAP_HEIGHT_SCALE = 0.625

// Common/ModelState.h
export const NUM_MODELCONDITION_DOOR_STATES = 4

// Common/Player.h
export const NUM_HOTKEY_SQUADS = 10
export const PLAYER_INDEX_INVALID = -1

// Common/PlayerTemplate.h
export const MAX_MP_STARTING_UNITS = 10

// Common/Team.h
export const TEAM_ID_INVALID = 0
export const TEAM_PROTOTYPE_ID_INVALID = 0

// GameClient/ChallengeGenerals.h
export const NUM_GENERALS = 12

// GameClient/ControlBarScheme.h
export const MAX_CONTROL_BAR_SCHEME_IMAGE_LAYERS = 6
export const CONTROL_BAR_SCHEME_FOREGROUND_IMAGE_LAYERS = 3

// GameClient/Drawable.h
export const DEF_ATTACK_FRAMES = 1
export const DEF_SUSTAIN_FRAMES = 1
export const DEF_DECAY_FRAMES = 4
export const SUSTAIN_INDEFINITELY = 4294967294
export const DRAWABLE_FRAMES_PER_FLASH = 15

// GameClient/Gadget.h
export const NO_CLOCK = 0
export const NORMAL_CLOCK = 1
export const INVERSE_CLOCK = 2

// GameClient/LanguageFilter.h
export const LANGUAGE_XOR_KEY = 21845

// GameClient/Mouse.h
export const MOUSE_MOVE_RELATIVE = 0
export const MOUSE_MOVE_ABSOLUTE = 1
export const MOUSE_WHEEL_DELTA = 120
export const MOUSE_NONE = 0
export const MOUSE_OK = 1
export const MOUSE_LOST = 255
export const MOUSE_EVENT_NONE = 0
export const MAX_2D_CURSOR_ANIM_FRAMES = 21
export const MAX_2D_CURSOR_DIRECTIONS = 8

// GameClient/ParticleSys.h
export const MAX_VOLUME_PARTICLE_DEPTH = 16
export const OPTIMUM_VOLUME_PARTICLE_DEPTH = 6

// GameClient/Shadow.h
export const MAX_SHADOW_LIGHTS = 1

// GameClient/View.h
export const DEFAULT_VIEW_WIDTH = 640
export const DEFAULT_VIEW_HEIGHT = 480
export const DEFAULT_VIEW_ORIGIN_X = 0
export const DEFAULT_VIEW_ORIGIN_Y = 0

// GameClient/WinInstanceData.h
export const WIN_STATE_HILITED = 2
export const WIN_STATE_SELECTED = 4

// GameLogic/AIPathfind.h
export const PATHFIND_CLOSE_ENOUGH = 1
export const LAYER_Z_CLOSE_ENOUGH_F = 10
export const PATHFIND_CELL_SIZE = 10
export const PATHFIND_CELL_SIZE_F = 10

// GameLogic/Damage.h
export const HUGE_DAMAGE_AMOUNT = 999999

// GameLogic/Module/AIUpdate.h
export const FAST_AS_POSSIBLE = 999999

// GameLogic/Module/AssaultTransportAIUpdate.h
export const MAX_TRANSPORT_SLOTS = 10

// GameLogic/Module/BattlePlanUpdate.h
export const ALL_PLANS = 1000000

// GameLogic/Module/DynamicShroudClearingRangeUpdate.h
export const GRID_FX_DECAL_COUNT = 30

// GameLogic/Module/FlightDeckBehavior.h
export const MAX_RUNWAYS = 2

// GameLogic/Module/MobMemberSlavedUpdate.h
export const MAX_SQUIRRELLINESS = 1
export const DEFAULT_MUST_CATCH_UP_RADIUS = 50
export const DEFAULT_NO_NEED_TO_CATCH_UP_RADIUS = 25

// GameLogic/Module/ObjectDefectionHelper.h
export const DEFECTION_DETECTION_TIME_MAX = 300

// GameLogic/Module/ParticleUplinkCannonUpdate.h
export const MAX_OUTER_NODES = 16

// GameLogic/Module/RiderChangeContain.h
export const MAX_RIDERS = 8

// GameLogic/Module/SlavedUpdate.h
export const SLAVED_UPDATE_RATE = 7

// GameLogic/Module/SpawnBehavior.h
export const SPAWN_UPDATE_RATE = 15

// GameLogic/Module/SpecialAbilityUpdate.h
export const SPECIAL_ABILITY_HUGE_DISTANCE = 10000000

// GameLogic/Module/StealthUpdate.h
export const INVALID_OPACITY = -1

// GameLogic/PartitionManager.h
export const HUGE_DIST = 1000000
export const RANDOM_START_ANGLE = Math.fround(-99999.9)

// GameLogic/Scripts.h
export const THIS_TEAM = '<This Team>'
export const THIS_OBJECT = '<This Object>'
export const THIS_PLAYER = '<This Player>'
export const LOCAL_PLAYER = '<Local Player>'
export const THE_PLAYER = 'ThePlayer'
export const TEAM_THE_PLAYER = 'teamThePlayer'
export const THIS_PLAYER_ENEMY = '<This Player\'s Enemy>'
export const WATER_GRID = 'Water Grid'
export const SKIRMISH_CENTER = 'Center'
export const SKIRMISH_FLANK = 'Flank'
export const SKIRMISH_BACKDOOR = 'Backdoor'
export const MY_INNER_PERIMETER = '[Skirmish]MyInnerPerimeter'
export const MY_OUTER_PERIMETER = '[Skirmish]MyOuterPerimeter'
export const ENEMY_OUTER_PERIMETER = '[Skirmish]EnemyOuterPerimeter'
export const COMBAT_ZONE = 'CombatZone'
export const ENEMY_INNER_PERIMETER = '[Skirmish]EnemyInnerPerimeter'
export const INNER_PERIMETER = 'InnerPerimeter'
export const OUTER_PERIMETER = 'OuterPerimeter'

// GameLogic/TurretAI.h
export const DEFAULT_TURN_RATE = Math.fround(0.01)
export const DEFAULT_PITCH_RATE = Math.fround(0.01)

// GameLogic/Weapon.h
export const NO_MAX_SHOTS_LIMIT = 2147483647

// GameNetwork/NetworkDefs.h
export const MAX_SLOTS = 8
export const MAX_PACKET_SIZE = 476
