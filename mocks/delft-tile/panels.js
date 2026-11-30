// Every panel, tag and banner: tile tableaux on white glaze with cobalt double rules and corner ornaments.
// The kiln-orange accent is kept for the one key number of each panel.

import { wash, font } from './theme.js';
import { compassVector } from './camera.js';
import { shipHeightM, SHIP_CLASSES } from './ships.js';

const LAYOUT = {
  wind: { x: 8, y: 8, w: 144, h: 142 },
  card: { x: 616, y: 8, w: 144, h: 133 },
  crew: { x: 8, y: 337, w: 202, h: 135 },
  chart: { x: 588, y: 322, w: 172, h: 150 },
  banner: { cx: 384, y: 8, h: 30 },
  keys: { x: 216, y: 456, w: 366, h: 16 },
};

/** Draw the whole interface over the sea: tags pinned to ships and water, then the edge panels. */
export function drawPanels(ctx, camera, scene, theme, env) {
  drawWaterTags(ctx, camera, scene, theme, env);
  drawBanner(ctx, scene, theme);
  drawWindPanel(ctx, scene, theme);
  drawShipCard(ctx, scene, theme);
  drawCrewCargoPanel(ctx, scene, theme);
  drawSeaChartPanel(ctx, scene, theme);
  drawKeysLine(ctx, scene, theme);
  drawFrameRule(ctx, theme);
}

// ---------------------------------------------------------------- tags pinned to the world

function drawWaterTags(ctx, camera, scene, theme, env) {
  const c = theme.color;
  const player = scene.ships.find((s) => s.id === scene.playerId);
  for (const ship of scene.ships) {
    const base = camera.project(ship.x, ship.y, 0);
    if (!base) continue;
    const cls = SHIP_CLASSES[ship.cls].label.toLowerCase();
    const range = Math.hypot(ship.x - player.x, ship.y - player.y);
    const top = camera.project(ship.x, ship.y, shipHeightM(ship, camera, env));
    const far = base.scale * env.shipScale < 1;
    if (ship.id === scene.playerId) {
      tag(ctx, base.x + 26, base.y + 31, [[{ t: ship.name, display: true, size: 12.5 }, { t: `  ${cls} · ${ship.speedKn.toFixed(1)} kn`, size: 10.5 }]], theme, { ink: c.cobaltDeep });
    } else if (ship.faction === 'navy' && far) {
      const y = Math.max(LAYOUT.banner.y + LAYOUT.banner.h + 6, top.y - 36);
      tag(ctx, top.x, y, [
        [{ t: 'ENEMY SAIL ON THE HORIZON', weight: 800, size: 10.5, colour: c.manganese, spacing: 0.3 }],
        [{ t: `${titleCase(ship.name)} · ${cls} · ` }, { t: `${(range / 1852).toFixed(1)} nm`, weight: 800, colour: c.accent }],
      ], theme, { ink: c.manganese, pointer: [top.x, top.y - 2] });
    } else if (ship.faction === 'navy') {
      const t = scene.hud.target;
      tag(ctx, base.x + 4, base.y + 17, [
        [{ t: ship.name, display: true, size: 12, colour: c.manganese }, { t: `  ${cls}`, size: 10.5 }],
        [{ bar: ship.hull, w: 52, colour: c.manganese }, { t: `  hull ${Math.round(ship.hull * 100)}% · ` }, { t: `${Math.round(t?.rangeM ?? range)} m`, weight: 800 }],
      ], theme, { ink: c.manganese });
    } else {
      label(ctx, `${titleCase(ship.name)} · ${cls}`, top.x, top.y - 5, { size: 10.5, family: theme.font.display, italic: true, weight: 400, align: 'center', colour: c.cobaltDeep, halo: c.glaze });
    }
  }

  // the cannon arc's own tag, hung under the edge of the sector nearest the eye
  const aim = scene.aim, gun = scene.ships.find((s) => s.id === aim.shipId);
  const beam = gun.headingDeg + (aim.side === 'starboard' ? 90 : -90);
  const edges = [-1, 1].map((s) => { const v = compassVector(beam + (s * aim.arcDeg) / 2); return camera.project(gun.x + v.x * aim.rangeM * 0.6, gun.y + v.y * aim.rangeM * 0.6, 0); }).filter(Boolean);
  const low = edges.sort((a, b) => b.y - a.y)[0];
  if (low) {
    tag(ctx, low.x + 6, low.y + 12, [
      [{ t: `${aim.side.toUpperCase()} CANNON ARC`, weight: 800, size: 10.5, spacing: 0.3 }],
      [{ t: 'range ' }, { t: `${aim.rangeM} m`, weight: 800, colour: c.accent }, { t: ` · elev ${aim.elevDeg}° · ${scene.hud.guns.shot} shot` }],
    ], theme, { ink: c.cobaltDeep, pointer: [low.x - 8, low.y - 3] });
  }

  // the course: a small tag on the dashed line
  const ch = scene.chart, port = ch.ports.find((p) => p.name === ch.course.toPort);
  if (port) {
    const dx = (port.col + 0.5 - ch.playerCol) * ch.cellM, dy = -(port.row + 0.5 - ch.playerRow) * ch.cellM, d = Math.hypot(dx, dy);
    const p = camera.project(player.x + (dx / d) * 96, player.y + (dy / d) * 96, 0);
    const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
    if (p) tag(ctx, Math.max(70, p.x + 8), p.y + 9, [[{ t: `COURSE ${compassName(bearing)}`, weight: 800, size: 10 }, { t: ` · ${port.name} ${(d / 1852).toFixed(1)} nm`, size: 10 }]], theme, { ink: c.cobaltDeep, pointer: [p.x, p.y] });
  }
}

// ---------------------------------------------------------------- the panels

function drawBanner(ctx, scene, theme) {
  const c = theme.color, b = LAYOUT.banner;
  const [head, rest] = splitBanner(scene.hud.banner);
  const segs = [{ t: head, display: true, size: theme.size.banner }, ...numberSegments('  ' + rest, { size: 12.5, weight: 700 }, c.accent)];
  const w = measure(ctx, segs, theme) + 44, x = b.cx - w / 2, y = b.y, h = b.h, nib = 9;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - nib, y + h / 2); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x + nib, y + h / 2); ctx.closePath();
  ctx.fillStyle = wash(c.cobaltDeep, 0.22); ctx.save(); ctx.translate(1.5, 2.5); ctx.fill(); ctx.restore();
  ctx.fillStyle = c.glaze; ctx.fill();
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 9, y + 3.5); ctx.lineTo(x + w - 9, y + 3.5); ctx.moveTo(x + 9, y + h - 3.5); ctx.lineTo(x + w - 9, y + h - 3.5);
  ctx.strokeStyle = c.cobaltMid; ctx.lineWidth = 0.8; ctx.stroke();
  run(ctx, segs, b.cx, y + h / 2 + 6.5, theme, 'center');
}

function drawWindPanel(ctx, scene, theme) {
  const c = theme.color, r = LAYOUT.wind, sail = scene.hud.sail, wind = scene.wind;
  const player = scene.ships.find((s) => s.id === scene.playerId);
  plaque(ctx, r, theme, 'WIND & POINT OF SAIL');
  const cx = r.x + r.w / 2, cy = r.y + 61, rad = 27;
  const dir = (deg, len) => [cx + Math.sin((deg * Math.PI) / 180) * len, cy - Math.cos((deg * Math.PI) / 180) * len];

  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fillStyle = wash(c.cobaltPale, 0.35); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx, cy);                                     // the no-go wedge, in danger purple
  ctx.arc(cx, cy, rad, ((wind.fromDeg - 45 - 90) * Math.PI) / 180, ((wind.fromDeg + 45 - 90) * Math.PI) / 180); ctx.closePath();
  ctx.fillStyle = wash(c.manganese, 0.4); ctx.fill();
  ctx.strokeStyle = c.manganese; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke();
  ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(cx, cy, rad - 3.5, 0, 7); ctx.stroke();
  for (let k = 0; k < 16; k++) {
    const a = dir(k * 22.5, rad), b = dir(k * 22.5, rad + (k % 4 ? 2.2 : 4));
    ctx.lineWidth = k % 4 ? 0.7 : 1.2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([t, deg]) => { const p = dir(deg, rad + 9.5); label(ctx, t, p[0], p[1] + 3.6, { size: 10, weight: 800, align: 'center', colour: c.cobaltDeep }); });

  const h = player.headingDeg;                                              // her heading: a little hull
  const bow = dir(h, rad * 0.78), stern = dir(h + 180, rad * 0.6), pl = dir(h - 90, 5), pr = dir(h + 90, 5);
  ctx.beginPath(); ctx.moveTo(bow[0], bow[1]); ctx.quadraticCurveTo(pr[0], pr[1], stern[0], stern[1]); ctx.quadraticCurveTo(pl[0], pl[1], bow[0], bow[1]);
  ctx.fillStyle = c.cobaltMid; ctx.fill(); ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1; ctx.stroke();
  const tail = dir(wind.fromDeg, rad + 5), tip = dir(wind.fromDeg, rad * 0.3);  // the wind arrow, blowing in
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
  const hl = dir(wind.fromDeg - 24, rad * 0.62), hr = dir(wind.fromDeg + 24, rad * 0.62);
  ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(hl[0], hl[1]); ctx.lineTo(hr[0], hr[1]); ctx.closePath(); ctx.fillStyle = c.cobaltDeep; ctx.fill();
  label(ctx, 'no-go', r.x + r.w - 9, r.y + 31, { size: 10, weight: 600, align: 'right', colour: c.manganese });

  const y = r.y + 108;
  run(ctx, [{ t: `WIND ${sail.windLabel}`, weight: 800, size: 11.5 }], cx, y, theme, 'center');
  run(ctx, [{ t: sail.point, weight: 800 }, { t: ` · drive ${sail.drivePct}%` }], cx, y + 13, theme, 'center');
  run(ctx, [{ t: `${sail.speedKn.toFixed(1)} kn`, weight: 800, size: theme.size.key, colour: c.accent }, { t: `  canvas ${sail.canvasPct}%` }], cx, y + 28, theme, 'center');
}

function drawShipCard(ctx, scene, theme) {
  const c = theme.color, r = LAYOUT.card, hud = scene.hud;
  const player = scene.ships.find((s) => s.id === scene.playerId);
  plaque(ctx, r, theme, player.name);
  const x = r.x + 9, right = r.x + r.w - 9;
  let y = r.y + 32;
  run(ctx, [{ t: SHIP_CLASSES[hud.ship.cls].label, weight: 800 }, { t: ` · ${hud.ship.gunsPerSide} guns a side` }], x, y, theme);
  for (const [name, frac] of [['HULL', hud.ship.hull], ['CANVAS', hud.ship.canvas]]) {
    y += 13.5;
    label(ctx, name, x, y, { size: 10, weight: 800, colour: c.cobaltDeep });
    bar(ctx, x + 45, y - 7.5, 54, 7.5, frac, theme, c.cobaltDeep);
    label(ctx, `${Math.round(frac * 100)}%`, right, y, { size: 10.5, weight: 700, align: 'right', colour: c.cobaltDeep });
  }
  y += 16;
  label(ctx, 'GOLD', x, y, { size: 10, weight: 800, colour: c.cobaltDeep });
  run(ctx, [{ t: hud.cargo.gold.toLocaleString('en-US'), weight: 800, size: theme.size.key, colour: c.accent }, { t: ' guilders' }], right, y, theme, 'right');
  for (const [name, gun] of [['PORT', hud.guns.port], ['STARBOARD', hud.guns.starboard]]) {
    y += 13.5;
    const ready = gun.reload >= 1;
    run(ctx, [{ t: name, weight: 800, size: 10 }, { t: ready ? ' ready' : ` reloading ${Math.round(gun.reload * 100)}%` }], x, y, theme);
    if (ready) { ctx.beginPath(); ctx.arc(right - 4, y - 3.5, 3.4, 0, 7); ctx.fillStyle = c.cobaltDeep; ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(right - 4, y - 3.5, 3.4, 0, 7); ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1; ctx.stroke(); ctx.beginPath(); ctx.moveTo(right - 4, y - 3.5); ctx.arc(right - 4, y - 3.5, 3.4, -Math.PI / 2, -Math.PI / 2 + gun.reload * 6.283); ctx.closePath(); ctx.fillStyle = c.cobaltDeep; ctx.fill(); }
  }
  y += 6;
  const w = (r.w - 18 - 6) / hud.guns.shots.length;
  hud.guns.shots.forEach((shot, i) => {
    const sx = x + i * (w + 3), on = shot === hud.guns.shot;
    ctx.fillStyle = on ? c.cobaltDeep : c.glaze; ctx.fillRect(sx, y, w, 14);
    ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1; ctx.strokeRect(sx + 0.5, y + 0.5, w - 1, 13);
    label(ctx, shot.toUpperCase(), sx + w / 2, y + 10.5, { size: 10, weight: 800, align: 'center', colour: on ? c.glaze : c.cobaltDeep, spacing: 0.3 });
  });
}

function drawCrewCargoPanel(ctx, scene, theme) {
  const c = theme.color, r = LAYOUT.crew, crew = scene.hud.crew, cargo = scene.hud.cargo;
  plaque(ctx, r, theme, 'CREW & CARGO', `${crew.total} hands`);
  const x = r.x + 9, right = r.x + r.w - 9;
  let y = r.y + 32;
  for (const st of crew.stations) {
    label(ctx, st.name, x, y, { size: 10, weight: 800, colour: c.cobaltDeep });
    bar(ctx, x + 42, y - 7.5, 40, 7.5, st.hands / crew.total / 0.5, theme, c.cobaltMid);
    label(ctx, String(st.hands), x + 87, y, { size: 11, weight: 800, colour: c.cobaltDeep });
    label(ctx, st.effect, right, y, { size: 10.5, weight: 600, align: 'right', colour: c.cobaltDeep });
    y += 13.2;
  }
  ctx.strokeStyle = wash(c.cobaltMid, 0.7); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x, y - 7.5); ctx.lineTo(right, y - 7.5); ctx.stroke();
  y += 4.5;
  run(ctx, [{ t: 'HOLD ', weight: 800, size: 10 }, { t: `${cargo.tons} / ${cargo.capacity} t`, weight: 800, size: 11 }], x, y, theme);
  const bx = x + 78, bw = right - bx, tones = [c.cobaltDeep, c.cobaltMid, c.cobaltPale, wash(c.cobaltMid, 0.55)];
  ctx.fillStyle = c.glaze; ctx.fillRect(bx, y - 8, bw, 8.5);
  let fx = bx;
  cargo.items.forEach((item, i) => { const w = (item.tons / cargo.capacity) * bw; ctx.fillStyle = tones[i % 4]; ctx.fillRect(fx, y - 8, w - 0.8, 8.5); fx += w; });
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1; ctx.strokeRect(bx - 0.5, y - 8.5, bw + 1, 9.5);
  y += 13.5;
  cargo.items.forEach((item, i) => {
    const gx = x + (i % 2) * 92, gy = y + Math.floor(i / 2) * 12.5;
    ctx.fillStyle = tones[i % 4]; ctx.fillRect(gx, gy - 7, 7, 7); ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 0.7; ctx.strokeRect(gx, gy - 7, 7, 7);
    run(ctx, [{ t: item.good, weight: 600 }, { t: ` ${item.tons} t`, weight: 800 }], gx + 11, gy, theme);
  });
  y += 12.5 * Math.ceil(cargo.items.length / 2) + 3;
  run(ctx, [{ t: 'WEIGHT COSTS SPEED ', weight: 800, size: 10.5, spacing: 0.2 }, { t: `−${cargo.speedCostPct}%`, weight: 800, size: theme.size.key, colour: c.accent }], x, y, theme);
  label(ctx, `morale ${Math.round(crew.morale * 100)}%`, right, y, { size: 10, weight: 600, align: 'right', colour: c.cobaltDeep });
}

function drawSeaChartPanel(ctx, scene, theme) {
  const c = theme.color, r = LAYOUT.chart, ch = scene.chart;
  plaque(ctx, r, theme, 'SEA CHART', `day ${scene.day}`);
  const gx = r.x + 9, gy = r.y + 24, cw = (r.w - 18) / ch.cols, chh = 14.2, gw = cw * ch.cols, gh = chh * ch.rows;
  ctx.fillStyle = c.glaze; ctx.fillRect(gx, gy, gw, gh);
  for (let row = 0; row < ch.rows; row++) for (let col = 0; col < ch.cols; col++) {
    if (ch.charted[row][col] !== '#') continue;
    const x = gx + col * cw, y = gy + row * chh;
    ctx.fillStyle = wash(c.cobaltPale, 0.85); ctx.fillRect(x, y, cw, chh);
    ctx.strokeStyle = c.cobaltMid; ctx.lineWidth = 0.8;                    // a wave stroke on every glazed square
    ctx.beginPath(); ctx.moveTo(x + 3, y + chh * 0.62); ctx.quadraticCurveTo(x + cw * 0.3, y + chh * 0.3, x + cw * 0.5, y + chh * 0.6); ctx.quadraticCurveTo(x + cw * 0.72, y + chh * 0.85, x + cw - 3, y + chh * 0.5); ctx.stroke();
  }
  ctx.strokeStyle = wash(c.cobaltMid, 0.6); ctx.lineWidth = 0.6; ctx.beginPath();
  for (let col = 1; col < ch.cols; col++) { ctx.moveTo(gx + col * cw, gy); ctx.lineTo(gx + col * cw, gy + gh); }
  for (let row = 1; row < ch.rows; row++) { ctx.moveTo(gx, gy + row * chh); ctx.lineTo(gx + gw, gy + row * chh); }
  ctx.stroke();
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.2; ctx.strokeRect(gx, gy, gw, gh);

  const px = gx + ch.playerCol * cw, py = gy + ch.playerRow * chh;
  const dest = ch.ports.find((p) => p.name === ch.course.toPort);
  if (dest) {                                                              // the course line
    ctx.setLineDash([3, 2.2]); ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(gx + (dest.col + 0.5) * cw, gy + (dest.row + 0.5) * chh); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const port of ch.ports) {
    const x = gx + (port.col + 0.5) * cw, y = gy + (port.row + 0.5) * chh;
    ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fillStyle = port.known ? c.cobaltDeep : c.glaze; ctx.fill();
    ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.1; ctx.stroke();
    if (port.known) { ctx.beginPath(); ctx.arc(x, y, 1, 0, 7); ctx.fillStyle = c.glaze; ctx.fill(); }
    const side = port.tagSide ?? 's';
    const ly = side.includes('n') ? y - 5.5 : y + 12.5;
    const align = side.includes('w') ? 'right' : side.includes('e') ? 'left' : 'center';
    const lx = align === 'right' ? x + 5 : align === 'left' ? x - 5 : x;
    label(ctx, port.name, Math.max(gx + 2, Math.min(gx + gw - 2, lx)), ly, { size: 10, weight: port.known ? 800 : 600, align, colour: port.known ? c.cobaltDeep : c.cobaltMid, halo: c.glaze, clampTo: [gx + 1, gx + gw - 1] });
  }
  for (const e of ch.enemies) {                                            // enemy marks: purple diamonds
    const x = gx + e.col * cw, y = gy + e.row * chh;
    ctx.beginPath(); ctx.moveTo(x, y - 4.2); ctx.lineTo(x + 3.6, y); ctx.lineTo(x, y + 4.2); ctx.lineTo(x - 3.6, y); ctx.closePath();
    ctx.fillStyle = c.manganese; ctx.fill(); ctx.strokeStyle = c.glaze; ctx.lineWidth = 0.9; ctx.stroke();
  }
  ctx.save(); ctx.translate(px, py); ctx.rotate((ch.headingDeg * Math.PI) / 180);   // the ship
  ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.lineTo(4.2, 4.5); ctx.lineTo(0, 2.2); ctx.lineTo(-4.2, 4.5); ctx.closePath();
  ctx.fillStyle = c.cobaltDeep; ctx.fill(); ctx.strokeStyle = c.glaze; ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore();

  run(ctx, [{ t: `${ch.chartedPct}%`, weight: 800, size: theme.size.key, colour: c.accent }, { t: ' glazed', weight: 800 }, { t: ` · ${ch.reaches.length} reaches · ${ch.ports.length} ports` }], gx, gy + gh + 15, theme);
}

function drawKeysLine(ctx, scene, theme) {
  const c = theme.color, r = LAYOUT.keys;
  ctx.fillStyle = wash(c.glaze, 0.96); ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  const segs = [];
  scene.hud.keys.split(' · ').forEach((part, i) => {
    const cut = /^(\S+(?: \d)*)\s(.*)$/.exec(part) ?? [null, part, ''];
    if (i) segs.push({ t: '  ·  ', colour: c.cobaltMid });
    segs.push({ t: cut[1], weight: 800 }, { t: ' ' + cut[2], weight: 500 });
  });
  run(ctx, segs, r.x + r.w / 2, r.y + 11.6, theme, 'center');
}

function drawFrameRule(ctx, theme) {
  const c = theme.color, { w, h } = theme.view;
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 2.4; ctx.strokeRect(1.2, 1.2, w - 2.4, h - 2.4);
  ctx.lineWidth = 0.7; ctx.strokeRect(4.5, 4.5, w - 9, h - 9);
}

// ---------------------------------------------------------------- the pieces panels are made of

/** A tableau: white glaze ground, cobalt double rule with notched corners and a dot in each, a small-caps title. */
function plaque(ctx, r, theme, title, aside) {
  const c = theme.color;
  ctx.fillStyle = wash(c.cobaltDeep, 0.24); ctx.fillRect(r.x + 2, r.y + 3, r.w, r.h);
  ctx.fillStyle = c.glaze; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.6; ctx.strokeRect(r.x + 0.8, r.y + 0.8, r.w - 1.6, r.h - 1.6);
  const i = 3.8, n = 4.5, x0 = r.x + i, y0 = r.y + i, x1 = r.x + r.w - i, y1 = r.y + r.h - i;
  ctx.beginPath();
  ctx.moveTo(x0 + n, y0); ctx.lineTo(x1 - n, y0); ctx.arc(x1, y0, n, Math.PI, Math.PI / 2, true);
  ctx.lineTo(x1, y1 - n); ctx.arc(x1, y1, n, -Math.PI / 2, Math.PI, true);
  ctx.lineTo(x0 + n, y1); ctx.arc(x0, y1, n, 0, -Math.PI / 2, true);
  ctx.lineTo(x0, y0 + n); ctx.arc(x0, y0, n, Math.PI / 2, 0, true);
  ctx.strokeStyle = c.cobaltMid; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.fillStyle = c.cobaltDeep;
  for (const [px, py] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { ctx.beginPath(); ctx.arc(px + (px === x0 ? 0.6 : -0.6), py + (py === y0 ? 0.6 : -0.6), 1.5, 0, 7); ctx.fill(); }
  label(ctx, title, r.x + 10, r.y + 17, { size: theme.size.title, family: theme.font.display, weight: 400, colour: c.cobaltDeep, spacing: 0.7 });
  if (aside) label(ctx, aside, r.x + r.w - 10, r.y + 17, { size: 10.5, weight: 700, align: 'right', colour: c.cobaltDeep });
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(r.x + 9, r.y + 21.5); ctx.lineTo(r.x + r.w - 9, r.y + 21.5); ctx.stroke();
}

/** A small callout: glaze ground, a ruled border in `ink`, lines of mixed text, an optional pointer. */
function tag(ctx, cx, top, lines, theme, { ink, pointer }) {
  const c = theme.color;
  const widths = lines.map((segs) => measure(ctx, segs, theme));
  const w = Math.max(...widths) + 14, h = lines.length * 12.6 + 6.5;
  const x = Math.round(Math.max(8, Math.min(theme.view.w - 8 - w, cx - w / 2))), y = Math.round(top);
  if (pointer) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1.1; ctx.beginPath();
    ctx.moveTo(pointer[0], pointer[1]); ctx.lineTo(Math.max(x + 6, Math.min(x + w - 6, pointer[0])), pointer[1] < y ? y : y + h); ctx.stroke();
    ctx.beginPath(); ctx.arc(pointer[0], pointer[1], 2, 0, 7); ctx.fillStyle = ink; ctx.fill();
  }
  ctx.fillStyle = wash(c.cobaltDeep, 0.2); ctx.fillRect(x + 1.5, y + 2, w, h);
  ctx.fillStyle = c.glaze; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.strokeRect(x + 0.65, y + 0.65, w - 1.3, h - 1.3);
  lines.forEach((segs, i) => run(ctx, segs.map((s) => ({ colour: ink, ...s })), x + 7, y + 13.2 + i * 12.6, theme));
}

/** A row of text segments of mixed weight, size and colour; a segment may instead be a small bar. */
function run(ctx, segs, x, y, theme, align = 'left') {
  const total = measure(ctx, segs, theme);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  for (const s of segs) {
    if (s.bar != null) { bar(ctx, cx, y - 7.5, s.w, 7.5, s.bar, theme, s.colour); cx += s.w; continue; }
    setFont(ctx, s, theme);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = s.colour ?? theme.color.cobaltDeep;
    ctx.fillText(s.t, cx, y);
    cx += ctx.measureText(s.t).width;
  }
  ctx.letterSpacing = '0px';
}

function measure(ctx, segs, theme) {
  let w = 0;
  for (const s of segs) { if (s.bar != null) { w += s.w; continue; } setFont(ctx, s, theme); w += ctx.measureText(s.t).width; }
  ctx.letterSpacing = '0px';
  return w;
}

function setFont(ctx, s, theme) {
  ctx.font = font(s.size ?? theme.size.body, s.display ? theme.font.display : theme.font.text, s.display ? 400 : s.weight ?? 600);
  ctx.letterSpacing = `${s.spacing ?? (s.display ? 0.5 : 0)}px`;
}

/** One piece of text; `halo` paints glaze behind the letters so they read over the chart. */
function label(ctx, text, x, y, o) {
  ctx.font = font(o.size, o.family ?? '"Alegreya", serif', o.weight ?? 600, o.italic);
  ctx.letterSpacing = `${o.spacing ?? 0}px`;
  ctx.textAlign = o.align ?? 'left'; ctx.textBaseline = 'alphabetic';
  if (o.clampTo) {
    const w = ctx.measureText(text).width, left = ctx.textAlign === 'center' ? x - w / 2 : ctx.textAlign === 'right' ? x - w : x;
    x += Math.max(0, o.clampTo[0] - left) - Math.max(0, left + w - o.clampTo[1]);
  }
  if (o.halo) { ctx.strokeStyle = o.halo; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
  ctx.fillStyle = o.colour; ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

/** A bar: ruled box, filled to `frac`. */
function bar(ctx, x, y, w, h, frac, theme, colour) {
  const c = theme.color;
  ctx.fillStyle = c.glaze; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 0.9; ctx.strokeRect(x + 0.45, y + 0.45, w - 0.9, h - 0.9);
}

function splitBanner(text) {
  const i = text.indexOf('!');
  return i < 0 ? [text, ''] : [text.slice(0, i + 1), text.slice(i + 1).trim()];
}

/** Split a sentence so its first number can be painted in the accent. */
function numberSegments(text, style, accent) {
  const m = /^(\D*)(\d+)(.*)$/.exec(text);
  return m ? [{ ...style, t: m[1] }, { ...style, t: m[2], weight: 800, size: style.size + 3, colour: accent }, { ...style, t: m[3] }] : [{ ...style, t: text }];
}

function compassName(deg) {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return names[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

function titleCase(name) {
  return name.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
}
