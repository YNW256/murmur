import * as T from "three";
import { blend, dice, ink, lump, place, Solid, type Lump } from "../../engine/kit/clay";
import { plank, type WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Foot,
  type Knob,
  type Values,
} from "../../engine/things/types";
import { wreath } from "../winter/street-lamp";
import { tones, woodPair } from "./dress";
import { block, board, nick, pillow, type StoneTone } from "./hew";
import { BARE } from "./edging";
import { onSite, FEW } from "./spot";
import { vine } from "./vine";
import { vineKnobs, vineLook } from "./wall-kit";
import { bow, FENCE, log, plate, turned } from "./wood";

/** 铁箍：发旧的铁，偏暖的灰褐 */
const IRON: StoneTone = { base: "#96897f", light: "#aa9c90", shade: "#6f666a", edge: "#c2b4a6" },
  ROCK: StoneTone = { base: "#bfb1a4", light: "#d6c8b7", shade: "#968f94", edge: "#e2d4c3" },
  THICK = 0.036,
  POST = 0.068;
const wood = (v: Values) => tones(str(v, "wood"), str(v, "light")),
  /** 门扇刷了漆就是漆的颜色，没动过就跟着木头走 */
  painted = (v: Values): WoodInk => {
    const c = str(v, "door");
    return c === FENCE.base ? wood(v) : tones(c, "#" + blend(ink(c), ink("#fff3dc"), 0.42).getHexString());
  };
/** 门柱多粗：石头垒的要粗一圈 */
const girth = (v: Values) => POST * num(v, "post") * (str(v, "stand") === "stone" ? 1.3 : 1);
/** 门头要架得过人，柱子就高出去一截 */
const rise = (v: Values) => ({ none: 1, vine: 1.06, beam: 1.5, roof: 1.46 })[str(v, "over")] ?? 1;

/** 木门上的一片色块：心形、圆的小窗。朝前后都看得见 */
const inlay = (
  into: Solid,
  rim: [number, number][],
  at: [number, number],
  z: number,
  c: T.Color,
  open: number,
) => {
  for (const q of [1, -1]) {
    const put = (x: number, y: number) =>
        into.put({ p: [at[0] + x, at[1] + y, q * z], n: [0, 0, q], ink: c, skin: [x, y], open }, "wood", 5),
      mid = put(0, 0),
      ids = rim.map(([x, y]) => put(x, y));
    ids.forEach((k, i) => {
      const n = ids[(i + 1) % ids.length];
      if (q > 0) into.tri(mid, k, n);
      else into.tri(mid, n, k);
    });
  }
};
const HEART = Array.from({ length: 18 }, (_, i): [number, number] => {
    const a = (i / 18) * Math.PI * 2 + Math.PI / 2,
      s = Math.sin(a);
    return [
      Math.cos(a) * Math.abs(Math.cos(a)) ** 0.12 * 0.98,
      s * 0.86 + 0.34 * Math.sqrt(Math.abs(Math.cos(a))) - 0.2,
    ];
  }),
  ROUND = Array.from({ length: 14 }, (_, i): [number, number] => [
    Math.cos((i / 14) * 6.2832),
    Math.sin((i / 14) * 6.2832),
  ]);

/** 门扇：门轴在 x=0，往 x 正的那边伸出去 */
const doorLeaf = (v: Values, i: number, detail: Detail): Lump => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 83 + 9),
    tall = num(v, "tall"),
    wide = num(v, "wide"),
    half = wide / 2,
    colours = painted(v),
    iron = { ...IRON, base: str(v, "iron") },
    kind = str(v, "build"),
    form = str(v, "top"),
    n = num(v, "planks"),
    low = 0.03,
    top = tall * 1.02,
    lift = Math.min(half, tall * 0.6) * num(v, "arch"),
    bevel = detail === 2 ? 0.002 : 0.0045,
    /** 门顶在这里多高 */
    curve = (x: number) => {
      const u = Math.min(1, Math.abs((x - half) / half));
      if (form === "flat") return top * 0.97;
      if (form === "peak") return top + 0.03 - lift * 0.95 * u;
      if (form === "dip") return top - lift * 0.8 * (1 - u * u);
      return top - lift * (1 - Math.sqrt(1 - Math.min(0.94, u) ** 2));
    },
    /* 栅条中间留着缝；上半截透空的，门板只到半腰 */
    gap = kind === "slats" ? 0.3 : 0,
    waist = kind === "open" ? tall * 0.55 : Infinity,
    /** 一根横的、斜的木条：从 a 到 b，贴在正面（z 正）或背面 */
    bar = (a: [number, number], b: [number, number], w: number, t: number, z: number, seed: number) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      into.add(
        plank({ size: [long, w, t], bevel, wonky: 0.05, seed, colours, plain: detail === 2 }),
        place([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], 0, 1, 0, Math.atan2(b[1] - a[1], b[0] - a[0])),
      );
    };
  /* 前六个骰子是柱子用掉的 */
  for (let k = 0; k < 4; k++) r();
  let x = 0;
  const parts = Array.from({ length: n }, () => r.of(0.86, 1.14)),
    sum = parts.reduce((a, b) => a + b, 0);
  parts.forEach((part, k) => {
    const pitch = (wide * part) / sum,
      w = pitch * (1 - gap),
      mid = x + pitch / 2,
      up = (q: number) => Math.min(waist, curve(q)),
      /* 门顶用几段短直线拼，每块门板的头尾都落在弧上，相邻两块才对得齐 */
      m = waist < 9 || form === "flat" || form === "dip" ? 1 : detail === 0 ? 4 : detail === 1 ? 2 : 1,
      g = 0.0016,
      arc = Array.from({ length: m + 1 }, (_, j): [number, number] => {
        const t = 1 - j / m;
        return [w * (t - 0.5) + (t === 1 ? -g : t === 0 ? g : 0), up(mid + w * (t - 0.5))];
      });
    into.add(
      plate({
        outline: [[-w / 2 + g, low], [w / 2 - g, low], ...arc],
        thick: THICK,
        bevel,
        seed: i * 31 + k,
        colours,
      }),
      place([mid, 0, r.of(-0.0025, 0.0025)]),
    );
    x += pitch;
  });
  if (kind === "slats") {
    /* 栅条门：前后都看得见的两道横档 */
    for (const f of [0.24, 0.7])
      bar([0.004, tall * f], [wide - 0.004, tall * f], 0.05, 0.02, -THICK / 2 - 0.008, i + f * 10);
  } else {
    /* 板缝后面垫一层暗的，不透光 */
    const lid = (q: number) => Math.min(waist, curve(q)) - 0.014;
    if (form !== "dip")
      into.add(
        plate({
          outline: [
            [0.012, low + 0.012],
            [wide - 0.012, low + 0.012],
            ...[0.97, 0.75, 0.5, 0.25, 0.03].map((t): [number, number] => [wide * t, lid(wide * t)]),
          ],
          thick: THICK * 0.4,
          bevel: 0.001,
          seed: 2,
          colours: { base: colours.shade, light: colours.shade, shade: colours.shade },
        }),
      );
    /* 背后两道横档把门板连起来 */
    if (detail < 2)
      for (const f of [0.24, 0.68])
        if (tall * f < waist)
          into.add(
            plank({ size: [wide * 0.9, 0.055, 0.022], bevel: 0.004, seed: i + f * 10, colours }),
            place([half, tall * f, -THICK / 2 - 0.009]),
          );
  }
  /* 正面的框和斜撑 */
  const front = THICK / 2 + 0.008,
    braced = kind === "brace" || kind === "slats";
  if (kind === "brace")
    for (const f of [0.2, 0.7])
      bar([0.006, tall * f], [wide - 0.006, tall * f], 0.062, 0.02, front, i * 3 + f * 10);
  if (braced) {
    const z = kind === "brace" ? front : -front - 0.0005;
    bar(
      [0.03, tall * (kind === "brace" ? 0.235 : 0.27)],
      [wide - 0.03, tall * (kind === "brace" ? 0.665 : 0.67)],
      0.054,
      0.019,
      z,
      i * 3 + 7,
    );
  }
  if (waist < 9) {
    /* 上半截：一圈框，中间几根细条 */
    const m = [12, 8, 5][detail],
      frame = Array.from({ length: m + 1 }, (_, k) => {
        const q = 0.02 + ((wide - 0.04) * k) / m;
        return new T.Vector3(q, curve(q) - 0.02, 0);
      });
    bow(
      {
        path: frame,
        wide: 0.042,
        thick: THICK * 0.9,
        flat: new T.Vector3(0, 0, 1),
        bevel,
        seed: i + 60,
        colours,
      },
      into,
    );
    bar([0, waist], [wide, waist], 0.045, THICK * 1.12, 0, i + 61);
    for (const q of [0.019, wide - 0.019])
      bar([q, waist - 0.02], [q, curve(q) - 0.008], 0.038, THICK * 0.9, 0, i + 62);
    const bars = Math.max(2, n - 2);
    for (let k = 0; k < bars; k++) {
      const q = (wide * (k + 1)) / (bars + 1);
      bar([q, waist], [q, curve(q) - 0.024], 0.02, 0.018, 0, i * 5 + k + 63);
    }
  }
  /* 铁箍：一头包在门轴上，另一头圆圆的，各有一颗铆钉 */
  const long = wide * num(v, "strap"),
    lift2 = kind === "brace" ? 0.018 : 0;
  for (const f of kind === "brace" ? [0.2, 0.7] : waist < 9 ? [0.16, 0.44] : [0.24, 0.68]) {
    const y = tall * f,
      z = THICK / 2 + 0.004 + lift2;
    into.add(
      block(
        {
          half: [long / 2, 0.021, 0.0065],
          knocks: [4, 4, 0][detail],
          depth: 0.008,
          weigh: (e) => (Math.abs(e.z) < 0.3 && e.x > 0 ? 1.4 : Math.abs(e.z) < 0.3 ? 0.4 : 0),
          seed: 3 + i,
        },
        iron,
        { bevel: detail === 2 ? 0 : 0.0028, foot: 0.15, stuff: "plaster" },
      ),
      place([long / 2 - 0.006, y, z]),
    );
    into.add(
      block({ half: [0.011, 0.031, 0.011], knocks: 0, depth: 0, seed: 5 }, iron, {
        bevel: 0,
        foot: 0.15,
        stuff: "plaster",
      }),
      place([-0.001, y, z + 0.002]),
    );
    if (detail < 2)
      for (const u of [0.16, 0.86])
        turned(
          {
            profile: [
              [0.0088, 0],
              [0.0075, 0.004],
              [0, 0.0062],
            ],
            around: 7,
            stuff: "plaster",
            base: iron.base,
            light: iron.edge,
            m: new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(long * u, y, z + 0.006),
          },
          into,
        );
  }
  /* 把手，两面都有：圆木球、铁环、一根竖着的木条 */
  const grip = str(v, "grip"),
    hold = Math.min(tall * 0.5, waist - 0.07),
    out = THICK / 2;
  for (const q of detail === 2 ? [1] : [1, -1]) {
    if (grip === "bar") {
      into.add(
        plank({
          size: [0.13, 0.024, 0.02],
          bevel: 0.004,
          seed: 9,
          colours: tones(FENCE.light, "#ecd2a6"),
          plain: detail === 2,
        }),
        place([wide * 0.87, hold + 0.02, q * (out + 0.02)], 0, 1, 0, Math.PI / 2),
      );
      continue;
    }
    const knob = grip === "knob";
    turned(
      {
        profile: knob
          ? [
              [0.021, 0],
              [0.021, 0.006],
              [0.011, 0.009],
              [0.011, 0.016],
              [0.023, 0.022],
              [0.027, 0.033],
              [0.02, 0.044],
              [0, 0.048],
            ]
          : [
              [0.02, 0],
              [0.019, 0.007],
              [0.01, 0.012],
              [0.009, 0.02],
              [0, 0.021],
            ],
        around: [12, 9, 6][detail],
        stuff: knob ? "wood" : "plaster",
        base: knob ? FENCE.light : iron.base,
        light: knob ? "#ecd2a6" : iron.edge,
        m: new T.Matrix4()
          .makeRotationX((q * Math.PI) / 2)
          .setPosition(wide * 0.86, hold + (knob ? 0 : 0.03), q * out),
      },
      into,
    );
    if (!knob)
      turned(
        {
          profile: Array.from({ length: 7 }, (_, k): [number, number] => {
            const a = (k / 6) * Math.PI * 2 + Math.PI;
            return [0.029 + Math.cos(a) * 0.0055, Math.sin(a) * -0.0055];
          }).reverse(),
          around: [14, 10, 6][detail],
          stuff: "plaster",
          base: iron.base,
          light: iron.edge,
          m: new T.Matrix4()
            .makeRotationX(q * (Math.PI / 2 - 0.12))
            .setPosition(wide * 0.86, hold + 0.004, q * (out + 0.012)),
        },
        into,
      );
  }
  /* 门上开的小窗、挂的花环 */
  const hang = str(v, "hang"),
    heart = tall * (form === "dip" ? 0.5 : 0.62);
  if ((hang === "heart" || hang === "round") && kind !== "slats" && waist > 9) {
    const k = Math.min(0.062, wide * 0.14),
      shape = hang === "heart" ? HEART : ROUND,
      grown = (e: number): [number, number][] => shape.map(([a, b]) => [a * (k + e), b * (k + e)]),
      z = THICK / 2;
    inlay(into, grown(0.011), [half, heart], z + 0.0036, blend(ink(colours.light), ink("#fff2d8"), 0.35), 1);
    inlay(into, grown(0), [half, heart], z + 0.0052, blend(ink(colours.shade), ink("#43333c"), 0.45), 0.7);
  }
  if (hang === "wreath")
    wreath(l, place([half, Math.min(heart, waist - 0.04), THICK / 2 + 0.02 + lift2], 0), {
      size: Math.min(0.1, wide * 0.21),
      leaf: "#7fb068",
      bow: str(v, "petal"),
      berry: str(v, "petal"),
      detail,
      seed: i + 1,
    });
  return l;
};

/** 两根门柱和门头 */
const frame = (v: Values, i: number, detail: Detail): Lump => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 83 + 9),
    tall = num(v, "tall"),
    half = num(v, "wide") / 2,
    thin = girth(v),
    colours = wood(v),
    stand = str(v, "stand"),
    over = str(v, "over"),
    up = rise(v),
    X = half + thin * 1.04 + 0.006,
    bevel = detail === 2 ? 0 : 0.0045,
    square = (size: V, m: T.Matrix4, seed: number, c = colours) =>
      into.add(
        board({ half: size, knocks: detail === 0 ? 3 : 0, depth: 0.007, weigh: nick, seed }, c, {
          bevel,
          foot: 0.3,
        }),
        m,
      );
  for (const q of [-1, 1]) {
    const h = tall * up * r.of(0.9, 0.98),
      spin = r() * 6.28,
      lean = -q * r.of(0.005, 0.03) * (over === "none" ? 1 : 0.15);
    if (stand === "log")
      into.add(
        log({
          r: thin,
          h: over === "beam" || over === "roof" ? tall * up * 0.96 : h,
          seed: i * 11 + q + 4,
          detail,
          colours,
          sunk: 0.14,
          taper: 0.03,
        }),
        place([q * X, 0, 0], spin, 1, 0, lean),
      );
    else if (stand === "square") {
      const H = over === "beam" || over === "roof" ? tall * up * 0.96 : h;
      square(
        [thin * 0.84, (H + 0.12) / 2, thin * 0.84],
        place([q * X, H / 2 - 0.06, 0], (r() - 0.5) * 0.08, 1, 0, lean),
        i * 7 + q + 3,
      );
      if (over === "none" || over === "vine") {
        square([thin * 1.2, 0.017, thin * 1.2], place([q * X, H + 0.014, 0], (r() - 0.5) * 0.14), i + q + 20);
        turned(
          {
            profile: [
              [thin * 0.94, 0],
              [thin * 0.2, thin * 0.55],
              [0, thin * 0.56],
            ],
            around: 4,
            stuff: "wood",
            base: colours.base,
            light: colours.light,
            m: place([q * X, H + 0.03, 0], Math.PI / 4),
          },
          into,
        );
      }
    } else {
      /* 石头垒的：四五块摞起来，宽窄略有出入，顶上一块大一圈的平石 */
      const H = over === "none" ? h * 1.02 : tall * (over === "vine" ? 1.02 : 0.62),
        n = Math.max(3, Math.round(H / 0.15));
      let y = -0.07;
      for (let k = 0; k < n; k++) {
        const to = (H * (k + 1)) / n,
          last = k === n - 1 && H > tall * 0.8,
          y1 = last ? to : to,
          w = thin * r.of(0.93, 1.05) * (last ? 1.24 : 1),
          y0 = last ? to - 0.055 : y;
        if (last && to - 0.055 > y)
          into.add(
            block(
              {
                half: [thin * 0.96, (y0 - y) / 2 + 0.003, thin * 0.96],
                knocks: [7, 4, 0][detail],
                depth: 0.009,
                weigh: pillow,
                seed: i * 17 + k + q + 90,
              },
              ROCK,
              { bevel, foot: 0.3 },
            ),
            place([q * X, (y0 + y) / 2, 0], (r() - 0.5) * 0.1),
          );
        into.add(
          block(
            {
              half: [w, (y1 - y0) / 2 + 0.001, w * r.of(0.95, 1.03)],
              knocks: [8, 4, 0][detail],
              depth: 0.011,
              weigh: pillow,
              seed: i * 17 + k * 3 + q + 40,
            },
            ROCK,
            { bevel, foot: 0.3 },
          ),
          place([q * X, (y1 + y0) / 2, 0], (r() - 0.5) * 0.12),
        );
        y = to;
      }
      /* 有门头的，石墩上再立一根木柱 */
      if (over === "beam" || over === "roof")
        square(
          [thin * 0.56, (tall * up * 0.96 - H) / 2 + 0.02, thin * 0.56],
          place([q * X, (tall * up * 0.96 + H) / 2, 0]),
          i * 7 + q + 3,
        );
    }
  }
  const y = tall * up * 0.96;
  if (over === "beam" || over === "roof") {
    /* 横梁：两头伸出去一截 */
    const reach = X + thin * (over === "beam" ? 2.3 : 1.7),
      fat = POST * 0.62;
    into.add(
      plank({
        size: [reach * 2, fat * 1.7, fat * 1.55],
        bevel: 0.008,
        wonky: 0.1,
        seed: i + 70,
        colours,
        plain: detail === 2,
      }),
      place([0, y - (over === "beam" ? 0.01 : 0.03), 0], 0, 1, 0, r.of(-0.012, 0.012)),
    );
    if (over === "beam")
      into.add(
        plank({
          size: [X * 2 + thin * 0.6, fat * 1.05, fat],
          bevel: 0.006,
          wonky: 0.1,
          seed: i + 71,
          colours,
          plain: detail === 2,
        }),
        place([0, y - fat * 2.6, 0], 0, 1, 0, r.of(-0.012, 0.012)),
      );
  }
  if (over === "roof") {
    /* 小屋檐：前后两坡，一坡两块长木板搭着，脊上压一根 */
    const c = tones("#9a6f5c", "#c29a80"),
      reach = X + thin * 2.1,
      ridge = y + 0.105;
    for (const q of [1, -1]) {
      for (const [k, t] of [0.72, 0.28].entries())
        into.add(
          plank({
            size: [reach * 2 * r.of(0.98, 1.02), 0.02, 0.112],
            bevel: 0.0055,
            wonky: 0.06,
            seed: i * 9 + k + q * 3 + 80,
            colours: c,
            plain: detail === 2,
          }),
          place(
            [r.of(-0.008, 0.008), ridge - 0.012 - t * 0.115 + k * 0.012, q * (0.012 + t * 0.165)],
            0,
            1,
            q * 0.58,
          ),
        );
      for (const s of [-1, 1])
        square(
          [0.016, 0.075, 0.016],
          place([s * X, y + 0.02, q * 0.075], 0, 1, q * -0.95),
          i + s + q * 2 + 95,
        );
    }
    into.add(
      plank({
        size: [reach * 2.04, 0.034, 0.05],
        bevel: 0.008,
        seed: i + 99,
        colours: c,
        plain: detail === 2,
      }),
      place([0, ridge + 0.004, 0]),
    );
  }
  if (over === "vine") {
    /* 花藤拱：一道弯梁跨在两根柱子上，藤从一边爬过去 */
    const spring = tall * 0.96,
      high = Math.min(0.42, X * 0.98),
      arc = (t: number, g = 0) => {
        const a = Math.PI * (1 - t);
        return new T.Vector3(Math.cos(a) * (X + g), spring + Math.sin(a) * (high + g), 0);
      },
      m = [15, 10, 7][detail];
    bow(
      {
        path: Array.from({ length: m + 1 }, (_, k) => arc(k / m)),
        wide: 0.046,
        thick: 0.046,
        flat: new T.Vector3(0, 0, 1),
        bevel: detail === 2 ? 0.0001 : 0.0055,
        seed: i + 50,
        colours,
      },
      into,
    );
    const look = vineLook(v, 0.092),
      side = i % 2 ? 1 : -1;
    for (const [k, [from, to, face]] of (
      [
        [-0.5, 0.94, 1],
        [-0.12, 0.7, -1],
        [1.42, 0.5, 1],
      ] as const
    ).entries()) {
      const n = Math.max(6, Math.round(Math.abs(to - from) * 17));
      vine(
        l,
        {
          grips: Array.from({ length: n }, (_, e) => {
            const t = from + ((to - from) * e) / (n - 1),
              q = Math.min(1, Math.max(0, t)),
              /* 还没到拱上：贴着柱子往上 */
              down = (t < 0 ? -t : t > 1 ? t - 1 : 0) * spring * 1.9,
              w = Math.sin(e * 0.9 + k),
              p = arc(q, 0.024 + 0.008 * w),
              out = arc(q, 1).sub(arc(q)).normalize(),
              n3 = down
                ? new T.Vector3((q < 0.5 ? -1 : 1) * 0.5, 0, face)
                : out.multiplyScalar(0.85 + 0.3 * w).add(new T.Vector3(0, 0, face * (0.75 - 0.3 * w)));
            p.y -= down;
            p.z += face * (down ? thin * 0.95 : 0.028);
            p.x *= side;
            n3.x *= side;
            return { p, n: n3.normalize() };
          }),
          seed: i * 40 + k,
          detail,
          dense: 1.1,
          shoots: 2.6,
          sprig: 0.12,
          thick: 0.009,
        },
        look,
      );
    }
  }
  return l;
};
type V = [number, number, number];

const only = (key: string, ...is: string[]) => ({ needs: { key, is } });
/** 小木门：两根柱子，中间一扇板门，两道铁箍，一个把手。门顶、门扇、柱子、门头都有好几种做法 */
export const gate: Asset = {
  id: "gate",
  name: "小木门",
  group: "fence",
  place: "point",
  span: 0.36,
  styles: [
    { name: "带小屋檐", values: { over: "roof", hang: "heart", door: "#8fb0b4" } },
    { name: "花藤拱", values: { over: "vine", build: "slats", stand: "square", top: "peak" } },
    { name: "石柱园门", values: { stand: "stone", build: "open", door: "#e4dac7" } },
  ],
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "门多高",
      min: 0.4,
      max: 1,
      step: 0.01,
      at: 0.64,
      u: "米",
      d: 2,
      roam: [0.52, 0.78],
    },
    {
      t: "num",
      key: "wide",
      name: "门多宽",
      min: 0.26,
      max: 0.8,
      step: 0.01,
      at: 0.46,
      u: "米",
      d: 2,
      roam: [0.38, 0.6],
    },
    {
      t: "sel",
      key: "top",
      name: "门顶",
      at: "arch",
      options: [
        ["arch", "圆"],
        ["flat", "平"],
        ["peak", "尖"],
        ["dip", "往下弯"],
      ],
      roam: ["arch", "arch", "dip", "arch", "flat", "peak"],
    },
    {
      t: "num",
      key: "arch",
      name: "门顶多圆",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.35, 0.95],
      ...only("top", "arch", "peak", "dip"),
    },
    {
      t: "sel",
      key: "build",
      name: "门扇",
      at: "planks",
      options: [
        ["planks", "拼板"],
        ["brace", "带斜撑"],
        ["slats", "栅条"],
        ["open", "上半截透空"],
      ],
      roam: ["slats", "planks", "planks", "open", "brace"],
    },
    { t: "num", key: "planks", name: "几块门板", min: 3, max: 8, step: 1, at: 4, d: 0, roam: [3, 5] },
    { t: "num", key: "open", name: "开多大", min: 0, max: 115, step: 1, at: 0, u: "度", d: 0 },
    {
      t: "sel",
      key: "stand",
      name: "门柱",
      at: "log",
      options: [
        ["log", "圆木"],
        ["square", "方柱小帽"],
        ["stone", "石头垒的"],
      ],
      roam: ["log", "log", "square", "stone"],
    },
    {
      t: "num",
      key: "post",
      name: "门柱多粗",
      min: 0.6,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.25],
    },
    {
      t: "sel",
      key: "over",
      name: "门头",
      at: "none",
      options: [
        ["none", "没有"],
        ["beam", "横梁"],
        ["roof", "小屋檐"],
        ["vine", "花藤拱"],
      ],
      roam: ["none", "beam", "roof", "vine", "none", "none"],
    },
    {
      t: "sel",
      key: "hang",
      name: "门上",
      at: "none",
      options: [
        ["none", "什么也没有"],
        ["heart", "心形小窗"],
        ["round", "圆窗"],
        ["wreath", "挂着花环"],
      ],
      roam: ["wreath", "none", "round", "none", "heart"],
    },
    {
      t: "num",
      key: "strap",
      name: "铁箍多长",
      min: 0.2,
      max: 0.95,
      step: 0.05,
      at: 0.42,
      d: 2,
      roam: [0.25, 0.85],
    },
    {
      t: "sel",
      key: "grip",
      name: "把手",
      at: "knob",
      options: [
        ["knob", "圆木球"],
        ["ring", "铁环"],
        ["bar", "木条"],
      ],
      roam: ["knob", "ring", "bar"],
    },
    {
      t: "col",
      key: "door",
      name: "门板的颜色",
      at: FENCE.base,
      roam: [FENCE.base, FENCE.base, FENCE.base, "#c98672", "#8fb0b4", "#a2b78f", "#e4dac7", "#9aafc8"],
    },
    ...woodPair("light", "锯口和朝上的面"),
    {
      t: "col",
      key: "iron",
      name: "铁箍",
      at: IRON.base,
      roam: [IRON.base, IRON.base, "#77706f", "#a88a68"],
    },
    ...vineKnobs(0, 0.7, { blooms: [0.45, 0.95], kinds: ["five", "five", "rose", "star"] })
      .filter((k) => k.key !== "climb")
      .map((k): Knob => ({ ...k, ...only("over", "vine") })),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["near", "far"], mood: ["village", "garden", "farm", "town"], wide: 0.42 },
  pieces: (v) => {
    const tag = JSON.stringify(v);
    return [
      /* 先是几种门柱，再是配它们的门扇。门扇单独一件，球来了才推得开 */
      ...Array.from({ length: FEW }, (_, i) => ({
        key: `gate|${i}|${tag}`,
        make: (detail: Detail) => frame(v, i, detail),
      })),
      ...Array.from({ length: FEW }, (_, i) => ({
        key: `gate|扇${i}|${tag}`,
        make: (detail: Detail) => doorLeaf(v, i, detail),
      })),
    ];
  },
  lay(site, v) {
    const s = site.r / 0.36,
      r = dice(site.seed * 19 + 1),
      [x, z] = site.points[0],
      at = onSite(site, s),
      thin = girth(v),
      side = num(v, "wide") / 2 + thin,
      tall = num(v, "tall") * s,
      ajar = (num(v, "open") * Math.PI) / 180,
      wide = num(v, "wide"),
      posts: Foot[] = [-side, side].map((q) => ({
        ...at(q, 0),
        rx: thin * s,
        rz: thin * s,
        ...BARE,
        dark: 0.55,
      })),
      /* 门槛前后踩出来的一块土 */
      sill: Foot[] = [-0.6, -0.2, 0.2, 0.6].map((q) => ({
        ...at(q * wide * 0.6, 0),
        rx: 0.08 * s,
        rz: 0.08 * s,
        ...BARE,
        dark: 0.35,
      }));
    const home = place([x, 0, z], site.yaw, s),
      tint = r.of(0.95, 1.05),
      /* 本来就敞着的门不用再推 */
      shut = num(v, "open") < 50;
    return {
      puts: [
        { piece: site.seed % FEW, m: home, tint },
        {
          piece: FEW + (site.seed % FEW),
          m: home.clone().multiply(place([-wide / 2, 0, 0], -ajar)),
          tint,
          part: true,
          joint: shut ? "door" : undefined,
        },
      ],
      feet: [...posts, ...sill],
      skirt: { around: posts, posts, gaps: sill },
      blocks: [
        ...[-side, side].map((q) => ({ t: "post" as const, ...at(q, 0), r: thin * s, top: tall })),
        ...[0.12, 0.3, 0.5, 0.7, 0.88].map((f) => ({
          t: "post" as const,
          ...at(-wide / 2 + Math.cos(ajar) * wide * f, Math.sin(ajar) * wide * f),
          r: 0.05 * s,
          top: tall,
          door: shut,
        })),
      ],
    };
  },
};

export default gate;
