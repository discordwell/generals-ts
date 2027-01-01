/**
 * What an engine is asked and what it answers, as plain text, so that every engine can: the one in TypeScript (typescript.ts), and the one in Rust as a program that reads the one and writes the other.
 *
 * A scene is flat and empty ground, `scene NAME WIDTH FACTION FACTION SEED` with the names of the two sides in PlayerTemplate.ini, with a line for each thing that happens to it, in the order of their seconds, and `end SECOND`. Places are units of the world from the lower left corner, angles are radians.
 * Numbers of things are the scene's own.
 *
 *   0 put 5 KIND PLAYER X Y ANGLE [Z] a finished thing, with all that happens when it is finished, Z above the ground. PLAYER is 1 or 2, enemies, or 0 for nobody
 *   0 rank 5 2                        its rank, 0 to 3
 *   0 health 5 10000                  the most it can have, and it has that
 *   0 hurt 5 0.5                      it has this part of the most
 *   0 still 5                         it does nothing, for ever (DISABLED_PARALYZED)
 *   0 give 5 UPGRADE                  an upgrade of its own, complete
 *   0 salvage 5 1                     it has taken so many crates of scrap, 0 to 2
 *   3 take 7 KIND 5                   what 5 has made of this kind and nobody has named yet is 7 from here on
 *   0 upgrade 1 UPGRADE               one of the player, complete
 *   0 science 1 SCIENCE
 *   0 money 1 5000                    he has so much
 *   0 energy 1 100                    so much more power than his buildings make
 *   0 ready 5                         its special powers need no more waiting
 *   0 dark 1                          the player sees only what his things see, and not the whole map as else
 *   0 chance                          from here on each step in which a random number was drawn says so
 *   0 watch 5                         from here on its place is told in each step
 *   0 follow 5                        and that of whatever it makes
 *   0 mind 5                          from here on what its AI is at, and that of whatever it makes
 *   0 bonus 5 NAME                    a condition of WeaponBonusConditionType
 *   1 kill 5                          it dies
 *   0 remove 5                        it is gone, without dying
 *   0 clear                           so is all that the engine has put there by itself, as the command centers with which a game begins
 *
 * and orders, as a player gives them, to one or to several together, 5+6+7:
 *
 *   1 attack 5 6 | force 5 6 | ground 5 X Y | move 5 X Y | march 5 X Y (attacks on the way) | disarm 5 X Y (clears mines there) | guard 5 X Y | stop 5 | weapon 5 SLOT
 *   1 then 5 X Y (behind the way that it has) | scatter 5 | form 5 (a formation, or none any more)
 *   1 build 5 KIND X Y ANGLE | make 5 KIND | research 5 UPGRADE | sell 5 | repair 5 6 (who repairs whom) | mend 5 6 (goes there to be repaired) | heal 5 6 | dock 5 6
 *   1 enter 5 6 | leave 6 (all go out) | out 5 6 (only he leaves) | fire 5 SLOT [6 | X Y] (the button of a weapon) | drop 5 6, drop 5 X Y (down the ropes, into a building or to the ground) | power 5 POWER [6 | X Y [OPTION] | option OPTION] | overcharge 5 | gather 5 X Y | hackmoney 5 | capture 5 6
 *
 * The answer stands behind a line `scene NAME SEED`, up to a line `end`, so that many can be asked at once. Behind all of them an engine may say `missing WORDS` for what it knows that it lacks, and of a scene in which it stops, `T stopped WORDS`.
 * It has a line for each thing that happens, its second first. In a step that begins at second T orders of T are carried out, and all that comes of the step is said with T.
 *
 *   T shot 5 WEAPON SLOT X Y Z        it fires at this place
 *   T born 12 KIND PLAYER X Y Z 5     there is something new, made by 5, or 0. Its number is the engine's
 *   T dead 5 | gone 5                 it dies; it is taken out of the world
 *   T taken 7 1000012                 7 is the one who had this number
 *   T whole 5 480                     with this health it begins: nobody has done anything to it
 *   T health 5 480                    its health is another one than in the step before
 *   T subdued 5 100                   so much harm that only disables
 *   T state 5 STEALTHED DISABLED_EMP  all that it is now, by the names of ObjectStatusTypes, DisabledType and, with BONUS_ before them, WeaponBonusConditionType, when that has changed
 *   T place 5 X Y Z ANGLE             T turret 5 ANGLE PITCH            T ammo 5 SLOT COUNT, when it has changed
 *   T has 1 UPGRADE                   the player has this upgrade now, or the thing: has 5 UPGRADE
 *   T seen 5 yes | no                 in the dark: whether player 1 sees this thing of player 2
 *   T mind 5 0                        its AI is in this state now, a number of AIStateType
 *   T chance 123456                   the state of the random numbers behind this step, its first word, when it has changed
 *   T rank 5 1 | owner 5 2 | in 5 6 (0 for nobody) | built 5 0.5 | money 1 5000 | energy 1 MADE USED | power 5 POWER ready | waiting
 */
export type Word = string | number
export type Line = [second: number, verb: string, ...words: Word[]]
export interface Scene { name: string; width: number; factions: readonly [string, string]; seed: number; end: number; lines: Line[] }

const words = (text: string): Word[] => text.split(' ').map(word => (word !== '' && !Number.isNaN(Number(word)) ? Number(word) : word))
export const writeScene = ({ name, width, factions, seed, end, lines }: Scene): string => [`scene ${name} ${width} ${factions.join(' ')} ${seed}`, ...lines.map(line => line.join(' ')), `end ${end}`, ''].join('\n')
/** Who gets an order: 5, or 5+6+7. */
export const several = (who: Word): number[] => String(who).split('+').map(Number)
export const readLine = (text: string): Line => words(text) as Line
/** One or several, one after the other. */
export function readScenes(text: string): Scene[] {
  const scenes: Scene[] = []
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const [first, ...rest] = words(line)
    if (first === 'scene') {
      const [name, width, one, two, seed] = rest as [Word, number, string, string, number]
      scenes.push({ name: String(name), width, factions: [one, two], seed, end: 0, lines: [] })
    } else if (first === 'end') scenes.at(-1)!.end = rest[0] as number
    else scenes.at(-1)!.lines.push([first, ...rest] as unknown as Line)
  }
  return scenes
}
