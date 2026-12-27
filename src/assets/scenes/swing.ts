import { loose, rooted } from "../props/rooted";
import { Matrix4 } from "three";
import { blend, dice, ink, place, Solid, type Lump } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  when,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { vine, VINE, type Grip } from "../fences/vine";
import { colour, count, metres } from "../houses/common";
import { timber } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { cord, LOOKS, looks, pole, ROPE, stand, vec, wraps } from "./common";
import { bunting, choice, cushion, donut, roam, woods } from "./trinkets";
import { smooth } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";

const SPAN = 0.7;

/** 第几个座挂在横梁的哪里 */
const seatAt = (v: Values, k: number) => {
  const room = num(v, "wide") - num(v, "thick") * 3,
    n = num(v, "seats");
  return { x: -room / 2 + (room / n) * (k + 0.5), y: num(v, "tall") - num(v, "thick"), each: room / n };
};
/** seat 不写是木架和花藤，写了就是第几个座 */
const build = (v: Values, l: Lump, i: number, detail: Detail, seat?: number) => {
  const bare = seat === undefined,
    into = bare ? l.solid : new Solid(),
    r = dice(i * 83 + 21 + (bare ? 0 : 400 + seat * 7)),
    plain = detail === 2,
    H = num(v, "tall"),
    W = num(v, "wide"),
    T = num(v, "thick"),
    S = num(v, "splay"),
    wood = woodInk(str(v, "wood")),
    rope = ROPE,
    beamY = H - T,
    frame = on(v, "frame"),
    shape = str(v, "shape"),
    kind = str(v, "kind"),
    half = W / 2;
  if (bare && frame && shape === "arch") {
    /* 弯木拱：前后两根弯成门洞的木条，顶上并在一起 */
    for (const z of [1, -1])
      limb(
        {
          path: Array.from({ length: 13 }, (_, k) => {
            const a = Math.PI * (1 - k / 12),
              c = Math.cos(a),
              up = Math.sin(a) ** 0.42;
            return vec(
              Math.sign(c) * Math.abs(c) ** 0.62 * (half + 0.07),
              up * (beamY + 0.1) - 0.1,
              z * (S * H * 0.72 * (1 - up) ** 0.8 + T * 0.62),
            );
          }),
          radius: () => T * 0.86,
          around: [8, 7, 5][detail],
          rows: [30, 20, 13][detail],
          colours: wood,
          seed: i + z,
        },
        into,
      );
    if (!plain)
      for (const x of [-half * 0.62, half * 0.62])
        wraps(into, {
          m: place([x, beamY, 0], 0, [1, 1, 1.6], 0, Math.PI / 2),
          r: T * 1.0,
          thick: T * 0.34,
          count: 3,
          colour: rope,
          seed: i + 3,
          detail,
        });
  } else if (bare && frame && shape === "gate") {
    /* 门字架：两根立柱、一根横梁，角上斜撑 */
    pole(into, vec(-half - 0.13, beamY, 0), vec(half + 0.13, beamY + r.of(-0.01, 0.01), 0), {
      from: T * 1.08,
      colours: wood,
      seed: i * 5 + 1,
      detail,
      sides: 8,
      ends: "both",
    });
    for (const s of [1, -1]) {
      pole(into, vec(s * (half + 0.03), -0.14, 0), vec(s * (half + 0.02), H + T * 0.5, 0), {
        from: T * 1.2,
        to: T * 1.05,
        colours: wood,
        seed: i * 7 + s + 9,
        detail,
        sides: 9,
      });
      for (const z of [1, -1])
        pole(
          into,
          vec(s * (half + 0.035), -0.1, z * S * H * 0.8),
          vec(s * (half + 0.03), H * 0.5, z * T * 0.5),
          {
            from: T * 0.62,
            to: T * 0.56,
            colours: wood,
            seed: i * 3 + s * 2 + z,
            detail,
            sides: 7,
          },
        );
      if (!plain)
        pole(into, vec(s * half, H * 0.74, 0), vec(s * (half - H * 0.2), beamY - T * 0.4, 0), {
          from: T * 0.55,
          colours: wood,
          seed: i * 3 + s + 30,
          detail,
          sides: 7,
        });
      wraps(into, {
        m: place([s * (half + 0.02), beamY, 0], 0, 1, 0, Math.PI / 2),
        r: T * 1.1,
        thick: T * 0.36,
        count: 2,
        colour: rope,
        seed: i + s + 3,
        detail,
      });
    }
  } else if (bare && frame) {
    pole(into, vec(-half - 0.09, beamY, 0), vec(half + 0.09, beamY + r.of(-0.012, 0.012), 0), {
      from: T,
      to: T * 0.94,
      colours: wood,
      seed: i * 5 + 1,
      detail,
      sides: 8,
      ends: "both",
    });
    for (const s of [1, -1]) {
      for (const z of [1, -1]) {
        /* 两条腿在梁外头交叉，头从上面冒出来一点 */
        const foot = vec(s * (half + 0.055), -0.1, z * S * H),
          top = vec(s * half, H + T * 0.9, -z * T * 0.75);
        pole(into, foot, top, {
          from: T * 0.98,
          to: T * 0.86,
          colours: wood,
          seed: i * 7 + s * 2 + z + 9,
          detail,
          sides: 8,
        });
      }
      /* 中间一道横档 */
      const y = H * 0.36,
        z = S * H * (1 - (y + 0.1) / (H + 0.1 + T)) - 0.012;
      pole(into, vec(s * (half + 0.035), y, -z), vec(s * (half + 0.035), y + r.of(-0.015, 0.015), z), {
        from: T * 0.62,
        colours: wood,
        seed: i * 3 + s + 20,
        detail,
        sides: 6,
        ends: "both",
      });
      if (!plain)
        wraps(into, {
          m: place([s * half, beamY, 0], 0, 1, 0, Math.PI / 2),
          r: T * 1.02,
          thick: T * 0.34,
          count: 2,
          colour: rope,
          seed: i + s + 3,
          detail,
        });
    }
  }
  /* 座：绕着梁一起荡过去 */
  if (!bare) {
    const k = seat,
      { x, each } = seatAt(v, k),
      long = Math.min(num(v, "board") * (kind === "bench" ? 1.5 : 1), each * 0.86),
      reach = beamY - num(v, "low"),
      a = ((num(v, "sway") * (k % 2 ? -0.7 : 1) + r.of(-2, 2)) * Math.PI) / 180,
      /* 从梁往下走 d，再横着、前后挪 */
      at = (dx: number, d: number, f = 0) =>
        vec(x + dx, beamY - Math.cos(a) * d + Math.sin(a) * f, Math.sin(a) * d + Math.cos(a) * f);
    if (kind === "tyre" || kind === "disc") {
      /* 一根绳吊着的：旧轮胎，或者一片锯下来的木桩 */
      const tyre = kind === "tyre",
        R = Math.min(0.17, each * 0.36),
        hub = at(0, tyre ? reach - R * 0.82 : reach),
        top = tyre ? reach - R * 1.9 : reach + 0.012;
      cord(into, [at(0, frame ? T * 0.6 : 0), at(0, top)], { r: 0.0165, colour: rope, detail, rows: 3 });
      if (tyre) {
        const dark = ink("#66626c"),
          lit = ink("#8d8890");
        donut(into, place([hub.x, hub.y, hub.z], 0.35, 1, Math.PI / 2 - a), {
          R: R * 0.74,
          r: R * 0.3,
          bits: [20, 14, 8][detail],
          around: [9, 7, 4][detail],
          flat: 1.15,
          ink: (_t, n) => blend(dark, lit, smooth(-0.2, 1, n.y) * 0.5 + Math.abs(n.y) * 0.25),
        });
        if (!plain)
          wraps(into, {
            m: place([hub.x, at(0, top + R * 0.36).y, at(0, top + R * 0.36).z], 0, 1, 0, Math.PI / 2),
            r: R * 0.33,
            thick: 0.02,
            count: 3,
            colour: rope,
            seed: i,
            detail,
          });
      } else {
        const p = at(0, reach + 0.03),
          e = at(0, reach - 0.018);
        pole(into, p, e, {
          from: R * 0.98,
          to: R * 0.96,
          colours: wood,
          seed: i + 5,
          detail,
          sides: 13,
          ends: "both",
        });
        if (!plain)
          wraps(into, {
            m: place([e.x, e.y + 0.014, e.z], 0, 1, -a),
            r: 0.016,
            thick: 0.02,
            count: 2,
            colour: rope,
            seed: i,
            detail,
          });
      }
      if (frame && !plain)
        wraps(into, {
          m: place([x, beamY, 0], 0, 1, 0, Math.PI / 2),
          r: T * 1.0,
          thick: 0.025,
          count: 4,
          colour: rope,
          seed: i + 5,
          detail,
        });
      l.solid.add(into, new Matrix4().makeTranslation(-x, -beamY, 0));
      return;
    }
    const pale = woodInk("#" + blend(ink(str(v, "wood")), ink("#ffdcae"), 0.18).getHexString());
    if (kind === "bench") {
      /* 带靠背的长椅：两块坐板、三道靠背条、两边扶手 */
      const lay = (f: number, d: number, w: number, seed: number, up = vec(0, Math.cos(a), -Math.sin(a))) =>
        timber(into, [at(-long / 2, d, f), at(long / 2, d, f)], {
          wide: w,
          tall: 0.03,
          up,
          colours: pale,
          seed,
          bevel: plain ? 0.002 : 0.006,
        });
      lay(0.075, reach, 0.1, i * 9 + 41);
      lay(-0.045, reach, 0.1, i * 9 + 42);
      const back = vec(0, Math.sin(a - 0.12), Math.cos(a - 0.12));
      for (const [q, d] of [0.1, 0.18, 0.26].entries())
        lay(-0.115 - d * 0.12, reach - d, 0.058, i * 9 + 43 + q, back);
      for (const s of [1, -1]) {
        const q = s * (long / 2 - 0.02);
        timber(into, [at(q, reach + 0.02, -0.108), at(q, reach - 0.31, -0.15)], {
          wide: 0.036,
          tall: 0.036,
          colours: pale,
          seed: i + s,
          bevel: 0.005,
        });
        timber(into, [at(q, reach - 0.13, -0.14), at(q, reach - 0.13, 0.13)], {
          wide: 0.05,
          tall: 0.026,
          colours: pale,
          seed: i + s + 6,
          bevel: 0.005,
        });
        timber(into, [at(q, reach - 0.12, 0.11), at(q, reach + 0.01, 0.11)], {
          wide: 0.032,
          tall: 0.032,
          colours: pale,
          seed: i + s + 9,
          bevel: 0.004,
        });
      }
      const c = at(0, reach - 0.055, 0.02);
      if (str(v, "soft") !== "none")
        cushion(
          into,
          place([c.x, c.y + 0.008, c.z], 0, 1, -a),
          [long * 0.84, 0.066, 0.2],
          str(v, "pad"),
          detail,
          "#fff1dc",
        );
    }
    for (const s of [1, -1]) {
      const q = s * (long / 2 - 0.045);
      /* 一根绳下来，快到座板时分成两股，兜住前后 */
      const split = reach - (kind === "bench" ? Math.min(0.4, reach * 0.55) : Math.min(0.15, reach * 0.3));
      cord(into, [at(q * 1.02, frame ? T * 0.6 : 0), at(q * 1.01, split)], {
        r: 0.0165,
        colour: rope,
        detail,
        rows: 3,
      });
      for (const f of [1, -1])
        cord(
          into,
          [
            at(q, split - 0.012),
            at(
              q,
              reach + (kind === "bench" ? (f > 0 ? -0.1 : -0.29) : 0.012),
              f * (kind === "bench" ? 0.125 : 0.052),
            ),
          ],
          {
            r: 0.0115,
            colour: rope,
            detail,
          },
        );
      if (!plain) {
        wraps(into, {
          m: place([x + q, beamY - Math.cos(a) * split, Math.sin(a) * split], 0, 1, -a),
          r: 0.0145,
          thick: 0.02,
          count: 2,
          colour: rope,
          seed: i + k + s,
          detail,
        });
        if (frame)
          wraps(into, {
            m: place([x + q * 1.02, beamY, 0], 0, 1, 0, Math.PI / 2),
            r: T * 1.0,
            thick: 0.025,
            count: 3,
            colour: rope,
            seed: i + k + s + 5,
            detail: detail === 0 && num(v, "seats") > 1 ? 1 : detail,
          });
      }
    }
    if (kind !== "bench")
      timber(into, [at(-long / 2, reach), at(long / 2, reach + r.of(-0.004, 0.004))], {
        wide: 0.17,
        tall: 0.046,
        up: vec(0, Math.cos(a), -Math.sin(a)),
        colours: woodInk("#" + blend(ink(str(v, "wood")), ink("#ffdcae"), 0.18).getHexString()),
        seed: i * 9 + k + 40,
        bevel: plain ? 0.002 : 0.008,
      });
    if (kind === "plank" && str(v, "soft") !== "none") {
      const c = at(0, reach - 0.045);
      cushion(
        into,
        place([c.x, c.y, c.z], 0, 1, -a),
        [long * 0.72, 0.062, 0.17],
        str(v, "pad"),
        detail,
        "#fff1dc",
      );
    }
    l.solid.add(into, new Matrix4().makeTranslation(-x, -beamY, 0));
    return;
  }
  /* 花藤：从一条腿脚下爬上去，再沿着横梁走 */
  const many = num(v, "vine");
  if (frame && many > 0.02) {
    const s = i % 2 ? 1 : -1,
      foot =
        shape === "a"
          ? vec(s * (half + 0.055), 0, S * H * 0.93)
          : vec(s * (half + (shape === "arch" ? 0.055 : 0.03)), 0, shape === "arch" ? T * 0.6 : 0),
      top =
        shape === "a"
          ? vec(s * half, H + T * 0.3, -T * 0.4)
          : vec(s * (half + (shape === "arch" ? 0.04 : 0.02)), H * (shape === "arch" ? 0.8 : 1), 0),
      leg = foot.distanceTo(top),
      along = many * (W + 0.1),
      grips: Grip[] = [];
    for (let d = 0; d < leg * 0.97; d += 0.055) {
      const turn = d * 9 + i,
        out = vec(Math.cos(turn) * s, 0.25, Math.sin(turn)).normalize();
      grips.push({
        p: foot
          .clone()
          .lerp(top, d / leg)
          .addScaledVector(out, T * 0.95),
        n: out,
      });
    }
    const up: Grip[] = [];
    for (let d = 0; d < along; d += 0.055) {
      const turn = d * 7 + 0.6,
        out = vec(0, Math.cos(turn) * 0.75 + 0.45, Math.sin(turn)).normalize();
      up.push({ p: vec(s * (half + 0.02 - d), beamY, 0).addScaledVector(out, T * 0.98), n: out });
    }
    const look = { ...VINE, bloom: 0.42, petal: str(v, "petal"), leaf: 0.088 };
    vine(l, { grips, seed: i * 11 + 4, detail, dense: 0.85, sprig: 0.06, shoots: 0.8 }, look);
    if (up.length > 2)
      vine(l, { grips: up, seed: i * 11 + 8, detail, dense: 1, sprig: 0.11, shoots: 2.4 }, look);
  }
  /* 横梁上拉一串小旗 */
  if (frame && str(v, "hang") === "flags")
    bunting(l, vec(-half + 0.03, beamY - T * 0.8, T * 1.3), vec(half - 0.03, beamY - T * 0.8, T * 1.3), {
      sag: 0.07,
      flags: Math.max(4, Math.round(W / 0.13)),
      size: 0.095,
      inks: [str(v, "pad"), "#f1c56e", "#fff1dc", "#9dbf9a"],
      detail,
      seed: i,
    });
};

/** 秋千：两副人字木架顶着一根横梁，绳子吊一块木板；不要架子就能挂到树枝底下 */
export const swing: Asset = {
  id: "swing",
  name: "秋千",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "shape",
      "架子的样子",
      "a",
      [
        ["a", "人字架"],
        ["gate", "门字架"],
        ["arch", "弯木拱"],
      ],
      ["gate", "arch", "a", "a"],
    ),
    choice(
      "kind",
      "座的样子",
      "plank",
      [
        ["plank", "一块木板"],
        ["bench", "带靠背的长椅"],
        ["tyre", "旧轮胎"],
        ["disc", "一片木桩"],
      ],
      [
        "disc",
        "plank",
        "plank",
        "tyre",
        "bench",
        "plank",
        "disc",
        "tyre",
        "plank",
        "bench",
        "tyre",
        "disc",
        "plank",
        "tyre",
      ],
    ),
    roam(metres("tall", "多高", 0.6, 1.9, 1, 0.02), [0.88, 1.18]),
    roam(metres("wide", "两边隔多远", 0.5, 2.2, 0.92, 0.02), [0.78, 1.26]),
    roam(
      { t: "num", key: "splay", name: "腿张多开", min: 0.12, max: 0.6, step: 0.01, at: 0.3, d: 2 },
      [0.24, 0.38],
    ),
    roam(metres("thick", "木头多粗", 0.025, 0.09, 0.057, 0.002), [0.045, 0.066]),
    roam(count("seats", "几个座", 1, 3, 1), [0.4, 2.3]),
    roam(metres("board", "座板多长", 0.2, 0.7, 0.4, 0.01), [0.32, 0.46]),
    metres("low", "座板离地多高", 0.1, 0.6, 0.27, 0.01),
    choice(
      "soft",
      "坐垫",
      "none",
      [
        ["none", "没有"],
        ["pad", "放一块软垫"],
      ],
      ["none", "pad", "none", "pad"],
    ),
    choice(
      "hang",
      "梁上挂着",
      "none",
      [
        ["none", "没有"],
        ["flags", "一串小旗"],
      ],
      ["none", "none", "flags"],
    ),
    {
      t: "num",
      key: "sway",
      name: "荡到哪",
      min: -40,
      max: 40,
      step: 1,
      at: 9,
      u: "度",
      d: 0,
      roam: [-14, 16],
    },
    { t: "tog", key: "frame", name: "有木架", at: true },
    {
      t: "num",
      key: "vine",
      name: "缠多少花藤",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [-0.45, 1],
    },
    roam(colour("petal", "藤上的花", "#f6b7c1"), [
      "#f6b7c1",
      "#fff2df",
      "#f3cc72",
      "#bfa4dd",
      "#ee9a86",
      "#f3cc72",
      "#bfa4dd",
      "#ee9a86",
      "#f6b7c1",
      "#fff2df",
    ]),
    when(
      "soft",
      ["pad"],
      roam(colour("pad", "垫子", "#e08a74"), ["#e08a74", "#7fb0a4", "#7f9fc0", "#e6bb62", "#d49aa8"]),
      { key: "hang", is: ["flags"] },
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 1)),
  ],
  /* 先是几种木架，再是一个个座。座单独一件，原点在横梁上，碰到、刮风都会前后荡 */
  pieces: (v) => [
    ...looks("swing", v, (l, i, detail) => build(v, l, i, detail)),
    ...Array.from({ length: num(v, "seats") }, (_, k) =>
      looks(`swing-seat${k}`, v, (l, i, detail) => build(v, l, i, detail, k)),
    ).flat(),
  ],

  lay(site, v) {
    const r = dice(site.seed * 29 + 11),
      W = num(v, "wide") / 2 + 0.05,
      H = num(v, "tall"),
      T = num(v, "thick"),
      /* 门字架中间还有一根立柱，斜撑伸得近一点；拱的脚更近 */
      z = num(v, "splay") * H * { a: 0.93, gate: 0.74, arch: 0.72 }[str(v, "shape") as "a"],
      frame = on(v, "frame"),
      look = site.seed % LOOKS,
      tint = r.of(0.96, 1.04),
      feet: Foot[] = [],
      blocks: Block[] = [];
    if (frame)
      for (const s of [1, -1])
        for (const f of [1, -1]) {
          feet.push({ x: s * W, z: f * z, rx: T * 1.25, rz: T * 1.4, bare: 0.09, dark: 0.45 });
          blocks.push({ t: "post", x: s * W, z: f * z * 0.8, r: T * 1.2, top: H * 0.5 });
        }
    /* 座板底下：脚常常蹭到的一块，草矮、露土 */
    feet.push({ x: 0, z: 0, rx: Math.max(0.12, W * 0.45), rz: 0.13, bare: 0.05, dark: 0.12 });
    blocks.push({ t: "slab", x: 0, z: 0, rx: num(v, "board") / 2, rz: 0.08, yaw: 0, top: num(v, "low") });
    return stand(site, SPAN, {
      puts: [
        ...(frame ? [{ piece: look, m: place([0, 0, 0]), lie: true, tint }] : []),
        ...Array.from({ length: num(v, "seats") }, (_, k): Put => {
          const { x, y } = seatAt(v, k);
          return {
            piece: LOOKS * (k + 1) + look,
            m: place([x, y, 0]),
            lie: true,
            /* 没有木架时，头一个座自己就是第一件 */
            part: frame || k > 0,
            tint,
            joint: "swing",
          };
        }),
      ],
      feet,
      blocks,
    });
  },
};

swing.staging = { as: ["near", "hero"], mood: ["garden", "village", "farm", "camp"], wide: 0.7 };
export default rooted(swing, {
  at: 1.2,
  around: (site, v, feet) =>
    loose(0.08, 0.7)(
      site,
      v,
      feet.filter((f) => f.rx < (0.11 * site.r) / 0.7),
    ),
});
