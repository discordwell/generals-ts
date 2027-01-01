# A ghost of our own (packs/wizards): a sheet with two holes and a mouth, in rags below. It has no feet, so nobody hears it come.
from magic_parts import *

REPLACES, CARRIES = '', 'bare'
PLAIN = True          # as the pictures of his pack show him
CHOICES = {}
SHEET = rgb(226, 232, 236)

def make(eyes=rgb(18, 22, 34), glow=None):
    m = Man(cloth=(SHEET, SHEET, SHEET)); sheet(m, SHEET, eyes, glow); loose_arms(m, SHEET); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 30), ('cheer', .8, 30), ('run', .5, 200), ('hurt', .1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', .5, 30), ('free_fall', 0, 30)]]
