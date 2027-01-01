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
- **`strap`, `strap2`, `strap3`** are the quarters of a carrying strap, from behind to ahead. They hang on `load`, and the strap's ends on `load` itself. At rest the strap lies close below what it carries: so it is right from far away too, where they do not move.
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
| China's tank hunter | `tankhunter.py` | `nimsst_skn.glb` | a round steel helmet, a launcher with a pointed rocket, the points of more rockets above his back, trousers in the army's colour |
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
- **`china.py`**: what all men of China wear alike: its greens, the tunic, bands, cloth round the lower legs, straps, faces. Change it there and all of them change.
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
  once, and there is one of each for every way to carry: `tube` (on the right shoulder, the sight at its side), `rpg` (on the shoulder, both grips below it), `rifle` (shoots in bursts), `bayonet` (the same rifle with one heavy shot a second, out of a lunge), `long` (a hunter's rifle, low over bent knees, with a bolt), `commando` (a heavy rifle fired from below the arm), `hip` (a heavy gun fired from the hip), `pistol`, `case`, `bare`; and for who does more with the same hands `thrower`, `bomber`, `worker`, `stinger`, `burning` and `gas`.
- **`moves_tube.py`** has the movements of `tube`, whose man does most of his own: what the shot does to him, and how he uses strap and handle. `moves.py` takes them in among the others (`SETS`).
- **`write.py OUT.glb`** writes all of them into one file, **`check.py`** measures them: feet that slide while they stand, a hand that is not where the weapon is, limbs in one another, joints that bend too far or the wrong way, jerks, a round that does not
  close. Whether it looks like a man only an eye can say.
- **`clash.py NAME`** says in words, the worst first, what goes through what on this man in all movements of his way to carry (the sight in his body, a leg out of the skirt, a hand in the ground), with second and depth, and what `check.py` finds too: `python3 tools/models/men/clash.py defender --look FOLDER` also draws each from the side on which one sees it. It takes 5 to 30 seconds of one processor.

Both need Python with numpy, which Blender brings along: `blender -b --factory-startup -P tools/models/men/write.py -- OUT.glb`.

**The file**, `models/men/movements.glb`, is glTF 2.0: the skeleton, and each movement as an animation. Its name is the way to carry something and what he does: `tube/run`, `rifle/hang`. Turns are against the parent, places lie on it, and what a movement does not name lies as at rest in the
man's own file. `load` and `other` also have a size: 0 is not there. What hangs on `other` is seen only in movements that name it. In the `extras` of an animation: `seconds`; `round`, if its end goes over into its beginning; of walking and running `way`, how
far one round carries him, so that his feet do not slide at any speed, and `steps`, when the left and the right foot come down.

### How large

One looks at them from far above, where a man is 70 points high. So they act large: **one must see from there what he has just done.** That is what each movement is judged by, and not whether a man would do it so.

- **A shot is there at once.** Its largest step lies in the first picture, with no easing into it (`snap`). Then it goes through him: shoulder, chest, head, hips, the knee behind. What is thrown goes straight back along the barrel, and his head goes down onto the stock (`level`, `shot`).
  If chest and barrel twist to the side, or the head tips back, it looks as if he had been hit. In a burst each shot begins `fire` anew, and the body stays back between them.
- **Each has his own kick:** a jerk for a rifle, the trunk thrown back for a heavy one, a shaking gun at the hip, and a launcher that throws its man a step back.
- **Who dies is thrown, and his weapon with him:** he loses his feet, strikes the ground, bounces, and his limbs come to rest after him, far from each other. So one knows from above that he is dead and not lying down to shoot.
- **Who runs leans into it,** his shoulders turn against his hips and his heels fly up. His hips stay as high as those of who stands: the leg that pushes him off is nearly straight, then he is in the air for a moment. With bent knees he would look from above as if he sat.

To see whether that is so, make eight pictures of a movement from the usual camera and ask somebody who does not know it what the man does.

### What he carries he uses

The missile defender's tube has a strap and a handle, and one sees what they are for:

- **While he runs, walks or hangs below the parachute** the strap lies over his right shoulder and bears the tube across before him, his right hand holds it by the handle, his left steadies it from below. The sight is above it and ahead of him, never in his body.
- **Before he aims** (`take_aim`) the strap slips off the shoulder and hangs from the tube. When he shoots it whips.
- **In the quiet** he lets the tube down into the strap and rolls his shoulder (`shift_weight`), or sets it upright and leans on it (`look_about`), and lifts it again by the handle.
- **A new tube** (`load`) he takes by its handle; the empty one drops into its strap, and by that he throws it behind him.

What the strap does is worked out while the movement is written (`strap` of `moves_tube.py`): a cord with weight, drawn along by the tube, stopped by him and by the ground, held by his shoulder or his hand. In the game it is three bones more in a movement that lies on the card,
and costs nothing for each man.

### Their names

| | |
|---|---|
| `stand`, `look_about`, `shift_weight`, `helmet` | waiting; all begin and end in the same pose, so each may follow each |
| `walk`, `run` | rounds of two steps |
| `aim`, `fire` | `aim` is a round. The shot leaves in the first picture of `fire`, which ends in `aim` and begins anew with each shot |
| `brace`, `fire_on`, `fire_on_2`, `fire_on_3`, `recover` | only for those whose shot throws them off their feet (`tube`, `rpg`). There `fire` ends a step back, braced; `brace` is the round in which he aims on from there; `fire_on` is each further shot, from braced to braced, in three kinds that take turns; `recover` is the step ahead again, a breath, and `aim` |
| `raise`, `lower`, `take_aim` | from `stand` to `aim` and back, one foot set after the other; and out of the run into `aim`. No shot waits for them |
| `load` | in the quiet: a new tube, another magazine. From `stand` to `stand` |
| `reload` | in the fight, for those whose weapon has a pause in which there is time for it: `stinger`, `pistol`. From `aim` to `aim`. That of the `stinger` begins with the blow of the shot, since his pause begins in the same picture |
| `hurt`, `wounded`, `limp` | a blow that does not fell him; waiting and going with a bad wound |
| `die_back`, `die_front`, `die_spin`, `die_poison`, `burning` | shot from ahead, from behind, in the shoulder; by gas; `burning` is a round of a mad run |
| `blown_up`, `flail`, `crash` | thrown into the air, a round up there, head over heels, and down again: he strikes the ground, is thrown up once more and lies on his back |
| `free_fall`, `chute_opens`, `hang`, `touch_down` | with the parachute, one after the other |
| `cheer`, `give_up` | a leap with fist and weapon in the air and two thrusts more; on both knees |
| `unpack`, `pack`, `raise_flag` | what the game calls so, whatever it is: the flag of a rifleman (`rifle`), the charge of a `commando`, the case that a hacker opens (`case`) |
| `ready`, `strike`; `ready_b`, `strike_b` | a weapon that is no gun: the arm goes back, and it strikes in the first pictures. `b` for a second weapon. A `thrower` throws, a `bomber` lifts the trigger, a `commando` stabs |
| `busy` | he fires, in the game's words, and it is no shot: at the keys of the `case` |
| `climb`, `slide_down` | up a wall, down a rope |
| `hammer`, `carry`, `hold` | a `worker`; his `aim` is to go over the ground for mines |
