import * as T from "three";
import { blend, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import { defaults, num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { slab, timber, vec, wooden, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { sew } from "../../engine/kit/pane";
import { flutter } from "./cloth";
import { cord, pole, wraps } from "./common";
import { prop } from "./prop";
import { rowboat } from "./rowboat";
import { choice, crateBox, cushion, hamper, roam, suit, woods } from "./trinkets";

/* 水上的两条：独木舟、小帆船 */

const DRAFT = 0.045;
/** 独木舟的壳：两头尖、往上翘，中间圆滚滚的一道弯。s 从船尾走到船头，h 从船底走到船沿 */
const shape = (v: Values) => {
  const L = num(v, "long"),
    B = num(v, "wide") / 2,
    H = num(v, "deep"),
    up = num(v, "bow"),
    dug = str(v, "form") === "dugout",
    beam = (s: number) => {
      const t = Math.abs(s * 2 - 1);
      return dug ? (1 - t ** 5) ** 0.7 * 0.96 + 0.04 : (1 - t ** 2.2) ** 0.92;
    },
    sheer = (s: number) => H * (1 + (dug ? 0.12 : 0.72) * up * Math.abs(s * 2 - 1) ** (dug ? 3 : 3.4)),
    keel = (s: number) => H * (dug ? 0.1 : 0.34) * Math.abs(s * 2 - 1) ** 4;
  return {
    L,
    B,
    H,
    sheer,
    side(s: number, h: number, z: number, off = 0) {
      /* 横截面是半个圆 */
      const a = (h * Math.PI) / 2,
        w = B * beam(s) * Math.sin(a) ** 0.8 + off * Math.min(1, beam(s) * 5),
        lean = dug ? 0 : (s - 0.5) * 0.1 * L * Math.abs(s * 2 - 1) ** 2 * h;
      return vec((s - 0.5) * L + lean, keel(s) + (sheer(s) - keel(s)) * (1 - Math.cos(a)) ** 0.9, z * w);
    },
  };
};
/** 一支单叶桨 */
const paddle = (
  into: Solid,
  m: T.Matrix4,
  long: number,
  wood: string,
  tip: string,
  seed: number,
  detail: Detail,
) => {
  const w = long * 0.085,
    blade = long * 0.36,
    c = wooden(woodInk(wood), 0.5),
    rim: XY[] = [
      [-w * 0.55, 0.006],
      [w * 0.55, 0.006],
      [w, blade * 0.24],
      [w * 0.94, blade * 0.66],
      [w * 0.3, blade],
      [-w * 0.3, blade],
      [-w * 0.94, blade * 0.66],
      [-w, blade * 0.24],
    ],
    low = rim.filter(([, y]) => y < blade * 0.5),
    one = into;
  slab(
    one,
    (x, y) => ({
      o: vec(x, y, 0).applyMatrix4(m),
      X: vec(1, 0, 0).transformDirection(m),
      Y: vec(0, 1, 0).transformDirection(m),
      N: vec(0, 0, 1).transformDirection(m),
    }),
    {
      ...c,
      rim,
      from: -0.01,
      thick: 0.02,
      bevel: detail === 2 ? 0 : 0.005,
      back: true,
      seed,
    },
  );
  /* 桨叶尖上刷一截颜色 */
  if (detail < 2) {
    const p = ink(tip);
    for (const z of [1, -1])
      slab(
        one,
        (x, y) => ({
          o: vec(x * z, y, 0).applyMatrix4(m),
          X: vec(z, 0, 0).transformDirection(m),
          Y: vec(0, 1, 0).transformDirection(m),
          N: vec(0, 0, z).transformDirection(m),
        }),
        {
          stuff: "plaster",
          face: p,
          rim: [...low, [w * 0.97, blade * 0.4], [-w * 0.97, blade * 0.4]].sort(
            (a, b) => Math.atan2(a[1] - blade * 0.2, a[0]) - Math.atan2(b[1] - blade * 0.2, b[0]),
          ) as XY[],
          from: 0.0106,
          thick: 0.001,
          bevel: 0,
          thin: true,
        },
      );
  }
  const q = (y: number) => vec(0, y, 0).applyMatrix4(m);
  pole(one, q(blade * 0.7), q(long), { from: long * 0.0145, colours: woodInk(wood), seed, detail, sides: 7 });
  const h = [vec(-long * 0.04, long, 0), vec(long * 0.04, long, 0)].map((p) => p.applyMatrix4(m));
  pole(one, h[0], h[1], {
    from: long * 0.016,
    colours: woodInk(wood),
    seed: seed + 1,
    detail: detail === 0 ? 1 : 2,
    sides: 6,
    ends: "both",
  });
};

const canoe: Asset = prop({
  id: "canoe",
  name: "独木舟",
  span: 0.8,
  habit: { give: 0.3, hz: 3.4, hush: 0.26, rustle: 0, stiff: true, boat: true },
  staging: { as: ["water", "near"], mood: ["camp", "valley", "wild", "coast"], wide: 0.85 },
  knobs: [
    choice(
      "form",
      "什么样的",
      "bark",
      [
        ["bark", "树皮绷的，缝着边"],
        ["paint", "刷漆的"],
        ["dugout", "一根木头挖出来的"],
      ],
      ["bark", "paint", "dugout"],
    ),
    choice(
      "rest",
      "怎么放着",
      "up",
      [
        ["up", "正着放"],
        ["over", "倒扣在两根木头上"],
      ],
      ["over", "up", "up"],
    ),
    roam(metres("long", "多长", 0.8, 2.4, 1.5, 0.05), [1.25, 1.7]),
    roam(metres("wide", "多宽", 0.24, 0.7, 0.4, 0.01), [0.35, 0.46]),
    roam(metres("deep", "船舷多高", 0.1, 0.36, 0.19, 0.01), [0.16, 0.23]),
    { t: "num", key: "bow", name: "船头翘多高", min: 0, max: 2, step: 0.05, at: 1, u: "倍", d: 2, roam: 0.5 },
    choice(
      "load",
      "船里装着",
      "paddle",
      [
        ["paddle", "两支桨"],
        ["camp", "铺盖卷和背筐"],
        ["fruit", "一箱果子"],
        ["none", "空着"],
      ],
      ["camp", "paddle", "paddle", "fruit"],
    ),
    ...suit(
      "paint:1:1",
      [
        ["#c9a06e", "#e6cf9f", "#cf7a5e"],
        ["#c9a06e", "#e6cf9f", "#cf7a5e"],
        ["#7fa99f", "#f3e6c8", "#e6a35c"],
        ["#cf765f", "#f6e7cb", "#7f9fae"],
        ["#6f8fb0", "#f3e9d3", "#e6b65c"],
        ["#a9b57a", "#f5ebc9", "#c9745c"],
      ],
      colour("shell", "船身", "#c9a06e"),
      colour("trim", "船沿和花纹", "#e6cf9f"),
      colour("tip", "桨叶尖", "#cf7a5e"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 2)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      form = str(v, "form"),
      over = str(v, "rest") === "over",
      hull = shape(v),
      { L, B, H } = hull,
      wood = woodInk(str(v, "wood")),
      body_ = ink(form === "dugout" ? wood.base : str(v, "shell")),
      trim = woodInk(str(v, "trim")),
      ns = [22, 14, 8][detail],
      nh = [7, 5, 3][detail],
      S = Array.from({ length: ns + 1 }, (_, k) => 0.5 - 0.5 * Math.cos((k / ns) * Math.PI)),
      one = into,
      lit = blend(body_, ink("#fff4dc"), 0.35),
      dim = blend(body_, ink("#5d4450"), 0.34),
      inner = blend(ink(wood.shade), ink(wood.base), 0.45),
      m = over ? place([0, H * 1.32 + 0.115, 0], 0, 1, Math.PI) : new T.Matrix4(),
      hold = new (into.constructor as new () => Solid)();
    /* 外壳、里壳。里壳往里缩一点，船沿盖住两层之间的缝 */
    for (const inside of [false, true])
      for (const z of [1, -1]) {
        const at = (s: number, h: number) =>
            hull.side(s, h, z, inside ? -0.012 : 0).add(vec(0, inside ? 0.012 * (1 - h) : 0, 0)),
          rows = S.map((s) =>
            Array.from({ length: nh + 1 }, (_, k) => {
              const h = k / nh,
                e = 0.02,
                p = at(s, h),
                n = at(Math.min(1, s + e), h)
                  .sub(at(Math.max(0, s - e), h))
                  .cross(at(s, Math.min(1, h + e)).sub(at(s, Math.max(0, h - e))));
              if (n.lengthSq() < 1e-14) n.set(0, -1, 0);
              n.normalize();
              if ((n.z * z < 0 && Math.abs(n.z) > 0.05) || (Math.abs(n.z) <= 0.05 && n.y > 0)) n.negate();
              if (inside) n.negate();
              const c = inside
                ? blend(inner, ink(wood.light), smooth(0.1, 1, h) * 0.5)
                : blend(blend(body_, lit, smooth(0.35, 1, h) * 0.5), dim, smooth(0.5, 0, h) * 0.5);
              return hold.put(
                {
                  p: [p.x, p.y, p.z],
                  n: [n.x, n.y, n.z],
                  ink: c,
                  skin: [h * 0.3, s * L],
                  open: inside ? 0.55 + 0.45 * h : 1,
                },
                form === "paint" && !inside ? "plaster" : "wood",
                7,
              );
            }),
          );
        for (let a = 0; a < ns; a++)
          for (let k = 0; k < nh; k++) {
            const f = [rows[a][k], rows[a + 1][k], rows[a + 1][k + 1], rows[a][k + 1]];
            if (z > 0 === inside) f.reverse();
            hold.quad(f[0], f[1], f[2], f[3]);
          }
      }
    /* 船沿：一圈浅木条；树皮的再缠上几道 */
    for (const z of [1, -1]) {
      const rail = S.map((s) => hull.side(s, 1, z, -0.004).add(vec(0, 0.006, 0)));
      timber(hold, rail, {
        wide: form === "dugout" ? 0.044 : 0.034,
        tall: 0.026,
        colours: form === "dugout" ? wood : trim,
        seed: i + z,
        bevel: plain ? 0.002 : 0.006,
      });
      if (form !== "dugout" && !plain)
        for (let k = 0; k < 13; k++) {
          const s = 0.08 + (k / 12) * 0.84,
            p = hull.side(s, 1, z, -0.004);
          if (form === "bark")
            cord(
              hold,
              [
                p.clone().add(vec(-0.006, 0.022, z * 0.014)),
                p.clone().add(vec(0.002, 0.004, z * 0.022)),
                p.clone().add(vec(0.008, -0.022, z * 0.012)),
              ],
              { r: 0.005, colour: "#8d6248", detail: 2, rows: 2 },
            );
        }
      /* 刷漆的：腰上一条色带 */
      if (form === "paint")
        for (const h of [0.8]) {
          const band = S.slice(1, -1).map((s) =>
            [h - 0.075, h + 0.075].map((q) => hull.side(s, q, z, 0.0025)),
          );
          const ids = band.map((pq) =>
            pq.map((p) =>
              hold.put(
                { p: [p.x, p.y, p.z], n: [0, 0.35, z * 0.94], ink: ink(trim.base), skin: [p.x, p.y] },
                "plaster",
                4,
              ),
            ),
          );
          for (let k = 0; k + 1 < ids.length; k++)
            if (z > 0) hold.quad(ids[k][0], ids[k + 1][0], ids[k + 1][1], ids[k][1]);
            else hold.quad(ids[k + 1][0], ids[k][0], ids[k][1], ids[k + 1][1]);
        }
    }
    /* 两头立着的船首柱 */
    if (form !== "dugout")
      for (const s of [0, 1])
        timber(
          hold,
          [0.02, 0.5, 1].map((h) =>
            hull
              .side(s, h, 1)
              .setZ(0)
              .add(vec((s - 0.5) * 0.012, h === 1 ? 0.022 : 0, 0)),
          ),
          {
            wide: 0.03,
            tall: 0.034,
            up: vec(1, 0, 0),
            colours: trim,
            seed: i + s + 5,
            bevel: plain ? 0.002 : 0.007,
          },
        );
    /* 横撑和坐板 */
    for (const [s, w] of [
      [0.27, 0.07],
      [0.5, 0.034],
      [0.73, 0.07],
    ]) {
      const a = hull.side(s, 0.86, 1, -0.012);
      timber(hold, [vec(a.x, a.y, -a.z), vec(a.x, a.y, a.z)], {
        wide: w,
        tall: 0.02,
        colours: form === "dugout" ? wood : trim,
        seed: i + Math.round(s * 9),
        bevel: plain ? 0.002 : 0.005,
      });
    }
    /* 树皮船里头一根根弯肋 */
    if (form === "bark" && !plain && !over)
      for (let k = 0; k < 8; k++) {
        const s = 0.17 + (k / 7) * 0.66;
        cord(
          hold,
          [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((h) =>
            hull
              .side(s, Math.abs(h) * 0.94, Math.sign(h) || 1, -0.016)
              .add(vec(0, 0.016 * (1 - Math.abs(h)), 0)),
          ),
          { r: 0.0075, colour: str(v, "trim"), detail: 2, rows: 7, plain: true },
        );
      }
    const load = str(v, "load");
    if (over) {
      /* 倒扣着：底下两根粗木头垫着，桨靠在边上 */
      for (const x of [-L * 0.27, L * 0.27])
        pole(one, vec(x, 0.055, -B - 0.12), vec(x + 0.02, 0.055, B + 0.12), {
          from: 0.06,
          colours: woodInk("#a57a5a"),
          seed: i + Math.round(x * 9) + 9,
          detail,
          sides: 9,
          ends: "both",
        });
      if (load !== "none") {
        const foot = vec(-0.1, 0.0, B + 0.17),
          /* 搭在船帮上，别插进船身里 */
          top = vec(-0.04, H * 0.95 + 0.115, B * 0.9 + 0.03),
          y = top.clone().sub(foot).normalize(),
          x = vec(1, 0, 0).addScaledVector(y, -y.x).normalize();
        paddle(
          one,
          new T.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(foot),
          0.62,
          str(v, "wood"),
          str(v, "tip"),
          i,
          detail,
        );
      }
    } else if (load === "paddle") {
      for (const k of [0, 1]) {
        const y = vec(k ? 1 : -1, 0.02, k ? 0.1 : 0.16).normalize(),
          x = vec(0, 0, 1).addScaledVector(y, -y.z).normalize();
        paddle(
          hold,
          new T.Matrix4()
            .makeBasis(x, y, x.clone().cross(y))
            .setPosition(vec((k ? -1 : 1) * L * 0.33, H * 0.98 + k * 0.022, (k ? -0.4 : -0.1) * B)),
          Math.min(0.72, L * 0.52),
          str(v, "wood"),
          str(v, "tip"),
          i + k,
          detail,
        );
      }
    } else if (load === "camp") {
      cushion(
        hold,
        place([-L * 0.13, H * 0.62, 0], Math.PI / 2 + 0.1),
        [B * 1.25, 0.12, 0.17],
        str(v, "tip"),
        detail,
        "#fff1dc",
      );
      for (const z of [-0.4, 0.4])
        wraps(hold, {
          m: place([-L * 0.13, H * 0.62, z * B], 0, 1, Math.PI / 2),
          r: 0.074,
          thick: 0.014,
          count: 1,
          seed: 3,
          detail: 2,
        });
      hamper(l, [L * 0.12, 0.035, 0], Math.min(0.1, B * 0.55), {
        load: "cloth",
        seed: i + 2,
        detail,
        tall: 1.4,
      });
    } else if (load === "fruit")
      crateBox(l, place([L * 0.1, 0.03, 0]), [0.22, H * 0.85, B * 1.2], {
        load: "apples",
        seed: i + 1,
        detail,
      });
    one.add(hold, m);
  },
  floats: (v) => (str(v, "rest") === "over" ? 0 : DRAFT),
  tilt: (v, i, r) =>
    str(v, "rest") === "over" ? [0, 0] : [(i % 2 ? 1 : -1) * r.of(0.05, 0.16), r.of(-0.015, 0.02)],
  feet(v) {
    const { L, B } = shape(v);
    return str(v, "rest") === "over"
      ? [-0.27, 0.27].map((t) => ({ x: t * L, z: 0, rx: 0.08, rz: B + 0.1, bare: 0.08, dark: 0.45 }))
      : [
          { x: 0, z: 0, rx: L * 0.33, rz: B * 0.72, bare: 0.09, dark: 0.55 },
          { x: -L * 0.3, z: 0, rx: L * 0.14, rz: B * 0.42, bare: 0.08, dark: 0.45 },
          { x: L * 0.3, z: 0, rx: L * 0.14, rz: B * 0.42, bare: 0.08, dark: 0.45 },
        ];
  },
  blocks(v) {
    const { L, B, H } = shape(v),
      over = str(v, "rest") === "over";
    return [-0.7, -0.35, 0, 0.35, 0.7].map((t) => ({
      t: "post" as const,
      x: (t * L) / 2,
      z: 0,
      r: B * (Math.abs(t) > 0.5 ? 0.6 : 0.95),
      top: over ? H * 1.6 : H * 0.95,
    }));
  },
});

/* ---------- 小帆船 ---------- */
/** 船身和小船是同一条，把用不着的收起来 */
const hullOf = (v: Values): Values => ({
  ...defaults(rowboat),
  form: "skiff",
  long: num(v, "long"),
  wide: num(v, "wide"),
  deep: 0.27,
  bow: 0.85,
  planks: 3,
  seats: 1,
  oars: "none",
  load: "none",
  stripe: true,
  coat: str(v, "coat"),
  paint: v.paint,
  second: v.second,
  age: "new",
  wood: v.wood,
});
const sailboat: Asset = prop({
  id: "sailboat",
  name: "小帆船",
  span: 0.8,
  habit: { give: 0.3, hz: 3, hush: 0.24, rustle: 0.8, stiff: true, boat: true },
  staging: { as: ["water", "hero"], mood: ["coast", "valley", "festival"], wide: 0.8, k: 1.1 },
  knobs: [
    choice(
      "rig",
      "什么帆",
      "pair",
      [
        ["pair", "一大一小两面"],
        ["lug", "一面斜挂的方帆"],
        ["one", "一面三角帆"],
      ],
      ["pair", "lug", "one", "one", "pair", "lug"],
    ),
    choice(
      "print",
      "帆的花样",
      "plain",
      [
        ["plain", "一色"],
        ["bands", "几道横条"],
        ["top", "帆尖一截颜色"],
        ["foot", "帆底一截颜色"],
      ],
      ["plain", "bands", "top", "foot"],
    ),
    roam(metres("long", "多长", 0.8, 2, 1.16, 0.02), [1.02, 1.34]),
    roam(metres("wide", "多宽", 0.34, 0.9, 0.54, 0.02), [0.48, 0.6]),
    roam(metres("mast", "桅杆多高", 0.6, 1.8, 1.16, 0.02), [1.0, 1.34]),
    { t: "num", key: "blow", name: "帆鼓多少", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: 0.3 },
    { t: "tog", key: "flag", name: "杆头有小旗", at: true, roam: 0.7 },
    choice(
      "coat",
      "漆刷多少",
      "whole",
      [
        ["one", "只刷上面一条"],
        ["whole", "整条船"],
        ["two", "两种颜色"],
      ],
      ["one", "whole", "two", "whole"],
    ),
    ...suit(
      "paint",
      [
        ["#7f9fc0", "#fff0da", "#fff4e0", "#dd7a66"],
        ["#7f9fc0", "#fff0da", "#fff4e0", "#dd7a66"],
        ["#dd7a66", "#fff0da", "#fff6e6", "#7f9fb4"],
        ["#7fb0a4", "#f6efdc", "#f8e2b4", "#d9805f"],
        ["#e6bb62", "#7f97ae", "#fff4e0", "#7fa99c"],
        ["#f4e6cc", "#d9806c", "#efb08c", "#fff0da"],
      ],
      colour("paint", "漆", "#7f9fc0"),
      colour("second", "第二种漆", "#fff0da"),
      colour("cloth", "帆", "#fff4e0"),
      colour("trim", "帆上的颜色和小旗", "#dd7a66"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 2)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      boat = rowboat.pieces(hullOf(v))[i].make(detail),
      L = num(v, "long"),
      M = num(v, "mast"),
      wood = woodInk(str(v, "wood")),
      cloth = ink(str(v, "cloth")),
      trim = ink(str(v, "trim")),
      dim = blend(cloth, ink("#a58a98"), 0.2),
      rig = str(v, "rig"),
      print = str(v, "print"),
      full = num(v, "blow"),
      side = i % 2 ? 1 : -1,
      x0 = L * 0.1,
      y0 = 0.06,
      top = y0 + M,
      face = vec(0, 0.2, 1),
      luck = 0.37;
    l.solid.add(boat.solid);
    l.leafy.add(boat.leafy);
    pole(into, vec(x0, y0, 0), vec(x0 - 0.02, top, 0), {
      from: 0.024,
      to: 0.017,
      colours: wood,
      seed: i + 60,
      detail,
      sides: 8,
    });
    /* 一面帆：a 是尖，b 是挨着桅杆的下角，c 是远的下角；d 有就是四角的。分几条上色，再缝成一整块 */
    const sail = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3 | undefined, bulge: number) => {
      const at = (u: number, q: number) => {
          const p0 = a.clone().lerp(b, q),
            p1 = (d ?? a).clone().lerp(c, q),
            p = p0.lerp(p1, u);
          p.z +=
            side *
            bulge *
            Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.9)) *
            Math.sin(Math.PI * Math.min(0.97, 0.05 + q * 0.88));
          return p;
        },
        cuts =
          print === "bands"
            ? [0, 0.22, 0.4, 0.6, 0.78, 1]
            : print === "top"
              ? [0, 0.34, 1]
              : print === "foot"
                ? [0, 0.72, 1]
                : [0, 1],
        from = l.leafy.pos.length / 3,
        where: [number, number][] = [],
        nu = [7, 5, 2][detail];
      cuts.slice(1).forEach((q1, k) => {
        const q0 = cuts[k],
          nv = Math.max(1, Math.round((q1 - q0) * [9, 6, 4][detail])),
          tinted =
            print === "top" ? k === 0 : print === "foot" ? k === 1 : print === "bands" ? k % 2 === 1 : false;
        for (let y = 0; y <= nv; y++)
          for (let x = 0; x <= nu; x++) where.push([x / nu, q0 + ((q1 - q0) * y) / nv]);
        flutter(l.leafy, (u, q) => at(u, q0 + (q1 - q0) * q), {
          nu,
          nv,
          colour: (u, q) => (tinted ? trim : blend(cloth, dim, 0.6 * Math.abs(u - 0.45) * q)),
          sway: 0.9,
          luck,
          face: vec(0, 0.2, side),
        });
      });
      sew(l.leafy, from, {
        at,
        free: (u, q) => smooth(0, 0.4, u) * smooth(1, 0.72, q) * smooth(0, 0.3, q),
        where: (k) => where[k - from],
        out: vec(0, 0, side),
        give: 1.2,
        hz: 1.8,
        hush: 0.14,
        belly: 0.03,
        firm: 0.5,
      });
    };
    const low = 0.36,
      S = Math.min(0.62, M * 0.5);
    if (rig === "lug") {
      /* 斜桁：一根斜木杆挑着帆的上边 */
      const a = vec(x0 - 0.03 + S * 0.24, top - 0.24, 0.012 * side),
        d = vec(x0 - S * 0.86, top + 0.06, 0.03 * side),
        b = vec(x0 + S * 0.2, low + 0.02, 0.012 * side),
        c = vec(x0 - S * 0.98, low, 0.07 * side);
      sail(a, b, c, d, full * S * 0.26);
      pole(
        into,
        a
          .clone()
          .lerp(d, -0.08)
          .add(vec(0, 0.012, 0)),
        a
          .clone()
          .lerp(d, 1.06)
          .add(vec(0, 0.012, 0)),
        { from: 0.0145, colours: wood, seed: i + 70, detail, sides: 6, ends: "both" },
      );
      pole(
        into,
        b
          .clone()
          .lerp(c, -0.06)
          .add(vec(0, -0.012, 0)),
        b
          .clone()
          .lerp(c, 1.06)
          .add(vec(0, -0.012, 0)),
        { from: 0.0135, colours: wood, seed: i + 71, detail, sides: 6, ends: "both" },
      );
    } else {
      const c = vec(x0 - S * 1.02, low + 0.03, 0.06 * side);
      sail(vec(x0 - 0.028, top - 0.07, 0), vec(x0 - 0.024, low, 0), c, undefined, full * S * 0.26);
      pole(into, vec(x0 - 0.01, low - 0.014, 0), c.clone().add(vec(-0.05, -0.014, 0.004 * side)), {
        from: 0.0145,
        to: 0.012,
        colours: wood,
        seed: i + 70,
        detail,
        sides: 6,
        ends: "both",
      });
      if (rig === "pair") {
        const bow = vec(L * 0.49, 0.36, 0);
        sail(
          vec(x0 + 0.02, top - 0.2, 0),
          vec(x0 + 0.05, low + 0.02, 0.03 * side),
          bow.clone().add(vec(-0.03, 0.03, 0)),
          undefined,
          full * S * 0.14,
        );
        cord(into, [vec(x0, top - 0.17, 0), bow], { r: 0.0045, detail });
      }
    }
    if (!plain) {
      wraps(into, {
        m: place([x0 - 0.002, low - 0.01, 0]),
        r: 0.024,
        thick: 0.015,
        count: 2,
        seed: i,
        detail,
      });
      wraps(into, {
        m: place([x0 - 0.018, top - (rig === "lug" ? 0.12 : 0.075), 0]),
        r: 0.019,
        thick: 0.014,
        count: 2,
        seed: i + 1,
        detail,
      });
      cord(into, [vec(x0 - S * 0.95, low + 0.02, 0.06 * side), vec(-L * 0.4, 0.3, 0.04 * side)], {
        r: 0.0045,
        detail,
      });
    }
    if (v.flag)
      flutter(
        l.leafy,
        (u, q) =>
          vec(x0 - 0.016 - u * 0.17, top + 0.0 - q * 0.08 * (1 - u) - u * 0.04, 0.012 * Math.sin(u * 6)),
        {
          nu: plain ? 1 : 4,
          nv: 1,
          colour: (u) => blend(trim, ink("#fff0da"), u * 0.25),
          sway: 3,
          luck: 0.8,
          face,
        },
      );
  },
  floats: () => 0.055,
  tilt: (_v, i, r) => [(i % 2 ? 1 : -1) * r.of(0.02, 0.06), r.of(-0.01, 0.02)],
  feet: (v) => {
    const L = num(v, "long"),
      B = num(v, "wide") / 2;
    return [
      { x: -L * 0.1, z: 0, rx: L * 0.37, rz: B * 0.76, bare: 0.09, dark: 0.55 },
      { x: L * 0.2, z: 0, rx: L * 0.25, rz: B * 0.5, bare: 0.09, dark: 0.5 },
      { x: -L * 0.38, z: 0, rx: L * 0.11, rz: B * 0.66, bare: 0.08, dark: 0.5 },
    ];
  },
  blocks: (v) => {
    const L = num(v, "long"),
      B = num(v, "wide") / 2;
    return [
      ...[-0.6, -0.2, 0.2, 0.55].map((t) => ({
        t: "post" as const,
        x: (t * L) / 2,
        z: 0,
        r: B * (t > 0.4 ? 0.7 : 1),
        top: 0.26,
      })),
      { t: "post" as const, x: L * 0.1, z: 0, r: 0.035, top: num(v, "mast") },
    ];
  },
});
export default [rooted(canoe), rooted(sailboat)];
