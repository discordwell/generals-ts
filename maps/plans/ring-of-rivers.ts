// Sixteen bases in a ring. Four rivers run from the middle to the edges, mountains stand between the bases, and in front of them lie four towns around a hill with a refinery.

import { MEADOWS } from '../../tools/maps/looks.ts'
import type { MapPlan } from '../../tools/maps/maker.ts'
import type { Point } from '../../tools/maps/shape.ts'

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
    map.start([299, 200], [9, 11, 13, 15], { oil: [[0.75, 54]] })
    map.start([200, 299], [2, 4, 6, 8])
    map.start([62, 310], [10, 12, 14, 16], { oil: [[0.75, 54]] })

    map.town([94, 94], { angle: Math.PI / 4, empty: 0.05 })
    map.town([250, 46], { angle: Math.PI / 2, columns: 2, rows: 1 })
    map.town([46, 250], { columns: 2, rows: 1 })
    map.road([[132, 132], [112, 186], [60, 222], [0, 232], [-60, 222], [-112, 186], [-132, 132]])
    map.road([[268, 66], [246, 65], [222, 60]])
    map.road([[266, 176], [240, 154], [186, 112]])
    map.road([[176, 266], [154, 240], [112, 186]])
    map.road([[66, 268], [65, 246], [60, 222]])

    map.tech('TechOilRefinery', [0, 0], 0)
    map.tech('TechHospital', [180, 182])
    map.tech('TechArtilleryPlatform', [60, 128])
    map.tech('TechArtilleryPlatform', [128, 60])
    // What a match with the pro rule for it lets each player build on the hill: two guns beside the refinery, and none on the ways up.
    map.area('Limit 2 defences: Hilltop', Array.from({ length: 8 }, (_, n): Point => [29 * Math.cos((n * Math.PI) / 4), 29 * Math.sin((n * Math.PI) / 4)]))
    for (const [name, x, y] of [['north-east', 1, 1], ['north-west', -1, 1], ['south-west', -1, -1], ['south-east', 1, -1]] as const) {
      map.area(`Limit 0 defences: Way up from the ${name}`, [[28 * x, 14 * y], [67 * x, 53 * y], [53 * x, 67 * y], [14 * x, 28 * y]])
    }
    map.supply([205, 24])
    map.supply([24, 205])
    map.piles([172, 160], 6)

    // Woods along the foot of the mountains, on the hills and on the banks. They stand in nobody's way.
    for (const outline of [
      [[250, 250], [286, 244], [270, 206], [226, 206]], [[244, 286], [250, 250], [206, 226], [206, 270]], [[330, 262], [400, 340], [400, 300], [350, 240]], [[262, 330], [340, 400], [300, 400], [240, 350]],
      [[262, 104], [330, 112], [400, 118], [400, 100], [330, 96]], [[262, 150], [330, 156], [400, 164], [400, 150], [330, 146]], [[104, 262], [112, 330], [118, 400], [100, 400], [96, 330]], [[150, 262], [156, 330], [164, 400], [150, 400], [146, 330]],
      [[150, 30], [190, 46], [200, 16], [150, 4]], [[30, 118], [44, 156], [78, 160], [64, 140]], [[118, 30], [156, 44], [160, 78], [140, 64]], [[345, 14], [400, 18], [400, -18], [345, -14]], [[14, 120], [26, 160], [40, 200], [28, 210], [10, 160]],
      [[-34, 240], [-24, 330], [-20, 400], [-40, 400], [-46, 330]], [[60, 20], [78, 40], [70, 60], [46, 40]],
    ] as Point[][]) map.wood(outline, { density: 0.13 })
    map.crops([142, 92], 0.4)
    map.crops([92, 142], 1.2)
    for (const at of [[240, 100], [100, 240], [150, 118], [40, 100], [255, 180], [180, 255]] as const) map.rocks(at)
    for (const at of [[52, 18], [20, 58], [44, 50], [150, 20]] as const) map.scorch(at, 5)
    map.scatter({ density: 0.003 })
  },
}
