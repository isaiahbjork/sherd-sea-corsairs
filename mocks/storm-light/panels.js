// Every panel, tag and banner: dark slate plates with fine brass rules, bone text, the key number in sulphur.
// Laid out in the 768x480 design space; the centre of the frame is kept open for the sea.

import { rgba, mix, textFont, displayFont } from './theme.js';
import { SHIP_CLASSES } from './ships.js';

export const LAYOUT = {
  wind: { x: 6, y: 6, w: 180, h: 126 },
  crew: { x: 6, y: 300, w: 198, h: 174 },
  chart: { x: 588, y: 6, w: 174, h: 142 },
  card: { x: 570, y: 350, w: 192, h: 124 },
  banner: { cx: 387, y: 7, h: 27 },
  keys: { x: 210, y: 459, w: 354, h: 15 },
};

// The panels round the edges of the frame.
export function drawPanels(ctx, scene, theme) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  drawBanner(ctx, scene, theme);
  drawWindPanel(ctx, scene, theme, LAYOUT.wind);
  drawCrewCargoPanel(ctx, scene, theme, LAYOUT.crew);
  drawSeaChartPanel(ctx, scene, theme, LAYOUT.chart);
  drawShipCard(ctx, scene, theme, LAYOUT.card);
  drawKeysLine(ctx, scene, theme, LAYOUT.keys);
  ctx.restore();
}

// Callouts hung on things in the sea: the player's name, the enemy being hit, the sail on the horizon,
// the cannon arc, the trader. `where` holds the screen bounds each ship reported when it was drawn.
export function drawTags(ctx, camera, scene, theme, where) {
  const c = theme.color, hud = scene.hud;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  const body = textFont(10), strong = textFont(10, 700), name = displayFont(13);
  const byId = (id) => scene.ships.find((s) => s.id === id);

  const contact = byId(hud.contact?.shipId), cb = contact && where.ships[contact.id];
  if (cb) {
    const nmi = Math.hypot(contact.x - byId(scene.playerId).x, contact.y - byId(scene.playerId).y) / 1852;
    const lines = [
      [[hud.contact.label, c.bone, strong]],
      [[contact.name, c.sulphur, name], [`  ${SHIP_CLASSES[contact.cls].label.toLowerCase()} · ${nmi.toFixed(1)} nmi`, c.bone, body]],
    ];
    const top = { x: (cb.x0 + cb.x1) / 2, y: cb.y0 };
    plate(ctx, theme, top.x + 16, top.y - 39, lines, { anchor: [top.x + 2, top.y + 6], accent: c.rust, align: 'left' });
  }

  const player = byId(scene.playerId), pb = where.ships[player.id];
  if (pb) {
    plate(ctx, theme, pb.x0 + 4, pb.cy + 30, [
      [[player.name, c.sulphur, name]],
      [[`${SHIP_CLASSES[player.cls].label.toLowerCase()} · `, c.bone, body], [`${player.speedKn.toFixed(1)} kn`, c.sulphur, strong]],
    ], { accent: c.sulphur, align: 'right' });
  }

  const foe = scene.ships.find((s) => s.name === hud.target.name), fb = foe && where.ships[foe.id];
  if (fb) {
    plate(ctx, theme, fb.cx + 6, fb.y1 + 7, [
      [[foe.name, c.bone, name], [`  ${SHIP_CLASSES[foe.cls].label.toLowerCase()} · `, c.bone, body], [`${hud.target.rangeM} m`, c.sulphur, strong]],
      [{ bar: foe.hull, label: 'HULL', color: c.rust, width: 150 }],
    ], { accent: c.rust, align: 'center' });
  }

  if (where.sector?.lower) {
    const aim = scene.aim, p = where.sector.lower;
    plate(ctx, theme, p.x + 4, p.y + 15, [
      [[`${aim.side.toUpperCase()} CANNON ARC`, c.sulphur, strong]],
      [['range ', c.bone, body], [`${aim.rangeM} m`, c.sulphur, strong], [' · elev ', c.bone, body], [`${aim.elevDeg}°`, c.sulphur, strong]],
    ], { anchor: [p.x, p.y], accent: c.sulphur, align: 'left' });
  }

  for (const ship of scene.ships) {
    const b = where.ships[ship.id];
    if (!b || ship === player || ship === foe || ship === contact) continue;
    plate(ctx, theme, (b.x0 + b.x1) / 2, b.y1 + 5, [[[ship.name, c.bone, strong], [` · ${SHIP_CLASSES[ship.cls].label.toLowerCase()}`, c.bone, body]]],
      { accent: ship.faction === 'navy' ? c.rust : c.bone, align: 'center', slim: true });
  }
  ctx.restore();
}

// ---- the banner for the moment ----------------------------------------------------------------------

function drawBanner(ctx, scene, theme) {
  const c = theme.color, L = LAYOUT.banner, text = scene.hud.banner;
  const cut = text.indexOf('!') + 1;
  const parts = [[text.slice(0, cut), c.sulphur, displayFont(theme.size.banner)], [text.slice(cut), c.bone, displayFont(theme.size.banner - 2)]];
  ctx.letterSpacing = '0.4px';
  const w = measure(ctx, parts) + 40, x = L.cx - w / 2;
  ctx.beginPath();
  ctx.moveTo(x, L.y);
  ctx.lineTo(x + w, L.y);
  ctx.lineTo(x + w - 9, L.y + L.h / 2);
  ctx.lineTo(x + w, L.y + L.h);
  ctx.lineTo(x, L.y + L.h);
  ctx.lineTo(x + 9, L.y + L.h / 2);
  ctx.closePath();
  ctx.fillStyle = rgba(c.ink, 0.94);
  ctx.fill();
  ctx.strokeStyle = c.rust;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = c.sulphur;
  ctx.fillRect(x + 14, L.y + 3.5, w - 28, 0.8);
  ctx.fillRect(x + 14, L.y + L.h - 4.3, w - 28, 0.8);
  spans(ctx, L.cx, L.y + L.h / 2 + 5.5, parts, 'center');
  ctx.letterSpacing = '1.4px';
  spans(ctx, L.cx, L.y + L.h + 13, [[`${scene.seaName.toUpperCase()} · DAY ${scene.day}`, rgba(c.bone, 0.92), textFont(10)]], 'center');
  ctx.letterSpacing = '0px';
}

// ---- WIND & POINT OF SAIL ---------------------------------------------------------------------------

function drawWindPanel(ctx, scene, theme, r) {
  const c = theme.color, sail = scene.hud.sail, wind = scene.wind;
  const player = scene.ships.find((s) => s.id === scene.playerId);
  frame(ctx, theme, r, 'Wind & Point of Sail');
  const cx = r.x + 50, cy = r.y + 76, R = 37;
  const dir = (deg, rad) => [cx + Math.sin(deg * Math.PI / 180) * rad, cy - Math.cos(deg * Math.PI / 180) * rad];

  // the no-go wedge: she cannot point closer to the wind than this
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  for (let d = -45; d <= 45; d += 5) ctx.lineTo(...dir(wind.fromDeg + d, R - 1));
  ctx.closePath();
  ctx.fillStyle = rgba(c.rust, 0.6);
  ctx.fill();
  ctx.strokeStyle = c.rust;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = c.sulphur;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = 0; d < 360; d += 22.5) { const a = dir(d, R), b = dir(d, R - (d % 90 === 0 ? 6 : d % 45 === 0 ? 4 : 2.5)); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  ctx.font = textFont(10, 700);
  ctx.textAlign = 'center';
  ctx.fillStyle = c.bone;
  for (const [label, d] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) { const p = dir(d, R - 12); ctx.fillText(label, p[0], p[1] + 3.5); }

  // her heading: a small hull pointing the way she sails
  const h = player.headingDeg, bow = dir(h, R - 7), port = dir(h - 140, 9), stbd = dir(h + 140, 9), stern = dir(h + 180, 6);
  ctx.beginPath();
  ctx.moveTo(bow[0], bow[1]);
  ctx.quadraticCurveTo(...dir(h + 60, 11), stbd[0], stbd[1]);
  ctx.lineTo(stern[0], stern[1]);
  ctx.lineTo(port[0], port[1]);
  ctx.quadraticCurveTo(...dir(h - 60, 11), bow[0], bow[1]);
  ctx.closePath();
  ctx.fillStyle = c.sulphur;
  ctx.fill();
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // the wind arrow, flying in from where it blows
  const tail = dir(wind.fromDeg, R + 5), tip = dir(wind.fromDeg, 13);
  ctx.strokeStyle = c.bone;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tail[0], tail[1]);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  const a = Math.atan2(tip[1] - tail[1], tip[0] - tail[0]);
  ctx.beginPath();
  ctx.moveTo(tip[0] + Math.cos(a) * 5, tip[1] + Math.sin(a) * 5);
  ctx.lineTo(tip[0] + Math.cos(a + 2.4) * 7, tip[1] + Math.sin(a + 2.4) * 7);
  ctx.lineTo(tip[0] + Math.cos(a - 2.4) * 7, tip[1] + Math.sin(a - 2.4) * 7);
  ctx.closePath();
  ctx.fillStyle = c.bone;
  ctx.fill();

  ctx.textAlign = 'left';
  const tx = r.x + 97;
  const [from, ...rest] = sail.windLabel.split(' ');
  spans(ctx, tx, r.y + 41, [[`WIND ${from} `, c.bone, textFont(10, 700)], [rest.join(' '), c.sulphur, textFont(10, 700)]]);
  ctx.letterSpacing = '0.3px';
  spans(ctx, tx, r.y + 58, [[sail.inIrons ? 'IN IRONS' : sail.point, sail.inIrons ? c.rust : c.sulphur, textFont(11, 700)]]);
  ctx.letterSpacing = '0px';
  meter(ctx, theme, tx, r.y + 63, 74, 4, sail.drivePct / 100, c.sulphur);
  spans(ctx, tx, r.y + 81, [['drive ', c.bone, textFont(10)], [`${sail.drivePct}%`, c.sulphur, textFont(10, 700)]]);
  spans(ctx, tx, r.y + 101, [[sail.speedKn.toFixed(1), c.sulphur, displayFont(20)], [' kn', c.bone, textFont(10, 700)]]);
  spans(ctx, tx, r.y + 116, [['canvas ', c.bone, textFont(10)], [`${sail.canvasPct}%`, c.sulphur, textFont(10, 700)]]);
}

// ---- CREW & CARGO -----------------------------------------------------------------------------------

function drawCrewCargoPanel(ctx, scene, theme, r) {
  const c = theme.color, crew = scene.hud.crew, cargo = scene.hud.cargo;
  frame(ctx, theme, r, 'Crew & Cargo', [[`${crew.total}`, c.sulphur, textFont(10, 700)], [' hands', c.bone, textFont(10)]]);
  let y = r.y + 37;
  for (const st of crew.stations) {
    spans(ctx, r.x + 9, y, [[st.name, c.bone, textFont(10, 700)]]);
    spans(ctx, r.x + 66, y, [[String(st.hands), c.sulphur, textFont(11, 700)]], 'right');
    meter(ctx, theme, r.x + 71, y - 6.5, 30, 5, st.hands / crew.total * 2, c.bone);
    const m = st.effect.match(/^(\D*?)\s*([+\-−]?\d[\d.]*%?)\s*(.*)$/);
    spans(ctx, r.x + 107, y, m ? [[`${m[1]} `, c.bone, textFont(10)], [m[2], c.sulphur, textFont(10, 700)], [m[3] ? ` ${m[3]}` : '', c.bone, textFont(10)]] : [[st.effect, c.bone, textFont(10)]]);
    y += 15;
  }
  rule(ctx, theme, r.x + 8, y - 7, r.w - 16);
  y += 8;
  spans(ctx, r.x + 9, y, [['HOLD ', c.bone, textFont(10, 700)], [`${cargo.tons} / ${cargo.capacity} t`, c.sulphur, textFont(11, 700)]]);
  spans(ctx, r.x + r.w - 9, y, [['morale ', c.bone, textFont(10)], [`${Math.round(crew.morale * 100)}%`, c.sulphur, textFont(10, 700)]], 'right');
  y += 5;
  const tones = [c.sulphur, c.bone, c.haze, c.boneShade];
  const bx = r.x + 9, bw = r.w - 18;
  ctx.fillStyle = c.ink;
  ctx.fillRect(bx, y, bw, 9);
  let x = bx;
  cargo.items.forEach((item, i) => {
    const w = item.tons / cargo.capacity * bw;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, y, w - 1, 9);
    x += w;
  });
  ctx.strokeStyle = c.sulphur;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - 0.5, y - 0.5, bw + 1, 10);
  y += 23;
  cargo.items.forEach((item, i) => {
    const gx = r.x + 9 + (i % 2) * 94, gy = y + Math.floor(i / 2) * 14;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(gx, gy - 7.5, 7, 7);
    spans(ctx, gx + 11, gy, [[`${item.good} `, c.bone, textFont(10)], [String(item.tons), c.sulphur, textFont(10, 700)]]);
  });
  y += 22;
  rule(ctx, theme, r.x + 8, y - 4, r.w - 16);
  y += 11;
  ctx.letterSpacing = '0.3px';
  spans(ctx, r.x + r.w / 2, y, [['WEIGHT COSTS SPEED ', c.bone, textFont(10, 700)], [`−${cargo.speedCostPct}%`, c.sulphur, textFont(11.5, 700)]], 'center');
  ctx.letterSpacing = '0px';
}

// ---- SEA CHART --------------------------------------------------------------------------------------

function drawSeaChartPanel(ctx, scene, theme, r) {
  const c = theme.color, chart = scene.chart;
  frame(ctx, theme, r, 'Sea Chart', [[`${chart.ports.length} ports`, c.bone, textFont(10)]]);
  const gx = r.x + 8, gy = r.y + 26, gw = r.w - 16, gh = r.h - 26 - 22;
  const cw = gw / chart.cols, chH = gh / chart.rows;
  const px = (col) => gx + col * cw, py = (row) => gy + row * chH;
  ctx.fillStyle = c.ink;
  ctx.fillRect(gx, gy, gw, gh);
  // uncharted water: hatched dark; charted: slate with the graticule
  ctx.save();
  ctx.beginPath();
  ctx.rect(gx, gy, gw, gh);
  ctx.clip();
  ctx.strokeStyle = rgba(c.mid, 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let d = -gh; d < gw; d += 5) { ctx.moveTo(gx + d, gy + gh); ctx.lineTo(gx + d + gh, gy); }
  ctx.stroke();
  chart.charted.forEach((line, row) => [...line].forEach((ch, col) => {
    if (ch !== '#') return;
    ctx.fillStyle = (row + col) % 2 ? c.mid : mix(c.mid, c.slate, 0.3);
    ctx.fillRect(px(col), py(row), cw + 0.4, chH + 0.4);
  }));
  ctx.strokeStyle = rgba(c.sulphur, 0.28);
  ctx.beginPath();
  for (let i = 1; i < chart.cols; i++) { ctx.moveTo(px(i), gy); ctx.lineTo(px(i), gy + gh); }
  for (let j = 1; j < chart.rows; j++) { ctx.moveTo(gx, py(j)); ctx.lineTo(gx + gw, py(j)); }
  ctx.stroke();

  // the course to the port she is making for
  const dest = chart.ports.find((p) => p.name === chart.course.toPort);
  if (dest) {
    ctx.setLineDash([3, 2.5]);
    ctx.strokeStyle = c.sulphur;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(px(chart.playerCol), py(chart.playerRow));
    ctx.lineTo(px(dest.col), py(dest.row));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.font = textFont(10);
  for (const port of chart.ports) {
    const x = px(port.col), y = py(port.row), left = port.col > chart.cols * 0.62;
    if (port.known) { ctx.fillStyle = c.bone; ctx.fillRect(x - 2.5, y - 2.5, 5, 5); ctx.strokeStyle = c.ink; ctx.lineWidth = 0.8; ctx.strokeRect(x - 2.5, y - 2.5, 5, 5); }
    else { ctx.strokeStyle = c.bone; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.stroke(); }
    ctx.textAlign = left ? 'right' : 'left';
    ctx.fillStyle = port.known ? c.bone : rgba(c.bone, 0.82);
    ctx.fillText(port.known ? port.name : `${port.name}?`, x + (left ? -5 : 5), y + 3.5);
  }
  ctx.textAlign = 'left';
  for (const e of chart.enemies) {
    const x = px(e.col), y = py(e.row);
    ctx.beginPath();
    ctx.moveTo(x, y - 4); ctx.lineTo(x + 3.6, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3.6, y);
    ctx.closePath();
    ctx.fillStyle = c.rust;
    ctx.fill();
    ctx.strokeStyle = c.bone;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  // her own position: a brass arrowhead on her heading
  const sx = px(chart.playerCol), sy = py(chart.playerRow), h = chart.headingDeg * Math.PI / 180;
  const pt = (ang, d) => [sx + Math.sin(h + ang) * d, sy - Math.cos(h + ang) * d];
  ctx.beginPath();
  ctx.moveTo(...pt(0, 7)); ctx.lineTo(...pt(2.5, 5.5)); ctx.lineTo(...pt(Math.PI, 1.5)); ctx.lineTo(...pt(-2.5, 5.5));
  ctx.closePath();
  ctx.fillStyle = c.sulphur;
  ctx.fill();
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = c.sulphur;
  ctx.lineWidth = 1;
  ctx.strokeRect(gx - 0.5, gy - 0.5, gw + 1, gh + 1);
  // open reaches: a brass arrow on every side still worth sailing toward
  ctx.fillStyle = c.sulphur;
  const arrows = { north: [gx + gw / 2, gy - 1, 0], east: [gx + gw + 1, gy + gh / 2, 1], south: [gx + gw / 2, gy + gh + 1, 2], west: [gx - 1, gy + gh / 2, 3] };
  for (const reach of chart.reaches) {
    const [ax, ay, q] = arrows[reach];
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(q * Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(4, 1); ctx.lineTo(-4, 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  spans(ctx, r.x + r.w / 2, r.y + r.h - 7, [[`${chart.chartedPct}%`, c.sulphur, textFont(10.5, 700)], [' charted · ', c.bone, textFont(10)], [String(chart.reaches.length), c.sulphur, textFont(10.5, 700)], [' reaches', c.bone, textFont(10)]], 'center');
}

// ---- the ship's own card ----------------------------------------------------------------------------

function drawShipCard(ctx, scene, theme, r) {
  const c = theme.color, hud = scene.hud, ship = hud.ship, guns = hud.guns;
  const player = scene.ships.find((s) => s.id === scene.playerId);
  frame(ctx, theme, r, player.name, [[`${SHIP_CLASSES[ship.cls].label} · `, c.bone, textFont(10)], [String(ship.gunsPerSide * 2), c.sulphur, textFont(10, 700)], [' guns', c.bone, textFont(10)]]);
  let y = r.y + 36;
  for (const [label, value, tone] of [['HULL', ship.hull, c.bone], ['CANVAS', ship.canvas, c.bone]]) {
    spans(ctx, r.x + 9, y, [[label, c.bone, textFont(10, 700)]]);
    meter(ctx, theme, r.x + 60, y - 7.5, 94, 7, value, tone);
    spans(ctx, r.x + r.w - 9, y, [[`${Math.round(value * 100)}%`, c.sulphur, textFont(10.5, 700)]], 'right');
    y += 14;
  }
  rule(ctx, theme, r.x + 8, y - 7.5, r.w - 16);
  y += 5.5;
  for (const [label, side] of [['PORT', guns.port], ['STARBOARD', guns.starboard]]) {
    const ready = side.reload >= 1;
    spans(ctx, r.x + 9, y, [[label, c.bone, textFont(10, 700)]]);
    meter(ctx, theme, r.x + 78, y - 7, 44, 6, side.reload, ready ? c.sulphur : c.rust);
    spans(ctx, r.x + 128, y, [[ready ? 'ready' : 'reloading', ready ? c.sulphur : c.bone, textFont(10, ready ? 700 : 400)]]);
    y += 13.5;
  }
  y += 1;
  const bw = (r.w - 18 - 8) / guns.shots.length;
  guns.shots.forEach((shot, i) => {
    const x = r.x + 9 + i * (bw + 4), on = shot === guns.shot;
    ctx.fillStyle = on ? c.sulphur : c.ink;
    ctx.fillRect(x, y - 9.5, bw, 13);
    ctx.strokeStyle = on ? c.sulphurPale : rgba(c.sulphur, 0.7);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y - 9, bw - 1, 12);
    spans(ctx, x + bw / 2, y + 0.5, [[shot.toUpperCase(), on ? c.ink : c.bone, textFont(10, 700)]], 'center');
  });
  y += 16.5;
  spans(ctx, r.x + 9, y, [['GOLD ', c.bone, textFont(10, 700)], [scene.hud.cargo.gold.toLocaleString('en-US'), c.sulphur, textFont(11.5, 700)]]);
  spans(ctx, r.x + r.w - 9, y, [['target ', c.bone, textFont(10)], [`${Math.round(hud.target.hull * 100)}%`, c.sulphur, textFont(10, 700)], [' hull', c.bone, textFont(10)]], 'right');
}

// ---- the keys ----------------------------------------------------------------------------------------

function drawKeysLine(ctx, scene, theme, r) {
  const c = theme.color;
  ctx.fillStyle = rgba(c.ink, 0.92);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = c.sulphur;
  ctx.fillRect(r.x, r.y, r.w, 0.8);
  const parts = [];
  scene.hud.keys.split(' · ').forEach((bit, i) => {
    const m = bit.match(/^([A-Z0-9/ ]+?)\s+([a-z].*)$/);
    if (i) parts.push([' · ', rgba(c.bone, 0.7), textFont(10)]);
    if (m) parts.push([m[1], c.sulphur, textFont(10, 700)], [` ${m[2]}`, c.bone, textFont(10)]);
    else parts.push([bit, c.bone, textFont(10)]);
  });
  spans(ctx, r.x + r.w / 2, r.y + 11, parts, 'center');
}

// ---- shared pieces ----------------------------------------------------------------------------------

// A panel plate: slate ground, brass hairline, a small-caps title over a fine rule.
function frame(ctx, theme, r, title, right) {
  const c = theme.color;
  ctx.fillStyle = rgba(mix(c.ink, c.deep, 0.6), 0.95);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = c.sulphur;
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  ctx.strokeStyle = rgba(c.sulphur, 0.3);
  ctx.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
  ctx.letterSpacing = '0.5px';
  spans(ctx, r.x + 9, r.y + 18, [[title, c.sulphur, displayFont(13.5)]]);
  ctx.letterSpacing = '0px';
  if (right) spans(ctx, r.x + r.w - 9, r.y + 18, right, 'right');
  rule(ctx, theme, r.x + 8, r.y + 23, r.w - 16);
}

function rule(ctx, theme, x, y, w) {
  ctx.fillStyle = rgba(theme.color.sulphur, 0.75);
  ctx.fillRect(x, Math.round(y) , w, 0.8);
}

function meter(ctx, theme, x, y, w, h, frac, tone) {
  const c = theme.color;
  ctx.fillStyle = c.ink;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = tone;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = rgba(c.sulphur, 0.8);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}

// A tag: a small dark plate with a coloured edge, lines of mixed spans, and an optional leader to its subject.
function plate(ctx, theme, x, y, lines, opts = {}) {
  const c = theme.color, padX = 6, lineH = opts.slim ? 12 : 13;
  const widths = lines.map((parts) => (parts[0].bar != null ? parts[0].width : measure(ctx, parts)));
  const w = Math.max(...widths) + padX * 2 + 3, h = lines.length * lineH + (opts.slim ? 3 : 6);
  const left = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
  if (opts.anchor) {
    const [ax, ay] = opts.anchor;
    ctx.strokeStyle = c.bone;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(Math.max(left, Math.min(left + w, ax)), Math.max(y, Math.min(y + h, ay)));
    ctx.stroke();
    ctx.fillStyle = c.bone;
    ctx.beginPath();
    ctx.arc(ax, ay, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rgba(c.ink, 0.9);
  ctx.fillRect(left, y, w, h);
  ctx.fillStyle = opts.accent ?? c.sulphur;
  ctx.fillRect(left, y, 3, h);
  ctx.strokeStyle = rgba(c.sulphur, 0.6);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(left + 0.5, y + 0.5, w - 1, h - 1);
  lines.forEach((parts, i) => {
    const by = y + (opts.slim ? 10.5 : 13) + i * lineH;
    if (parts[0].bar != null) {
      const bar = parts[0], tx = left + padX + 3;
      spans(ctx, tx, by - 1, [[`${bar.label} `, c.bone, textFont(10, 700)]]);
      const lw = measure(ctx, [[`${bar.label} `, c.bone, textFont(10, 700)]]), pw = measure(ctx, [['100%', c.bone, textFont(10, 700)]]);
      meter(ctx, theme, tx + lw, by - 8, bar.width - lw - pw - 4, 6, bar.bar, bar.color);
      spans(ctx, tx + bar.width, by - 1, [[`${Math.round(bar.bar * 100)}%`, c.sulphur, textFont(10, 700)]], 'right');
    } else {
      spans(ctx, left + padX + 3, by, parts);
    }
  });
  return { x: left, y, w, h };
}

function measure(ctx, parts) {
  let w = 0;
  for (const [text, , font] of parts) { ctx.font = font; w += ctx.measureText(text).width; }
  return w;
}

function spans(ctx, x, y, parts, align = 'left') {
  const w = measure(ctx, parts);
  let at = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.textAlign = 'left';
  for (const [text, color, font] of parts) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, at, y);
    at += ctx.measureText(text).width;
  }
  return w;
}
