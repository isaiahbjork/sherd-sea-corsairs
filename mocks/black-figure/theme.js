// The black-figure palette and type sizes: the one place every colour comes from.
// Four colours only, as on a painted vase: clay ground, black glaze, added white, added purple-red.

export const theme = {
  color: {
    clay: '#C9642E',      // burnished terracotta: the sea, and text on glaze
    slip: '#DC8A4E',      // paler slip: the sky and lit clay
    glaze: '#17110D',     // glossy black glaze: figures, panels, line
    white: '#F4E8CF',     // added white: sails, wakes, key numbers
    purple: '#7B1E2C',    // added purple-red: the enemy, fire, warnings
  },
  font: {
    display: 'Cinzel',
    text: "'Source Sans 3'",
  },
  size: {
    title: 11.5,   // panel titles, small caps
    body: 10.5,    // panel body
    small: 10,     // smallest allowed text
    key: 16,       // the one key number in a panel
    banner: 15,
  },
  frame: { w: 768, h: 480 },
};

// A colour from the palette thinned like dilute glaze: the only way tones are made.
export function thin(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function displayFont(px, weight = 700) {
  return `${weight} ${px}px ${theme.font.display}, serif`;
}

export function textFont(px, weight = 600) {
  return `${weight} ${px}px ${theme.font.text}, sans-serif`;
}

// Which added colour marks a faction's sails and flag.
export function factionMark(faction) {
  if (faction === 'navy') return { band: theme.color.purple, flag: theme.color.purple };
  if (faction === 'merchant') return { band: null, flag: theme.color.white, stripes: true };
  return { band: null, flag: theme.color.white, emblem: true };
}
