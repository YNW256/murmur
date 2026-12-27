import { loose, rooted } from "../props/rooted";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, on, str, type Asset } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { woodInk } from "../houses/wall";
import { nailed } from "../../engine/kit/pane";
import { drape } from "./cloth";
import { cord, LOOKS, looks, pole, stand, vec, wraps } from "./common";
import { choice, donut, fin, roam, suit, woods } from "./trinkets";
import { bouquet } from "../props/greens";
import { turn } from "../props/turn";
import { limb } from "../../engine/kit/limb";

const SPAN = 0.75;

/** 吊床：两根粗木桩之间兜着一张条纹布，里面搁一只枕头 */
export const hammock: Asset = {
  id: "hammock",
  name: "吊床",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "stand",
      "挂在哪",
      "posts",
      [
        ["posts", "两根木桩"],
        ["fork", "两根带杈的树干"],
        ["arc", "弯木架子"],
      ],
      ["posts", "fork", "arc", "posts"],
    ),
    roam(metres("wide", "两根桩隔多远", 0.8, 2.8, 1.3, 0.05), [1.15, 1.6]),
    roam(metres("tall", "桩多高", 0.4, 1.4, 0.72, 0.02), [0.64, 0.86]),
    roam(metres("post", "桩多粗", 0.03, 0.12, 0.078, 0.002), [0.055, 0.092]),
    roam(metres("sheet", "布多宽", 0.2, 0.9, 0.5, 0.02), [0.42, 0.6]),
    {
      t: "num",
      key: "sag",
      name: "垂多少",
      min: 0.05,
      max: 0.45,
      step: 0.01,
      at: 0.31,
      d: 2,
      roam: [0.22, 0.38],
    },
    {
      t: "num",
      key: "fold",
      name: "两边兜起来多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.32,
      d: 2,
      roam: [0.1, 0.5],
    },
    choice(
      "print",
      "布的花样",
      "long",
      [
        ["long", "顺着的条纹"],
        ["cross", "横着的条纹"],
        ["plain", "一色"],
        ["patch", "拼布"],
      ],
      ["long", "cross", "plain", "patch", "long"],
    ),
    roam(count("stripes", "几道条纹", 1, 15, 5), [3, 9]),
    choice(
      "edge",
      "两边",
      "none",
      [
        ["none", "光边"],
        ["tassel", "流苏"],
      ],
      ["none", "tassel"],
    ),
    { t: "tog", key: "pillow", name: "放着枕头", at: true, roam: 0.7 },
    choice(
      "extra",
      "还放着",
      "none",
      [
        ["none", "没有别的"],
        ["book", "一本翻开的书"],
        ["blanket", "一条毯子"],
        ["hat", "一顶草帽"],
      ],
      ["none", "book", "blanket", "hat"],
    ),
    ...suit(
      "cloth:0:5",
      [
        ["#e2806c", "#fff0da", "#f2c06c"],
        ["#e2806c", "#fff0da", "#f2c06c"],
        ["#7fb0a4", "#f7f1dd", "#e08a74"],
        ["#7f9fc0", "#f6f0e4", "#f2c06c"],
        ["#e6bb62", "#fff4d9", "#8fb0a0"],
        ["#c98fa0", "#fff0e8", "#a9c08a"],
        ["#d3a877", "#f4e2c4", "#d98a70"],
      ],
      colour("a", "条纹", "#e2806c"),
      colour("b", "布的底色", "#fff0da"),
      colour("cushion", "枕头", "#f2c06c"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 1, 5)),
  ],
  /* 桩子一块，挂在中间的一整张床一块：床要荡，桩子不动 */
  pieces: (v) => [
    ...looks(
      "hammock-posts",
      { wide: v.wide, tall: v.tall, post: v.post, wood: v.wood, stand: v.stand },
      (l, i, detail) => {
        const into = l.solid,
          W = num(v, "wide") / 2,
          H = num(v, "tall"),
          P = num(v, "post"),
          lean = 0.06,
          knot = H - P * 1.7,
          stand_ = str(v, "stand"),
          wood = woodInk(str(v, "wood"));
        /* 弯木架子：一根弯成船底的粗木条，两头翘起来，下面两根横脚 */
        if (stand_ === "arc") {
          const T = P * 0.72,
            X = W + 0.02,
            path = [-1, -0.86, -0.5, 0, 0.5, 0.86, 1].map((k) =>
              vec(k * X, 0.055 + (H - 0.055) * Math.abs(k) ** 3.4, 0),
            );
          limb(
            {
              path,
              radius: (t) => T * (0.82 + 0.34 * Math.sin(Math.PI * t)),
              around: [9, 7, 5][detail],
              rows: [22, 14, 9][detail],
              colours: wood,
              cap: true,
              seed: i,
            },
            into,
          );
          for (const s of [1, -1]) {
            pole(into, vec(s * X * 0.5, 0.045, -0.27), vec(s * X * 0.5, 0.045, 0.27), {
              from: T * 0.92,
              colours: wood,
              seed: i + s + 5,
              detail,
              sides: 8,
              ends: "both",
            });
            donut(into, place([s * X * 0.985, H * 0.955, 0], 0, 1, Math.PI / 2), {
              R: T * 0.7,
              r: 0.008,
              bits: detail === 2 ? 6 : 10,
              around: 4,
              ink: (_a, n) => blend(ink("#8f8a88"), ink("#cfc8bf"), smooth(-0.5, 0.8, n.y)),
            });
            wraps(into, {
              m: place([s * X * 0.97, knot, 0], 0, 1, 0, -s * 0.12),
              r: T * 0.9,
              thick: P * 0.4,
              count: 2,
              seed: i + s,
              detail,
            });
          }
          return;
        }
        for (const s of [1, -1]) {
          if (stand_ === "fork") {
            /* 带杈的树干：往上分成两叉，锯断的枝头，一小把叶子 */
            const root = vec(s * (W + 0.05), -0.1, 0),
              crotch = vec(s * (W + 0.035), H * 0.92, 0);
            limb(
              {
                path: [root, vec(s * (W + 0.02), H * 0.4, 0.012 * s), crotch],
                radius: (t) => P * (1.32 - 0.4 * t + 0.5 * Math.exp(-t * 9)),
                around: [10, 8, 6][detail],
                rows: [8, 5, 3][detail],
                lobe: (a) => 1 + 0.07 * Math.cos(a * 3 + i),
                seed: i + 3 * s,
              },
              into,
            );
            for (const k of [1, -1]) {
              const tip = crotch.clone().add(vec(s * (k > 0 ? 0.13 : -0.02), k > 0 ? 0.24 : 0.17, k * 0.1));
              limb(
                {
                  path: [
                    crotch.clone().add(vec(0, -0.06, 0)),
                    crotch
                      .clone()
                      .lerp(tip, 0.45)
                      .add(vec(s * 0.02, 0, k * 0.012)),
                    tip,
                  ],
                  radius: (t) => P * (0.84 - 0.34 * t),
                  around: [8, 6, 5][detail],
                  rows: 4,
                  cap: true,
                  seed: i + k + 7,
                },
                into,
              );
              if (k > 0)
                bouquet(
                  {
                    at: tip.clone().add(vec(s * 0.02, 0.05, 0.01)),
                    size: [0.12, 0.09, 0.12],
                    leaf: 0.12,
                    count: [8, 7, 5][detail],
                    blooms: 0,
                    bloom: "#ffffff",
                    seed: i * 3 + s + 4,
                    detail: detail === 0 ? 1 : detail,
                  },
                  l,
                );
            }
            wraps(into, {
              m: place([s * (W + 0.02), knot, 0]),
              r: P * 1.0,
              thick: P * 0.42,
              count: 3,
              seed: i + s,
              detail,
            });
            continue;
          }
          pole(into, vec(s * (W + 0.02), -0.12, 0), vec(s * (W + lean * 0.5), H, 0), {
            from: P * 1.06,
            to: P * 0.95,
            colours: woodInk(str(v, "wood")),
            seed: i * 4 + s + 2,
            detail,
            sides: 9,
          });
          wraps(into, {
            m: place([s * (W + 0.03), knot, 0]),
            r: P * 0.98,
            thick: P * 0.42,
            count: 3,
            seed: i + s,
            detail,
          });
        }
      },
    ),
    ...looks("hammock", { ...v, wood: 0 }, (l, i, detail) => {
      const into = new Solid(),
        r = dice(i * 63 + 19),
        plain = detail === 2,
        W = num(v, "wide") / 2,
        H = num(v, "tall"),
        P = num(v, "post"),
        S = num(v, "sheet") / 2,
        knot = H - P * 1.7,
        /* 布占中间一段，两头是一把散开的绳 */
        half = W * 0.66,
        /* 再松也不拖到地上 */
        drop = Math.min(num(v, "sag") * W * 2, knot - 0.13),
        fold = num(v, "fold"),
        line = (x: number) => knot - drop * (1 - (x / W) ** 2),
        a = ink(str(v, "a")),
        b = ink(str(v, "b")),
        n = num(v, "stripes"),
        /* u 横着（-1 到 1），t 顺着（-1 到 1）：越靠两头收得越窄、兜得越深 */
        sheet = (u: number, t: number) => {
          const x = t * half,
            near = 1 - 0.42 * Math.abs(t) ** 2.4,
            q = u * (0.5 + 0.75 * fold) * 1.2,
            wide = S * near;
          return vec(
            x,
            line(x) +
              (1 - Math.cos(q)) * wide * (0.9 + fold) +
              0.006 * Math.sin(t * 9 + u * 3 + i) -
              0.012 * (1 - t * t) * (1 - u * u),
            (Math.sin(q) / Math.sin((0.5 + 0.75 * fold) * 1.2)) * wide * (1 - 0.18 * fold),
          );
        };
      for (const s of [1, -1]) {
        /* 散开的一把绳 */
        const m = plain ? 3 : 7,
          at = vec(s * (W - P * 0.9), knot - 0.006, 0);
        for (let k = 0; k < m; k++) {
          const u = (k / (m - 1)) * 1.8 - 0.9;
          cord(into, [at, sheet(u, s * 0.995)], { r: 0.0075, detail });
        }
        cord(into, [vec(s * W, knot, 0), at], { r: 0.016, detail });
      }
      const print = str(v, "print"),
        mid = blend(a, b, 0.5),
        spot = dice(i * 7 + 3),
        cells =
          print === "cross"
            ? [n + (n % 2 ? 0 : 1), 1]
            : print === "patch"
              ? [7, 4]
              : print === "plain"
                ? [1, 1]
                : [1, n],
        colours = (x: number, j: number) => {
          if (print === "plain") return a;
          if (print === "patch")
            return [a, b, mid, b, blend(a, ink("#f3cf8a"), 0.6)][Math.floor(spot.at(x * 5 + j * 11) * 5)];
          if (print === "cross") return x % 2 ? a : b;
          const k = Math.round(j - (n - 1) / 2);
          return Math.abs(k) % 2 ? a : b;
        };
      /* 条纹顺着长的方向走 */
      const ride = drape(into, (u, w) => sheet(1 - w * 2, u * 2 - 1), {
        nu: cells[0],
        nv: cells[1],
        split: plain
          ? Math.max(1, Math.round(2 / Math.min(2, cells[0])))
          : print === "long"
            ? detail
              ? 4
              : 6
            : print === "plain"
              ? detail
                ? 7
                : 11
              : print === "cross"
                ? detail
                  ? 3
                  : 5
                : detail
                  ? 1
                  : 2,
        colour: colours,
        lining: "same",
        seed: i,
        /* 兜得住球：往下坠一截，再托住。两头让绳子拽着 */
        loose: {
          free: nailed({ left: true, right: true }, 0.42),
          fine: detail ? undefined : [3, 1],
          /* 手一推主要是整张床荡起来，布面只起一点波 */ give: 0.5,
          hz: 1.6,
          hush: 0.17,
          belly: 0.012,
          firm: 0.3,
          perch: true,
        },
      });
      /* 两头各缝一道木条似的厚边 */
      for (const s of [1, -1])
        cord(
          into,
          [-1, -0.5, 0, 0.5, 1].map((u) => sheet(u, s)),
          { r: 0.0095, colour: "#e2c096", detail },
        );
      /* 流苏：两边一溜短穗子，跟着布走 */
      if (str(v, "edge") === "tassel" && !plain) {
        const m = detail ? 9 : 13,
          tone = "#" + blend(b, a, 0.18).getHexString();
        for (const e of [1, -1])
          for (let k = 0; k < m; k++) {
            const t = ((k + 0.5) / m) * 1.9 - 0.95,
              p = sheet(e, t),
              from = into.pos.length / 3;
            cord(
              into,
              [
                p.clone().add(vec(0, 0.004, 0)),
                p.clone().add(vec(0.004 * Math.sin(k * 2), -0.075 - 0.012 * Math.sin(k * 5), e * 0.012)),
              ],
              {
                r: 0.0085,
                colour: tone,
                detail: 2,
              },
            );
            ride?.(from, () => [(t + 1) / 2, e > 0 ? 0 : 1]);
          }
      }
      const extra = str(v, "extra"),
        seat = (i % 2 ? -1 : 1) * 0.3,
        rest = sheet(0, seat),
        tiltBy = Math.atan2(sheet(0, seat + 0.1).y - sheet(0, seat - 0.1).y, half * 0.2),
        since = into.pos.length / 3;
      if (extra === "book") {
        /* 翻开扣着的一本书 */
        const c = ink(str(v, "cushion")),
          page = ink("#fff6e4");
        for (const e of [1, -1]) {
          const q = (x: number, y: number, z: number) => vec(x, y, e * z);
          const rim = [
            q(-0.075, 0.052, 0.004),
            q(0.075, 0.052, 0.004),
            q(0.078, 0.006, 0.088),
            q(-0.078, 0.006, 0.088),
          ];
          const inner = rim.map((p) =>
            p
              .clone()
              .add(vec(0, -0.006, -0.002 * e))
              .multiply(vec(0.94, 1, 0.96)),
          );
          const m = place([rest.x, rest.y + 0.012, rest.z], 0.5, 1, 0, tiltBy);
          fin(into, m, e > 0 ? [...rim].reverse() : rim, c, c);
          fin(into, m, e > 0 ? [...inner].reverse() : inner, page, page);
        }
      } else if (extra === "hat") {
        const c = ink("#e6c07c"),
          pale = ink("#f6dfa8"),
          one = new Solid();
        turn(
          {
            steps: [
              { r: 0.15, y: 0 },
              { r: 0.152, y: 0.008, edge: 0.004 },
              { r: 0.076, y: 0.02 },
              { r: 0.07, y: 0.07 },
              { r: 0.04, y: 0.09 },
              { r: 0.001, y: 0.093, edge: 0 },
            ],
            sides: plain ? 8 : 15,
            rib: 0,
            wobble: 0.01,
            face: (nn, p) =>
              p.y > 0.02 && p.y < 0.044 ? ink(str(v, "a")) : blend(c, pale, smooth(0, 1, nn.y) * 0.7),
            edge: () => pale,
            stuff: "plaster",
            round: 0.7,
            seed: i,
            detail,
          },
          one,
        );
        into.add(one, place([rest.x, rest.y + 0.012, rest.z], 0, 1, 0, tiltBy));
      } else if (extra === "blanket") {
        /* 搭着的一条毯子，从一边垂下来 */
        const c = ink(str(v, "cushion")),
          d = blend(c, ink("#fff6e4"), 0.5);
        drape(
          into,
          (u, w) => {
            const t = seat + (0.5 - u) * 0.62,
              x = w * 1.65 - 0.5,
              p = sheet(Math.max(-1, Math.min(1, x)), t);
            return p.add(
              vec(
                0.004 * Math.sin(w * 9),
                0.013 - Math.max(0, x - 1) * S * 0.8,
                Math.max(0, x - 1) * 0.03 + (x > 1 ? 0.012 : 0),
              ),
            );
          },
          {
            nu: plain ? 1 : 5,
            nv: plain ? 4 : 7,
            split: 1,
            colour: (x) => (x % 2 ? d : c),
            lining: "same",
            seed: 6,
          },
        );
      }
      if (extra !== "none")
        ride?.(
          since,
          extra === "blanket"
            ? (p) => [(p.x / half + 1) / 2, 0.5 - p.z / (S * 2.2)]
            : () => [(seat + 1) / 2, 0.5],
        );
      if (on(v, "pillow")) {
        /* 枕头：四角尖尖、中间鼓的一块 */
        const c = ink(str(v, "cushion")),
          pale = blend(c, ink("#fff4de"), 0.42),
          dim = blend(c, ink("#8a5a50"), 0.3),
          m = plain ? 3 : 6,
          one = new Solid(),
          size = Math.min(0.17, S * 0.7);
        for (const face of [1, -1]) {
          const ids = Array.from({ length: m + 1 }, (_, x) =>
            Array.from({ length: m + 1 }, (_, z) => {
              const [p, q] = [(x / m) * 2 - 1, (z / m) * 2 - 1],
                puff = (1 - p ** 4) * (1 - q ** 4),
                pinch =
                  1 -
                  0.1 * (1 - Math.abs(p) ** 2) * Math.abs(q) ** 3 -
                  0.1 * (1 - Math.abs(q) ** 2) * Math.abs(p) ** 3,
                nn = vec(p * 0.55, face * (0.35 + puff), q * 0.55).normalize();
              return one.put(
                {
                  p: [p * size * pinch, face * size * 0.36 * puff ** 0.7, q * size * 0.86 * pinch],
                  n: [nn.x, nn.y, nn.z],
                  ink: blend(blend(c, pale, smooth(0, 1, nn.y) * 0.6), dim, smooth(0, -1, nn.y) * 0.6),
                  skin: [p * size, q * size],
                },
                "plaster",
              );
            }),
          );
          for (let x = 0; x < m; x++)
            for (let z = 0; z < m; z++)
              if (face > 0) one.quad(ids[x][z], ids[x][z + 1], ids[x + 1][z + 1], ids[x + 1][z]);
              else one.quad(ids[x][z], ids[x + 1][z], ids[x + 1][z + 1], ids[x][z + 1]);
        }
        const t = (i % 2 ? 1 : -1) * 0.56,
          p = sheet(0, t),
          slope = Math.atan2(sheet(0, t + 0.1).y - sheet(0, t - 0.1).y, half * 0.2);
        const from = into.pos.length / 3;
        into.add(one, place([p.x, p.y + size * 0.5, p.z], r.of(-0.25, 0.25), 1, 0, slope));
        /* 枕头跟着布上它搁着的那一点走 */
        ride?.(from, () => [(t + 1) / 2, 0.5]);
      }
      l.solid.add(into, place([0, -knot, 0]));
    }),
  ],
  lay(site, v) {
    const r = dice(site.seed * 27 + 81),
      W = num(v, "wide") / 2,
      P = num(v, "post"),
      H = num(v, "tall"),
      tint = r.of(0.98, 1.03);
    return stand(site, SPAN, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint },
        /* 绳结连成一根轴，床绕着它前后荡 */
        {
          piece: LOOKS + (site.seed % LOOKS),
          m: place([0, H - P * 1.7, 0]),
          lie: true,
          part: true,
          split: true,
          joint: "swing",
          tint,
        },
      ],
      feet: [
        ...[1, -1].map((s) => ({
          x: s * (W + 0.02),
          z: 0,
          rx: P * 1.15,
          rz: P * 1.15,
          bare: 0.1,
          dark: 0.5,
        })),
        /* 吊床底下的草矮一截，才看得见它是悬着的 */
        { x: 0, z: 0, rx: W * 0.6, rz: num(v, "sheet") * 0.5, clear: 0, trim: 0.6, dark: 0.3 },
      ],
      /* 布不在这里：球碰上它是软的，见 life/cushion.ts */
      blocks: [1, -1].map((s) => ({ t: "post" as const, x: s * (W + 0.02), z: 0, r: P * 1.1, top: H })),
    });
  },
};

hammock.staging = { as: ["near", "hero"], mood: ["camp", "coast", "garden", "valley"], wide: 0.85 };
export default rooted(hammock, { at: 1.3, tall: 1.17, around: loose(0.1, 0.75) });
