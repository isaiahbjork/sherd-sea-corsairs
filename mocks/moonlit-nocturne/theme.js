// theme.js — the one place for every colour and type size of the moonlit nocturne.
// Four families only: ink indigo, moon ivory, lantern amber, cannon vermilion.

export const palette = {
  // ink indigo -> blue-black
  void: '#04060F',        // pure silhouette: hulls, far ships, land
  ink: '#070B1C',         // shadowed sea, panel glass
  night: '#0B1230',       // sky overhead, sails in shadow
  indigo: '#101A44',      // open water
  lit: '#16245A',         // moonlit water
  litHigh: '#1E2F72',     // water right under the moon, sky at the horizon
  // moon ivory / silver
  ivory: '#EDE6CF',
  // lantern amber
  amber: '#F2A33A',
  // cannon-fire vermilion
  vermilion: '#E2472B',
};

export const type = {
  display: '"IM Fell English SC", "Libre Caslon Text", serif',
  text: '"Libre Caslon Text", Georgia, serif',
  size: { body: 10.5, small: 10, title: 13, key: 15, banner: 22, tag: 11 },
};

// Design space and where the panels sit; everything is laid out in these pixels.
export const layout = {
  w: 768, h: 480,
  margin: 7,
  leftW: 174,
  rightW: 170,
};

// How tall (px) a ship too far to read is drawn on the horizon line.
export const horizonSailPx = { enemy: 40, other: 22 };

export function rgba(hex, alpha = 1) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ch = (shift) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function font(kind, sizePx, weight = 400, italic = false) {
  return `${italic ? 'italic ' : ''}${weight} ${sizePx}px ${type[kind]}`;
}

export const theme = { palette, type, layout, horizonSailPx, rgba, mix, font };
