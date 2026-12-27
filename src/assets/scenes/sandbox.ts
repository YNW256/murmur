import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, STUFF, type Lump } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { slab, timber, vec, wooden, type XY } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { turn, type Step } from "../props/turn";
import { cord, pole } from "./common";
import { besideFoot, prop, squareHem } from "./prop";
import { bird, body, choice, fin, pail, roam, SPARROW, suit, woods } from "./trinkets";
import { flutter } from "./cloth";

/* 玩沙子的两样：沙坑、沙堡 */

/** 沙子的几种颜色 */
const SANDS = ["#ecd2a0", "#ecd2a0", "#e6c08c", "#f1dfba", "#dcb98f"];
/** 一座沙塔：湿沙倒扣出来的，上窄下宽，顶上一圈城齿。底坐在 at 上 */
const tower = (
  into: Solid,
  at: T.Vector3,
  o: { r: number; tall: number; top: "teeth" | "cone" | "flat"; sand: string; seed: number; detail: Detail },
) => {
  const c = ink(o.sand),
    lit = blend(c, ink("#fff8e2"), 0.45),
    dim = blend(c, ink("#a9795c"), 0.4),
    { detail } = o,
    r = dice(o.seed),
    R = o.r,
    H = o.tall,
    steps: Step[] = [
      { r: R * 1.22, y: -0.03 },
      { r: R * 1.08, y: H * 0.09, edge: 0.004 },
      { r: R * 1.0, y: H * 0.14 },
      { r: R * 0.84, y: H * 0.8 },
      { r: R * 0.97, y: H * 0.86, edge: 0.004 },
      { r: R * 0.95, y: H, edge: 0.004 },
      ...(o.top === "cone"
        ? [
            { r: R * 0.98, y: H * 1.02 },
            { r: R * 0.42, y: H + R * 0.95, edge: 0 },
            { r: 0.001, y: H + R * 1.55, edge: 0 },
          ]
        : [{ r: 0.001, y: H * 1.004, edge: 0, rib: 0 }]),
    ],
    paint = (n: T.Vector3, p: T.Vector3, luck: number) =>
      blend(
        blend(c, lit, smooth(0, 1, n.y) * 0.8),
        dim,
        smooth(H * 0.25, 0, p.y - at.y) * 0.35 + smooth(0, -1, n.y) * 0.3,
      ).multiplyScalar(0.97 + luck * 0.05);
  turn(
    {
      steps,
      sides: [12, 9, 7][detail],
      rib: 0,
      wobble: 0.022,
      bend: (p) => p.add(at),
      face: paint,
      edge: () => blend(lit, c, 0.2),
      open: (p) => 0.72 + 0.28 * smooth(0, 0.07, p.y),
      stuff: "plaster",
      round: 0.8,
      seed: o.seed,
      detail: detail ? 2 : 0,
    },
    into,
  );
  /* 城齿：一颗颗小方墩 */
  if (o.top === "teeth" && detail < 2) {
    const n = 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + r() * 0.3,
        s = R * 0.34;
      turn(
        {
          steps: [
            { r: s * 0.95, y: 0 },
            { r: s * 0.82, y: s * 1.1 },
            { r: 0.001, y: s * 1.14, edge: 0 },
          ],
          sides: 5,
          rib: 0,
          wobble: 0.05,
          bend: (p) =>
            p.add(vec(at.x + Math.sin(a) * R * 0.72, at.y + H - 0.002, at.z + Math.cos(a) * R * 0.72)),
          face: paint,
          edge: () => lit,
          stuff: "plaster",
          round: 0.6,
          seed: o.seed + k,
          detail: 1,
        },
        into,
      );
    }
  }
};
/** 一把小铲子，斜插在沙里 */
const spade = (l: Lump, m: T.Matrix4, k: number, colour_: string) => {
  const c = ink(colour_),
    one = l.solid,
    p = (x: number, y: number, z = 0) => vec(x * k, y * k, z * k);
  fin(
    one,
    m,
    [p(-0.3, 0.1), p(0, -0.35), p(0.3, 0.1), p(0.26, 0.55), p(-0.26, 0.55)],
    c,
    blend(c, ink("#6b4a58"), 0.2),
  );
  const q = [p(0, 0.5), p(0, 1.5)].map((e) => e.applyMatrix4(m)),
    h = [p(-0.2, 1.5), p(0.2, 1.5)].map((e) => e.applyMatrix4(m));
  cord(one, q, { r: 0.055 * k, colour: "#cf9f69", detail: 2, plain: true });
  cord(one, h, { r: 0.065 * k, colour: colour_, detail: 2, plain: true });
};
/** 贝壳：扇形的一小片，几道棱 */
const shell = (into: Solid, m: T.Matrix4, k: number, colour_: string) => {
  const a = ink(colour_),
    b = blend(a, ink("#fffaf0"), 0.55),
    n = 6;
  for (let i = 0; i < n; i++) {
    const [q0, q1] = [i, i + 1].map((q) => ((q / n - 0.5) * 2.5) as number),
      lift = (q: number) => 0.3 * Math.cos(q);
    fin(
      into,
      m,
      [
        vec(0, 0.02 * k, 0),
        vec(Math.sin(q1) * k, lift(q1) * k * 0.6, Math.cos(q1) * k),
        vec(Math.sin(q0) * k, lift(q0) * k * 0.6, Math.cos(q0) * k),
      ],
      i % 2 ? a : b,
    );
  }
};

/* ---------- 沙坑 ---------- */
const sides = (v: Values) => ({ square: 4, hex: 6, round: 12 })[str(v, "shape") as "square"];
/** 围边走的一圈角 */
const ringOf = (v: Values, R = num(v, "wide") / 2) => {
  const n = sides(v),
    far = n === 4 ? R * 1.32 : R;
  return Array.from({ length: n }, (_, k) => {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    return vec(Math.sin(a) * far, 0, Math.cos(a) * far);
  });
};
const sandbox: Asset = prop({
  id: "sandbox",
  name: "沙坑",
  span: 0.6,
  staging: { as: ["near", "mid"], mood: ["town", "garden", "village"], wide: 0.65 },
  knobs: [
    choice(
      "shape",
      "围成什么样",
      "square",
      [
        ["square", "四方的"],
        ["hex", "六边的"],
        ["round", "一圈短木桩"],
      ],
      ["square", "hex", "round", "hex", "round", "square"],
    ),
    roam(metres("wide", "多大", 0.6, 1.8, 1, 0.02), [0.86, 1.2]),
    roam(metres("high", "围边多高", 0.06, 0.3, 0.12, 0.01), [0.09, 0.17]),
    metres("thick", "木头多厚", 0.03, 0.12, 0.068, 0.002),
    {
      t: "num",
      key: "heap",
      name: "中间鼓多高",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: 0.5,
    },
    choice(
      "toys",
      "里头放着",
      "pail",
      [
        ["pail", "小桶和铲子"],
        ["castle", "一座小沙堡"],
        ["ball", "皮球和铲子"],
        ["bird", "来洗沙浴的小鸟"],
        ["none", "空着"],
      ],
      ["pail", "castle", "ball", "bird", "pail", "castle", "ball", "bird"],
    ),
    choice(
      "seat",
      "角上",
      "none",
      [
        ["none", "没有"],
        ["seat", "搭着坐板"],
      ],
      ["none", "seat"],
    ),
    ...suit(
      "toy:0:2",
      [
        ["#e0866f", "#f0c36c"],
        ["#7fb0a4", "#e9925f"],
        ["#7f9fc8", "#f0c36c"],
        ["#e9ba5c", "#7f9fc0"],
      ],
      colour("toy", "玩具", "#e0866f"),
      colour("toy2", "另一种玩具", "#f0c36c"),
    ),
    roam(colour("sand", "沙子", "#ecd2a0"), SANDS),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 2, 2)),
  ],
  *build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 31 + 9),
      plain = detail === 2,
      R = num(v, "wide") / 2,
      H = num(v, "high"),
      T_ = num(v, "thick"),
      wood = woodInk(str(v, "wood")),
      sand = ink(str(v, "sand")),
      lit = blend(sand, ink("#fff8e2"), 0.45),
      dim = blend(sand, ink("#a9795c"), 0.35),
      ring = ringOf(v),
      n = ring.length,
      round = str(v, "shape") === "round",
      heap = num(v, "heap"),
      /* 沙面：中间堆一点，坑坑洼洼的，到边上齐着围边往下一点 */
      level = (x: number, z: number) => {
        const q = Math.hypot(x, z) / R;
        return (
          H * 0.62 +
          heap *
            (0.045 * Math.exp(-(((x - R * 0.2) ** 2 + (z + R * 0.15) ** 2) / (R * R * 0.16))) +
              0.02 * Math.sin(x * 11 + i * 2) * Math.cos(z * 9 + i) * smooth(1, 0.5, q)) -
          0.012 * smooth(0.6, 1, q)
        );
      },
      reach = (a: number) => {
        /* 从中间朝 a 走多远碰到围边 */
        if (round) return R * 0.99;
        const w = (Math.PI * 2) / n,
          far = ring[0].length(),
          /* 角在每一段的正中间，见 ringOf */ q = (((a - w / 2) % w) + w) % w;
        return (far * Math.cos(w / 2)) / Math.cos(q - w / 2);
      },
      A = plain ? 12 : 24,
      rows = plain ? 2 : 6,
      grid = Array.from({ length: rows + 1 }, (_, j) =>
        Array.from({ length: A }, (_, k) => {
          const a = (k / A) * 6.283 + (n % 2 ? 0 : 0),
            q = (j / rows) * reach(a),
            [x, z] = [Math.sin(a) * q, Math.cos(a) * q],
            y = level(x, z),
            e = 0.02,
            N = vec(level(x - e, z) - level(x + e, z), e * 2, level(x, z - e) - level(x, z + e)).normalize(),
            t = smooth(0, 0.06, y - H * 0.6);
          return into.put(
            {
              p: [x, y, z],
              n: [N.x, N.y, N.z],
              ink: blend(blend(dim, sand, 0.4 + t), lit, t * 0.6),
              skin: [x, z],
              open: 0.8 + 0.2 * smooth(1, 0.8, q / R),
            },
            "plaster",
            5,
          );
        }),
      );
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < A; k++)
        into.quad(grid[j][k], grid[j + 1][k], grid[j + 1][(k + 1) % A], grid[j][(k + 1) % A]);
    yield;
    if (round) {
      const m = Math.round((6.283 * R) / (plain ? 0.17 : 0.118));
      for (let k = 0; k < m; k++) {
        const a = (k / m) * 6.283,
          w = ((3.1416 * R) / m) * 1.05;
        pole(
          into,
          vec(Math.sin(a) * (R + w * 0.6), -0.08, Math.cos(a) * (R + w * 0.6)),
          vec(Math.sin(a) * (R + w * 0.6), H * r.of(0.95, 1.35), Math.cos(a) * (R + w * 0.6)),
          {
            from: w,
            to: w * 0.95,
            colours: wood,
            seed: i * 40 + k,
            detail: detail === 0 ? 1 : detail,
            sides: 6,
            years: 0,
          },
        );
      }
    } else
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % n],
          go = q.clone().sub(p).normalize(),
          out = vec(go.z, 0, -go.x).multiplyScalar(-T_ * 0.5),
          over = k % 2 ? T_ * 0.72 : -T_ * 0.28;
        for (const y of plain ? [H * 0.5] : [H * 0.26, H * 0.76])
          timber(
            into,
            [
              p.clone().addScaledVector(go, -over).add(out).setY(y),
              q
                .clone()
                .addScaledVector(go, over)
                .add(out)
                .setY(y + r.of(-0.003, 0.003)),
            ],
            {
              wide: T_,
              tall: plain ? H : H * 0.5,
              colours: wood,
              seed: i * 9 + k * 2 + Math.round(y * 99),
              bevel: plain ? 0.002 : 0.009,
            },
          );
        if (str(v, "seat") === "seat" && (n === 4 || k % 2 === 0)) {
          /* 角上搭一块三角坐板 */
          const back = ring[(k + n - 1) % n].clone().sub(p).normalize(),
            far = R * 0.56,
            c = p
              .clone()
              .addScaledVector(go, -T_ * 0.4)
              .addScaledVector(back, -T_ * 0.4),
            pts = [c, p.clone().addScaledVector(go, far), p.clone().addScaledVector(back, far)];
          slab(
            into,
            (x, y) => ({ o: vec(x, H + 0.002, -y), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }),
            {
              ...wooden(wood, 0.4 + 0.1 * k),
              rim: pts
                .map((q): XY => [q.x, -q.z])
                .sort((e, f) => {
                  const mid = pts.reduce((z, q) => z.add(q), vec(0, 0, 0)).multiplyScalar(1 / 3);
                  return Math.atan2(e[1] + mid.z, e[0] - mid.x) - Math.atan2(f[1] + mid.z, f[0] - mid.x);
                }),
              thick: 0.03,
              bevel: plain ? 0 : 0.008,
              seed: i + k,
            },
          );
        }
      });
    yield;
    /* 玩具 */
    const toys = str(v, "toys"),
      at = (x: number, z: number, up = 0) => vec(x * R, level(x * R, z * R) + up, z * R);
    if (toys === "pail" || toys === "castle") {
      const p = at(-0.42, 0.3, -0.012);
      pail(l, [p.x, p.y, p.z], 0.07, {
        load: "sand",
        metal: true,
        paint: str(v, "toy"),
        seed: i + 2,
        detail,
      });
    }
    if (toys === "castle") {
      const p = at(0.22, -0.1, -0.02);
      for (const [x, z, k] of [
        [0, 0, 1],
        [0.15, 0.08, 0.72],
        [-0.13, 0.11, 0.66],
      ])
        tower(into, p.clone().add(vec(x, 0, z)), {
          r: 0.072 * (0.7 + 0.3 * k),
          tall: 0.2 * k,
          top: k === 1 ? "cone" : "teeth",
          sand: str(v, "sand"),
          seed: i + k * 9,
          detail,
        });
    }
    if (toys !== "none" && toys !== "bird") {
      const p = at(0.3, 0.42, 0.05);
      spade(l, place([p.x, p.y, p.z], 0.7, 1, -0.45, 0.2), 0.12, str(v, "toy2"));
    }
    if (toys === "ball") {
      const p = at(-0.3, 0.05),
        [a, b] = [ink(str(v, "toy")), ink("#fff3e0")],
        k = 0.085;
      /* 皮球：一瓣一种颜色 */
      for (let q = 0; q < 6; q++) {
        const c = q % 2 ? a : q === 2 ? ink(str(v, "toy2")) : b,
          cols = plain ? 1 : 3,
          up = plain ? 4 : 8,
          ids = Array.from({ length: cols + 1 }, (_, x) =>
            Array.from({ length: up + 1 }, (_, y) => {
              const w = ((q + x / cols) / 6) * 6.283,
                h = (y / up) * Math.PI,
                N = vec(Math.sin(w) * Math.sin(h), -Math.cos(h), Math.cos(w) * Math.sin(h)).applyEuler(
                  new T.Euler(0.4, 0, 0.5),
                );
              return into.put(
                {
                  p: [p.x + N.x * k, p.y + k * 0.86 + N.y * k, p.z + N.z * k],
                  n: [N.x, N.y, N.z],
                  ink: blend(
                    blend(c, ink("#fffaf0"), smooth(0.2, 1, N.y) * 0.35),
                    ink("#6a5068"),
                    smooth(0, -1, N.y) * 0.3,
                  ),
                  skin: [w * k, h * k],
                },
                "plaster",
                4,
              );
            }),
          );
        for (let x = 0; x < cols; x++)
          for (let y = 0; y < up; y++) into.quad(ids[x][y], ids[x + 1][y], ids[x + 1][y + 1], ids[x][y + 1]);
      }
    } else if (toys === "bird")
      for (const [x, z, yaw, dip] of [
        [0.15, 0.2, 0.6, 0],
        [-0.25, -0.1, 2.4, 0.8],
      ]) {
        const p = at(x, z, -0.004);
        bird(into, place([p.x, p.y, p.z], yaw), 0.16, { ...SPARROW, detail, dip });
      }
  },
  feet(v) {
    const R = num(v, "wide") / 2;
    return [{ x: 0, z: 0, rx: R * 1.06, rz: R * 1.06, bare: 0.09, dark: 0.4 }];
  },
  hem: (v) =>
    str(v, "shape") === "square"
      ? squareHem(num(v, "wide") * 0.475 + num(v, "thick"), num(v, "wide") * 0.475 + num(v, "thick"))
      : undefined,
  blocks(v) {
    const R = num(v, "wide") / 2,
      H = num(v, "high"),
      ring = ringOf(v),
      out: { t: "post"; x: number; z: number; r: number; top: number }[] = [];
    /* 围边一圈挡着，沙子里头滚得进去 */
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length],
        m = Math.max(1, Math.round(p.distanceTo(q) / 0.16));
      for (let j = 0; j < m; j++) {
        const e = p.clone().lerp(q, j / m);
        out.push({ t: "post", x: e.x, z: e.z, r: num(v, "thick") * 0.8, top: H });
      }
    });
    return [...out, { t: "slab" as const, x: 0, z: 0, rx: R * 0.86, rz: R * 0.86, yaw: 0, top: H * 0.62 }];
  },
});

/* ---------- 沙堡 ---------- */
const castle: Asset = prop({
  id: "sandcastle",
  name: "沙堡",
  span: 0.45,
  staging: { as: ["near"], mood: ["coast", "festival"], wide: 0.42 },
  knobs: [
    choice(
      "plan",
      "堆成什么样",
      "fort",
      [
        ["fort", "四角有塔，中间一座主楼"],
        ["spire", "一座高塔，绕着小塔"],
        ["steps", "一层摞一层"],
      ],
      ["fort", "spire", "steps"],
    ),
    roam(metres("tall", "多高", 0.2, 0.8, 0.4, 0.01), [0.33, 0.52]),
    roam(metres("wide", "多大", 0.3, 1, 0.56, 0.02), [0.48, 0.66]),
    choice(
      "tops",
      "塔顶",
      "teeth",
      [
        ["teeth", "一圈城齿"],
        ["cone", "尖顶"],
        ["mix", "有尖有平"],
      ],
      ["teeth", "cone", "mix", "cone", "mix", "teeth"],
    ),
    choice(
      "deck",
      "装点着",
      "shells",
      [
        ["shells", "贝壳"],
        ["pebbles", "小石子"],
        ["twigs", "树叶和小树枝"],
      ],
      ["shells", "pebbles", "twigs", "shells", "pebbles", "twigs"],
    ),
    choice(
      "left",
      "旁边落着",
      "pail",
      [
        ["none", "没有"],
        ["pail", "小桶"],
        ["spade", "铲子"],
      ],
      ["none", "pail", "spade", "spade", "none", "pail"],
    ),
    roam(colour("flag", "小旗", "#e0705c"), ["#e0705c", "#6fa0b8", "#efb552", "#7fae8f"]),
    roam(colour("sand", "沙子", "#ecd2a0"), SANDS),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 41 + 3),
      plain = detail === 2,
      H = num(v, "tall"),
      R = num(v, "wide") / 2,
      sand = str(v, "sand"),
      c = ink(sand),
      lit = blend(c, ink("#fff8e2"), 0.45),
      dim = blend(c, ink("#a9795c"), 0.35),
      plan = str(v, "plan"),
      tops = str(v, "tops"),
      top = (k: number) => (tops === "mix" ? (k % 2 ? "cone" : "teeth") : tops) as "cone";
    /* 底下一摊沙：边上化开 */
    turn(
      {
        steps: [
          { r: R * 1.38, y: -0.02 },
          { r: R * 1.26, y: 0.016, edge: 0 },
          { r: R * 1.02, y: 0.05, edge: 0 },
          { r: 0.001, y: 0.064, edge: 0 },
        ],
        sides: plain ? 10 : 20,
        rib: 0,
        wobble: 0.05,
        face: (n, p) => blend(blend(c, lit, smooth(0.4, 1, n.y) * 0.6), dim, smooth(0.04, 0, p.y) * 0.5),
        edge: () => c,
        open: (p) => 0.78 + 0.22 * smooth(0, 0.05, p.y),
        stuff: "plaster",
        round: 0.7,
        seed: i,
        detail,
      },
      into,
    );
    const base = 0.045,
      flagAt = (p: T.Vector3, k: number) => {
        const f = ink(str(v, "flag"));
        pole(into, p.clone().add(vec(0, -0.03, 0)), p.clone().add(vec(0, 0.15 * k, 0)), {
          from: 0.0055,
          colours: woodInk("#c79a63"),
          seed: 2,
          detail: 2,
        });
        flutter(
          l.leafy,
          (u, q) =>
            p
              .clone()
              .add(
                vec(
                  0.005 + u * 0.1 * k,
                  0.145 * k - q * 0.06 * k * (1 - u) - u * 0.03 * k,
                  0.008 * Math.sin(u * 6),
                ),
              ),
          {
            nu: plain ? 1 : 3,
            nv: 1,
            colour: (u) => blend(f, ink("#fff0da"), u * 0.25),
            sway: 2.4,
            luck: r(),
            face: vec(0, 0.2, 1),
          },
        );
      },
      wall = (a: T.Vector3, b: T.Vector3, h: number) => {
        /* 塔和塔之间的矮墙，顶上几颗城齿 */
        const go = b.clone().sub(a),
          m = plain ? 1 : Math.max(2, Math.round(go.length() / 0.075)),
          colours = { base: sand, light: "#" + lit.getHexString(), shade: "#" + dim.getHexString() };
        /* 借木条的做法捏沙墙，料换成沙：不要木纹 */
        const made = new Solid();
        timber(made, [a.clone().setY(h / 2 + base - 0.02), b.clone().setY(h / 2 + base - 0.02)], {
          wide: 0.055,
          tall: h,
          colours,
          seed: 3,
          bevel: plain ? 0.002 : 0.009,
        });
        if (!plain)
          for (let k = 0; k < m; k++) {
            const p = a.clone().addScaledVector(go, (k + 0.5) / m);
            timber(made, [p.clone().setY(base + h - 0.03), p.clone().setY(base + h + 0.018)], {
              wide: 0.032,
              tall: 0.05,
              up: go.clone().normalize(),
              colours,
              seed: k + 4,
              bevel: 0.006,
            });
          }
        for (let k = 0; k < made.look.length; k += 3) made.look[k] = STUFF.plaster;
        into.add(made);
      };
    if (plan === "fort") {
      const q = R * 0.72,
        corners = [vec(-q, 0, q), vec(q, 0, q), vec(q, 0, -q), vec(-q, 0, -q)];
      corners.forEach((p, k) => {
        tower(into, p.clone().setY(base), {
          r: R * 0.25 * r.of(0.92, 1.08),
          tall: H * r.of(0.5, 0.62),
          top: top(k + 1),
          sand,
          seed: i * 9 + k,
          detail,
        });
        wall(p, corners[(k + 1) % 4], H * 0.28);
      });
      tower(into, vec(0, base, 0), {
        r: R * 0.4,
        tall: H * 0.92,
        top: top(0),
        sand,
        seed: i * 9 + 7,
        detail,
      });
      flagAt(vec(0, base + H * 0.92 + (top(0) === "cone" ? R * 0.6 : 0), 0), 1.1);
      /* 城门：一个深色的拱 */
      const door = (z: number) => {
        const rim = Array.from({ length: 7 }, (_, k) => {
          const a = (k / 6) * Math.PI;
          return vec(Math.cos(a) * 0.036, 0.05 + Math.sin(a) * 0.036, z);
        });
        fin(
          into,
          undefined,
          [vec(-0.036, 0, z), vec(0.036, 0, z), ...rim].map((p) => p.add(vec(0, base, 0))),
          blend(c, ink("#6f4a40"), 0.72),
        );
      };
      door(q + 0.03);
    } else if (plan === "spire") {
      tower(into, vec(0, base, 0), {
        r: R * 0.5,
        tall: H * 0.55,
        top: "flat",
        sand,
        seed: i * 9 + 1,
        detail,
      });
      tower(into, vec(0, base + H * 0.54, 0), {
        r: R * 0.31,
        tall: H * 0.42,
        top: top(1),
        sand,
        seed: i * 9 + 2,
        detail,
      });
      const m = 5;
      for (let k = 0; k < m; k++) {
        const a = (k / m) * 6.283 + 0.5,
          q = R * 0.82;
        tower(into, vec(Math.sin(a) * q, base, Math.cos(a) * q), {
          r: R * 0.23 * r.of(0.85, 1.1),
          tall: H * r.of(0.26, 0.5),
          top: top(k),
          sand,
          seed: i * 9 + k + 3,
          detail,
        });
      }
      flagAt(vec(0, base + H * 0.96 + (top(1) === "cone" ? R * 0.45 : 0), 0), 1.1);
    } else {
      const m = 3;
      for (let k = 0; k < m; k++) {
        const q = R * (0.96 - k * 0.3);
        tower(into, vec(0, base + (H / m) * k * 0.96, 0), {
          r: q,
          tall: H / m,
          top: k === m - 1 ? top(0) : "flat",
          sand,
          seed: i * 9 + k,
          detail,
        });
        if (k < m - 1 && !plain)
          for (let j = 0; j < 6 - k; j++) {
            const a = (j / (6 - k)) * 6.283 + k;
            tower(
              into,
              vec(Math.sin(a) * q * 0.84, base + (H / m) * (k + 1) * 0.95, Math.cos(a) * q * 0.84),
              { r: 0.03, tall: 0.07, top: "cone", sand, seed: j + k * 7, detail: 1 },
            );
          }
      }
      flagAt(vec(0, base + H * 0.96 + (top(0) === "cone" ? R * 0.5 : 0), 0), 1.1);
    }
    /* 装点 */
    const deck = str(v, "deck");
    if (!plain)
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + 0.3,
          q = R * r.of(1.02, 1.2),
          p = vec(Math.sin(a) * q, 0.034, Math.cos(a) * q);
        if (deck === "shells")
          shell(
            into,
            place([p.x, p.y, p.z], a, 1, -0.5),
            0.034 * r.of(0.8, 1.2),
            ["#f3a99a", "#f6d9b8", "#c9a5cf"][k % 3],
          );
        else if (deck === "pebbles")
          body(into, place([p.x, p.y, p.z], r() * 6), {
            long: 0.055,
            rows: 3,
            around: 6,
            line: (t) => [0.016 * Math.sin(Math.PI * t) ** 0.6, 0.02 * Math.sin(Math.PI * t) ** 0.6, 0],
            ink: (n) =>
              blend(ink(["#a7a3a6", "#c8b6a2", "#8f9aa4"][k % 3]), ink("#f2ebe0"), smooth(0, 1, n.y) * 0.5),
          });
        else {
          cord(into, [p, p.clone().add(vec(0.01 * Math.sin(k), 0.085, 0.01))], {
            r: 0.0045,
            colour: "#a37a55",
            plain: true,
            detail: 2,
          });
          fin(
            into,
            place([p.x, p.y + 0.082, p.z], k, 1, 0.4),
            [vec(0, 0, 0), vec(0.02, 0, 0.024), vec(0, 0, 0.055), vec(-0.02, 0, 0.024)],
            ink(k % 2 ? "#8fbb62" : "#c9a552"),
          );
        }
      }
    const side = i % 2 ? 1 : -1;
    if (str(v, "left") === "pail")
      pail(l, [side * R * 1.55, 0, R * 0.7], 0.066, {
        load: "sand",
        metal: true,
        paint: str(v, "flag"),
        seed: i,
        detail,
      });
    else if (str(v, "left") === "spade")
      spade(
        l,
        place([side * R * 1.4, 0.05, R * 0.6], 0.5 * side, 1, -0.4, 0.25 * side),
        0.125,
        str(v, "flag"),
      );
  },
  feet(v, i) {
    const R = num(v, "wide") / 2,
      side = i % 2 ? 1 : -1;
    return [
      { x: 0, z: 0, rx: R * 1.24, rz: R * 1.24, bare: 0.08, dark: 0.25 },
      ...(str(v, "left") === "none" ? [] : [besideFoot(side * R * 1.5, R * 0.66, 0.08)]),
    ];
  },
  blocks(v) {
    const R = num(v, "wide") / 2,
      H = num(v, "tall");
    return [
      { t: "post", x: 0, z: 0, r: R * 0.95, top: H * 0.4 },
      { t: "post", x: 0, z: 0, r: R * 0.4, top: H },
    ];
  },
});
export default [rooted(sandbox, { at: 0.8 }), rooted(castle, { at: 0.6 })];
