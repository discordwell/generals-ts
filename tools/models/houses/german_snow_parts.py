# The German houses as they stand in snow (german_parts.py, `seasons`): the same programs, each state with `_snow`. They are a family of their own for make.py, so that a map in snow has one picture with the roofs of winter on it, and a map in summer does not carry them.
from houses import german_parts

HOUSES = {house: how + ''.join(f' {state}_snow' for state in german_parts.STATES) for house, how in german_parts.HOUSES.items() if 'whole' not in how}
