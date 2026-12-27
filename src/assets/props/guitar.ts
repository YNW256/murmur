import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { flat, slab, type XY } from "../houses/slab";
import { LOOKS, looks, pole, stand, vec } from "../scenes/common";
import { dial, hue, metres, pick } from "./dials";
import { cushion } from "./extras";
import { along, paintOf, timber } from "./parts";
import { hat } from "./picnic";
import { rooted } from "./rooted";

/** 琴身的轮廓：下头大、腰细、肩膀小一圈。底边在 y=0，高 1 */
const bodyRim = (n: number, waist: number, wide = 0.4): XY[] =>
  Array.from({ length: n }, (_, k) => {
    const a = -Math.PI / 2 + (k / n) * Math.PI * 2,
      y = (Math.sin(a) + 1) / 2,
      /* 下半圈宽、上半圈窄，中间收进去 */
      w = (wide - 0.1 * smooth(0.3, 0.85, y)) * (1 - waist * Math.exp(-(((y - 0.6) / 0.15) ** 2)));
    return [Math.cos(a) * w * (1 + 0.12 * Math.abs(Math.sin(a)) ** 6), y];
  });
/**
 * 一把吉他：底边正中在 m 的原点，正面朝 +z，琴颈朝上。S 是琴身多高
 */
export const guitar = (
  into: Solid,
  m: T.Matrix4,
  o: { S: number; top: string; side: string; waist: number; small?: boolean; seed: number; detail: Detail },
) => {
  const { S, detail } = o,
    plain = detail === 2,
    c = ink(o.top),
    light = blend(c, ink("#fff3d0"), 0.4),
    dark = paintOf(o.side),
    one = new Solid(),
    D = S * 0.2,
    rim = bodyRim(plain ? 12 : detail ? 20 : 32, o.waist).map(([x, y]): XY => [x * S, y * S]),
    neck = S * (o.small ? 0.78 : 1.02);
  /* 琴箱：深色的侧板，浅色的面板压在上头，边上一道细白 */
  slab(one, flat([0, 0, 0], 0), {
    stuff: "wood",
    face: ink(dark.base),
    side: ink(dark.base),
    edge: ink(dark.light),
    rim,
    from: -D / 2,
    thick: D,
    bevel: 0,
    back: true,
    seed: o.seed,
  });
  slab(one, flat([0, S * 0.012, 0], 0), {
    stuff: "wood",
    face: c,
    edge: ink("#fbeccb"),
    side: ink("#fbeccb"),
    rim: rim.map(([x, y]): XY => [x * 0.97, y * 0.976]),
    from: D / 2,
    thick: S * 0.016,
    bevel: plain ? 0 : S * 0.01,
    puff: 0.001,
    seed: o.seed + 1,
  });
  const z = D / 2 + S * 0.0175,
    disc = (y: number, r: number, col: T.Color, up: number, n = plain ? 8 : 16) => {
      const ids = Array.from({ length: n }, (_, k) =>
        one.put(
          {
            p: [Math.cos((k / n) * 6.2832) * r, y + Math.sin((k / n) * 6.2832) * r, z + up],
            n: [0, 0, 1],
            ink: col,
            skin: [0, 0],
          },
          "plaster",
          3,
        ),
      );
      for (let k = 1; k < n - 1; k++) one.tri(ids[0], ids[k], ids[k + 1]);
    };
  /* 音孔：一圈花边、一圈黑 */
  disc(S * 0.61, S * 0.125, ink(dark.shade), 0.0004);
  if (!plain) disc(S * 0.61, S * 0.112, light, 0.0008);
  disc(S * 0.61, S * 0.094, ink("#4a3532"), 0.0012);
  const wood = (w: number, l: number, d: number, at: [number, number, number], col: string, seed: number) =>
    timber(
      { size: [w, l, d], seed, bevel: 0.0025, wonky: 0.3, colours: paintOf(col), detail },
      place(at),
      one,
    );
  /* 琴桥、琴颈、指板、琴头 */
  wood(S * 0.3, S * 0.05, S * 0.034, [0, S * 0.25, z + S * 0.012], o.side, 3);
  wood(S * 0.092, neck + S * 0.12, S * 0.07, [0, S * 0.92 + neck / 2, D * 0.18], o.side, 4);
  wood(S * 0.084, neck + S * 0.26, S * 0.022, [0, S * 0.86 + neck / 2, z + S * 0.004], "#5f4640", 5);
  const tip = S * 0.98 + neck;
  timber(
    { size: [S * 0.13, S * 0.26, S * 0.044], seed: 6, bevel: 0.003, wonky: 0.3, colours: dark, detail },
    place([0, tip + S * 0.1, D * 0.12], 0, 1, -0.18),
    one,
  );
  if (!plain) {
    /* 品丝和弦钮 */
    for (let k = 1; k < 6; k++) {
      const y = S * 0.98 + neck * (1 - 0.8 * (1 - 0.86 ** k) * 1.9) + S * 0.02;
      if (y > S * 0.8) wood(S * 0.086, S * 0.009, S * 0.006, [0, y, z + S * 0.017], "#e6d3a8", 7);
    }
    for (const s of [1, -1])
      for (const k of o.small ? [0.05, 0.15] : [0.03, 0.1, 0.17])
        wood(
          S * 0.05,
          S * 0.036,
          S * 0.03,
          [s * S * 0.085, tip + S * k, D * 0.12 - S * k * 0.18],
          "#f2e2c0",
          8,
        );
    /* 几根弦，细细的亮线 */
    const string = ink("#f4ead2");
    for (const x of o.small ? [-0.022, 0.022] : [-0.026, 0, 0.026]) {
      const w = S * 0.0032,
        [y0, y1] = [S * 0.25, tip + S * 0.01],
        h = z + S * 0.03,
        q = [
          [x * S - w, y0],
          [x * S + w, y0],
          [x * S * 0.86 + w, y1],
          [x * S * 0.86 - w, y1],
        ].map(([a, b]) =>
          one.put(
            { p: [a, b, h - (b > S ? S * 0.012 : 0)], n: [0, 0, 1], ink: string, skin: [0, 0] },
            "plaster",
            3,
          ),
        );
      one.quad(q[0], q[1], q[2], q[3]);
    }
  }
  into.add(one, m);
};
/** 琴箱：一只葫芦形的硬盒子，敞着，里头衬着绒布。躺在地上，长沿 z，盖子朝 -x 掀开 */
const openCase = (into: Solid, S: number, shell: string, lining: string, seed: number, detail: Detail) => {
  const plain = detail === 2,
    c = paintOf(shell),
    cloth = ink(lining),
    all = S * 2.34,
    n = plain ? 14 : detail ? 22 : 34,
    /* 琴箱的外形：琴身那一段圆的，往上收成一条 */
    rim: XY[] = Array.from({ length: n }, (_, k) => {
      const a = -Math.PI / 2 + (k / n) * Math.PI * 2,
        y = (Math.sin(a) + 1) / 2,
        w =
          y < 0.42
            ? 0.235 * Math.sqrt(Math.max(0.03, 1 - ((y - 0.22) / 0.225) ** 2)) + 0.012
            : 0.105 + 0.135 * Math.exp(-(((y - 0.36) / 0.12) ** 2));
      return [
        Math.sign(Math.cos(a)) * Math.min(w, Math.max(0.0, Math.abs(Math.cos(a)) * 0.42)) * all,
        (y - 0.5) * all,
      ];
    }),
    lay = (x: number, y: number) => ({
      o: vec(x, 0, -y),
      X: vec(1, 0, 0),
      Y: vec(0, 0, -1),
      N: vec(0, 1, 0),
    }),
    tray = (to: Solid, H: number) => {
      /* 一圈边墙、一片底、里头一层布 */
      const wall = rim.map(([x, y]): XY => [x, y]),
        inner = rim.map(([x, y]): XY => [x * 0.9, y * 0.962]);
      slab(to, lay, {
        stuff: "plaster",
        face: ink(c.base),
        side: ink(c.base),
        rim: wall,
        from: 0,
        thick: 0.012,
        bevel: 0,
        back: true,
        seed,
      });
      const put = (p: XY, y: number, N: T.Vector3, col: T.Color, edge = 0) =>
        to.put({ p: [p[0], y, -p[1]], n: [N.x, N.y, N.z], ink: col, skin: [p[0], y], edge }, "plaster", 4);
      for (let k = 0; k < n; k++) {
        const e = (k + 1) % n,
          [a, b] = [wall[k], wall[e]],
          [p, q] = [inner[k], inner[e]],
          N = vec(b[1] - a[1], 0, b[0] - a[0]).normalize();
        if (N.x * a[0] - N.z * a[1] < 0) N.negate();
        const out = [
            put(a, 0, N, ink(c.shade)),
            put(b, 0, N, ink(c.shade)),
            put(b, H, N, ink(c.base)),
            put(a, H, N, ink(c.base)),
          ],
          up = vec(0, 1, 0),
          top = [
            put(a, H, up, ink(c.light), 1),
            put(b, H, up, ink(c.light), 1),
            put(q, H, up, ink(c.light), 1),
            put(p, H, up, ink(c.light), 1),
          ],
          In = N.clone().negate(),
          inn = [
            put(q, 0.014, In, blend(cloth, ink("#5a3f4c"), 0.35)),
            put(p, 0.014, In, blend(cloth, ink("#5a3f4c"), 0.35)),
            put(p, H, In, cloth),
            put(q, H, In, cloth),
          ];
        /* 轮廓逆时针，翻到地面上以后要反着绕 */
        to.quad(out[0], out[1], out[2], out[3]);
        to.quad(top[0], top[1], top[2], top[3]);
        to.quad(inn[0], inn[1], inn[2], inn[3]);
      }
      slab(to, lay, {
        stuff: "plaster",
        face: blend(cloth, ink("#fff3e2"), 0.1),
        rim: inner,
        from: 0.012,
        thick: 0.003,
        bevel: 0,
        thin: true,
        soft: 0,
      });
    };
  const H = S * 0.24;
  tray(into, H);
  /* 盖子：同样一只浅盘，从 -x 那一边立起来，往外仰着 */
  const lid = new Solid();
  tray(lid, H * 0.42);
  const edge = -0.235 * all;
  /* 铰链在 -x 那一沿：开口朝上的浅盘往右倒七十度，里子就朝着琴 */
  into.add(lid, place([edge, H * 0.98, 0], 0, 1, 0, -1.22).multiply(place([edge, 0, 0])));
  return { H, all };
};

/** 琴箱斜着放，盖子在后头，正面看得见里头 */
const CASE = -2.15;
/** 吉他和琴箱：靠在木墩上、立在琴架上、躺在敞开的琴箱里 */
const guitarSpot: Asset = {
  id: "guitar",
  name: "吉他",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 4,
  sways: true,
  habit: { give: 0.9, hz: 4.2, hush: 0.14, rustle: 0, stiff: true },
  staging: { as: ["hero", "near"], mood: ["camp", "festival", "garden", "coast"], wide: 0.32 },
  knobs: [
    pick("where", "怎么放", { stump: "靠着木墩", rack: "立在琴架上", case: "躺在琴箱里", amp: "靠着软垫" }),
    metres("size", "琴身多大", [0.18, 0.44], 0.27, [0.25, 0.32]),
    pick("kind", "哪种琴", { guitar: "吉他", uke: "尤克里里" }, ["guitar", "guitar", "uke"]),
    dial("waist", "琴腰多细", [0, 0.6], 0.3, [0.22, 0.4]),
    pick("extra", "旁边有", { none: "什么都没有", hat: "一顶草帽" }),
    hue("top", "面板", ["#e6b56f", "#e6b56f", "#d98f62", "#efd9a8", "#8fb0a6", "#c97a62"], "guitar"),
    hue("side", "侧板和琴颈", ["#9b6246", "#8a5a48", "#80503f", "#a87a55", "#7d5a4a", "#6f4a42"], "guitar"),
    when("where", ["case", "amp"], hue("shell", "琴箱", ["#6f625f", "#8f6a50", "#6f8a86", "#a8655a"])),
    when(
      "where",
      ["case", "amp"],
      hue("lining", "琴箱里的布", ["#c97a70", "#d9a85c", "#c98a86", "#7f9fae"]),
      { key: "extra", is: ["hat"] },
    ),
  ],
  pieces: (v) =>
    looks("guitar", v, (l, i, detail) => {
      const into = l.solid,
        small = str(v, "kind") === "uke",
        S = num(v, "size") * (small ? 0.76 : 1),
        o = { S, top: str(v, "top"), side: str(v, "side"), waist: num(v, "waist"), small, seed: i, detail },
        where = str(v, "where"),
        side = i % 2 ? 1 : -1,
        extra = str(v, "extra");
      let perch: [number, number, number] = [0, 0, 0];
      if (where === "case") {
        const { H } = openCase(into, S, str(v, "shell"), str(v, "lining"), i, detail);
        /* 琴躺在里头，正面朝天，头朝 -z */
        guitar(into, place([0, H * 0.62, S * 1.1], 0, 1, -Math.PI / 2), o);
        perch = [S * 0.5, H, S * 0.5];
      } else if (where === "rack") {
        /* 三脚琴架：两只托脚、一根背杆 */
        const c = paintOf("#8f6a50"),
          rod = (a: T.Vector3, b: T.Vector3, w = 0.022) =>
            timber(
              { size: [w, a.distanceTo(b), w], seed: i + 3, bevel: 0.004, colours: c, detail },
              along(a.toArray(), b.toArray(), [0, 0, 1]),
              into,
            );
        for (const s of [1, -1]) {
          rod(vec(s * S * 0.4, -0.04, S * 0.34), vec(s * S * 0.07, S * 1.24, -S * 0.2));
          rod(vec(s * S * 0.2, S * 0.2, S * 0.12), vec(s * S * 0.2, S * 0.2, S * 0.46), 0.02);
          rod(vec(s * S * 0.2, S * 0.2, S * 0.45), vec(s * S * 0.2, S * 0.3, S * 0.47), 0.02);
        }
        rod(vec(-S * 0.36, S * 0.2, S * 0.15), vec(S * 0.36, S * 0.2, S * 0.15), 0.024);
        rod(vec(0, -0.04, -S * 0.72), vec(0, S * 1.24, -S * 0.2));
        guitar(into, place([0, S * 0.215, S * 0.36], 0, 1, -0.24), o);
        perch = [0, S * 1.27, -S * 0.2];
      } else if (where === "stump") {
        const R = S * 0.62,
          h = S * 0.86,
          x = side * S * 0.36;
        pole(into, vec(x, -0.05, -S * 0.36), vec(x, h, -S * 0.36), {
          from: R,
          to: R * 0.93,
          colours: { base: "#a98a6e", light: "#c9ab88", shade: "#7f6858" },
          pale: "#efcda0",
          seed: i + 2,
          detail,
          sides: 12,
        });
        /* 琴脚踩在地上，背靠着木墩的边 */
        guitar(into, place([-side * S * 0.26, 0.004, S * 0.5], -side * 0.16, 1, -0.32, side * 0.13), o);
        perch = [x + side * S * 0.2, h, -S * 0.3];
      } else {
        /* 两只大软垫，琴斜斜地搭着 */
        const w = S * 1.25;
        cushion(into, place([side * S * 0.12, 0.0, -S * 0.3], 0.15 * side), {
          w: w * 1.1,
          d: w,
          h: S * 0.34,
          colour: str(v, "lining"),
          stripe: "#fbefda",
          detail,
          seed: i,
        });
        cushion(into, place([side * S * 0.22, S * 0.26, -S * 0.42], -0.3 * side, 1, -0.12), {
          w: w * 0.94,
          d: w * 0.86,
          h: S * 0.32,
          colour: "#f3e4c6",
          stripe: str(v, "shell"),
          bands: 5,
          detail,
          seed: i + 2,
        });
        guitar(into, place([-side * S * 0.24, 0.006, S * 0.52], -side * 0.2, 1, -0.62, side * 0.2), o);
        perch = [side * S * 0.36, S * 0.56, -S * 0.36];
      }
      if (extra === "hat") {
        /* 立在架上的，帽子就扣在琴头上 */
        const tip = S * (small ? 1.94 : 2.18);
        if (where === "rack")
          hat(
            into,
            place(
              [0, S * 0.215 + Math.cos(0.24) * tip - 0.03, S * 0.36 - Math.sin(0.24) * tip],
              0.4,
              1,
              -0.1,
              0.12,
            ),
            0.115,
            str(v, "lining"),
            detail,
          );
        else
          hat(
            into,
            place(
              [
                perch[0] * (where === "stump" ? 0.8 : 1),
                perch[1] + (where === "case" ? -0.01 : -0.002),
                perch[2] - (where === "stump" ? S * 0.12 : 0),
              ],
              0.4,
              1,
              0,
              where === "case" ? 0.3 : 0.04,
            ),
            0.12,
            str(v, "lining"),
            detail,
          );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 101 + 3),
      S = num(v, "size") * (str(v, "kind") === "uke" ? 0.76 : 1),
      where = str(v, "where"),
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      feet: Foot[] = [],
      blocks: Block[] = [];
    if (where === "case") {
      feet.push({ x: 0, z: 0, rx: S * 0.6, rz: S * 1.12, bare: 0.06, dark: 0.45 });
      for (const t of [-0.8, -0.27, 0.27, 0.8])
        blocks.push({
          t: "post",
          x: Math.sin(CASE) * t * S,
          z: Math.cos(CASE) * t * S,
          r: S * 0.45,
          top: S * 0.26,
        });
    } else if (where === "rack") {
      feet.push({ x: 0, z: -S * 0.1, rx: S * 0.42, rz: S * 0.5, bare: 0.05, dark: 0.4 });
      blocks.push({ t: "post", x: 0, z: 0, r: S * 0.4, top: S * 1.3 });
    } else {
      feet.push(
        {
          x: side * S * (where === "stump" ? 0.36 : 0.12),
          z: -S * 0.34,
          rx: S * 0.62,
          rz: S * 0.6,
          bare: 0.07,
          dark: 0.5,
        },
        { x: -side * S * 0.26, z: S * 0.5, rx: S * 0.3, rz: S * 0.14, bare: 0.05, dark: 0.4 },
      );
      blocks.push(
        { t: "post", x: side * S * 0.3, z: -S * 0.36, r: S * 0.62, top: S * 0.8 },
        { t: "post", x: -side * S * 0.25, z: S * 0.4, r: S * 0.24, top: S },
      );
    }
    return stand(site, 0.4, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], where === "case" ? CASE + r.of(-0.2, 0.2) : r.of(-0.15, 0.15)),
          lie: true,
          tint: r.of(0.97, 1.03),
        },
      ],
      feet: feet.map((f) => (where === "case" ? { ...f, yaw: CASE } : f)),
      blocks,
    });
  },
};

export default rooted(guitarSpot);
