# Soldiers of our own

With "Graphics: Upscaled" soldiers are to be models that we have made ourselves. Each is made by a program, out of numbers, in Blender: nobody draws by hand, and the same program gives the same file each time. Everything that makes them lies in
`tools/models/men/`, what comes out of it in `models/`. Nothing of the game's goes into them. How a file gets into the picture says [own-models.md](own-models.md).

## One skeleton for all men

`tools/models/men/skeleton.json`. The game has a skeleton for nearly each kind of soldier, some without elbows and knees. Ours all have this one, so a movement is made once and every man can do it.

- **Where he stands:** X is ahead, Y to his left, Z up, one unit is one of the game's. At rest he stands upright at 0, arms straight out to the sides, palms down, thumbs and toes ahead. Places in the file are those at rest, in the model, and not from bone to
  bone.
- **How bones are turned:** at rest not at all, each has the axes of the model. So a turn of a bone in a movement can be read: the left knee bends about +Y, whoever it is. Only what he holds is turned (`turn`: x, y, z, w).
- **The first 26 bones carry him.** Those marked `near` come behind them: toes, fingers, and the middle of the lower arm. From far away nobody sees them move, and what hangs on them goes with their parent.
- **Hands** have a thumb, an index finger for the trigger, and the three others as one.
- **`twist_l` and `twist_r`** turn about the lower arm half as far as the hand does, so that the sleeve does not wring like a cloth. Nobody sets them by hand: whoever makes movements lets his program do it.
- **`weapon` lies in the closed right hand** and moves with it as long as a movement says nothing else. Its X points where the barrel does, its Z to the weapon's upper side, and it begins in the middle of the grip. **`load`** is what comes off it: a
  magazine, a tube, a rocket. **`muzzle`** lies at the end of the barrel: there shots start and flashes stand. **`other`** is the same for the left hand: a new magazine, a knife, a charge. It lies along the thumb's side in the same way.
- **A man may have more bones** (a scarf, a hose), and may have `muzzle`, `load`, `pack` and `bag` at another place, as his weapon and his things want it. All others lie where they lie here. **A movement that does not name a bone leaves it where the man's
  own file has it, on its parent.** So one movement fits a short barrel and a long one.
- **Larger and smaller men** have all places times one number.

### How it lies to the game's

Both stand at rest in the same way: upright, arms out, looking along X. So each bone of ours has its counterpart by what it is, and a movement of the game's can be carried over to our skeleton while the player's files are there: a bone of ours turns from rest as
its counterpart does, and the hips move as the game's do, by the ratio of their heights. That is how we compare our men with the game's, and how a man can move who has no movement of his own yet. Where the game's skeleton has no elbow or knee, two
bones of ours find their way from the shoulder to the hand and from the hip to the foot.

Parts that stay the game's, such as the flash at the muzzle, hang on `muzzle`.
