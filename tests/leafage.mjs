/** 不开浏览器，把小草一片片算出来：每片叶子从根到尖的几个点，和着色器里的（material/glsl-herb.ts）一样。给 herbs.mjs 用 */
const fract = (v) => v - Math.floor(v),
  UNIT = [0.195, 0.077, 0.068],
  norm = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };
/** 一丛里的每一片：一串点，世界坐标 */
export const bladesOf = (s, steps = 6) => {
  const dice = (n) => fract(Math.sin(s.seed * 91.7 + n * 12.9898 + 4.1) * 43758.5453),
    S = UNIT[s.kind] * s.size,
    [sn, cs] = [Math.sin(s.yaw), Math.cos(s.yaw)],
    out = [],
    grow = (base, along, face, len, lift, droop) => {
      const dot = along.reduce((n, v, i) => n + v * face[i], 0),
        f = norm(face.map((v, i) => v - along[i] * dot));
      out.push(
        Array.from({ length: steps }, (_, j) => {
          const p = j / (steps - 1),
            k = len * (lift * Math.sin(Math.PI * p) - droop * p * p),
            [x, y, z] = [0, 1, 2].map((i) => (base[i] + along[i] * len * p + f[i] * k) * S);
          /* 丛自己的 z 朝 yaw，x 是右手边 */
          return [s.x + x * cs + z * sn, y + (s.up ?? 0), s.z - x * sn + z * cs];
        }),
      );
    };
  if (!s.kind) {
    const n = 3 + Math.floor(dice(1) * 2.6);
    for (let k = 0; k < n; k++) {
      const i = k * 5,
        q = k / (n - 1) - 0.5,
        a = q * (n - 1) * (0.5 + 0.16 * dice(2)) + (dice(i + 3) - 0.5) * 0.3 + (dice(9) - 0.5) * 0.5,
        mid = 1 - Math.abs(q) * 1.1,
        o0 = 0.1 + 0.3 * dice(i + 4) + 0.24 * Math.abs(q),
        side = k % 2 ? -1 : 1,
        o = side * o0 + (o0 - side * o0) * s.back,
        along = norm([Math.sin(a), Math.cos(a), o]);
      grow(
        [q * 0.16, 0, o * 0.1],
        along,
        [-Math.sin(a) * 0.3, 0.3, o < 0 ? -1 : 1],
        (0.5 + 0.6 * mid) * (0.86 + 0.28 * dice(i + 5)) * s.tall,
        0.1,
        0.02 + 0.1 * Math.abs(o),
      );
    }
    return out;
  }
  for (const top of [false, true]) {
    const n = top ? 3 : 5 + Math.floor(dice(8) * 1.7);
    for (let k = 0; k < n; k++) {
      const i = (k + (top ? 8 : 0)) * 5 + 20,
        a = ((k + (dice(i) - 0.5) * 0.5) / n) * 6.2832 + s.seed * 6.2832 + (top ? 0.6 : 0),
        up = top ? 0.5 + 0.35 * dice(i + 1) : 0.1 + 0.24 * dice(i + 1),
        t = 0.3 * s.back,
        tip = ([x, y, z]) => [x, Math.cos(t) * y - Math.sin(t) * z, Math.sin(t) * y + Math.cos(t) * z];
      grow(
        [0, top ? 0.16 : 0.09, 0],
        tip([Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)]),
        tip([-Math.cos(a) * Math.sin(up), Math.cos(up), -Math.sin(a) * Math.sin(up)]),
        (top ? 0.72 : 1.05) * (0.82 + 0.36 * dice(i + 2)),
        0.13,
        top ? 0.1 : 0.14,
      );
    }
  }
  return out;
};
/** 一堆面分好格子。pierced 问：从 a 到 b 这一小截，穿过了几个面 */
export const skinOf = (meshes) => {
  const G = 0.06,
    cells = new Map(),
    key = (i, j) => i * 4096 + j;
  for (const { pos, idx, m } of meshes) {
    const P = [];
    for (let i = 0; i < pos.length; i += 3)
      P.push([0, 1, 2].map((r) => m[r] * pos[i] + m[4 + r] * pos[i + 1] + m[8 + r] * pos[i + 2] + m[12 + r]));
    for (let i = 0; i < idx.length; i += 3) {
      const t = [P[idx[i]], P[idx[i + 1]], P[idx[i + 2]]];
      if (Math.min(...t.map((p) => p[1])) > 0.4) continue;
      const [x0, x1, z0, z1] = [0, 2].flatMap((c) => [
        Math.floor(Math.min(...t.map((p) => p[c])) / G),
        Math.floor(Math.max(...t.map((p) => p[c])) / G),
      ]);
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const k = key(x, z);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(t);
        }
    }
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return (a, b) => {
    const seen = new Set(),
      d = sub(b, a);
    let n = 0;
    for (const p of [a, b, [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2]])
      for (const t of cells.get(key(Math.floor(p[0] / G), Math.floor(p[2] / G))) ?? []) {
        if (seen.has(t)) continue;
        seen.add(t);
        const e = sub(t[1], t[0]),
          f = sub(t[2], t[0]),
          h = cross(d, f),
          k = dot(e, h);
        if (Math.abs(k) < 1e-12) continue;
        const s = sub(a, t[0]),
          u = dot(s, h) / k,
          q = cross(s, e),
          v = dot(d, q) / k,
          w = dot(f, q) / k;
        if (u >= 0 && v >= 0 && u + v <= 1 && w > 0 && w <= 1) n++;
      }
    return n;
  };
};
