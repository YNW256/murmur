import * as T from "three";
import { blend, dice, ink, place, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { stone } from "../../engine/kit/stone";
import { num, on, str, when, type Detail, type Values } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { arch, band, drum, flat, slab, timber, vec, type XY } from "../houses/slab";
import { rockPaint, stoneInk, woodInk } from "../houses/wall";
import { lampKnobs, lampOf, paper } from "../props/lanterns";
import { rooted } from "../props/rooted";
import { turn, type Step } from "../props/turn";
import { cord, pole } from "./common";
import { berry } from "./crops";
import { besideFoot, heavy, prop, squareFeet } from "./prop";
import { body, choice, donut, fish, keg, roam, suit, toggle, woods } from "./trinkets";

/* 生火的两样：烧烤架、陶窑 */

/** 一床炭：暗红的块，缝里亮着。天黑了看得见 */
const coals = (
  into: Solid,
  at: T.Vector3,
  [a, b]: [number, number],
  seed: number,
  detail: Detail,
  glow: string,
) => {
  const r = dice(seed),
    n = detail === 2 ? 5 : 15,
    hot = ink(glow);
  for (let k = 0; k < n; k++) {
    const w = k * 2.4 + seed,
      q = Math.sqrt((k + 0.4) / n),
      s = Math.min(a, b) * r.of(0.2, 0.3) * (detail === 2 ? 1.7 : 1);
    body(
      into,
      place(
        [at.x + Math.sin(w) * q * a * 0.86, at.y + r.of(-0.004, 0.006), at.z + Math.cos(w) * q * b * 0.86],
        r() * 6,
      ),
      {
        long: s * 1.5,
        rows: 2,
        around: 5,
        line: () => [s * 0.42, s * 0.55, 0],
        ink: (m) =>
          k % 3
            ? blend(ink("#5a4a4c"), ink("#8b7a78"), smooth(0, 1, m.y) * 0.6)
            : blend(hot, ink("#a8452f"), 0.35),
      },
    );
  }
  /* 底下透上来的红光 */
  const m = detail === 2 ? 7 : 12,
    put = (x: number, z: number, c: T.Color) =>
      into.put({ p: [at.x + x, at.y - 0.004, at.z + z], n: [0, 1, 0], ink: c, skin: [x, z] }, "glow", 2),
    hub = put(0, 0, blend(hot, ink("#ffd27a"), 0.35)),
    rim = Array.from({ length: m }, (_, k) =>
      put(Math.sin((k / m) * 6.283) * a, Math.cos((k / m) * 6.283) * b, blend(hot, ink("#7a3a30"), 0.55)),
    );
  for (let k = 0; k < m; k++) into.tri(hub, rim[k], rim[(k + 1) % m]);
};
/** 烤着的吃的：一条鱼、几根玉米、几串肉 */
const food = (l: Lump, what: string, at: T.Vector3, [a, b]: [number, number], detail: Detail) => {
  const into = l.solid,
    far = detail === 2;
  if (what === "none") return;
  if (what === "skewer" || what === "mix")
    for (let k = 0; k < (what === "mix" ? 2 : 4); k++) {
      const x = at.x - a * 0.66 + ((a * 1.32) / (what === "mix" ? 4 : 3)) * k,
        L = b * 1.75;
      cord(into, [vec(x, at.y + 0.018, at.z - L * 0.55), vec(x + 0.01, at.y + 0.02, at.z + L * 0.72)], {
        r: 0.0045,
        colour: "#d9b483",
        plain: true,
        detail: 2,
      });
      for (let q = 0; q < (far ? 3 : 5); q++)
        berry(into, {
          at: [x + 0.004, at.y + 0.022, (at.z - L * 0.42 + L * 0.2 * q * (far ? 1.7 : 1)) as number],
          r: 0.021,
          colour: ["#b5654a", "#e2ab4e", "#b5654a", "#7fa85a", "#d45f4a"][(q + k) % 5],
          seed: q,
          detail: detail === 0 ? 1 : 2,
          squash: 0.9,
        });
    }
  if (what === "corn")
    for (let k = 0; k < 3; k++) {
      const x = at.x - a * 0.5 + a * 0.5 * k;
      limb(
        {
          path: [
            vec(x, at.y + 0.028, at.z - b * 0.62),
            vec(x, at.y + 0.028, at.z),
            vec(x + 0.004, at.y + 0.028, at.z + b * 0.62),
          ],
          radius: (t) => 0.027 * Math.sqrt(Math.max(0.05, 1 - (t * 1.9 - 0.8) ** 2 * 0.75)),
          around: far ? 5 : 8,
          rows: far ? 3 : 7,
          colours: { base: "#efbd4a", light: "#ffe08c", shade: "#b87a34" },
          cap: true,
          stuff: "plaster",
          seed: k,
        },
        into,
      );
      limb(
        {
          path: [vec(x, at.y + 0.026, at.z - b * 0.6), vec(x - 0.006, at.y + 0.03, at.z - b * 0.95)],
          radius: (t) => 0.018 * (1 - t * 0.5),
          around: 5,
          rows: 1,
          colours: { base: "#a9c670", light: "#d3e29a", shade: "#7f9f58" },
          cap: true,
          stuff: "plaster",
        },
        into,
      );
    }
  if (what === "fish" || what === "mix")
    for (let k = 0; k < (what === "mix" ? 1 : 2); k++)
      fish(
        into,
        place(
          [at.x + (what === "mix" ? a * 0.36 : -a * 0.34 + a * 0.68 * k), at.y + 0.022, at.z],
          Math.PI / 2 + 0.2 * (k ? 1 : -1),
          1,
          Math.PI / 2 - 0.25,
        ),
        b * 1.62,
        k ? "#c98a62" : "#8f9fa8",
        detail,
      );
};
/** 一张铁篦子 */
const grate = (into: Solid, at: T.Vector3, [a, b]: [number, number], round: boolean, detail: Detail) => {
  const n = detail === 2 ? 4 : 9,
    iron = "#8b8d92";
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) / n) * 2 - 1,
      z = round ? Math.sqrt(1 - x * x) * b : b;
    cord(into, [vec(at.x + x * a, at.y, at.z - z), vec(at.x + x * a, at.y, at.z + z)], {
      r: detail === 2 ? 0.008 : 0.0052,
      colour: iron,
      plain: true,
      detail: 2,
    });
  }
  if (round)
    donut(into, place([at.x, at.y, at.z], 0, [1, 1, b / a]), {
      R: a,
      r: 0.0085,
      bits: detail === 2 ? 8 : 18,
      around: 4,
      ink: (_q, m) => blend(ink(iron), ink("#d5d5d0"), smooth(0, 1, m.y) * 0.6),
    });
  else
    for (const z of [1, -1])
      cord(into, [vec(at.x - a, at.y, at.z + z * b), vec(at.x + a, at.y, at.z + z * b)], {
        r: 0.0085,
        colour: iron,
        plain: true,
        detail: 2,
      });
};

/* ---------- 烧烤架 ---------- */
/** 火床在哪、多大 */
const bed = (v: Values) => {
  const H = num(v, "tall"),
    W = num(v, "wide") / 2;
  return {
    at: vec(0, H, 0),
    size: (str(v, "form") === "kettle" ? [W, W] : [W * 1.25, W * 0.8]) as [number, number],
  };
};
const grill = prop({
  id: "grill",
  name: "烧烤架",
  span: 0.45,
  habit: heavy(0.5, 4.2, 0.24),
  quiet: ["power", "reach"],
  staging: { as: ["near"], mood: ["camp", "coast", "village", "festival"], wide: 0.45 },
  knobs: [
    choice(
      "form",
      "什么炉子",
      "kettle",
      [
        ["kettle", "圆肚子炭炉"],
        ["trough", "半个铁桶"],
        ["stone", "石头砌的"],
      ],
      ["kettle", "trough", "stone", "kettle", "trough", "stone"],
    ),
    choice(
      "food",
      "烤着",
      "skewer",
      [
        ["skewer", "几串肉和菜"],
        ["fish", "两条鱼"],
        ["corn", "玉米"],
        ["mix", "什么都有一点"],
        ["none", "还没放"],
      ],
      ["skewer", "fish", "corn", "mix"],
    ),
    choice(
      "lid",
      "盖子",
      "off",
      [
        ["off", "没有盖"],
        ["open", "掀在后面"],
      ],
      ["off", "open"],
    ),
    roam(metres("tall", "多高", 0.24, 0.8, 0.44, 0.01), [0.38, 0.5]),
    roam(metres("wide", "炉子多宽", 0.24, 0.7, 0.42, 0.01), [0.36, 0.5]),
    toggle("lit", "炭火烧着", true),
    choice(
      "beside",
      "旁边",
      "table",
      [
        ["none", "没有"],
        ["table", "搭一块小台板"],
        ["wood", "一小堆柴"],
      ],
      ["table", "wood", "none"],
    ),
    ...lampKnobs(0.8, 1),
    ...suit(
      "paint:2:1",
      [
        ["#d4705a", "#8f9296"],
        ["#d4705a", "#8f9296"],
        ["#6d7078", "#a9a9a6"],
        ["#6f9f9a", "#a3a5a5"],
        ["#dda54c", "#8d8a88"],
      ],
      colour("paint", "炉身", "#d4705a"),
      colour("metal", "铁架", "#8f9296"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 1)),
  ],
  *build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 17 + 7),
      plain = detail === 2,
      { at, size } = bed(v),
      [a, b] = size,
      H = num(v, "tall"),
      form = str(v, "form"),
      c = ink(str(v, "paint")),
      lit = blend(c, ink("#fff3e2"), 0.38),
      dim = blend(c, ink("#4a3f55"), 0.32),
      iron = str(v, "metal"),
      wood = woodInk(str(v, "wood")),
      tone = (n: T.Vector3) => blend(blend(c, lit, smooth(0, 1, n.y) * 0.8), dim, smooth(0.1, -1, n.y) * 0.6),
      leg = (p: T.Vector3, q: T.Vector3) =>
        cord(into, [p, q], { r: 0.0135, colour: iron, detail: detail === 0 ? 1 : 2, plain: true });
    if (form === "kettle") {
      turn(
        {
          steps: [
            { r: 0.03, y: H - a * 0.92, edge: 0 },
            { r: a * 0.55, y: H - a * 0.8, edge: 0 },
            { r: a * 0.88, y: H - a * 0.48, edge: 0 },
            { r: a * 1.02, y: H - 0.03, edge: 0.003 },
            { r: a * 1.05, y: H, edge: 0.003 },
            { r: a * 0.96, y: H },
            { r: a * 0.9, y: H - 0.055, tag: "in", edge: 0 },
          ],
          sides: plain ? 9 : 18,
          rib: 0,
          wobble: 0.003,
          face: (n, _p, _l, tag) => (tag === "in" ? ink("#4f4546") : tone(n)),
          edge: () => lit,
          stuff: "plaster",
          round: 0.95,
          seed: i,
          detail,
        },
        into,
      );
      for (let k = 0; k < 3; k++) {
        const w = (k / 3) * 6.283 + 0.5;
        leg(
          vec(Math.sin(w) * a * 0.62, H - a * 0.68, Math.cos(w) * a * 0.62),
          vec(Math.sin(w) * a * 1.02, -0.04, Math.cos(w) * a * 1.02),
        );
      }
      /* 两只轮子，一只接灰的小盘 */
      if (!plain) {
        donut(into, place([0, H * 0.26, 0]), {
          R: a * 0.8,
          r: 0.007,
          bits: 14,
          around: 4,
          ink: () => ink(iron),
        });
        turn(
          {
            steps: [
              { r: 0.001, y: H - a * 1.22, edge: 0 },
              { r: a * 0.3, y: H - a * 1.18 },
              { r: a * 0.34, y: H - a * 1.12 },
              { r: 0.001, y: H - a * 1.15, edge: 0 },
            ],
            sides: 10,
            rib: 0,
            face: () => ink(iron),
            edge: () => ink("#cfcfca"),
            stuff: "plaster",
            round: 0.7,
            seed: 2,
            detail,
          },
          into,
        );
      }
    } else if (form === "trough") {
      /* 半个铁桶躺着：一道弯的外壳，两头封口 */
      const n = plain ? 5 : 11,
        R = b,
        y0 = H,
        ring = (x: number, k: number, q = 1) =>
          vec(x, y0 - Math.sin((k / n) * Math.PI) * R * 0.95 * q, -Math.cos((k / n) * Math.PI) * R * q);
      for (const inside of [false, true])
        for (let k = 0; k < n; k++) {
          const q = inside ? 0.94 : 1,
            pts = [ring(-a, k, q), ring(a, k, q), ring(a, k + 1, q), ring(-a, k + 1, q)],
            ids = pts.map((p) => {
              const m = vec(0, p.y - y0, p.z)
                .normalize()
                .multiplyScalar(inside ? -1 : 1);
              return into.put(
                {
                  p: [p.x, p.y, p.z],
                  n: [m.x, m.y, m.z],
                  ink: inside ? ink("#4f4546") : tone(m),
                  skin: [p.x, k * 0.05],
                  open: inside ? 0.7 : 1,
                },
                "plaster",
                4,
              );
            });
          if (inside) into.quad(ids[3], ids[2], ids[1], ids[0]);
          else into.quad(ids[0], ids[1], ids[2], ids[3]);
        }
      for (const s of [1, -1]) {
        const rim: XY[] = Array.from({ length: n + 1 }, (_, k) => {
          const p = ring(0, k);
          return [-p.z * s, p.y];
        });
        slab(
          into,
          (x, y) => ({
            o: vec(s * (a - 0.004), y, -x * s),
            X: vec(0, 0, -s),
            Y: vec(0, 1, 0),
            N: vec(s, 0, 0),
          }),
          {
            stuff: "plaster",
            face: c,
            edge: lit,
            side: lit,
            rim: s > 0 ? rim : [...rim],
            thick: 0.014,
            bevel: plain ? 0 : 0.004,
            back: true,
            seed: 3,
          },
        );
        for (const z of [1, -1])
          leg(vec(s * a * 0.8, H - R * 0.55, z * R * 0.75), vec(s * a * 0.96, -0.04, z * R * 1.05));
        cord(into, [vec(s * a * 0.93, H * 0.3, -R), vec(s * a * 0.93, H * 0.3, R)], {
          r: 0.009,
          colour: iron,
          plain: true,
          detail: 2,
        });
        cord(
          into,
          [
            vec(s * (a + 0.012), H - 0.05, -0.06),
            vec(s * (a + 0.06), H - 0.045, 0),
            vec(s * (a + 0.012), H - 0.05, 0.06),
          ],
          { r: 0.009, colour: "#c79a63", detail: 2, rows: 6, plain: true },
        );
      }
      donut(into, place([0, H + 0.002, 0], 0, [a / R, 1, 1]), {
        R,
        r: 0.0075,
        bits: 4,
        around: 3,
        ink: () => lit,
      });
    } else {
      /* 石头砌的台子：三面石墙，前面留个添柴的口 */
      const rows = Math.max(2, Math.round(H / 0.13)),
        T_ = 0.085,
        X = a + 0.055,
        Z = b + 0.05;
      for (let k = 0; k < rows; k++) {
        const h = (H + 0.05) / rows,
          y = -0.05 + h * k,
          put = (x: number, z: number, w: number, d: number, yaw: number, s: number) =>
            into.add(
              stone({
                size: [w * r.of(0.96, 1.04), h * 1.1, d * r.of(0.95, 1.06)],
                cuts: plain ? 6 : 9,
                uneven: 0.2,
                seed: i * 50 + k * 9 + s,
                sunk: 0.44,
                flatTop: 0.44,
              }),
              place([x, y, z], yaw + r.of(-0.04, 0.04)),
            );
        for (const s of [1, -1]) {
          put(s * X, (k % 2 ? 1 : -1) * Z * 0.5, Z * 0.52, T_ * 0.62, Math.PI / 2, s + 2);
          put(s * X, (k % 2 ? -1 : 1) * Z * 0.52, Z * 0.48, T_ * 0.62, Math.PI / 2, s + 5);
        }
        const m = 3;
        for (let q = 0; q < m; q++)
          put(((q + 0.5) / m - 0.5) * 2 * X * 0.95, -Z, (X / m) * 1.02, T_ * 0.6, 0, q + 12);
        /* 前面只有上头一层过梁 */
        if (k === rows - 1) put(0, Z, X * 0.98, T_ * 0.56, 0, 20);
      }
      const dark = ink("#51423f"),
        tray = [
          [-X, -Z],
          [-X, Z],
          [X, Z],
          [X, -Z],
        ].map(([x, z]) =>
          into.put(
            { p: [x * 0.97, H - 0.05, z * 0.97], n: [0, 1, 0], ink: dark, skin: [x, z], open: 0.7 },
            "plaster",
            3,
          ),
        );
      /* 炭底下的一层灰 */
      into.quad(tray[0], tray[1], tray[2], tray[3]);
      slab(into, flat([0, 0, Z * 0.35], 0), {
        stuff: "plaster",
        face: dark,
        rim: [
          [-X * 0.9, 0],
          [X * 0.9, 0],
          [X * 0.9, H * 0.72],
          [-X * 0.9, H * 0.72],
        ],
        thick: 0.001,
        bevel: 0,
        thin: true,
        open: () => 0.4,
      });
      if (!plain)
        for (let k = 0; k < 3; k++)
          pole(
            into,
            vec(-X * 0.5 + k * X * 0.4, 0.035 + (k === 1 ? 0.05 : 0), Z * 0.2),
            vec(-X * 0.4 + k * X * 0.4, 0.035 + (k === 1 ? 0.05 : 0), Z * 1.22),
            { from: 0.026, colours: woodInk("#a97c5c"), seed: k, detail: 1, sides: 7, ends: "both" },
          );
    }
    yield;
    const firebed = at
      .clone()
      .add(vec(0, form === "kettle" ? -0.052 : form === "trough" ? -0.045 : -0.035, 0));
    if (on(v, "lit")) coals(into, firebed, [a * 0.88, b * 0.86], i + 2, detail, paper(v).rim);
    else {
      const m = 9;
      for (let k = 0; k < m; k++)
        berry(into, {
          at: [
            firebed.x + Math.sin(k * 2.4) * a * 0.7 * Math.sqrt(k / m),
            firebed.y,
            firebed.z + Math.cos(k * 2.4) * b * 0.7 * Math.sqrt(k / m),
          ],
          r: a * 0.16,
          colour: "#5a5254",
          seed: k,
          detail: 2,
          squash: 0.7,
        });
    }
    grate(
      into,
      at.clone().add(vec(0, 0.012, 0)),
      [a * (form === "stone" ? 1.05 : 0.98), b * (form === "stone" ? 1.05 : 0.98)],
      form === "kettle",
      detail,
    );
    food(l, str(v, "food"), at.clone().add(vec(0, 0.012, 0)), [a, b], detail);
    if (str(v, "lid") === "open" && form !== "stone") {
      /* 掀开的盖子：立在后头 */
      const one: Step[] = [
          { r: a * 1.05, y: 0, edge: 0.003 },
          { r: a * 1.0, y: a * 0.24, edge: 0 },
          { r: a * 0.72, y: a * 0.52, edge: 0 },
          { r: a * 0.3, y: a * 0.67, edge: 0 },
          { r: 0.001, y: a * 0.7, edge: 0 },
        ],
        m = place(
          [0, H + (form === "kettle" ? a * 0.98 : b * 0.9), -b * 1.12],
          0,
          form === "kettle" ? 1 : [1, 1, 0.78],
          Math.PI / 2 - 0.28 + Math.PI,
        ),
        lid = l.solid;
      const hold = new (lid.constructor as new () => Solid)();
      turn(
        {
          steps: one,
          sides: plain ? 9 : 16,
          rib: 0,
          wobble: 0.003,
          face: (n) => tone(n.clone().applyMatrix4(new T.Matrix4().extractRotation(m))),
          edge: () => lit,
          stuff: "plaster",
          round: 0.95,
          seed: i,
          detail,
        },
        hold,
      );
      /* 里面一层黑 */
      turn(
        {
          steps: one
            .slice()
            .reverse()
            .map((q) => ({ ...q, r: q.r * 0.94, y: q.y * 0.92 })),
          sides: plain ? 9 : 16,
          rib: 0,
          wobble: 0,
          face: () => ink("#5a4e50"),
          edge: () => ink("#5a4e50"),
          open: () => 0.75,
          stuff: "plaster",
          round: 0.9,
          seed: i,
          detail: 2,
        },
        hold,
      );
      cord(hold, [vec(-a * 0.2, a * 0.7, 0), vec(0, a * 0.86, 0), vec(a * 0.2, a * 0.7, 0)], {
        r: 0.0105,
        colour: "#c79a63",
        plain: true,
        detail: 2,
        rows: 6,
      });
      lid.add(hold, m);
    }
    yield;
    const beside = str(v, "beside"),
      side = i % 2 ? 1 : -1;
    if (beside === "table") {
      const x = side * (a + 0.2),
        y = H - 0.035;
      for (let k = 0; k < (plain ? 1 : 3); k++) {
        const w = (b * 1.5) / (plain ? 1 : 3);
        timber(
          into,
          [vec(x - 0.13, y, -b * 0.75 + w * (k + 0.5)), vec(x + 0.13, y, -b * 0.75 + w * (k + 0.5))],
          { wide: w * 0.93, tall: 0.024, colours: wood, seed: i + k, bevel: plain ? 0.002 : 0.005 },
        );
      }
      for (const z of [1, -1])
        timber(into, [vec(x + side * 0.1, -0.04, z * b * 0.6), vec(x + side * 0.1, y, z * b * 0.6)], {
          wide: 0.028,
          tall: 0.028,
          colours: wood,
          seed: i + z + 5,
          bevel: 0.004,
        });
      /* 台板上两只瓶子 */
      for (const [dx, dz, q] of [
        [-0.05, 0.02, "#d4604c"],
        [0.02, -0.04, "#e6b24e"],
      ] as const)
        turn(
          {
            steps: [
              { r: 0.019, y: y + 0.012 },
              { r: 0.021, y: y + 0.06, edge: 0 },
              { r: 0.009, y: y + 0.085 },
              { r: 0.009, y: y + 0.108 },
              { r: 0.001, y: y + 0.11, edge: 0 },
            ],
            sides: plain ? 5 : 8,
            rib: 0,
            bend: (p) => p.add(vec(x + dx, 0, dz)),
            face: (n) => blend(ink(q), ink("#fff4e2"), smooth(0, 1, n.y) * 0.5),
            edge: () => ink("#fff0dc"),
            stuff: "plaster",
            round: 0.9,
            seed: 3,
            detail,
          },
          into,
        );
    } else if (beside === "wood")
      for (const [x, y, z, yaw] of [
        [0, 0.035, 0, 0.15],
        [0, 0.035, 0.085, -0.1],
        [0.01, 0.098, 0.045, 0.3],
      ])
        pole(
          into,
          vec(side * (a + 0.24) + x - 0.15 * Math.cos(yaw), y, z - 0.15 * Math.sin(yaw)),
          vec(side * (a + 0.24) + x + 0.15 * Math.cos(yaw), y, z + 0.15 * Math.sin(yaw)),
          {
            from: 0.036,
            colours: woodInk("#a97c5c"),
            seed: i + Math.round(y * 99 + z * 9),
            detail: detail === 0 ? 1 : 2,
            sides: 8,
            ends: "both",
          },
        );
  },
  lamps: (v) => {
    if (!on(v, "lit")) return [];
    const { at } = bed(v);
    return [{ ...lampOf(v, 0, at.y + 0.03, 0, 1), flame: true }];
  },
  vents: (v) => (on(v, "lit") ? [{ x: 0, y: bed(v).at.y + 0.05, z: 0, r: 0.05 }] : []),
  feet: (v, i) => {
    const {
        size: [a, b],
      } = bed(v),
      side = i % 2 ? 1 : -1;
    return [
      ...(str(v, "form") === "stone"
        ? squareFeet(a + 0.12, b + 0.11)
        : [{ x: 0, z: 0, rx: a * 1.05, rz: b * 1.1, bare: 0.07, trim: 0.5, clear: 0.6, dark: 0.4 }]),
      ...(str(v, "beside") === "wood" ? [besideFoot(side * (a + 0.24), 0.045, 0.17, 0.09)] : []),
    ];
  },
  blocks: (v) => {
    const {
      size: [a],
      at,
    } = bed(v);
    return [{ t: "post", x: 0, z: 0, r: a * 1.05, top: at.y }];
  },
});

/* ---------- 陶窑 ---------- */
const kiln = prop({
  id: "kiln",
  name: "陶窑",
  span: 0.7,
  quiet: ["power", "reach"],
  staging: { as: ["hero", "near"], mood: ["village", "farm", "east", "town"], wide: 0.75 },
  knobs: [
    choice(
      "form",
      "什么窑",
      "dome",
      [
        ["dome", "圆圆的馒头窑"],
        ["bottle", "细脖子瓶窑"],
        ["long", "趴着的长窑"],
      ],
      ["dome", "bottle", "long", "long", "dome", "bottle"],
    ),
    choice(
      "skin",
      "外面",
      "brick",
      [
        ["brick", "露着砖"],
        ["mud", "抹了一层泥"],
      ],
      ["brick", "mud", "mud", "brick"],
    ),
    roam(metres("wide", "多大", 0.6, 1.6, 0.96, 0.02), [0.86, 1.1]),
    roam(metres("tall", "多高", 0.5, 1.5, 0.82, 0.02), [0.72, 0.94]),
    toggle("lit", "窑火烧着", true),
    roam(count("wares", "几件陶器", 0, 8, 4), [2, 6]),
    choice(
      "beside",
      "旁边码着",
      "wood",
      [
        ["wood", "一垛柴"],
        ["keg", "一桶泥料"],
        ["none", "没有"],
      ],
      ["wood", "wood", "keg"],
    ),
    ...lampKnobs(1, 1.2),
    roam(colour("brick", "砖", "#cf8d6c"), ["#cf8d6c", "#c27a5c", "#d9a784", "#b98a74", "#cf8d6c"]),
    when("skin", ["mud"], roam(colour("daub", "泥", "#dfc19a"), ["#dfc19a", "#ecdcc0", "#cfa883"])),
    ...suit(
      "ware:2:1",
      [
        ["#c9805c", "#7fa9a2"],
        ["#c9805c", "#e6d8bd"],
        ["#d9a066", "#6f93ae"],
        ["#b9705a", "#e2b965"],
      ],
      colour("ware", "陶器", "#c9805c"),
      colour("glaze", "釉", "#7fa9a2"),
    ),
  ],
  *build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 71 + 5),
      plain = detail === 2,
      form = str(v, "form"),
      brick = str(v, "skin") === "brick",
      R = num(v, "wide") / 2,
      H = num(v, "tall"),
      clay = stoneInk(str(v, "brick")),
      mud = ink(str(v, "daub")),
      coat = brick ? blend(ink(clay.shade), ink("#e6cdb4"), 0.3) : mud,
      /* 走到多高时的半径 */
      line = (t: number) => {
        if (form === "bottle") {
          const s = smooth(0.12, 0.9, t);
          return R * (0.86 + 0.06 * Math.sin(t * 5) - 0.62 * s);
        }
        return R * Math.sqrt(Math.max(0, 1 - (t * 0.965) ** 2.3)) * (1 - 0.03 * t);
      },
      top = form === "bottle" ? H * 1.32 : H * 0.94,
      stretch: [number, number, number] = form === "long" ? [0.86, 0.72, 1.45] : [1, 1, 1],
      n = plain ? 10 : 20,
      rows = plain ? 5 : 11,
      hold = new (into.constructor as new () => Solid)(),
      lit = blend(coat, ink("#fff3de"), 0.35),
      dim = blend(coat, ink("#6b4a50"), 0.3);
    /* 窑身：一层灰浆或者泥 */
    const steps: Step[] = Array.from({ length: rows + 1 }, (_, k) => ({
      r: Math.max(0.001, line(k / rows)),
      y: (k / rows) * top - (k ? 0 : 0.06),
      edge: 0,
    }));
    /* 烟囱不在正中的，顶上要封死 */
    if (form !== "bottle") steps.push({ r: 0.001, y: top * 1.012, edge: 0 });
    turn(
      {
        steps,
        sides: n,
        rib: 0,
        wobble: brick ? 0.006 : 0.018,
        face: (m, p) =>
          blend(
            blend(coat, lit, smooth(0, 1, m.y) * 0.6),
            dim,
            smooth(0.14, 0, p.y) * 0.4 + 0.18 * smooth(0.7, 1, p.y / top),
          ),
        edge: () => coat,
        open: (p) => 0.72 + 0.28 * smooth(0, 0.12, p.y),
        stuff: "plaster",
        round: 0.95,
        seed: i,
        detail,
      },
      hold,
    );
    yield;
    /* 砖：一圈圈贴上去，抹了泥的只在掉皮的地方露几块 */
    if (!plain) {
      const each = 0.082,
        courses = Math.floor((top * 0.94) / each);
      for (let k = 0; k < courses; k++) {
        const y0 = each * k,
          y1 = y0 + each,
          rad = (y: number) => line(Math.max(0, y / top)),
          mid = rad((y0 + y1) / 2);
        if (mid < 0.09) break;
        const m = Math.max(5, Math.round((6.283 * mid) / 0.165));
        for (let j = 0; j < m; j++) {
          if (!brick && r() > 0.13) continue;
          const w = (6.283 * mid) / m,
            x = w * (j + (k % 2) * 0.5 + r.of(-0.03, 0.03)),
            c = rockPaint(clay, r());
          /* 门口那里空着 */
          const a = ((x / mid + 3.1416) % 6.283) - 3.1416;
          if (Math.abs(a) * mid < 0.17 * (form === "long" ? 1.1 : 1) && y0 < 0.3) continue;
          slab(hold, drum(rad, 0, mid), {
            ...c,
            stuff: "plaster",
            rim: [
              [x + 0.004, y0 + 0.004],
              [x + w - 0.004, y0 + 0.004],
              [x + w - 0.004, y1 - 0.004],
              [x + 0.004, y1 - 0.004],
            ],
            from: brick ? -0.004 : -0.012,
            thick: brick ? 0.02 + r() * 0.008 : 0.019,
            bevel: 0.005,
            seed: k * 30 + j,
          });
        }
      }
    }
    into.add(hold, place([0, 0, 0], 0, stretch));
    yield;
    /* 窑门：一圈拱砖，里头亮着火 */
    const [sx, , sz] = stretch,
      dz = line(0.12) * sz,
      wrap = flat([0, 0, dz - 0.02], 0),
      dw = 0.25,
      dh = 0.27,
      hole = arch(dw, dh, plain ? 5 : 9),
      hot = on(v, "lit"),
      glow = paper(v);
    slab(into, wrap, {
      stuff: "plaster",
      face: blend(ink(clay.base), ink("#7a4f45"), 0.35),
      rim: arch(dw + 0.15, dh + 0.075, plain ? 5 : 9),
      thick: 0.055,
      bevel: plain ? 0 : 0.01,
      seed: 4,
    });
    slab(into, wrap, {
      stuff: hot ? "glow" : "plaster",
      face: hot ? blend(ink(glow.rim), ink("#8a3b2c"), 0.25) : ink("#4a3937"),
      rim: hole,
      from: 0.056,
      thick: 0.001,
      bevel: 0,
      thin: true,
    });
    if (hot && !plain)
      slab(into, wrap, {
        stuff: "glow",
        face: ink(glow.mid),
        rim: arch(dw * 0.62, dh * 0.58, 7),
        from: 0.058,
        thick: 0.001,
        bevel: 0,
        thin: true,
      });
    if (plain)
      band(into, wrap, [...hole.slice(1), hole[0]], {
        ...rockPaint(clay, 0.5),
        stuff: "plaster",
        wide: 0.05,
        thick: 0.03,
        from: 0.05,
        bevel: 0,
      });
    else {
      const m = 9;
      for (let k = 0; k < m; k++) {
        const a0 = (k / m) * Math.PI,
          a1 = ((k + 1) / m) * Math.PI,
          c0 = dh - dw / 2,
          P = (a: number, q: number): XY => [Math.cos(a) * q, c0 + Math.sin(a) * q];
        slab(into, wrap, {
          ...rockPaint(clay, r(), 0.15),
          stuff: "plaster",
          rim: [
            P(a0 + 0.02, dw / 2),
            P(a0 + 0.02, dw / 2 + 0.072),
            P(a1 - 0.02, dw / 2 + 0.072),
            P(a1 - 0.02, dw / 2),
          ],
          from: 0.05,
          thick: 0.026 + r() * 0.006,
          bevel: 0.005,
          seed: k,
        });
      }
      for (const s of [1, -1])
        for (const y of [0.0, 0.074])
          slab(into, wrap, {
            ...rockPaint(clay, r(), 0.1),
            stuff: "plaster",
            rim: [
              [s * (dw / 2 + 0.036) - 0.036, y + 0.002],
              [s * (dw / 2 + 0.036) + 0.036, y + 0.002],
              [s * (dw / 2 + 0.036) + 0.036, y + 0.07],
              [s * (dw / 2 + 0.036) - 0.036, y + 0.07],
            ],
            from: 0.05,
            thick: 0.027,
            bevel: 0.005,
            seed: y * 99,
          });
    }
    /* 烟囱 */
    const stack = chimneyAt(v);
    if (form === "bottle")
      donut(into, place([0, top - 0.012, 0]), {
        R: line(1) + 0.008,
        r: 0.026,
        bits: plain ? 8 : 15,
        around: plain ? 4 : 6,
        ink: (_q, m) => blend(ink(clay.base), ink(clay.light), smooth(-0.2, 1, m.y)),
      });
    else {
      const q = form === "long" ? 0.1 : 0.085;
      turn(
        {
          steps: [
            { r: q * 1.15, y: stack.y - (form === "long" ? 0.52 : 0.26) },
            { r: q, y: stack.y - 0.05, edge: 0.004 },
            { r: q * 1.28, y: stack.y - 0.045, edge: 0.004 },
            { r: q * 1.25, y: stack.y, edge: 0.004 },
            { r: q * 0.8, y: stack.y },
            { r: q * 0.76, y: stack.y - 0.05, tag: "in", edge: 0 },
            { r: 0.001, y: stack.y - 0.05, tag: "in", edge: 0 },
          ],
          sides: plain ? 6 : 10,
          rib: 0,
          wobble: 0.012,
          bend: (p) => p.add(vec(stack.x, 0, stack.z)),
          face: (m, _p, luck, tag) =>
            tag === "in"
              ? ink("#4a3937")
              : blend(
                  blend(ink(clay.base), ink(clay.light), smooth(-0.2, 1, m.y) * 0.8 + luck * 0.2),
                  ink(clay.shade),
                  0.1,
                ),
          edge: () => ink(clay.edge),
          stuff: "plaster",
          round: 0.6,
          seed: i + 5,
          detail,
        },
        into,
      );
    }
    yield;
    /* 烧好的、等着进窑的陶器 */
    const wares = num(v, "wares"),
      [w1, g1] = [ink(str(v, "ware")), ink(str(v, "glaze"))],
      side = i % 2 ? 1 : -1;
    for (let k = 0; k < wares; k++) {
      const a = side * (0.62 + k * 0.3),
        far = 0.2 + 0.03 * (k % 2),
        x = Math.sin(a) * (R * sx + far),
        z = Math.cos(a) * (R * sz + far * 0.6),
        s = 0.82 + 0.4 * r(),
        shape: Step[] = [
          [
            { r: 0.036, y: 0 },
            { r: 0.066, y: 0.055, edge: 0 },
            { r: 0.062, y: 0.1, edge: 0, tag: "g" },
            { r: 0.03, y: 0.135, tag: "g" },
            { r: 0.04, y: 0.155, tag: "g" },
            { r: 0.026, y: 0.153, tag: "in", edge: 0 },
            { r: 0.001, y: 0.12, tag: "in", edge: 0 },
          ],
          [
            { r: 0.035, y: 0 },
            { r: 0.076, y: 0.052, tag: "g", edge: 0 },
            { r: 0.082, y: 0.066, tag: "g" },
            { r: 0.07, y: 0.066, tag: "in" },
            { r: 0.001, y: 0.03, tag: "in", edge: 0 },
          ],
          [
            { r: 0.04, y: 0 },
            { r: 0.046, y: 0.07, edge: 0, tag: "g" },
            { r: 0.04, y: 0.13, edge: 0, tag: "g" },
            { r: 0.022, y: 0.165, tag: "g" },
            { r: 0.028, y: 0.2, tag: "g" },
            { r: 0.018, y: 0.198, tag: "in", edge: 0 },
            { r: 0.001, y: 0.16, tag: "in", edge: 0 },
          ],
        ][(k + i) % 3].map((q) => ({ ...q, r: q.r * s, y: q.y * s }));
      turn(
        {
          steps: shape,
          sides: plain ? 6 : 12,
          rib: 0,
          wobble: 0.01,
          bend: (p) => p.add(vec(x, 0, z)),
          face: (m, _p, _l, tag) =>
            tag === "in"
              ? ink("#6b4a42")
              : blend(
                  blend(tag === "g" && k % 3 ? g1 : w1, ink("#fff1dc"), smooth(0, 1, m.y) * 0.4),
                  ink("#5d4150"),
                  smooth(0, -1, m.y) * 0.25,
                ),
          edge: () => blend(k % 3 ? g1 : w1, ink("#fff6e6"), 0.5),
          stuff: "plaster",
          round: 0.9,
          seed: k,
          detail,
        },
        into,
      );
    }
    const beside = str(v, "beside"),
      bx = -side * (R * sx + 0.26);
    if (beside === "wood") {
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 4 - row; k++) {
          const z = 0.1 + (k - (3 - row) / 2) * 0.092,
            y = 0.042 + row * 0.077;
          pole(into, vec(bx - 0.15 + r.of(-0.02, 0.02), y, z), vec(bx + 0.15 + r.of(-0.02, 0.02), y, z), {
            from: 0.045,
            to: 0.042,
            colours: woodInk("#a97c5c"),
            seed: row * 9 + k,
            detail: detail === 0 ? 1 : 2,
            sides: 8,
            ends: "both",
          });
        }
    } else if (beside === "keg") keg(into, place([bx + side * 0.05, 0, 0.12]), 0.1, "#a9764f", i, detail);
  },
  lamps: (v) =>
    on(v, "lit")
      ? [
          {
            ...lampOf(v, 0, 0.13, (num(v, "wide") / 2) * (str(v, "form") === "long" ? 1.45 : 1) + 0.1, 1),
            flame: true,
            face: 0,
          },
        ]
      : [],
  vents: (v) => {
    const p = chimneyAt(v);
    return on(v, "lit") ? [{ x: p.x, y: p.y, z: p.z, r: 0.07 }] : [];
  },
  feet: (v, i) => {
    const R = num(v, "wide") / 2,
      long = str(v, "form") === "long",
      [sx, sz] = long ? [0.86, 1.45] : [1, 1],
      side = i % 2 ? 1 : -1,
      last = Math.max(0, num(v, "wares") - 1);
    return [
      { x: 0, z: 0, rx: R * sx, rz: R * sz, bare: 0.13, dark: 0.6 },
      { x: 0, z: R * sz + 0.14, rx: 0.2, rz: 0.12, bare: 0.1, dark: 0.25 },
      /* 陶器绕着窑摆，隔两件让出一块 */
      ...(num(v, "wares")
        ? Array.from({ length: Math.floor(last / 2) + 1 }, (_, k) => {
            const a = side * (0.62 + Math.min(last, k * 2 + 0.5) * 0.3);
            return besideFoot(Math.sin(a) * (R * sx + 0.2), Math.cos(a) * (R * sz + 0.13), 0.14, 0.11);
          })
        : []),
      ...(str(v, "beside") === "none" ? [] : [besideFoot(-side * (R * sx + 0.25), 0.1, 0.16, 0.18)]),
    ];
  },
  blocks: (v) => {
    const R = num(v, "wide") / 2,
      H = num(v, "tall"),
      long = str(v, "form") === "long";
    return long
      ? [-0.7, 0, 0.7].map((t) => ({ t: "post" as const, x: 0, z: t * R, r: R * 0.82, top: H * 0.6 }))
      : [{ t: "post", x: 0, z: 0, r: R, top: H * 0.7 }];
  },
});
/** 烟从哪冒出来 */
const chimneyAt = (v: Values) => {
  const R = num(v, "wide") / 2,
    H = num(v, "tall"),
    form = str(v, "form");
  return form === "bottle"
    ? vec(0, H * 1.32, 0)
    : form === "long"
      ? vec(0, H * 0.72 + 0.32, -R * 1.18)
      : vec(0, H * 0.94 + 0.17, -0.02);
};
export default [rooted(grill, { at: 0.9 }), rooted(kiln, { at: 1 })];
