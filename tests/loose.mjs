/**
 * 动起来以后脱不脱开：每样会动的摆件，一小块一小块地量它离自己长的那一处差了多少。
 * 花离开枝子、灯离开钩子、落在地上的花瓣自己跳，都在这里报出来。
 * 不开浏览器：照着 life/glsl-sway.ts、material/things.ts 的算法在这里算，那边改了这里也要跟着改。
 *   node tests/loose.mjs              全查一遍
 *   node tests/loose.mjs silk-tree    只查这几样，每样三副样子，一样样打出来
 */
import { bundle } from "./node.mjs";
const { ASSETS, Sway, habitOf, stemCode, varied, swayGlsl, T } = await bundle(`
export { ASSETS } from "ROOT/src/assets";
export { Sway } from "ROOT/src/engine/life/sway";
export { habitOf, stemCode } from "ROOT/src/engine/life/habits";
export { swayGlsl } from "ROOT/src/engine/life/glsl-sway";
export { varied } from "ROOT/src/engine/things/vary";
export * as T from "three";`);
const only = process.argv.slice(2),
  /** 挂着、插着、骑在别的东西上的几种，见 types.ts 的 Put.joint */ RIDES = new Set(
    "hang vane disc wheel tip cap flame strand rod".split(" "),
  ),
  /** 比这个错得多就算脱开：两厘米，或者自己的七分之一 */ SLIP = 0.02,
  SHARE = 0.14;

/* ---------- 着色器里那几段，照抄 ---------- */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => add(a, b, -1),
  mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = (a) => Math.hypot(a[0], a[1], a[2]),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  { sin, cos, exp, max, min, floor, PI } = Math;
const spun = (v, x, w) => add(add(mul(v, cos(w)), cross(x, v), sin(w)), x, dot(x, v) * (1 - cos(w))),
  wooden = (r, c, o) => {
    const [tx, tz, H, bend] = o,
      k = bend * H,
      y = max(r[1], 0),
      b = y + k,
      far = Math.hypot(r[0], r[2]) / H,
      q = clamp((y / H + 0.6 * far - 0.24) / 0.76),
      m = mix(0.22, 1, max(smooth(0.05, 0.26, far), smooth(0.62, 0.92, y / H))),
      f = ((1 + bend) * y * y) / b,
      g = ((1 + bend) * y * (y + 2 * k)) / (b * b),
      F = m * H * q * q * (3 - 2 * q),
      G = (m * 6 * q * (1 - q)) / 0.76,
      ox = tx * f + c[0] * F,
      oz = tz * f + c[1] * F;
    return [
      r[0] + ox,
      r[1] -
        r[0] * (tx * g + c[0] * G) -
        r[2] * (tz * g + c[1] * G) -
        (0.5 * (ox * ox + oz * oz)) / max(y, 0.05),
      r[2] + oz,
    ];
  },
  swayed = (p, u, s, o) => {
    const at = [u.x, u.y, u.z],
      up = [u.axis.x, u.axis.y, u.axis.z];
    let r = sub(p, at),
      ride = [0, 0, 0];
    if (s[2] < -0.5) {
      if (s[2] < -3.5) return s[2] < -4.5 ? p : add(p, o, clamp(dot(r, up) / o[3]));
      if (s[2] > -2.5) {
        if (o[3]) {
          const high = mul(up, dot(r, up));
          r = add(add(r, sub(r, high), o[3] * 0.4), high, -o[3]);
        }
        if (s[3]) r = spun(r, s[2] < -1.5 ? up : [0, 1, 0], s[3]);
        const m = Math.hypot(s[0], s[1]);
        if (m > 1e-5) r = spun(r, [s[1] / m, 0, -s[0] / m], m);
        return add(add(at, r), o);
      }
      r = [r[0] * (1 + 0.35 * o[3]), r[1] * (1 - o[3]), r[2] * (1 + 0.35 * o[3])];
    } else if (s[3]) {
      const c = cos(s[3]),
        n = sin(s[3]);
      r = [c * r[0] + n * r[2], r[1], c * r[2] - n * r[0]];
    } else if (s[2] > 0 || s[0] || s[1]) {
      if (o[3] < -0.5) ride = o.slice(0, 3);
      else if (o[2] > 0) return add(at, wooden(r, s, o));
    }
    const m = Math.hypot(s[0], s[1]);
    if (m > 1e-5) {
      const [x, z] = [s[0] / m, s[1] / m],
        y = r[1],
        k = 0.22,
        far = y > 0 ? (m * y * y) / (y + k) : -y * m,
        turn = y > 0 ? (m * y * (y + 2 * k)) / (y + k) ** 2 : -m,
        along = r[0] * x + r[2] * z;
      r = [
        r[0] + x * far,
        y - along * turn - ((0.5 * far * far) / max(Math.abs(y), 0.05)) * Math.sign(y),
        r[2] + z * far,
      ];
    }
    return add(add(at, r), ride);
  },
  rustled = (hub, tip, luck, size, much, time) => {
    const t = time * 13 + dot(hub, [5.1, 3.7, 4.3]),
      q = time * 27 + luck * 43,
      b = 0.02 * tip * tip;
    return mul(
      [
        sin(t) * 0.018 + sin(q) * b,
        0.45 * sin(t * 1.31 + 1.7) * 0.018 + 1.3 * cos(q * 1.13) * b,
        cos(t * 0.87) * 0.018 + sin(q * 0.9 + 2) * b,
      ],
      much * size,
    );
  },
  nodded = (p, at, luck, much, time) => {
    const t = time * 8 + luck * 43 + dot(at, [2.3, 1.7, 1.9]);
    return add(p, cross([sin(t) * 0.07 * much, 0, cos(t * 0.83) * 0.07 * much], sub(p, at)));
  },
  patted = (hub, pat, time) => {
    const d = sub(hub, pat.at),
      far = dot(d, d) * pat.w,
      t = max(0, time - 0.05 * far);
    return mul(pat.go, exp(-far) * sin(t * 11) * exp(-t * 4.2) * 1.7);
  },
  /** 平常那么大的风，走了 went 米 */ blown = (q, size, went) => {
    if (!(q.w > 0)) return [0, 0, 0];
    const phase = ((q.ride[0] - went) * 2 * PI) / 2.3 + 0.3 * sin(q.ride[2] * 2.1),
      gust = (0.5 + 0.5 * sin(phase)) ** 3,
      slow = sin(phase * 0.37 + q.luck * 2 + q.ride[1] * 1.3),
      push = 0.02 * q.w * size,
      k = (0.25 * slow + gust) * clamp(q.high / 1.2, 0, 1.4) * push,
      flap = sin(phase * 3.1 + q.luck * 19) * 0.4 * push * q.tip * q.tip * 0.5;
    return [k, -0.35 * gust * clamp(q.high / 1.2, 0, 1.4) * push + flap, -flap];
  };
/* 着色器那边改了数，这里不改就白量了 */
const said = swayGlsl.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
for (const s of [
  "uSwayGo.y * 13.0 + dot(hub, vec3(5.1, 3.7, 4.3)), q = uSwayGo.y * 27.0 + luck * 43.0",
  "cos(t * 0.87)) * 0.018",
  "* 0.02 * tip * tip) * much * size",
  "exp(-far) * sin(t * 11.0) * exp(-t * 4.2) * 1.7",
  "uSwayGo.y * 8.0 + luck * 43.0 + dot(at, vec3(2.3, 1.7, 1.9)), a = 0.07 * much",
])
  if (!said.includes(s)) {
    console.log("没过   着色器里晃的算法改过了，tests/loose.mjs 里照抄的那几段也要改：" + s);
    process.exit(1);
  }

/* ---------- 一样摆件拆成一小块一小块 ---------- */
const world = { height: () => 0, inside: () => true },
  bulge = (c, q) => {
    for (let k = 0; k < 3; k++) {
      c.lo[k] = min(c.lo[k], q[k]);
      c.hi[k] = max(c.hi[k], q[k]);
    }
  },
  touch = (a, b, gap) => a.lo.every((v, k) => v - gap < b.hi[k] && b.lo[k] - gap < a.hi[k]);
/** 一个零件的一份网格 → 几块，坐标是场上的 */
const chop = (g, put, base) => {
  const P = g.attributes.position.array,
    H = g.attributes.aHub?.array,
    A = g.attributes.aTip?.array,
    C = g.attributes.color.array,
    hold = g.attributes.aHold?.array,
    n = P.length / 3,
    up = Int32Array.from({ length: n }, (_, i) => i),
    find = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    at = new Map(),
    v = new T.Vector3(),
    to = (x, y, z) => v.set(x, y, z).applyMatrix4(put.m).toArray(),
    hubKey = (i) => (H ? `${H[i * 4].toFixed(4)},${H[i * 4 + 1].toFixed(4)},${H[i * 4 + 2].toFixed(4)}` : "");
  for (let i = 0; i < n; i++) {
    const k = `${(P[i * 3] * 5e3) | 0},${(P[i * 3 + 1] * 5e3) | 0},${(P[i * 3 + 2] * 5e3) | 0}|${hubKey(i)}`,
      o = at.get(k);
    if (o === undefined) at.set(k, i);
    else up[find(i)] = find(o);
  }
  for (let i = 0; i < g.index.count; i += 3) {
    const a = find(g.index.getX(i));
    up[find(g.index.getX(i + 1))] = a;
    up[find(g.index.getX(i + 2))] = a;
  }
  const by = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let c = by.get(r);
    if (!c)
      by.set(
        r,
        (c = {
          ...base,
          soft: !!H,
          pts: [],
          lo: [1e9, 1e9, 1e9],
          hi: [-1e9, -1e9, -1e9],
          ink: [0, 0, 0],
          key: hubKey(i),
        }),
      );
    const q = { p: to(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) };
    if (H) {
      const o = [H[i * 4], H[i * 4 + 1], H[i * 4 + 2]],
        fate = max(0, floor(A[i * 4 + 1] * 0.5 + 0.25));
      Object.assign(q, {
        hub: to(...o),
        high: o[1],
        w: H[i * 4 + 3],
        tip: A[i * 4] * Math.sqrt(1 - floor((A[i * 4 + 2] % 32) / 4) / 8),
        luck: A[i * 4 + 1] - 2 * fate,
      });
      q.ride = q.hub;
      c.cloth ||= A[i * 4 + 1] < -0.5;
      if (hold.length > 4 && hold[i * 4 + 3] < -0.5) {
        const code = -hold[i * 4 + 3] - 1,
          r = o.map((v, k) => v + hold[i * 4 + k]);
        Object.assign(q, {
          held: true,
          ride: to(...r),
          high: r[1],
          w: floor(code / 65536) * 0.05,
          tip: floor((code % 65536) / 256) / 255,
          luck: (code % 256) / 256,
        });
      }
    }
    c.pts.push(q);
    c.bendy ||= !!H && hubKey(i) !== c.key;
    bulge(c, q.p);
    for (let k = 0; k < 3; k++) c.ink[k] += C[i * 3 + k];
  }
  /* 同一个簇心、挨着的，是一朵花 */
  const whole = [],
    same = new Map();
  for (const c of by.values()) {
    const l = c.soft && !c.bendy ? same.get(c.key) : undefined,
      home = l?.find((o) => touch(o, c, 0.012 * put.m.getMaxScaleOnAxis()));
    if (home) {
      home.pts.push(...c.pts);
      bulge(home, c.lo);
      bulge(home, c.hi);
      for (let k = 0; k < 3; k++) home.ink[k] += c.ink[k];
    } else {
      whole.push(c);
      if (l) l.push(c);
      else if (c.soft && !c.bendy) same.set(c.key, [c]);
    }
  }
  return whole;
};

/** 一样摆件的一副样子：返回脱开的那几块 */
const look = (a, seed) => {
  const base = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    v = seed === 1 ? base : varied(a, base, { set: () => false, seed, much: 1 }),
    line = [
      [-1, 0],
      [-0.3, 0.1],
      [0.4, 0],
      [1.1, -0.2],
    ],
    laid = a.lay({ points: a.place === "line" ? line : [[0, 0]], r: a.span, yaw: 0, seed }, { ...v }, world),
    kinds = [...a.pieces(v), ...(laid.own ?? [])],
    made = new Map(),
    sway = new Sway(),
    stem = !!habitOf(a.id)?.stem,
    parts = [];
  laid.puts.forEach((put, no) => {
    let g = made.get(put.piece);
    if (!g) {
      const l = kinds[put.piece].make(0);
      g = {
        solid: l.solid.empty ? undefined : l.solid.geometry(),
        leafy: l.leafy.empty ? undefined : l.leafy.geometry(l.solid.seams.panes.length, l.solid),
      };
      made.set(put.piece, g);
    }
    const i = sway.claim({ of: { id: a.id, asset: a.id, laid }, put, m: put.m, ...g }),
      u = i ? [...sway.units.values()].find((q) => q.i === i) : undefined,
      size = put.m.getMaxScaleOnAxis();
    if (g.leafy) g.leafy.boundingBox ?? g.leafy.computeBoundingBox();
    const base = {
      put,
      no,
      u,
      size,
      code: stem && g.leafy ? -stemCode(a.id, g.leafy.boundingBox.max.y * size) : 0,
    };
    for (const k of ["solid", "leafy"]) if (g[k]) parts.push(...chop(g[k], put, base));
  });
  sway.pair();
  for (const c of parts) {
    c.big = len(sub(c.hi, c.lo));
    c.mid = mul(add(c.lo, c.hi), 0.5);
    c.ink = mul(c.ink, 1 / c.pts.length);
    c.leaf = c.soft && c.ink[1] > c.ink[0] && c.ink[1] > c.ink[2] * 1.02;
  }
  /* ---------- 谁挨着谁 ---------- */
  const CELL = 0.05,
    grid = new Map(),
    cell = (p) => p.map((v) => floor(v / CELL));
  parts.forEach((c) =>
    c.pts.forEach((q) => {
      const k = cell(q.p).join(),
        l = grid.get(k);
      q.of = c;
      if (l) l.push(q);
      else grid.set(k, [q]);
    }),
  );
  const around = (c, ok) => {
      const near = new Map();
      for (const q of c.pts) {
        const [x, y, z] = cell(q.p);
        for (let i = -1; i < 2; i++)
          for (let j = -1; j < 2; j++)
            for (let k = -1; k < 2; k++)
              for (const o of grid.get(`${x + i},${y + j},${z + k}`) ?? []) {
                if (o.of === c || !ok(o.of)) continue;
                const d = len(sub(o.p, q.p)),
                  n = near.get(o.of);
                if (!n || d < n.d) near.set(o.of, { d, q, o });
              }
      }
      const l = [...near.values()].sort((a, b) => a.d - b.d);
      return l.filter((n) => n.d < l[0].d + max(0.02, c.big * 0.3)).slice(0, 14);
    },
    state = (u) => {
      const o = ((u.i >> 6) * 128 + (u.i & 63)) * 4,
        d = sway.data;
      return [d.slice(o, o + 4), d.slice(o + 256, o + 260)];
    },
    /** 这一点挪了多少 */ moved = (q, c, { time = 0, pat, went } = {}, tip = q.tip) => {
      let p = q.p;
      const [s, o] = c.u ? state(c.u) : [[0, 0, 0, 0]],
        shaken = s[2] > -0.5 ? s[2] : s[2] > -1.5 ? (s[2] + 1) * 4 : 0;
      if (q.hub && !c.cloth) {
        if (went !== undefined && !kinds[c.put.piece].lawn) p = add(p, blown(q, c.size, went));
        if (shaken > 1e-3) {
          if (q.held) p = nodded(p, q.hub, q.luck, shaken * min(q.w, 1), time);
          p = add(p, rustled(q.ride, tip, q.luck, c.size, shaken * min(q.w, 1.5), time));
          if (pat) p = add(p, patted(q.ride, pat, time), min(q.w * 1.2, 1));
        }
      }
      if (c.u) p = swayed(p, c.u, s, o);
      return sub(p, q.p);
    };
  const found = [],
    tell = (why, c, far) => found.push({ why, far, big: c.big, at: c.mid.map((v) => +v.toFixed(2)) });

  /** 颜色差不多：红叶子挨着黄叶子，都是树冠 */
  const alike = (a, b) => dot(a, b) > 0.94 * len(a) * len(b);
  /* ---------- 叶子抖的时候，小块离开它长的那一处多少 ---------- */
  for (const u of sway.units.values()) {
    u.shiver = u.kind === "hang" || u.kind === "door" ? 0 : min(1.6, 1.12 * u.habit.rustle);
    sway.write(u);
  }
  /* 树冠本身的叶子你压着我、我压着你，错开一点看不出来。要查的是颜色和它们不一样的花、果、挂件 */
  const wide = parts.reduce((s, c) => s + (c.soft ? c.big ** 2 : 0), 0),
    odd = parts.reduce((s, c) => s + (c.soft && !c.leaf ? c.big ** 2 : 0), 0) < wide * 0.4,
    most = parts.reduce((m, c) => max(m, c.soft ? c.big : 0), 0),
    small = parts.filter(
      (c) =>
        c.soft &&
        !c.bendy &&
        !c.cloth &&
        c.pts[0].w > 0 &&
        (odd ? !c.leaf && c.big < most : c.big < most * 0.3),
    ),
    every = max(1, Math.ceil(small.length / (only.length ? 400 : 45)));
  for (let i = 0; i < small.length; i += every) {
    const c = small[i],
      u = c.u;
    if (!u) continue;
    const lies = c.hi[1] < 0.14 && !around(c, (b) => b.big > c.big * 1.2 && b.soft).length;
    if (lies) {
      const d = max(...[0, 0.1, 0.2, 0.3].map((t) => len(moved(c.pts[0], c, { time: t + 3 }))));
      if (d > 0.008) tell("躺在地上的自己跳", c, d);
      continue;
    }
    const l = around(c, (b) => (b.bendy || b.big > c.big * 0.8) && !b.cloth);
    if (!l.length || l[0].d > 0.05 || l.some((n) => alike(c.ink, n.o.of.ink))) continue;
    const r = clamp(min(u.half.x, u.half.y, u.half.z) * 0.5, 0.12, 0.42),
      far = 0.1 * min(1, r * 4) * u.give,
      pat = u.habit.wood && { at: add(c.mid, [0, 0, r * 0.7]), go: [far, 0, far * 0.35], w: 1 / (r * r) },
      worst = (n, on) => {
        let m = 0;
        for (let t = 0; t < 0.6; t += 0.05) {
          const s = on(t);
          /* 叶尖自己抖得厉害，花跟着的是那一簇，不是那个尖 */
          m = max(m, len(sub(moved(n.q, c, s), moved(n.o, n.o.of, s, min(n.o.tip ?? 0, 0.5)))));
        }
        return m;
      },
      slip = min(
        ...l.map((n) =>
          max(
            worst(n, (t) => ({ time: t + 3 })),
            pat ? worst(n, (t) => ({ time: t, pat })) : 0,
          ),
        ),
      );
    if (slip > max(SLIP, c.big * SHARE)) tell("一晃就离开枝叶", c, slip);
  }
  /* 抖得太急：一帧就跳出自己的六分之一。每样挑五十块看 */
  const soft = parts.filter((c) => c.u && c.soft && !c.cloth && c.big > 0.03 && c.pts[0].w > 0);
  for (let i = 0, k = max(1, soft.length / 50); i < soft.length; i += k) {
    const c = soft[floor(i)],
      q = c.pts.reduce((a, b) => (b.tip * b.w > a.tip * a.w ? b : a));
    let most = 0;
    for (let t = 3; t < 3.4; t += 1 / 60)
      most = max(most, len(sub(moved(q, c, { time: t + 1 / 60 }), moved(q, c, { time: t }))));
    if (most > max(0.012, c.big / 6.5)) tell("抖得太急", c, most);
  }
  for (const u of sway.units.values()) {
    u.shiver = 0;
    sway.write(u);
  }
  /* 风里也一样。不用有人碰，一直在动，所以更要紧 */
  for (let i = 0; i < small.length; i += every) {
    const c = small[i],
      l = around(c, (b) => (b.bendy || b.big > c.big * 0.8) && !b.cloth);
    if (!l.length || l[0].d > 0.05) continue;
    const slip = min(
      ...l.map((n) => {
        const a = [],
          first = sub(moved(n.q, c, { went: 0 }), moved(n.o, n.o.of, { went: 0 }));
        for (let w = 0; w < 2.4; w += 0.2)
          a.push(len(sub(sub(moved(n.q, c, { went: w }), moved(n.o, n.o.of, { went: w })), first)));
        return max(...a);
      }),
    );
    if (slip > max(0.012, c.big * 0.1)) tell("风一吹就离开枝叶", c, slip);
  }

  /* ---------- 整件歪过去：本来挨着的两件还挨不挨着 ---------- */
  const units = [...sway.units.values()],
    bodies = new Map();
  for (const c of parts) {
    if (!c.u) continue;
    if (!bodies.has(c.u)) bodies.set(c.u, []);
    bodies.get(c.u).push(c);
  }
  if (bodies.size > 1)
    for (const u of units) {
      /* 身上挂着、插着别的东西的才要查；挨着站的两朵蘑菇各晃各的 */
      if (!bodies.has(u) || RIDES.has(u.kind)) continue;
      /* 球一般快地撞上来、手快快地划一下，歪多少 */
      const most = { hang: 0.35, cap: 0.25, float: 0.2, rod: 0.3, tip: 0, flame: 0.4 }[u.kind],
        lean = most === undefined ? min(0.24, (2.4 * u.habit.give) / sway.speedOf(u)) : most * u.light,
        /* 身上挂着的都是谁、挨着哪几处 */ seams = new Map();
      for (const c of bodies.get(u))
        for (const n of around(c, (b) => b.u && b.u !== u && RIDES.has(b.u.kind) && !(b.soft && c.soft))) {
          const k = n.o.of.u,
            l = seams.get(k);
          if (!l) seams.set(k, [{ ...n, c }]);
          else l.push({ ...n, c });
        }
      u.dx = lean * (u.plane ? sin(u.along) : 1);
      u.dz = u.plane ? lean * cos(u.along) : 0;
      if (u.habit.wood) u.tx = u.habit.wood.flex;
      for (const q of units) sway.write(q);
      for (const [k, l] of seams) {
        l.sort((a, b) => a.d - b.d);
        if (l[0].d > 0.03) continue;
        /* 门轴、钩子只挨着一处：看还挨着的里头，错得最少的那一处 */
        const slip = min(
          ...l.filter((n) => n.d < l[0].d + 0.015).map((n) => len(sub(moved(n.q, n.c), moved(n.o, n.o.of)))),
        );
        if (slip > 0.025) tell(`${u.kind} 歪过去，身上的 ${k.kind} 没跟着`, l[0].c, slip);
      }
      u.dx = u.dz = u.tx = 0;
      for (const q of units) sway.write(q);
    }
  return { found, small: small.length, held: small.filter((c) => c.pts[0].held).length, units: units.length };
};

let bad = 0,
  seen = 0;
const from = performance.now();
for (const a of ASSETS) {
  if (only.length && !only.includes(a.id)) continue;
  for (const seed of only.length ? [1, 2, 3] : [1]) {
    const { found, small, held, units } = look(a, seed);
    if (!units && !small) continue;
    seen++;
    const by = Map.groupBy(found, (f) => f.why);
    if (only.length)
      console.log(`${a.id} ${a.name} 第 ${seed} 副：小块 ${small}，挂着的 ${held}，会动的 ${units} 件`);
    for (const [why, l] of by) {
      bad++;
      l.sort((p, q) => q.far - p.far);
      const { far, big, at } = l[0];
      console.log(
        `没过   ${a.id} ${a.name}：${why}，${l.length} 块，最多 ${(far * 100).toFixed(1)} 厘米（那块 ${(big * 100).toFixed(0)} 厘米大，在 ${at}）`,
      );
    }
  }
}
console.log(
  `动起来脱不脱开：查了 ${seen} 样，${bad ? bad + " 处没过" : "都好"}，${((performance.now() - from) / 1000).toFixed(0)} 秒`,
);
if (bad) process.exitCode = 1;
