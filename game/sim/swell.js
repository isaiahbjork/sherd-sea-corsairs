// The swell: long waves running down from the wind. Every ship rides it, rising and pitching as the
// crests pass under her, but it never touches her heading: the helm stays the captain's.

const TAU = Math.PI * 2;

/** The swell a wind raises: higher in a stronger blow, running a little off the wind's line. */
export function swellFromWind(wind) {
  const periodS = 6;
  return { heightM: 0.5 + wind.knots * 0.08, periodS, lengthM: 1.56 * periodS * periodS, fromDeg: (wind.fromDeg + 15) % 360 };
}

/** Where the swell runs toward, as a unit vector (x east, y north). */
export function swellTravel(swell) {
  const r = ((swell.fromDeg + 180) * Math.PI) / 180;
  return { x: Math.sin(r), y: Math.cos(r) };
}

/**
 * Height of the sea above its mean at a point, in metres. `scale` is how many metres of painted sea
 * stand for one metre of real water (ships are drawn larger than life, so the swell is too).
 */
export function swellRise(swell, x, y, t, scale = 1) {
  const d = swellTravel(swell);
  const s = (x * d.x + y * d.y) / scale;
  return (swell.heightM / 2) * Math.cos((TAU * s) / swell.lengthM - (TAU * t) / swell.periodS);
}

/** Along-travel distance (painted metres) of the n-th crest at time t: where the swell stands highest. */
export function swellCrestAt(swell, n, t, scale = 1) {
  return (n * swell.lengthM + (swell.lengthM * t) / swell.periodS) * scale;
}

/** How a ship of this length sits on the swell now: heave, and pitch from bow to stern. Heading untouched. */
export function shipOnSwell(swell, ship, lengthM, t, scale = 1) {
  const h = (ship.headingDeg * Math.PI) / 180;
  const half = (lengthM / 2) * scale;
  const bow = swellRise(swell, ship.x + Math.sin(h) * half, ship.y + Math.cos(h) * half, t, scale);
  const stern = swellRise(swell, ship.x - Math.sin(h) * half, ship.y - Math.cos(h) * half, t, scale);
  const slope = (bow - stern) / lengthM;
  // across her: the slope of the water under her midships, which rolls her (+ heels her to starboard)
  const d = swellTravel(swell);
  const phase = (TAU * ((ship.x * d.x + ship.y * d.y) / scale)) / swell.lengthM - (TAU * t) / swell.periodS;
  const across = -(swell.heightM / 2) * Math.sin(phase) * (TAU / swell.lengthM) * (d.x * Math.cos(h) - d.y * Math.sin(h));
  const rollDeg = (-Math.atan(across) * 180) / Math.PI;
  return { heaveM: (bow + stern) / 2, slope, pitchDeg: (Math.atan(slope) * 180) / Math.PI, rollDeg };
}
