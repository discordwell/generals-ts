// Finds one of the 446 sentences by words, and shows first what missions are mostly made of.

import { type Kind, THEN, WHEN } from './blanks.ts'

/** What one needs again and again, the most useful first */
const OFTEN: ReadonlyMap<ReadonlyMap<string, Kind>, readonly string[]> = new Map([
  [WHEN, ['SKIRMISH_PLAYER_HAS_UNITS_IN_AREA', 'TIMER_EXPIRED', 'NAMED_ENTERED_AREA', 'TEAM_DESTROYED', 'NAMED_DESTROYED', 'PLAYER_ALL_DESTROYED', 'FLAG', 'COUNTER', 'PLAYER_HAS_OBJECT_COMPARISON', 'PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA', 'UNIT_HEALTH',
    'NAMED_OWNED_BY_PLAYER', 'BUILDING_ENTERED_BY_PLAYER', 'BUILT_BY_PLAYER', 'TEAM_INSIDE_AREA_PARTIALLY', 'TEAM_ATTACKED_BY_PLAYER', 'NAMED_ATTACKED_BY_PLAYER', 'NAMED_DISCOVERED', 'HAS_FINISHED_SPEECH', 'CONDITION_TRUE']],
  [THEN, ['DISPLAY_TEXT', 'SPEECH_PLAY', 'TEAM_ATTACK_AREA', 'TEAM_HUNT', 'MOVE_TEAM_TO', 'TEAM_FOLLOW_WAYPOINTS', 'TEAM_GUARD_AREA', 'TEAM_SET_ATTITUDE', 'CREATE_REINFORCEMENT_TEAM', 'CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT', 'CREATE_NAMED_ON_TEAM_AT_WAYPOINT', 'SET_MILLISECOND_TIMER',
    'DISPLAY_COUNTDOWN_TIMER', 'HIDE_COUNTDOWN_TIMER', 'SET_RANDOM_MSEC_TIMER', 'SET_FLAG', 'SET_COUNTER', 'INCREMENT_COUNTER', 'DECREMENT_COUNTER', 'DISPLAY_COUNTER', 'VICTORY', 'DEFEAT', 'ENABLE_SCRIPT', 'DISABLE_SCRIPT', 'CALL_SUBROUTINE', 'PLAYER_GIVE_MONEY', 'PLAYER_SET_MONEY', 'RADAR_CREATE_EVENT',
    'MAP_REVEAL_AT_WAYPOINT', 'MAP_REVEAL_PERMANENTLY_AT_WAYPOINT', 'TEAM_TRANSFER_TO_PLAYER', 'NAMED_TRANSFER_OWNERSHIP_PLAYER', 'PLAYER_RELATES_PLAYER', 'TEAM_DELETE', 'NAMED_DELETE', 'NAMED_KILL', 'MOVE_NAMED_UNIT_TO', 'TEAM_STOP', 'TEAM_GARRISON_SPECIFIC_BUILDING', 'NAMED_FIRE_SPECIAL_POWER_AT_WAYPOINT',
    'MUSIC_SET_TRACK', 'PLAY_SOUND_EFFECT', 'MOVE_CAMERA_TO', 'SETUP_CAMERA', 'CAMERA_LETTERBOX_BEGIN', 'CAMERA_LETTERBOX_END', 'PLAYER_GRANT_SCIENCE', 'SCREEN_SHAKE']],
])
/** Words that people look for, and the original's for the same */
const ALSO: readonly (readonly [theirs: RegExp, ours: string])[] = [
  [/\bunit\b/, 'building thing'],  [/team/, 'group crowd'], [/trigger area|area/, 'place region'], [/waypoint/, 'way point'], [/victor|win\b/, 'won win'], [/defeat/, 'lost lose'], [/timer|countdown/, 'clock time'], [/string|text|caption/, 'say read talk write message'], [/speech|dialog/, 'say talk voice'],
  [/reinforcement|spawn/, 'help arrive come wave new'], [/hunt|attack/, 'fight'], [/money|credits/, 'cash dollars'], [/destroyed|kill|lethal/, 'dead die gone'], [/reveal|shroud/, 'fog see'], [/camera/, 'look film'], [/flag/, 'mark done'], [/garrison/, 'house building'], [/guard/, 'hold defend'],
]
const wordsOf = ({ name, menu, pieces }: Kind): string => {
  const own = [...menu, ...pieces.map(piece => typeof piece === 'string' ? piece : piece.kind.replaceAll('_', ' ')), name.replaceAll('_', ' ')].join(' ').toLowerCase()
  return `${own} ${ALSO.filter(([theirs]) => theirs.test(own)).map(([, ours]) => ours).join(' ')}`
}
/** What nobody needs who makes a mission: for EA's own programs only */
const isInner = ({ menu }: Kind): boolean => /^\{/.test(menu[0]!)
const known = new Map([WHEN, THEN].map(all => [all, [...all.values()].filter(kind => !isInner(kind)).map(kind => ({ kind, words: wordsOf(kind), rank: (OFTEN.get(all)!.indexOf(kind.name) + 1 || 1000) }))]))

/** From these numbers on a sentence came with Zero Hour (Scripts.h of both games). */
const OF_ZERO_HOUR = new Map([[WHEN, 108], [THEN, 330]])

/** Without a wish the ones that one needs most. Each word has to be there, or the beginning of one. */
export function find(all: ReadonlyMap<string, Kind>, wish: string, isGenerals = false): Kind[] {
  const words = wish.toLowerCase().split(/\s+/).filter(word => word !== ''), list = known.get(all)!.filter(({ kind }) => !isGenerals || kind.number < OF_ZERO_HOUR.get(all)!)
  return list.filter(one => words.length === 0 ? one.rank < 1000 : words.every(word => one.words.includes(word))).sort((a, b) => a.rank - b.rank || a.kind.menu.join().localeCompare(b.kind.menu.join())).map(({ kind }) => kind)
}
