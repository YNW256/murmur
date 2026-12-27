import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, when, type Asset, type Detail, type Put, type Values } from "../../engine/things/types";
import { turned } from "../houses/slab";
import { cord, LOOKS, looks, pole, stand, vec } from "../scenes/common";
import { star } from "../winter/festive";
import { count, dial, hue, metres, pick } from "./dials";
import { along, paintOf, PAINTS, timber, woodKnobs, woodOf } from "./parts";
import { loose, rooted } from "./rooted";

/** 每一串都是单独的一块，原点在钩子上，碰到、刮风各荡各的 */
type Kind = "tubes" | "furin" | "bells" | "shells" | "stars";
const cork = "#c89a6c";
/** 一片随风翻的小纸条、小木片，吊在最底下 */
const tag = (into: Solid, y: number, w: number, h: number, colour: string, seed: number, detail: Detail) => {
  const c = ink(colour),
    put = (x: number, q: number, s: number) =>
      into.put(
        {
          p: [x, q, 0.0012 * s + 0.004 * Math.sin((q - y) * 30 + seed)],
          n: [0, 0, s],
          ink: blend(c, ink("#ffffff"), smooth(y - h, y, q) * 0.25),
          skin: [x, q],
        },
        "plaster",
        5,
      ),
    rows = detail === 2 ? 1 : 3;
  for (const s of [1, -1])
    for (let k = 0; k < rows; k++) {
      const [a, b] = [y - (h * k) / rows, y - (h * (k + 1)) / rows],
        q = [put(-w / 2, a, s), put(-w / 2, b, s), put(w / 2, b, s), put(w / 2, a, s)];
      if (s < 0) q.reverse();
      into.quad(q[0], q[1], q[2], q[3]);
    }
};
const chime = (into: Solid, kind: Kind, v: Values, i: number, detail: Detail) => {
  const plain = detail === 2,
    r = dice(i * 37 + 5),
    metal = ink(str(v, "metal")),
    line = (x: number, z: number, y0: number, y1: number) =>
      cord(into, [vec(x, y0, z), vec(x, y1, z)], { r: 0.0035, colour: "#efe0be", detail: 2 }),
    glaze = ["#8fc0bd", "#e7a79a", "#a9bfe0", "#f0d08a", "#b8d2a4"],
    shell = (own: T.Color, n: T.Vector3) =>
      blend(
        blend(own, ink("#ffffff"), smooth(0.2, 1, n.y * 0.6 + n.x * 0.5) * 0.65),
        blend(own, ink("#4f4a66"), 0.35),
        smooth(0.1, -0.9, n.y * 0.5 + n.x * 0.5) * 0.6,
      );
  if (kind === "tubes") {
    /* 圆木片下头挂一圈长短不齐的铜管，当中一颗木球 */
    const R = 0.05,
      y = -0.1,
      n = plain ? 4 : 6;
    for (const a of [0.4, 2.5, 4.6])
      if (!plain)
        cord(into, [vec(0, 0, 0), vec(Math.sin(a) * R * 0.8, y, Math.cos(a) * R * 0.8)], {
          r: 0.0035,
          colour: "#efe0be",
          detail: 2,
        });
    if (plain) line(0, 0, 0, y);
    turned(
      into,
      [
        [0, y - 0.009],
        [R * 0.96, y - 0.008],
        [R, y - 0.003],
        [R, y + 0.004],
        [R * 0.94, y + 0.009],
        [0, y + 0.01],
      ],
      plain ? 6 : 12,
      {
        stuff: "wood",
        crisp: true,
        seed: i,
        ink: (_t, m) => blend(ink(cork), ink("#f0d2a4"), smooth(0, 1, m.y) * 0.7),
      },
    );
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.2832,
        [x, z] = [Math.sin(a) * R * 0.78, Math.cos(a) * R * 0.78],
        long = 0.13 + 0.09 * (((k * 0.618 + i * 0.3) % 1) + 0.05),
        top = y - 0.032,
        e = 0.0095;
      if (!plain) line(x, z, y - 0.006, top);
      turned(
        into,
        [
          [0, top - long],
          [e * 0.94, top - long],
          [e, top - long + 0.003],
          [e, top - 0.003],
          [e * 0.9, top],
          [0, top],
        ],
        plain ? 4 : detail ? 5 : 7,
        { stuff: "plaster", m: place([x, 0, z]), seed: k, ink: (_t, m) => shell(metal, m) },
      );
    }
    line(0, 0, y - 0.008, y - 0.2);
    turned(
      into,
      [
        [0, y - 0.142],
        [0.016, y - 0.132],
        [0.02, y - 0.12],
        [0.016, y - 0.108],
        [0, y - 0.098],
      ],
      plain ? 5 : 9,
      { stuff: "wood", seed: 2, ink: (_t, m) => blend(ink("#a9714f"), ink("#dba87c"), smooth(-0.3, 1, m.y)) },
    );
    if (!plain) tag(into, y - 0.27, 0.042, 0.055, str(v, "paper"), i, detail);
    line(0, 0, y - 0.2, y - 0.272);
  } else if (kind === "furin") {
    /* 玻璃风铃：半个圆泡泡，画两片叶子一朵花，底下一根绳吊一张纸条 */
    const c = ink(glaze[i % 5]),
      R = 0.056,
      y = -0.075;
    line(0, 0, 0, y + 0.052);
    turned(
      into,
      [
        [R * 0.8, y - 0.036],
        [R * 0.98, y - 0.014],
        [R, y + 0.004],
        [R * 0.86, y + 0.032],
        [R * 0.5, y + 0.05],
        [0, y + 0.056],
      ],
      plain ? 7 : 14,
      { stuff: "plaster", seed: i, ink: (t, m) => (t < 0.1 ? ink("#fbf3e4") : shell(c, m)) },
    );
    /* 口里头看见的暗面 */
    turned(
      into,
      [
        [R * 0.78, y - 0.036],
        [R * 0.7, y - 0.004],
        [0, y + 0.01],
      ].reverse() as [number, number][],
      plain ? 7 : 12,
      { stuff: "plaster", seed: i, ink: () => blend(c, ink("#5f6480"), 0.45) },
    );
    if (!detail)
      for (const [a, col, k] of [
        [0.2, "#f7efe0", 1],
        [0.62, "#d9705f", 0.8],
        [-0.24, "#6f9a6a", 0.9],
      ] as [number, string, number][]) {
        /* 画在外头的几点 */
        const m = vec(Math.sin(a), 0.12, Math.cos(a)).normalize(),
          p = vec(Math.sin(a) * R * 1.012, y + 0.004, Math.cos(a) * R * 1.012),
          u = vec(Math.cos(a), 0, -Math.sin(a)),
          ids = Array.from({ length: 7 }, (_, j) => {
            const q = (j / 7) * 6.2832,
              e = p
                .clone()
                .addScaledVector(u, Math.cos(q) * 0.011 * k)
                .add(vec(0, Math.sin(q) * 0.013 * k, 0));
            return into.put(
              { p: [e.x, e.y, e.z], n: [m.x, m.y, m.z], ink: ink(col), skin: [0, 0] },
              "plaster",
            );
          });
        for (let j = 1; j < 6; j++) into.tri(ids[0], ids[j], ids[j + 1]);
      }
    line(0, 0, y - 0.004, y - 0.09);
    tag(into, y - 0.09, 0.036, 0.115, str(v, "paper"), i, detail);
  } else if (kind === "bells") {
    /* 一串铜铃：三只，越往下越小 */
    [0.03, 0.025, 0.02].forEach((R, k) => {
      const y = -0.075 - k * 0.085;
      line(0, 0, k ? y + 0.078 : 0, y + R * 1.1);
      turned(
        into,
        [
          [R * 1.12, y - R * 0.95],
          [R * 1.0, y - R * 0.7],
          [R * 0.74, y],
          [R * 0.6, y + R * 0.7],
          [R * 0.24, y + R * 1.02],
          [0, y + R * 1.05],
        ],
        plain ? 6 : 11,
        {
          stuff: "plaster",
          seed: k,
          ink: (t, m) => (t < 0.05 ? blend(metal, ink("#fff3d0"), 0.6) : shell(metal, m)),
        },
      );
      turned(
        into,
        [
          [0, y - R * 0.4],
          [R * 1.08, y - R * 0.94],
        ],
        plain ? 6 : 11,
        { stuff: "plaster", ink: () => blend(metal, ink("#5b4650"), 0.55), crisp: true },
      );
      turned(
        into,
        [
          [0, y - R * 1.4],
          [R * 0.26, y - R * 1.2],
          [0, y - R * 0.95],
        ],
        5,
        { stuff: "plaster", ink: () => blend(metal, ink("#5b4650"), 0.3) },
      );
    });
  } else if (kind === "shells") {
    /* 贝壳和浮木珠子，三绺 */
    const y = -0.05;
    line(0, 0, 0, y);
    limb(
      {
        path: [vec(-0.075, y, 0.004), vec(0, y + 0.006, 0), vec(0.075, y - 0.004, -0.004)],
        radius: () => 0.0095,
        around: plain ? 4 : 6,
        rows: plain ? 2 : 6,
        colours: { base: "#b6a28c", light: "#d9c8b0", shade: "#8b7868" },
        cap: true,
      },
      into,
    );
    for (const [x, m] of [
      [-0.058, 3],
      [0, 4],
      [0.058, 3],
    ]) {
      line(x, 0, y, y - 0.052 * (m + 0.3));
      for (let k = 0; k < m; k++) {
        const c = ink(
            ["#fbeedb", "#f2c3ae", "#e8d2a8", "#d3dfe0"][(k + i + (x > 0 ? 1 : x < 0 ? 2 : 0)) % 4],
          ),
          q = 0.021 * r.of(0.85, 1.15),
          Y = y - 0.052 * (k + 1),
          one = new Solid(),
          n = detail ? 5 : 9;
        /* 扇贝：一把扇子，一道深一道浅 */
        for (const s of [1, -1]) {
          const hub = one.put(
              { p: [0, q * 0.75, 0], n: [0, 0.2, s], ink: blend(c, ink("#b98a78"), 0.35), skin: [0, 0] },
              "plaster",
            ),
            rim = Array.from({ length: n + 1 }, (_, j) => {
              const a = -1.25 + (2.5 * j) / n;
              return one.put(
                {
                  p: [Math.sin(a) * q, q * 0.75 - Math.cos(a) * q * 1.55, s * q * 0.16 * Math.cos(a)],
                  n: [Math.sin(a) * 0.4, -0.2, s],
                  ink: j % 2 ? c : blend(c, ink("#c98f7c"), 0.28),
                  skin: [0, 0],
                },
                "plaster",
              );
            });
          for (let j = 0; j < n; j++)
            if (s > 0) one.tri(hub, rim[j], rim[j + 1]);
            else one.tri(hub, rim[j + 1], rim[j]);
        }
        into.add(one, place([x, Y, 0.004], r.of(-0.6, 0.6)));
      }
    }
  } else {
    /* 星星和月亮珠子：一串三颗，大小不一 */
    const cols = [str(v, "metal"), str(v, "paper"), glaze[(i + 2) % 5]];
    [0.044, 0.032, 0.037].forEach((q, k) => {
      const y = -0.085 - k * 0.105;
      line(0, 0, k ? y + 0.082 : 0, y + q * 0.95);
      star(into, place([0, y, 0], k * 0.7 + i), {
        size: q,
        thick: q * 0.42,
        colour: cols[k],
        detail: detail === 0 ? 1 : 2,
        seed: k,
      });
    });
    turned(
      into,
      [
        [0, -0.375],
        [0.011, -0.366],
        [0, -0.354],
      ],
      6,
      { stuff: "plaster", ink: () => ink(cols[1]) },
    );
  }
};

/** 架子有多宽、横梁多高，几串怎么排开 */
const spots = (v: Values) => {
  const n = num(v, "many"),
    W = str(v, "frame") === "arm" ? 0.16 : num(v, "wide");
  return Array.from({ length: str(v, "frame") === "arm" ? 1 : n }, (_, k) => ({
    x: str(v, "frame") === "arm" ? W : ((k + 0.5) / n - 0.5) * (W - 0.12),
    y: num(v, "tall") - 0.03,
  }));
};
/** 风铃架：木架上挂着几串风铃，每一串各荡各的 */
const windChimes: Asset = {
  id: "wind-chimes",
  name: "风铃架",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 22,
  sways: true,
  habit: { give: 0.3, hz: 3, hush: 0.1, rustle: 0 },
  staging: { as: ["near", "hero"], mood: ["garden", "festival", "east", "coast", "village"], wide: 0.38 },
  knobs: [
    pick("frame", "架子", { torii: "两根柱子一道梁", roof: "带个小屋顶", arm: "一根弯头杆" }),
    metres("tall", "架子多高", [0.5, 1.4], 0.74, [0.64, 0.84]),
    metres("wide", "架子多宽", [0.3, 1.1], 0.62, [0.54, 0.76]),
    count("many", "挂几串", [1, 6], 3, [2, 4]),
    pick("kind", "哪种风铃", {
      furin: "玻璃的",
      tubes: "铜管的",
      bells: "一串铜铃",
      shells: "贝壳的",
      stars: "星星的",
    }),
    dial("lean", "柱子歪多少", [0, 1], 0.3, [0, 0.8]),
    ...woodKnobs(undefined, ["cream", "brick", "blue"]),
    when("frame", ["roof"], hue("roof", "屋顶", ["#7f9f94", "#c8755f", "#8a6f60", PAINTS.blue[0]])),
    when(
      "kind",
      ["tubes", "bells", "stars"],
      hue("metal", "铜和铁", ["#d9ad5c", "#b7b4ae", "#c98f6a", "#d9ad5c"]),
    ),
    hue("paper", "纸条", ["#f5dcae", "#f3b9ab", "#b5d3c6", "#c3cfe2"]),
  ],
  pieces: (v) => [
    ...looks("wind-chimes", { ...v, kind: 0, metal: 0, paper: 0 }, (l, i, detail) => {
      const into = l.solid,
        wood = woodOf(v),
        H = num(v, "tall"),
        W = num(v, "wide"),
        frame = str(v, "frame"),
        r = dice(i * 59 + 3);
      let n = i * 11;
      const bar = (
        w: number,
        d: number,
        a: [number, number, number],
        b: [number, number, number],
        f: [number, number, number],
        c = wood,
      ) =>
        timber(
          {
            size: [w, vec(...a).distanceTo(vec(...b)), d],
            seed: ++n,
            bevel: 0.006,
            wonky: 1.2,
            colours: c,
            detail,
          },
          along(a, b, f),
          into,
        );
      if (frame === "arm")
        limb(
          {
            path: [
              vec(0, -0.08, 0),
              vec(-0.006, H * 0.45, 0),
              vec(0, H * 0.86, 0),
              vec(0.03, H + 0.05, 0),
              vec(0.1, H + 0.07, 0),
              vec(0.165, H + 0.02, 0),
              vec(0.16, H - 0.034, 0),
            ],
            radius: (t) => 0.031 * (1 - 0.52 * t),
            around: detail === 2 ? 5 : 8,
            rows: detail === 2 ? 7 : detail ? 12 : 20,
            colours: wood,
            cap: true,
            seed: i + 1,
          },
          into,
        );
      else {
        for (const s of [1, -1])
          pole(
            into,
            vec(s * (W / 2) + r.of(-0.01, 0.01), -0.08, 0),
            vec(s * (W / 2 - 0.012), H + (frame === "roof" ? 0.06 : 0.045), 0),
            { from: 0.031, to: 0.027, colours: wood, seed: i + s + 2, detail, sides: 8 },
          );
        bar(0.045, 0.04, [-W / 2 - 0.075, H, 0], [W / 2 + 0.075, H + 0.004, 0], [0, 0, 1]);
        if (frame === "torii") {
          /* 上头再一道弯弯的梁，两头翘起来 */
          limb(
            {
              path: [
                vec(-W / 2 - 0.12, H + 0.112, 0),
                vec(-W * 0.25, H + 0.078, 0),
                vec(W * 0.25, H + 0.078, 0),
                vec(W / 2 + 0.12, H + 0.112, 0),
              ],
              radius: () => 0.027,
              around: detail === 2 ? 4 : 7,
              rows: detail === 2 ? 3 : 10,
              colours: wood,
              cap: true,
              seed: i + 6,
            },
            into,
          );
        } else {
          const c = paintOf(str(v, "roof"));
          for (const s of [1, -1])
            for (let k = 0; k < (detail === 2 ? 1 : 2); k++) {
              const step = detail === 2 ? 0.15 : 0.078,
                q = (k + 0.5) * step;
              bar(
                step / 0.88,
                0.018,
                [-W / 2 - 0.11, H + 0.125 - q * 0.52 + (k ? -0.003 : 0.003), s * q],
                [W / 2 + 0.11, H + 0.125 - q * 0.52 + (k ? -0.003 : 0.003), s * q],
                [0, 1, s * 0.52],
                c,
              );
            }
          bar(0.036, 0.02, [-W / 2 - 0.12, H + 0.132, 0], [W / 2 + 0.12, H + 0.132, 0], [0, 1, 0], c);
        }
        /* 角上两根小斜撑 */
        if (detail < 2)
          for (const s of [1, -1])
            bar(
              0.024,
              0.024,
              [s * (W / 2 - 0.01), H - 0.13, 0],
              [s * (W / 2 - 0.115), H - 0.012, 0],
              [0, 0, 1],
            );
      }
    }),
    /* 十串：同一种的十种颜色和长短 */
    ...looks(
      "wind-chimes-hung",
      { kind: v.kind, metal: v.metal, paper: v.paper },
      (l, i, detail) => chime(l.solid, str(v, "kind") as Kind, v, i, detail),
      5,
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 83 + 5),
      W = num(v, "wide"),
      arm = str(v, "frame") === "arm",
      lean = num(v, "lean") * 0.05,
      m = place([arm ? -0.09 : 0, 0, 0], 0, 1, r.of(-lean, lean) * 0.5, r.of(-lean, lean)),
      tint = r.of(0.97, 1.03),
      puts: Put[] = [{ piece: site.seed % LOOKS, m, tint }];
    spots(v).forEach(({ x, y }, k) =>
      puts.push({
        piece: LOOKS + ((site.seed + k) % 5),
        m: m.clone().multiply(place([x, y - 0.004, 0], r.of(-0.4, 0.4), 1.4)),
        tint: r.of(0.97, 1.04),
        part: true,
        split: true,
        joint: "hang",
      }),
    );
    return stand(site, 0.45, {
      puts,
      feet: arm
        ? [{ x: -0.09, z: 0, rx: 0.034, rz: 0.034, bare: 0.1, dark: 0.5 }]
        : [1, -1].map((s) => ({ x: (s * W) / 2, z: 0, rx: 0.034, rz: 0.034, bare: 0.1, dark: 0.5 })),
      blocks: arm
        ? [{ t: "post", x: -0.09, z: 0, r: 0.036, top: num(v, "tall") }]
        : [1, -1].map((s) => ({ t: "post" as const, x: (s * W) / 2, z: 0, r: 0.036, top: num(v, "tall") })),
    });
  },
};

export default rooted(windChimes, { at: 1.4, tall: 1.1, bare: 0.11, around: loose(0.075, 0.45) });
