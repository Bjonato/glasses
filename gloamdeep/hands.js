'use strict';
/* Head and hand tracking.
   Head: turning your head by some angle is a turn about the vertical axis, whatever way the sensor sits in the
   frame, so only that part of the rotation is used. Hand: the Neural Band reports which way the forearm points
   (its local +Y axis, with world up = +Z). Both drift slowly, so both are measured from a pose taken at each room. */
const Quat = {
  mul: ([a, b, c, d], [e, f, g, h]) => [a*e-b*f-c*g-d*h, a*f+b*e+c*h-d*g, a*g-b*h+c*e+d*f, a*h+b*g-c*f+d*e],
  inv: ([w, x, y, z]) => [w, -x, -y, -z],
  // alpha, beta, gamma from the browser: turns about Z, then X, then Y.
  euler(a, b, g) {
    const r = Math.PI / 360, q = (t, i) => { const v = [Math.cos(t * r), 0, 0, 0]; v[i] = Math.sin(t * r); return v; };
    return Quat.mul(Quat.mul(q(a, 3), q(b, 1)), q(g, 2));
  },
  turn(q, ref) { const d = Quat.mul(q, Quat.inv(ref)); return wrap(2 * Math.atan2(d[3], d[0]) * 180 / Math.PI); }, // left is positive
  arm(q) { const [w, x, y, z] = q; return [2 * (x*y - w*z), 1 - 2 * (x*x + z*z), 2 * (y*z + w*x)]; },
};
const wrap = d => ((d + 180) % 360 + 360) % 360 - 180;

const Head = {
  on: false, q: null, ref: null, yaw: 0,
  async ask() { // must run inside a pinch or click
    const D = window.DeviceOrientationEvent; if (!D) return;
    try { if (D.requestPermission && await D.requestPermission() !== 'granted') return; } catch { return; }
    addEventListener('deviceorientation', Head.read);
  },
  stop() { removeEventListener('deviceorientation', Head.read); Head.on = false; Head.ref = null; },
  read(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null || !isFinite(e.alpha)) return;
    Head.q = Quat.euler(e.alpha, e.beta, e.gamma); if (!Head.ref) Head.ref = Head.q;
    Head.yaw = -Quat.turn(Head.q, Head.ref); Head.on = true; // right is positive
  },
  center() { Head.ref = Head.q; Head.yaw = 0; },
};

const Hand = {
  on: false, x: 300, y: 330, seen: 0, count: 0, ref: null, sensor: null, wanted: false, tries: 0, fast: 0, lastT: 0, onSlash: null, timer: 0,
  start() { Hand.wanted = true; Hand.tries = 0; clearTimeout(Hand.timer); Hand.connect(); },
  connect() {
    if (!Hand.wanted || Hand.sensor) return;
    // The band's sensor is added a moment after the page loads, and is told apart from the plain browser one by this mark.
    const S = window.RelativeOrientationSensor;
    if (!S || !S.__imuQuatWrapped) { if (Hand.tries++ < 25) Hand.timer = setTimeout(Hand.connect, 300); return; }
    try {
      const s = Hand.sensor = new S({ sensorId: 'emg-wrist', frequency: 60 });
      s.addEventListener('reading', () => Hand.read(s.quaternion, performance.now()));
      s.addEventListener('error', e => {
        Hand.sensor = null; Hand.on = false;
        if (e.error?.name !== 'NotAllowedError' && Hand.tries++ < 40) Hand.timer = setTimeout(Hand.connect, 4000); // band not worn yet
      });
      s.start();
    } catch { Hand.sensor = null; }
  },
  stop() { Hand.wanted = false; clearTimeout(Hand.timer); try { Hand.sensor?.stop(); } catch { /* already stopped */ } Hand.sensor = null; Hand.on = false; Hand.count = 0; Hand.ref = null; },
  center() { Hand.ref = null; },
  read(q, now) {
    if (!q || q.length < 4 || ++Hand.count < 8) return; // the first readings are unreliable
    const [ax, ay, az] = Quat.arm(q), flat = Math.hypot(ax, ay);
    const yaw = Math.atan2(ay, ax) * 180 / Math.PI, pitch = Math.atan2(az, flat) * 180 / Math.PI;
    if (!Hand.ref) Hand.ref = [yaw, pitch];
    let dx = -wrap(yaw - Hand.ref[0]), dy = -(pitch - Hand.ref[1]);
    if (flat < 0.25) dx = (Hand.x - 300) / 12; // arm near vertical: sideways means nothing
    // If the arm goes past the edge, drag the centre along, so the hand never gets lost off screen.
    if (Math.abs(dx) > 24) { Hand.ref[0] = wrap(Hand.ref[0] - (dx - Math.sign(dx) * 24)); dx = Math.sign(dx) * 24; }
    if (Math.abs(dy) > 20) { Hand.ref[1] -= dy - Math.sign(dy) * 20; dy = Math.sign(dy) * 20; }
    Hand.move(300 + dx * 12, 330 + dy * 12, now);
  },
  // Shared by the band and, on a computer, the mouse.
  move(x, y, now) {
    const dt = Math.max(0.008, (now - Hand.lastT) / 1000), jump = Math.hypot(x - Hand.x, y - Hand.y), fresh = Hand.on && dt < 0.2;
    if (fresh) {
      Hand.fast += (jump / dt - Hand.fast) * Math.min(1, dt / 0.03);
      if (Hand.fast > 1500 && jump > 12) Hand.onSlash?.(Hand.x, Hand.y, x, y);
    } else Hand.fast = 0;
    Hand.x = x; Hand.y = y; Hand.lastT = Hand.seen = now; Hand.on = true;
  },
};
