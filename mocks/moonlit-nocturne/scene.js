// One frozen moment of the game, as the simulation hands it to the renderer every frame.
// The renderer draws ONLY from an object of this shape.
//
// Conventions: the sea is a flat plane, x = metres east, y = metres north.
// Angles are compass degrees: 0 = north, 90 = east, clockwise. Wind `fromDeg` is where it blows FROM.
// Fractions (hull, canvas, sailSet, reload) run 0..1. heelDeg is positive when she leans to starboard.

export const scene = {
  t: 12.4,                      // seconds since the scene began; drives swell, flags, smoke drift
  day: 14,                      // shown as "Night 14": these corsairs only sail after moonrise
  seaName: 'THE WANE',

  // The camera follows the player's ship; it may yaw to any compass bearing during play.
  // `horizon` (added) is how far down the frame the horizon line sits, 0..1.
  camera: { focusX: -18, focusY: 3, lookDeg: 190, heightM: 40, backM: 83, fovDeg: 60, horizon: 0.242 },

  // Added: the moon that lights everything. Bearing and altitude are in the sky, so she stays put as the camera yaws.
  moon: { bearingDeg: 179, altDeg: 3.4, radiusDeg: 5.8, phase: 'full' },

  wind: { fromDeg: 45, knots: 18, gust: 0.3 },
  swell: { heightM: 1.3, periodS: 7, fromDeg: 55 },

  playerId: 'player',
  ships: [
    // The player's ship: a smuggling brigantine on a beam reach, port tack, firing her starboard battery.
    { id: 'player', name: 'PALE VESPER', cls: 'brigantine', faction: 'owlers', hostile: false,
      x: 0, y: 0, headingDeg: 135, heelDeg: 9, speedKn: 7.4, sailSet: 1, hull: 0.82, canvas: 0.9,
      firing: { side: 'starboard', age: 0.25 } },
    // The revenue cutter she is fighting, close under her starboard beam, taking the broadside.
    { id: 'foe', name: 'WARRANT', cls: 'cutter', faction: 'revenue', hostile: true,
      x: -103, y: -85, headingDeg: 100, heelDeg: 7, speedKn: 5.1, sailSet: 1, hull: 0.58, canvas: 0.7,
      struck: { age: 0.1, hits: 3 }, onFire: false },
    // A second enemy: only a sail on the horizon, hull-down in the moon's eye, closing.
    { id: 'chaser', name: 'ASSIZE', cls: 'frigate', faction: 'revenue', hostile: true,
      x: 14.5, y: -2215, headingDeg: 120, heelDeg: 4, speedKn: 6.0, sailSet: 1, hull: 1, canvas: 1 },
    // A small trader far off on the other bow.
    { id: 'trader', name: 'PLOVER', cls: 'lugger', faction: 'merchant', hostile: false,
      x: -1000, y: -1533, headingDeg: 122, heelDeg: 5, speedKn: 6.5, sailSet: 1, hull: 1, canvas: 1 },
  ],

  // The cannon arc drawn on the water: the firing sector of the loaded battery and where the shot will fall.
  aim: { shipId: 'player', side: 'starboard', arcDeg: 36, rangeM: 190, elevDeg: 7, fallX: -103, fallY: -85, onTarget: true },
  // Balls in the air right now, each on a ballistic arc from muzzle to fall of shot.
  shots: [
    { fromX: -8.6, fromY: 2.7, toX: -110, toY: -83, apexM: 11, progress: 0.38, kind: 'round' },
    { fromX: -5.8, fromY: -0.1, toX: -104, toY: -85, apexM: 12, progress: 0.52, kind: 'round' },
    { fromX: -3.0, fromY: -3.0, toX: -98, toY: -87, apexM: 11, progress: 0.66, kind: 'round' },
    { fromX: -0.1, fromY: -5.8, toX: -93, toY: -92, apexM: 12, progress: 0.82, kind: 'round' },
  ],
  splashes: [ { x: -119, y: -100, age: 0.3 }, { x: -86, y: -71, age: 0.6 } ],
  smoke: [ { x: -9.5, y: 1.2, age: 0.25, size: 1 }, { x: -4.5, y: -3.6, age: 0.4, size: 0.8 }, { x: -1, y: -7, age: 0.3, size: 0.9 } ],

  // Land and hazards near enough to draw on the water. `lights` (added) = harbour lanterns shown at night.
  land: [
    { name: 'DIMSEY', kind: 'port', x: -750, y: -4000, radiusM: 330, lights: 3 },
    { name: 'THE KNUCKLES', kind: 'reef', x: 48, y: -176, radiusM: 20 },
    { name: 'CANDLE ISLE', kind: 'island', x: 510, y: -2464, radiusM: 400, lights: 0 },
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
      '....#....',
      '.........',
    ],
    playerCol: 4.3, playerRow: 3.4, headingDeg: 135,
    ports: [               // more than one place to go, in more than one direction
      { name: 'Dimsey', col: 4, row: 5, known: true, sells: 'brandy' },
      { name: 'Owlgate', col: 2, row: 1, known: true, sells: 'lace' },
      { name: 'Tallowick', col: 6, row: 2, known: true, sells: 'powder' },
      { name: 'Lanthorn', col: 7, row: 4, known: false, sells: 'tea' },
      { name: 'Saltmoth', col: 1, row: 4, known: false, sells: 'iron' },
      { name: 'Marrow', col: 5, row: 0, known: false, sells: 'salt' },
    ],
    enemies: [ { col: 4.26, row: 3.44 }, { col: 4.31, row: 4.3 } ],
    course: { toPort: 'Dimsey' },
    reaches: [ 'north', 'east', 'south', 'west' ], chartedPct: 38,
    // Added: what the graticule on the water is labelled with, and where the compass rose and sea name lie.
    graticule: { stepM: 25, latDeg: 49, latMin: 12, lonDeg: 2, lonMin: 41 },
    rose: { x: -30, y: 40, radiusM: 9 },
    nameAt: { x: 96, y: -96, letterM: 13 },
  },

  // What the panels show.
  hud: {
    banner: 'BROADSIDE! 3 hits on the Warrant',
    sail: { windLabel: 'NE 18 kn', point: 'BEAM REACH', tack: 'port tack', drivePct: 92, speedKn: 7.4, canvasPct: 100, inIrons: false },
    crew: { total: 46, morale: 0.78,
      stations: [
        { name: 'SAILS', hands: 16, effect: 'trim +8% speed' },
        { name: 'GUNS', hands: 20, effect: 'reload 4.1 s' },
        { name: 'REPAIR', hands: 10, effect: 'mend +0.6 hull/s' },
      ] },
    cargo: { tons: 34, capacity: 48, speedCostPct: 14, gold: 1840, coin: 'guineas',
      items: [ { good: 'Brandy', tons: 12 }, { good: 'Lace', tons: 6 }, { good: 'Powder', tons: 9 }, { good: 'Tea', tons: 7 } ] },
    ship: { cls: 'brigantine', gunsPerSide: 7, hull: 0.82, canvas: 0.9 },
    guns: { port: { reload: 1 }, starboard: { reload: 0.35 }, shot: 'round', shots: ['round', 'chain', 'grape'] },
    target: { name: 'WARRANT', cls: 'revenue cutter', hull: 0.58, rangeM: 134 },
    keys: 'A/D helm · W/S canvas · Q/E broadsides · 1 2 3 crew · M chart',
  },
};
