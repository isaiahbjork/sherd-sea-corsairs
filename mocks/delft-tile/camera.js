// One pinhole camera over a flat sea. World: x = metres east, y = metres north, z = metres up.
// Screen: design pixels (768 x 480). Works for any compass `lookDeg`.

const RAD = Math.PI / 180;
const NEAR_M = 4;

/** Build the projection for a scene camera and a view size. */
export function createCamera(cam, view) {
  const look = cam.lookDeg * RAD;
  const fwdX = Math.sin(look), fwdY = Math.cos(look);       // forward along the sea
  const rightX = Math.cos(look), rightY = -Math.sin(look);  // right along the sea
  const focal = (view.h / 2) / Math.tan((cam.fovDeg * RAD) / 2);
  const centreX = view.w * (cam.focusScreenX ?? 0.5);
  const centreY = view.h / 2;
  const horizonY = view.h * (cam.horizonFrac ?? 0.25);
  const pitch = Math.atan((centreY - horizonY) / focal);    // tilt that puts the horizon where asked
  const sinP = Math.sin(pitch), cosP = Math.cos(pitch);
  const eyeX = cam.focusX - fwdX * cam.backM;
  const eyeY = cam.focusY - fwdY * cam.backM;
  const eyeZ = cam.heightM;

  /** World point -> { x, y, depth, scale } in design pixels, or null when behind the lens. */
  function project(x, y, z = 0) {
    const dx = x - eyeX, dy = y - eyeY, dz = z - eyeZ;
    const along = dx * fwdX + dy * fwdY;
    const across = dx * rightX + dy * rightY;
    const depth = along * cosP - dz * sinP;
    if (depth < NEAR_M) return null;
    const up = along * sinP + dz * cosP;
    const scale = focal / depth;
    return { x: centreX + across * scale, y: centreY - up * scale, depth, scale };
  }

  /** Screen pixel -> the point of the sea under it, or null above the horizon. */
  function seaPointAt(sx, sy) {
    const k = (centreY - sy) / focal;
    const den = sinP - k * cosP;
    if (den <= 1e-4) return null;
    const along = (eyeZ * (cosP + k * sinP)) / den;
    const depth = along * cosP + eyeZ * sinP;
    const across = ((sx - centreX) * depth) / focal;
    return { x: eyeX + fwdX * along + rightX * across, y: eyeY + fwdY * along + rightY * across, along };
  }

  /** A straight line on the sea, clipped at the lens, as two screen points (or null). */
  function seaSegment(x1, y1, x2, y2) {
    const d1 = depthOf(x1, y1), d2 = depthOf(x2, y2);
    if (d1 < NEAR_M && d2 < NEAR_M) return null;
    if (d1 < NEAR_M) { const k = (NEAR_M - d1) / (d2 - d1) + 1e-4; x1 += (x2 - x1) * k; y1 += (y2 - y1) * k; }
    if (d2 < NEAR_M) { const k = (NEAR_M - d2) / (d1 - d2) + 1e-4; x2 += (x1 - x2) * k; y2 += (y1 - y2) * k; }
    const a = project(x1, y1, 0), b = project(x2, y2, 0);
    return a && b ? [a, b] : null;
  }

  function depthOf(x, y) {
    const along = (x - eyeX) * fwdX + (y - eyeY) * fwdY;
    return along * cosP + eyeZ * sinP;
  }

  /** Run `draw` with the canvas laid flat on the sea at (x, y): 1 unit = 1 metre,
   *  +X along compass `axisDeg`, +Y a quarter turn clockwise from it (toward the reader). */
  function onSea(ctx, x, y, axisDeg, draw) {
    const a = axisDeg * RAD, b = (axisDeg + 90) * RAD;
    const o = project(x, y, 0);
    const px = project(x + Math.sin(a), y + Math.cos(a), 0);
    const py = project(x + Math.sin(b), y + Math.cos(b), 0);
    if (!o || !px || !py) return;
    ctx.save();
    ctx.transform(px.x - o.x, px.y - o.y, py.x - o.x, py.y - o.y, o.x, o.y);
    draw(o);
    ctx.restore();
  }

  /** How much a far ship is enlarged so her sails still read on the horizon (1 = true size). */
  function farMagnify(scale) {
    const min = cam.minShipPxPerM ?? 0;
    return scale < min ? min / scale : 1;
  }

  /** Compass bearing that reads left-to-right on screen, for lettering laid on the water. */
  const readingDeg = cam.lookDeg + 90;

  return {
    project, seaPointAt, seaSegment, onSea, farMagnify, depthOf,
    horizonY, focal, view, readingDeg, lookDeg: cam.lookDeg,
    eye: { x: eyeX, y: eyeY, z: eyeZ }, forward: { x: fwdX, y: fwdY }, right: { x: rightX, y: rightY },
  };
}

/** Compass degrees -> unit vector on the sea (x east, y north). */
export function compassVector(deg) {
  return { x: Math.sin(deg * RAD), y: Math.cos(deg * RAD) };
}
