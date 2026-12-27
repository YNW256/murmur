import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { LOOKS, looks, potted, stand, vec } from "../scenes/common";
import { hue, metres, pick } from "./dials";
import { cushion, fallen } from "./extras";
import { along, paintOf, timber, woodKnobs, woodOf } from "./parts";
import { rooted } from "./rooted";

/** 一本书立着：书脊朝 +z，底边正中在 m 的原点。宽 w 是书有多厚，h 多高，d 多深 */
export const book = (
  into: Solid,
  m: T.Matrix4,
  o: { w: number; h: number; d: number; colour: string; trim?: string; seed: number; detail: Detail },
) => {
  const { w, h, d, detail } = o,
    c = ink(o.colour),
    pale = blend(c, ink("#fff0dc"), 0.42),
    dim = blend(c, ink("#4d3c4c"), 0.32),
    page = ink("#f8e9cf"),
    gold = ink(o.trim ?? "#ecc678"),
    one = new Solid(),
    n = detail === 2 ? 1 : 4,
    t = Math.min(0.005, w * 0.16),
    face = (p: V3[], N: V3, col: T.Color, edge = 0) => {
      const ids = p.map((q) =>
        one.put({ p: q, n: N, ink: col, skin: [q[0] + q[2], q[1]], edge }, "plaster", o.seed % 97),
      );
      one.quad(ids[0], ids[1], ids[2], ids[3]);
    },
    x = w / 2,
    /* 书脊圆圆地鼓出来 */
    spine = (k: number): [number, number, V3] => {
      const a = Math.PI * (k / n),
        u = -Math.cos(a) * x,
        z = d / 2 + Math.sin(a) * w * (n > 1 ? 0.28 : 0);
      return [
        u,
        z,
        n > 1
          ? (vec(-Math.cos(a) * 0.9, 0, Math.sin(a) + 0.35)
              .normalize()
              .toArray() as V3)
          : [0, 0, 1],
      ];
    };
  for (const s of [1, -1])
    face(
      s > 0
        ? [
            [x, 0, d / 2],
            [x, 0, -d / 2],
            [x, h, -d / 2],
            [x, h, d / 2],
          ]
        : [
            [-x, 0, -d / 2],
            [-x, 0, d / 2],
            [-x, h, d / 2],
            [-x, h, -d / 2],
          ],
      [s, 0, 0],
      blend(c, pale, s > 0 ? 0.3 : 0.08),
    );
  /* 书口：纸页缩进去一点 */
  face(
    [
      [-x + t, h - t, d / 2],
      [x - t, h - t, d / 2],
      [x - t, h - t, -d / 2 + t],
      [-x + t, h - t, -d / 2 + t],
    ],
    [0, 1, 0],
    page,
  );
  face(
    [
      [x - t, 0, -d / 2 + t],
      [-x + t, 0, -d / 2 + t],
      [-x + t, h - t, -d / 2 + t],
      [x - t, h - t, -d / 2 + t],
    ],
    [0, 0, -1],
    blend(page, ink("#c9a27e"), 0.2),
  );
  for (const s of [1, -1])
    face(
      s > 0
        ? [
            [x - t, h, d / 2],
            [x, h, d / 2],
            [x, h, -d / 2],
            [x - t, h, -d / 2],
          ]
        : [
            [-x, h, d / 2],
            [-x + t, h, d / 2],
            [-x + t, h, -d / 2],
            [-x, h, -d / 2],
          ],
      [0, 1, 0],
      pale,
      1,
    );
  /* 书脊：从下到上几段，烫两道金、中间一块标 */
  const bands: [number, number, T.Color][] =
    detail === 2
      ? [[0, 1, c]]
      : [
          [0, 0.14, c],
          [0.14, 0.185, gold],
          [0.185, 0.6, c],
          [0.6, 0.8, o.seed % 3 ? blend(c, page, 0.72) : c],
          [0.8, 0.845, gold],
          [0.845, 1, c],
        ];
  for (const [a, b, col] of bands)
    for (let k = 0; k < n; k++) {
      const [u0, z0, n0] = spine(k),
        [u1, z1, n1] = spine(k + 1),
        ids = (
          [
            [u0, a * h, z0, n0],
            [u1, a * h, z1, n1],
            [u1, b * h, z1, n1],
            [u0, b * h, z0, n0],
          ] as [number, number, number, V3][]
        ).map(([u, y, z, N]) =>
          one.put(
            {
              p: [u, y, z],
              n: N,
              ink: blend(
                blend(col, ink("#fff3dc"), 0.12 * smooth(-0.2, 1, N[0])),
                dim,
                smooth(0.2, -1, N[0]) * 0.25,
              ),
              skin: [u, y],
            },
            "plaster",
            o.seed % 97,
          ),
        );
      one.quad(ids[0], ids[1], ids[2], ids[3]);
    }
  /* 书脊的顶 */
  if (n > 1) {
    const top = Array.from({ length: n + 1 }, (_, k) => {
      const [u, z] = spine(k);
      return one.put({ p: [u, h, z], n: [0, 1, 0], ink: pale, skin: [u, z] }, "plaster", 3);
    });
    for (let k = 1; k < n; k++) one.tri(top[0], top[k], top[k + 1]);
  }
  into.add(one, m);
};
type V3 = [number, number, number];
/** 书皮的几套颜色 */
const COVERS = [
  ["#c4695b", "#6b9a86", "#d9ad5c", "#7d93b4", "#8c6a7c", "#e3cfa8"],
  ["#7f9f94", "#c9a27a", "#a86f5c", "#b8c2a0", "#6f7f94", "#ead9bb"],
  ["#d48d7c", "#8fb3a2", "#efcf8c", "#a3b7d0", "#c39bb4", "#f3e4c6"],
];
/** 一排书从 x0 排到 x1，站在 y 上。偶尔一本歪着靠过去，留一点空 */
const shelfOf = (
  into: Solid,
  o: {
    x0: number;
    x1: number;
    y: number;
    z: number;
    tall: number;
    deep: number;
    covers: string[];
    seed: number;
    detail: Detail;
    full?: number;
  },
) => {
  const r = dice(o.seed * 17 + 5),
    { detail } = o;
  let x = o.x0,
    k = 0;
  const end = o.x0 + (o.x1 - o.x0) * (o.full ?? 1);
  while (x < end - 0.02 && k < 30) {
    const w = Math.min(end - x, r.of(0.024, 0.044)) * (detail === 2 ? 2 : 1),
      h = o.tall * r.of(0.72, 0.98),
      d = o.deep * r.of(0.8, 0.98),
      last = x + w > end - 0.02;
    if (w < 0.014) break;
    /* 最后一本没人挤着，歪过去靠在前一本上 */
    const tip = last && (o.full ?? 1) < 0.95 ? 0.2 : r.of(-0.012, 0.012);
    book(into, place([x + w / 2 + (tip > 0.1 ? 0.028 : 0), o.y, o.z + (o.deep - d) * 0.35], 0, 1, 0, tip), {
      w: w - 0.0015,
      h,
      d,
      colour: o.covers[(k * 5 + o.seed) % o.covers.length],
      seed: k + o.seed,
      detail,
    });
    x += w;
    k++;
  }
};
/** 一本书平躺着：从立着的放倒 */
const lying = (
  into: Solid,
  at: V3,
  yaw: number,
  o: { w: number; h: number; d: number; colour: string; seed: number; detail: Detail },
) =>
  book(
    into,
    place([at[0], at[1] + o.w / 2, at[2]], yaw)
      .multiply(new T.Matrix4().makeRotationZ(-Math.PI / 2))
      .multiply(place([0, -o.h / 2, 0])),
    o,
  );

/** 书箱：一只木箱装满了书、一个矮书架、摞在小凳上的一叠。搬到草地上来晒太阳 */
const books: Asset = {
  id: "book-crate",
  name: "书箱",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 3,
  sways: true,
  habit: { give: 0.4, hz: 5.4, hush: 0.28, rustle: 0.3, stiff: true },
  staging: { as: ["near", "hero"], mood: ["garden", "town", "camp", "village", "festival"], wide: 0.34 },
  knobs: [
    pick("kind", "怎么放", {
      crate: "一只木箱",
      shelf: "两层矮书架",
      stool: "摞在小凳上",
      case: "敞开的皮箱",
    }),
    metres("wide", "多宽", [0.26, 0.8], 0.46, [0.38, 0.56]),
    metres("tall", "书多高", [0.12, 0.3], 0.19, [0.17, 0.22]),
    pick("extra", "旁边有", {
      none: "什么都没有",
      pot: "一盆花",
      cushion: "一只软垫",
      leaf: "落叶",
    }),
    pick("tone", "书皮", { warm: "暖的", quiet: "素的", sweet: "粉的" }),
    ...woodKnobs(undefined, ["sage", "cream", "brick"]),
    when("kind", ["case"], hue("leather", "皮箱", ["#a8755a", "#8f6a50", "#7f8f86", "#b98a5e"])),
    when("extra", ["pot"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"])),
  ],
  pieces: (v) =>
    looks("book-crate", v, (l, i, detail) => {
      const into = l.solid,
        kind = str(v, "kind"),
        W = num(v, "wide"),
        H = num(v, "tall"),
        D = H * 0.86,
        wood = woodOf(v),
        covers = COVERS[["warm", "quiet", "sweet"].indexOf(str(v, "tone"))],
        side = i % 2 ? 1 : -1,
        r = dice(i * 61 + 3);
      let n = i * 24,
        top: V3 = [0, 0, 0];
      const bar = (w: number, d: number, a: V3, b: V3, f: V3, c = wood) =>
        timber(
          { size: [w, vec(...a).distanceTo(vec(...b)), d], seed: ++n, bevel: 0.0045, colours: c, detail },
          along(a, b, f),
          into,
        );
      if (kind === "crate") {
        const T0 = 0.02,
          up = H * 0.62;
        for (const s of [1, -1]) {
          for (const k of [0, 1]) {
            bar(
              up / 2 - 0.006,
              T0,
              [-W / 2, 0.012 + (k + 0.5) * (up / 2), s * (D / 2 + 0.012)],
              [W / 2, 0.012 + (k + 0.5) * (up / 2), s * (D / 2 + 0.012)],
              [0, 0, s],
            );
          }
          bar(
            up + 0.05,
            T0,
            [s * (W / 2 - T0 / 2), up / 2 + 0.03, -D / 2],
            [s * (W / 2 - T0 / 2), up / 2 + 0.03, D / 2],
            [s, 0, 0],
          );
          for (const e of [1, -1])
            bar(
              0.03,
              0.014,
              [e * (W / 2 - 0.022), -0.02, s * (D / 2 + 0.028)],
              [e * (W / 2 - 0.022), up + 0.012, s * (D / 2 + 0.028)],
              [0, 0, s],
            );
        }
        bar(D, 0.014, [-W / 2 + T0, 0.02, 0], [W / 2 - T0, 0.02, 0], [0, 1, 0]);
        shelfOf(into, {
          x0: -W / 2 + T0 + 0.004,
          x1: W / 2 - T0 - 0.004,
          y: 0.03,
          z: 0,
          tall: H,
          deep: D * 0.92,
          covers,
          seed: i + 1,
          detail,
          full: i === 2 ? 0.8 : 1,
        });
        /* 上头横着再搁一两本 */
        lying(into, [-side * W * 0.14, 0.03 + H * 0.94, 0], 0.3 * side, {
          w: 0.034,
          h: H * 0.92,
          d: D * 0.8,
          colour: covers[(i + 2) % covers.length],
          seed: 7,
          detail,
        });
        if (i % 2)
          lying(into, [-side * W * 0.12, 0.066 + H * 0.94, 0.004], -0.15, {
            w: 0.028,
            h: H * 0.8,
            d: D * 0.7,
            colour: covers[(i + 4) % covers.length],
            seed: 8,
            detail,
          });
        top = [side * W * 0.27, 0.03 + H * 0.9, 0];
      } else if (kind === "shelf") {
        const T0 = 0.026,
          gap = H * 1.16,
          high = gap * 2 + T0 * 2 + 0.03;
        for (const s of [1, -1])
          bar(D + 0.03, T0, [s * (W / 2), -0.03, 0], [s * (W / 2), high, 0], [s, 0, 0]);
        for (const k of [0, 1, 2])
          bar(
            D + (k === 2 ? 0.05 : 0.02),
            T0,
            [-W / 2 - (k === 2 ? 0.03 : -T0 / 2), 0.04 + k * (gap + T0 * 0.4), 0.002],
            [W / 2 + (k === 2 ? 0.03 : -T0 / 2), 0.04 + k * (gap + T0 * 0.4), 0.002],
            [0, 1, 0],
          );
        for (let k = 0; k < (detail === 2 ? 1 : 3); k++)
          bar(
            detail === 2 ? high * 0.9 : high * 0.31,
            0.012,
            [-W / 2, (detail === 2 ? 0.5 : (k + 0.5) / 3) * high * 0.96 + 0.02, -D / 2 - 0.004],
            [W / 2, (detail === 2 ? 0.5 : (k + 0.5) / 3) * high * 0.96 + 0.02, -D / 2 - 0.004],
            [0, 0, 1],
            { base: wood.shade, light: wood.base, shade: wood.shade },
          );
        for (const k of [0, 1]) {
          const y = 0.04 + T0 / 2 + k * (gap + T0 * 0.4),
            full = (k + i) % 2 ? 0.72 : 1;
          shelfOf(into, {
            x0: -W / 2 + T0,
            x1: W / 2 - T0,
            y,
            z: 0,
            tall: H,
            deep: D * 0.9,
            covers,
            seed: i * 3 + k,
            detail,
            full,
          });
          if (full < 1 && detail < 2)
            lying(into, [W / 2 - T0 - 0.075, y, 0], 0.1, {
              w: 0.03,
              h: 0.12,
              d: D * 0.7,
              colour: covers[(i + k + 3) % covers.length],
              seed: 5,
              detail,
            });
        }
        top = [side * W * 0.22, 0.04 + 2 * (gap + T0 * 0.4) + T0 / 2, 0];
      } else if (kind === "stool") {
        const h = 0.2,
          R = Math.min(0.17, W * 0.34);
        bar(R * 2, 0.03, [-R * 1.15, h - 0.015, 0], [R * 1.15, h - 0.015, 0], [0, 1, 0]);
        for (const x of [1, -1])
          for (const z of [1, -1])
            bar(
              0.036,
              0.036,
              [x * R * 1.08, -0.05, z * R * 0.92],
              [x * R * 0.9, h - 0.02, z * R * 0.74],
              [0, 0, 1],
            );
        /* 一叠：越往上越小，每本各转一点 */
        let y = h;
        for (let k = 0; k < 5; k++) {
          const w = r.of(0.028, 0.044);
          lying(into, [r.of(-0.01, 0.01), y, r.of(-0.008, 0.008)], r.of(-0.4, 0.4) + (k % 2 ? Math.PI : 0), {
            w,
            h: R * (1.62 - 0.12 * k),
            d: R * (1.2 - 0.08 * k),
            colour: covers[(k * 2 + i) % covers.length],
            seed: k + i,
            detail,
          });
          y += w + 0.0008;
        }
        /* 凳子脚边再靠两本 */
        for (const k of [0, 1])
          book(into, place([side * (R * 1.3 + 0.045 * k), -0.004, R * 0.5], side * 1.2, 1, -0.2, 0), {
            w: 0.034,
            h: H * (1 - 0.1 * k),
            d: D * 0.8,
            colour: covers[(k + i + 1) % covers.length],
            seed: k + 9,
            detail,
          });
        top = [0, y, 0];
      } else {
        /* 皮箱：敞着的，盖子靠后立起来，里头两排书 */
        const c = paintOf(str(v, "leather")),
          up = H * 0.52,
          T0 = 0.018,
          deep = D * 1.5;
        for (const s of [1, -1]) {
          bar(up, T0, [-W / 2, up / 2, s * (deep / 2)], [W / 2, up / 2, s * (deep / 2)], [0, 0, s], c);
          bar(
            up,
            T0,
            [s * (W / 2 - T0 / 2), up / 2, -deep / 2],
            [s * (W / 2 - T0 / 2), up / 2, deep / 2],
            [s, 0, 0],
            c,
          );
        }
        bar(deep, 0.012, [-W / 2, 0.01, 0], [W / 2, 0.01, 0], [0, 1, 0], c);
        const lid = place([0, up, -deep / 2 - 0.006], 0, 1, -0.24),
          at = (a: V3, b: V3, f: V3, w: number, d: number, col = c) =>
            timber(
              {
                size: [w, vec(...a).distanceTo(vec(...b)), d],
                seed: ++n,
                bevel: 0.004,
                wonky: 0.6,
                colours: col,
                detail,
              },
              lid.clone().multiply(along(a, b, f)),
              into,
            );
        at([-W / 2, deep * 0.5, -0.012], [W / 2, deep * 0.5, -0.012], [0, 0, 1], deep, 0.014);
        for (const s of [1, -1])
          at([s * (W / 2 - T0 / 2), 0, 0.012], [s * (W / 2 - T0 / 2), deep, 0.012], [s, 0, 0], 0.05, T0);
        at([-W / 2, deep - T0 / 2, 0.012], [W / 2, deep - T0 / 2, 0.012], [0, 1, 0], 0.05, T0);
        /* 盖子里衬的布 */
        at(
          [-W / 2 + 0.03, deep * 0.5, -0.002],
          [W / 2 - 0.03, deep * 0.5, -0.002],
          [0, 0, 1],
          deep - 0.06,
          0.006,
          paintOf("#ecd9b4"),
        );
        if (detail < 2) {
          /* 两条皮带、四个包角 */
          const strap = paintOf("#d9ad5c");
          for (const x of [-0.28, 0.28])
            bar(
              0.026,
              0.006,
              [x * W, 0.01, deep / 2 + 0.012],
              [x * W, up + 0.004, deep / 2 + 0.012],
              [0, 0, 1],
              paintOf("#6f5244"),
            );
          for (const s of [1, -1])
            for (const y of [0.018, up - 0.018])
              bar(
                0.036,
                0.007,
                [s * (W / 2 - 0.034), y, deep / 2 + 0.011],
                [s * (W / 2 + 0.002), y, deep / 2 + 0.011],
                [0, 0, 1],
                strap,
              );
          bar(
            0.05,
            0.008,
            [-0.022, up - 0.03, deep / 2 + 0.013],
            [0.022, up - 0.03, deep / 2 + 0.013],
            [0, 0, 1],
            strap,
          );
        }
        shelfOf(into, {
          x0: -W / 2 + T0 + 0.004,
          x1: W / 2 - T0 - 0.004,
          y: 0.018,
          z: -deep * 0.22,
          tall: H * 0.94,
          deep: deep * 0.44,
          covers,
          seed: i + 4,
          detail,
          full: 0.9,
        });
        shelfOf(into, {
          x0: -W / 2 + T0 + 0.004,
          x1: W / 2 - T0 - 0.004,
          y: 0.018,
          z: deep * 0.23,
          tall: H * 0.72,
          deep: deep * 0.42,
          covers,
          seed: i + 9,
          detail,
          full: 1,
        });
        top = [side * W * 0.3, 0.018 + H * 0.7, deep * 0.23];
      }
      const extra = str(v, "extra"),
        front = kind === "case" ? D * 0.75 : kind === "stool" ? 0.17 : D / 2 + 0.03;
      if (extra === "pot") {
        if (kind === "shelf")
          potted(l, vec(-top[0], top[1] - 0.002, 0), 1.05, str(v, "bloom"), i * 3 + 1, detail);
        else
          potted(
            l,
            vec(-side * (W / 2 + 0.06), -0.003, front * 0.7),
            1.2,
            str(v, "bloom"),
            i * 3 + 1,
            detail,
          );
      } else if (extra === "cushion")
        cushion(into, place([-side * W * 0.28, 0.012, front + 0.14], 0.3 * side), {
          w: 0.24,
          d: 0.22,
          h: 0.085,
          colour: covers[(i + 1) % 6],
          stripe: "#fbefda",
          detail,
          seed: i,
        });
      else if (extra === "leaf")
        fallen(l, place([top[0] * 0.6, top[1] + 0.002, top[2]], 0.8 + i), 0.075, i, detail);
    }),
  lay(site, v) {
    const r = dice(site.seed * 97 + 3),
      kind = str(v, "kind"),
      W = kind === "stool" ? 0.36 : num(v, "wide"),
      H = num(v, "tall"),
      D = H * 0.86 * (kind === "case" ? 1.5 : 1) + 0.03,
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      top = kind === "shelf" ? H * 2.5 : kind === "stool" ? 0.36 : H,
      front = kind === "case" ? D * 0.5 : kind === "stool" ? 0.17 : D / 2,
      feet: Foot[] = [{ x: 0, z: 0, rx: W * 0.54, rz: Math.max(0.1, D * 0.6), bare: 0.08, dark: 0.5 }],
      blocks: Block[] = [-0.3, 0, 0.3].map((t) => ({
        t: "post",
        x: t * W,
        z: 0,
        r: Math.max(0.09, D * 0.55),
        top,
      }));
    if (str(v, "extra") === "cushion")
      feet.push({ x: -side * W * 0.28, z: front + 0.16, rx: 0.12, rz: 0.11, bare: 0.04, dark: 0.35 });
    if (str(v, "extra") === "pot" && kind !== "shelf")
      feet.push({ x: -side * (W / 2 + 0.06), z: front * 0.7, rx: 0.05, rz: 0.05, bare: 0.06, dark: 0.4 });
    return stand(site, 0.4, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], r.of(-0.12, 0.12)),
          lie: true,
          tint: r.of(0.97, 1.03),
        },
      ],
      feet,
      blocks,
    });
  },
};

export default rooted(books);
