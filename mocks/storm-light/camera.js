// One camera for everything on the sea: world metres (x east, y north, z up) -> screen pixels.
// It sits behind and above its focus point, looks along any compass bearing, and is pitched so the
// horizon lands on a chosen line of the frame.

export function makeCamera(cam, view) {
  const look = rad(cam.lookDeg);
  const ahead = [Math.sin(look), Math.cos(look)];
  const right = [Math.cos(look), -Math.sin(look)];
  const focal = (view.h / 2) / Math.tan(rad(cam.fovDeg) / 2);
  const cx = view.w / 2, cy = view.h / 2;
  const horizonY = view.h * (cam.horizonFrac ?? 0.235);
  const pitch = Math.atan((cy - horizonY) / focal);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const eye = [cam.focusX - ahead[0] * cam.backM, cam.focusY - ahead[1] * cam.backM, cam.heightM];

  // World point -> { x, y, depth, scale (px per metre at that depth) }, or null behind the lens.
  function project(x, y, z = 0) {
    const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2];
    const a = dx * ahead[0] + dy * ahead[1];
    const r = dx * right[0] + dy * right[1];
    const depth = a * cp - dz * sp;
    if (depth < 2) return null;
    const scale = focal / depth;
    return { x: cx + r * scale, y: cy - (a * sp + dz * cp) * scale, depth, scale };
  }

  // Screen pixel -> the point of the sea plane under it, or null at or above the horizon.
  function groundAt(sx, sy) {
    const xr = (sx - cx) / focal, yu = (cy - sy) / focal;
    const a = cp + yu * sp, dz = -sp + yu * cp;
    if (dz > -1e-5) return null;
    const t = -eye[2] / dz;
    return { x: eye[0] + t * (a * ahead[0] + xr * right[0]), y: eye[1] + t * (a * ahead[1] + xr * right[1]) };
  }

  // Screen x where a compass bearing meets the horizon, or null if it is behind the camera.
  function bearingX(deg) {
    const rel = rad(deg - cam.lookDeg);
    const a = Math.cos(rel);
    if (a < 0.05) return null;
    return cx + focal * Math.sin(rel) / (a * cp);
  }

  // Compass bearing and ground range from the eye to a world point.
  function sight(x, y) {
    const dx = x - eye[0], dy = y - eye[1];
    return { bearingDeg: deg(Math.atan2(dx, dy)), rangeM: Math.hypot(dx, dy) };
  }

  // Unit vector on the ground pointing from a world point toward the eye.
  function towardEye(x, y) {
    const dx = eye[0] - x, dy = eye[1] - y, d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }

  // The corners of the visible sea, out to a far limit, as a world bounding box.
  function seaBounds(farM) {
    const pts = [groundAt(0, view.h), groundAt(view.w, view.h)];
    for (const side of [-1, 1]) {
      const halfAngle = Math.atan((view.w / 2) / (focal * cp)) * side;
      const b = look + halfAngle;
      pts.push({ x: eye[0] + Math.sin(b) * farM, y: eye[1] + Math.cos(b) * farM });
    }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }

  return { project, groundAt, bearingX, sight, towardEye, seaBounds, horizonY, focal, eye, ahead, right, pitch, view, lookDeg: cam.lookDeg };
}

// Draw a path along world points on the sea, breaking it wherever a point falls behind the lens.
export function traceOnSea(ctx, camera, points, z = 0) {
  let pen = false;
  for (const p of points) {
    const s = camera.project(p[0], p[1], p[2] ?? z);
    if (!s) { pen = false; continue; }
    if (pen) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
    pen = true;
  }
}

export function compassVector(bearingDeg) {
  const b = rad(bearingDeg);
  return [Math.sin(b), Math.cos(b)];
}

export function rad(d) { return d * Math.PI / 180; }
export function deg(r) { return r * 180 / Math.PI; }

// Stable pseudo-random number in 0..1 from two integers: the same sea every frame.
export function hash(i, j = 0) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
