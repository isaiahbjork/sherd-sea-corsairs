// One frozen moment of the game, as the simulation hands it to the renderer every frame.
// The renderer draws ONLY from an object of this shape.
//
// Conventions: the sea is a flat plane, x = metres east, y = metres north.
// Angles are compass degrees: 0 = north, 90 = east, clockwise. Wind `fromDeg` is where it blows FROM.
// Fractions (hull, canvas, sailSet, reload) run 0..1. heelDeg is positive to starboard.

export const scene = {
  t: 12.4,                      // seconds since the scene began; drives swell, flags, smoke drift
  day: 14,
  seaName: 'THE SHERD SEA',

  // The camera follows the player's ship, leading a little toward her target; it may yaw to any bearing.
  // Added: horizonM (distance of the sea's horizon), horizonFrac (where the horizon sits in the frame),
  // shipScale (ships are drawn larger than the sea's scale so a fight fits the frame).
  camera: { focusX: 46, focusY: -6, lookDeg: 20, heightM: 132, backM: 280, fovDeg: 52,
    horizonM: 2300, horizonFrac: 0.245, shipScale: 3.5 },

  // Added: the black sun and the gulls, by compass bearing and altitude.
  sky: { sunBearingDeg: 3, sunAltDeg: 6.2,
    birds: [ { bearingDeg: 21, altDeg: 5.6, span: 6 }, { bearingDeg: 23.5, altDeg: 4.4, span: 4.5 }, { bearingDeg: 18.5, altDeg: 3.9, span: 4 } ] },

  wind: { fromDeg: 265, knots: 18, gust: 0.3 },
  swell: { heightM: 1.3, periodS: 7, fromDeg: 215 },

  playerId: 'player',
  ships: [
    // The player's ship: big in frame, under full sail on a beam reach, heeling, firing her starboard battery.
    { id: 'player', name: "GORGON'S WINK", cls: 'brigantine', faction: 'player',
      x: 0, y: 0, headingDeg: 355, heelDeg: 8, speedKn: 7.4, sailSet: 1, hull: 0.82, canvas: 0.9,
      firing: { side: 'starboard', age: 0.25 } },
    // The enemy she is fighting, close on the starboard beam, taking the broadside.
    { id: 'foe', name: 'BRAZEN ORACLE', cls: 'xebec', faction: 'navy',
      x: 172, y: -20, headingDeg: 351, heelDeg: 6, speedKn: 5.1, sailSet: 0.8, hull: 0.58, canvas: 0.7,
      struck: { age: 0.1, hits: 3 }, onFire: false },
    // A second enemy: only a sail on the horizon, hull-down, closing.
    { id: 'chaser', name: 'BRONZE TITHE', cls: 'galleon', faction: 'navy',
      x: 1180, y: 1678, headingDeg: 84, heelDeg: 3, speedKn: 6.0, sailSet: 1, hull: 1, canvas: 1 },
    // A small trader far off on the other bow.
    { id: 'trader', name: 'FIG AND HONEY', cls: 'sloop', faction: 'merchant',
      x: 44, y: 1772, headingDeg: 322, heelDeg: 5, speedKn: 6.5, sailSet: 1, hull: 1, canvas: 1 },
  ],

  // The cannon arc drawn on the water: the firing sector of the loaded battery and where the shot will fall.
  aim: { shipId: 'player', side: 'starboard', arcDeg: 36, rangeM: 190, elevDeg: 7, fallX: 157, fallY: -22, onTarget: true },
  // Balls in the air right now, each on a ballistic arc from muzzle to fall of shot.
  shots: [
    { fromX: 12, fromY: 30, toX: 152, toY: 14, apexM: 34, progress: 0.42, kind: 'round' },
    { fromX: 14, fromY: 11, toX: 155, toY: -10, apexM: 37, progress: 0.55, kind: 'round' },
    { fromX: 15, fromY: -8, toX: 158, toY: -34, apexM: 35, progress: 0.66, kind: 'round' },
    { fromX: 17, fromY: -27, toX: 162, toY: -58, apexM: 38, progress: 0.8, kind: 'round' },
  ],
  splashes: [ { x: 118, y: -52, age: 0.3 }, { x: 214, y: 6, age: 0.6 } ],
  smoke: [ { x: 20, y: 30, age: 0.25, size: 1 }, { x: 22, y: 11, age: 0.3, size: 0.9 },
    { x: 23, y: -8, age: 0.25, size: 1 }, { x: 25, y: -27, age: 0.4, size: 0.8 } ],

  // Land and hazards near enough to draw on the water.
  land: [
    { name: 'ORICHA', kind: 'port', x: 560, y: 1800, radiusM: 250 },
    { name: 'THE POTSHERDS', kind: 'reef', x: -70, y: 560, radiusM: 80 },
    { name: 'MELANTHE', kind: 'island', x: -254, y: 2093, radiusM: 300 },
    { name: 'KILN ROCK', kind: 'island', x: 1503, y: 1454, radiusM: 110 },
  ],

  // Added: the chart marks painted on the water itself. One minute of arc is `minuteM` metres of sea.
  chartMarks: {
    originLatDeg: 36.5, originLonDeg: 24.2, minuteM: 100, graticuleMin: 2,
    rose: { x: 120, y: -150, radiusM: 46 },
    course: { toX: 560, toY: 1800, label: 'COURSE 017° FOR ORICHA' },
  },
  // Added: dolphins running with the ships (decoration that moves with the swell).
  dolphins: [ { x: -62, y: -92, headingDeg: 350, phase: 0.2 }, { x: -84, y: -118, headingDeg: 350, phase: 0.55 },
    { x: 262, y: 130, headingDeg: 300, phase: 0.8 } ],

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
    playerCol: 4.3, playerRow: 3.4, headingDeg: 355,
    ports: [               // more than one place to go, in more than one direction
      { name: 'KALYDRA', col: 2, row: 1, known: true, sells: 'oil' },
      { name: 'ORICHA', col: 5, row: 2, known: true, sells: 'bronze' },
      { name: 'OINARA', col: 2, row: 4, known: true, sells: 'wine' },
      { name: 'PYRRHEA', col: 4, row: 5, known: true, sells: 'powder' },
      { name: 'THESME', col: 7, row: 4, known: false, sells: 'dye' },
      { name: 'MELANTHE', col: 6, row: 0, known: false, sells: 'tin' },
    ],
    enemies: [ { col: 4.95, row: 3.55 }, { col: 4.8, row: 2.75 } ],
    course: { toPort: 'ORICHA' },
    reaches: [ 'north', 'east', 'south', 'west' ], chartedPct: 38,
  },

  // What the panels show.
  hud: {
    banner: 'BROADSIDE! 3 hits on the BRAZEN ORACLE',
    sail: { windLabel: 'W 18 kn', point: 'BEAM REACH', drivePct: 92, speedKn: 7.4, canvasPct: 100, inIrons: false },
    crew: { total: 46, morale: 0.78,
      stations: [
        { name: 'SAILS', hands: 16, effect: 'trim +8% speed' },
        { name: 'GUNS', hands: 20, effect: 'reload 4.1 s' },
        { name: 'REPAIR', hands: 10, effect: 'mend +0.6 hull/s' },
      ] },
    cargo: { tons: 34, capacity: 48, speedCostPct: 14, gold: 1840,
      items: [ { good: 'Oil', tons: 12 }, { good: 'Wine', tons: 9 }, { good: 'Bronze', tons: 7 }, { good: 'Dye', tons: 6 } ] },
    ship: { cls: 'brigantine', gunsPerSide: 7, hull: 0.82, canvas: 0.9 },
    guns: { port: { reload: 1 }, starboard: { reload: 0.35 }, shot: 'round', shots: ['round', 'chain', 'grape'] },
    target: { name: 'BRAZEN ORACLE', cls: 'xebec', hull: 0.58, rangeM: 172 },
    // Added: the sail on the horizon the lookout has called, for its callout tag.
    sighting: { shipId: 'chaser', rangeNm: 1.1 },
    keys: 'A/D helm · W/S canvas · Q/E broadsides · 1 2 3 crew · M chart',
  },
};
