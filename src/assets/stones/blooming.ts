import * as T from "three";
import { blend, dice, ink, lump, place, smooth } from "../../engine/kit/clay";
import { carve, type Block, type Cut } from "../../engine/kit/stone";
import { num, str, type Asset } from "../../engine/things/types";
import { SHAPES, whorl } from "../shrubs/blade";
import { blossom } from "../shrubs/blossom";
import { frond } from "../shrubs/fern";
import { dome, hew, hull, moved, rockInkOf, rockInks, rockLook } from "./rock";
import { pals } from "./settle";

const KINDS = 8,
  UP = new T.Vector3(0, 1, 0),
  /** 缝里的叶子：根深、尖嫩，比脚边的再青一点 */ GREEN = {
    deep: "#3f8a5a",
    main: "#7cb85f",
    light: "#c3e07c",
  };
const cutsOf = (b: Block): Cut[] => b.faces.map((f) => ({ n: f.n, d: f.n.dot(b.points[f.ring[0]]) }));
/** 一刀切下去，切口那一圈的轮廓，从正前方的脚下往上、翻过顶、到背后 */
const rimOf = (b: Block, cut: Cut) => {
  const half = carve([2, 2, 2], [...cutsOf(b), cut]),
    face = half.faces.reduce((a, f) => (f.n.dot(cut.n) > a.n.dot(cut.n) ? f : a)),
    ring = face.ring.map((k) => half.points[k].clone().setY(Math.max(0, half.points[k].y))),
    mid = ring
      .reduce((s, p) => s.add(p), new T.Vector3())
      .divideScalar(ring.length)
      .setY(0),
    /* 从前往后按绕着脚底中点的角度排 */
    turn = (p: T.Vector3) => Math.atan2(p.y, p.z - mid.z);
  return ring.sort((p, q) => turn(p) - turn(q));
};

/** 开花石：一块大石头裂成两半，缝里积了土，长出一溜蕨和小花 */
export const blooming: Asset = {
  id: "blooming-stone",
  name: "开花石",
  group: "stone",
  place: "point",
  span: 0.5,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.78, 1.3],
    },
    {
      t: "num",
      key: "gap",
      name: "缝裂多宽",
      min: 0.02,
      max: 0.22,
      step: 0.01,
      at: 0.08,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.05, 0.14],
    },
    { t: "num", key: "bloom", name: "开几朵花", min: 0, max: 24, step: 1, at: 10, d: 0, roam: [3, 18] },
    {
      t: "num",
      key: "size",
      name: "花多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    { t: "num", key: "fern", name: "几片蕨叶", min: 0, max: 12, step: 1, at: 4, d: 0, roam: [0, 7.4] },
    {
      t: "num",
      key: "green",
      name: "缝里的叶子多密",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.6, 1.5],
    },
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 1, d: 0, roam: [-0.4, 3] },
    {
      t: "col",
      key: "petal",
      name: "花瓣",
      at: "#f9c3d1",
      roam: ["#f9c3d1", "#f9c3d1", "#fff3e2", "#f7d987", "#c9b8ea", "#f2a58e"],
    },
    ...rockInks(),
  ],
  staging: { as: ["near", "far", "hero"], mood: ["garden", "valley", "wild", "village"], wide: 0.5, most: 1 },
  sown: { many: 0.9 },
  pieces: (v) => [
    /* 前八个是裂开的大石头，后六个是脚边的小石头；再后面是叶子 */
    ...Array.from({ length: KINDS + 6 }, (_, i) => ({
      key: `blooming|${i}|${JSON.stringify(v)}`,
      /* 摆在旁边的小块，省着崩 */ crowd: i >= KINDS,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 263 + 91),
          big = i < KINDS,
          h = (big ? 0.56 : 0.4) * num(v, "tall") * r.of(0.93, 1.07),
          whole = hull({
            size: big ? [0.4 * r.of(0.95, 1.08), h, 0.31 * r.of(0.95, 1.06)] : [0.3, h, 0.27],
            profile: dome(2.4, 0.52),
            cuts: big ? 30 : 18,
            uneven: 0.5,
            chips: detail === 2 ? 0 : big ? 10 : 4,
            seed: i * 71 + 23,
          });
        if (!big) {
          hew(whole, rockLook(rockInkOf(v), { height: h, seed: i }), l.solid);
          return l;
        }
        /* 裂缝：差不多竖着，正对着前面，歪一点；一半大一半小 */
        const side = i % 2 ? 1 : -1,
          n = new T.Vector3(1, r.of(-0.2, 0.2), r.of(-0.28, 0.28)).normalize(),
          d = side * r.of(0.03, 0.08),
          gap = num(v, "gap"),
          rim = rimOf(whole, { n, d });
        for (const q of [-1, 1]) {
          /* q 是往哪边挪，留下的就是那一边 */
          const face = n.clone().multiplyScalar(-q),
            half = carve(
              [2, 2, 2],
              [
                ...cutsOf(whole),
                { n: face, d: -q * d },
                /* 沿着裂口再崩掉几片，缝才忽宽忽窄，不像刀切的 */
                ...Array.from({ length: detail === 2 ? 2 : 5 }, (_, k): Cut => {
                  const t = (k + r.of(0.2, 0.8)) / 5,
                    p = rim[Math.min(rim.length - 1, Math.floor(t * rim.length))]
                      .clone()
                      .lerp(rim[Math.min(rim.length - 1, Math.floor(t * rim.length) + 1)], r()),
                    out = p
                      .clone()
                      .setY(p.y - h * 0.3)
                      .normalize(),
                    c = face.clone().addScaledVector(out, r.of(0.45, 1.3)).normalize();
                  return { n: c, d: c.dot(p) - r.of(0.012, 0.045) };
                }),
              ],
            ),
            small = q === side ? 1 : 0,
            /* 往外挪开半条缝，再绕着自己的脚往外倒一点；小的那半矮一截 */
            foot = q * 0.2,
            m = new T.Matrix4()
              .makeTranslation(q * gap * 0.5, 0, 0)
              .multiply(new T.Matrix4().makeTranslation(foot, 0, 0))
              .multiply(new T.Matrix4().makeRotationZ(-q * r.of(0.045, 0.09)))
              .multiply(new T.Matrix4().makeTranslation(-foot, small ? -h * 0.1 : 0, 0)),
            look = rockLook(rockInkOf(v), {
              height: h,
              seed: i * 3 + q,
            });
          hew(
            moved(half, m),
            {
              ...look,
              /* 缝里头见不着光 */
              open: (p) => look.open!(p) * (1 - 0.6 * smooth(gap * 0.9, gap * 0.3, Math.abs(p.dot(n) - d))),
            },
            l.solid,
          );
        }
        /* 缝里填的土，缩在里面，越往上苔越多。不填的话一眼就看穿了 */
        const inside = carve(
            [2, 2, 2],
            [
              ...cutsOf(whole).map((c) => ({ n: c.n, d: c.d - (c.n.y > -0.5 ? 0.1 : 0) })),
              { n, d: d + gap * 0.9 },
              { n: n.clone().negate(), d: -d + gap * 0.9 },
            ],
          ),
          soil = ink("#8a6f58"),
          high = ink("#7fae5c");
        hew(
          inside,
          {
            stuff: "moss",
            seed: i,
            bevel: 0,
            worn: 0,
            parts: 1,
            lift: 0.5,
            face: (_, p) => blend(soil, high, smooth(h * 0.25, h * 0.8, p.y) * 0.7),
            edge: () => high,
            open: () => 0.8,
          },
          l.solid,
        );
        /* 沿着裂口走：t 从 0（正前方脚下）到 1（背后脚下），给出那里的点和朝外的方向 */
        const long = rim.reduce((s, p, k) => s + (k ? p.distanceTo(rim[k - 1]) : 0), 0),
          heart = new T.Vector3(0, h * 0.3, 0),
          at = (t: number, deep = 0.03) => {
            let left = Math.min(0.999, Math.max(0, t)) * long,
              k = 1;
            while (k < rim.length - 1 && left > rim[k].distanceTo(rim[k - 1]))
              ((left -= rim[k].distanceTo(rim[k - 1])), k++);
            const p = rim[k - 1].clone().lerp(rim[k], left / Math.max(1e-6, rim[k].distanceTo(rim[k - 1]))),
              out = p.clone().sub(heart);
            out.addScaledVector(n, -out.dot(n)).normalize();
            return { p: p.addScaledVector(out, -deep).addScaledVector(n, r.of(-0.3, 0.3) * gap), out };
          },
          leafs = Math.round(17 * num(v, "green") * (detail === 2 ? 0.6 : 1)),
          shape = {
            outline: SHAPES.paddle,
            length: 1,
            half: 0.27,
            rise: -0.22,
            curl: 0.16,
            cup: 0.2,
            rows: [4, 3, 0][detail],
          };
        /* 一簇簇小叶子，前面和顶上密，背后稀；往外张，再垂下来搭在石头上 */
        for (let k = 0; k < leafs; k++) {
          const t = 0.01 + 0.9 * ((k + r.of(0.2, 0.8)) / leafs) ** 1.2,
            { p, out } = at(t),
            dir = out.clone().addScaledVector(UP, 0.35).normalize();
          whorl(
            l.leafy,
            {
              at: p,
              dir,
              lit: 0.35 + 0.5 * smooth(0.1, h, p.y) + r.of(-0.1, 0.1),
              size: 0.092 * r.of(0.7, 1.25),
              seed: i * 40 + k,
            },
            {
              shape,
              leaves: detail === 2 ? 4 : 5,
              open: 0.62,
              ink: GREEN,
              puff: dir,
              own: 0.35,
              sway: 0.35,
              vary: 0.14,
            },
          );
        }
        /* 蕨：从顶上那一段往两边弯出去 */
        const ferns = num(v, "fern");
        for (let k = 0; k < ferns; k++) {
          const { p, out } = at(ferns > 1 ? 0.24 + (0.42 * k) / (ferns - 1) : 0.4, 0.05),
            way = out
              .clone()
              .setY(0)
              .addScaledVector(n, (k % 2 ? 1 : -1) * r.of(0.35, 0.8))
              .normalize(),
            far = r.of(0.16, 0.25),
            up = r.of(0.13, 0.2);
          frond(l.leafy, {
            path: [
              p,
              p
                .clone()
                .addScaledVector(way, far * 0.25)
                .addScaledVector(UP, up * 0.7),
              p
                .clone()
                .addScaledVector(way, far * 0.65)
                .addScaledVector(UP, up),
              p
                .clone()
                .addScaledVector(way, far)
                .addScaledVector(UP, up * 0.72),
            ],
            lobes: [7, 6, 4][detail],
            width: 0.085,
            plump: 1.35,
            ink: GREEN,
            lit: r.of(0.65, 0.95),
            detail: detail ? 2 : 1,
            seed: i * 23 + k,
          });
        }
        /* 花：三三两两，多在顶上和朝前的那一面 */
        const blooms = num(v, "bloom"),
          petal = str(v, "petal"),
          root = "#" + blend(ink(petal), ink("#e0708f"), 0.35).getHexString();
        for (let k = 0; k < blooms; k++) {
          const group = Math.floor(k / 3),
            t = 0.1 + 0.6 * (((group * 0.618 + 0.17) % 1) * 0.9 + r() * 0.12),
            { p, out } = at(t, 0.01),
            dir = out
              .clone()
              .addScaledVector(n, r.of(-0.6, 0.6))
              .addScaledVector(UP, 0.4)
              .add(new T.Vector3(0, 0, 0.25))
              .normalize(),
            top = p
              .clone()
              .addScaledVector(dir, r.of(0.06, 0.12))
              .addScaledVector(n, r.of(-0.9, 0.9) * Math.min(gap, 0.09));
          blossom(l.leafy, {
            at: top,
            dir,
            size: 0.036 * num(v, "size") * r.of(0.85, 1.2),
            ink: { petal: root, tip: petal, eye: "#f4c955", calyx: GREEN.main },
            detail: detail === 0 ? 1 : 2,
            root: p,
            hub: p,
            sway: 0.45,
            seed: i * 60 + k,
          });
        }
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 97 + 3),
      [x, z] = site.points[0],
      s = site.r / 0.42,
      wide = (0.36 + num(v, "gap") * 0.5) * s,
      out = pals(site, num(v, "pals"), 6, [wide, 0.28 * s], s, {
        from: KINDS,
        toward: (i, luck) => 0.5 + i * 2.1 + (site.seed % 2 ? 2 : 0) + luck * 0.7,
      });
    out.puts.unshift({ piece: site.seed % KINDS, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) });
    return { ...out, blocks: [{ t: "ball" as const, x, y: 0.12 * s, z, r: 0.38 * s }, ...out.blocks] };
  },
};

export default blooming;
