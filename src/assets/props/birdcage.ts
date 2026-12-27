import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { creep, vine } from "../fences/vine";
import { LOOKS, looks, pole, stand, vec } from "../scenes/common";
import { knob } from "../scenes/posts";
import { bouquet } from "./greens";
import { count, dial, hue, metres, pick } from "./dials";
import { paintOf, PAINTS } from "./parts";
import { loose, rooted } from "./rooted";
import { turn } from "./turn";

/** 笼子的样子：圆顶、尖顶、葫芦腰 */
const domeOf = (form: string, R: number, H: number) => {
  const body = H * 0.56;
  /** 一根竹丝从底到顶：t 是走到几成 */
  return (t: number): [r: number, y: number] => {
    if (form === "bell") {
      /* 下面敞开，腰收一点，顶上圆 */
      const k = smooth(0, 1, t);
      return t < 0.55
        ? [R * (1.06 - 0.16 * Math.sin((t / 0.55) * 1.57)), H * (t / 0.55) * 0.52]
        : [
            R * 0.9 * Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) * (1 - 0.06 * k),
            H * (0.52 + 0.48 * Math.sin(((t - 0.55) / 0.45) * 1.57)),
          ];
    }
    if (form === "peak")
      return t < 0.55
        ? [R, (body * t) / 0.55]
        : [R * (1 - ((t - 0.55) / 0.45) ** 1.25), body + (H - body) * ((t - 0.55) / 0.45)];
    return t < 0.5
      ? [R, (body * t) / 0.5]
      : [R * Math.cos(((t - 0.5) / 0.5) * 1.5708), body + (H - body) * Math.sin(((t - 0.5) / 0.5) * 1.5708)];
  };
};
/** 一只笼子，挂在原点上：顶环在原点，往下长 */
const cage = (l: Lump, v: Values, i: number, detail: Detail, sit = false) => {
  const into = l.solid,
    plain = detail === 2,
    R = num(v, "fat"),
    H = num(v, "tall"),
    form = str(v, "form"),
    wire: WoodInk = paintOf(str(v, "wire")),
    at = domeOf(form, R, H),
    drop = sit ? 0 : 0.06,
    y0 = sit ? 0 : -drop - H,
    n = plain ? 7 : num(v, "bars"),
    rod = (path: T.Vector3[], r: number, rows: number, around = detail ? 3 : 4) =>
      limb({ path, radius: () => r, around, rows, colours: wire, stuff: "plaster" }, into),
    c = ink(wire.base),
    light = ink(wire.light);
  /* 底盘：一圈厚边的浅碟 */
  turn(
    {
      steps: [
        { r: R * 0.9, y: y0 - 0.026 },
        { r: R * 1.1, y: y0 - 0.02 },
        { r: R * 1.13, y: y0 - 0.002 },
        { r: R * 1.1, y: y0 + 0.012 },
        { r: R * 1.0, y: y0 + 0.012, rib: 0 },
        { r: 0, y: y0 + 0.008 },
      ],
      sides: plain ? 8 : 16,
      rib: 0,
      wobble: 0.004,
      face: (m) => blend(blend(c, light, smooth(0, 1, m.y) * 0.7), ink(wire.shade), smooth(0, -1, m.y) * 0.6),
      edge: () => light,
      stuff: "plaster",
      round: 0.85,
      seed: i,
      detail,
    },
    into,
  );
  /* 竹丝，正面留出门的地方也照样有，门框压在上头 */
  const steps = plain ? 4 : 8;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2,
      path = Array.from({ length: steps + 1 }, (_, j) => {
        const [r, y] = at(Math.min(0.985, j / steps));
        return vec(Math.sin(a) * r, y0 + y, Math.cos(a) * r);
      });
    rod(path, plain ? 0.0075 : 0.0052, steps);
  }
  /* 横着的两道箍 */
  for (const t of plain ? [0.52] : [0.26, 0.52]) {
    const [r, y] = at(t),
      m = plain ? 8 : 18;
    rod(
      Array.from({ length: m + 1 }, (_, j) =>
        vec(Math.sin((j / m) * 6.2832) * r, y0 + y, Math.cos((j / m) * 6.2832) * r),
      ),
      0.0066,
      m,
    );
  }
  knob(into, [0, y0 + H + 0.004, 0], 0.017, wire.base, "plaster", detail, i);
  if (!sit) {
    /* 顶上一只环，一截链子挂到钩上 */
    rod(
      Array.from({ length: 9 }, (_, j) =>
        vec(Math.sin((j / 8) * 6.2832) * 0.017, y0 + H + 0.034 + Math.cos((j / 8) * 6.2832) * 0.017, 0),
      ),
      0.0045,
      8,
    );
    rod([vec(0, y0 + H + 0.05, 0), vec(0, 0.006, 0)], 0.0042, 1);
  }
  if (!plain) {
    /* 小门：正面一块拱形的框，有时候敞着 */
    const [r] = at(0.2),
      w = R * 0.36,
      h = H * 0.36,
      z = r + 0.004,
      open = str(v, "door") === "open",
      frame = [
        vec(-w, 0, 0),
        vec(-w, h * 0.62, 0),
        vec(-w * 0.6, h * 0.94, 0),
        vec(0, h * 1.04, 0),
        vec(w * 0.6, h * 0.94, 0),
        vec(w, h * 0.62, 0),
        vec(w, 0, 0),
      ],
      m = open
        ? place([-w, y0 + 0.02, z - 0.006], -1.9).multiply(place([w, 0, 0]))
        : place([0, y0 + 0.02, z]),
      one = new Solid(),
      into2 = (path: T.Vector3[], thick: number, rows: number) =>
        limb({ path, radius: () => thick, around: 4, rows, colours: wire, stuff: "plaster" }, one);
    into2(frame, 0.0062, detail ? 6 : 12);
    into2([frame[0], frame[6]], 0.0062, 1);
    if (!detail) for (const x of [-0.34, 0.34]) into2([vec(x * w, 0, 0), vec(x * w, h, 0)], 0.0042, 1);
    into.add(one, m);
  }
  /* 笼里 */
  const inside = str(v, "inside");
  if (inside === "open") {
    const y = y0 + H * 0.3;
    if (!plain)
      limb(
        {
          path: [vec(-R * 0.94, y, 0), vec(R * 0.94, y, 0)],
          radius: () => 0.007,
          around: 5,
          rows: 1,
          colours: { base: "#b98a63", light: "#dcb288", shade: "#8b6449" },
        },
        into,
      );
  } else if (inside === "flowers") {
    /* 里头种满了花，几绺藤从笼子缝里钻出来 */
    bouquet(
      {
        at: vec(0, y0 + 0.03, 0),
        size: [R * 0.92, H * 0.34, R * 0.92],
        leaf: R * 0.56,
        count: plain ? 9 : 16,
        blooms: 8,
        bloom: str(v, "bloom"),
        seed: i * 3 + 1,
        detail,
      },
      l,
    );
    if (!plain)
      for (const [a, long] of [
        [0.7, 0.24],
        [2.9, 0.17],
        [5.0, 0.2],
      ])
        vine(
          l,
          {
            grips: Array.from({ length: 6 }, (_, j) => {
              const t = j / 5,
                out = vec(Math.sin(a), 0, Math.cos(a));
              return t < 0.3
                ? {
                    p: out
                      .clone()
                      .multiplyScalar(R * (0.9 + 0.9 * t))
                      .setY(y0 + 0.03 - 0.02 * t),
                    n: vec(out.x * 0.4, 1, out.z * 0.4).normalize(),
                  }
                : {
                    p: out
                      .clone()
                      .multiplyScalar(R * 1.17)
                      .setY(y0 + 0.02 - (long * (t - 0.3)) / 0.7),
                    n: out,
                  };
            }),
            hang: true,
            dense: 0.9,
            shoots: 0,
            thick: 0.0055,
            seed: i * 5 + Math.round(a * 3),
            detail,
          },
          {
            leaf: 0.05,
            ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
            bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
            bloom: 0.2,
            petal: str(v, "bloom"),
          },
        );
  } else if (inside === "candle") {
    /* 三支高低不齐的蜡烛 */
    for (const [x, z, h] of [
      [0, 0, 0.42],
      [0.42, 0.24, 0.28],
      [-0.4, 0.3, 0.34],
    ]) {
      const one = new Solid(),
        wax = ink("#fbeed4"),
        r = R * 0.17;
      turn(
        {
          steps: [
            { r, y: 0 },
            { r: r * 1.02, y: H * h * 0.5, edge: 0 },
            { r: r * 0.96, y: H * h },
            { r: r * 0.6, y: H * h - 0.003, rib: 0 },
            { r: 0, y: H * h - 0.004 },
          ],
          sides: plain ? 6 : 9,
          rib: 0,
          wobble: 0.02,
          face: (m) => blend(wax, ink("#e2c39a"), smooth(0.4, -0.6, m.x)),
          edge: () => ink("#fffaf0"),
          stuff: "plaster",
          round: 0.8,
          seed: i,
          detail,
        },
        one,
      );
      into.add(one, place([x * R, y0 + 0.01, z * R]));
      /* 小火苗 */
      const flame = new Solid();
      turn(
        {
          steps: [
            { r: 0.002, y: 0, edge: 0 },
            { r: 0.0085, y: 0.012, edge: 0 },
            { r: 0.006, y: 0.024, edge: 0 },
            { r: 0.0005, y: 0.038 },
          ],
          sides: 6,
          rib: 0,
          wobble: 0,
          face: () => ink("#ffd184"),
          edge: () => ink("#ffe6b0"),
          stuff: "glow",
          round: 1,
          seed: 1,
          detail: 2,
        },
        flame,
      );
      into.add(flame, place([x * R, y0 + 0.01 + H * h, z * R]));
    }
  }
};

/** 杆子：弯头的木杆，钩子在哪 */
const hookOf = (v: Values) => ({ x: num(v, "fat") + 0.085, y: num(v, "up") + num(v, "tall") + 0.075 });
/** 鸟笼：挂在弯头杆子上的，或者搁在小圆凳上。里头停着鸟、种着花、点着蜡烛 */
const birdcage: Asset = {
  id: "birdcage",
  name: "鸟笼",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 2,
  sways: true,
  habit: { give: 0.4, hz: 2.8, hush: 0.09, rustle: 0.3 },
  staging: { as: ["near", "pair"], mood: ["garden", "festival", "east", "village", "town"], wide: 0.28 },
  knobs: [
    pick("mount", "怎么放", { hang: "挂在杆子上", stool: "搁在小圆凳上" }, ["hang", "hang", "stool"]),
    metres("up", "笼子离地多高", [0.1, 0.9], 0.42, [0.32, 0.54]),
    metres("fat", "笼子多大", [0.07, 0.22], 0.125, [0.11, 0.15]),
    metres("tall", "笼子多高", [0.14, 0.5], 0.3, [0.25, 0.36]),
    pick("form", "笼顶", { dome: "圆顶", peak: "尖顶", bell: "钟形" }),
    count("bars", "几根竖条", [8, 24], 14, [12, 18]),
    pick("inside", "笼里", { flowers: "种满了花", candle: "几支蜡烛", open: "空的，留着栖木" }, [
      "flowers",
      "flowers",
      "candle",
      "open",
    ]),
    pick("door", "小门", { shut: "关着", open: "敞着" }),
    dial("lean", "杆子歪多少", [0, 1], 0.3, [0, 0.8]),
    hue("wire", "笼子", ["#d9b066", "#f2e6cf", "#8fae9b", "#93a9bd", "#7a6f70", "#d9b066", "#d99a8c"]),
    hue("wood", "木头", ["#b38860", "#b38860", "#8f6a50", "#a89a88", PAINTS.cream[0]]),
    hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0", "#ec8a72"]),
  ],
  /* 前四种是杆子（或者连凳带笼），后四种是挂着的笼子 */
  pieces: (v) => [
    ...looks("birdcage", v, (l, i, detail) => {
      const into = l.solid,
        wood = paintOf(str(v, "wood"));
      if (str(v, "mount") === "stool") {
        const h = Math.min(0.3, num(v, "up") * 0.62),
          R = num(v, "fat") * 1.28,
          one = new Solid();
        turn(
          {
            steps: [
              { r: R * 0.94, y: 0 },
              { r: R, y: 0.005 },
              { r: R, y: 0.026 },
              { r: R * 0.95, y: 0.032, rib: 0 },
              { r: 0, y: 0.032 },
            ],
            sides: detail === 2 ? 8 : 14,
            rib: 0.002,
            face: (n, _p, luck) =>
              blend(
                blend(ink(wood.base), ink(wood.light), smooth(0, 1, n.y) * 0.6),
                ink(wood.shade),
                smooth(0, -1, n.y) * 0.6,
              ).multiplyScalar(0.97 + luck * 0.06),
            edge: () => ink(wood.light),
            stuff: "wood",
            round: 0.5,
            seed: i,
            detail,
          },
          one,
        );
        into.add(one, place([0, h - 0.032, 0]));
        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + 0.5;
          pole(
            into,
            vec(Math.cos(a) * R * 0.98, -0.05, Math.sin(a) * R * 0.98),
            vec(Math.cos(a) * R * 0.55, h - 0.02, Math.sin(a) * R * 0.55),
            { from: 0.018, to: 0.02, colours: wood, seed: i + k, detail, sides: 6 },
          );
        }
        const one2: Lump = { solid: new Solid(), leafy: l.leafy };
        cage(one2, v, i, detail, true);
        into.add(one2.solid, place([0, h + 0.024, 0]));
        /* 叶子是直接加进去的，也抬上去 */
        for (let k = 1; k < l.leafy.pos.length; k += 3) l.leafy.pos[k] += h + 0.024;
        for (let k = 1; k < l.leafy.hub.length; k += 4) l.leafy.hub[k] += h + 0.024;
        return;
      }
      const { x, y } = hookOf(v),
        r = 0.028;
      /* 弯头的杆：直着上去，顶上绕出一道弯 */
      limb(
        {
          path: [
            vec(0, -0.08, 0),
            vec(-0.004, y * 0.4, 0),
            vec(0, y * 0.82, 0),
            vec(x * 0.16, y + 0.1, 0),
            vec(x * 0.62, y + 0.135, 0),
            vec(x, y + 0.07, 0),
            vec(x, y + 0.012, 0),
          ],
          radius: (t) => r * (1 - 0.5 * t),
          around: detail === 2 ? 5 : 8,
          rows: detail === 2 ? 7 : detail ? 12 : 22,
          colours: wood,
          cap: true,
          seed: i + 1,
        },
        into,
      );
      if (detail < 2 && i % 2)
        vine(
          l,
          {
            grips: creep(
              (a, q) => {
                const e = 0.5 + a / 0.03;
                return q > y * 0.62
                  ? undefined
                  : { p: vec(Math.sin(e) * r, q, Math.cos(e) * r), n: vec(Math.sin(e), 0, Math.cos(e)) };
              },
              { u: 0, v: 0.01, heading: 1.25, length: y * 0.55, wander: 0.2, seed: i + 5 },
            ),
            dense: 0.8,
            shoots: 0,
            thick: 0.0055,
            seed: i + 3,
            detail,
          },
          {
            leaf: 0.055,
            ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
            bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
            bloom: 0.35,
            petal: str(v, "bloom"),
          },
        );
    }),
    ...looks("birdcage-hung", { ...v, up: 0, lean: 0, mount: 0, wood: 0 }, (l, i, detail) =>
      cage(l, v, i, detail),
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 79 + 3),
      i = site.seed % LOOKS,
      hang = str(v, "mount") === "hang",
      { x, y } = hookOf(v),
      lean = num(v, "lean") * 0.07,
      R = num(v, "fat"),
      m = place([hang ? -x * 0.55 : 0, 0, 0], 0, 1, r.of(-lean, lean) * 0.5, hang ? r.of(-lean, lean) : 0),
      tint = r.of(0.97, 1.03),
      candle = str(v, "inside") === "candle",
      stool = Math.min(0.3, num(v, "up") * 0.62);
    return stand(site, 0.35, {
      puts: [
        { piece: i, m, tint, lie: !hang },
        ...(hang
          ? [
              {
                piece: LOOKS + i,
                m: m.clone().multiply(place([x, y + 0.014, 0], r.of(-0.5, 0.5))),
                tint,
                part: true,
                split: true,
                joint: "hang" as const,
              },
            ]
          : []),
      ],
      feet: [
        hang
          ? { x: -x * 0.55, z: 0, rx: 0.032, rz: 0.032, bare: 0.1, dark: 0.5 }
          : { x: 0, z: 0, rx: R * 1.2, rz: R * 1.2, bare: 0.08, dark: 0.45 },
      ],
      blocks: hang
        ? [{ t: "post", x: -x * 0.55, z: 0, r: 0.035, top: y }]
        : [{ t: "post", x: 0, z: 0, r: R * 1.25, top: stool + num(v, "tall") * 0.8 }],
      lamps: candle
        ? [
            {
              x: hang ? x * 0.45 : 0,
              y: hang ? num(v, "up") + 0.12 : stool + 0.15,
              z: 0,
              r: 0.7,
              colour: "#ffc46b",
              power: 0.55,
              body: R,
            },
          ]
        : [],
    });
  },
};

export default rooted(birdcage, { at: 1.4, tall: 1.1, bare: 0.11, around: loose(0.075) });
