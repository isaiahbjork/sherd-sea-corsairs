// One frozen moment of the game, as the simulation hands it to the renderer every frame.
// The renderer draws ONLY from an object of this shape.
//
// Conventions: the sea is a flat plane, x = metres east, y = metres north.
// Angles are compass degrees: 0 = north, 90 = east, clockwise. Wind `fromDeg` is where it blows FROM.
// Heel is positive to starboard. Fractions (hull, canvas, sailSet, reload) run 0..1.
//
// Setting: the Skerrow Deeps, a cold sea of whaling ports and convoy lanes where the weather is half the fight.
// The brigantine Kittiwake, a free trader turned raider, is on the port tack with the wind on her beam,
// firing her lee (starboard) battery into the revenue frigate Admonition while a two-decker lifts over the horizon.

export const scene = {
  t: 12.4,                      // seconds since the scene began; drives swell, flags, smoke drift
  day: 14,
  seaName: 'The Skerrow Deeps',

  // The camera follows the player's ship; it may yaw to any compass bearing during play.
  // horizonFrac (added): where the horizon sits, as a fraction of the frame height.
  camera: { focusX: -44, focusY: 11, lookDeg: 175, heightM: 120, backM: 200, fovDeg: 56, horizonFrac: 0.235 },

  // Added: ships are drawn larger than life, as on a chart; far sails are lifted onto the horizon.
  shipScale: 2.4,
  horizonContactM: 1400,        // beyond this range a ship is drawn hull-down on the horizon line
  contactMinPx: 46,             // and never smaller than this, so a sail on the horizon stays a sail

  wind: { fromDeg: 40, knots: 18, gust: 0.3 },
  swell: { heightM: 1.3, periodS: 7, fromDeg: 18 },

  // Added: the storm sky. The yellow break in the cloud and the rain curtains, by compass bearing.
  sky: { breakDeg: 157, breakSpanDeg: 86, rain: [ { bearingDeg: 199, widthDeg: 7 }, { bearingDeg: 141, widthDeg: 5 }, { bearingDeg: 171, widthDeg: 3 } ] },

  playerId: 'player',
  ships: [
    // The player's ship: big in frame, under full sail, heeling hard, firing her starboard battery.
    { id: 'player', name: 'Kittiwake', cls: 'brigantine', faction: 'player',
      x: 0, y: 0, headingDeg: 130, heelDeg: 15, speedKn: 7.4, sailSet: 1, hull: 0.82, canvas: 0.9,
      firing: { side: 'starboard', age: 0.25 } },
    // The enemy she is fighting, close on the starboard beam, taking the broadside.
    { id: 'foe', name: 'Admonition', cls: 'frigate', faction: 'navy',
      x: -140, y: -110, headingDeg: 112, heelDeg: 9, speedKn: 5.1, sailSet: 0.8, hull: 0.58, canvas: 0.7,
      struck: { age: 0.1, hits: 3 }, onFire: false },
    // A second enemy: only a sail on the horizon, hull-down, closing.
    { id: 'chaser', name: 'Iron Assize', cls: 'twodecker', faction: 'navy',
      x: -150, y: -2350, headingDeg: 100, heelDeg: 4, speedKn: 6.0, sailSet: 1, hull: 1, canvas: 1 },
    // A small trader far off on the other bow.
    { id: 'trader', name: 'Sally Brine', cls: 'cutter', faction: 'merchant',
      x: 262, y: -560, headingDeg: 124, heelDeg: 8, speedKn: 6.5, sailSet: 1, hull: 1, canvas: 1 },
  ],

  // The cannon arc drawn on the water: the firing sector of the loaded battery and where the shot will fall.
  aim: { shipId: 'player', side: 'starboard', arcDeg: 36, rangeM: 190, elevDeg: 7, fallX: -136, fallY: -104, onTarget: true },
  // Balls in the air right now, each on a ballistic arc from muzzle to fall of shot.
  shots: [
    { fromX: 6, fromY: -18, toX: -106, toY: -112, apexM: 21, progress: 0.42, kind: 'round' },
    { fromX: -2, fromY: -11, toX: -123, toY: -107, apexM: 23, progress: 0.55, kind: 'round' },
    { fromX: -9, fromY: -5, toX: -143, toY: -102, apexM: 22, progress: 0.66, kind: 'round' },
    { fromX: -17, fromY: 2, toX: -162, toY: -97, apexM: 24, progress: 0.8, kind: 'round' },
  ],
  splashes: [ { x: -176, y: -132, age: 0.3 }, { x: -108, y: -78, age: 0.6 } ],
  smoke: [ { x: 5, y: -19, age: 0.25, size: 1 }, { x: -3, y: -12, age: 0.32, size: 0.9 },
           { x: -10, y: -6, age: 0.4, size: 1 }, { x: -18, y: 1, age: 0.5, size: 0.8 } ],

  // Land and hazards near enough to draw on the water.
  land: [
    { name: 'Keldness', kind: 'port', x: 1450, y: -2835, radiusM: 330 },
    { name: 'The Flensers', kind: 'reef', x: 318, y: -268, radiusM: 52 },
    { name: 'Ullsey', kind: 'island', x: -1060, y: -3250, radiusM: 300 },
  ],

  // Added: marks printed on the water. Graticule origin in degrees and minutes, line spacing, the compass rose.
  chartMarks: { latDeg: 61, latMin: 20, lonDeg: 4, lonMin: 10, gridM: 60, rose: { x: 14, y: 66, radiusM: 17 } },

  // The sea chart: a grid of squares, charted as the player sails through them.
  chart: {
    cols: 9, rows: 7, cellM: 2500,
    charted: [            // '#' charted, '.' uncharted; row 0 is the northern edge
      '.###.....',
      '.#####...',
      '..######.',
      '..#####..',
      '...####..',
      '....#....',
      '.........',
    ],
    playerCol: 4.3, playerRow: 3.4, headingDeg: 130,
    ports: [               // more than one place to go, in more than one direction
      { name: 'Keldness', col: 1.6, row: 0.9, known: true, sells: 'whale oil' },
      { name: 'Brinewick', col: 7.3, row: 2.6, known: true, sells: 'baleen' },
      { name: 'Holmgar', col: 5.6, row: 4.7, known: true, sells: 'powder' },
      { name: 'Ullsey', col: 1.3, row: 4.4, known: false, sells: 'salt cod' },
      { name: 'Skarrow', col: 3.1, row: 6.2, known: false, sells: 'iron' },
    ],
    enemies: [ { col: 4.0, row: 3.75 }, { col: 4.2, row: 4.4 } ],
    course: { toPort: 'Holmgar' },
    reaches: [ 'north', 'east', 'south', 'west' ], chartedPct: 38,
  },

  // What the panels show.
  hud: {
    banner: 'BROADSIDE! 3 hits on the Admonition',
    sail: { windLabel: 'NE 18 kn', point: 'BEAM REACH', drivePct: 92, speedKn: 7.4, canvasPct: 100, inIrons: false },
    crew: { total: 46, morale: 0.78,
      stations: [
        { name: 'SAILS', hands: 16, effect: 'trim +8% speed' },
        { name: 'GUNS', hands: 20, effect: 'reload 4.1 s' },
        { name: 'REPAIR', hands: 10, effect: 'mend +0.6 hull/s' },
      ] },
    cargo: { tons: 34, capacity: 48, speedCostPct: 14, gold: 1840,
      items: [ { good: 'Whale oil', tons: 12 }, { good: 'Baleen', tons: 6 }, { good: 'Powder', tons: 9 }, { good: 'Salt cod', tons: 7 } ] },
    ship: { cls: 'brigantine', gunsPerSide: 7, hull: 0.82, canvas: 0.9 },
    guns: { port: { reload: 1 }, starboard: { reload: 0.35 }, shot: 'round', shots: ['round', 'chain', 'grape'] },
    target: { name: 'Admonition', cls: 'frigate', hull: 0.58, rangeM: 178 },
    contact: { shipId: 'chaser', label: 'ENEMY SAIL ON THE HORIZON' },   // added: which far ship the horizon callout names
    keys: 'A/D helm · W/S canvas · Q/E broadsides · 1 2 3 crew · M chart',
  },
};
