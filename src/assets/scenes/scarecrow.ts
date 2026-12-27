import { loose, rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { woodInk } from "../houses/wall";
import { turn } from "../props/turn";
import { drape, plaid, straw } from "./cloth";
import { cord, LOOKS, looks, pole, ROPE, stand, vec, wraps } from "./common";
import { bird, choice, CROW, donut, roam, suit, woods } from "./trinkets";
import { pumpkin } from "./crops";

const SPAN = 0.35,
  /** 一只手几根草 */ STRAWS = 8;

/** 草帽：一圈圈编出来的，宽帽檐往下耷拉一点。y=0 是帽檐根 */
const hat = (into: Solid, m: T.Matrix4, v: Values, seed: number, detail: Detail) => {
  const R = num(v, "hat"),
    base = ink(str(v, "straw")),
    pale = blend(base, ink("#fff3cc"), 0.42),
    deep = blend(base, ink("#a06f45"), 0.38),
    plain = detail === 2,
    c = R * 0.47,
    H = R * 0.5,
    rows = plain ? 2 : 4,
    one = new Solid(),
    r = dice(seed * 3 + 1),
    wave = r() * 6.28,
    /* 帽檐从里到外几圈，外沿往下垂，再翻到底下收回来 */
    brim = (t: number) => -R * 0.15 * t ** 1.7,
    under = Array.from({ length: plain ? 2 : 3 }, (_, i, n = plain ? 1 : 2) => {
      const t = i / n;
      /* 最里圈收到中间：从底下看，帽子里是封住的 */
      return {
        r: i ? c * 0.9 + (R - c * 0.9) * t : 0.001,
        y: brim(t) - R * 0.035,
        tag: "under",
        edge: 0,
        rib: 0,
      };
    }),
    over = Array.from({ length: rows + 1 }, (_, i) => {
      const t = 1 - i / rows;
      return {
        r: c + (R - c) * t,
        y: brim(t) + R * 0.012,
        tag: i % 2 ? "b" : "a",
        rib: 0,
        edge: i ? R * 0.008 : R * 0.03,
      };
    }),
    crown = [
      { r: c * 1.0, y: H * 0.3, tag: "a", rib: 0 },
      { r: c * 0.95, y: H * 0.62, tag: "b", rib: 0 },
      { r: c * 0.78, y: H * 0.9, tag: "a", rib: 0 },
      { r: c * 0.42, y: H * 1.02, tag: "b", rib: 0 },
      { r: 0.001, y: H * 1.04, tag: "a", rib: 0, edge: 0 },
    ];
  turn(
    {
      steps: [...under, ...over, ...crown],
      sides: plain ? 9 : 16,
      rib: 0,
      wobble: 0.008,
      /* 檐边高高低低，不是一张圆盘 */
      bend: (p) => {
        const far = Math.hypot(p.x, p.z) / R;
        p.y += R * 0.055 * far ** 2 * Math.sin(Math.atan2(p.z, p.x) * 3 + wave) * (far > 0.5 ? 1 : 0);
      },
      face: (n, _p, luck, tag) =>
        tag === "under"
          ? blend(deep, base, 0.15)
          : blend(tag === "b" ? blend(base, deep, 0.2) : base, pale, smooth(0, 1, n.y) * 0.6).multiplyScalar(
              0.96 + luck * 0.07,
            ),
      edge: (n) => blend(pale, base, n.y < 0 ? 0.7 : 0.35),
      open: (_p, tag) => (tag === "under" ? 0.7 : 1),
      stuff: "plaster",
      round: 0.6,
      seed,
      detail,
    },
    one,
  );
  /* 帽带 */
  const band = ink(str(v, "band"));
  turn(
    {
      steps: [
        { r: c * 0.98, y: H * 0.04 },
        { r: c * 1.07, y: H * 0.05 },
        { r: c * 1.05, y: H * 0.31 },
        { r: c * 0.96, y: H * 0.32 },
      ],
      sides: plain ? 9 : 16,
      rib: 0,
      wobble: 0.006,
      face: (n) => blend(band, ink("#ffe9d8"), smooth(0, 1, n.y) * 0.3),
      edge: () => blend(band, ink("#ffe9d8"), 0.35),
      stuff: "plaster",
      round: 0.8,
      seed: seed + 1,
      detail,
    },
    one,
  );
  into.add(one, m);
};

/** 尖尖的旧毡帽：帽尖歪到一边，檐软塌塌的 */
const cone = (into: Solid, m: T.Matrix4, v: Values, seed: number, detail: Detail, stiff: boolean) => {
  const R = num(v, "hat"),
    c0 = ink(str(v, stiff ? "straw" : "felt")),
    pale = blend(c0, ink("#fff3cc"), stiff ? 0.42 : 0.24),
    deep = blend(c0, ink("#5f4650"), 0.3),
    band = ink(str(v, "band")),
    one = new Solid(),
    way = seed % 2 ? 1 : -1,
    H = R * (stiff ? 0.62 : 1.35),
    c = R * (stiff ? 1 : 0.46);
  turn(
    {
      steps: [
        { r: 0.001, y: -R * 0.02, tag: "under", edge: 0 },
        { r: R * 0.96, y: -R * (stiff ? 0.14 : 0.1), tag: "under", edge: 0 },
        { r: R, y: -R * (stiff ? 0.1 : 0.07), tag: "brim", edge: R * 0.03 },
        ...(stiff
          ? [0.75, 0.5, 0.25].map((k, i) => ({
              r: R * k,
              y: H * (1 - k) - R * 0.1,
              tag: i % 2 ? "a" : "b",
              edge: R * 0.012,
            }))
          : [
              { r: c, y: R * 0.02, tag: "band", edge: 0.002 },
              { r: c * 0.94, y: R * 0.2, tag: "body", edge: 0.002 },
              { r: c * 0.66, y: H * 0.45, tag: "body", edge: 0 },
              { r: c * 0.34, y: H * 0.78, tag: "body", edge: 0 },
            ]),
        { r: 0.001, y: stiff ? H - R * 0.1 : H, edge: 0 },
      ],
      sides: detail === 2 ? 8 : 14,
      rib: 0,
      wobble: stiff ? 0.008 : 0.025,
      bend: (p) => {
        /* 帽尖往一边耷拉，檐一高一低 */
        if (!stiff) p.x += way * R * 0.5 * Math.max(0, p.y / H - 0.35) ** 1.7;
        const far = Math.hypot(p.x, p.z) / R;
        if (p.y < R * 0.05 && far > 0.5) p.y += R * 0.07 * Math.sin(Math.atan2(p.z, p.x) * 2 + seed);
      },
      face: (n, _p, luck, tag) =>
        tag === "under"
          ? deep
          : tag === "band"
            ? band
            : blend(tag === "b" ? blend(c0, deep, 0.15) : c0, pale, smooth(0, 1, n.y) * 0.55).multiplyScalar(
                0.96 + luck * 0.07,
              ),
      edge: (n) => blend(pale, c0, n.y < 0 ? 0.8 : 0.35),
      open: (_p, tag) => (tag === "under" ? 0.7 : 1),
      stuff: "plaster",
      round: 0.6,
      seed,
      detail,
    },
    one,
  );
  into.add(one, m);
};
/** 倒扣在头上的一只旧铁桶 */
const bucket = (into: Solid, m: T.Matrix4, R: number, seed: number, detail: Detail) => {
  const tin = ink("#a3adb0"),
    lit = ink("#e6ebe6"),
    one = new Solid();
  turn(
    {
      steps: [
        { r: R * 1.02, y: -R * 0.35 },
        { r: R * 1.06, y: -R * 0.28 },
        { r: R * 1.0, y: -R * 0.22 },
        { r: R * 0.8, y: R * 1.0 },
        { r: R * 0.74, y: R * 1.03 },
        { r: 0.001, y: R * 1.0, edge: 0 },
      ],
      sides: detail === 2 ? 7 : 13,
      rib: 0,
      wobble: 0.015,
      face: (n, _p, luck) => blend(tin, lit, smooth(-0.3, 1, n.y) * 0.5 + luck * 0.06),
      edge: () => lit,
      stuff: "plaster",
      round: 0.85,
      seed,
      detail,
    },
    one,
  );
  if (detail < 2)
    cord(
      one,
      [-1, -0.7, 0, 0.7, 1].map((q) =>
        vec(q * R, -R * 0.2 - Math.sqrt(1 - q * q) * R * 0.5, R * 0.55 * Math.sqrt(1 - q * q) + R * 0.3),
      ),
      { r: R * 0.05, colour: "#8c9698", detail, rows: 8, plain: true },
    );
  into.add(one, m);
};

/** 稻草人：木架、格子布衣、草手，草帽压得低低的 */
export const scarecrow: Asset = {
  id: "scarecrow",
  name: "稻草人",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "top",
      "戴着什么",
      "brim",
      [
        ["brim", "宽檐草帽"],
        ["cone", "尖斗笠"],
        ["felt", "旧毡帽"],
        ["pail", "倒扣的铁桶"],
      ],
      ["cone", "felt", "brim", "pail", "brim"],
    ),
    choice(
      "head",
      "头",
      "sack",
      [
        ["sack", "扎口的布包"],
        ["pumpkin", "一只南瓜"],
        ["straw", "一把稻草"],
      ],
      ["sack", "pumpkin", "straw", "sack"],
    ),
    choice(
      "dress",
      "穿着什么",
      "shirt",
      [
        ["shirt", "格子衬衫"],
        ["bib", "背带裤"],
        ["coat", "长外套"],
      ],
      ["shirt", "bib", "coat", "shirt", "bib", "coat"],
    ),
    choice(
      "pose",
      "胳膊",
      "level",
      [
        ["level", "平平伸着"],
        ["up", "举着"],
        ["wave", "一高一低"],
      ],
      ["up", "wave", "level", "level"],
    ),
    choice(
      "guest",
      "停着乌鸦",
      "none",
      [
        ["none", "没有"],
        ["arm", "胳膊上一只"],
        ["two", "两只"],
        ["hat", "帽子上一只"],
      ],
      ["none", "arm", "two", "hat", "none"],
    ),
    choice(
      "scarf",
      "围巾",
      "none",
      [
        ["none", "没有"],
        ["scarf", "围一条"],
      ],
      ["none", "scarf"],
    ),
    roam(metres("tall", "多高", 0.7, 1.8, 1.08, 0.02), [0.92, 1.3]),
    roam(metres("arm", "胳膊多长", 0.18, 0.6, 0.32, 0.01), [0.27, 0.38]),
    {
      t: "num",
      key: "fat",
      name: "衣服多宽",
      min: 0.6,
      max: 1.6,
      step: 0.02,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.84, 1.26],
    },
    roam(metres("hat", "草帽多大", 0.12, 0.42, 0.25, 0.01), [0.19, 0.29]),
    { t: "num", key: "low", name: "草帽压多低", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: 0.3 },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: 0.4 },
    roam(metres("check", "格子多大", 0.02, 0.09, 0.038, 0.002), [0.03, 0.056]),
    ...suit(
      "cloth:3:2",
      [
        ["#cf6f60", "#f7e6d2", "#6f86a3", "#b8654f"],
        ["#cf6f60", "#f7e6d2", "#6f86a3", "#b8654f"],
        ["#7fa08f", "#f6eed8", "#a87a58", "#c98a4e"],
        ["#e0a64e", "#fff1d6", "#6e7f98", "#7c9a86"],
        ["#7d93b3", "#f3ecdf", "#a8684f", "#c9705f"],
        ["#b98aa6", "#fbeee4", "#7e8a6c", "#8c6f97"],
      ],
      colour("shirt", "衣服的格子", "#cf6f60"),
      colour("ground", "衣服的底色", "#f7e6d2"),
      when("dress", ["bib", "coat"], colour("over", "裤子和外套", "#6f86a3")),
      colour("band", "帽带", "#b8654f"),
    ),
    colour("straw", "草帽", "#e6c07c"),
    when("top", ["felt"], roam(colour("felt", "毡帽", "#7a6a68"), ["#7a6a68", "#8a7050", "#6b7566"])),
    roam(colour("wood", "木头", "#c3906a"), woods("#c3906a", 0, 1)),
  ],
  pieces: (v) =>
    looks("scarecrow", v, function* (l, i, detail) {
      const into = l.solid,
        r = dice(i * 89 + 17),
        plain = detail === 2,
        H = num(v, "tall"),
        A = num(v, "arm"),
        fat = num(v, "fat"),
        wood = woodInk(str(v, "wood")),
        /* 头多大跟着个子走，肩在头底下 */
        head = 0.096 * (0.6 + 0.4 * (H / 1.08)),
        hatUp = num(v, "hat") * 0.42,
        neck = H - head * 1.75 - hatUp * 0.6,
        shoulder = neck - 0.03,
        long = Math.min(0.32, H * 0.29) * (str(v, "dress") === "coat" ? 1.45 : 1),
        hem = shoulder - long,
        weave = plaid(str(v, "shirt"), str(v, "ground")),
        size = num(v, "check") * (plain ? 1.8 : 1),
        lining = blend(ink(str(v, "shirt")), ink("#6a4350"), 0.5),
        way = i % 2 ? 1 : -1,
        /* 两只胳膊一高一低 */
        pose = str(v, "pose"),
        rise = [r.of(-0.02, 0.05), r.of(-0.05, 0.03)].map(
          (q, k) => q + A * (pose === "up" ? 0.52 : pose === "wave" ? (k === i % 2 ? 0.62 : -0.34) : 0),
        ),
        wear = str(v, "dress"),
        over = ink(str(v, "over")),
        overPale = blend(over, ink("#fff3e0"), 0.24),
        overDeep = blend(over, ink("#4b3f58"), 0.28);
      pole(into, vec(0, -0.12, 0), vec(0, neck + head * 0.4, 0), {
        from: 0.036,
        to: 0.031,
        colours: wood,
        seed: i + 2,
        detail,
        sides: 7,
      });
      /* 衣身：上窄下宽，腰上勒一道绳 */
      const waist = wear === "coat" ? 0.5 : 0.3,
        body = (u: number, y: number) => {
          const a = u * Math.PI * 2 - Math.PI,
            pinch = 1 - 0.2 * Math.exp(-(((y - waist) / 0.09) ** 2)),
            flare = y < waist ? 1.18 - (0.18 * y) / waist : 1 + 0.02 * smooth(waist, 0.8, y),
            /* 肩是宽的，到领口才收 */
            top = 1 - 0.56 * smooth(0.84, 1, y) ** 1.4,
            fold = 1 + 0.05 * Math.sin(a * 6 + i) * (1 - y),
            w = 0.112 * fat * pinch * flare * top * fold;
          return vec(
            Math.sin(a) * w * 1.12,
            hem + long * y + 0.006 * Math.sin(a * 5 + i) * (1 - y),
            Math.cos(a) * w * 0.86,
          );
        },
        /** 衣服外面 off 米：缝上去的东西贴着它走 */
        over_ = (u: number, y: number, off: number) => {
          const p = body(u, y),
            a = u * Math.PI * 2 - Math.PI;
          return p.add(vec(Math.sin(a) * off, 0, Math.cos(a) * off));
        },
        even = (n: number) => Math.max(4, Math.round(n / 2) * 2);
      drape(into, body, {
        nu: even((0.112 * fat * 6.28) / size),
        nv: Math.max(3, Math.round(long / size)),
        split: plain ? 1 : size > 0.05 ? 2 : 1,
        /* 长外套：一色的，下摆一道深边，前襟露出里面的格子 */
        colour:
          wear === "coat"
            ? (a, b) => {
                const w = even((0.112 * fat * 6.28) / size),
                  far = Math.abs((a + 0.5) / w - 0.5);
                return far < 0.055 ? weave(a, b) : far < 0.095 ? overDeep : b === 0 ? overDeep : over;
              }
            : weave,
        lining: plain ? undefined : lining,
        open: (p) => 0.72 + 0.28 * smooth(hem - 0.02, hem + 0.12, p.y),
        seed: i,
      });
      wraps(into, {
        m: place([0, hem + long * waist, 0], 0, [1.12, 1, 0.88]),
        r: 0.112 * fat * 0.885,
        thick: 0.02,
        count: 1,
        seed: i + 4,
        detail,
      });
      if (wear === "bib") {
        /* 背带裤：裤腰一圈，前面一块胸兜，两条背带，底下两条空荡荡的裤腿 */
        const top = hem + long * 0.42,
          w = 0.118 * fat,
          leg = Math.min(0.24, H * 0.22),
          paint = (n: T.Vector3) =>
            blend(blend(over, overPale, smooth(-0.1, 1, n.y) * 0.6), overDeep, smooth(0, -0.9, n.y) * 0.4);
        turn(
          {
            steps: [
              { r: w * 1.16, y: hem - 0.03 },
              { r: w * 1.12, y: hem + long * 0.2 },
              { r: w * 1.0, y: top - 0.012 },
              { r: w * 1.02, y: top },
              { r: w * 0.9, y: top },
            ],
            sides: plain ? 8 : 14,
            rib: 0,
            wobble: 0.012,
            bend: (p) => {
              p.x *= 1.12;
              p.z *= 0.92;
            },
            face: paint,
            edge: () => overPale,
            stuff: "plaster",
            round: 0.8,
            seed: i,
            detail,
          },
          into,
        );
        for (const s of [1, -1]) {
          const x = s * w * 0.56;
          turn(
            {
              steps: [
                { r: w * 0.6, y: hem - leg },
                { r: w * 0.64, y: hem - leg + 0.022, edge: 0.002 },
                { r: w * 0.56, y: hem - leg + 0.03 },
                { r: w * 0.62, y: hem + 0.02 },
              ],
              sides: plain ? 6 : 10,
              rib: 0,
              wobble: 0.03,
              bend: (p) => {
                p.x += x * (1 + 0.3 * smooth(hem, hem - leg, p.y));
                p.z += 0.012 * s * smooth(hem, hem - leg, p.y);
              },
              face: (n, p) => (p.y < hem - leg + 0.026 ? overPale.clone() : paint(n)),
              edge: () => overPale,
              open: (p) => 0.75 + 0.25 * smooth(hem - leg, hem, p.y),
              stuff: "plaster",
              round: 0.8,
              seed: i + s,
              detail,
            },
            into,
          );
          straw(into, {
            at: vec(x * 1.3, hem - leg + 0.03, 0.012 * s),
            dir: vec(s * 0.1, -1, 0.1),
            long: 0.12,
            spread: 0.4,
            girth: w * 0.36,
            thick: 0.024,
            count: 5,
            seed: i * 5 + s + 2,
            detail,
          });
          /* 背带：从胸兜角上顺着衣服搭过肩膀，到背后收进裤腰。前后各一根，都贴着衣服走 */
          for (const [ys, u0, slant, rows] of [
            [[0.66, 0.74, 0.82, 0.9, 0.98], 0.08, -0.02, 8],
            [[0.98, 0.84, 0.68, 0.5, 0.38], 0.45, -0.03, 6],
          ] as const)
            if (!plain || u0 < 0.1)
              cord(
                into,
                ys.map((y) => over_(0.5 + s * (u0 + slant * y), y, 0.012)),
                { r: 0.0125, colour: str(v, "over"), detail, rows, plain: true },
              );
        }
        /* 胸兜贴着衣服的弧面，上头缝一块补丁。围了围巾的，补丁让到另一边 */
        const sheet = (
          u0: number,
          u1: number,
          y0: number,
          y1: number,
          off: number,
          c: T.Color,
          split: number,
        ) =>
          drape(into, (u, t) => over_(u0 + (u1 - u0) * u, y0 + (y1 - y0) * t, off), {
            nu: 1,
            nv: 1,
            split,
            colour: () => c,
            lining: "same",
            seed: i + 3,
          });
        sheet(0.415, 0.585, 0.36, 0.72, 0.008, overPale, plain ? 1 : 3);
        if (!plain) {
          const side = str(v, "scarf") === "scarf" ? -0.03 : 0.022;
          sheet(0.472 + side, 0.53 + side, 0.47, 0.63, 0.0125, ink(str(v, "band")), 1);
        }
      } else if (!plain && wear === "coat")
        for (const k of [0, 1, 2]) {
          const p = body(0.5 + 0.085, 0.36 + k * 0.2);
          donut(into, place([p.x, p.y, p.z + 0.004], 0, 1, Math.PI / 2 - 0.1), {
            R: 0.006,
            r: 0.0065,
            bits: 7,
            around: 4,
            ink: () => ink("#e9c98d"),
          });
        }
      const guest = str(v, "guest"),
        perch = (k: number) => {
          const s = k ? -1 : 1;
          return vec(s * (0.06 * fat + A * 0.62), shoulder - 0.004 + rise[k] * 0.62, 0);
        };
      if (guest === "arm" || guest === "two")
        for (const k of guest === "two" ? [0, 1] : [i % 2]) {
          const p = perch(k);
          bird(into, place([p.x, p.y, p.z], k ? 0.5 : 2.5, 1), 0.2 * (k ? 0.9 : 1), { ...CROW, detail });
        }
      if (str(v, "scarf") === "scarf") {
        const c = ink(str(v, "band")),
          pale = blend(c, ink("#fff0dc"), 0.3);
        donut(into, place([0, neck - 0.002, 0.006], 0, [1.1, 1, 1], 0.16), {
          R: head * 0.72,
          r: head * 0.32,
          bits: plain ? 8 : 14,
          around: plain ? 4 : 6,
          flat: 0.86,
          ink: (_a, n) => blend(c, pale, smooth(-0.1, 1, n.y) * 0.7),
        });
        drape(
          into,
          (u, t) =>
            vec(
              0.052 + (u - 0.5) * 0.07 + 0.012 * (1 - t),
              neck - 0.205 + t * 0.2,
              0.112 * fat * 0.9 + (wear === "bib" ? 0.043 : 0.03) - 0.02 * t + 0.008 * Math.sin(t * 7),
            ),
          {
            nu: 1,
            nv: plain ? 2 : 5,
            split: plain ? 1 : 2,
            colour: (_a, b) => (b === 1 || b === 3 ? pale : c),
            lining: "same",
            seed: 7,
          },
        );
      }
      if (!plain && wear !== "bib")
        for (const s of [0.35, -0.3])
          straw(into, {
            at: vec(s * 0.05, hem + long * waist - 0.01, 0.112 * fat * 0.76),
            dir: vec(s, -1, 0.35),
            long: 0.075,
            spread: 0.1,
            girth: 0.004,
            thick: 0.013,
            count: 1,
            colour: ROPE,
            seed: i,
            detail,
          });
      /* 衣摆底下露出来的稻草 */
      straw(into, {
        at: vec(0, hem + 0.045, 0),
        dir: vec(0, -1, 0),
        long: 0.165,
        spread: 0.5,
        girth: 0.085 * fat,
        thick: 0.027,
        /* 穿着背带裤的，下摆塞在裤腰里 */
        count: wear === "bib" ? 0 : STRAWS * 2,
        seed: i * 5 + 1,
        detail,
      });
      yield;
      /* 两只袖子和草手 */
      [1, -1].forEach((s, k) => {
        const from = vec(s * 0.05 * fat, shoulder - 0.062, 0),
          to = vec(s * (0.06 * fat + A * 0.7), shoulder - 0.066 + rise[k] * 0.7, 0),
          tip = vec(s * (0.06 * fat + A), shoulder - 0.066 + rise[k], 0),
          reach = from.distanceTo(to),
          sleeve = (u: number, t: number) => {
            const a = u * Math.PI * 2 * s,
              w = (0.056 + 0.018 * t) * (0.7 + 0.3 * fat),
              sag = 0.012 * Math.sin(Math.PI * t);
            return from
              .clone()
              .lerp(to, t)
              .add(
                vec(
                  0,
                  Math.cos(a) * w * (1.08 + 0.12 * t * (Math.cos(a) < 0 ? 1 : 0)) - sag,
                  Math.sin(a) * w,
                ),
              );
          };
        pole(into, vec(0, shoulder - 0.064, 0), tip.clone().lerp(to, 0.4), {
          from: 0.022,
          to: 0.02,
          colours: wood,
          seed: i * 3 + k,
          detail: 2,
        });
        drape(into, sleeve, {
          nu: even((0.057 * 6.28) / size),
          nv: Math.max(2, Math.round(reach / size)),
          split: 1,
          colour:
            wear === "coat"
              ? (_a, b) => (b === Math.max(2, Math.round(reach / size)) - 1 ? overDeep : over)
              : weave,
          lining: plain ? undefined : lining,
          seed: i + k,
        });
        straw(into, {
          at: to.clone().lerp(tip, 0.02),
          dir: tip
            .clone()
            .sub(to)
            .add(vec(0, 0.01, 0)),
          long: Math.max(0.1, A * 0.42),
          spread: 0.62,
          girth: 0.032,
          thick: 0.028,
          count: STRAWS,
          seed: i * 7 + k + 20,
          detail,
        });
      });
      /* 衣领：两片翻下来的小尖角 */
      if (!plain)
        for (const s of [1, -1]) {
          const y = neck - 0.004,
            z = 0.112 * fat * 0.52,
            p = [
              vec(s * 0.004, y - 0.012, z + 0.012),
              vec(s * 0.062, y + 0.012, z * 0.35),
              vec(s * 0.07, y - 0.036, z * 0.9 + 0.012),
              vec(s * 0.026, y - 0.062, z + 0.036),
            ];
          if (s > 0) p.reverse();
          const n = p[2].clone().sub(p[0]).cross(p[3].clone().sub(p[1])).normalize(),
            c = wear === "coat" ? overPale : blend(ink(str(v, "shirt")), ink(str(v, "ground")), 0.28),
            ids = p.map((q) =>
              into.put({ p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: c, skin: [q.x, q.y] }, "plaster"),
            );
          into.quad(ids[0], ids[1], ids[2], ids[3]);
        }
      yield;
      /* 头：一只扎紧口的布包，藏在帽檐底下 */
      const sack = ink("#f0e2cd"),
        dim = blend(sack, ink("#b8998a"), 0.5),
        at = neck + head * 0.82,
        lines = plain ? 7 : 14,
        skull = str(v, "head");
      if (skull === "pumpkin")
        pumpkin(into, {
          at: [0, neck - 0.022, 0],
          r: head * 1.16,
          squash: 0.84,
          ribs: 8,
          colour: "#ec9548",
          seed: i * 3 + 2,
          detail: detail === 0 ? 1 : detail,
          small: true,
          tip: 0,
        });
      else if (skull === "straw") {
        /* 一把稻草扎成的头：中间勒住，顶上散开 */
        for (const [y, d, k] of [
          [neck - 0.01, 1, 0],
          [neck + head * 1.2, -1, 1],
        ])
          straw(into, {
            at: vec(0, y, 0),
            dir: vec(0, d, 0),
            long: head * 1.5,
            spread: 0.42,
            girth: head * 0.52,
            thick: 0.03,
            /* 上半截压在帽子里 */
            count: plain ? 8 : k ? 10 : 15,
            seed: i * 5 + k,
            detail: detail === 0 ? 1 : detail,
          });
      } else
        turn(
          {
            steps: [
              { r: head * 0.62, y: neck - 0.028 },
              { r: head * 0.4, y: neck + 0.002 },
              { r: head * 0.86, y: at - head * 0.42 },
              { r: head * 1.02, y: at + head * 0.05 },
              { r: head * 0.9, y: at + head * 0.55 },
              { r: head * 0.4, y: at + head * 0.95 },
              { r: 0.001, y: at + head, rib: 0 },
            ].map((q) => ({ ...q, edge: 0 })),
            sides: lines,
            rib: 0,
            wobble: 0.02,
            bend: (p, k, j) => {
              /* 靠近扎口的地方起褶 */
              const q = (k < 3 ? 0.1 : 0.03) * (j % 2 ? -1 : 1);
              p.x *= 1 + q;
              p.z *= 1 + q;
            },
            face: (n, p) => blend(sack, dim, smooth(0.2, -0.8, n.y) * 0.7 + 0.25 * smooth(at, neck, p.y)),
            edge: () => sack,
            stuff: "plaster",
            round: 0.55,
            seed: i,
            detail,
          },
          into,
        );
      wraps(into, {
        m: place([0, neck + 0.002, 0]),
        r: head * 0.42,
        thick: 0.017,
        count: 1,
        seed: i + 9,
        detail,
      });
      /* 帽子：压得越低，帽檐越往前盖 */
      const low = num(v, "low"),
        top = str(v, "top"),
        on = place(
          [0, at + head * (0.62 - 0.62 * low), head * (0.05 + 0.12 * low)],
          r() * 0.4,
          1,
          0.1 + 0.2 * low,
          way * r.of(0.05, 0.12),
        );
      if (top === "cone" || top === "felt") cone(into, on, v, i + 3, detail, top === "cone");
      else if (top === "pail") bucket(into, on, Math.max(head * 1.12, num(v, "hat") * 0.46), i + 3, detail);
      else hat(into, on, v, i + 3, detail);
      if (guest === "hat") {
        const R = num(v, "hat"),
          y =
            top === "pail"
              ? Math.max(head * 1.12, R * 0.46)
              : R * (top === "cone" ? 0.5 : top === "felt" ? -0.02 : 0.52),
          p = vec(top === "felt" ? -way * R * 0.72 : 0, y, 0).applyMatrix4(on);
        bird(into, place([p.x, p.y - 0.004, p.z], way > 0 ? 0.4 : 2.7), 0.19, { ...CROW, detail });
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 61 + 7),
      H = num(v, "tall"),
      tilt = num(v, "lean") * 0.16;
    return stand(site, SPAN, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.5, 0.5) * tilt, r.of(0.5, 1) * tilt * (site.seed % 2 ? 1 : -1)),
          tint: r.of(0.96, 1.04),
        },
      ],
      feet: [{ x: 0, z: 0, rx: 0.045, rz: 0.045, bare: 0.06, dark: 0.5 }],
      blocks: [
        { t: "post", x: 0, z: 0, r: 0.05, top: H },
        { t: "ball", x: 0, y: H * 0.6, z: 0, r: 0.13 * num(v, "fat") },
      ],
    });
  },
};

scarecrow.staging = { as: ["near", "hero", "far"], mood: ["farm", "village", "wild"], wide: 0.4 };
export default rooted(scarecrow, { at: 1.6, tall: 1.21, bare: 0.13, around: loose(0.085, 0.35) });
