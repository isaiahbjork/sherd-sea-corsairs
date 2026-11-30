// Delft blue: tin-glaze white, three cobalts, manganese for enemies, one kiln-orange accent.
// Every colour and type size in the game comes from this file.

export const theme = {
  color: {
    glaze: '#F4F1E6',        // tin-glaze white, the ground of everything
    cobaltDeep: '#12296B',   // outlines, hull masses, text
    cobaltMid: '#2F57B4',    // brush strokes, second tone
    cobaltPale: '#A9BDE6',   // wash
    manganese: '#5E3A6E',    // enemies and danger
    accent: '#D4781F',       // cannon fire, alerts, gold: used sparingly
  },
  font: {
    display: '"IM Fell English", "Alegreya", serif',
    text: '"Alegreya", "IM Fell English", serif',
  },
  size: { title: 12.5, body: 10.5, small: 10, key: 15, banner: 21, tag: 11 },
  view: { w: 768, h: 480 },
};

/** A thinned pigment: the same colour let down with water (alpha), as on a glazed tile. */
export function wash(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** The three tones a ship is painted in, by faction: the player in cobalt, enemies in manganese. */
export function factionInk(faction, t = theme) {
  const c = t.color;
  if (faction === 'navy') return { deep: c.manganese, mid: wash(c.manganese, 0.66), pale: wash(c.manganese, 0.26), solidMid: '#8E739A' };
  if (faction === 'merchant') return { deep: c.cobaltMid, mid: wash(c.cobaltMid, 0.62), pale: wash(c.cobaltPale, 0.7), solidMid: '#7F97D0' };
  return { deep: c.cobaltDeep, mid: c.cobaltMid, pale: wash(c.cobaltPale, 0.8), solidMid: c.cobaltMid };
}

/** A canvas font string in design pixels. */
export function font(px, family, weight = 500, italic = false) {
  return `${italic ? 'italic ' : ''}${weight} ${px}px ${family}`;
}

/** A repeatable 0..1 number from two integers, for brush jitter that never flickers. */
export function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
