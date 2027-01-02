# The SCUD's missile once it has left its launcher: just the one that lay there (vehicles/scudlauncher.py), plain, or with one or two rings of rockets round it after the launcher has found scrap. One sees it from all sides as it climbs and falls, so nothing is left out below.
from things.hung import File
from things.things import *
from vehicles import scudlauncher

TAIL = -22.2          # where its tail lies on the launcher

class Flying(Thing):
    """What `missiles` of the launcher builds, but only the parts that `names` has, under the names that they have in the air. tail: where its tail is there."""
    def __init__(v, names, tail, nose): v.names = None; super().__init__(size=128, side=.74, bright=1.07, dusty=0., snow=0., army=True); v.names, v.tail, v.nose, v.whole = names, tail, nose, tuple(names.values())
    def on(v, part, turns=False, lean=None, **k): super().on(part if v.names is None else next((v.names[p] for p in ([part] if isinstance(part, str) else part) if p in v.names), ''))
    def settle(v):
        for p in v.pieces: p.places = [put((v.tail - TAIL, 0, -scudlauncher.AXIS)) @ M for M in p.places]
    def after(v, path):
        """A plain closed body throws the shadow: thin fins and rockets side by side would make a comb of it."""
        f = File(path); f.shadow(f.root(), (0, 0, 0), lathe([(v.tail, 0), (v.tail, 1.9), (v.nose - 10, 1.9), (v.nose, 0)], 7, 0.)); f.save()

def flying(names, tail=0., nose=45.8):
    def make():
        v = Flying(names, tail, nose + tail); scudlauncher.missiles(v, False); v.pieces = [p for p in v.pieces if p.part]
        for p in v.pieces: p.paint = swept(p.paint)
        return v
    return make
PLAIN = dict(WEAPONA01='MISSILE', HOUSECOLOR02='HOUSECOLOR02')
ALL = {'uvscudlchr_m': flying(PLAIN), 'uvscudlchr_dm': flying(PLAIN, -19.05), 'uvscudlchr_b': flying(dict(WEAPONB01='WEAPONB01', HOUSECOLOR03='HOUSECOLOR03')), 'uvscudlchr_c': flying(dict(WEAPONC01='WEAPONC01', HOUSECOLOR04='HOUSECOLOR04'), nose=52.)}
