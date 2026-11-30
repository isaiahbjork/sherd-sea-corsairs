// One frozen moment of the game, as the simulation hands it to the renderer every frame.
// The renderer draws ONLY from an object of this shape, so a mock that draws this scene well
// becomes the game's renderer once the live simulation feeds it.
//
// Conventions: the sea is a flat plane, x = metres east, y = metres north.
// Angles are compass degrees: 0 = north, 90 = east, clockwise. Wind `fromDeg` is where it blows FROM.
// Fractions (hull, canvas, sailSet, reload) run 0..1.

export const sampleScene = {
  t: 12.4,                      // seconds since the scene began; drives swell, flags, smoke drift
  day: 14,
  seaName: 'the charted sea',   // name it to suit the art direction

  // The camera follows the player's ship; it may yaw to any compass bearing during play.
  camera: { focusX: 0, focusY: 0, lookDeg: 20, heightM: 95, backM: 175, fovDeg: 52 },

  wind: { fromDeg: 40, knots: 18, gust: 0.3 },
  swell: { heightM: 1.3, periodS: 7, fromDeg: 55 },

  playerId: 'player',
  ships: [
    // The player's ship: big in frame, under full sail, heeling, firing her starboard battery.
    { id: 'player', name: 'PLAYER SHIP', cls: 'brigantine', faction: 'player',
      x: 0, y: 0, headingDeg: 105, heelDeg: 9, speedKn: 7.4, sailSet: 1, hull: 0.82, canvas: 0.9,
      firing: { side: 'starboard', age: 0.25 } },
    // The enemy she is fighting, close on the starboard beam, taking the broadside.
    { id: 'foe', name: 'NEAR ENEMY', cls: 'frigate', faction: 'navy',
      x: 150, y: -95, headingDeg: 285, heelDeg: -6, speedKn: 5.1, sailSet: 0.8, hull: 0.58, canvas: 0.7,
      struck: { age: 0.1, hits: 3 }, onFire: false },
    // A second enemy: only a sail on the horizon, hull-down, closing.
    { id: 'chaser', name: 'FAR ENEMY', cls: 'galleon', faction: 'navy',
      x: -420, y: 2300, headingDeg: 170, heelDeg: 3, speedKn: 6.0, sailSet: 1, hull: 1, canvas: 1 },
    // A small trader far off on the other bow.
    { id: 'trader', name: 'FAR TRADER', cls: 'sloop', faction: 'merchant',
      x: 900, y: 1700, headingDeg: 250, heelDeg: 5, speedKn: 6.5, sailSet: 1, hull: 1, canvas: 1 },
  ],

  // The cannon arc drawn on the water: the firing sector of the loaded battery and where the shot will fall.
  aim: { shipId: 'player', side: 'starboard', arcDeg: 36, rangeM: 190, elevDeg: 7, fallX: 150, fallY: -95, onTarget: true },
  // Balls in the air right now, each on a ballistic arc from muzzle to fall of shot.
  shots: [
    { fromX: 6, fromY: -12, toX: 138, toY: -88, apexM: 15, progress: 0.42, kind: 'round' },
    { fromX: 2, fromY: -14, toX: 147, toY: -99, apexM: 16, progress: 0.55, kind: 'round' },
    { fromX: -2, fromY: -16, toX: 156, toY: -92, apexM: 15, progress: 0.63, kind: 'round' },
    { fromX: -6, fromY: -18, toX: 162, toY: -106, apexM: 17, progress: 0.78, kind: 'round' },
  ],
  splashes: [ { x: 171, y: -118, age: 0.3 }, { x: 128, y: -74, age: 0.6 } ],
  smoke: [ { x: 4, y: -16, age: 0.25, size: 1 }, { x: -3, y: -19, age: 0.4, size: 0.8 } ],

  // Land and hazards near enough to draw on the water.
  land: [
    { name: 'PORT A', kind: 'port', x: -900, y: 1500, radiusM: 260 },
    { name: 'REEF', kind: 'reef', x: 520, y: 420, radiusM: 120 },
    { name: 'ISLE B', kind: 'island', x: 1500, y: 2100, radiusM: 340 },
  ],

  // The sea chart: a grid of squares, charted as the player sails through them.
  chart: {
    cols: 9, rows: 7, cellM: 2500,
    charted: [            // '#' charted, '.' uncharted; row 0 is the northern edge
      '..###....',
      '.#####...',
      '.######..',
      '..#####..',
      '..####...',
      '...##....',
      '.........',
    ],
    playerCol: 4.3, playerRow: 3.4, headingDeg: 105,
    ports: [               // more than one place to go, in more than one direction
      { name: 'PORT A', col: 3, row: 2, known: true, sells: 'rum' },
      { name: 'PORT B', col: 6, row: 1, known: true, sells: 'silk' },
      { name: 'PORT C', col: 2, row: 5, known: true, sells: 'powder' },
      { name: 'PORT D', col: 7, row: 4, known: false, sells: 'sugar' },
      { name: 'PORT E', col: 1, row: 0, known: false, sells: 'iron' },
    ],
    enemies: [ { col: 4.9, row: 3.6 }, { col: 4.1, row: 2.5 } ],
    course: { toPort: 'PORT B' },
    reaches: [ 'north', 'east', 'south', 'west' ], chartedPct: 38,
  },

  // What the panels show.
  hud: {
    banner: 'BROADSIDE! 3 hits on the NEAR ENEMY',
    sail: { windLabel: 'NE 18 kn', point: 'BEAM REACH', drivePct: 92, speedKn: 7.4, canvasPct: 100, inIrons: false },
    crew: { total: 46, morale: 0.78,
      stations: [
        { name: 'SAILS', hands: 16, effect: 'trim +8% speed' },
        { name: 'GUNS', hands: 20, effect: 'reload 4.1 s' },
        { name: 'REPAIR', hands: 10, effect: 'mend +0.6 hull/s' },
      ] },
    cargo: { tons: 34, capacity: 48, speedCostPct: 14, gold: 1840,
      items: [ { good: 'Rum', tons: 12 }, { good: 'Silk', tons: 6 }, { good: 'Powder', tons: 9 }, { good: 'Sugar', tons: 7 } ] },
    ship: { cls: 'brigantine', gunsPerSide: 7, hull: 0.82, canvas: 0.9 },
    guns: { port: { reload: 1 }, starboard: { reload: 0.35 }, shot: 'round', shots: ['round', 'chain', 'grape'] },
    target: { name: 'NEAR ENEMY', cls: 'frigate', hull: 0.58, rangeM: 178 },
    keys: 'A/D helm · W/S canvas · Q/E broadsides · 1 2 3 crew to stations · M chart',
  },
};
