// The ready sets of rules/, written by tools/packs.ts.

export const READY: readonly string[] = [
  "// What people agree on when they play against each other. docs/pro-rules.md says exactly what each of these does.\n{\n  name: \"Usual\", version: 1, for: \"both\",\n  pro: {\n    noSuperweapons: true,\n    silos: 1,             // China and its Tank General may have one all the same, for its upgrades\n    oneCannon: true,      // and the Superweapon General one particle cannon\n    noAuroras: true,\n    noDemoBikes: true,\n    noDemolitions: true,\n    noNukeMigs: true,\n  },\n}\n",
  "// \"Usual\", and what only hurts when many play against each other\n{\n  name: \"Free for all\", version: 1, for: \"both\",\n  pro: {\n    noSuperweapons: true, silos: 1, oneCannon: true, noAuroras: true, noDemoBikes: true, noDemolitions: true, noNukeMigs: true,\n    noStealthComanches: true,\n    combatChinooks: 2,\n    carpetBombing: 3,     // from three stars on\n  },\n}\n",
  "// \"Free for all\" without the one cannon, and with the Demolitions upgrade\n{\n  name: \"Teams\", version: 1, for: \"both\",\n  pro: {\n    noSuperweapons: true, silos: 1, noAuroras: true, noDemoBikes: true, noNukeMigs: true, noStealthComanches: true,\n    combatChinooks: 2,\n    carpetBombing: 3,\n  },\n}\n",
]
