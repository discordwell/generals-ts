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

Parts that stay the game's, such as the flash at the muzzle, hang on `muzzle`, and are seen when the game shows them: not while its own movement does not, or has laid them below the ground or far away, as it does with the flash of a weapon that somebody has put away (`Model::away`).

## Who is there

| Man | Program in `tools/models/men/` | File in `models/` | Known by |
|---|---|---|---|
| American missile defender | `defender.py` | `nithnt_skn.glb` | a long thin tube with a red tip, a small sight beside it, pads on his knees |
| American ranger | `ranger.py` | `airngr_skn.glb` | a vest that is one calm field of the army's colour before and behind, a grey helmet, bare lower arms, a short rifle |
| China's Red Guard | `redguard.py` | `nicnsc_skn.glb` | the soft cap, the blanket from shoulder to shoulder across his pack, shoulders and neckcloth in the army's colour, a bright green tunic with black sleeves, a long pale rifle with a long bayonet |
| China's tank hunter | `tankhunter.py` | `nimsst_skn.glb` | a round steel helmet, a launcher longer than he is with a pointed red rocket, the points of more rockets above his back, trousers in the army's colour |
| The GLA's rebel | `rebel.py` | `uirgrd_skn.glb` | all in black, cloth in the army's colour round head and neck and over his whole back, two broad yellow straps, yellow shins, a long pale gun |
| Colonel Burton | `burton.py` | `aihero_skn.glb` | bare strong arms, cropped hair, an open waistcoat, a heavy rifle with a drum |
| American pathfinder | `pathfinder.py` | `aipfdr_skn.glb` | a suit of rags from hood to calves, a very long rifle with cloth in the army's colour round it |
| American pilot | `pilot.py` | `airplt_skn.glb` | a white flying helmet with a dark visor, the pack of his parachute |
| American who cleans poison away | `biotech.py` | `aitech_skn.glb` | an orange suit with a hood and a pane, a tank, a hose to a long silver lance |
| American officer | `usofficer.py` | `aiofcr_skn.glb` | a white cap, a dark blue tunic, white belt and gloves |
| Man of the CIA | `ciaman.py` | `aiciaoff_skn.glb` | a dark blue jacket, sunglasses, a pistol held low |
| American secret service | `secretservice.py` | `aissrv_skn.glb` | a broad man in black with a large flat case in the army's colour |
| China's ambassador | `ambassador.py` | `niambsdr_skn.glb` | a bald crown, a broad red tie, empty hands |
| China's Minigunner | `minigunner.py` | `nicnsci_skn.glb` | six pale barrels, upright at his shoulder while he waits, a round drum on his back |
| China's hacker | `hacker.py` | `nihckr_skn.glb` | a bright green cap, a large pack with a tall aerial, a green case |
| China's officer | `chinaofficer.py` | `niofcr_skn.glb` | a high cap with a flat, wide top and a black visor, its band in the army's colour; a green coat down to his high boots; he stands straight, a hand behind his back |
| China's secret police | `secretpolice.py` | `nihacker.glb` | the hacker, with a lamp at the tip of his aerial, the skirt of his jacket and a stripe down each trouser leg in the army's colour; now and then he holds his case far out before him, as he did all the time in 2003 |
| Black Lotus | `blacklotus.py` | `nihero_skn.glb` | a slim woman with black hair cut to the chin, a large dark case |
| The GLA's tunnel defender | `tunneldefender.py` | `uitunf_skn.glb` | a pale head cloth, yellow with large dark spots, dark trousers, mantle, sleeves, shins and pack in the army's colour, a thick green launcher with a red rocket |
| The same with poison | `toxintunneldefender.py` | `uitunftox_skn.glb` | a fat barrel in the army's colour on his back |
| The GLA's Stinger soldier | `stinger.py` | `uismsd_skn.glb` | a long grey square box with two dark mouths on his shoulder |
| Jarmen Kell | `jarmenkell.py` | `uihero_skn.glb` | a turban with a round crown, a cloak, the longest rifle of all |
| The GLA's terrorist | `terrorist.py` | `uitrst_skn.glb` | a red block before his chest, a tall pack with a yellow and black top |
| The GLA's rebel with poison | `toxinrebel.py` | `uirgrdtox_skn.glb` | a mask with two pale panes, yellow straps and shins, two canisters in the army's colour, a yellow bottle below his gun |
| The GLA's hijacker | `hijacker.py` | `uihjck_skn.glb` | a flat cap, a shawl over a long pale coat, a satchel with a long iron |
| The GLA's saboteur | `saboteur.py` | `uisabotr_skn.glb` | a black hood with goggles on the brow, rope across his chest, a yellow pack |
| The GLA's worker | `worker.py` | `uiwrkr_skn.glb` | bare arms and feet, a cloth down his neck, a hammer as long as he is, a large crate |
| The GLA's angry mob: a man with a pistol | `mob1.py` | `uimob01_skn.glb` | a long shirt down to the knee, a cloth in the army's colour round waist and arms |
| The woman of the mob | `mob2.py` | `uimob02_skn.glb` | a blouse, a long skirt in folds with a broad band in the army's colour; stone or bottle |
| Another man with a pistol | `mob3.py` | `uimob03_skn.glb` | an open shirt with short sleeves that end in the army's colour and whose fronts fly, something in that colour on his head; he shouts |
| The stout one | `mob4.py` | `uimob04_skn.glb` | a belly wider than his shoulders, bare arms, something in the army's colour on his head; stone, half a brick or his shoe |
| The boy | `mob5.py` | `uimob05_skn.glb` | smaller and slight, knotted cloth in the army's colour over mouth and nose, trousers too wide for him |
| A townsman in America | `townsman1.py` | `ciaman01_skn.glb` | dark fair hair down to his shoulders, a short beard, white shirt with short sleeves, jeans |
| A townsman of the east | `townsman2.py` | `cinmciv01_skn.glb` | short black hair with a parting, pale blue shirt, sleeves rolled up |
| A farmer who carries water | `farmer1.py` | `ciufrm1_skn.glb` | straw hat, a pole with two buckets across his shoulders |
| A farmer who sows | `farmer2.py` | `ciufrm2_skn.glb` | straw hat, dark red trousers, squats beside his basket and plants; goes with it on the right hip |
| Another who sows | `farmer3.py` | `ciufrm3_skn.glb` | straw hat, dark green trousers, a deep basket at his left hip on a strap over that shoulder, which his hand holds |
| A farmer in America | `farmer4.py` | `ciefmr1_skn.glb` | blue overalls, hoes his field, goes with the hoe over his right shoulder |
| An old man of the market | `marketman1.py` | `ciumc01_skn.glb` | an open blue coat with a pale cape over a long green tunic with a belt, a cream cloth round his head |
| A thin man of the market | `marketman2.py` | `cistv01_skn.glb` | a long green shirt down to his knees over pale trousers, a round green cap |
| A man of the market in a jacket | `marketman3.py` | `cisciv02_skn.glb` | a pale jacket, a knotted red neckcloth, a round green cap, orange shoes |
| A woman of the town | `townswoman1.py` | `ciafem01_skn.glb` | blue blouse, dark blue skirt over the knee, red belt, red band in dark hair, red shoes |
| Another woman of the town | `townswoman2.py` | `cinfciv01_skn.glb` | red blouse, wide brown trousers, hair in a knot, a handbag on a strap over her right shoulder |
| A woman of the market | `marketwoman1.py` | `ciuc01_skn.glb` | white cloth over head and shoulders, long green coat over a long rose dress that turns dark red below |
| Another woman of the market | `marketwoman2.py` | `ciumc3s_skn.glb` | a veil with two long ends, blue coat, white sleeves, lilac skirt, boots |
| A partisan of the campaign | `partisan1.py` | `uipart_skn.glb` | peaked hood in the army's colour over a long black coat, a short gun in each hand |
| Another | `partisan2.py` | `uipart2_skn.glb` | grey hood, sleeves and broad sash in the army's colour, long dark coat, dark blue-grey boots |
| The woman among them | `partisan3.py` | `uiprtsn3_skn.glb` | waistcoat in the army's colour over a red-brown skirt, grey sleeves, dark stockings, yellow gloves, long loose hair |
| A soldier of the United Nations | `unsoldier.py` | `ciunsl_skn.glb` | large blue helmet with a visor of dark glass, green borders on a dark vest, tall green boots |
| A man in flames | `burningman.py` | `ciburn_skn.glb` | black from head to foot, his clothes glow at their torn edges |
| Who dies of poison | `gasman.py`, `gasman2.py`, `gasman3.py` | `citoxdth_skn.glb`, `citoxdth_sknb.glb`, `citoxdth_sknp.glb` | a soldier under a wet coat of green, blue or violet, so bright that one sees from afar: get out of there |
| A terrorist who dies of poison | `gasterrorist.py`, `gasterrorist2.py`, `gasterrorist3.py` | `uitrst_skng.glb`, `uitrst_sknb.glb`, `uitrst_sknp.glb` | the same with his load on his back and the block before his chest |

The example packs have men of their own, who stand in nobody's place: three wizards (`wizard.py`, `redwizard.py`, `whitewizard.py`), a ghost and the king of the ghosts (`ghost.py`, `ghostking.py`), a snowman (`snowman.py`), and a radish, a carrot and a pumpkin (`radish.py`, `carrot.py`, `pumpkin.py`). They show that somebody needs neither trousers nor feet nor a neck to have all movements. What they wear is in `magic_parts.py` and `vegetables_parts.py`, and their files lie in `packs/NAME/assets/`. `make.py ... --portrait FILE.png` paints them for their buttons, `title.py` makes the title pictures and the logos of those packs out of them, and `tools/packs/sounds.py` their voices and their music.

America is tidy and full of gear, China wears a uniform with caps and tunics, with the GLA nothing matches. Whoever has no model of ours yet is the game's own, and the homeless man of the towns stays so: he sleeps on the pavement, and nobody of ours can do that.

## How one is made

    blender -b --factory-startup -P tools/models/men/make.py -- defender OUT.glb --look FOLDER

writes the file and takes pictures of him. It takes half a minute and gives the same bytes each time on one machine. Without Blender the same program runs with any Python that has numpy (`python3 tools/models/men/make.py defender OUT.glb --look FOLDER`): then
it needs some seconds and lacks the shade that Blender traces. So shapes are tried that way. **Colours are judged with the traced shade,** since it alone is what the game shows: `--shade FILE.npz` keeps it, and whoever is made without Blender gets it from there. The file says it: `shade` in its extras is how open his open parts are, 1 or a little less, and `test/men.test.ts` lets nobody out without it. `--moves movements.glb` shows him in our movements, `--grey` without paint, `--close` head, hands
and feet.

    python3 tools/models/men/lineup.py OUT.png defender ranger redguard rebel

paints several of them at the size of the game, plain grey and in an army's colour, standing, aiming and running, and says how much of each is the army's. Who has not made them should know each one in grey.

- **`kit.py`**: every part of him is a net, rows by columns of points. The net itself is the mesh. A smooth surface through the same points, read once for each point of the picture, carries folds, seams and paint. So mesh and picture fit by construction.
- **`body.py`**: trunk, sleeves, trousers, boots, hands, head, helmet, pouches, pack: functions with numbers to turn. `Man(cloth=..., vest=...)` takes his colours.
- **`weapons.py`**: what he holds, in the space of the bone `weapon`, and where hands, eye and load belong on it.
- **`stage.py`**: how he stands for a picture, and the pictures.
- **`china.py`**: what all men of China wear alike: its greens, the tunic, bands, cloth round the lower legs, straps, faces. Change it there and all of them change.
- **`FAMILY_parts.py`** (`usa_field_parts.py`, `china_parts.py` and so on): what a few men share and nobody else has, as coats, cloaks, hoses and canisters. Those of `lotus_parts.py` make a woman.
- **`defender.py`** and its like: one man each, a list of calls. `REPLACES` names the game's models in whose place he stands, `CARRIES` the movements that are his, `WITHOUT` a part of the game's model that is not to be seen any more, `SHADED` another way to carry in whose `stand` his shade is traced.
- **`china_finds.py`**: the few of China's men who are not like the others: a hat of his own, too large a helmet, a goose in his pack, a mended elbow; and `faces`, three men for each kind.
- **`finds.py`**: small things that only some have, as the ace of spades on a Ranger's helmet. Who has which, and how often, says `TRAITS` in each man's page, and `finds.wear(m, TRAITS)` puts them on him.


What a man must have:

- **Something that is his alone in the outline,** to be known by from above at 70 points high, and what people have known him by for twenty years.
- **As much of the army's colour as the game's has,** on large calm fields that one sees from above (`team=True` in the paint: light grey, onto which the colour is multiplied).
- **Found at a glance on sand, snow and grass,** as soon as the game's man: over all grounds, by day and by night, as far as his outline stands out from the ground, and nowhere below 0.9 of it. More than that is not worth a louder man: what two strangers saw of men who were found half again as soon were their glowing boots (`node tools/draw/outline.ts FOLDER --map "tournament desert" --map "winter wolf" --map "green pastures" --only Rebel`, the
  line `within`; `tools/models/check.ts --found` draws the same view in some seconds). Each man stands in his own dark spot, so feet are light, of suede, canvas or rubber. They never have the army's colour: from above one then sees slippers and not a soldier. It goes where the game's man has it: head, shoulders, back, sleeves, a pack. What he holds is near black, unless one knew him in 2003 by a long pale gun; a long tube also has one soft pale line along it, or it is lost before dark clothes and by night. Trunk and legs are near black or in one strong colour, never olive, khaki
  or brown, which are the grounds themselves. And the fields are large: the eye takes a hand's width together, and a bright band on dark cloth comes out as brown.
- **The strong colours of 2003:** people have known a man by the yellow, red, light blue or white on him, so large fields have one clear colour where the game's man has his. `vivid()` in `kit.py` does its part on everybody: the army's colour gets a little stronger, and red, yellow and orange stay as bright as they are painted, where all other dark cloth gets darker. Whose page says `PLAIN = True` goes without it.
- **Not larger than the game's man:** who covers many more points than he did looks like another kind. Mostly that is how he stands and not how thick he is: an old hunter bends over a long step, and ours stood upright. `node tools/draw/outline.ts` says it in the line `size`; all our men are some 5 to 8 % above, since their edges are smooth.
- **Soft, not harsh:** form comes from shape and soft shade. No black lines, no scratches, no shine but on lenses, no grain that flickers when he walks.
- **Differences between men of one kind:** what is made while `man.only` is `'a:1'` is one choice of the letter a, `'a:2'` the next. Each man has one of each letter, and with `'b:1/12'` one in twelve has it and the others nothing: [own-models.md](own-models.md#no-two-quite-alike). Outline and size stay the same.
- **One shape in several paints costs its triangles once:** the graphics card works out every choice of a kind for each man of it. Parts of one letter that differ in their paint alone therefore stand in the file as one mesh: `pack_rects` in `kit.py` finds them, lays their paints into the picture in the same order, each choice moved as a whole, and the material of each choice says by how much (`KHR_texture_transform`, `offset`). So dye a shirt (`gla_finds.dyed`, `with_`) before you cut a second one, and let two forms that nobody can tell apart be one. `SHIFTED=0` before the command writes a mesh for each paint again, for a reader that does not know `KHR_texture_transform`: the picture and every place in it stay the same, the file is 3 to 8 % larger.
- **Some 6,500 triangles at most** with one choice of each. From farther away the game takes fewer by itself.

## Who has lived long looks like it

What a man has earned is seen on him, so that one finds the heroic ones in a crowd without reading chevrons. `rank_finds.py` has all of it, and a man's page says in its table `EARNED` what is his: for each piece how many of the recruits, veterans, elite and heroic ones have it. These shares never fall, and no piece takes the place of what somebody may have had before.

- **Veteran:** one small thing. **Elite:** one or two more. Both are told apart from half the distance from which one plays. **Heroic:** one thing that is seen from the whole of it.
- **Each army in its own way:** America has cloth in the army's colour and things from home (a scarf, a sunflower, blossoms, feathers, wings at the helmet), China medals, gold and a red flower, the GLA what it has taken from others (a helmet, hub caps, insulators).
- **A heroic thing lies on both shoulders, round the neck or on the head,** light, large and closed. What he has on his back alone is not found when he faces one, a narrow or dark thing never. It was tried with twenty recruits and one, by somebody who did not know what to look for: what he found only after a search was made larger or left out.
- **It gives back the army's colour that it covers:** in stripes, a field or a band of its own.
- **Gauze** (`healed`) is for who was badly hurt and is well again: on head, arm or leg, on all soldiers, and never on the army's colour.
- The letters `x`, `t`, `u`, `r` and `w` are kept for this. In the file such a mesh is called `r:1/99`: the table says how often, and where nobody reads it hardly a recruit wears what he has not earned.

## No two quite alike

Whoever looks closely finds people: one Ranger in twelve has an ace of spades taped to his helmet, another a photograph of somebody at home. From where one plays it is at most a pale fleck.

- **Each thing is a piece by itself** and sits right on every face, in every movement and beside every other thing: face, night vision, goggles, helmet or hat, sleeves, each has a letter of its own. So a black man with an ace is nobody's special case, and five faces make hundreds of men.
- **Rare is what makes it a find.** `man.only = 'c:1/12'` is on one man in twelve, and nobody else has anything of the letter c. Most men have one or two small things, and what is funny is on one in 25 or fewer. Faces take turns, `a:1`, `a:2`, `a:3`.
- **Skin goes with the face, in its letter:** neck, ears, lower arms and bare hands have its colour. Cloth has another letter and lies over the skin. So where a sleeve is pushed up or the helmet is gone, arm and ears are there on everybody, below what usually covers them, and no letter has to know which face he has.
- **What everybody has in one form and some in another** takes turns in one letter: `g:1` are the sleeves as all wear them, `g:2/10` those of one in ten; `i:1` is the helmet, `i:2/25` a soft hat. They may share one picture (`like`), which then costs nothing but corners (`unlike_sleeves`).
- **What a thing lies on it needs:** the ace is not there without the helmet. `needs` of a `Trait`, and of the man for a letter that all have, goes into the extras of the file: `{"c": "i:1"}`. How often, needs, excludes and movements stand once more in `models/traits.json5`, and what that says goes first ([own-models.md](own-models.md)).
- **Some things change what a man does:** `BRINGS` in his page names the way to carry that comes with one. The pilot who got out of his wreck steers on with its wheel (`pilot_wheel`), who has the glove throws like a pitcher (`shoulder_pitch`), and one missile defender in eight sits down on his helmet in a long quiet (`tube_seat`). **`moves_usa_traits.py`** has only what they do otherwise, with the seconds and the ways of everybody's movements, since the game's logic knows nothing of it.
- **Night vision is worn by night:** who has tubes on his helmet and no dark goggles before his eyes has them turned up in the quiet, and folds them down when he goes, aims, shoots or looks far ([below](#night-vision)). Nobody gets another face or a second mesh by it.
- **Found from a few steps away, without searching:** what is only right next to him nobody sees. So a photograph has a white edge and is larger than life, and glasses are dark with one bright glint.
- **Nobody is another unit by it:** the same outline, the army's colour on as many points, found as soon as before. Nothing of it is a word, a real sign or a rank, and nobody is made fun of. Heroes stay one person.

| Who | What, and one in how many |
|---|---|
| Ranger | the ace of spades taped to his helmet, ahead on the left and behind on the right, so large that one reads it from where one plays, 12; a photograph under its band, 14; sunglasses at its back, 13; one arm bare to the shoulder and the other sleeve let down, 10; a tin mug at his belt, 12; a pitcher's old glove there, 10; a paperback in the pocket on his thigh, 11; dark goggles, 3; a soft hat in place of the helmet, 25; two odd socks at his belt to dry, 25; a small stuffed bear on his pack, 30; a small ball, 9; a watch, and he waves to whoever looks from near by, 8; a pie from the people in whose house he has been, 5 (the missile defender as well) |
| Missile defender | a sofa cushion on his shoulder for the tube, 10; a watch, and he waves to whoever looks from near by, 5; a toothbrush under the band of his helmet, 13; he sits down on his helmet, 8; dark goggles, 2; a soft hat, 30 |
| Red Guard | a soft hat of his own in place of the cap, which he holds on with the left hand as he runs, 28; a helmet too large that comes down over his eyes until he pushes it up, 30; a live goose in his pack, 40; a mended elbow, 10. Else China's men are alike, and so each of these is seen |
| Minigunner | the same helmet, 30 |
| Pathfinder | a cloth over mouth and nose, 3; the feather of a hawk in his hood, 11; two daisies there, 13; a small bird that comes to him now and then, 5 |
| Officer | round spectacles, 9; a rolled map under his belt, 11 |
| Pilot | the steering wheel of his wreck, 4; a shark's grin on his visor, 10; a silk scarf, 12; a watch, as the missile defender's, 5 |
| Who cleans poison away | silver tape over two tears, 11; a small rubber duck on his harness, 25 |

### The GLA's people

With them it is no rare find but the rule: what they wear was at hand, and of ten who stand together no two look the same. `gla_finds.py` is their wardrobe, and a man's page is a table of it (`WEARS`, taken with `gla.dress(m, WEARS)`).

- **Hat, shirt, trousers and shoes are drawn each for itself,** and every mixture of them sits right: all that is worn above lies on the same trunk, no hat comes nearer to a head than its hair, and what shows skin brings that skin along. All of a kind have one skin.
- **Each kind keeps what one knows it by:** the rebel a cloth of the army's colour round head or neck, two yellow straps and his gun; the worker hammer and crate; the terrorist his block and his pack; the tunnel defender launcher, pack and mantle.
- **Each piece carries as much of the army's colour as those with which it takes turns.** Who has a white shirt has a broad strip of it round each arm, and who has nothing or something grey on his head a large cloth of it round his shoulders. Apart from it nothing large is a warm red-brown or orange: on orange sand that took the men of a blue army for those of a red one.
- **One sees their beards:** of ten rebels two at most have a cloth before the face.
- **The rebel is black at the arms and from the sash to the knee, and yellow below it,** whatever he wears: pale or bare arms, a cloth of the army's colour round the hips and dark shins each cost a tenth and more of how soon one finds him. So his shirts differ where one looks at them from above: breast, back and shoulders. Trousers of others are
  bright from the knee down too, since each man stands in his own dark spot.
- **A new piece is counted in the real game,** with many of the kind in which it takes turns, each held against a man at the same place who is always the same: places differ by more than men do. What costs five points goes out.
- **A form stands in a file once,** however many cloths it is painted in: three heads and one cut of hair carry eight faces (`Piece` in `kit.py`). `gla.lighter` leaves out the same rows in all of them. Each further cloth costs 1 to 2 KB.

| Who | What takes turns | Rare, one in how many |
|---|---|---|
| Rebel | 8 faces, 5 heads, 8 shirts, 5 trousers, 4 kinds of shoes | the cloth over his face, 8; nothing on his head but a band, 10; bare feet, 10; a welder's mask pushed up, 30; socks in his sandals, 25; sunglasses, 14; a bag, 7; beads round the stock, 10 |
| Worker | 7 faces, 4 heads, 4 shirts, 2 trousers, 3 shoes | short shorts with long socks, 6; one sandal alone, 25 |
| Tunnel defender | 8 faces, 5 heads, 3 jackets, 4 trousers | |
| Stinger soldier | 8 faces, 5 heads, 3 waistcoats, 4 trousers | |
| Terrorist | 8 faces, 5 heads, 4 shirts, 4 trousers | |
| Toxin rebel | 3 masks, 3 heads, 3 sleeves, 4 trousers | |
| Hijacker | 8 faces, 4 heads, 4 coats, 3 trousers, 3 shoes | |
| Saboteur | 4 hoods, 3 things on his brow, 4 trousers, 3 packs | |
| Toxin rebel | 3 masks, 3 heads, 3 sleeves, 4 trousers | |

## How they move

All movements are ours, made by programs out of poses, arcs and numbers. Nothing of them is recorded from a person, and nothing is taken out of the game's.

- **`tools/models/men/rig.py`** is a man who can be posed. Hips, back, head and feet are channels over time; a hand or a weapon is told what it holds on to, and where (`Hold`), and elbows, shoulders, knees, the twist of the lower arm and the fingers
  follow. An elbow finds by itself the place where the wrist is bent least. Hips never stand higher than the legs reach. Who falls comes to lie on the ground and not in it: trunk, knees and boots by what they measure, empty hands flat on palm or back. What he holds stays above the ground too: a long gun tips up about his hand, a case is lifted (`ends` and `box` in `lie`), and a pack gives way before a head that is thrown back.
- **`moves.py`** has the movements, each a function with numbers to turn. **`CARRY`** says for each way to carry something how one stands with it, aims, runs, and where both hands are. So falling, dying, hanging below a parachute or looking about are written
  once, and there is one of each for every way to carry: `tube` (on the right shoulder, the sight at its side), `rpg` (on the shoulder, both grips below it; while he runs it lies across him, its tail high and the rocket low, `run_across`), `rifle` (shoots in bursts), `bayonet` (the same rifle with one heavy shot a second, out of a lunge), `long` (a hunter's rifle, low over bent knees, with a bolt), `sniper` (the same for the pathfinder, who sets it down on its two legs in a long quiet), `commando` (a heavy rifle with a drum, fired from the shoulder, a knife and a charge), `hip` (the gun of six barrels), `spray` (a long lance with a hose), `pistol`, `case`, `police` (the same case without its keys: in the quiet he holds it far out before him and turns with it), `lotus` (a case, by a woman's shoulder, and deaths of her own), `bare`; and for who does more with the same hands `thrower`, `bomber`, `worker`, `stinger`, `pilot` (he has a radio), `thief`, `sneak`, `burning` and `gas`.
- **`moves_tube.py`** has the movements of `tube`, whose man does most of his own: what the shot does to him, and how he uses strap and handle. `moves.py` takes them in among the others (`SETS`). In the same way **`moves_field.py`** has what Burton and the pathfinder do in a way of their own, **`moves_sneak.py`** Jarmen Kell (`long`), who creeps bent over his level rifle wherever he goes, **`moves_shoulder.py`** the Ranger (`shoulder`, `shoulder_night`, `shoulder_pitch`), who has all movements of `rifle` but waits with it on his right shoulder, so that one sees it from behind too, **`moves_usa_crew.py`** the pilot and who cleans poison away, **`moves_china.py`** the Minigunner, hacker, secret police and officer, **`moves_lotus.py`** Black Lotus, **`moves_bomber.py`** the terrorist's charge, **`moves_march.py`** the parade and who gives himself up, **`moves_hat.py`** three of China's soldiers: who holds his hat on as he runs (`bayonet_hat`), whose helmet is too large (`bayonet_helmet`), and who has a goose in his pack (`bayonet_goose`), **`moves_usa_traits.py`** three of America's: who steers on without a car (`pilot_wheel`), who throws like a pitcher (`shoulder_pitch`), who sits on his helmet (`tube_seat`); **`moves_night.py`** who has night vision, by night (`rifle_night`, `tube_night`).
- **`moves_four.py`** has what sets apart the soldiers whom one sees most: the Red Guard with his bayonet up before his breast (`bayonet`), the rebel, who shoots from the hip and runs bent far ahead (`rifle_upright`), the tank hunter (`rpg`), and `braking`, how somebody comes out of the run to rest. They differ in how they stand, run, stop and take a blow before one sees what they wear. `moves.py` calls it twice: `red_guard` before `moves_hat.py`, `mended` before the files of the single makers. `CARRY['rifle_ready']` is the Ranger while he has his rifle in both hands, on the same legs as at rest: whoever makes a movement of his that begins or ends on his shoulder goes through it.
- **`moves_gla_rebels.py`, `moves_gla_trades.py`, `moves_china_more.py`, `moves_usa_more.py`** come in behind all others, each for the people its first line names: ways to carry of their own, and in `AS` the usual one that each comes from. A Ranger with a little ball keeps it in the air with boot and knee (`shoulder_ball`), who has a watch greets whoever looks from near by (`shoulder_notice`, `tube_notice`, `pilot_notice`), a bird comes to one pathfinder in five (`sniper_bird`), China's officer stands straight, a hand behind his back (`pistol_leads`), and who of the mob wears a goalkeeper's gloves claps them and crouches as before a penalty (`angry_keeper`).
- **`moves_falls.py`** has how a soldier falls who is shot, for everybody who has no death of his own (pilot, biotech, Black Lotus, a hacker at his keys), and `lies_low`, which presses all the dead into the ground.
- **`moves_folk.py`** has who is in no army, and brings in the files beside it. `folk` are the people of the maps with empty hands: none of them stands like a guard, walks in step, sprints or falls as one who has learnt it. `skirt` and `handbag` (`moves_women.py`) do all that `folk` does, with cloth between the legs, or a bag on a strap that has weight. `yoke`, `hoe`, `sower` and `basket` (`moves_people.py`) work in the field. `angry` and `angry_throw` (`moves_mob.py`) are the mob, with a pistol, and with a stone or a bottle; `angry_rifle` is all of it once it is armed: nobody has taught them, so they wave their rifles over their heads, run with them in the air and shoot from the hip. Who has brought a broom, a pan or a placard along holds it up in the left fist (`angry_aloft`, `angry_throw_aloft`), and one has a loudhailer before his mouth (`angry_loud`): it hangs on `bag`, which nobody else of them has, and lies on his back once he has a rifle. `guns`, `hip_held`, `level` and `sentry` (`moves_stances.py`) are the partisans and the guard of the United Nations, who do little but stand. `burning` and `gas` (`moves_dying.py`) die.
- **What hangs on a man** lies on `sway`, `sway2` and `sway3` on his chest (a hose, a belt of cartridges, an aerial, the tails of a coat), and what turns on his gun on `spin`. Like the strap it is worked out while the movement is written.
- **What slips on a head** hangs on `hat` (on `head`), and whoever travels in a pack has its head on `pet` (on `pack`). The tubes of a night vision hang on `nv` (on `hat`), whose middle is their hinge. A movement that does not name them leaves them as they are at rest. **`moves_hat.py`** has the ways to carry that go with such a thing, `bayonet_hat`, `bayonet_helmet`, `bayonet_goose` and `hip_helmet`: only what those men do otherwise. Hips, legs, feet, seconds and way are those of everybody, which `test/men.test.ts` holds.
- **`write.py OUT.glb`** writes all of them into one file, **`check.py`** measures them: feet that slide while they stand, a hand that is not where the weapon is, limbs in one another, joints that bend too far or the wrong way, jerks, a round that does not
  close. Whether it looks like a man only an eye can say.
- **`clash.py NAME`** says in words, the worst first, what goes through what on this man in all movements of his way to carry (the sight in his body, a leg out of the skirt, a hand in the ground), with second and depth, and what `check.py` finds too: `python3 tools/models/men/clash.py defender --look FOLDER` also draws each from the side on which one sees it. It takes 5 to 30 seconds of one processor.
- **Whoever takes pictures of movements with `tools/play.ts` says `--drawn`.** Without it nothing is drawn between two pictures, our men's movements stand still meanwhile, and a death begins only at the first picture behind it. Who blows men up by a script takes `DISABLED_HELD` off them first, or they never come down.

Both need Python with numpy, which Blender brings along: `blender -b --factory-startup -P tools/models/men/write.py -- OUT.glb`.

**The file**, `models/men/movements.glb`, is glTF 2.0: the skeleton, and all movements. `write.py` makes an animation of each, and at its end `tools/models/smaller.py` lays them into five long rows, a third as large: in the extras of the scene `movements` names the rows, and `all` has what is said of each movement. `readMen` in `src/formats/movements.ts` and `stage.Moves` read both forms. The name of a movement is the way to carry something and what he does: `tube/run`, `rifle/hang`. Turns are against the parent, places lie on it, and what a movement does not name lies as at rest in the
man's own file. `load`, `other` and the strap also have a size: 0 is not there. What hangs on `other` is seen only in movements that name it. Of each it says `seconds`; `also`, the names under which other ways to carry do the very same; `round`, if its end goes over into its beginning; of walking and running `way`, how
far one round carries him, so that his feet do not slide at any speed, and `steps`, when the left and the right foot come down.

### Who goes in step

Each of our men begins his run where chance wants it, so that five Rangers are five people. China's rows (`together: true` in `models/traits.json5`: Red Guard, tank hunter, Minigunner) set down the same foot in the same picture, as soldiers do who have learnt it: 180 steps a minute where they run, 120 where they walk, counted from the match's frames. So it
is the same step on every player's screen, for who comes late, and after a saved game was loaded.

**What differs by pace is how long a step is.** A beat that went by the pace would not do: in 2003's rules a man who runs aslant over the map is up to 1.4 times as fast as one who runs along its edge, so in one row hardly two are equally fast. So the crate works out a round with longer and shorter steps (`rust/draw/src/enhance_stride.rs`): what stands on the
ground goes back below him just as fast as he goes ahead, and between hip and foot the leg is laid anew. All above the hips stays as it is. Nobody has to catch up, no foot slides, whoever sets off late, turns or climbs makes short steps at the same beat, and a tank hunter at 20 steps of the world a second runs in step with a Red Guard at 25.
Who is badly hurt limps for himself.

**And one in 25 is always half a step behind** (`behind: .5`). Nothing else about him is different: while the whole row comes down on the left foot he is still on his right one.

### How large

One looks at them from far above, where a man is 70 points high. So they act large: **one must see from there what he has just done.** That is what each movement is judged by, and not whether a man would do it so.

- **A shot is there at once.** Its largest step lies in the first picture, with no easing into it (`snap`). Then it goes through him: shoulder, chest, head, hips, the knee behind. What is thrown goes straight back along the barrel, and his head goes down onto the stock (`level`, `shot`).
  If chest and barrel twist to the side, or the head tips back, it looks as if he had been hit. In a burst each shot begins `fire` anew, and the body stays back between them.
- **Each has his own kick:** a jerk for a rifle, the trunk thrown back for a heavy one, a shaking gun at the hip, and a launcher that throws its man a step back.
- **Whoever falls on his back loses his pack** (`torn_off`, `pack_beside`): its straps slip off his shoulders as he goes over backwards, and it lies beside him on the side that was at his back. Behind their backs all men are alike, and the back of every pack lies at the same height. So one movement does for all, with a pack or without, and each lies on the ground with his own back.
- **Who is shot has weight, and the blow comes at once** (`moves_falls.py`). In the first tenth of a second his chest is thrown back and his knees give. What comes after he does himself as long as he can: a step or two to catch himself, a hand at the wound, then the knees, the trunk, and the head last. What he carries slips out of his hands a little later than the blow, falls by its own weight and lies beside him. He is down after 1 to 2.5 seconds: sooner with a light rifle, later with a launcher (`HOLDS_OUT`). Who was thrown through the air and lay there half a second after the shot looked wrong to two strangers, who had seen the original's men stagger.
- **The dead lie flat, and half in the ground** (`lies_low`, over all that is called `die_` or `crash`, and who dies of poison): on face or back, arms and legs flat, feet turned out, a hand's breadth deeper than the ground at first and two in the end. The logic takes them away by letting them sink slowly. Whoever lies on top of the ground like a board is seen two or three seconds longer, and a battlefield is covered with more dead than in 2003.
- **Who is dead when he comes into sight lies there already** (`Playing::begin`), and does not fall once more.
- **Who runs leans into it,** his shoulders turn against his hips and his heels fly up. His hips stay as high as those of who stands: the leg that pushes him off is nearly straight, then he is in the air for a moment. With bent knees he would look from above as if he sat.

To see whether that is so, make eight pictures of a movement from the usual camera and ask somebody who does not know it what the man does.

### What he carries he uses

The missile defender's tube has a strap and a handle, and one sees what they are for:

- **While he runs or walks** the strap lies over his right shoulder and bears the tube across before his chest, its tail high beside that shoulder and the red tip low on his left. His right hand has the handle from below, the palm of the left one lies against the tube. It stays so whatever his shoulders do, and so
  one sees its whole length from wherever one looks: at his belly and level, as it was for a while, his own back and arms hid half of it, and strangers took him for a rifleman with a bag. Below the parachute it hangs lower.
- **Between that and his shoulder** the tube has a movement each way: `set_off` and `dash_off` into walking and running, `halt` and `take_aim` out of them. His hand goes through the loop, the strap up his arm and over the elbow onto the shoulder, and off the same way; the shoulder drops and comes up under it, or jerks it off. When he shoots it whips.
- **In the quiet** he lets the tube down into the strap and rolls his shoulder (`shift_weight`), or sets it upright and lays his arm across it (`look_about`), and lifts it again by the handle.
- **A new tube** (`load`): the empty one drops into its strap, by that he swings it behind his back and lets it fly, and it lies there until the ground takes it. With that swing he goes down on his haunches, tears another one out of the sand beside his right foot by its handle, leans against its weight,
  comes up with it, lets it swing round his right side and catches it with bent knees. The sight goes on, both hands heave it up, and the shoulder gives way below it.

**Nobody sees a second tube on him outside of `load`.** One hung behind his pack for a while, so that the new one had a place to come from: in a match that was a black cross behind each of them, as long as he is tall. So the new one lies in the sand, as if he had laid it down there.

Nothing in it grows or comes out of the air, and so it is done: `load` is the old one until it flies, and in the next picture that goes on as `other`. Then `load` has the size 0 until he pulls at the new one; in that picture it is there, still below the ground, and three pictures later it is out.
A thing that comes or goes in a movement does so like that: where another one is that looks the same, or below the ground. Its size is 0 or 1, and `test/men.test.ts` looks at his tubes in each picture.

Two things no movement can do, and the drawing does them (`enhance_men.rs`):

- **What he has thrown away lies where he stood** when an order comes in the middle of it. It falls, lies and sinks there as if he were still beside it.
- **What `load` takes from him for good stays away** until his next shot: the bone whose size is 1 at its beginning and 0 at its end. Nobody has such a thing now.

What the strap does is worked out while the movement is written (`strap` of `moves_tube.py`): a cord with weight, drawn along by the tube, stopped by him and by the ground, held by his shoulder or his hand. In the game it is three bones more in a movement that lies on the card,
and costs nothing for each man.

### Night vision

By night a Ranger and a missile defender have it before their eyes as long as they have something to do. **`moves_night.py`** has the ways to carry for that, `shoulder_night` and `tube_night`, and in `models/traits.json5` `moves: "night"` gives one to who wears the tubes: the one way that somebody has only by night.

- **Down** it is in all that he does while he goes, aims and shoots; feet, seconds and ways are those of the day. So no transition of the fight has to do with it.
- **His left hand folds it**, on its way to the barrel (`raise`), with the first steps (`dash_off`, `set_off`), and up again when he has come to stand (`halt`) or the fight is over (`lower`). A shot or an order breaks off each of them: then it is where the next movement has it, a tenth of a second later. Nobody stands still for it.
- **To look far** (`look_about`) he folds it down, goes slowly over the land with his hand at the tubes, and turns it up.
- **`dash_off` has three kinds, each on another foot.** It always begins with its first picture, and so a squad that sets off by one order would run in step.
- **Who has only the bracket, a soft hat or dark goggles** does all as by day. For the goggles their line in the table says `moves: "rifle"`, above that of the night vision: of two things that bring a way the upper one counts.

### Another way to carry

Something may bring a man another way to carry what he has: the weapon that an upgrade gives him, or a hat that he holds on to. His file says it beside `carries`, in the extras (`BRINGS` on his page, for `make.py`), and anybody may:

    "carries": "angry", "brings": { "armed": "angry_rifle" }

- **What brings it:** `armed` is `WEAPONSET_PLAYER_UPGRADE` in the game's words, of somebody for whom the game has a state of this name too, and so another picture (`showsArms` in `src/browser/cratelook.ts`). Of two kinds with one model one may have the rifle then, and the other go on with her bottles. Or it is one of the letters by which men of one kind differ, `d:2`. When several hold, the one that is written first counts first. Who has no such word is as before.
- **A way is a whole one,** with all names that the usual one has (`angry_rifle/stand`, `/run` ...). What is the same is there once in the file, in memory and on the card: `also` says so. A name that it lacks is that of the usual way. But all that he does with his weapon (`aim`, `fire`, `ready`, `strike`, `reload`, `load`, `raise` and so on) comes out of one way, or who throws stones would throw his rifle; and so do the kinds of one movement, and all that he does while he waits. `check.ts` names what is missing, and draws him armed too.
- **When it is another thing in his hands both are in his file, and one is seen.** One lies on `weapon`, the other on `other`, which is seen only in movements that name it. So the movements of the way that uses `other` say where it is, with the size 1, and give `weapon` the size 0; those of the other way need say nothing. What hangs on `load`, a magazine, is that of one of the two: in the other way it has the size 0.
- **The flash hangs on `muzzle`, and that on `weapon`,** also while nobody sees it: where the thing on `other` is fired `weapon` stands so that `muzzle` comes to lie at the end of that barrel. A file that leaves out the flash of a rifle (`WITHOUT`) has to leave it in when its man gets one.
- **In the moment of the upgrade** what goes round (he stands, walks, runs, aims) passes over into its counterpart in a third of a second, in step; a shot or a fall is done to its end with what he had.

### Their names

| | |
|---|---|
| `stand`, `look_about`, `shift_weight`, `helmet` | waiting; all begin and end in the same pose, so each may follow each |
| `stand_2`, `stand_3`, `cheer_2` | only for who has them (`folk`, `skirt`, `handbag`, `angry`, `angry_throw`): other ways to wait, or to cheer, that take turns with the first, round by round. Each begins and ends in the same pose. So somebody looks at the sky, folds his arms, tells something with his hands; and the mob brandishes what it has, raises its fists, steps ahead and back |
| `walk`, `run` | rounds of two steps. Each begins them somewhere else, but for who [goes in step](#who-goes-in-step) |
| `charge` | only the terrorist (`bomber`): he runs at whom he was told to attack, both arms thrown up. On every other way he runs |
| `march` | only for who goes on parade (`bayonet`): upright, the rifle in both hands slantwise before his breast, the bayonet up, each leg flies up straight; no arm swings. All who march are in one step: where they are in the round is where the match's clock is (`beat` in `men_play.rs`), and who was held up sets his feet a little faster until he is in it again. The round is made for who goes fourteen steps of the world a second, as the parades in Beijing do. He holds it so high, and it is so much larger there (`LARGE` in `moves_march.py`), that from above, too, barrel and bayonet stand out over his right shoulder |
| `panic`, `panic_2` | who lives on the maps flees: he throws himself ahead on long leaps, both arms flung out before him and up, and stumbles now and then; or bent with one arm over his head and the other one thrown ahead, with a look back. Which one he does by chance, and until he is safe |
| `walk_fire` | only for who sprays: he goes and sprays on |
| `aim`, `fire` | `aim` is a round. The shot leaves in the first picture of `fire`, which ends in `aim` and begins anew with each shot. Where `fire` is a round (`spray`) he goes on with it from shot to shot |
| `brace`, `fire_on`, `fire_on_2`, `fire_on_3`, `recover` | only for those whose shot throws them off their feet (`tube`, `rpg`). There `fire` ends a step back, braced; `brace` is the round in which he aims on from there; `fire_on` is each further shot, from braced to braced, in three kinds that take turns; `recover` is the step ahead again, and `aim`. One knows a tank hunter by the rocket in the mouth of his launcher (`rpg`), so it is hardly ever away, as it was in 2003: it is gone in the second picture of each shot, and before the flash is out the next one is pushed forward out of the tube (`pushed`), smaller while it is inside |
| `raise`, `lower`, `take_aim` | from `stand` to `aim` and back, one foot set after the other; and out of the run into `aim`. No shot waits for them |
| `set_off`, `dash_off`, `halt` | only for who waits with his weapon elsewhere than he has it while he goes (`tube`, `shoulder`), or has to fold something down (`shoulder_night`, with `dash_off_2` and `dash_off_3`, which take turns): from `stand` into `walk` and into `run`, the round without its first part, so that his feet do not slide and the round goes on behind it; and out of both to `stand`. `halt` also for who brakes in a way of his own (`bayonet`, `rifle`, `rpg`): the foot that stops him stands 2 to 3 ahead a tenth of a second later. `halt` alone also for who has to set something straight when he stops (`bayonet_hat`, `bayonet_helmet`) |
| `load` | in the quiet: a new tube, another magazine; a tank hunter reaches over his left shoulder into the pack, pushes the rocket in the mouth back into the tube with the next one, and strikes that home; a `stinger`, who has loaded in the fight, only strikes it home. From `stand` to `stand` |
| `reload` | in the fight, for those whose weapon has a pause in which there is time for it: `stinger`, `pistol`. From `aim` to `aim`. That of the `stinger` begins with the blow of the shot, since his pause begins in the same picture; he draws the next rocket up out of the bag at his left hip |
| `hurt`, `hurt_aim`, `hurt_brace` | a blow that does not fell him, while he stands, aims, or stands braced: each begins and ends in that stance. While he stands one sees it from where one plays: in two pictures chest and head are thrown back, a foot behind him catches him, and half a second later he stands as he stood. In the other two his feet stay where they are. About every fourth blow that finds him so is seen, and never one over a shot |
| `wounded`, `limp` | waiting and going with a bad wound |
| `die_back`, `die_front`, `die_spin`, `die_poison`, `burning` | shot: he runs backwards after his own weight and falls on his back; he stumbles ahead, goes on his knees and falls on his face; it whirls him round, and he falls on his face the other way. By gas; `burning` is a round of a mad run |
| `die_back_low`, `die_front_low`, `die_spin_low` | the same for who carries his weapon low (`tube`) and is hit while he goes: it falls from there |
| `blown_up`, `flail`, `crash` | thrown into the air, a round up there, head over heels, and down again: he strikes the ground, is thrown up once more and lies on his back |
| `die_back_2`, `die_back_3`, `crash_2`, `crash_3`, `die_back_low_2`, `die_back_low_3` | the same with another end: he sits down hard, and his trunk goes over; or he goes on one knee and tips over aslant; after a flight (`LIES` in `moves.py`) it goes off to the other side. Arms, legs and head lie elsewhere. So three who fall side by side are not one man three times. `thief`, `sneak` and `bomber` have only their own |
| `die_at_work` | only `lotus` and `case`: shot at the keys he falls over the open case |
| `die_back_empty`, `crash_3_empty` and so on | only for who has a rocket in the mouth of his launcher (`rpg`, `stinger`): each way to fall, and `blown_up` and `flail`, without it, for who has just fired and not loaded yet |
| `free_fall`, `chute_opens`, `hang`, `touch_down` | with the parachute, one after the other. Whose hands are empty has both on its lines |
| `hang_dead`, `die_landed` | shot below the parachute he hangs dead in its straps, and falls in a heap where it sets him down |
| `cheer` | a leap with fist and weapon in the air and two thrusts more |
| `surrender`, `give_up` | he lays down his gun and kneels, and stays so with his hands up (`rifle`), or behind his head (`pilot`, `bare`); a `pilot`, whose hands are empty, is on his knees at once |
| `unpack`, `pack`, `raise_flag` | what the game calls so, whatever it is: the flag of a rifleman (`rifle`), the charge of a `commando` or of a `pistol`, the case that a hacker opens (`case`, `lotus`) |
| `ready`, `strike`; `ready_b`, `strike_b` | a weapon that is no gun: the arm goes back, and it strikes in the first pictures. `b` for a second weapon. A `thrower` throws, a `bomber` lifts the trigger, a `commando` stabs |
| `busy` | he fires, in the game's words, and it is no shot: at the keys of the `case` |
| `climb`, `slide_down` | up a wall, down a rope |
| `hammer`, `carry`, `hold` | a `worker`: with both hands he heaves a hammer as long as himself over his shoulder and lets it come down; else his hands are empty, or he has a crate on them; his `aim` is to go over the ground for mines |

For marching, giving up and for the cheers of its crowds the game has no state: a thing of its films has another movement under `MOVING` or while it stands. So the name of that movement is the word for it (`toldBy` in `src/browser/cratelook.ts`).
