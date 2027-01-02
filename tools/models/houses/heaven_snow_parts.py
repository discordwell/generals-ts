# The Temple of Heaven as it stands in snow (landmarks_parts.py, `seasons`): the same programs, each state with `_snow`. They are a family of their own for make.py, so that a map in snow has one picture with the roofs of winter on it, and a map in summer does not carry them. What has fallen has no winter in the game.
from houses import heaven_parts

HOUSES = {house: how + ''.join(f' {state}_snow' for state in ('whole', 'damaged', 'ruin')) for house, how in heaven_parts.HOUSES.items()}
