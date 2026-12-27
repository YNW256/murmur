import { loose, rooted } from "../props/rooted";
import { blend, dice, ink, place, smooth } from "../../engine/kit/clay";
import { num, on, str, type Asset } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { timber } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { flutter } from "./cloth";
import { cord, LOOKS, looks, pole, stand, vec, wraps } from "./common";
import { choice, hamper, pail, roam, suit, woods } from "./trinkets";

const SPAN = 0.7;

/** 晾衣绳：两根木桩拉一根绳，夹着几块布，风来了就摆 */
export const clothesline: Asset = {
  id: "clothesline",
  name: "晾衣绳",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "wash",
      "晾着什么",
      "some",
      [
        ["some", "布和小衣服"],
        ["all", "一家人的衣服"],
        ["sheets", "几张大床单"],
        ["socks", "一排袜子"],
      ],
      ["all", "some", "sheets", "socks", "all"],
    ),
    choice(
      "posts",
      "桩的样子",
      "pole",
      [
        ["pole", "两根木桩"],
        ["tee", "丁字架"],
        ["fork", "带杈的树枝"],
      ],
      ["tee", "pole", "pole", "fork"],
    ),
    roam(metres("wide", "两根桩隔多远", 0.6, 3, 1.4, 0.05), [1.15, 1.75]),
    roam(metres("tall", "桩多高", 0.5, 1.6, 0.92, 0.02), [0.8, 1.06]),
    {
      t: "num",
      key: "sag",
      name: "绳子垂多少",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.1,
      d: 2,
      roam: [0.04, 0.17],
    },
    roam(count("many", "几块布", 1, 12, 5), [3, 7]),
    {
      t: "num",
      key: "size",
      name: "布多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: 0.15,
    },
    { t: "num", key: "blow", name: "风里摆多少", min: 0, max: 2, step: 0.05, at: 1, u: "倍", d: 2 },
    { t: "tog", key: "shirts", name: "有小衣服", at: true },
    choice(
      "under",
      "绳子底下",
      "none",
      [
        ["none", "空着"],
        ["basket", "一筐衣服"],
        ["pail", "一只水桶"],
      ],
      ["none", "basket", "basket", "pail"],
    ),
    ...suit(
      "cloth",
      [
        ["#fff1dc", "#efbf5f", "#cf7365", "#84a9bd"],
        ["#fff1dc", "#efbf5f", "#cf7365", "#84a9bd"],
        ["#fff4e4", "#8fb7ae", "#f0cf8e", "#e39a86"],
        ["#f4efe2", "#a9c0d6", "#6f93b4", "#e8d6b8"],
        ["#fff0e6", "#e6a9b4", "#b9c78f", "#f3cf8a"],
        ["#f1e2c4", "#c98d6c", "#94a878", "#e5b65e"],
      ],
      colour("a", "第一种布", "#fff1dc"),
      colour("b", "第二种布", "#efbf5f"),
      colour("c", "第三种布", "#cf7365"),
      colour("d", "第四种布", "#84a9bd"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 5, 5)),
  ],
  pieces: (v) =>
    looks("clothesline", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 101 + 29),
        plain = detail === 2,
        W = num(v, "wide") / 2,
        H = num(v, "tall"),
        wood = woodInk(str(v, "wood")),
        R = 0.042,
        /* 两根桩被绳子拽着，都往里歪一点 */
        lean = [r.of(0.02, 0.05), r.of(0.02, 0.05)],
        knot = H - 0.085,
        ends = [vec(-W + lean[0] * 0.8, knot, 0), vec(W - lean[1] * 0.8, knot + r.of(-0.02, 0.02), 0)],
        /* 再垂也离地一截，不然布全拖在草里 */
        drop = Math.min(num(v, "sag") * W * 2, H * 0.4),
        at = (t: number) =>
          ends[0]
            .clone()
            .lerp(ends[1], t)
            .add(vec(0, -drop * 4 * t * (1 - t), 0));
      const post = str(v, "posts");
      if (post === "tee")
        for (const s of [-1, 1]) {
          /* 丁字架：顶上一根横木，两头斜撑 */
          pole(into, vec(s * W * 0.985, knot + 0.035, -0.17), vec(s * W * 0.985, knot + 0.035, 0.17), {
            from: R * 0.72,
            colours: wood,
            seed: i + s + 70,
            detail,
            sides: 7,
            crowd: true,
            ends: "both",
          });
          for (const z of [1, -1])
            pole(into, vec(s * W * 0.985, knot - 0.13, 0), vec(s * W * 0.985, knot + 0.02, z * 0.12), {
              from: R * 0.42,
              colours: wood,
              seed: i + s + z + 75,
              detail: 2,
            });
        }
      else if (post === "fork")
        for (const s of [-1, 1])
          for (const z of [1, -1])
            pole(
              into,
              vec(s * (W - 0.03), knot - 0.07, 0),
              vec(s * (W + 0.0), H + 0.1 - (z > 0 ? 0 : 0.035), z * 0.085),
              {
                from: R * 0.74,
                to: R * 0.5,
                colours: wood,
                seed: i + s * 3 + z + 80,
                detail,
                sides: 6,
                crowd: true,
              },
            );
      const under = str(v, "under"),
        put = (i % 2 ? 1 : -1) * W * 0.5;
      if (under === "basket") hamper(l, [put, 0, 0.24], 0.125, { load: "cloth", seed: i + 1, detail });
      else if (under === "pail")
        pail(l, [put, 0, 0.22], 0.095, { load: "water", seed: i + 1, detail, metal: i % 2 > 0 });
      [-1, 1].forEach((s, k) => {
        pole(into, vec(s * W, -0.1, 0), vec(s * (W - lean[k]), post === "fork" ? knot - 0.02 : H, 0), {
          from: R * 1.08,
          to: R * 0.94,
          colours: wood,
          seed: i * 4 + k + 1,
          detail,
          sides: 8,
          crowd: post === "fork",
        });
        wraps(into, {
          m: place([ends[k].x, knot, 0], 0, 1, 0, s * lean[k]),
          r: R * 0.98,
          thick: 0.028,
          count: 2,
          seed: i + k,
          detail,
        });
      });
      cord(
        into,
        Array.from({ length: 9 }, (_, q) => at(q / 8)),
        { r: 0.0085, detail, rows: plain ? 8 : 20 },
      );
      /* 布：宽窄高低不一样，一块接一块 */
      const wash = str(v, "wash"),
        /* 床单又宽又少，袜子又小又多 */
        n =
          wash === "sheets"
            ? Math.max(2, Math.round(num(v, "many") * 0.5))
            : wash === "socks"
              ? num(v, "many") + 1
              : num(v, "many"),
        inks = ["a", "b", "c", "d"].map((q) => ink(str(v, q))),
        wides = Array.from({ length: n }, () => r.of(0.82, 1.2)),
        whole = wides.reduce((a, b) => a + b, 0),
        room = (W * 2 - 0.3) / (whole + (n - 1) * 0.16),
        scale = num(v, "size"),
        unit = Math.min(room, (wash === "sheets" ? 0.46 : wash === "socks" ? 0.2 : 0.235) * scale),
        gap = Math.max(0.16 * unit, (W * 2 - 0.3 - unit * whole) / Math.max(1, n + 1)),
        line = W * 2;
      let x = (line - (unit * whole + gap * (n - 1))) / 2;
      for (let k = 0; k < n; k++) {
        const w = unit * wides[k],
          t0 = x / line,
          t1 = (x + w) / line,
          a = at(t0),
          b = at(t1),
          tall = Math.min(
            Math.min(a.y, b.y) - 0.13,
            r.of(0.27, 0.4) * scale * (wash === "sheets" ? 1.35 : wash === "socks" ? 0.72 : 1),
          ),
          /* 这一件是什么：床单、上衣、裤子、裙子、袜子、毛巾 */
          kind =
            wash === "socks"
              ? "socks"
              : wash === "sheets"
                ? "sheet"
                : wash === "all"
                  ? ["shirt", "trousers", "dress", "towel", "shirt", "socks"][(k + i * 2) % 6]
                  : on(v, "shirts") && k % 3 === 1
                    ? "shirt"
                    : "sheet",
          base = inks[(k + i) % 4],
          deep = blend(base, ink("#6c5a7c"), 0.2),
          light = blend(base, ink("#fff8ea"), 0.35),
          shirt = kind === "shirt",
          luck = r(),
          bend = r.of(-1, 1),
          sway = num(v, "blow") * 11,
          face = vec(0, 0.1, 1),
          /* 薄薄的，夹在绳上：一划就荡起来，球一钻就过去 */
          loose = { give: 1.5, light: true, hz: 1.15, hush: 0.1, firm: 0.045 },
          /* 布不是平的：竖着几道软褶，下摆往一边飘 */
          sheet =
            (left: number, right: number, top: number, low: number, flare: number) =>
            (u: number, q: number) => {
              const p = a.clone().lerp(b, left + (right - left) * u);
              p.x += (u - 0.5) * flare * q * w;
              p.y +=
                0.006 -
                top -
                (low - top) * q -
                0.012 * Math.sin(u * 3.14) * (1 - q) +
                0.008 * Math.sin(u * 7 + luck * 9) * q;
              p.z += 0.02 * Math.sin(u * 8 + luck * 6) * (0.25 + q) + bend * 0.045 * q * q;
              return p;
            },
          tone = (u: number, q: number) =>
            blend(
              blend(base, deep, 0.35 * smooth(0.2, 1, 0.5 - 0.5 * Math.sin(u * 8 + luck * 6)) + 0.1 * q),
              light,
              0.4 * smooth(0.2, 1, 0.5 + 0.5 * Math.sin(u * 8 + luck * 6)),
            );
        x += w + gap;
        const grid = { nu: [8, 5, 2][detail], nv: [6, 4, 2][detail] };
        if (shirt) {
          /* 小衣服：身子一块，两只袖子往下耷拉 */
          flutter(l.leafy, sheet(0.22, 0.78, 0, tall * 0.92, 0.12), {
            ...grid,
            colour: tone,
            sway,
            luck,
            face,
            loose,
          });
          for (const s of [0, 1]) {
            const from = s ? 0.78 : 0.22,
              side = s ? 1 : -1;
            flutter(
              l.leafy,
              (u, q) => {
                const p = a.clone().lerp(b, from);
                /* u 是袖子的宽，q 是从肩到袖口 */
                p.x += side * q * w * 0.36 - side * 0.004;
                p.y += 0.006 - u * tall * (0.3 - 0.06 * q) - q * tall * 0.2;
                p.z += 0.012 * Math.sin(q * 5 + luck * 5) + bend * 0.01 * q;
                return p;
              },
              {
                nu: plain ? 1 : 2,
                nv: plain ? 1 : 3,
                colour: (u, q) => (q > 0.95 ? light : tone(u * 0.6, q)),
                sway: sway * 0.35,
                luck,
                face,
                loose: { ...loose, give: 1, firm: 0 },
              },
            );
          }
          /* 领口一道浅边 */
          flutter(
            l.leafy,
            (u, q) => {
              const p = a.clone().lerp(b, 0.36 + 0.28 * u);
              p.y += 0.008 - q * tall * 0.13 * Math.sin(Math.PI * u) - 0.002;
              p.z += 0.02 * Math.sin((0.25 + 0.5 * u) * 8 + luck * 6) * 0.25 + 0.006;
              return p;
            },
            { nu: plain ? 2 : 6, nv: 1, colour: () => deep, sway: 0, luck, face },
          );
        } else if (kind === "trousers") {
          /* 裤子：腰一截，两条裤腿 */
          const small = { nu: plain ? 1 : 3, nv: plain ? 1 : 4 },
            hung = { colour: tone, sway, luck, face, loose };
          flutter(l.leafy, sheet(0.2, 0.8, 0, tall * 0.34, 0.05), {
            ...small,
            nu: plain ? 2 : 6,
            nv: plain ? 1 : 2,
            ...hung,
            sway: sway * 0.2,
          });
          for (const s of [0, 1])
            flutter(
              l.leafy,
              (u, q) =>
                sheet(
                  0.2,
                  0.8,
                  0,
                  tall * 1.12,
                  0.05,
                )(s ? 0.53 + u * 0.47 : u * 0.47, 0.3 + q * 0.7).add(vec((s ? 1 : -1) * q * 0.012, 0, 0)),
              {
                ...small,
                ...hung,
                colour: (u, q) => (q > 0.95 ? deep : tone(u, q)),
              },
            );
          flutter(l.leafy, (u, q) => sheet(0.2, 0.8, 0, tall * 0.07, 0.02)(u, q).add(vec(0, 0.001, 0.006)), {
            nu: plain ? 1 : 4,
            nv: 1,
            colour: () => deep,
            sway: 0,
            luck,
            face,
          });
        } else if (kind === "dress") {
          /* 小裙子：窄窄的上身，裙摆一路放开，腰上一道 */
          flutter(l.leafy, sheet(0.3, 0.7, 0, tall * 1.18, 0.62), {
            ...grid,
            colour: (u, q) => (q > 0.92 ? light : tone(u, q)),
            sway,
            luck,
            face,
            loose,
          });
          flutter(
            l.leafy,
            (u, q) => sheet(0.3, 0.7, 0, tall * 1.18, 0.62)(u, 0.3 + q * 0.07).add(vec(0, 0, 0.007)),
            {
              nu: grid.nu,
              nv: 1,
              colour: () => blend(inks[(k + i + 1) % 4], ink("#fff8ea"), 0.1),
              sway: sway * 0.2,
              luck,
              face,
            },
          );
        } else if (kind === "socks") {
          /* 一双袜子：袜筒往下，脚尖朝外 */
          for (const s of [0, 1]) {
            const x0 = s ? 0.56 : 0.12,
              hang = { sway: sway * 0.5, luck: luck + s * 0.1, face, loose: { ...loose, give: 1 } },
              leg = sheet(x0, x0 + 0.3, 0, tall * 0.95, 0);
            flutter(l.leafy, (u, q) => leg(u, q * 0.72), {
              nu: plain ? 1 : 2,
              nv: plain ? 1 : 4,
              colour: (u, q) => (q < 0.2 || (q > 0.45 && q < 0.6) ? light : tone(u, q)),
              ...hang,
            });
            flutter(l.leafy, (u, q) => leg(u * (1.9 - 0.3 * q) - 0.0, 0.7 + q * (0.3 - 0.12 * u)), {
              nu: plain ? 1 : 4,
              nv: plain ? 1 : 2,
              colour: (u, q) => (u > 0.7 ? deep : tone(u, q)),
              ...hang,
            });
          }
        } else if (kind === "towel") {
          /* 毛巾：一道深一道浅 */
          const bands = plain ? 3 : 7;
          for (let q0 = 0; q0 < bands; q0++)
            flutter(l.leafy, (u, q) => sheet(0.12, 0.88, 0, tall * 0.9, 0)(u, (q0 + q) / bands), {
              nu: plain ? 1 : 5,
              nv: 1,
              colour: () => (q0 % 2 ? light : base),
              sway: sway * ((q0 + 0.5) / bands),
              luck,
              face,
            });
        } else {
          flutter(l.leafy, sheet(0, 1, 0, tall, 0.06), {
            ...grid,
            colour: (u, q) => (q > 0.86 && k % 2 ? blend(tone(u, q), light, 0.7) : tone(u, q)),
            sway,
            luck,
            face,
            loose,
          });
          /* 搭过绳子去的那一小截 */
          if (!plain)
            flutter(
              l.leafy,
              /* 褶子和前面那片一样起伏，只是退到后头，才不会从前面戳出来 */
              (u, q) => sheet(0, 1, 0, tall, 0.06)(u, q * 0.22).add(vec(0, 0, -0.013 - 0.012 * q)),
              { nu: grid.nu, nv: 1, colour: () => deep, sway: sway * 0.09, luck, face: vec(0, 0.1, -1) },
            );
        }
        /* 木夹子 */
        if (!plain)
          for (const q of w < 0.08
            ? [0.5]
            : ({ shirt: [0.27, 0.73], trousers: [0.26, 0.74], dress: [0.36, 0.64], socks: [0.27, 0.71] }[
                kind as "shirt"
              ] ?? [0.14, 0.86])) {
            const p = a.clone().lerp(b, q);
            timber(
              into,
              [p.clone().add(vec(0, 0.034, 0.002)), p.clone().add(vec(r.of(-0.004, 0.004), -0.032, 0.004))],
              { wide: 0.019, tall: 0.03, up: vec(0, 0, 1), colours: wood, seed: i * 9 + k, bevel: 0.004 },
            );
          }
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 31 + 17),
      W = num(v, "wide") / 2,
      ends = [-1, 1];
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.98, 1.03) }],
      feet: [
        ...ends.map((s) => ({ x: s * W, z: 0, rx: 0.055, rz: 0.055, bare: 0.1, dark: 0.5 })),
        ...(str(v, "under") === "none"
          ? []
          : [
              {
                x: ((site.seed % LOOKS) % 2 ? 1 : -1) * W * 0.5,
                z: 0.23,
                rx: 0.1,
                rz: 0.1,
                bare: 0.06,
                dark: 0.45,
              },
            ]),
      ],
      blocks: ends.map((s) => ({ t: "post" as const, x: s * W, z: 0, r: 0.055, top: num(v, "tall") })),
    });
  },
};

clothesline.staging = { as: ["near", "far"], mood: ["village", "farm", "garden"], wide: 0.85 };
export default rooted(clothesline, { at: 1.4, tall: 1.17, around: loose(0.085, 0.7) });
