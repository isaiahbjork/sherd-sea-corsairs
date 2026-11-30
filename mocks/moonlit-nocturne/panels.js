// panels.js — every panel, tag and banner: dark indigo glass, amber hairlines, ivory type,
// amber for the one number that matters in each.

import { rgba, font } from './theme.js';
import { SHIP_CLASSES } from './ships.js';

const RAD = Math.PI / 180;

// Draw the whole interface over the finished sea. `marks` carries where things ended up on screen:
// { ships: { id: box }, moon, sectorTag, camera }.
export function drawPanels(ctx, scene, theme, marks) {
  const L = theme.layout;
  const left = L.margin;
  const right = L.w - L.margin - L.rightW;
  drawSceneTags(ctx, scene, theme, marks);
  drawBanner(ctx, scene, theme);
  drawWindPanel(ctx, scene, theme, left, L.margin, L.leftW, 130);
  drawCrewCargoPanel(ctx, scene, theme, left, L.h - L.margin - 186, L.leftW, 186);
  drawSeaChartPanel(ctx, scene, theme, right, L.margin, L.rightW, 172);
  drawShipCard(ctx, scene, theme, right, L.h - L.margin - 146, L.rightW, 146);
  drawKeysLine(ctx, scene, theme);
}

// WIND & POINT OF SAIL: the rose with the wind arrow, her heading and the no-go wedge.
function drawWindPanel(ctx, scene, theme, x, y, w, h) {
  const pal = theme.palette;
  const sail = scene.hud.sail;
  const ship = playerOf(scene);
  plate(ctx, pal, x, y, w, h);
  title(ctx, pal, 'Wind & Point of Sail', x + 9, y + 17, w - 18);

  const cx = x + 43;
  const cy = y + 76;
  const r = 32;
  const pt = (deg, radius) => [cx + Math.sin(deg * RAD) * radius, cy - Math.cos(deg * RAD) * radius];
  // no-go wedge: 45 degrees either side of the wind's eye
  ctx.fillStyle = rgba(pal.vermilion, 0.5);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r - 1.5, (scene.wind.fromDeg - 45 - 90) * RAD, (scene.wind.fromDeg + 45 - 90) * RAD);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(pal.ivory, 0.9);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = pt(i * 22.5, r);
    const b = pt(i * 22.5, r - (i % 4 === 0 ? 5 : i % 2 === 0 ? 3.5 : 2));
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  for (const [deg, letter] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) {
    const p = pt(deg, r - 11);
    put(ctx, letter, p[0], p[1] + 3.5, { kind: 'display', size: 10.5, color: rgba(pal.ivory, 0.85), align: 'center' });
  }
  // her heading: an amber hull pointing where she sails
  const bowTip = pt(ship.headingDeg, 21);
  const qa = pt(ship.headingDeg + 150, 9);
  const qb = pt(ship.headingDeg - 150, 9);
  const stern = pt(ship.headingDeg + 180, 5);
  ctx.fillStyle = pal.amber;
  ctx.beginPath();
  ctx.moveTo(bowTip[0], bowTip[1]);
  ctx.lineTo(qa[0], qa[1]);
  ctx.lineTo(stern[0], stern[1]);
  ctx.lineTo(qb[0], qb[1]);
  ctx.closePath();
  ctx.fill();
  // the wind arrow, flying in from where it blows
  const tail = pt(scene.wind.fromDeg, r + 6);
  const head = pt(scene.wind.fromDeg, 11);
  ctx.strokeStyle = pal.ivory;
  ctx.fillStyle = pal.ivory;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tail[0], tail[1]);
  ctx.lineTo(head[0], head[1]);
  ctx.stroke();
  const ha = pt(scene.wind.fromDeg - 16, 19);
  const hb = pt(scene.wind.fromDeg + 16, 19);
  ctx.beginPath();
  ctx.moveTo(head[0], head[1]);
  ctx.lineTo(ha[0], ha[1]);
  ctx.lineTo(hb[0], hb[1]);
  ctx.closePath();
  ctx.fill();

  const tx = x + 88;
  put(ctx, `WIND ${sail.windLabel}`, tx, y + 42, { size: 10.5, weight: 700, color: pal.ivory });
  put(ctx, sail.point, tx, y + 57, { size: 11.5, weight: 700, color: pal.amber, spacing: 0.4 });
  put(ctx, sail.tack, tx, y + 70, { size: 10, color: rgba(pal.ivory, 0.9), italic: true });
  const big = put(ctx, sail.speedKn.toFixed(1), tx, y + 93, { size: 19, weight: 700, color: pal.amber });
  put(ctx, 'kn', tx + big + 4, y + 93, { size: 11, color: pal.ivory });
  put(ctx, `drive ${sail.drivePct}%`, tx, y + 108, { size: 10.5, color: pal.ivory });
  meter(ctx, pal, tx, y + 112, w - 88 - 10, 4, sail.drivePct / 100, pal.amber);
  put(ctx, 'no-go', x + 9, y + h - 8, { size: 10, color: pal.vermilion, italic: true });
  put(ctx, `canvas ${sail.canvasPct}%`, x + w - 10, y + h - 8, { size: 10, color: rgba(pal.ivory, 0.9), align: 'right' });
}

// CREW & CARGO: hands at their stations with what each buys, and the hold that slows her.
function drawCrewCargoPanel(ctx, scene, theme, x, y, w, h) {
  const pal = theme.palette;
  const crew = scene.hud.crew;
  const cargo = scene.hud.cargo;
  plate(ctx, pal, x, y, w, h);
  title(ctx, pal, 'Crew & Cargo', x + 9, y + 17, w - 18);
  const count = put(ctx, String(crew.total), x + w - 46, y + 17, { size: 13, weight: 700, color: pal.amber, align: 'right' });
  void count;
  put(ctx, 'hands', x + w - 10, y + 17, { size: 10.5, color: pal.ivory, align: 'right' });

  let ty = y + 36;
  crew.stations.forEach((station, i) => {
    put(ctx, station.name, x + 9, ty, { size: 10.5, weight: 700, color: pal.ivory, spacing: 0.3 });
    put(ctx, String(station.hands), x + 69, ty, { size: 12, weight: 700, color: pal.amber, align: 'right' });
    put(ctx, station.effect, x + w - 10, ty, { size: 10, color: pal.ivory, align: 'right' });
    // one pip per hand, lit for this station's share
    const pipW = (w - 20) / crew.total;
    for (let k = 0; k < crew.total; k++) {
      const before = crew.stations.slice(0, i).reduce((sum, st) => sum + st.hands, 0);
      const lit = k >= before && k < before + station.hands;
      ctx.fillStyle = lit ? pal.amber : rgba(pal.ivory, 0.2);
      ctx.fillRect(x + 10 + k * pipW, ty + 4, Math.max(1, pipW - 1), 3);
    }
    ty += 21;
  });

  put(ctx, 'morale', x + 9, ty - 1, { size: 10, color: rgba(pal.ivory, 0.9), italic: true });
  meter(ctx, pal, x + 50, ty - 7, w - 50 - 44, 5, crew.morale, pal.ivory);
  put(ctx, `${Math.round(crew.morale * 100)}%`, x + w - 10, ty - 1, { size: 10.5, color: pal.ivory, align: 'right' });
  rule(ctx, pal, x + 9, ty + 6, w - 18);

  ty += 22;
  put(ctx, 'HOLD', x + 9, ty, { size: 10.5, weight: 700, color: pal.ivory, spacing: 0.3 });
  const tonsW = put(ctx, `${cargo.tons} / ${cargo.capacity}`, x + 46, ty, { size: 13, weight: 700, color: pal.amber });
  put(ctx, 't', x + 46 + tonsW + 3, ty, { size: 11, color: pal.ivory });
  put(ctx, `${Math.round((cargo.tons / cargo.capacity) * 100)}% laden`, x + w - 10, ty, { size: 10, color: rgba(pal.ivory, 0.9), align: 'right', italic: true });
  // the hold as one bar, a block per good
  const bx = x + 10;
  const bw = w - 20;
  ctx.fillStyle = rgba(pal.ivory, 0.16);
  ctx.fillRect(bx, ty + 5, bw, 7);
  let run = 0;
  cargo.items.forEach((item, i) => {
    const iw = (item.tons / cargo.capacity) * bw;
    ctx.fillStyle = i % 2 === 0 ? pal.amber : pal.ivory;
    ctx.fillRect(bx + run, ty + 5, iw - 1.5, 7);
    run += iw;
  });
  ctx.strokeStyle = rgba(pal.ivory, 0.6);
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - 0.5, ty + 4.5, bw + 1, 8);
  ty += 26;
  cargo.items.forEach((item, i) => {
    const col = i % 2;
    const rowY = ty + Math.floor(i / 2) * 13;
    const gx = x + 10 + col * ((w - 20) / 2);
    ctx.fillStyle = i % 2 === 0 ? pal.amber : pal.ivory;
    ctx.fillRect(gx, rowY - 7, 5, 7);
    put(ctx, `${item.good} ${item.tons} t`, gx + 9, rowY, { size: 10.5, color: pal.ivory });
  });
  ty += 13 + 17;
  const lead = put(ctx, 'WEIGHT COSTS SPEED', x + 9, ty, { size: 10, weight: 700, color: pal.ivory, spacing: 0.2 });
  put(ctx, `−${cargo.speedCostPct}%`, x + 9 + lead + 6, ty, { size: 12, weight: 700, color: pal.vermilion });
}

// SEA CHART: the grid of squares, charted and not, with ports, her position, enemy marks and the course.
function drawSeaChartPanel(ctx, scene, theme, x, y, w, h) {
  const pal = theme.palette;
  const chart = scene.chart;
  plate(ctx, pal, x, y, w, h);
  title(ctx, pal, 'Sea Chart', x + 9, y + 17, w - 18);
  put(ctx, `night ${scene.day} · ${titleCase(scene.seaName)}`, x + w - 10, y + 17, { size: 10, color: rgba(pal.ivory, 0.9), align: 'right', italic: true });

  const cell = Math.floor((w - 16) / chart.cols);
  const gx = x + Math.round((w - cell * chart.cols) / 2);
  const gy = y + 26;
  const isCharted = (c, r) => chart.charted[r]?.[c] === '#';
  for (let r = 0; r < chart.rows; r++) {
    for (let c = 0; c < chart.cols; c++) {
      const px = gx + c * cell;
      const py = gy + r * cell;
      if (isCharted(c, r)) {
        ctx.fillStyle = pal.lit;
        ctx.fillRect(px, py, cell, cell);
        ctx.strokeStyle = rgba(pal.ivory, 0.22);
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      } else {
        ctx.fillStyle = pal.void;
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = rgba(pal.ivory, 0.28);
        ctx.fillRect(px + cell / 2 - 0.5, py + cell / 2 - 0.5, 1, 1);
      }
    }
  }
  // the edge of what is known, as a bright coastline of knowledge
  ctx.strokeStyle = rgba(pal.ivory, 0.9);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 0; r < chart.rows; r++) {
    for (let c = 0; c < chart.cols; c++) {
      if (!isCharted(c, r)) continue;
      const px = gx + c * cell;
      const py = gy + r * cell;
      if (!isCharted(c, r - 1)) { ctx.moveTo(px, py + 0.5); ctx.lineTo(px + cell, py + 0.5); }
      if (!isCharted(c, r + 1)) { ctx.moveTo(px, py + cell - 0.5); ctx.lineTo(px + cell, py + cell - 0.5); }
      if (!isCharted(c - 1, r)) { ctx.moveTo(px + 0.5, py); ctx.lineTo(px + 0.5, py + cell); }
      if (!isCharted(c + 1, r)) { ctx.moveTo(px + cell - 0.5, py); ctx.lineTo(px + cell - 0.5, py + cell); }
    }
  }
  ctx.stroke();

  const at = (col, row) => [gx + (col + 0.5) * cell, gy + (row + 0.5) * cell];
  const me = at(chart.playerCol, chart.playerRow);
  const bound = chart.ports.find((p) => p.name === chart.course.toPort);
  if (bound) {
    const to = at(bound.col, bound.row);
    ctx.strokeStyle = pal.amber;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(me[0], me[1]);
    ctx.lineTo(to[0], to[1]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const port of chart.ports) {
    const p = at(port.col, port.row);
    ctx.lineWidth = 1.2;
    if (port.known) {
      ctx.fillStyle = pal.amber;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = rgba(pal.ivory, 0.9);
      ctx.beginPath();
      ctx.arc(p[0], p[1], 2.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const style = { size: 10, color: port.known ? pal.ivory : rgba(pal.ivory, 0.85), italic: !port.known };
    const width = measure(ctx, port.name, style);
    let lx = p[0] + 5;
    let ly = p[1] + 3.5;
    if (lx + width > x + w - 6) { lx = p[0] - width / 2; ly = p[1] + 14; }      // no room: hang it under
    if (lx + width > x + w - 6) lx = x + w - 6 - width;
    if (port.col >= 6 && port.known) { lx = p[0] - 5 - width; ly = p[1] + 3.5; }
    put(ctx, port.name, lx, ly, style);
  }
  for (const foe of chart.enemies) {
    const p = at(foe.col, foe.row);
    const off = Math.hypot(p[0] - me[0], p[1] - me[1]) < 5 ? 6 : 0;   // nudge a foe alongside so both marks read
    ctx.strokeStyle = pal.vermilion;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p[0] - 3 - off, p[1] - 3 + off * 0.2);
    ctx.lineTo(p[0] + 3 - off, p[1] + 3 + off * 0.2);
    ctx.moveTo(p[0] + 3 - off, p[1] - 3 + off * 0.2);
    ctx.lineTo(p[0] - 3 - off, p[1] + 3 + off * 0.2);
    ctx.stroke();
  }
  // her own mark: an ivory arrowhead on her heading
  const tip = [me[0] + Math.sin(chart.headingDeg * RAD) * 6, me[1] - Math.cos(chart.headingDeg * RAD) * 6];
  const wa = [me[0] + Math.sin((chart.headingDeg + 140) * RAD) * 5, me[1] - Math.cos((chart.headingDeg + 140) * RAD) * 5];
  const wb = [me[0] + Math.sin((chart.headingDeg - 140) * RAD) * 5, me[1] - Math.cos((chart.headingDeg - 140) * RAD) * 5];
  ctx.fillStyle = pal.ivory;
  ctx.strokeStyle = pal.void;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]);
  ctx.lineTo(wa[0], wa[1]);
  ctx.lineTo(me[0], me[1]);
  ctx.lineTo(wb[0], wb[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const by = y + h - 9;
  const pct = put(ctx, `${chart.chartedPct}%`, x + 9, by, { size: 12.5, weight: 700, color: pal.amber });
  put(ctx, `charted · ${chart.reaches.length} reaches`, x + 9 + pct + 4, by, { size: 10.5, color: pal.ivory });
}

// The ship's own card: class, hull and canvas, gold, the two batteries and the shot in the guns.
function drawShipCard(ctx, scene, theme, x, y, w, h) {
  const pal = theme.palette;
  const ship = playerOf(scene);
  const hud = scene.hud;
  const cls = SHIP_CLASSES[hud.ship.cls];
  plate(ctx, pal, x, y, w, h);
  title(ctx, pal, titleCase(ship.name), x + 9, y + 17, w - 18);
  put(ctx, `${cls?.label ?? hud.ship.cls} · ${hud.ship.gunsPerSide} guns a side`, x + 9, y + 34, { size: 10, color: rgba(pal.ivory, 0.92), italic: true });

  const bars = [['HULL', hud.ship.hull, pal.ivory], ['CANVAS', hud.ship.canvas, pal.ivory]];
  bars.forEach(([name, frac, color], i) => {
    const by = y + 49 + i * 14;
    put(ctx, name, x + 9, by, { size: 10.5, weight: 700, color: pal.ivory, spacing: 0.3 });
    meter(ctx, pal, x + 62, by - 7, w - 62 - 40, 6, frac, color);
    put(ctx, `${Math.round(frac * 100)}%`, x + w - 10, by, { size: 10.5, color: pal.ivory, align: 'right' });
  });

  const gold = put(ctx, hud.cargo.gold.toLocaleString('en-US'), x + 9, y + 83, { size: 16, weight: 700, color: pal.amber });
  put(ctx, hud.cargo.coin ?? 'gold', x + 9 + gold + 5, y + 83, { size: 10.5, color: pal.ivory });
  rule(ctx, pal, x + 9, y + 89, w - 18);

  const sides = [['PORT', hud.guns.port.reload], ['STARBOARD', hud.guns.starboard.reload]];
  sides.forEach(([name, reload], i) => {
    const by = y + 103 + i * 13;
    const ready = reload >= 1;
    put(ctx, name, x + 9, by, { size: 10.5, weight: 700, color: pal.ivory, spacing: 0.3 });
    put(ctx, ready ? 'ready' : 'reloading', x + 82, by, { size: 10.5, color: ready ? pal.amber : pal.vermilion, italic: true });
    if (!ready) meter(ctx, pal, x + 132, by - 6, w - 132 - 10, 5, reload, pal.vermilion);
    else {
      ctx.fillStyle = pal.amber;
      ctx.beginPath();
      ctx.arc(x + w - 14, by - 3.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const chipW = (w - 18 - 8) / hud.guns.shots.length;
  hud.guns.shots.forEach((shot, i) => {
    const cx = x + 9 + i * (chipW + 4);
    const cy = y + h - 22;
    const live = shot === hud.guns.shot;
    ctx.fillStyle = live ? pal.amber : rgba(pal.ivory, 0.08);
    ctx.fillRect(cx, cy, chipW, 15);
    ctx.strokeStyle = live ? pal.amber : rgba(pal.ivory, 0.7);
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, cy + 0.5, chipW - 1, 14);
    put(ctx, shot.toUpperCase(), cx + chipW / 2, cy + 11, { size: 10, weight: 700, color: live ? pal.void : pal.ivory, align: 'center', spacing: 0.4 });
  });
}

// The banner for the moment, top centre: BROADSIDE! and what it did.
function drawBanner(ctx, scene, theme) {
  const pal = theme.palette;
  const text = scene.hud.banner;
  const cut = text.indexOf('!') + 1;
  const head = cut > 0 ? text.slice(0, cut) : text;
  const tail = cut > 0 ? text.slice(cut).trim() : '';
  const headStyle = { kind: 'display', size: theme.type.size.banner, color: pal.amber, spacing: 1.2 };
  const tailStyle = { size: 11.5, color: pal.ivory, weight: 700 };
  const headW = measure(ctx, titleCase(head), headStyle);
  const tailW = measure(ctx, tail, tailStyle);
  const w = headW + tailW + 12 + 44;
  const x = Math.round(theme.layout.w / 2 - w / 2) + 4;
  const y = theme.layout.margin;
  plate(ctx, pal, x, y, w, 32, pal.vermilion);
  for (const dx of [11, w - 11]) {
    ctx.fillStyle = pal.vermilion;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 11);
    ctx.lineTo(x + dx + 4.5, y + 16);
    ctx.lineTo(x + dx, y + 21);
    ctx.lineTo(x + dx - 4.5, y + 16);
    ctx.closePath();
    ctx.fill();
  }
  put(ctx, titleCase(head), x + 22, y + 23, headStyle);
  put(ctx, tail, x + 22 + headW + 12, y + 21, tailStyle);
}

// One slim line of keys along the bottom.
function drawKeysLine(ctx, scene, theme) {
  const pal = theme.palette;
  const L = theme.layout;
  const items = scene.hud.keys.split(' · ').map((item) => {
    const cut = item.lastIndexOf(' ');
    return [item.slice(0, cut), item.slice(cut + 1)];
  });
  const keyStyle = { size: 10.5, weight: 700, color: pal.amber };
  const wordStyle = { size: 10.5, color: pal.ivory };
  let total = 0;
  for (const [key, word] of items) total += measure(ctx, key, keyStyle) + 4 + measure(ctx, word, wordStyle);
  total += (items.length - 1) * 15;
  const w = total + 22;
  const x = Math.round(L.w / 2 - w / 2) + 3;
  const y = L.h - L.margin - 17;
  plate(ctx, pal, x, y, w, 17);
  let tx = x + 11;
  items.forEach(([key, word], i) => {
    tx += put(ctx, key, tx, y + 12, keyStyle) + 4;
    tx += put(ctx, word, tx, y + 12, wordStyle);
    if (i < items.length - 1) {
      put(ctx, '·', tx + 7.5, y + 12, { size: 10.5, color: rgba(pal.ivory, 0.7), align: 'center' });
      tx += 15;
    }
  });
}

// Tags that hang on things in the scene: her name, the enemy alongside, the sail on the horizon,
// the cannon arc.
function drawSceneTags(ctx, scene, theme, marks) {
  const pal = theme.palette;
  const L = theme.layout;
  const player = playerOf(scene);
  const target = scene.hud.target;

  for (const ship of scene.ships) {
    const box = marks.ships[ship.id];
    if (!box) continue;
    const cls = SHIP_CLASSES[ship.cls];
    if (ship.id === scene.playerId) {
      const style = { kind: 'display', size: 13, color: pal.ivory, spacing: 0.8 };
      const w = measure(ctx, titleCase(ship.name), style) + 18;
      const x = Math.round(box.x - w / 2 - 14);
      const y = Math.round(box.bottom + 9);
      plate(ctx, pal, x, y, w, 18);
      put(ctx, titleCase(ship.name), x + 9, y + 13, style);
    } else if (box.far && ship.hostile) {
      // ENEMY SAIL ON THE HORIZON: kept clear of the moon's disc, tied to the sail by a vermilion thread
      const headStyle = { size: 10.5, weight: 700, color: pal.ivory, spacing: 0.5 };
      const w = measure(ctx, 'ENEMY SAIL ON THE HORIZON', headStyle) + 30;
      const moon = marks.moon;
      let x = Math.max(box.right, moon.x + moon.r) + 14;
      if (x + w > L.w - L.margin - L.rightW - 6) x = Math.min(box.left, moon.x - moon.r) - 14 - w;
      const y = Math.round(Math.max(L.margin + 38, box.top - 26));
      const range = Math.hypot(ship.x - player.x, ship.y - player.y) / 1852;
      ctx.strokeStyle = pal.vermilion;
      ctx.lineWidth = 1.3;
      const tieX = x > box.right ? x : x + w;
      ctx.beginPath();
      ctx.moveTo(tieX, y + 16);
      ctx.lineTo((box.left + box.right) / 2 + (x > box.right ? 9 : -9), box.top + 9);
      ctx.stroke();
      plate(ctx, pal, x, y, w, 32, pal.vermilion);
      ctx.fillStyle = pal.vermilion;
      ctx.beginPath();
      ctx.moveTo(x + 9, y + 13.5);
      ctx.lineTo(x + 17, y + 13.5);
      ctx.lineTo(x + 13, y + 6);
      ctx.closePath();
      ctx.fill();
      put(ctx, 'ENEMY SAIL ON THE HORIZON', x + 22, y + 14, headStyle);
      const nameW = put(ctx, titleCase(ship.name), x + 9, y + 26.5, { size: 10.5, weight: 700, color: pal.amber });
      put(ctx, `· ${cls.label.toLowerCase()} · ${range.toFixed(1)} nm, closing`, x + 9 + nameW + 4, y + 26.5, { size: 10.5, color: pal.ivory });
    } else if (box.far) {
      put(ctx, `${titleCase(ship.name)}, ${cls.label.toLowerCase()}`, box.x, camera2(marks).horizonY + 13, { size: 10, color: pal.ivory, align: 'center', italic: true, halo: pal.ink });
    } else {
      // the enemy alongside: name, class, range and a hull bar
      const w = 152;
      let x = Math.round(box.right + 12);
      if (x + w > L.w - L.margin) x = L.w - L.margin - w;
      const y = Math.round(Math.min(Math.max(box.top + 44, L.margin + 172 + 6), L.h - 200));
      ctx.strokeStyle = pal.vermilion;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y + 12);
      ctx.lineTo(box.right - 6, y + 12);
      ctx.stroke();
      plate(ctx, pal, x, y, w, 44, pal.vermilion);
      const nameW = put(ctx, titleCase(ship.name), x + 9, y + 15, { kind: 'display', size: 13, color: pal.ivory, spacing: 0.8 });
      void nameW;
      put(ctx, `${Math.round(target?.rangeM ?? 0)} m`, x + w - 9, y + 15, { size: 11.5, weight: 700, color: pal.amber, align: 'right' });
      put(ctx, target?.cls ?? cls.label.toLowerCase(), x + 9, y + 27, { size: 10, color: rgba(pal.ivory, 0.92), italic: true });
      put(ctx, 'HULL', x + 9, y + 39, { size: 10, weight: 700, color: pal.ivory, spacing: 0.3 });
      meter(ctx, pal, x + 40, y + 32, w - 40 - 40, 6, ship.hull, pal.vermilion);
      put(ctx, `${Math.round(ship.hull * 100)}%`, x + w - 9, y + 39, { size: 10.5, weight: 700, color: pal.ivory, align: 'right' });
    }
  }

  // STARBOARD CANNON ARC, hung under the wedge's nearer edge
  if (marks.sectorTag) {
    const aim = scene.aim;
    const headStyle = { size: 10.5, weight: 700, color: pal.ivory, spacing: 0.5 };
    const head = `${aim.side.toUpperCase()} CANNON ARC`;
    const w = measure(ctx, head, headStyle) + 20;
    const x = Math.round(marks.sectorTag.x - w * 0.42);
    const y = Math.round(marks.sectorTag.y + 22);
    ctx.strokeStyle = pal.amber;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(marks.sectorTag.x, marks.sectorTag.y);
    ctx.lineTo(marks.sectorTag.x, y);
    ctx.stroke();
    ctx.fillStyle = pal.amber;
    ctx.beginPath();
    ctx.arc(marks.sectorTag.x, marks.sectorTag.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    plate(ctx, pal, x, y, w, 32);
    put(ctx, head, x + 10, y + 13.5, headStyle);
    const a = put(ctx, 'range', x + 10, y + 26, { size: 10.5, color: pal.ivory });
    const b = put(ctx, `${aim.rangeM} m`, x + 10 + a + 4, y + 26, { size: 11, weight: 700, color: pal.amber });
    const c = put(ctx, '· elev', x + 10 + a + 4 + b + 5, y + 26, { size: 10.5, color: pal.ivory });
    put(ctx, `${aim.elevDeg}°`, x + 10 + a + 4 + b + 5 + c + 4, y + 26, { size: 11, weight: 700, color: pal.amber });
  }

  // harbour light on the horizon
  for (const mark of marks.lands ?? []) {
    put(ctx, mark.label, mark.x, mark.y, { size: 10, color: pal.ivory, align: 'center', italic: true, halo: pal.ink });
  }
}

function camera2(marks) {
  return marks.camera;
}

// --- the small parts every panel is made of ---

// Dark indigo glass with a hairline frame and a second, fainter line inside it.
function plate(ctx, pal, x, y, w, h, frame = pal.amber) {
  ctx.fillStyle = rgba(pal.ink, 0.92);
  ctx.fillRect(x, y, w, h);
  const sheen = ctx.createLinearGradient(0, y, 0, y + h);
  sheen.addColorStop(0, rgba(pal.lit, 0.42));
  sheen.addColorStop(1, rgba(pal.lit, 0.08));
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = frame;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (h > 40) {
    ctx.strokeStyle = rgba(frame, 0.32);
    ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  }
}

function title(ctx, pal, text, x, y, w) {
  put(ctx, text, x, y, { kind: 'display', size: 13.5, color: pal.ivory, spacing: 0.9 });
  rule(ctx, pal, x, y + 5, w);
}

function rule(ctx, pal, x, y, w) {
  ctx.fillStyle = rgba(pal.amber, 0.6);
  ctx.fillRect(x, Math.round(y), w, 1);
}

function meter(ctx, pal, x, y, w, h, frac, color) {
  ctx.fillStyle = rgba(pal.ivory, 0.18);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = rgba(pal.ivory, 0.55);
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}

// Draw one run of text on whole pixels; returns its width so runs can be chained.
function put(ctx, text, x, y, style = {}) {
  applyStyle(ctx, style);
  ctx.textAlign = style.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  const px = Math.round(x);
  const py = Math.round(y);
  if (style.halo) {
    ctx.strokeStyle = rgba(style.halo, 0.9);
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, px, py);
  }
  ctx.fillStyle = style.color;
  ctx.fillText(text, px, py);
  const width = ctx.measureText(text).width;
  ctx.letterSpacing = '0px';
  return width;
}

function measure(ctx, text, style = {}) {
  applyStyle(ctx, style);
  const width = ctx.measureText(text).width;
  ctx.letterSpacing = '0px';
  return width;
}

function applyStyle(ctx, style) {
  ctx.font = font(style.kind ?? 'text', style.size ?? 10.5, style.weight ?? 400, style.italic ?? false);
  ctx.letterSpacing = `${style.spacing ?? 0}px`;
}

function playerOf(scene) {
  return scene.ships.find((s) => s.id === scene.playerId) ?? scene.ships[0];
}

function titleCase(text) {
  return text.toLowerCase().replace(/(^|[\s-])([a-z])/g, (m, gap, ch) => gap + ch.toUpperCase());
}
