// Every panel, tag and banner: black glaze plates with clay and white lettering, each edged with a
// fine meander. Laid out in the 768 x 480 design space; the centre of the frame stays open.

import { thin, displayFont, textFont } from './palette.js';
import { SHIP_CLASSES, mastheadOnScreen } from './ship-silhouettes.js';
import { sectorAnchor } from './gunnery-drawing.js';

const RAD = Math.PI / 180;

// All the fixed panels round the edge of the frame.
// Returns the clickable regions: the crew stations and the three kinds of shot.
export function drawPanels(ctx, scene, theme) {
  drawWindPanel(ctx, scene, theme, 8, 8, 170, 146);
  drawChartPanel(ctx, scene, theme, 592, 8, 168, 164);
  drawCrewCargoPanel(ctx, scene, theme, 8, 304, 210, 154);
  drawGoalsPanel(ctx, scene, theme, 8, 162, 170, 134);
  drawShipCard(ctx, scene, theme, 558, 334, 202, 124);
  if (scene.hud.banner) drawBanner(ctx, scene.hud.banner, theme, 384, 9);
  drawKeys(ctx, scene.hud.keys, theme);
  const regions = scene.hud.crew.stations.map((s, i) => ({ x: 8, y: 304 + 28 + i * 14, w: 210, h: 14, crewTo: s.key }));
  const third = (202 - 16 - 8) / 3;
  scene.hud.guns.shots.forEach((kind, i) => regions.push({ x: 558 + 8 + i * (third + 4), y: 334 + 98, w: third, h: 16, shot: kind }));
  return regions;
}

// Tags that follow things in the world: ship names, the sail on the horizon, the cannon arc.
export function drawTags(ctx, camera, scene, theme) {
  const byId = (id) => scene.ships.find((s) => s.id === id);
  const C = theme.color;

  const sighted = scene.hud.sighting && byId(scene.hud.sighting.shipId);
  if (sighted) {
    const top = mastheadOnScreen(sighted, camera);
    const foot = camera.project(sighted.x, sighted.y, 0);
    if (top && foot) {
      const cls = SHIP_CLASSES[sighted.cls].label.toLowerCase();
      drawTag(ctx, theme, { x: foot.x - 6, y: top.y - 37, align: 'center', point: { x: foot.x, y: top.y - 2 },
        head: 'ENEMY SAIL ON THE HORIZON', headPlate: C.purple,
        lines: [[{ t: sighted.name, c: C.white, w: 700 }, { t: ` · ${cls} · ${scene.hud.sighting.rangeNm} nm`, c: C.clay }]] });
    }
  }

  // Hostile sails closing in, each named with its range and what her captain is about.
  for (const ship of scene.ships) {
    if (ship.faction === 'merchant' || ship.id === scene.playerId || ship.sinking || ship.rangeM < 200 || ship.rangeM > 1300 || ship.name === scene.hud.target?.name) continue;
    const top = mastheadOnScreen(ship, camera);
    if (!top || top.x < 190 || top.x > 580) continue;
    drawTag(ctx, theme, { x: Math.max(186, top.x - 20), y: top.y - 34, align: 'left', point: { x: top.x, y: top.y - 2 }, head: ship.name, headPlate: C.purple,
      lines: [[{ t: `${SHIP_CLASSES[ship.cls].label.toLowerCase()} · ${Math.round(ship.rangeM)} m · `, c: C.clay }, { t: 'CLOSING', c: C.white, w: 700 }]] });
  }

  for (const ship of scene.ships) {
    if (ship.faction !== 'merchant' || ship.rangeM > 1500 || ship.name === scene.hud.target?.name) continue;
    const top = mastheadOnScreen(ship, camera);
    if (top) {
      drawTag(ctx, theme, { x: top.x - 4, y: top.y - 20, align: 'center', point: { x: top.x, y: top.y - 2 },
        lines: [[{ t: ship.name, c: C.white, w: 700 }, { t: ' · trader', c: C.clay }]] });
    }
  }

  const target = scene.hud.target && scene.ships.find((s) => s.name === scene.hud.target.name);
  if (target) {
    const top = mastheadOnScreen(target, camera);
    const cls = SHIP_CLASSES[target.cls].label.toLowerCase();
    if (top) {
      drawTag(ctx, theme, { x: Math.min(top.x, 500), y: Math.max(top.y - 30, 180), align: 'center', point: { x: top.x + 4, y: top.y + 4 },
        head: target.name, headPlate: C.purple,
        lines: [[{ t: `${cls} · ${Math.round(scene.hud.target.rangeM)} m`, c: C.clay }]],
        bar: { label: 'HULL', value: scene.hud.target.hull, fill: C.white } });
    }
  }

  const arc = scene.aim && sectorAnchor(camera, scene);
  if (arc) {
    drawTag(ctx, theme, { x: Math.max(arc.x - 30, 470), y: arc.y + 44, align: 'center', point: { x: arc.x + 4, y: arc.y + 12 },
      head: `${scene.aim.side.toUpperCase()} CANNON ARC`,
      lines: [[{ t: 'range ', c: C.clay }, { t: `${Math.round(scene.aim.rangeM)} m`, c: C.white, w: 700 }, { t: ' · elev ', c: C.clay }, { t: `${Math.round(scene.aim.elevDeg)}°`, c: C.white, w: 700 },
        { t: ` · ${scene.aim.shot}`, c: C.clay }], heelLine(scene.aim, C), estimateLine(scene.aim, C)] });
  }

  const me = byId(scene.playerId);
  const at = me && camera.project(me.x, me.y, 0);
  if (at) {
    // under the cannon arc's tag when both stand in the same water, so neither covers the other
    const below = arc ? Math.min(arc.y + 44 + 66, camera.frame.h - 84) : at.y + 40;
    drawTag(ctx, theme, { x: arc ? 360 : Math.max(at.x - 40, 300), y: Math.max(at.y + 40, below), align: 'center',
      head: me.name, lines: [[{ t: `${SHIP_CLASSES[me.cls].label.toLowerCase()} · `, c: C.clay }, { t: `${me.speedKn.toFixed(1)} kn`, c: C.white, w: 700 }],
        helmLine(scene.hud.helm, C), swellLine(scene.hud.helm, C)] });
  }
}

// The helm, proved: how fast the rudder answers, and the turn her wake still shows astern.
function helmLine(helm, C) {
  const parts = [{ t: 'helm answers ', c: C.clay }, { t: `${helm.answerSeconds} s`, c: C.white, w: 700 }];
  const turned = Math.round(Math.abs(helm.cameRoundDeg || 0));
  if (turned >= 8) parts.push({ t: ' · came round ', c: C.clay }, { t: `${turned}° ${helm.cameRoundDeg < 0 ? 'port' : 'stbd'}`, c: C.white, w: 700 });
  else parts.push({ t: ` · heel ${Math.round(Math.abs(helm.heelDeg))}°`, c: C.clay });
  return parts;
}

// The swell she rides: its height, the roll and pitch it gives her, and that it leaves her head alone.
function swellLine(helm, C) {
  const roll = Math.round(Math.abs(helm.rollDeg || 0)), pitch = Math.round(Math.abs(helm.pitchDeg || 0));
  const motion = roll >= pitch ? `rolls ${roll}°` : `pitches ${pitch}°`;
  return [{ t: 'swell ', c: C.clay }, { t: `${(helm.swellM || 0).toFixed(1)} m`, c: C.white, w: 700 },
    { t: ` · ${motion} · `, c: C.clay }, { t: 'helm holds', c: C.white, w: 700 }];
}

// The gun captain's call: how wide the shot will fall and how many balls should strike.
function estimateLine(aim, C) {
  const e = aim.estimate;
  if (!e) return [];
  const parts = [{ t: `spread ±${Math.round(e.spreadM)} m · `, c: C.clay }];
  if (!aim.ready) parts.push({ t: `reloading ${Math.round((aim.reload || 0) * 100)}%`, c: C.white, w: 700 });
  else if (e.targetId) parts.push({ t: 'expect ', c: C.clay }, { t: `${Math.round(e.hits)} of ${e.guns} to hit`, c: C.white, w: 700 });
  else parts.push({ t: 'laid on open water', c: C.clay });
  return parts;
}

// What the heel does to the battery that bears: the wind lays the guns.
function heelLine(aim, C) {
  const lift = Math.round(Math.abs(aim.liftDeg || 0));
  if (lift < 1) return [{ t: 'on an even keel', c: C.clay }];
  if (aim.liftDeg > 0) return [{ t: `windward guns: heel ${lift}° → reach `, c: C.clay }, { t: `+${aim.rangeGainPct}%`, c: C.white, w: 700 }];
  return [{ t: `leeward guns low: heel ${lift}° → hull `, c: C.clay }, { t: `+${aim.hullGainPct}%`, c: C.white, w: 700 }];
}

// ---- the panels -------------------------------------------------------------------------------

function drawWindPanel(ctx, scene, theme, x, y, w, h) {
  const C = theme.color;
  const sail = scene.hud.sail;
  const me = scene.ships.find((s) => s.id === scene.playerId);
  plate(ctx, theme, x, y, w, h, 'WIND & POINT OF SAIL');

  // the wind rose: north up, the no-go wedge in purple-red, the wind arrow in white, her head in clay
  const cx = x + 48, cy = y + 76, r = 30;
  ctx.fillStyle = thin(C.clay, 0.16);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  const from = scene.wind.fromDeg * RAD;
  ctx.fillStyle = C.purple;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, from - Math.PI / 2 - sail.noGoDeg * RAD, from - Math.PI / 2 + sail.noGoDeg * RAD);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = i * 22.5 * RAD, r0 = i % 4 === 0 ? r - 6 : r - 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
    ctx.lineTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    ctx.stroke();
  }
  ctx.font = displayFont(10, 700);
  ctx.fillStyle = C.clay;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [t, a] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) {
    ctx.fillText(t, cx + Math.sin(a * RAD) * (r + 8), cy - Math.cos(a * RAD) * (r + 8) + 0.5);
  }
  // her heading: a clay hull with a pointer to the ring
  const head = me.headingDeg * RAD;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(head);
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, -r + 1); ctx.stroke();
  ctx.fillStyle = C.clay;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.quadraticCurveTo(6, -3, 4, 9);
  ctx.lineTo(-4, 9);
  ctx.quadraticCurveTo(-6, -3, 0, -12);
  ctx.fill();
  ctx.restore();
  // the wind arrow, blowing in from where it comes
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(from);
  ctx.strokeStyle = C.white;
  ctx.fillStyle = C.white;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, -r - 1); ctx.lineTo(0, -15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(-5, -18); ctx.lineTo(5, -18); ctx.closePath(); ctx.fill();
  ctx.restore();

  // the figures
  const tx = x + 96;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  words(ctx, tx, y + 42, [{ t: 'WIND ', c: C.clay, w: 700 }, { t: sail.windLabel, c: C.white, w: 700 }], 10.5);
  ctx.font = textFont(theme.size.key + 2, 700);
  ctx.fillStyle = C.white;
  ctx.fillText(sail.speedKn.toFixed(1), tx, y + 63);
  const wide = ctx.measureText(sail.speedKn.toFixed(1)).width;
  ctx.font = textFont(10.5, 700);
  ctx.fillStyle = C.clay;
  ctx.fillText('kn', tx + wide + 3, y + 63);
  words(ctx, tx, y + 78, [{ t: 'drive ', c: C.clay }, { t: `${sail.drivePct}%`, c: C.white, w: 700 }], 10.5);
  meter(ctx, theme, tx, y + 82, 64, 5, sail.drivePct / 100, C.white);
  words(ctx, tx, y + 101, [{ t: 'canvas ', c: C.clay }, { t: `${sail.canvasPct}%`, c: C.white, w: 700 }], 10.5);
  if (sail.gustPct > 0) words(ctx, tx, y + 114, [{ t: 'gust ', c: C.clay }, { t: `+${sail.gustPct}% wind`, c: C.white, w: 700 }], 10.5);
  else words(ctx, tx, y + 114, [{ t: 'heading ', c: C.clay }, { t: `${String(Math.round(me.headingDeg) % 360).padStart(3, '0')}°`, c: C.white, w: 700 }], 10.5);

  ctx.fillStyle = C.clay;
  ctx.fillRect(x + 8, y + 121, w - 16, 0.8);
  ctx.font = displayFont(12.5, 800);
  ctx.fillStyle = C.white;
  ctx.textAlign = 'left';
  ctx.fillText(sail.point, x + 9, y + 137);
  ctx.textAlign = 'right';
  ctx.font = textFont(10, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText(sail.inIrons ? 'IN IRONS' : sail.gale ? 'GALE' : `no-go ±${sail.noGoDeg}°`, x + w - 9, y + 137);
  ctx.textAlign = 'left';
}

function drawChartPanel(ctx, scene, theme, x, y, w, h) {
  const C = theme.color;
  const chart = scene.chart;
  plate(ctx, theme, x, y, w, h, 'SEA CHART', scene.seaName.toUpperCase());
  const cell = 17;
  const gx = x + (w - chart.cols * cell) / 2, gy = y + 27;
  const at = (col, row) => ({ x: gx + col * cell, y: gy + row * cell });

  // charted squares are clay with a wave tick; uncharted squares stay black glaze
  for (let r = 0; r < chart.rows; r++) {
    for (let c = 0; c < chart.cols; c++) {
      const p = at(c, r);
      if (chart.charted[r][c] === '#') {
        ctx.fillStyle = C.clay;
        ctx.fillRect(p.x, p.y, cell, cell);
        ctx.strokeStyle = thin(C.glaze, 0.5);
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x + 4, p.y + 10.5);
        ctx.quadraticCurveTo(p.x + 6.5, p.y + 7.5, p.x + 9, p.y + 10.5);
        ctx.quadraticCurveTo(p.x + 11.5, p.y + 13.5, p.x + 14, p.y + 10.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = thin(C.clay, 0.5);
        ctx.fillRect(p.x + cell / 2 - 0.6, p.y + cell / 2 - 0.6, 1.2, 1.2);
      }
    }
  }
  ctx.strokeStyle = thin(C.glaze, 0.55);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let c = 0; c <= chart.cols; c++) { ctx.moveTo(gx + c * cell, gy); ctx.lineTo(gx + c * cell, gy + chart.rows * cell); }
  for (let r = 0; r <= chart.rows; r++) { ctx.moveTo(gx, gy + r * cell); ctx.lineTo(gx + chart.cols * cell, gy + r * cell); }
  ctx.stroke();
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 1;
  ctx.strokeRect(gx - 0.5, gy - 0.5, chart.cols * cell + 1, chart.rows * cell + 1);

  // the course line to the port she is making for
  const me = at(chart.playerCol, chart.playerRow);
  const goal = chart.course && chart.ports.find((p) => p.name === chart.course.toPort);
  if (goal) {
    const g = at(goal.col + 0.5, goal.row + 0.5);
    for (const [colour, width] of [[C.glaze, 3], [C.white, 1.4]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.setLineDash([3.5, 2.5]);
      ctx.beginPath(); ctx.moveTo(me.x, me.y); ctx.lineTo(g.x, g.y); ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // ports: known ones a white disc and a white name, rumoured ones a ring and a clay name
  ctx.textBaseline = 'middle';
  for (const port of chart.ports) {
    const p = at(port.col + 0.5, port.row + 0.5);
    const label = port.known ? port.name.toUpperCase() : '?';
    ctx.font = textFont(10, 700);
    const tw = ctx.measureText(label).width;
    const left = p.x + 6 + tw + 3 > gx + chart.cols * cell;
    const lx = left ? p.x - 6 - tw : p.x + 6;
    ctx.fillStyle = C.glaze;
    ctx.fillRect(lx - 2, p.y - 6, tw + 4, 12);
    ctx.fillStyle = port.known ? C.white : C.clay;
    ctx.textAlign = 'left';
    ctx.fillText(label, lx, p.y + 0.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = port.known ? C.white : C.glaze;
    ctx.fill();
    ctx.strokeStyle = port.known ? C.glaze : C.white;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // enemy marks: purple-red diamonds; the ship: a white arrowhead on her heading
  for (const e of chart.enemies) {
    const p = at(e.col, e.row);
    ctx.fillStyle = e.faction === 'merchant' ? C.white : C.purple;
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 4.4); ctx.lineTo(p.x + 4.4, p.y); ctx.lineTo(p.x, p.y + 4.4); ctx.lineTo(p.x - 4.4, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(chart.headingDeg * RAD);
  ctx.fillStyle = C.white;
  ctx.strokeStyle = C.glaze;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -7); ctx.lineTo(4.8, 5); ctx.lineTo(0, 2.4); ctx.lineTo(-4.8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  words(ctx, x + w / 2, y + h - 7, [{ t: `${chart.chartedPct}%`, c: C.white, w: 700 }, { t: ' charted · ', c: C.clay },
    { t: String(chart.reaches.length), c: C.white, w: 700 }, { t: ' reaches · day ', c: C.clay }, { t: String(scene.day), c: C.white, w: 700 }], 10.5, true);
}

// The voyage's goals, ticked off as they are met: what the captain is sailing for.
function drawGoalsPanel(ctx, scene, theme, x, y, w, h) {
  const C = theme.color;
  const goals = (scene.hud.goals || []).slice(0, 4);
  const done = goals.filter((g) => g.have >= g.need).length;
  plate(ctx, theme, x, y, w, h, 'VOYAGE GOALS', `${done}/${goals.length}`);
  goals.forEach((g, i) => {
    const ry = y + 38 + i * 25;
    const met = g.have >= g.need;
    ctx.strokeStyle = C.clay; ctx.lineWidth = 1; ctx.strokeRect(x + 9.5, ry - 8.5, 9, 9);
    if (met) { ctx.fillStyle = C.white; ctx.fillRect(x + 11, ry - 7, 6, 6); }
    ctx.textAlign = 'left';
    ctx.font = textFont(10, 700);
    ctx.fillStyle = met ? C.white : C.clay;
    ctx.fillText(g.text, x + 23, ry, w - 32);
    meter(ctx, theme, x + 23, ry + 4, w - 66, 4, g.have / g.need, C.white);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.white;
    ctx.font = textFont(9.5, 700);
    ctx.fillText(`${Math.min(g.have, g.need)}/${g.need}`, x + w - 9, ry + 9);
  });
  ctx.textAlign = 'left';
}

function drawCrewCargoPanel(ctx, scene, theme, x, y, w, h) {
  const C = theme.color;
  const { crew, cargo } = scene.hud;
  plate(ctx, theme, x, y, w, h, 'CREW & CARGO');
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'right';
  ctx.font = textFont(10, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText('hands', x + w - 9, y + 14);
  const hw = ctx.measureText('hands').width;
  ctx.font = textFont(theme.size.key, 700);
  ctx.fillStyle = C.white;
  ctx.fillText(String(crew.total), x + w - 13 - hw, y + 15);

  // the three stations: hands as pips of two, and what the hands buy
  crew.stations.forEach((s, i) => {
    const ry = y + 38 + i * 14;
    ctx.textAlign = 'left';
    ctx.font = textFont(10.5, 700);
    ctx.fillStyle = C.clay;
    ctx.fillText(s.name, x + 9, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.white;
    ctx.fillText(String(s.hands), x + 66, ry);
    const per = Math.max(2, Math.ceil(crew.max / 30));
    for (let p = 0; p < 10; p++) {
      const on = p < Math.round(s.hands / per);
      ctx.fillStyle = on ? C.white : thin(C.clay, 0.35);
      ctx.fillRect(x + 71 + p * 4.3, ry - 8, 3, 8.5);
    }
    ctx.textAlign = 'left';
    ctx.font = textFont(10, 600);
    ctx.fillStyle = C.clay;
    ctx.fillText(s.effect, x + 119, ry, w - 127);
  });

  ctx.fillStyle = C.clay;
  ctx.fillRect(x + 8, y + 73, w - 16, 0.8);

  // the hold: a bar of what she carries, the goods named beneath
  words(ctx, x + 9, y + 88, [{ t: 'HOLD ', c: C.clay, w: 700 }, { t: `${cargo.tons} / ${cargo.capacity} t`, c: C.white, w: 700 }], 11);
  ctx.textAlign = 'right';
  words(ctx, x + w - 9, y + 88, [{ t: 'draught ', c: C.clay }, { t: `${cargo.draughtM.toFixed(1)} m`, c: C.white, w: 700 }], 10, false, true);
  const bx = x + 9, by = y + 93, bw = w - 18, bh = 9;
  const paints = [C.clay, C.purple, C.slip, C.white];
  const items = cargo.items.filter((item) => item.tons > 0).sort((a, b) => b.tons - a.tons).slice(0, 4);
  let run = bx;
  items.forEach((item, i) => {
    const seg = (item.tons / cargo.capacity) * bw;
    ctx.fillStyle = paints[i % paints.length];
    ctx.fillRect(run, by, seg - 1.2, bh);
    if (paints[i % paints.length] === C.purple) { ctx.strokeStyle = C.white; ctx.lineWidth = 0.8; ctx.strokeRect(run + 0.4, by + 0.4, seg - 2, bh - 0.8); }
    run += seg;
  });
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);

  let lx = x + 9;
  items.forEach((item, i) => {
    ctx.font = textFont(10);
    if (lx + 10 + ctx.measureText(`${item.good} ${item.tons}`).width * 1.08 > x + w - 6) { lx = x + w; return; } // the key keeps inside its panel
    ctx.fillStyle = paints[i % paints.length];
    ctx.fillRect(lx, y + 108.5, 7, 7);
    if (paints[i % paints.length] === C.purple) { ctx.strokeStyle = C.white; ctx.lineWidth = 0.8; ctx.strokeRect(lx + 0.4, y + 108.9, 6.2, 6.2); }
    lx += 10;
    lx += words(ctx, lx, y + 116, [{ t: `${item.good} `, c: C.clay }, { t: String(item.tons), c: C.white, w: 700 }], 10) + 7;
  });

  // the cost of a full hold
  ctx.fillStyle = C.purple;
  ctx.fillRect(x + 7, y + 124, w - 14, 17);
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + 7.4, y + 124.4, w - 14.8, 16.2);
  ctx.textAlign = 'center';
  ctx.font = textFont(11, 700);
  ctx.fillStyle = C.white;
  ctx.fillText(`WEIGHT COSTS SPEED  −${cargo.speedCostPct}%`, x + w / 2, y + 136.5);
  ctx.textAlign = 'left';
}

function drawShipCard(ctx, scene, theme, x, y, w, h) {
  const C = theme.color;
  const { ship, guns, cargo } = scene.hud;
  const me = scene.ships.find((s) => s.id === scene.playerId);
  plate(ctx, theme, x, y, w, h, me.name, SHIP_CLASSES[ship.cls].label);
  ctx.textBaseline = 'alphabetic';

  [['HULL', ship.hull], ['CANVAS', ship.canvas]].forEach(([label, value], i) => {
    const ry = y + 37 + i * 13;
    ctx.textAlign = 'left';
    ctx.font = textFont(10.5, 700);
    ctx.fillStyle = C.clay;
    ctx.fillText(label, x + 9, ry);
    meter(ctx, theme, x + 56, ry - 8, w - 56 - 42, 8, value, i ? C.slip : C.white);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.white;
    ctx.fillText(`${Math.round(value * 100)}%`, x + w - 9, ry);
  });

  ctx.textAlign = 'left';
  ctx.font = textFont(10.5, 700);
  ctx.fillStyle = C.clay;
  ctx.fillText('GOLD', x + 9, y + 69);
  ctx.font = textFont(theme.size.key, 700);
  ctx.fillStyle = C.white;
  ctx.fillText(cargo.gold.toLocaleString('en-US'), x + 40, y + 70);
  ctx.textAlign = 'right';
  words(ctx, x + w - 9, y + 69, [{ t: String(ship.gunsPerSide), c: C.white, w: 700 }, { t: ' guns a side', c: C.clay }], 10.5, false, true);

  // the two batteries: ready in white, reloading filling up in purple-red
  const half = (w - 22) / 2;
  [['PORT', guns.port.reload], ['STARBOARD', guns.starboard.reload]].forEach(([side, reload], i) => {
    const bx = x + 8 + i * (half + 6), by = y + 77;
    const ready = reload >= 1;
    ctx.fillStyle = ready ? C.white : C.glaze;
    ctx.fillRect(bx, by, half, 15);
    if (!ready) {
      ctx.fillStyle = C.purple;
      ctx.fillRect(bx, by, half * reload, 15);
    }
    ctx.strokeStyle = ready ? C.white : C.clay;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, half - 1, 14);
    ctx.textAlign = 'center';
    ctx.font = textFont(10, 700);
    ctx.fillStyle = ready ? C.glaze : C.white;
    ctx.fillText(`${side} ${ready ? 'ready' : 'reloading'}`, bx + half / 2, by + 11, half - 4);
  });

  // shot types: the one loaded is filled
  const third = (w - 16 - 8) / 3;
  guns.shots.forEach((kind, i) => {
    const bx = x + 8 + i * (third + 4), by = y + 98;
    const on = kind === guns.shot;
    ctx.fillStyle = on ? C.clay : C.glaze;
    ctx.fillRect(bx, by, third, 16);
    ctx.strokeStyle = C.clay;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, third - 1, 15);
    ctx.textAlign = 'center';
    ctx.font = textFont(10.5, 700);
    ctx.fillStyle = on ? C.glaze : C.clay;
    ctx.fillText(`${i + 1} ${kind.toUpperCase()}`, bx + third / 2, by + 11.6);
  });
  ctx.textAlign = 'left';
}

// The banner for the moment: purple-red, with the cry in the display face.
function drawBanner(ctx, text, theme, cx, y) {
  const C = theme.color;
  const cut = text.indexOf('!') + 1;
  const cry = cut ? text.slice(0, cut) : text;
  const rest = cut ? text.slice(cut).trim() : '';
  ctx.font = displayFont(theme.size.banner, 900);
  const cw = ctx.measureText(cry).width;
  ctx.font = textFont(11.5, 700);
  const rw = ctx.measureText(rest).width;
  const w = cw + rw + 46, h = 25;
  const x = cx - w / 2;
  ctx.fillStyle = C.glaze;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 2); ctx.lineTo(x + w + 9, y - 2); ctx.lineTo(x + w + 1, y + h / 2); ctx.lineTo(x + w + 9, y + h + 2);
  ctx.lineTo(x - 9, y + h + 2); ctx.lineTo(x - 1, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.purple;
  ctx.fillRect(x + 4, y + 1, w - 8, h - 2);
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(x + 6.5, y + 3.5, w - 13, h - 7);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = C.white;
  ctx.font = displayFont(theme.size.banner, 900);
  ctx.fillText(cry, x + 18, y + 18);
  ctx.font = textFont(11.5, 700);
  ctx.fillText(rest, x + 18 + cw + 10, y + 17.2);
}

// One slim line of keys along the foot of the frame.
function drawKeys(ctx, keys, theme) {
  const C = theme.color;
  const { w, h } = theme.frame;
  ctx.fillStyle = C.glaze;
  ctx.fillRect(0, h - 17, w, 17);
  meander(ctx, 0, h - 21, w, 4, C.glaze);
  const parts = [];
  keys.split(' · ').forEach((chunk, i) => {
    if (i) parts.push({ t: '  ·  ', c: C.clay });
    const m = chunk.match(/^((?:[A-Z0-9](?:\/[A-Z0-9])?\s)+)(.*)$/);
    if (m) { parts.push({ t: m[1], c: C.white, w: 700 }); parts.push({ t: m[2], c: C.clay }); } else parts.push({ t: chunk, c: C.clay });
  });
  ctx.textBaseline = 'alphabetic';
  words(ctx, w / 2, h - 5, parts, 10.5, true);
}

// ---- shared pieces ----------------------------------------------------------------------------

// A glaze plate with its title in small capitals over a meander rule.
export function plate(ctx, theme, x, y, w, h, title, aside) {
  const C = theme.color;
  ctx.fillStyle = C.glaze;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = displayFont(theme.size.title, 800);
  ctx.fillStyle = C.clay;
  let room = w - 18;
  if (aside) {
    ctx.font = displayFont(10, 700);
    const aw = ctx.measureText(aside).width;
    ctx.textAlign = 'right';
    ctx.fillStyle = C.white;
    ctx.fillText(aside, x + w - 9, y + 15);
    room -= aw + 8;
    ctx.textAlign = 'left';
    ctx.font = displayFont(theme.size.title, 800);
    ctx.fillStyle = C.clay;
  }
  ctx.fillText(title, x + 9, y + 15, room);
  meander(ctx, x + 8, y + 19, w - 16, 4, C.clay);
}

// The key pattern: a row of small hooked squares.
export function meander(ctx, x, y, w, h, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 0.9;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  const unit = h * 1.75;
  const n = Math.floor(w / unit);
  const pad = (w - n * unit) / 2;
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  for (let i = 0; i < n; i++) {
    const u = x + pad + i * unit;
    ctx.moveTo(u, y + h);
    ctx.lineTo(u, y);
    ctx.lineTo(u + unit * 0.72, y);
    ctx.lineTo(u + unit * 0.72, y + h * 0.62);
    ctx.lineTo(u + unit * 0.36, y + h * 0.62);
  }
  ctx.stroke();
}

export function meter(ctx, theme, x, y, w, h, value, fill) {
  ctx.fillStyle = thin(theme.color.clay, 0.28);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, value)), h);
  ctx.strokeStyle = theme.color.clay;
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}

// A run of words in different colours and weights on one baseline. Returns its width.
export function words(ctx, x, y, parts, px, centred, rightAligned) {
  let total = 0;
  for (const p of parts) {
    ctx.font = textFont(px, p.w || 600);
    p.width = ctx.measureText(p.t).width;
    total += p.width;
  }
  let at = centred ? x - total / 2 : rightAligned ? x - total : x;
  const keep = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const p of parts) {
    ctx.font = textFont(px, p.w || 600);
    ctx.fillStyle = p.c;
    ctx.fillText(p.t, at, y);
    at += p.width;
  }
  ctx.textAlign = keep;
  return total;
}

// A tag in the world: a small glaze plate (its head line may be purple-red), an optional bar, and a
// leader line to the thing it names.
function drawTag(ctx, theme, tag) {
  const C = theme.color;
  ctx.textBaseline = 'alphabetic';
  let w = 0;
  if (tag.head) { ctx.font = displayFont(10.5, 800); w = ctx.measureText(tag.head).width; }
  const lines = tag.lines || [];
  for (const parts of lines) {
    let lw = 0;
    for (const p of parts) { ctx.font = textFont(10, p.w || 600); lw += ctx.measureText(p.t).width; }
    w = Math.max(w, lw);
  }
  if (tag.bar) w = Math.max(w, 96);
  w = Math.ceil(w) + 12;
  const headH = tag.head ? 14 : 0;
  const h = headH + lines.length * 13 + (tag.bar ? 11 : 0) + (tag.head && !lines.length ? 0 : 2);
  let x = tag.align === 'center' ? tag.x - w / 2 : tag.x;
  x = Math.max(4, Math.min(theme.frame.w - w - 4, x));
  const y = tag.y;

  if (tag.point) {
    const ax = Math.max(x + 4, Math.min(x + w - 4, tag.point.x));
    const ay = tag.point.y < y ? y : y + h;
    ctx.strokeStyle = C.glaze;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tag.point.x, tag.point.y); ctx.stroke();
    ctx.fillStyle = C.glaze;
    ctx.beginPath(); ctx.arc(tag.point.x, tag.point.y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = C.glaze;
  ctx.fillRect(x, y, w, h);
  if (tag.head) {
    if (tag.headPlate) { ctx.fillStyle = tag.headPlate; ctx.fillRect(x + 1.2, y + 1.2, w - 2.4, headH - 0.4); }
    ctx.font = displayFont(10.5, 800);
    ctx.fillStyle = C.white;
    ctx.textAlign = 'center';
    ctx.fillText(tag.head, x + w / 2, y + 11.2);
  }
  ctx.textAlign = 'left';
  lines.forEach((parts, i) => words(ctx, x + w / 2, y + headH + 10.6 + i * 13, parts, 10, true));
  if (tag.bar) {
    const by = y + headH + lines.length * 13 + 1.5;
    ctx.font = textFont(10, 700);
    ctx.fillStyle = C.clay;
    ctx.fillText(tag.bar.label, x + 6, by + 7.4);
    const lw = ctx.measureText(tag.bar.label).width + 5;
    const pct = `${Math.round(tag.bar.value * 100)}%`;
    const pw = ctx.measureText(pct).width + 4;
    meter(ctx, theme, x + 6 + lw, by + 0.5, w - 12 - lw - pw, 6.5, tag.bar.value, tag.bar.fill);
    ctx.fillStyle = C.white;
    ctx.textAlign = 'right';
    ctx.fillText(pct, x + w - 6, by + 7.4);
    ctx.textAlign = 'left';
  }
}
