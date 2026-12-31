// Sixteen bases in a ring. Four rivers run from the middle to the edges, mountains stand between the bases, and in front of them lie four towns around a hill with a refinery.

import { MEADOWS } from '../../tools/maps/looks.ts'
import type { MapPlan } from '../../tools/maps/maker.ts'

export const plan: MapPlan = {
  name: 'Ring of Rivers', players: 16, size: 800, seed: 16, symmetry: 'turn4', look: MEADOWS,
  // Around the ring: 1 9 2 10 3 11 4 12 5 13 6 14 7 15 8 16.
  teams: {
    2: [[1, 9, 2, 10, 3, 11, 4, 12], [5, 13, 6, 14, 7, 15, 8, 16]],
    4: [[1, 9, 2, 10], [3, 11, 4, 12], [5, 13, 6, 14], [7, 15, 8, 16]],
    8: [[1, 9], [2, 10], [3, 11], [4, 12], [5, 13], [6, 14], [7, 15], [8, 16]],
  },
  build(map) {
    map.waves()
    map.hill([80, 175], 34, 12)
    map.hill([175, 80], 34, 12)

    map.range([[220, 220], [300, 300], [440, 440]], { width: 24 })
    map.range([[252, 122], [310, 131], [460, 142]], { width: 17, height: 90 })
    map.range([[122, 252], [131, 310], [142, 460]], { width: 17, height: 90 })
    map.plateau([[150, 176], [178, 146], [212, 172], [172, 214]])
    map.way([[132, 132], [166, 166]], { width: 16 })
    map.plateau([[30, 0], [21, 21], [0, 30], [-21, 21], [-30, 0], [-21, -21], [0, -30], [21, -21]], { height: 34, ragged: 2 })
    map.way([[58, 58], [14, 14]], { width: 15 })

    map.river([[0, 74], [14, 150], [-12, 240], [6, 330], [0, 480]])
    map.lake([[-20, 66], [0, 52], [20, 66], [12, 90], [-12, 90]])
    map.ford([6, 172], [16, 178], 13)
    map.ford([-20, 178], [30, 178], 13)

    map.start([310, 62], [1, 3, 5, 7])
    map.start([299, 200], [9, 11, 13, 15])
    map.start([200, 299], [2, 4, 6, 8])
    map.start([62, 310], [10, 12, 14, 16])

    map.town([94, 94], { angle: Math.PI / 4 })
    map.road([[232, 0], [222, 60], [186, 112], [132, 132], [112, 186], [60, 222], [0, 232]])
    map.road([[290, 66], [250, 66], [222, 60]])
    map.road([[282, 190], [240, 154], [186, 112]])
    map.road([[190, 282], [154, 240], [112, 186]])
    map.road([[66, 290], [66, 250], [60, 222]])

    map.tech('TechOilRefinery', [0, 0], 0)
    map.tech('TechHospital', [180, 182])
    map.tech('TechArtilleryPlatform', [60, 128])
    map.tech('TechArtilleryPlatform', [128, 60])
    map.supply([205, 24])
    map.supply([24, 205])
    map.piles([172, 160], 6)

    map.wood([[250, 250], [280, 236], [262, 210], [226, 218]])
    map.wood([[236, 280], [250, 250], [218, 226], [210, 262]])
    map.wood([[150, 30], [185, 40], [190, 14], [150, 8]])
    map.wood([[30, 118], [44, 150], [70, 156], [60, 146]])
    map.wood([[350, 10], [396, 14], [396, -14], [350, -10]])
    map.crops([142, 92], 0.4)
    map.crops([92, 142], 1.2)
    for (const at of [[240, 100], [100, 240], [150, 118], [40, 100], [255, 180], [180, 255]] as const) map.rocks(at)
    map.scatter()
  },
}
