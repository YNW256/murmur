import * as T from "three";
import { dice, lump, place, type Lump } from "../../engine/kit/clay";
import { drain } from "../../engine/motion/slices";
import { num, str, type Asset, type Detail, type Foot, type Values } from "../../engine/things/types";
import { board, nick } from "./hew";
import { BARE } from "./edging";
import { onSite, FEW } from "./spot";
import { creep, vine, type Face } from "./vine";
import { vineKnobs, vineLook } from "./wall-kit";
import { paintKnob, paintOf, tones, woodPair } from "./dress";
import { bow } from "./wood";

const POST = 0.037;
const wood = (v: Values) => paintOf(v) ?? tones(str(v, "wood"), str(v, "light"));
/**
 * 花藤拱门：前后两道弯梁，四根方柱，两侧像梯子，顶上搭着短木条，藤从一边爬上去，开着花。
 * 藤和花都能收到没有，剩一座光花架
 */
export const flowerArch: Asset = {
  id: "flower-arch",
  name: "花藤拱门",
  group: "vine",
  place: "point",
  span: 0.5,
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.36,
      max: 1.2,
      step: 0.02,
      at: 0.64,
      u: "米",
      d: 2,
      roam: [0.54, 0.78],
    },
    {
      t: "num",
      key: "tall",
      name: "柱子多高",
      min: 0.35,
      max: 1.3,
      step: 0.02,
      at: 0.62,
      u: "米",
      d: 2,
      roam: [0.54, 0.76],
    },
    {
      t: "sel",
      key: "shape",
      name: "拱顶",
      at: "arch",
      options: [
        ["arch", "圆拱"],
        ["peak", "尖拱"],
        ["flat", "平顶"],
      ],
      roam: ["arch", "peak", "flat", "arch"],
    },
    {
      t: "num",
      key: "arch",
      name: "拱多高",
      min: 0.06,
      max: 0.6,
      step: 0.02,
      at: 0.28,
      u: "米",
      d: 2,
      roam: [0.2, 0.36],
    },
    {
      t: "num",
      key: "deep",
      name: "前后多深",
      min: 0.16,
      max: 0.8,
      step: 0.02,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.24, 0.4],
    },
    { t: "num", key: "slats", name: "顶上几根木条", min: 0, max: 13, step: 1, at: 7, d: 0, roam: [5, 10] },
    { t: "num", key: "rungs", name: "两侧几道横档", min: 0, max: 6, step: 1, at: 3, d: 0, roam: [1, 5] },
    {
      t: "sel",
      key: "side",
      name: "两侧",
      at: "rungs",
      options: [
        ["rungs", "横档"],
        ["cross", "交叉格"],
      ],
      roam: ["cross", "rungs", "rungs"],
    },
    { t: "num", key: "loose", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.45, d: 2 },
    ...vineKnobs(0.8, 0.45, {
      climbs: [0.5, 1],
      blooms: [0.2, 0.95],
      kinds: ["five", "five", "rose", "rose", "bell", "star", "drape", "drape"],
    }),
    paintKnob(["none", "none", "white", "green"]),
    ...woodPair("light", "朝上的面"),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["hero", "near"], mood: ["garden", "village", "festival"], wide: 0.45, k: 1.4 },
  pieces: (v) =>
    Array.from({ length: FEW }, (_, i) => {
      /* 藤一根一根地长，长一根歇一下 */
      const craft = function* (detail: Detail): Generator<void, Lump> {
        const l = lump(),
          r = dice(i * 101 + 7),
          A = num(v, "wide") / 2,
          H = num(v, "tall"),
          up = num(v, "arch"),
          D = num(v, "deep") / 2,
          loose = num(v, "loose"),
          colours = wood(v),
          bevel = detail === 2 ? 0 : 0.0042,
          stick = (half: [number, number, number], m: T.Matrix4, seed: number, knocks = 2) =>
            l.solid.add(
              board({ half, knocks: detail === 0 ? knocks : 0, depth: 0.007, weigh: nick, seed }, colours, {
                bevel,
                foot: 0.3,
              }),
              m,
            ),
          spring = H - 0.05,
          /** 拱梁的中线：t 从左脚 0 走到右脚 1 */
          shape = str(v, "shape"),
          arc = (t: number, grow = 0) => {
            const a = Math.PI * (1 - t),
              u = 2 * t - 1;
            if (shape === "flat") return new T.Vector3(u * (A + grow * 0.4), H + 0.03 + grow, 0);
            if (shape === "peak") {
              /* 尖拱：两边各一段弧，在正中碰头 */
              const k = 1 - Math.abs(u);
              return new T.Vector3(
                u * (A + grow),
                spring + (up * 1.15 + grow) * (1 - (1 - k) ** 1.75) ** 0.86,
                0,
              );
            }
            return new T.Vector3(Math.cos(a) * (A + grow), spring + Math.sin(a) * (up + grow), 0);
          },
          /** 拱面在这里朝哪 */
          outOf = (t: number) => {
            const g = arc(Math.min(1, t + 0.01)).sub(arc(Math.max(0, t - 0.01)));
            return new T.Vector3(-g.y, g.x, 0).normalize();
          };
        for (const x of [-1, 1])
          for (const z of [-1, 1]) {
            const h = H * r.of(1.03, 1.12),
              m = place(
                [x * (A + POST * 0.4), h / 2 - 0.06, z * D],
                (r() - 0.5) * 0.12 * loose,
                1,
                0,
                (r() - 0.5) * 0.03 * loose,
              );
            stick([POST, h / 2 + 0.06, POST], m, i * 7 + x + z * 3 + 9);
            /* 柱头：一块小方帽 */
            stick(
              [POST * 1.4, 0.017, POST * 1.4],
              place([x * (A + POST * 0.4), h + 0.012, z * D], (r() - 0.5) * 0.16 * loose),
              i + x * 5 + z + 40,
              3,
            );
          }
        /* 两侧的横档，像梯子 */
        const rungs = num(v, "rungs");
        if (str(v, "side") === "cross")
          for (const x of [-1, 1]) {
            /* 交叉的细木条：上下各一个叉，再压两道横档 */
            for (const [y0, y1] of [
              [0.2, 0.54],
              [0.54, 0.88],
            ])
              for (const q of [-1, 1]) {
                const tall = (y1 - y0) * H,
                  a = Math.atan2(D * 2, tall);
                stick(
                  [0.013, Math.hypot(D * 2, tall) / 2 + 0.01, 0.02],
                  place([x * (A + POST * 0.4) + q * 0.012, ((y0 + y1) / 2) * H, 0], 0, 1, q * a, 0),
                  i * 3 + x * 7 + Math.round(y0 * 50) + q + 60,
                  0,
                );
              }
            for (const y of [0.2, 0.54, 0.88])
              stick(
                [0.02, D + 0.004, 0.022],
                place([x * (A + POST * 0.4), y * H, 0], 0, 1, Math.PI / 2, 0),
                i * 3 + x * 7 + Math.round(y * 60) + 90,
                1,
              );
          }
        else
          for (const x of [-1, 1])
            for (let k = 0; k < rungs; k++) {
              const y = H * (0.26 + (0.6 * k) / Math.max(1, rungs - 1)) + (r() - 0.5) * 0.02 * loose;
              stick(
                [0.019, D + 0.004, 0.024],
                place(
                  [x * (A + POST * 0.4), rungs === 1 ? H * 0.55 : y, 0],
                  0,
                  1,
                  Math.PI / 2 + (r() - 0.5) * 0.07 * loose,
                  0,
                ),
                i * 3 + k + x * 11 + 60,
                1,
              );
            }
        /* 两道弯梁贴在柱子里侧 */
        const n = shape === "peak" ? [16, 10, 8][detail] : [15, 10, 7][detail];
        for (const z of [-1, 1])
          if (shape === "flat")
            /* 平顶：两根长梁，两头伸出去一截 */
            stick(
              [0.045, A + POST + 0.13, 0.026],
              place(
                [(r() - 0.5) * 0.02 * loose, H + 0.03, z * (D + 0.012)],
                0,
                1,
                0,
                Math.PI / 2 + (r() - 0.5) * 0.02 * loose,
              ),
              i * 5 + z + 3,
              4,
            );
          else
            bow(
              {
                path: Array.from({ length: n + 1 }, (_, k) => arc(k / n).setZ(z * (D - 0.004))),
                wide: 0.076,
                thick: 0.05,
                flat: new T.Vector3(0, 0, 1),
                bevel: detail === 2 ? 0.0001 : 0.0055,
                seed: i * 5 + z + 3,
                colours,
              },
              l.solid,
            );
        /* 顶上搭的短木条，前后各探出去一点 */
        const slats = num(v, "slats");
        for (let k = 0; k < slats; k++) {
          const t = 0.5 + ((k + 0.5) / slats - 0.5) * 0.8 + (r() - 0.5) * 0.02 * loose,
            p = arc(t, 0.038 + 0.014),
            q = arc(t + 0.01, 0.052).sub(arc(t - 0.01, 0.052));
          stick(
            [r.of(0.027, 0.036), D + r.of(0.045, 0.075), 0.017],
            new T.Matrix4()
              .makeTranslation(p.x, p.y, (r() - 0.5) * 0.02 * loose)
              .multiply(new T.Matrix4().makeRotationZ(Math.atan2(q.y, q.x) + (r() - 0.5) * 0.1 * loose))
              .multiply(new T.Matrix4().makeRotationY((r() - 0.5) * 0.09 * loose))
              .multiply(new T.Matrix4().makeRotationX(-Math.PI / 2)),
            i * 19 + k + 80,
            3,
          );
        }
        /* 藤：绕着柱子上去，再沿着拱顶走 */
        const climb = num(v, "climb"),
          across = Math.PI * (A + up) * 0.5,
          /** u 顺着柱子和拱走，w 是绕着走了多远 */
          face =
            (q: number, z: number): Face =>
            (u, w) => {
              const R = POST * 1.25,
                a = w / (R * 1.5);
              if (u < 0 || u > H + across) return undefined;
              if (u < spring) {
                const n = new T.Vector3(q * Math.cos(a), 0, z * Math.sin(a));
                return { p: new T.Vector3(q * (A + POST * 0.4), u, z * D).addScaledVector(n, R), n };
              }
              /* 到了拱上：在拱背和朝外的那一面之间来回，前后也慢慢挪 */
              const t = (u - spring) / across,
                c = arc(q > 0 ? 1 - t : t),
                out =
                  shape === "arch"
                    ? new T.Vector3(c.x / (A * A), (c.y - spring) / (up * up) + 0.001, 0).normalize()
                    : outOf(q > 0 ? 1 - t : t),
                s = Math.sin(a * 0.7),
                n = out
                  .clone()
                  .multiplyScalar(1 - Math.max(0, s) * 0.75)
                  .addScaledVector(new T.Vector3(0, 0, z), Math.max(0, s))
                  .normalize(),
                deep = z * (D - Math.max(0, -s) * D * 1.1);
              return {
                p: c
                  .setZ(deep)
                  .addScaledVector(out, 0.05 * (1 - Math.max(0, s) * 0.5))
                  .addScaledVector(new T.Vector3(0, 0, z), 0.03 * Math.max(0, s)),
                n,
              };
            },
          grown = lump(),
          leaf = vineLook(v, 0.108),
          side = r() < 0.5 ? 1 : -1,
          /* 一边先爬，爬得最远；藤多了另外几根柱子才跟上 */
          plan = [
            [side, 1, 1],
            [side, -1, 0.92],
            [-side, 1, 0.55],
            [-side, -1, 0.62],
            [side, 1, 0.75],
            [-side, 1, 0.9],
          ].slice(0, climb <= 0 ? 0 : 1 + Math.floor(climb * 4.6));
        for (const [k, [q, z, far]] of plan.entries()) {
          yield;
          const long = (H + across * 0.62) * far * Math.min(1.35, 0.5 + climb * 0.95);
          vine(
            grown,
            {
              grips: creep(face(q, z), {
                u: 0,
                v: r.of(-0.05, 0.12),
                heading: 0,
                length: long,
                wander: 0.75,
                seed: i * 60 + k,
              }),
              seed: i * 60 + k + 1,
              detail,
              dense: 0.85 + climb * 0.5,
              shoots: 1.6 + climb,
              sprig: 0.1,
              thick: 0.0105,
            },
            leaf,
          );
          /* 肩膀上堆一蓬，再垂几根下来 */
          const spots = climb > 0.2 && k < 3 ? (k === 0 ? 3 : 2) : 0;
          for (let j = 0; j < spots; j++) {
            const t = r.of(0.03, 0.34) * (0.7 + climb * 0.6),
              u = spring + across * t;
            if (u > long * 1.05) continue;
            const g = face(q, z)(u, 0.05);
            if (!g) continue;
            const drop = r.of(0.14, 0.3),
              sway = r.of(-0.05, 0.05);
            vine(
              grown,
              {
                grips: Array.from({ length: 6 }, (_, m) => {
                  const f = m / 5;
                  return {
                    p: new T.Vector3(
                      g.p.x + sway * f + q * 0.02 * f,
                      g.p.y + 0.02 - drop * f * f - 0.03 * f,
                      z * (D + 0.035 + 0.012 * Math.sin(f * 5 + j)),
                    ),
                    n: new T.Vector3(q * 0.25, 0.35 * (1 - f), z).normalize(),
                  };
                }),
                seed: i * 60 + k * 9 + j + 20,
                detail,
                dense: 1.25,
                shoots: 0,
                hang: true,
                thick: 0.006,
              },
              leaf,
            );
          }
        }
        l.solid.add(grown.solid);
        l.leafy.add(grown.leafy);
        return l;
      };
      return { key: `trellis|${i}|${JSON.stringify(v)}`, make: (d: Detail) => drain(craft(d)), craft };
    }),
  lay(site, v) {
    const s = site.r / 0.5,
      r = dice(site.seed * 37 + 11),
      [x, z] = site.points[0],
      at = onSite(site, s),
      A = num(v, "wide") / 2 + POST * 0.4,
      D = num(v, "deep") / 2,
      four = [-1, 1].flatMap((p) => [-1, 1].map((q) => at(p * A, q * D))),
      posts: Foot[] = four.map((p) => ({
        ...p,
        rx: POST * 1.3 * s,
        rz: POST * 1.3 * s,
        yaw: site.yaw,
        ...BARE,
        dark: 0.5,
      })),
      /* 门下面常有人走，露着土 */
      way: Foot = { ...at(0, 0), rx: A * 0.72 * s, rz: D * 1.2 * s, yaw: site.yaw, ...BARE, dark: 0.2 };
    return {
      puts: [{ piece: site.seed % FEW, m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.04) }],
      feet: [...posts, way],
      skirt: { around: posts, posts, gaps: [way] },
      blocks: [
        ...four.map((p) => ({ t: "post" as const, ...p, r: POST * 1.3 * s, top: num(v, "tall") * s })),
        ...[-1, 1].flatMap((p) =>
          [-0.5, 0, 0.5].map((q) => ({
            t: "post" as const,
            ...at(p * A, q * D),
            r: 0.03 * s,
            top: num(v, "tall") * s,
          })),
        ),
      ],
    };
  },
};

export default flowerArch;
