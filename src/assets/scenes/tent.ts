import { rooted } from "../props/rooted";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, type Asset, type Block, type Foot, type Knob } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { hoop, loft } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { lampKnobs, lampOf, paper } from "../props/lanterns";
import { turn } from "../props/turn";
import { nailed } from "../../engine/kit/pane";
import { drape, type Loose } from "./cloth";
import { cord, LOOKS, looks, pole, stand, vec, wraps } from "./common";
import { bunting, choice, CLOTHS, crateBox, cushion, pail, roam, suit, toggle, woods } from "./trinkets";
import { besideFoot } from "./prop";
import { flutter } from "./cloth";
import { on, type Detail, type Values } from "../../engine/things/types";
import type { Lump } from "../../engine/kit/clay";
import type { Color, Vector3 } from "three";

const SPAN = 0.75;

/** 布上的花样：分成几乘几格，一格一种颜色 */
type Print = { nu: number; nv: number; colour(i: number, j: number): Color };
const printOf = (v: Values, seed: number, across = 1): Print => {
  const strong = ink(str(v, "cloth")),
    pale = ink(str(v, "pale")),
    n = num(v, "stripes"),
    r = dice(seed * 17 + 5);
  switch (str(v, "print")) {
    case "bars":
      return {
        nu: Math.max(1, Math.round((n * (across > 1 ? 1.4 : 0.95)) / across)),
        nv: 1,
        colour: (i) => (i % 2 ? pale : strong),
      };
    case "plain":
      return { nu: 1, nv: 1, colour: () => strong };
    case "hem":
      return { nu: 1, nv: 6, colour: (_, j) => (j === 0 || j === 5 ? strong : pale) };
    case "patch": {
      const half = blend(strong, pale, 0.5),
        warm = blend(strong, ink("#f3cf8a"), 0.55);
      return {
        nu: Math.max(2, Math.round(4 / across)),
        nv: 4,
        colour: (i, j) => [pale, strong, half, pale, warm][Math.floor(r.at(i * 7 + j * 13) * 5)],
      };
    }
    default:
      return { nu: 1, nv: n, colour: (_, j) => ((n - 1 - j) % 2 ? pale : strong) };
  }
};

/** 圆的帐篷：尖锥、钟形、半球，都是一条轮廓绕着转，正面留一道门 */
const roundTent = (l: Lump, v: Values, i: number, detail: Detail) => {
  const into = l.solid,
    r = dice(i * 71 + 3),
    plain = detail === 2,
    form = str(v, "form"),
    H = num(v, "tall"),
    W = num(v, "wide") * 0.47,
    slack = num(v, "slack"),
    wood = woodInk(str(v, "wood")),
    pale = ink(str(v, "pale")),
    warm = blend(pale, ink("#e0a468"), 0.42),
    tip = form === "tipi" ? H * 1.12 : form === "bell" ? H * 1.06 : H * 0.72,
    wall = 0.3,
    /* 走到几成高时，离中轴多远、多高 */
    line = (t: number): [number, number] => {
      if (form === "tipi")
        return [W * (0.93 * (1 - t) + 0.035) * (1 - slack * 0.12 * Math.sin(Math.PI * t)), tip * t];
      if (form === "bell") {
        if (t < wall) return [W * (0.96 + 0.05 * (t / wall)), tip * 0.3 * (t / wall)];
        const q = (t - wall) / (1 - wall);
        return [
          W * 1.01 * (1 - q) * (1 - (0.1 + slack * 0.22) * Math.sin(Math.PI * q)) + 0.012,
          tip * (0.3 + 0.7 * q),
        ];
      }
      const a = (t * Math.PI) / 2;
      return [W * Math.cos(a) ** 0.92 + 0.002, tip * Math.sin(a) ** 0.96];
    },
    wide = 0.35 + 0.65 * num(v, "open"),
    /* 门：半边开多宽，弧度。越往上越窄 */
    top = form === "dome" ? 0.62 : form === "bell" ? 0.66 : 0.6,
    gate = (t: number) => {
      const k = Math.max(0, 1 - t / top),
        half =
          W *
          0.5 *
          wide *
          (form === "tipi"
            ? k
            : form === "bell"
              ? Math.min(1, k * 1.9)
              : Math.sqrt(1 - Math.min(1, t / top) ** 2.4));
      return Math.asin(Math.min(0.9, half / Math.max(0.02, line(t)[0])));
    },
    skin = (a: number, t: number, off = 0) => {
      const [R, y] = line(t);
      return vec(Math.sin(a) * (R + off), y, Math.cos(a) * (R + off));
    },
    K = 3,
    print = printOf(v, i, K),
    /* 每一格再分几份：绕着走要圆，往上走要弯得顺 */
    split = plain
      ? 1
      : Math.max(1, Math.ceil([9, 6][detail] / Math.max(print.nu, print.nv, form === "dome" ? 2 : 1))),
    round = plain
      ? { ...print, nu: Math.max(print.nu, 3), nv: Math.max(print.nv, form === "tipi" ? 1 : 4) }
      : print;
  const paint = plain
    ? (a: number, b: number) =>
        print.colour(Math.floor((a * print.nu) / round.nu), Math.floor((b * print.nv) / round.nv))
    : print.colour;
  for (let k = 0; k < K; k++)
    drape(
      into,
      (u, t) => {
        const g = gate(t);
        return skin(g + ((k + u) / K) * (Math.PI * 2 - g * 2), t);
      },
      {
        nu: round.nu,
        nv: round.nv,
        split,
        colour: (a, b) => paint(a + k * round.nu, b),
        lining: warm,
        open: (p) => 0.72 + 0.28 * smooth(-0.02, 0.16, p.y),
        seed: i + k,
        loose: {
          free: (u, t) =>
            Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.6 * smooth(0, 0.25, t) * smooth(1, 0.7, t),
          give: 0.8 + slack * 0.4,
          hz: 2.5 - slack * 0.8,
          hush: 0.15,
          belly: 0.016 + slack * 0.022,
          firm: 1,
        },
      },
    );
  /* 门帘往两边掀，贴在外面 */
  if (wide > 0.45)
    for (const s of [1, -1] as const)
      drape(
        into,
        (u, t) => {
          const q = t * top * 0.96,
            f = (s > 0 ? u : 1 - u) as number,
            k = form === "dome" ? Math.sqrt(Math.max(0, 1 - t ** 2)) : 1 - t * 0.94;
          return skin(
            s * (gate(q) + f * 0.5 * wide * k),
            q,
            0.012 + 0.014 * Math.sin(f * 9 + s) * (1 - t) + 0.012 * f,
          );
        },
        {
          nu: 1,
          nv: 1,
          split: [6, 4, 2][detail],
          colour: () => blend(pale, ink("#ffe2b8"), 0.3),
          lining: warm,
          seed: i + 8,
          loose: {
            free: (u, t) => smooth(0, 0.6, s > 0 ? u : 1 - u) * smooth(1, 0.75, t),
            give: 1.4,
            hz: 1.8,
            hush: 0.14,
            belly: 0.02,
            firm: 0.2,
          },
        },
      );
  /* 骨架 */
  if (form === "tipi") {
    const n = plain ? 4 : 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.45,
        [R, y] = line(0.86);
      pole(
        into,
        vec(Math.sin(a) * R * 0.9, y, Math.cos(a) * R * 0.9),
        vec(-Math.sin(a) * W * 0.17, tip * (1.13 + r.of(-0.03, 0.05)), -Math.cos(a) * W * 0.17),
        { from: 0.021, to: 0.017, colours: wood, seed: i * 5 + k, detail, sides: 6 },
      );
    }
    wraps(into, { m: place([0, tip * 0.985, 0]), r: 0.046, thick: 0.02, count: 3, seed: i, detail });
    if (!plain)
      for (const s of [1, -1])
        pole(
          into,
          skin(s * gate(0), 0, -0.01).setY(-0.05),
          skin(s * gate(top * 0.95) * 0.4, top * 1.02, -0.004),
          {
            from: 0.02,
            to: 0.015,
            colours: wood,
            seed: i + s + 20,
            detail,
            sides: 6,
          },
        );
  } else if (form === "bell") {
    pole(into, vec(0, tip * 0.9, 0), vec(0, tip + 0.11, 0), {
      from: 0.02,
      colours: wood,
      seed: i,
      detail,
      sides: 6,
    });
    pole(into, vec(0, 0, -0.02), vec(0, tip * 0.92, 0), {
      from: 0.024,
      colours: wood,
      seed: i + 1,
      detail: 2,
    });
    /* 檐口一圈花边，盖住墙和顶的接缝 */
    if (!plain)
      for (let k = 0; k < K; k++)
        drape(
          into,
          (u, t) => {
            const g = gate(wall),
              q = (k + u) / K;
            return skin(g + q * (Math.PI * 2 - g * 2), wall, 0.016).add(
              vec(0, 0.012 - (1 - t) * (0.045 + 0.018 * Math.abs(Math.sin(q * Math.PI * 12))), 0),
            );
          },
          {
            nu: 1,
            nv: 1,
            split: detail ? 8 : 16,
            colour: () => ink(str(v, "cloth")),
            lining: "same",
            seed: 2,
          },
        );
    if (!plain)
      for (let k = 0; k < 6; k++) {
        const a = 0.75 + (k * (Math.PI * 2 - 1.5)) / 5,
          b = vec(Math.sin(a) * (W + 0.17), 0.03, Math.cos(a) * (W + 0.17));
        cord(into, [skin(a, wall, 0.01), b], { r: 0.0055, detail });
        pole(into, vec(b.x * 0.99, -0.04, b.z * 0.99), vec(b.x * 1.03, 0.06, b.z * 1.03), {
          from: 0.014,
          colours: wood,
          seed: i + k,
          detail: 2,
        });
      }
  } else {
    /* 半球：两根弯杆从外面交叉着撑住 */
    for (const a of [0.785, -0.785])
      cord(
        into,
        Array.from({ length: 9 }, (_, k) => {
          const t = k / 4 - 1,
            q = Math.abs(t);
          return skin(a + (t < 0 ? Math.PI : 0), Math.min(0.995, 1 - q), 0.012).add(
            vec(0, q > 0.99 ? -0.04 : 0, 0),
          );
        }),
        { r: 0.012, colour: str(v, "wood"), detail, rows: plain ? 8 : 18, plain: true },
      );
  }
  /* 垫子 */
  loft(into, [hoop(W * 0.9, 0.006, 12), hoop(W * 0.9, 0.02, 12)], {
    stuff: "plaster",
    ink: () => blend(ink("#e0a87c"), pale, 0.2),
    lid: true,
    seed: 3,
    open: () => 0.42,
  });
  return tip + (form === "tipi" ? tip * 0.12 : form === "bell" ? 0.1 : 0);
};

/** 门口放着的箱子、桶、垫子脚下让出一小块 */
const yardFeet = (v: Values, i: number, front: number): Foot[] => {
  const extra = str(v, "extra"),
    side = i % 2 ? 1 : -1,
    W = num(v, "wide") / 2;
  return extra === "crate" || extra === "pail"
    ? [besideFoot(side * W * 0.85, front + 0.15, 0.12)]
    : extra === "cushion"
      ? [besideFoot(side * (W * 0.55 + 0.1), front + 0.14, 0.2, 0.14)]
      : [];
};
/** 小帐篷：两副交叉的木杆撑着条纹布，门帘往两边束起来，里面点着一盏小灯 */
export const tent: Asset = {
  id: "tent",
  name: "小帐篷",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "form",
      "什么样的",
      "ridge",
      [
        ["ridge", "人字的"],
        ["tipi", "尖锥的"],
        ["bell", "钟形的"],
        ["dome", "半球的"],
      ],
      ["ridge", "tipi", "bell", "dome"],
    ),
    roam(metres("tall", "多高", 0.5, 1.6, 0.86, 0.02), [0.74, 1.04]),
    roam(metres("wide", "多宽", 0.5, 1.8, 1.14, 0.02), [0.96, 1.34]),
    {
      ...metres("deep", "多深", 0.4, 1.8, 0.92, 0.02),
      needs: { key: "form", is: ["ridge"] },
      roam: [0.7, 1.2],
    } as Knob,
    {
      t: "num",
      key: "open",
      name: "门帘掀开多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.7,
      d: 2,
      roam: [0.35, 1],
    },
    choice(
      "print",
      "布的花样",
      "bands",
      [
        ["bands", "横条"],
        ["bars", "竖条"],
        ["plain", "一色"],
        ["hem", "镶边"],
        ["patch", "拼布"],
      ],
      ["bands", "bars", "hem", "bars", "plain", "patch", "hem", "bars", "plain", "patch", "bands", "bars"],
    ),
    roam(count("stripes", "几道条纹", 1, 12, 6), [3, 8]),
    { t: "num", key: "slack", name: "布多松", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: 0.3 },
    choice(
      "extra",
      "门口放着",
      "none",
      [
        ["none", "空着"],
        ["crate", "一箱苹果"],
        ["pail", "一桶花"],
        ["cushion", "两只垫子"],
        ["flags", "拉一串彩旗"],
      ],
      ["none", "crate", "pail", "cushion", "flags", "pail", "cushion", "flags", "none", "crate"],
    ),
    toggle("flag", "杆头有小旗", false, 0.35),
    ...lampKnobs(1.1, 1.2),
    ...suit(
      "cloth:5:4",
      [["#f0ab62", "#fff1dc"], ["#f0ab62", "#fff1dc"], ...CLOTHS],
      colour("cloth", "条纹", "#f0ab62"),
      colour("pale", "布的底色", "#fff1dc"),
    ),
    roam(colour("wood", "木头", "#b07c5b"), woods("#b07c5b", 4, 4)),
  ],
  pieces: (v) =>
    looks("tent", { ...v, power: 0, reach: 0 }, function* (l, i, detail) {
      const into = l.solid,
        r = dice(i * 61 + 13),
        plain = detail === 2,
        H = num(v, "tall"),
        W = num(v, "wide") / 2,
        D = num(v, "deep") / 2,
        slack = num(v, "slack"),
        wood = woodInk(str(v, "wood")),
        pale = ink(str(v, "pale")),
        n = num(v, "stripes"),
        warm = blend(pale, ink("#e0a468"), 0.42),
        k = [6, 3, 1][detail],
        lit = (at: Vector3) => {
          /* 小灯：木底木顶，中间一圈亮的 */
          const c = paper(v),
            look = { base: ink(wood.base), light: ink(wood.light) },
            one = new Solid(),
            band = (steps: { r: number; y: number }[], glow = false) =>
              turn(
                {
                  steps: steps.map((p) => ({ ...p, edge: glow || plain ? 0 : 0.004 })),
                  sides: plain ? 6 : 8,
                  rib: glow ? 0 : 0.002,
                  wobble: 0.01,
                  face: (m, p) =>
                    glow
                      ? blend(ink(c.mid), ink(c.rim), Math.abs(p.y - 0.075) * 9)
                      : blend(look.base, look.light, smooth(0, 1, m.y) * 0.7),
                  edge: () => (glow ? ink(c.rim) : look.light),
                  stuff: glow ? "glow" : "wood",
                  round: glow ? 0.9 : 0.3,
                  seed: i,
                  detail,
                },
                one,
              );
          band([
            { r: 0.05, y: 0 },
            { r: 0.05, y: 0.022 },
            { r: 0.001, y: 0.024 },
          ]);
          band(
            [
              { r: 0.034, y: 0.022 },
              { r: 0.042, y: 0.07 },
              { r: 0.034, y: 0.125 },
            ],
            true,
          );
          band([
            { r: 0.036, y: 0.12 },
            { r: 0.05, y: 0.126 },
            { r: 0.03, y: 0.155 },
            { r: 0.012, y: 0.165 },
            { r: 0.001, y: 0.168 },
          ]);
          into.add(one, place([at.x, at.y, at.z]));
        },
        /* 杆头的小旗、门口放着的 */
        dressed = (top: number) => {
          const cloth = ink(str(v, "cloth")),
            front = str(v, "form") === "ridge" ? D : W * 0.94,
            side = i % 2 ? 1 : -1,
            extra = str(v, "extra");
          if (on(v, "flag")) {
            const z = str(v, "form") === "ridge" ? D + 0.02 : 0,
              x = str(v, "form") === "ridge" ? -W * 0.13 : 0,
              tall = top + 0.16;
            pole(into, vec(x, top - 0.03, z), vec(x, tall, z), {
              from: 0.011,
              colours: wood,
              seed: 3,
              detail: 2,
            });
            flutter(
              l.leafy,
              (u, q) =>
                vec(
                  x + 0.01 + u * 0.17,
                  tall - 0.012 - q * 0.095 * (1 - u) - u * 0.047,
                  z + 0.012 * Math.sin(u * 6),
                ),
              {
                nu: plain ? 1 : 4,
                nv: 1,
                colour: (u) => blend(cloth, ink("#fff0da"), u * 0.25),
                sway: 3,
                luck: r(),
                face: vec(0, 0.2, 1),
              },
            );
          }
          if (extra === "crate")
            crateBox(l, place([side * W * 0.86, 0, front + 0.17], side * 0.3), [0.25, 0.14, 0.18], {
              load: "apples",
              seed: i + 2,
              detail,
              wood: str(v, "wood"),
            });
          else if (extra === "pail")
            pail(l, [side * W * 0.84, 0, front + 0.14], 0.085, { load: "flowers", seed: i + 1, detail });
          else if (extra === "cushion")
            for (const k of [0, 1])
              cushion(
                into,
                place(
                  [side * (W * 0.55 + k * 0.2), 0.035 + k * 0.02, front + 0.2 - k * 0.12],
                  0.4 + k * 0.9,
                  1,
                  k * -0.35,
                ),
                [0.21, 0.07, 0.21],
                k ? str(v, "cloth") : "#e7c27c",
                detail,
                "#fff1dc",
              );
          else if (extra === "flags") {
            const y = str(v, "form") === "ridge" ? 0.62 : 0.55,
              a = vec(-W - 0.12, 0, front + 0.1),
              b = vec(W + 0.12, 0, front + 0.1);
            for (const q of [a, b])
              pole(into, vec(q.x, -0.08, q.z), vec(q.x * 1.02, y * H + 0.14, q.z), {
                from: 0.018,
                to: 0.014,
                colours: wood,
                seed: i + 9,
                detail,
                sides: 6,
              });
            bunting(l, a.setY(y * H + 0.12), b.setY(y * H + 0.12), {
              sag: 0.07,
              flags: 7,
              size: 0.1,
              inks: [str(v, "cloth"), "#f1c56e", "#fff1dc", "#9dbf9a"],
              detail,
              seed: i,
            });
          }
        },
        past = 0.13,
        /* 杆子的头在布上面交叉 */
        R = 0.026,
        phase = r() * 6,
        /* 布面：t 从地上到脊，z 从后到前。中间往里塌，脊也往下坠一点 */
        roof = (s: 1 | -1, u: number, t: number) => {
          const z = -D + 2 * D * u,
            hang = Math.sin(Math.PI * u),
            sag = slack * 0.1 * hang * Math.sin(Math.PI * t),
            /* 布角拉紧、下沿往里收一点弧 */
            hem = slack * 0.035 * hang * (1 - t) ** 3;
          return vec(
            s * (W * (1 - t) * (1 - sag * 0.9) + 0.01 - hem) + 0.006 * Math.sin(t * 9 + u * 7 + phase) * hang,
            H * t - slack * 0.05 * hang * t ** 2 + hem * 1.4,
            z * (1 + 0.045 * (1 - t)),
          );
        },
        /* 绷在杆子上的帆布：两边、脊上、地上都拉着，中间松。风大了往里陷、往外鼓 */
        canvas = (free: Loose["free"], fine: [number, number]): Loose => ({
          free,
          fine: detail ? undefined : fine,
          give: 0.85 + slack * 0.5,
          hz: 2.5 - slack * 0.9,
          hush: 0.15,
          belly: 0.022 + slack * 0.03,
          firm: 1,
        }),
        taut = nailed({ left: true, right: true, high: true }, 0.36),
        print = printOf(v, i),
        /* 横条、镶边只往上分格，别的两边都要分，一格里再切几份 */
        cut = plain ? 1 : Math.max(k > n ? 3 : 2, Math.ceil([6, 3][detail] / Math.max(print.nu, print.nv)));
      if (str(v, "form") !== "ridge") {
        dressed(roundTent(l, v, i, detail));
        lit(vec(0.02, 0.018, 0.02));
        return;
      }
      for (const s of [1, -1] as const)
        drape(into, (u, t) => roof(s, s > 0 ? 1 - u : u, t), {
          nu: print.nu,
          nv: print.nv,
          split: str(v, "print") === "bands" && !plain ? 3 : cut,
          colour: print.colour,
          lining: warm,
          open: (p) => 0.72 + 0.28 * smooth(-0.02, 0.16, p.y),
          seed: i + s,
          /* 下沿只有四角钉在地上，中间掀得动一点 */
          loose: canvas((u, t) => taut(u, t) * (0.25 + 0.75 * smooth(0, 0.3, t)), [3, 1]),
        });
      yield;
      /* 后面一片：三角，同样的条纹 */
      drape(
        into,
        (u, t) => {
          const p = roof(1, 0, t);
          return vec((1 - 2 * u) * p.x, p.y, p.z + 0.004 - slack * 0.05 * Math.sin(Math.PI * u) * (1 - t));
        },
        {
          nu: print.nu,
          nv: print.nv,
          split: str(v, "print") === "bands" && !plain ? 2 : cut,
          colour: print.colour,
          lining: warm,
          open: (p) => 0.72 + 0.28 * smooth(-0.02, 0.16, p.y),
          seed: i + 4,
          /* 三角形的一片，越往上越窄，越绷得紧 */
          loose: canvas((u, t) => taut(u, t) * (0.25 + 0.75 * smooth(0, 0.3, t)) * (1 - 0.5 * t), [4, 1]),
        },
      );
      /* 门帘：从尖上分到两边，半腰束一下，下摆又散开 */
      const wide = num(v, "open"),
        tie = 0.36;
      for (const s of [1, -1] as const) {
        const curtain = (u: number, t: number) => {
          const p = roof(s, 1, t),
            full = Math.abs(p.x) - 0.004,
            /* 掀开以后还剩多宽 */
            held = Math.min(
              full,
              W *
                (t < tie
                  ? 0.15 + 0.13 * ((tie - t) / tie) ** 0.8
                  : 0.15 + 0.85 * ((t - tie) / (1 - tie)) ** 1.25),
            ),
            w = full + (held - full) * wide,
            out = s * (Math.abs(p.x) - u * w),
            /* 褶：束得越紧越密越深 */
            fold =
              (0.008 + 0.022 * wide * (1 - t)) *
              Math.sin(u * 14 + s + phase) *
              (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, t + 0.25)));
          return vec(out, p.y, p.z + 0.012 + fold + 0.02 * u * (1 - t));
        };
        drape(into, (u, t) => curtain(s > 0 ? 1 - u : u, t), {
          nu: 1,
          nv: 1,
          split: [9, 6, 3][detail],
          colour: () => blend(pale, ink("#ffe2b8"), 0.25),
          lining: warm,
          open: (p) => 0.75 + 0.25 * smooth(-0.02, 0.14, p.y),
          seed: i + 8,
          /* 门帘：外边连着帐篷，束着的半腰动不了，下摆最活。球钻得过去 */
          loose: {
            free: (u, t) => {
              const q = s > 0 ? 1 - u : u,
                tied = wide > 0.3 ? 1 - 0.85 * wide * Math.exp(-(((t - tie) / 0.13) ** 2)) : 1;
              return smooth(0, 0.5, q) * smooth(1, 0.8, t) * tied;
            },
            give: 1.5,
            hz: 1.7,
            hush: 0.13,
            belly: 0.03,
            firm: 0.12,
          },
        });
        if (wide > 0.3 && !plain) {
          const mid = curtain(0.5, tie);
          wraps(into, {
            m: place([mid.x, mid.y, mid.z], 0, [1.25, 1, 0.75], 0, s * 0.35),
            r: W * 0.075 * (1 + (1 - wide)),
            thick: 0.024,
            count: 2,
            seed: i + s + 3,
            detail,
          });
        }
      }
      yield;
      /* 木杆：前后各一对，交叉着露出头，再加一根脊杆 */
      for (const z of [1, -1])
        for (const s of [1, -1]) {
          const foot = vec(s * (W + 0.022), -0.07, z * (D * 1.045 + (z > 0 ? 0.035 : 0.012))),
            q = vec(-s * W * past, H * (1 + past) + 0.02, z * (D + (s > 0 ? 0.028 : -0.014)));
          pole(into, foot, q, {
            from: R * 1.12,
            to: R * 0.95,
            colours: wood,
            seed: i * 6 + z * 2 + s + 5,
            detail,
            sides: 7,
          });
        }
      pole(into, vec(0, H + 0.012, -D - 0.075), vec(0, H + 0.012, D + 0.095), {
        from: R * 0.9,
        colours: wood,
        seed: i + 70,
        detail,
        sides: 7,
        ends: "both",
      });
      if (!plain)
        for (const z of [1, -1])
          wraps(into, {
            m: place([0, H + 0.022, z * (D + 0.012)], 0, 1, 0, 0.75),
            r: R * 1.75,
            thick: 0.016,
            count: 3,
            seed: i + z + 2,
            detail,
          });
      /* 四角的拉绳和木钉 */
      if (!plain)
        for (const s of [1, -1])
          for (const z of [0.5, -0.5]) {
            const a = roof(s as 1 | -1, 0.5 + z * 0.9, 0.34),
              b = vec(s * (W + 0.15), 0.03, a.z * 1.12);
            cord(into, [a, b], { r: 0.0055, detail });
            pole(into, vec(b.x - s * 0.012, -0.04, b.z), vec(b.x + s * 0.022, 0.065, b.z), {
              from: 0.014,
              colours: wood,
              seed: i + s,
              detail: 2,
            });
          }
      /* 地上一张垫子 */
      loft(
        into,
        [0.006, 0.02].map((y) => {
          const h = hoop(1, y, 4);
          return h.map((p, q) =>
            vec((q === 0 || q === 3 ? -1 : 1) * W * 0.93, p.y, (q < 2 ? 1 : -1) * D * 0.985),
          );
        }),
        {
          stuff: "plaster",
          ink: () => blend(ink("#e0a87c"), pale, 0.2),
          lid: true,
          seed: 3,
          /* 帐篷里头暗一点，雪也落不进来 */ open: () => 0.42,
        },
      );

      dressed(H * (1 + past));
      lit(vec(0.02, 0.018, D * 0.35));
    }),
  lay(site, v) {
    const r = dice(site.seed * 43 + 23),
      H = num(v, "tall"),
      W = num(v, "wide") / 2,
      D = num(v, "deep") / 2,
      feet: Foot[] = [],
      blocks: Block[] = [];
    /* 方方的一块地：几个椭圆拼起来 */
    for (const x of [-0.5, 0, 0.5])
      for (const z of [-0.52, 0, 0.52])
        feet.push({ x: x * W, z: z * D, rx: W * 0.52, rz: D * 0.5, bare: 0.08, dark: 0.45, hull: "box" });
    /* 门口踩出来的 */
    feet.push({ x: 0, z: D + 0.1, rx: W * 0.42, rz: 0.11, bare: 0.08, dark: 0.1, door: true });
    feet.push(...yardFeet(v, site.seed % LOOKS, D));
    /* 四根杆子的脚。布不挡在这里：球撞上去是软的，门开着就滚得进去 */
    for (const x of [-1, 1])
      for (const z of [-1, 1]) blocks.push({ t: "post", x: x * W, z: z * D * 1.05, r: 0.028, top: H * 0.3 });
    /* 小草沿着布的下沿外面长，门帘掀开多宽就让开多宽。后面那片布越松越往外鼓 */
    const [X, back, front] = [W + 0.04, -D * 1.045 - 0.045 - num(v, "slack") * 0.05, D * 1.045 + 0.075],
      way = Math.max(W * 0.42, W * 0.72 * num(v, "open"));
    if (str(v, "form") !== "ridge") {
      const R = num(v, "wide") * 0.47;
      return stand(site, SPAN, {
        puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.98, 1.03) }],
        feet: [
          { x: 0, z: 0, rx: R * 0.97, rz: R * 0.97, bare: 0.09, dark: 0.45, hull: "round" },
          { x: 0, z: R + 0.1, rx: R * 0.45, rz: 0.11, bare: 0.08, dark: 0.1, door: true },
          ...yardFeet(v, site.seed % LOOKS, R),
        ],
        hem: {
          line: Array.from({ length: 14 }, (_, k) => {
            const a = (k / 14) * Math.PI * 2;
            return [Math.sin(a) * (R + 0.045), Math.cos(a) * (R + 0.045)];
          }),
          gaps: [{ x: 0, z: R, rx: R * 0.62, rz: 0.2 }],
        },
        blocks: [{ t: "post", x: 0, z: -0.02, r: 0.03, top: H }],
        lamps: [lampOf(v, 0.02, 0.13, 0.05, 1)],
      });
    }
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.98, 1.03) }],
      feet,
      hem: {
        line: [
          [X, front],
          [X, back],
          [-X, back],
          [-X, front],
        ],
        gaps: [{ x: 0, z: front, rx: way, rz: 0.2 }],
      },
      blocks,
      lamps: [lampOf(v, 0.02, 0.13, D * 0.42, 1)],
    });
  },
  staging: { as: ["hero", "near"], mood: ["camp", "wild", "valley", "coast", "festival"], wide: 0.8, k: 1.1 },
};

export default rooted(tent);
