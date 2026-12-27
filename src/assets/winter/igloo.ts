import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import {
  num,
  str,
  when,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Values,
} from "../../engine/things/types";
import { flag } from "../houses/bits";
import { woodInk } from "../houses/wall";
import { GLOWS, lampKnobs, lampOf, paper } from "../props/lanterns";
import { round } from "../props/round";
import { rooted } from "../props/rooted";
import { stand } from "../scenes/common";
import { snowball } from "./snowman";

/* 雪屋：一块块雪砖垒的圆顶，前头伸出一截矮矮的门洞，里头透着暖光。也有堆成一整个圆包、掏个洞的 */

const SPAN = 0.8,
  LOOKS = 3;
const C = { base: "#f4f3f0", light: "#ffffff", cool: "#c9d7ea", deep: "#a3b8d6", seam: "#93abcf" };
/** 一块贴在弯面上的雪砖：四个角和朝外的方向给出来，往外鼓 fat 米，四边斜着收进缝里 */
const brick = (
  into: Solid,
  q: { p: T.Vector3; n: T.Vector3 }[],
  fat: number,
  r: () => number,
  detail: Detail,
  seed: number,
) => {
  const tone = 0.965 + r() * 0.05,
    hue = blend(ink(C.base), ink(C.cool), r() * 0.32).multiplyScalar(tone),
    light = blend(hue, ink(C.light), 0.6),
    side = blend(hue, ink(C.deep), 0.55),
    mid = q.reduce((s, e) => s.add(e.p), new T.Vector3()).multiplyScalar(0.25),
    up = q.reduce((s, e) => s.add(e.n), new T.Vector3()).normalize(),
    shade = (n: T.Vector3, c: T.Color) => blend(c, ink(C.cool), smooth(0.3, -0.5, n.y) * 0.5),
    put = (p: T.Vector3, n: T.Vector3, c: T.Color, edge = 0) =>
      into.put({ p: p.toArray(), n: n.toArray(), ink: c, skin: [p.x + p.z, p.y], edge }, "plaster", seed),
    gap = detail === 2 ? 1.0 : 0.93,
    foot = q.map((e) => e.p.clone().lerp(mid, 1 - (gap + 0.05))),
    top = q.map((e) =>
      e.p
        .clone()
        .lerp(mid, 1 - (gap - 0.05))
        .addScaledVector(e.n, fat),
    ),
    lid = q.map((e, i) =>
      put(
        top[i],
        e.n.clone().lerp(up, 0.4).normalize(),
        shade(e.n, blend(hue, light, smooth(0, 1, e.n.y) * 0.8)),
      ),
    );
  into.quad(lid[0], lid[1], lid[2], lid[3]);
  /* 远处只留面，缝里露出底下那层蓝影子就够了 */
  if (detail === 2) return;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      out = foot[i].clone().add(foot[j]).multiplyScalar(0.5).sub(mid).normalize(),
      n = out.clone().lerp(up, 0.45).normalize(),
      c = n.y > 0.35 ? light : blend(side, hue, smooth(-0.4, 0.4, n.y)),
      f = [put(foot[i], n, side), put(foot[j], n, side), put(top[j], n, c, 1), put(top[i], n, c, 1)];
    into.quad(f[0], f[1], f[2], f[3]);
  }
};
type Size = { R: number; H: number; door: number; reach: number };
const sizeOf = (v: Values): Size => {
  const R = num(v, "wide") / 2;
  return { R, H: num(v, "tall"), door: num(v, "door") / 2, reach: num(v, "neck") };
};
/** 圆顶上的一点：a 绕着走（0 是正前方），t 从地面 0 到顶 1 */
const domeAt = (g: Size, a: number, t: number) => {
  const e = (t * Math.PI) / 2,
    c = Math.cos(e) ** 0.92,
    s = Math.sin(e),
    p = new T.Vector3(Math.sin(a) * g.R * c, g.H * s, Math.cos(a) * g.R * c),
    n = new T.Vector3((Math.sin(a) * c) / g.R, s / g.H, (Math.cos(a) * c) / g.R).normalize();
  return { p, n };
};
/** 门洞的筒：a 从右脚 0 走到左脚 π，z 往前 */
const tunnelAt = (g: Size, a: number, z: number) => {
  const w = g.door + 0.055,
    h = g.door * 1.2 + 0.055,
    p = new T.Vector3(Math.cos(a) * w, Math.sin(a) * h, z);
  return { p, n: new T.Vector3(Math.cos(a) / w, Math.sin(a) / h, 0).normalize() };
};
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    d = dice(i * 53 + 7),
    g = sizeOf(v),
    { R, H, door } = g,
    block = str(v, "form") === "block",
    far = detail === 2,
    front = R * 0.86 + g.reach;
  /* 垫底的一层：雪砖的缝里露出来的蓝影子；整堆雪的就是它自己 */
  const dome = new Solid();
  round(
    {
      line: (t) => {
        const q = domeAt(g, 0, t);
        return [t >= 1 ? 0 : q.p.z * (block ? 0.985 : 1), q.p.y * (block ? 0.985 : 1) - (t <= 0 ? 0.04 : 0)];
      },
      around: [44, 30, 20][detail],
      rows: [18, 12, 8][detail],
      fat: (a, t) => (block ? 1 : 1 + 0.02 * Math.sin(a * 3 + i) * (1 - t) + 0.014 * Math.sin(a * 5 + i * 2)),
      ink: (n) =>
        block
          ? ink(C.seam)
          : blend(
              blend(ink(C.base), ink(C.light), smooth(0.2, 0.95, n.y)),
              ink(C.cool),
              smooth(0.4, -0.2, n.y) * 0.75,
            ),
      open: () => (block ? 0.75 : 1),
      stuff: "plaster",
      seed: 5,
    },
    dome,
  );
  /* 门洞那里开个口子：碰到洞的三角形都不要，边上的毛茬由雪沿、门洞的筒盖住 */
  {
    const e = door + (block ? -0.03 : 0.015),
      inHole = (k: number) => {
        const [x, y, z] = [dome.pos[k * 3], dome.pos[k * 3 + 1], dome.pos[k * 3 + 2]];
        return z > 0 && (x / e) ** 2 + (Math.max(0, y) / (e * 1.2)) ** 2 < 1;
      },
      kept: number[] = [];
    for (let k = 0; k < dome.idx.length; k += 3) {
      const f = [dome.idx[k], dome.idx[k + 1], dome.idx[k + 2]];
      if (!f.some(inHole)) kept.push(...f);
    }
    dome.idx.length = 0;
    dome.idx.push(...kept);
    into.add(dome);
  }
  if (block) {
    const rows = Math.max(3, Math.round(num(v, "rows")));
    for (let e = 0; e < rows; e++) {
      const [t0, t1] = [e / rows, (e + 1) / rows].map((t) => t * 0.93),
        mid = domeAt(g, 0, (t0 + t1) / 2).p.z,
        n = Math.max(4, Math.round((mid * Math.PI * 2) / (R * 0.44))),
        off = (e % 2) * 0.5 + d() * 0.2;
      /* 挨着门洞的那几块切短，正好顶在门洞的筒上 */
      const m = domeAt(g, 0, (t0 + t1) / 2).p,
        clear = m.y < door * 1.2 + 0.03 ? Math.asin(Math.min(1, (door + 0.05) / m.z)) : 0;
      for (let k = 0; k < n; k++) {
        const mid2 = ((k + 0.5 + off) / n) * Math.PI * 2,
          turn = mid2 > Math.PI ? -Math.PI * 2 : 0,
          [a0, a1] = [((k + off) / n) * Math.PI * 2 + turn, ((k + 1 + off) / n) * Math.PI * 2 + turn],
          parts: [number, number][] =
            clear && a0 < clear && a1 > -clear
              ? [
                  [a0, -clear],
                  [clear, a1],
                ]
              : [[a0, a1]];
        for (const [b0, b1] of parts)
          if (b1 - b0 > 0.1)
            brick(
              into,
              [domeAt(g, b0, t0), domeAt(g, b1, t0), domeAt(g, b1, t1), domeAt(g, b0, t1)],
              0.026 * d.of(0.75, 1.2),
              d,
              detail,
              i * 9 + k + e * 20,
            );
      }
    }
    /* 顶上一块圆的 */
    const n = far ? 5 : 8,
      ring = Array.from({ length: n }, (_, k) => domeAt(g, (k / n) * Math.PI * 2, 0.915)),
      top = domeAt(g, 0, 1),
      hue = ink(C.light),
      hub = into.put({ p: [0, top.p.y + 0.028, 0], n: [0, 1, 0], ink: hue, skin: [0, 0] }, "plaster", 3),
      ids = ring.map((q) =>
        into.put(
          {
            p: q.p.clone().addScaledVector(q.n, 0.024).toArray(),
            n: q.n.toArray(),
            ink: hue,
            skin: [q.p.x, q.p.z],
          },
          "plaster",
          3,
        ),
      ),
      low = ring.map((q) =>
        into.put(
          { p: q.p.toArray(), n: q.n.clone().setY(0).normalize().toArray(), ink: ink(C.deep), skin: [0, 0] },
          "plaster",
          3,
        ),
      );
    for (let k = 0; k < n; k++) {
      into.tri(hub, ids[k], ids[(k + 1) % n]);
      into.quad(low[k], low[(k + 1) % n], ids[(k + 1) % n], ids[k]);
    }
    /* 门洞的筒：里头先垫一层蓝影子，外面一圈圈雪砖 */
    {
      const n2 = [14, 10, 7][detail],
        [z0, z1] = [R * 0.6, front],
        ids2 = Array.from({ length: n2 + 1 }, (_, k) => {
          const q = tunnelAt(g, (k / n2) * Math.PI, 0);
          return [z0, z1].map((z) =>
            into.put(
              {
                p: [q.p.x * 0.985, Math.max(-0.03, q.p.y * 0.985 - (k % n2 ? 0 : 0.03)), z],
                n: q.n.toArray(),
                ink: ink(C.seam),
                skin: [k, z],
                open: 0.75,
              },
              "plaster",
              5,
            ),
          );
        });
      for (let k = 0; k < n2; k++) into.quad(ids2[k][0], ids2[k + 1][0], ids2[k + 1][1], ids2[k][1]);
    }
    const deep = Math.max(1, Math.round((front - R * 0.72) / 0.17)),
      arch = far ? 5 : 7;
    for (let z = 0; z < deep; z++)
      for (let k = 0; k < arch; k++) {
        const [z0, z1] = [
            R * 0.72 + ((front - R * 0.72) * z) / deep,
            R * 0.72 + ((front - R * 0.72) * (z + 1)) / deep,
          ],
          shift = z % 2 ? 0.07 : 0,
          at = (e: number) =>
            Math.min(Math.PI, Math.max(0, ((e + (e > 0 && e < arch ? shift * 3 : 0)) / arch) * Math.PI)),
          [a0, a1] = [at(k), at(k + 1)];
        brick(
          into,
          [tunnelAt(g, a0, z1), tunnelAt(g, a0, z0), tunnelAt(g, a1, z0), tunnelAt(g, a1, z1)],
          0.024 * d.of(0.8, 1.15),
          d,
          detail,
          i * 7 + k + z * 11 + 200,
        );
      }
  }
  /* 门脸：一圈厚厚的雪，里头是暖的 */
  const n = [16, 11, 8][detail],
    mouth = block ? front : R * 1.0,
    lip = block ? 0.05 : 0.045,
    w = door,
    h = door * 1.2,
    P = (a: number, grow: number, z: number): V3 => [
      Math.cos(a) * (w + grow),
      Math.max(-0.03, Math.sin(a) * (h + grow)),
      z,
    ],
    put = (p: V3, nn: V3, c: T.Color, glow = false, open = 1) =>
      into.put({ p, n: nn, ink: c, skin: [p[0], p[1]], open }, glow ? "glow" : "plaster", 8),
    snow = ink(C.base),
    white = ink(C.light),
    cool = ink(C.cool),
    c = paper(v),
    warm = blend(ink(c.mid), ink("#fff2d6"), 0.2),
    amber = ink(c.rim),
    strip = (
      a: V3[],
      b: V3[],
      na: (k: number) => V3,
      col: (k: number) => T.Color,
      glow = false,
      flip = false,
    ) => {
      const A = a.map((p, k) => put(p, na(k), col(k), glow)),
        B = b.map((p, k) => put(p, na(k), col(k), glow));
      for (let k = 0; k + 1 < a.length; k++)
        if (flip) into.quad(A[k], B[k], B[k + 1], A[k + 1]);
        else into.quad(A[k], A[k + 1], B[k + 1], B[k]);
    },
    turns = Array.from({ length: n + 1 }, (_, k) => (k / n) * Math.PI);
  if (!block) {
    /* 掏出来的洞：门口外面堆出一圈雪沿，和圆包连着 */
    const back = turns.map((a): V3 => {
      const x = Math.cos(a) * (w + 0.12),
        y = Math.sin(a) * (h + 0.13),
        t = Math.min(0.98, (Math.asin(Math.min(1, Math.max(0, y) / H)) * 2) / Math.PI),
        q = domeAt(g, 0, t).p.z,
        z = Math.sqrt(Math.max(0, q * q - x * x));
      return [x, Math.max(-0.03, y), z * 0.98];
    });
    strip(
      turns.map((a) => P(a, lip, mouth + 0.05)),
      back,
      (k) => [Math.cos(turns[k]) * 0.7, Math.sin(turns[k]) * 0.8 + 0.2, 0.4],
      (k) => blend(snow, white, Math.sin(turns[k])),
      false,
      true,
    );
  }
  const face = block ? mouth + 0.004 : mouth + 0.05;
  strip(
    turns.map((a) => P(a, lip, face)),
    turns.map((a) => P(a, 0, face)),
    () => [0, 0.15, 1],
    (k) => blend(snow, white, Math.sin(turns[k]) * 0.8),
  );
  /* 洞壁：越往里越暖 */
  const inside = R * 0.5,
    walls = [0, 0.45, 1].map((t) => turns.map((a) => P(a, 0, face + (inside - face) * t)));
  for (const [e, [ca, cb]] of (
    [
      [blend(cool, amber, 0.12), blend(cool, amber, 0.4)],
      [blend(cool, amber, 0.4), blend(warm, amber, 0.4)],
    ] as const
  ).entries()) {
    const A = walls[e].map((p, k) =>
        put(p, [-Math.cos(turns[k]), -Math.sin(turns[k]), 0.2], ca, e === 1, 0.9),
      ),
      B = walls[e + 1].map((p, k) =>
        put(p, [-Math.cos(turns[k]), -Math.sin(turns[k]), 0.2], cb, e === 1, 0.9),
      );
    for (let k = 0; k < n; k++) into.quad(A[k], A[k + 1], B[k + 1], B[k]);
  }
  const hub = put([0, h * 0.42, inside], [0, 0, 1], warm, true),
    rim = walls[2].map((p) => put(p, [0, 0, 1], amber, true));
  for (let k = 0; k < n; k++) into.tri(hub, rim[k], rim[k + 1]);
  const [fl, fr] = [
    put([-w, -0.03, inside], [0, 0, 1], amber, true),
    put([w, -0.03, inside], [0, 0, 1], amber, true),
  ];
  into.tri(hub, fl, fr);
  /* 地上的一层雪 */
  const floor = [
    put([w, 0.012, inside], [0, 1, 0], blend(snow, amber, 0.3)),
    put([-w, 0.012, inside], [0, 1, 0], blend(snow, amber, 0.3)),
    put([-w, 0.012, face], [0, 1, 0], snow),
    put([w, 0.012, face], [0, 1, 0], snow),
  ];
  into.quad(floor[0], floor[1], floor[2], floor[3]);
  /* 圆窗：一小块透亮的冰 */
  if (str(v, "pane") === "yes")
    for (const s of [-1, 1]) {
      const q = domeAt(g, s * 0.98, 0.36),
        m = new T.Matrix4().compose(
          q.p.clone().addScaledVector(q.n, block ? 0.03 : 0.004),
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), q.n),
          new T.Vector3(1, 1, 1),
        ),
        rr = 0.072,
        k2 = far ? 7 : 12,
        P2 = (a: number, q2: number, z: number) =>
          new T.Vector3(Math.cos(a) * q2, Math.sin(a) * q2, z).applyMatrix4(m).toArray() as V3,
        N = q.n.toArray() as V3,
        mid = put(P2(0, 0, 0.004), N, warm, true),
        ring = Array.from({ length: k2 }, (_, e) => put(P2((e / k2) * 6.2832, rr, 0.004), N, amber, true)),
        o1 = Array.from({ length: k2 }, (_, e) => put(P2((e / k2) * 6.2832, rr, 0.016), N, white)),
        o2 = Array.from({ length: k2 }, (_, e) => put(P2((e / k2) * 6.2832, rr * 1.38, 0.012), N, snow)),
        o3 = Array.from({ length: k2 }, (_, e) => put(P2((e / k2) * 6.2832, rr * 1.46, -0.03), N, cool));
      for (let e = 0; e < k2; e++) {
        const f = (e + 1) % k2;
        into.tri(mid, ring[e], ring[f]);
        into.quad(o1[e], o2[e], o2[f], o1[f]);
        into.quad(o2[e], o3[e], o3[f], o2[f]);
      }
    }
  /* 门口两边堆着的雪、旁边立的东西 */
  for (const [x, z, q] of [
    [w + 0.13, face - 0.05, 0.085],
    [-w - 0.12, face - 0.02, 0.07],
    [R * 0.96, 0.24, 0.09],
    [-R * 0.9, -0.38, 0.1],
  ])
    snowball(
      into,
      [x, 0, z],
      [q * 1.35, q * 0.72, q * 1.1],
      i + Math.round(x * 50) + 60,
      detail === 0 ? 1 : 2,
    );
  const by = str(v, "by");
  if (by === "flag")
    flag(into, [0.02, H + 0.01, 0], {
      tall: 0.3,
      wide: 0.24,
      cloth: str(v, "cloth"),
      wood: woodInk("#9a7558"),
      seed: i + 3,
      detail,
    });
  if (by === "bricks") {
    /* 旁边剩下的几块雪砖 */
    const at = [
      [R + 0.24, 0, 0.36, 0.2],
      [R + 0.3, 0, 0.1, -0.15],
      [R + 0.27, 0.135, 0.24, 0.5],
    ];
    for (const [e, [x, y, z, yaw]] of at.entries()) {
      const m = place([x, y, z], yaw),
        s = [0.115, 0.07, 0.08],
        corner = (a: number, b: number, c2: number) =>
          new T.Vector3(a * s[0], b * s[1] + s[1], c2 * s[2]).applyMatrix4(m);
      for (const [nx, ny, nz] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ]) {
        const nn = new T.Vector3(nx, ny, nz).transformDirection(m),
          u = Math.abs(ny) ? [1, 0, 0] : [0, 1, 0],
          w2 = [ny * u[2] - nz * u[1], nz * u[0] - nx * u[2], nx * u[1] - ny * u[0]],
          pt = (a: number, b: number) => ({
            p: corner(nx + u[0] * a + w2[0] * b, ny + u[1] * a + w2[1] * b, nz + u[2] * a + w2[2] * b),
            n: nn,
          }),
          q = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
        brick(into, q, 0.006, d, detail, e * 7 + 300);
      }
    }
  }
  into.tone((p) => ({ open: 0.72 + 0.28 * smooth(0, 0.1, p[1]) }));
  return l;
};

export const igloo: Asset = {
  id: "igloo",
  name: "雪屋",
  group: "prop",
  place: "point",
  span: SPAN,
  looks: 6,
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "block",
      options: [
        ["block", "雪砖垒的"],
        ["mound", "堆成圆包"],
      ],
      roam: ["block", "block", "mound"],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.8,
      max: 1.8,
      step: 0.05,
      at: 1.2,
      u: "米",
      d: 2,
      roam: [1.05, 1.35],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 1.2,
      step: 0.02,
      at: 0.66,
      u: "米",
      d: 2,
      roam: [0.56, 0.8],
    },
    {
      t: "num",
      key: "door",
      name: "门洞多宽",
      min: 0.24,
      max: 0.6,
      step: 0.01,
      at: 0.36,
      u: "米",
      d: 2,
      roam: [0.32, 0.42],
    },
    {
      t: "num",
      key: "neck",
      name: "门洞伸多长",
      min: 0.05,
      max: 0.7,
      step: 0.02,
      at: 0.2,
      u: "米",
      d: 2,
      roam: [0.12, 0.32],
      needs: { key: "form", is: ["block"] },
    },
    {
      t: "num",
      key: "rows",
      name: "几层雪砖",
      min: 3,
      max: 8,
      step: 1,
      at: 5,
      d: 0,
      roam: [4, 6.4],
      needs: { key: "form", is: ["block"] },
    },
    {
      t: "sel",
      key: "pane",
      name: "小圆窗",
      at: "no",
      options: [
        ["no", "没有"],
        ["yes", "左右各一扇"],
      ],
      roam: ["no", "yes"],
    },
    {
      t: "sel",
      key: "by",
      name: "添点什么",
      at: "none",
      options: [
        ["none", "没有"],
        ["flag", "顶上插小旗"],
        ["bricks", "旁边几块雪砖"],
      ],
      roam: ["none", "flag", "bricks"],
    },
    when("by", ["flag"], {
      t: "col",
      key: "cloth",
      name: "旗子",
      at: "#d9705c",
      roam: ["#d9705c", "#7a99c2", "#e3b05a"],
    }),
    ...lampKnobs(0.6, 1.2, GLOWS),
  ],
  staging: { as: ["hero"], mood: ["winter"], wide: 0.85, k: 1.2 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `igloo|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const g = sizeOf(v),
      r = dice(site.seed * 23 + 5),
      block = str(v, "form") === "block",
      front = block ? g.R * 0.86 + g.reach : g.R + 0.05,
      feet: Foot[] = [
        { x: 0, z: 0, rx: g.R * 1.02, rz: g.R * 1.02, bare: 0.05, dark: 0.4 },
        ...(block
          ? [
              {
                x: 0,
                z: (g.R + front) / 2 - 0.05,
                rx: g.door + 0.09,
                rz: (front - g.R) / 2 + 0.12,
                bare: 0.05,
                dark: 0.35,
              },
            ]
          : []),
      ],
      blocks: Block[] = [0.9, 0.62, 0.32].map((t) => {
        const y = g.H * (1 - t) * 1.05;
        return {
          t: "slab",
          x: 0,
          z: 0,
          rx: g.R * Math.sqrt(t) * 0.98,
          rz: g.R * Math.sqrt(t) * 0.98,
          yaw: 0,
          top: y + 0.06,
        };
      });
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), tint: r.of(0.985, 1.015) }],
      feet,
      blocks: [...blocks, { t: "post", x: 0, z: 0, r: g.R * 0.86, top: g.H * 0.6 }],
      lamps: [lampOf(v, 0, g.door * 0.6, front + 0.06, 1)],
    });
  },
};

export default rooted(igloo, { at: 0.7, tall: 0.8, bare: 0.06, low: 0.5 });
