// Sound: every noise of the voyage made here from oscillators and shaped noise. No recordings.
// A cannon has weight (a low thump under a crack of noise), the wind rises with the breeze, coins ring.

/** A broadside: one boom per gun, a few hundredths apart, louder and lower for a bigger battery. */
export function soundBroadside(guns, near = 1) {
  if (!audio) return;
  for (let gun = 0; gun < Math.min(guns, 8); gun += 1) cannonBoom(audio.currentTime + gun * 0.05 + Math.random() * 0.02, 0.5 * near, 70 - Math.min(20, guns));
}

/** A ball coming home on timber. */
export function soundHullStruck(near = 1) {
  if (!audio) return;
  noiseBurst(audio.currentTime, 0.22, 900, 0.35 * near, 'bandpass');
  tone(audio.currentTime, 140, 60, 0.18, 0.3 * near, 'triangle');
}

/** A ball falling short into the sea. */
export function soundSplash(near = 1) {
  if (!audio) return;
  noiseBurst(audio.currentTime, 0.35, 1800, 0.12 * near, 'highpass');
}

/** Gold counted into the chest. */
export function soundCoins() {
  if (!audio) return;
  [1320, 1760, 2090].forEach((hz, i) => tone(audio.currentTime + i * 0.06, hz, hz * 1.01, 0.16, 0.1, 'sine'));
}

/** The ship's bell: harbour made, a square of sea charted, a goal met. */
export function soundBell(strokes = 1) {
  if (!audio) return;
  for (let n = 0; n < strokes; n += 1) {
    tone(audio.currentTime + n * 0.42, 880, 878, 1.1, 0.16, 'sine');
    tone(audio.currentTime + n * 0.42, 2217, 2210, 0.7, 0.05, 'sine');
  }
}

/** Canvas shaking as she comes into the wind, or tearing in a gale. */
export function soundSailsFlap() {
  if (!audio) return;
  noiseBurst(audio.currentTime, 0.18, 420, 0.16, 'lowpass');
  noiseBurst(audio.currentTime + 0.13, 0.14, 520, 0.12, 'lowpass');
}

/** Keeps the wind and the wash of the hull sounding: louder wind in a blow, more wash at speed. */
export function soundWindAndWater(windKnots, speedKnots) {
  if (!audio || !weather) return;
  const now = audio.currentTime;
  weather.windGain.gain.setTargetAtTime(0.012 + Math.min(0.07, windKnots * 0.0022), now, 0.6);
  weather.windFilter.frequency.setTargetAtTime(260 + windKnots * 22, now, 0.8);
  weather.washGain.gain.setTargetAtTime(Math.min(0.05, speedKnots * 0.005), now, 0.4);
}

/** Starts the sound on the first key or click (browsers allow no sound before one). */
export function wakeSound() {
  if (audio || muted) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = new Ctx();
  master = audio.createGain();
  master.gain.value = 0.8;
  master.connect(audio.destination);
  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  weather = { windGain: audio.createGain(), windFilter: audio.createBiquadFilter(), washGain: audio.createGain() };
  const wind = loopedNoise();
  weather.windFilter.type = 'bandpass';
  weather.windFilter.Q.value = 0.6;
  weather.windGain.gain.value = 0;
  wind.connect(weather.windFilter).connect(weather.windGain).connect(master);
  const wash = loopedNoise();
  const washFilter = audio.createBiquadFilter();
  washFilter.type = 'lowpass';
  washFilter.frequency.value = 700;
  weather.washGain.gain.value = 0;
  wash.connect(washFilter).connect(weather.washGain).connect(master);
}

/** Turns all sound off or on; returns whether it is now muted. */
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}

let audio = null;
let master = null;
let noise = null;
let weather = null;
let muted = false;

function loopedNoise() {
  const source = audio.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.start();
  return source;
}

/** One gun: a falling sine thump for the weight and a short crack of filtered noise for the report. */
function cannonBoom(when, volume, hz) {
  tone(when, hz * 2.2, hz * 0.5, 0.5, volume, 'sine');
  noiseBurst(when, 0.3, 1400, volume * 0.5, 'lowpass');
  noiseBurst(when + 0.03, 0.9, 300, volume * 0.35, 'lowpass');
}

function tone(when, fromHz, toHz, seconds, volume, shape) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = shape;
  osc.frequency.setValueAtTime(fromHz, when);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), when + seconds);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
  osc.connect(gain).connect(master);
  osc.start(when);
  osc.stop(when + seconds + 0.05);
}

function noiseBurst(when, seconds, cutoffHz, volume, kind) {
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noise;
  filter.type = kind;
  filter.frequency.setValueAtTime(cutoffHz, when);
  if (kind === 'lowpass') filter.frequency.exponentialRampToValueAtTime(Math.max(60, cutoffHz * 0.25), when + seconds);
  gain.gain.setValueAtTime(Math.max(0.0002, volume), when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
  source.connect(filter).connect(gain).connect(master);
  source.start(when, Math.random());
  source.stop(when + seconds + 0.05);
}
