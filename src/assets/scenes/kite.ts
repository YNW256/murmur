import { loose, rooted } from "../props/rooted";
import { blend, dice, ink, place, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { woodInk } from "../houses/wall";
import { LOOKS, looks, pole, stand, vec, wraps } from "./common";
import { choice, roam, suit } from "./trinkets";

const SPAN = 0.35;
type P3 = ReturnType<typeof vec>;

/** 风筝：放在半空的一只菱形风筝，拖着一串蝴蝶结，线拴在地上的小木桩上，风里慢慢晃 */
export const kite: Asset = {
  id: "kite",
  name: "风筝",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "form",
      "什么风筝",
      "diamond",
      [
        ["diamond", "菱形"],
        ["delta", "三角翼"],
        ["butterfly", "蝴蝶"],
        ["fish", "鱼"],
        ["swallow", "燕子"],
      ],
      ["diamond", "delta", "butterfly", "fish", "swallow"],
    ),
    choice(
      "trail",
      "尾巴",
      "bows",
      [
        ["bows", "一串蝴蝶结"],
        ["ribbons", "两条长飘带"],
        ["rings", "一截一截的彩纸"],
      ],
      ["bows", "ribbons", "rings"],
    ),
    roam(metres("high", "放多高", 0.5, 3, 1.05, 0.05), [0.9, 1.4]),
    {
      t: "num",
      key: "away",
      name: "飘出去多远",
      min: 0,
      max: 1.5,
      step: 0.05,
      at: 0.42,
      u: "倍",
      d: 2,
      roam: [0.25, 0.65],
    },
    roam(metres("size", "风筝多大", 0.14, 0.6, 0.35, 0.01), [0.3, 0.42]),
    {
      t: "num",
      key: "slim",
      name: "多瘦长",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1.05,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    roam(count("bows", "几只蝴蝶结", 0, 9, 4), [3, 6]),
    roam(metres("tail", "尾巴多长", 0.1, 1.4, 0.66, 0.02), [0.5, 0.95]),
    { t: "num", key: "blow", name: "风里摆多少", min: 0, max: 2, step: 0.05, at: 1, u: "倍", d: 2 },
    ...suit(
      "cloth:3:4",
      [
        ["#e27c69", "#fff0d6", "#f0be63"],
        ["#e27c69", "#fff0d6", "#f0be63"],
        ["#6fa9a0", "#fbf0cf", "#ee9a6c"],
        ["#7a9ccb", "#fff2dc", "#f0be63"],
        ["#efb552", "#fff6dc", "#d9786a"],
        ["#c187b4", "#ffeede", "#8bb7ae"],
        ["#93b56c", "#fff4d4", "#e58a6c"],
      ],
      colour("a", "第一种颜色", "#e27c69"),
      colour("b", "第二种颜色", "#fff0d6"),
      colour("c", "蝴蝶结", "#f0be63"),
    ),
    colour("wood", "木桩", "#b98462"),
  ],
  pieces: (v) =>
    looks("kite", v, (l, i, detail) => {
      const r = dice(i * 57 + 85),
        plain = detail === 2,
        H = num(v, "high"),
        S = num(v, "size"),
        blow = num(v, "blow"),
        side = i % 2 ? -1 : 1,
        peg = vec(0, 0.1, 0),
        /* 风筝脖子上拴线的地方 */
        at = vec(side * H * num(v, "away"), H, 0),
        out: Leafy = l.leafy,
        /* 整串都按离地多高来晃，线和风筝才不会脱开；簇心放在同一处，步调一样 */
        sway = (y: number) => 26 * blow * Math.max(0, y / H) ** 1.6,
        put = (p: P3, n: P3, c: ReturnType<typeof ink>, tip = 0, luck = -1.3) =>
          out.put(
            { p: p.toArray() as V3, n: n.toArray() as V3, ink: c },
            [at.x * 0.5, 0.28, 0],
            sway(p.y),
            tip,
            luck,
          ),
        ribbon = (
          path: P3[],
          w: number,
          c: ReturnType<typeof ink>,
          tipOf: (t: number) => number = () => 0,
        ) => {
          /* 线是两条十字交叉的细带子，从哪边看都有 */
          for (const across of [vec(0, 0, w), vec(w, 0, 0)]) {
            let last: number[] = [];
            path.forEach((p, k) => {
              const t = tipOf(k / (path.length - 1)),
                row = [
                  put(p.clone().sub(across), vec(0, 0.9, 0.4).normalize(), c, t),
                  put(p.clone().add(across), vec(0, 0.9, 0.4).normalize(), c, t),
                ];
              if (k) {
                out.tri(last[0], last[1], row[0]);
                out.tri(last[1], row[1], row[0]);
              }
              last = row;
            });
          }
        };
      pole(l.solid, vec(0.012, -0.08, 0), vec(-side * 0.02, 0.17, 0), {
        from: 0.032,
        to: 0.028,
        colours: woodInk(str(v, "wood")),
        seed: i + 1,
        detail,
        sides: 7,
      });
      wraps(l.solid, {
        m: place([peg.x, peg.y, 0], 0, 1, 0, side * 0.12),
        r: 0.03,
        thick: 0.017,
        count: 3,
        seed: i + 2,
        detail,
      });
      /* 线：往下坠一点 */
      const m = plain ? 6 : 14;
      ribbon(
        Array.from({ length: m + 1 }, (_, k) => {
          const t = k / m;
          return peg
            .clone()
            .lerp(at, t)
            .add(vec(0, -0.12 * H * t * (1 - t), 0));
        }),
        plain ? 0.005 : 0.0032,
        ink("#c9b193"),
      );
      /* 风筝：脸朝着来的方向，往后仰 */
      const long = S * num(v, "slim"),
        up = vec(side * 0.42, 0.9, 0.1).normalize(),
        face = vec(-side * 0.5, 0.22, 0.84).normalize(),
        right = up.clone().cross(face).normalize(),
        front = right.clone().cross(up).normalize(),
        p = (x: number, y: number, z = 0) =>
          at
            .clone()
            .addScaledVector(right, x * S)
            .addScaledVector(up, y * long)
            .addScaledVector(front, z * S),
        a = ink(str(v, "a")),
        b = ink(str(v, "b")),
        c3 = ink(str(v, "c")),
        form = str(v, "form"),
        /* 尾巴从哪儿拖出去 */
        low = p(
          0,
          { diamond: -1, delta: -0.42, butterfly: -0.72, fish: -1.02, swallow: -0.5 }[form as "delta"],
          -0.1,
        );
      /* 一片布：从中间一点往四周铺开。lean 是朝哪边歪，side 上的两片明暗才分得开 */
      const panel = (heart: P3, rim: P3[], c: ReturnType<typeof ink>, lean: number, up_ = 0) => {
          const n = front
              .clone()
              .addScaledVector(right, lean)
              .add(vec(0, 0.3 + up_, 0))
              .normalize(),
            light = blend(c, ink("#fff6e6"), 0.28),
            hub = put(heart, n, light),
            ids = rim.map((q) => put(q, n, c));
          for (let k = 0; k + 1 < ids.length; k++) out.tri(hub, ids[k], ids[k + 1]);
          /* 布边包一道细边 */
          if (plain) return;
          const edge = blend(c, ink("#8c5a52"), 0.25),
            lift = front.clone().multiplyScalar(0.0025);
          for (let k = 0; k + 1 < rim.length; k++) {
            const [x, y] = [rim[k], rim[k + 1]],
              q = [x, y, y.clone().lerp(heart, 0.07), x.clone().lerp(heart, 0.07)].map((e) =>
                put(e.clone().add(lift), n, edge),
              );
            out.tri(q[0], q[1], q[2]);
            out.tri(q[0], q[2], q[3]);
          }
        },
        /* 一块贴在上面的花纹 */
        patch = (rim: P3[], c: ReturnType<typeof ink>, lean = 0) => {
          const n = front
              .clone()
              .addScaledVector(right, lean)
              .add(vec(0, 0.3, 0))
              .normalize(),
            ids = rim.map((q) => put(q.clone().addScaledVector(front, 0.004), n, c));
          for (let k = 1; k + 1 < ids.length; k++) out.tri(ids[0], ids[k], ids[k + 1]);
        },
        sticks = (list: P3[][]) => {
          if (plain) return;
          const stick = ink("#c79a6b");
          for (const path of list) {
            const ids = path.map((e, k) => {
              const d = path[Math.min(path.length - 1, k + 1)]
                .clone()
                .sub(path[Math.max(0, k - 1)])
                .normalize()
                .cross(front)
                .multiplyScalar(0.0055);
              return [d.clone().negate(), d].map((q) =>
                put(e.clone().add(q).addScaledVector(front, 0.004), front, stick),
              );
            });
            for (let k = 0; k + 1 < ids.length; k++) {
              out.tri(ids[k][0], ids[k][1], ids[k + 1][0]);
              out.tri(ids[k][1], ids[k + 1][1], ids[k + 1][0]);
            }
          }
        };
      if (form === "diamond") {
        const [top, lft, rgt, mid] = [
          p(0, 0.62, -0.06),
          p(-0.62, 0.1, -0.17),
          p(0.62, 0.1, -0.17),
          p(0, 0.1, 0.02),
        ];
        /* 四片，对角一个颜色；中间沿十字架折起来 */
        panel(mid, [top, lft], b, -0.32);
        panel(mid, [rgt, top], a, 0.32);
        panel(mid, [lft, low], a, -0.32);
        panel(mid, [low, rgt], b, 0.32);
        sticks([
          [top, mid, low],
          [lft, mid, rgt],
        ]);
      } else if (form === "delta")
        for (const s of [1, -1]) {
          /* 三角翼：两片大翅膀，外沿一条色边 */
          const nose = p(0, 0.6, -0.02),
            tip = p(s * 0.95, -0.36, -0.2),
            tail = p(0, -0.24, 0.05),
            q = (x: P3, y: P3, t: number) => x.clone().lerp(y, t),
            [n1, t1] = [q(nose, tail, 0.42), q(tip, tail, 0.36)],
            fan = (heart: P3, l0: P3[], c: ReturnType<typeof ink>) =>
              panel(heart, s > 0 ? l0.reverse() : l0, c, s * 0.3);
          fan(q(nose, tip, 0.5).lerp(n1, 0.6), [nose, tip, t1, n1, nose], s > 0 ? a : a);
          fan(q(n1, t1, 0.5).lerp(tail, 0.4), [n1, t1, tail, n1], b);
          patch(
            s > 0
              ? [tip, q(tip, nose, 0.24), q(tip, tail, 0.24)]
              : [tip, q(tip, tail, 0.24), q(tip, nose, 0.24)],
            c3,
            s * 0.3,
          );
          sticks([[nose, tip], ...(s > 0 ? [[nose, tail, low]] : [])]);
        }
      else if (form === "butterfly") {
        for (const s of [1, -1]) {
          const ring = (cx: number, cy: number, rx: number, ry: number, turn: number, z: number) =>
              Array.from({ length: plain ? 6 : 10 }, (_, k, m = plain ? 5 : 9) => {
                const g = (k / m) * 6.283 * s,
                  [x, y] = [Math.cos(g) * rx, Math.sin(g) * ry];
                return p(
                  s * (cx + x * Math.cos(turn) - y * Math.sin(turn) * s),
                  cy + x * Math.sin(turn) + y * Math.cos(turn) * s,
                  z - 0.2 * Math.abs(cx + x),
                );
              }),
            up_ = ring(0.44, 0.24, 0.42, 0.3, 0.5, 0),
            down = ring(0.32, -0.3, 0.32, 0.23, -0.6, -0.02);
          panel(p(s * 0.42, -0.28, -0.1), down, b, s * 0.3);
          panel(p(s * 0.44, 0.24, -0.08), up_, a, s * 0.3, 0.1);
          patch(ring(0.5, 0.28, 0.16, 0.12, 0.5, 0.01), c3, s * 0.3);
          patch(ring(0.36, -0.31, 0.11, 0.085, -0.6, 0), a, s * 0.3);
        }
        const deep = blend(a, ink("#5a4050"), 0.6);
        patch(
          [
            p(0, 0.42, 0.03),
            p(-0.055, 0.2, 0.03),
            p(-0.04, -0.4, 0.03),
            p(0, -0.62, 0.02),
            p(0.04, -0.4, 0.03),
            p(0.055, 0.2, 0.03),
          ],
          deep,
        );
        sticks([
          [p(0, 0.4, 0.03), p(-0.09, 0.6, 0.02), p(-0.2, 0.72, 0)],
          [p(0, 0.4, 0.03), p(0.09, 0.6, 0.02), p(0.2, 0.72, 0)],
        ]);
      } else if (form === "fish") {
        /* 鱼：头朝上，身上三道色带，尾巴分两叉 */
        const half = [0.02, 0.24, 0.34, 0.3, 0.17, 0.09],
          at_ = [0.68, 0.5, 0.16, -0.26, -0.62, -0.78],
          inks = [a, b, a, b, a];
        for (const s of [1, -1]) {
          for (let k = 0; k < 5; k++) {
            const q = [
              p(0, at_[k], 0.04),
              p(s * half[k], at_[k], -0.1 * half[k] * 3),
              p(s * half[k + 1], at_[k + 1], -0.1 * half[k + 1] * 3),
              p(0, at_[k + 1], 0.04),
            ];
            panel(
              q.reduce((z, e) => z.add(e), vec(0, 0, 0)).multiplyScalar(0.25),
              s > 0
                ? [q[0], q[3], q[2], q[1]].reverse().concat([q[1]]).slice(0, 5)
                : [q[0], q[1], q[2], q[3], q[0]],
              inks[k],
              s * 0.35,
            );
          }
          const fin_ = [p(0, -0.74, 0.03), p(s * 0.34, -1.12, -0.06), p(s * 0.06, -1.0, 0)];
          patch(
            s > 0 ? [fin_[0], fin_[2], fin_[1]].reverse() : [fin_[0], fin_[1], fin_[2]].reverse(),
            c3,
            s * 0.2,
          );
          const side_ = [p(s * 0.32, 0.12, -0.08), p(s * 0.62, -0.14, -0.14), p(s * 0.33, -0.18, -0.08)];
          patch(s > 0 ? side_.reverse() : side_, c3, s * 0.3);
          /* 眼睛 */
          const eye = (r_: number, c: ReturnType<typeof ink>, z: number) =>
            patch(
              Array.from({ length: 8 }, (_, k) =>
                p(s * 0.13 + Math.cos(k * 0.785) * r_, 0.47 + Math.sin(k * 0.785) * r_, z),
              ),
              c,
              s * 0.2,
            );
          if (!plain) {
            eye(0.062, ink("#fff6e6"), 0.012);
            eye(0.03, ink("#5a4a55"), 0.02);
          }
        }
      } else
        for (const s of [1, -1]) {
          /* 燕子：两片弯弯的长翅膀，剪刀尾 */
          const wing = [
              p(0, 0.42, 0.02),
              p(s * 0.42, 0.46, -0.08),
              p(s * 0.98, 0.1, -0.24),
              p(s * 0.5, 0.1, -0.1),
              p(0, 0.02, 0.03),
            ],
            fan = (heart: P3, l0: P3[], c: ReturnType<typeof ink>) =>
              panel(heart, s > 0 ? l0.reverse() : l0, c, s * 0.3);
          fan(p(s * 0.34, 0.26, -0.03), [...wing, wing[0]], a);
          const inner = [
            p(s * 0.1, 0.33, 0.05),
            p(s * 0.42, 0.38, -0.02),
            p(s * 0.66, 0.24, -0.08),
            p(s * 0.4, 0.17, -0.01),
          ];
          patch(s > 0 ? inner.reverse() : inner, c3, s * 0.3);
          fan(
            p(s * 0.09, -0.16, 0.02),
            [
              p(0, 0.04, 0.03),
              p(s * 0.17, 0.05, 0),
              p(s * 0.12, -0.34, 0),
              p(0, -0.42, 0.02),
              p(0, 0.04, 0.03),
            ],
            b,
          );
          fan(
            p(s * 0.18, -0.55, -0.02),
            [
              p(0, -0.38, 0.02),
              p(s * 0.14, -0.3, 0),
              p(s * 0.42, -0.98, -0.08),
              p(s * 0.1, -0.56, 0),
              p(0, -0.38, 0.02),
            ],
            a,
          );
          fan(
            p(s * 0.06, 0.52, 0.02),
            [p(0, 0.68, 0), p(s * 0.13, 0.56, 0), p(s * 0.12, 0.42, 0), p(0, 0.4, 0.03), p(0, 0.68, 0)],
            a,
          );
        }
      /* 尾巴：从下尖拖出去，弯两道，越往后抖得越活 */
      const T = num(v, "tail"),
        tailAt = (t: number) =>
          low
            .clone()
            .addScaledVector(vec(side * 0.62, -0.62, 0.12), T * t)
            .add(
              vec(
                0.05 * Math.sin(t * 7 + i) * t,
                0.06 * Math.sin(t * 6 + 1 + i) * t,
                0.05 * Math.sin(t * 5) * t,
              ),
            ),
        k0 = plain ? 5 : 12;
      const trail = str(v, "trail");
      if (trail === "ribbons")
        /* 两条宽飘带，一左一右，一长一短 */
        for (const s of [1, -1]) {
          const c = s > 0 ? a : c3;
          let last: number[] = [];
          for (let k = 0; k <= k0; k++) {
            const t = (k / k0) * (s > 0 ? 1 : 0.78),
              q = tailAt(t).add(
                vec(
                  0.05 * s * t + 0.03 * s,
                  0.03 * Math.sin(t * 9 + s * 2) * t,
                  0.05 * Math.cos(t * 8 + s) * t,
                ),
              ),
              w = S * 0.062 * (1 - 0.35 * t),
              d = vec(0.75, 0.55 + 0.3 * Math.sin(t * 10 + s), 0.2)
                .normalize()
                .multiplyScalar(w),
              n = vec(0.1, 0.55, 0.85).normalize(),
              col = blend(c, ink("#fff6e6"), 0.12 + 0.16 * Math.sin(t * 10 + s)),
              row = [put(q.clone().sub(d), n, col, t * 0.7), put(q.clone().add(d), n, col, t * 0.7)];
            if (k) {
              out.tri(last[0], last[1], row[0]);
              out.tri(last[1], row[1], row[0]);
            }
            last = row;
          }
        }
      else
        ribbon(
          Array.from({ length: k0 + 1 }, (_, k) => tailAt(k / k0)),
          plain ? 0.006 : 0.004,
          ink("#e6cfa6"),
          (t) => t * 0.5,
        );
      if (trail === "rings")
        /* 一截一截的彩纸条，横着系在线上 */
        for (let k = 0; k < num(v, "bows") + 2; k++) {
          const t = (k + 0.6) / (num(v, "bows") + 2.1),
            q = tailAt(t),
            w = S * 0.17 * (1 - t * 0.35),
            d = vec(0.62, 0.62, 0.1).normalize(),
            c = [a, c3, b][k % 3],
            n = vec(0, 0.45, 0.9).normalize(),
            ids = [
              q.clone().addScaledVector(d, -w),
              q
                .clone()
                .addScaledVector(d, -w)
                .add(vec(0.028, -0.034, 0)),
              q
                .clone()
                .addScaledVector(d, w)
                .add(vec(0.028, -0.034, 0)),
              q.clone().addScaledVector(d, w),
            ].map((e) => put(e, n, c, t * 0.5));
          out.tri(ids[0], ids[1], ids[2]);
          out.tri(ids[0], ids[2], ids[3]);
        }
      const bows = trail === "bows" ? num(v, "bows") : 0,
        inks = [ink(str(v, "a")), ink(str(v, "c")), ink(str(v, "b"))];
      for (let k = 0; k < bows; k++) {
        const t = (k + 0.7) / (bows + 0.1),
          c = tailAt(Math.min(1, t)),
          go = tailAt(Math.min(1, t + 0.02))
            .sub(tailAt(t - 0.02))
            .normalize(),
          wing = go
            .clone()
            .cross(vec(0, 0, 1))
            .normalize(),
          size = S * 0.2 * r.of(0.88, 1.1),
          ink_ = inks[k % 3],
          deep = blend(ink_, ink("#7a4454"), 0.25);
        for (const s of [1, -1]) {
          /* 一边一只三角的耳朵 */
          const e = [
              c.clone(),
              c
                .clone()
                .addScaledVector(wing, s * size)
                .addScaledVector(go, -size * 0.52)
                .add(vec(0, 0, 0.02)),
              c
                .clone()
                .addScaledVector(wing, s * size)
                .addScaledVector(go, size * 0.52)
                .add(vec(0, 0, -0.01)),
            ],
            n = vec(0, 0.45, 0.9).normalize(),
            ids = e.map((q, w) => put(q, n, w ? ink_ : deep, t * 0.5));
          out.tri(ids[0], ids[1], ids[2]);
        }
      }
    }),
  lay(site) {
    const r = dice(site.seed * 71 + 61);
    return stand(site, SPAN, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), tint: r.of(0.98, 1.03) }],
      feet: [{ x: 0, z: 0, rx: 0.045, rz: 0.045, bare: 0.08, dark: 0.45 }],
      blocks: [{ t: "post", x: 0, z: 0, r: 0.04, top: 0.17 }],
    });
  },
};

kite.staging = { as: ["far", "near"], mood: ["festival", "wild", "coast", "valley"], wide: 0.4 };
export default rooted(kite, { at: 1.3, tall: 1, around: loose(0.07, 0.35) });
