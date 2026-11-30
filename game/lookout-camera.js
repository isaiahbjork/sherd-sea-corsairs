// The one projection of the game: world metres on a sea plane -> screen pixels.
// A pinhole camera behind and above its focus, yawed to any compass bearing, with the sea curving
// gently away along the view so the horizon lies at a finite distance and far ships stand on it.

const RAD = Math.PI / 180;

export function createCamera(cam, frame) {
  const look = cam.lookDeg * RAD;
  const ahead = { x: Math.sin(look), y: Math.cos(look) };     // unit vector the camera looks along
  const aside = { x: Math.cos(look), y: -Math.sin(look) };    // unit vector to the camera's right
  const eye = { x: cam.focusX - ahead.x * cam.backM, y: cam.focusY - ahead.y * cam.backM, z: cam.heightM };

  const centreX = frame.w / 2;
  const centreY = frame.h / 2;
  const focal = centreY / Math.tan((cam.fovDeg * RAD) / 2);
  const horizonM = cam.horizonM || 2300;
  const curveR = (horizonM * horizonM) / (2 * cam.heightM);   // radius that puts the horizon at horizonM
  const dip = Math.atan((2 * cam.heightM) / horizonM);        // how far the horizon sits below level
  const horizonY = frame.h * (cam.horizonFrac || 0.25);
  const pitch = dip + Math.atan((centreY - horizonY) / focal);
  const sinP = Math.sin(pitch);
  const cosP = Math.cos(pitch);

  // World point (x east, y north, z up, metres) -> screen. Returns null behind the camera.
  function project(x, y, z = 0) {
    const dx = x - eye.x;
    const dy = y - eye.y;
    const along = dx * ahead.x + dy * ahead.y;
    const across = dx * aside.x + dy * aside.y;
    const up = z - eye.z - (along > 0 ? (along * along) / (2 * curveR) : 0);
    const depth = along * cosP - up * sinP;
    if (depth < 1) return null;
    const rise = along * sinP + up * cosP;
    const scale = focal / depth;
    return { x: centreX + across * scale, y: centreY - rise * scale, scale, depth, along };
  }

  // Screen point -> the point of the sea under it (null above the horizon).
  function seaAt(sx, sy) {
    if (sy <= horizonY + 0.01) return null;
    const k = Math.tan(pitch - Math.atan((centreY - sy) / focal));
    const root = k * k - (2 * cam.heightM) / curveR;
    if (root < 0) return null;
    const along = curveR * (k - Math.sqrt(root));
    const up = -cam.heightM - (along * along) / (2 * curveR);
    const depth = along * cosP - up * sinP;
    const across = ((sx - centreX) * depth) / focal;
    return { x: eye.x + ahead.x * along + aside.x * across, y: eye.y + ahead.y * along + aside.y * across, along };
  }

  // Pixels per metre for something standing at a point of the sea.
  function scaleAt(x, y) {
    const p = project(x, y, 0);
    return p ? p.scale : 0;
  }

  function distanceTo(x, y) {
    return Math.hypot(x - eye.x, y - eye.y);
  }

  return {
    project, seaAt, scaleAt, distanceTo,
    eye, ahead, aside, focal, horizonY, horizonM, frame,
    lookDeg: cam.lookDeg,
    shipScale: cam.shipScale || 1,
  };
}

export const toRad = (deg) => deg * RAD;

// Unit vector for a compass bearing (0 = north, clockwise).
export function bearingVector(deg) {
  return { x: Math.sin(deg * RAD), y: Math.cos(deg * RAD) };
}
