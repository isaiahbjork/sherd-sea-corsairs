// One frozen moment of the game, as the simulation hands it to the renderer every frame.
// The renderer draws ONLY from an object of this shape.
//
// Conventions: the sea is a flat plane, x = metres east, y = metres north.
// Angles are compass degrees: 0 = north, 90 = east, clockwise. Wind `fromDeg` is where it blows FROM.
// Fractions (hull, canvas, sailSet, reload) run 0..1. `heelDeg` is positive when she leans to starboard.

export const scene = {
  t: 12.4,                      // seconds since the scene began; drives swell, flags, smoke drift
  day: 14,
  gameName: 'TEGELZEE',
  seaName: 'the Tegelzee',      // "the tile sea": a shallow northern sea of sandbanks and trading towns

  // The camera follows the player's ship; it may yaw to any compass bearing during play.
  // Added: horizonFrac (where the horizon sits in the frame), focusScreenX (where the focus sits across
  // the frame), minShipPxPerM (far ships are enlarged to at least this, so a sail on the horizon reads).
  camera: { focusX: 0, focusY: 0, lookDeg: 180, heightM: 46, backM: 112, fovDeg: 52,
    horizonFrac: 0.235, focusScreenX: 0.326, minShipPxPerM: 0.9 },

  wind: { fromDeg: 40, knots: 18, gust: 0.3 },
  swell: { heightM: 1.3, periodS: 7, fromDeg: 20 },

  shipScale: 1.5,               // added: ships are drawn this much larger than life, as in any sailing game

  playerId: 'player',
  ships: [
    // The player's privateer: big in frame, wind on her port beam, heeling, firing her starboard battery.
    { id: 'player', name: 'DE BLAUWE VOS', cls: 'brigantijn', faction: 'player',
      x: 0, y: 0, headingDeg: 130, heelDeg: 9, speedKn: 7.4, sailSet: 1, hull: 0.82, canvas: 0.9,
      firing: { side: 'starboard', age: 0.25 } },
    // The enemy she is fighting, close on the starboard beam, taking the broadside.
    { id: 'foe', name: 'STORMVINK', cls: 'fregat', faction: 'navy',
      x: -130, y: -109, headingDeg: 105, heelDeg: 6, speedKn: 5.1, sailSet: 0.8, hull: 0.58, canvas: 0.7,
      struck: { age: 0.1, hits: 3 }, onFire: false },
    // A second enemy: only a sail on the horizon, hull-down, closing.
    { id: 'chaser', name: 'WINTERKONING', cls: 'spiegelschip', faction: 'navy',
      x: -760, y: -2188, headingDeg: 112, heelDeg: 3, speedKn: 6.0, sailSet: 1, hull: 1, canvas: 1 },
    // A trader far off on the other bow.
    { id: 'trader', name: 'GOUDEN HARING', cls: 'fluyt', faction: 'merchant',
      x: 318, y: -1700, headingDeg: 118, heelDeg: 4, speedKn: 6.5, sailSet: 1, hull: 1, canvas: 1 },
  ],

  // The cannon arc drawn on the water: the firing sector of the loaded battery and where the shot will fall.
  aim: { shipId: 'player', side: 'starboard', arcDeg: 36, rangeM: 190, elevDeg: 7, fallX: -130, fallY: -103, onTarget: true },
  // Balls in the air right now, each on a ballistic arc from muzzle to fall of shot.
  shots: [
    { fromX: 2.7, fromY: -10.8, toX: -116, toY: -105, apexM: 15, progress: 0.42, kind: 'round' },
    { fromX: -1.9, fromY: -6.9, toX: -124, toY: -103, apexM: 16, progress: 0.55, kind: 'round' },
    { fromX: -6.5, fromY: -3.0, toX: -133, toY: -101, apexM: 15, progress: 0.63, kind: 'round' },
    { fromX: -11.1, fromY: 0.8, toX: -142, toY: -98, apexM: 17, progress: 0.78, kind: 'round' },
  ],
  splashes: [ { x: -154, y: -84, age: 0.3 }, { x: -101, y: -131, age: 0.6 } ],
  smoke: [
    { x: 0.5, y: -13.5, age: 0.25, size: 1 }, { x: -4.5, y: -9.5, age: 0.3, size: 0.85 },
    { x: -9.5, y: -5.5, age: 0.35, size: 0.95 }, { x: -14, y: -1.5, age: 0.4, size: 0.8 },
  ],

  // Land and hazards near enough to draw on the water.
  land: [
    { name: 'SCHELPENBURG', kind: 'port', x: 500, y: -5250, radiusM: 420 },
    { name: 'ROODZAND', kind: 'reef', x: 118, y: -236, radiusM: 46 },       // a drying sandbank
    { name: 'MEEUWENOORD', kind: 'island', x: -2150, y: -3100, radiusM: 380 },
  ],

  // Added: the sea is a wall of tiles. Sailing within sight of a tile glazes it (paints its water);
  // tiles never seen stay blank white. `track` is where she has sailed.
  tiles: {
    sizeM: 24, sightM: 262, majorEvery: 2,
    track: [ [0, 0], [-115, 96], [-230, 193], [-345, 289] ],
    north: { deg: 56, min: 12 }, east: { deg: 3, min: 41 },   // the graticule label of the joint through 0,0
    rose: { x: -12, y: 36, radiusM: 10.5 },                     // a compass-rose tile
  },

  // The sea chart: a grid of squares, charted (glazed) as the player sails through them.
  chart: {
    cols: 9, rows: 7, cellM: 2500,
    charted: [            // '#' charted, '.' uncharted; row 0 is the northern edge
      '.........',
      '..###....',
      '.#####...',
      '.######..',
      '..#####..',
      '..#####..',
      '.........',
    ],
    playerCol: 4.3, playerRow: 3.4, headingDeg: 130,
    ports: [               // more than one place to go, in more than one direction (tagSide added: label placement)
      { name: 'Marlendam', col: 2, row: 2, known: true, sells: 'genever', tagSide: 'n' },
      { name: 'Oosterkaag', col: 6, row: 5, known: true, sells: 'lace', tagSide: 's' },
      { name: 'Schelpenburg', col: 4, row: 5, known: true, sells: 'powder', tagSide: 'sw' },
      { name: 'Zevenmolen', col: 7, row: 1, known: false, sells: 'tiles', tagSide: 'n' },
      { name: 'Tinnegat', col: 0, row: 4, known: false, sells: 'salt', tagSide: 'se' },
    ],
    enemies: [ { col: 4.75, row: 3.75 }, { col: 3.9, row: 4.5 } ],
    course: { toPort: 'Oosterkaag' },
    reaches: [ 'north', 'east', 'south', 'west' ], chartedPct: 38,
  },

  // What the panels show.
  hud: {
    banner: 'BROADSIDE! 3 hits on the Stormvink',
    sail: { windLabel: 'NE 18 kn', point: 'BEAM REACH', drivePct: 92, speedKn: 7.4, canvasPct: 100, inIrons: false },
    crew: { total: 46, morale: 0.78,
      stations: [
        { name: 'SAILS', hands: 16, effect: 'trim +8% speed' },
        { name: 'GUNS', hands: 20, effect: 'reload 4.1 s' },
        { name: 'REPAIR', hands: 10, effect: 'mend +0.6 hull/s' },
      ] },
    cargo: { tons: 34, capacity: 48, speedCostPct: 14, gold: 1840,
      items: [ { good: 'Genever', tons: 12 }, { good: 'Lace', tons: 6 }, { good: 'Powder', tons: 9 }, { good: 'Tiles', tons: 7 } ] },
    ship: { cls: 'brigantijn', gunsPerSide: 7, hull: 0.82, canvas: 0.9 },
    guns: { port: { reload: 1 }, starboard: { reload: 0.35 }, shot: 'round', shots: ['round', 'chain', 'grape'] },
    target: { name: 'STORMVINK', cls: 'fregat', hull: 0.58, rangeM: 170 },
    keys: 'A/D helm · W/S canvas · Q/E broadsides · 1 2 3 crew · M chart',
  },
};
