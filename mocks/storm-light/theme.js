// Storm light: one strict palette. Slate greens, bone white, sulphur yellow, rust red. Nothing else.
// Every colour in the game comes from here; shades are mixes of these named colours.

export const theme = {
  color: {
    ink: '#061315',       // near-black slate: hull shadow, silhouettes, panel ground
    deep: '#0C2224',      // deep slate: troughs, panel fill
    slate: '#17403E',     // slate green: the sea's body
    mid: '#2F6660',       // mid slate: swell backs, charted squares
    haze: '#4A8177',      // the lightest slate, only at the horizon and on lit swell
    bone: '#F1E9D2',      // bone white: sails, foam, text
    boneShade: '#A9AD98', // bone in shadow: sail bellies
    sulphur: '#E9BA3B',   // sulphur / brass: the break in the sky, chart marks, key numbers
    sulphurPale: '#F7E29A', // the hottest light at the horizon
    rust: '#B5432A',      // rust red: enemy flags, fire, danger. Sparingly.
  },
  font: {
    display: '"IM Fell English SC", "Libre Caslon Text", Georgia, serif',
    text: '"Libre Caslon Text", Georgia, serif',
  },
  size: { body: 10, label: 10.5, title: 12, banner: 17, tag: 10 },
  // Where the light comes from (compass bearing it shines FROM, and its height).
  light: { fromDeg: 20, elevationDeg: 32 },
};

export function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const k = Math.max(0, Math.min(1, t));
  const ch = (shift) => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function textFont(px, weight = 400) {
  return `${weight} ${px}px ${theme.font.text}`;
}

export function displayFont(px) {
  return `400 ${px}px ${theme.font.display}`;
}
