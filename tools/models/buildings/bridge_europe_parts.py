# The stone bridges of Europe (docs/buildings.md, "Bridges"): those of the desert in grey and brown, broad and narrow, without lines and with them. In snow it is the same bridge, and the drawing lays the snow on.
from buildings.bridge_parts import *

GREY = dict(rubbed=.45, way=rgb(126, 114, 92), cope=rgb(150, 138, 110), wall=rgb(122, 102, 77), ring=rgb(154, 140, 112), sand=rgb(120, 110, 88), sandy=.4, pale=rgb(168, 158, 136), dark=rgb(66, 54, 40), stone=rgb(126, 122, 102), earth=(rgb(136, 122, 96), rgb(108, 96, 76)))
RUTS = ((-33., 6.6, 1.9, .62, None), (-16.5, 6.6, 2.1, 1., None), (-33., 6.6, 1.7, .5, (-16.5, .12, .88)), (9., 4.3, 1.2, .55, None), (26., 6.7, 2.2, .95, None), (38.5, 4.4, 1.2, .5, None))        # of the broad bridge in snow: `snowed`
YELLOW, WHITE = rgb(208, 176, 104), rgb(208, 206, 196)
def lines(lanes):
    """Two yellow lines in the middle, a white one at each side, and with four lanes dashes between them, all worn"""
    def marks(s, b, c):
        side = np.abs(c.y - s.mid); line = lambda at, wide=.5: np.exp(-(np.maximum(np.abs(side - at) - wide, 0) / .16) ** 2); fade = .5 + .5 * step(.3, .62, cloud(b.loop(c), .4, 7, 2)); c.lay(.8 * fade * line(1.05), YELLOW); c.lay(.66 * fade * line(s.step - 2.4), WHITE)
        if lanes == 4: n, u = b.turn(c.x, b.even(16.)); c.lay(.74 * fade * step(.05, .08, u) * step(.5, .47, u) * line(s.step / 2), WHITE)
    return marks
class Europe(Stone):
    def __init__(s, lined=0, **k): super().__init__(**{**GREY, **k}); s.marks = (lambda b, c, f=lines(lined): f(s, b, c)) if lined else None
def broad(lined=0, **k): return Europe(lined, **{'ends': (-105.3, -31.3, 31.35, 104.3), **k})
def narrow(lined=0, **k): return Europe(lined, **{'ends': (-105.2, -32.3, 32.4, 105.1), 'y': (-34., 43.1), 'pave': 3.4, 'tracks': (-17., 18.), 'rubbed': .36, 'way': rgb(112, 101, 80), 'pale': rgb(148, 138, 116), 'broken': (-105.6, -47., 54., 105.5), 'lit': 1.34, **k})
def snowy(make, **k): return make(**{'winter': RUTS, **k})
