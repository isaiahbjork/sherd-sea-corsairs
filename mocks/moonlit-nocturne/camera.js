// camera.js — one pinhole camera over the flat sea: world metres -> design pixels.
// World: x = metres east, y = metres north, z = metres up. Bearings are compass degrees.

const RAD = Math.PI / 180;

// Build the camera for this frame. `cam` is scene.camera; `view` is { w, h } in design pixels.
export function makeCamera(cam, view) {
  const cx = view.w / 2;
  const cy = view.h / 2;
  const focal = (view.h / 2) / Math.tan((cam.fovDeg * RAD) / 2);
  const horizonY = (cam.horizon ?? 0.24) * view.h;
  const pitch = Math.atan((cy - horizonY) / focal);      // how far the lens tips down
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const look = cam.lookDeg * RAD;
  const fwd = [Math.sin(look), Math.cos(look)];           // look direction along the sea
  const right = [Math.cos(look), -Math.sin(look)];        // screen-right along the sea
  const pos = [cam.focusX - cam.backM * fwd[0], cam.focusY - cam.backM * fwd[1], cam.heightM];

  // World point -> screen point, with the pixel-per-metre scale at that depth.
  function project(x, y, z = 0) {
    const dx = x - pos[0];
    const dy = y - pos[1];
    const dz = z - pos[2];
    const along = dx * fwd[0] + dy * fwd[1];
    const xc = dx * right[0] + dy * right[1];
    const yc = along * sinP + dz * cosP;
    const zc = along * cosP - dz * sinP;
    if (zc < 0.5) return { x: cx + xc * focal, y: cy - yc * focal, depth: zc, scale: 0, visible: false };
    const scale = focal / zc;
    return { x: cx + xc * scale, y: cy - yc * scale, depth: zc, scale, visible: true };
  }

  // Screen point -> the point of the sea under it (null above the horizon).
  function unproject(sx, sy) {
    const xr = (sx - cx) / focal;
    const yr = (cy - sy) / focal;
    const dirZ = yr * cosP - sinP;
    if (dirZ >= -1e-5) return null;
    const dirAlong = yr * sinP + cosP;
    const t = -pos[2] / dirZ;
    return {
      x: pos[0] + t * (right[0] * xr + fwd[0] * dirAlong),
      y: pos[1] + t * (right[1] * xr + fwd[1] * dirAlong),
    };
  }

  // A direction in the sky (compass bearing, altitude above the horizon) -> screen point.
  function skyPoint(bearingDeg, altDeg = 0) {
    const b = bearingDeg * RAD;
    const a = altDeg * RAD;
    const d = [Math.cos(a) * Math.sin(b), Math.cos(a) * Math.cos(b), Math.sin(a)];
    const along = d[0] * fwd[0] + d[1] * fwd[1];
    const xc = d[0] * right[0] + d[1] * right[1];
    const yc = along * sinP + d[2] * cosP;
    const zc = along * cosP - d[2] * sinP;
    if (zc < 0.02) return { x: xc < 0 ? -1e5 : 1e5, y: horizonY, visible: false };
    return { x: cx + (xc / zc) * focal, y: cy - (yc / zc) * focal, visible: true };
  }

  // Pixels subtended by an angle near the centre of the lens (for the moon's disc).
  function pixelsForAngle(deg) {
    return focal * Math.tan(deg * RAD);
  }

  function rangeAndBearing(x, y) {
    const dx = x - pos[0];
    const dy = y - pos[1];
    return { rangeM: Math.hypot(dx, dy), bearingDeg: (Math.atan2(dx, dy) / RAD + 360) % 360 };
  }

  // A spyglass projector for ships too far to read: the same perspective, as if the ship stood
  // closer on her own bearing, then slid up so her waterline rests on the horizon line.
  function spyglass(x, y, pixelsPerMetre, sinkPx = 1) {
    const real = project(x, y, 0);
    const wantDepth = focal / pixelsPerMetre;
    const lift = pos[2] * sinP;                             // depth owed to the camera's height alone
    const k = Math.min(1, Math.max(0.01, (wantDepth - lift) / Math.max(1, real.depth - lift)));
    const vx = pos[0] + (x - pos[0]) * k;
    const vy = pos[1] + (y - pos[1]) * k;
    const anchor = project(vx, vy, 0);
    const shiftX = real.x - anchor.x;
    const shiftY = horizonY + sinkPx - anchor.y;
    return (wx, wy, wz = 0) => {
      const p = project(wx - x + vx, wy - y + vy, wz);
      return { x: p.x + shiftX, y: p.y + shiftY, depth: real.depth, scale: p.scale, visible: p.visible };
    };
  }

  return {
    project, unproject, skyPoint, pixelsForAngle, rangeAndBearing, spyglass,
    horizonY, focal, pitch, pos, fwd, right, lookDeg: cam.lookDeg, view,
  };
}
