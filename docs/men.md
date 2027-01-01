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

## Who is there

| Man | Program in `tools/models/men/` | File in `models/` | Known by |
|---|---|---|---|
| American missile defender | `defender.py` | `nithnt_skn.glb` | the launcher on his shoulder with its sight and round caps, pads on his knees |
| American ranger | `ranger.py` | `airngr_skn.glb` | the plate before his chest, bare lower arms, a short rifle |
| China's Red Guard | `redguard.py` | `nicnsc_skn.glb` | the soft cap, the bayonet, the blanket across his pack |
| The GLA's rebel | `rebel.py` | `uirgrd_skn.glb` | cloth round head and neck, a waistcoat, a belt of cartridges |

America is tidy and full of gear, China wears a uniform with caps and tunics, with the GLA nothing matches. Whoever has no model of ours yet is the game's own.

## How one is made

    blender -b --factory-startup -P tools/models/men/make.py -- defender OUT.glb --look FOLDER

writes the file and takes pictures of him. It takes half a minute and gives the same bytes each time on one machine. Without Blender the same program runs with any Python that has numpy (`python3 tools/models/men/make.py defender OUT.glb --look FOLDER`): then
it needs some seconds and lacks the shade that Blender traces. So shapes and colours are tried that way, with `--shade FILE.npz` keeping the shade from the last time. `--moves movements.glb` shows him in our movements, `--grey` without paint, `--close` head, hands
and feet.

    python3 tools/models/men/lineup.py OUT.png defender ranger redguard rebel

paints several of them at the size of the game, plain grey and in an army's colour, standing, aiming and running, and says how much of each is the army's. Who has not made them should know each one in grey.

- **`kit.py`**: every part of him is a net, rows by columns of points. The net itself is the mesh. A smooth surface through the same points, read once for each point of the picture, carries folds, seams and paint. So mesh and picture fit by construction.
- **`body.py`**: trunk, sleeves, trousers, boots, hands, head, helmet, pouches, pack: functions with numbers to turn. `Man(cloth=..., vest=...)` takes his colours.
- **`weapons.py`**: what he holds, in the space of the bone `weapon`, and where hands, eye and load belong on it.
- **`stage.py`**: how he stands for a picture, and the pictures.
- **`defender.py`** and its like: one man each, a list of calls. `REPLACES` names the game's models in whose place he stands, `CARRIES` the movements that are his, `WITHOUT` a part of the game's model that is not to be seen any more.

What a man must have:

- **Something that is his alone in the outline,** to be known by from above at 70 points high, and what people have known him by for twenty years.
- **As much of the army's colour as the game's has,** on large calm fields that one sees from above (`team=True` in the paint: light grey, onto which the colour is multiplied).
- **Soft, not harsh:** form comes from shape and soft shade. No black lines, no scratches, no shine but on lenses, no grain that flickers when he walks.
- **Differences between men of one kind:** what is made while `man.only` is `'a:1'` is one choice of the letter a, `'a:2'` the next. Of each letter one is shown, by the number of the thing, in the picture alone. Outline and size stay the same.
- **Some 6,500 triangles at most** with one choice of each. From farther away the game takes fewer by itself.

## How they move

All movements are ours, made by programs out of poses, arcs and numbers. Nothing of them is recorded from a person, and nothing is taken out of the game's.

- **`tools/models/men/rig.py`** is a man who can be posed. Hips, back, head and feet are channels over time; a hand or a weapon is told what it holds on to, and where (`Hold`), and elbows, shoulders, knees, the twist of the lower arm and the fingers
  follow. An elbow finds by itself the place where the wrist is bent least. Hips never stand higher than the legs reach, and who falls comes to lie on the ground and not in it.
- **`moves.py`** has the movements, each a function with numbers to turn. **`CARRY`** says for each way to carry something how one stands with it, aims, runs, and where both hands are. So falling, dying, hanging below a parachute or looking about are written
  once, and there is one of each for every way to carry: `tube` (on the right shoulder, the sight at its side), `rpg` (on the shoulder, both grips below it), `rifle`, `long`, `hip` (a heavy gun fired from the hip), `pistol`, `case`, `bare`; and for who does more with the same hands `commando`, `thrower`, `bomber`, `worker`, `stinger`, `burning` and `gas`.
- **`write.py OUT.glb`** writes all of them into one file, **`check.py`** measures them: feet that slide while they stand, a hand that is not where the weapon is, limbs in one another, joints that bend too far or the wrong way, jerks, a round that does not
  close. Whether it looks like a man only an eye can say.

Both need Python with numpy, which Blender brings along: `blender -b --factory-startup -P tools/models/men/write.py -- OUT.glb`.

**The file**, `models/men/movements.glb`, is glTF 2.0: the skeleton, and each movement as an animation. Its name is the way to carry something and what he does: `tube/run`, `rifle/hang`. Turns are against the parent, places lie on it, and what a movement does not name lies as at rest in the
man's own file. `load` and `other` also have a size: 0 is not there. What hangs on `other` is seen only in movements that name it. In the `extras` of an animation: `seconds`; `round`, if its end goes over into its beginning; of walking and running `way`, how
far one round carries him, so that his feet do not slide at any speed, and `steps`, when the left and the right foot come down.

| | |
|---|---|
| `stand`, `look_about`, `shift_weight`, `helmet` | waiting; all begin and end in the same pose, so each may follow each |
| `walk`, `run` | rounds of two steps |
| `aim`, `fire` | `aim` is a round. The shot leaves in the first picture of `fire`, which ends in `aim` and begins anew with each shot |
| `load` | in the quiet: a new tube, another magazine. From `stand` to `stand` |
| `reload` | in the fight, for those whose weapon has a pause in which there is time for it: `stinger`, `pistol`. From `aim` to `aim` |
| `hurt`, `wounded`, `limp` | a blow that does not fell him; waiting and going with a bad wound |
| `die_back`, `die_front`, `die_spin`, `die_poison`, `burning` | shot, the last of them by gas; `burning` is a round of a mad run |
| `blown_up`, `flail`, `crash` | thrown into the air, a round up there, and down again |
| `free_fall`, `chute_opens`, `hang`, `touch_down` | with the parachute, one after the other |
| `cheer`, `give_up` | |
| `unpack`, `pack`, `raise_flag` | what the game calls so, whatever it is: the flag of a rifleman (`rifle`), the charge of a `commando`, the case that a hacker opens (`case`) |
| `ready`, `strike`; `ready_b`, `strike_b` | a weapon that is no gun: the arm goes back, and it strikes in the first pictures. `b` for a second weapon. A `thrower` throws, a `bomber` lifts the trigger, a `commando` stabs |
| `busy` | he fires, in the game's words, and it is no shot: at the keys of the `case` |
| `climb`, `slide_down` | up a wall, down a rope |
| `hammer`, `carry`, `hold` | a `worker`; his `aim` is to go over the ground for mines |
