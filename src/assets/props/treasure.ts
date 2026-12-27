import * as T from "three";
import { blend, dice, ink, place, Solid, type Lump } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Detail } from "../../engine/things/types";
import { band, flat, slab, wooden, type XY } from "../houses/slab";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { bouquet } from "./greens";
import { dial, hue, metres, pick } from "./dials";
import { mossy } from "./extras";
import { bottle } from "./goods";
import { along, METAL, paintOf, timber, woodKnobs, woodOf } from "./parts";
import { rooted } from "./rooted";

/** 一枚金币：厚厚的小圆片，中间凹一圈 */
const coin = (into: Solid, m: T.Matrix4, r: number, detail: Detail, tone = 0) => {
  const gold = blend(ink("#edc25a"), ink("#d99b3f"), tone),
    light = blend(gold, ink("#fff2b8"), 0.6),
    n = [9, 7, 5][detail],
    t = r * 0.24,
    put = (a: number, far: number, y: number, N: T.Vector3, c: T.Color, edge = 0) => {
      const p = vec(Math.sin(a) * far, y, Math.cos(a) * far).applyMatrix4(m),
        q = N.transformDirection(m);
      return into.put({ p: [p.x, p.y, p.z], n: [q.x, q.y, q.z], ink: c, skin: [0, 0], edge }, "plaster", 7);
    },
    up = () => vec(0, 1, 0),
    mid = put(0, 0, t, up(), light),
    ring = Array.from({ length: n }, (_, k) =>
      put((k / n) * 6.2832, r * 0.92, t, up(), k % 3 ? gold : light),
    );
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * 6.2832, ((k + 1) / n) * 6.2832],
      out = (q: number) => vec(Math.sin(q), 0, Math.cos(q));
    into.tri(mid, ring[k], ring[(k + 1) % n]);
    into.quad(
      put(a, r, 0, out(a), gold),
      put(b, r, 0, out(b), gold),
      put(b, r * 0.92, t, out(b).add(up()).normalize(), light, 1),
      put(a, r * 0.92, t, out(a).add(up()).normalize(), light, 1),
    );
  }
};
/** 一颗宝石：上头平、下头尖，八个大面 */
const gem = (into: Solid, m: T.Matrix4, r: number, colour: string) => {
  const c = ink(colour),
    light = blend(c, ink("#ffffff"), 0.55),
    deep = blend(c, ink("#4a3f68"), 0.3),
    n = 6,
    P = (k: number, far: number, y: number) =>
      vec(Math.sin((k / n) * 6.2832) * far, y, Math.cos((k / n) * 6.2832) * far),
    face = (pts: T.Vector3[], col: T.Color) => {
      const N = pts[1]
          .clone()
          .sub(pts[0])
          .cross(pts[2].clone().sub(pts[0]))
          .normalize()
          .transformDirection(m),
        ids = pts.map((p) => {
          const q = p.clone().applyMatrix4(m);
          return into.put({ p: [q.x, q.y, q.z], n: [N.x, N.y, N.z], ink: col, skin: [0, 0] }, "plaster", 7);
        });
      for (let k = 1; k + 1 < ids.length; k++) into.tri(ids[0], ids[k], ids[k + 1]);
    };
  face(
    Array.from({ length: n }, (_, k) => P(k, r * 0.62, r * 0.42)),
    light,
  );
  for (let k = 0; k < n; k++) {
    face(
      [P(k, r, 0), P(k + 1, r, 0), P(k + 1, r * 0.62, r * 0.42), P(k, r * 0.62, r * 0.42)],
      k % 2 ? c : blend(c, light, 0.5),
    );
    face([P(k + 1, r, 0), P(k, r, 0), vec(0, -r * 0.85, 0)], k % 2 ? deep : blend(deep, c, 0.5));
  }
};
const JEWELS = ["#d9606a", "#62a3a0", "#6f8fc4", "#b98ac2", "#79b06a"];
/** 冒尖的一堆金币：先垫一座小山，再撒一层看得清的 */
const hoard = (
  l: Lump,
  box: { L: number; W: number; y: number },
  gems: boolean,
  seed: number,
  detail: Detail,
) => {
  const { L, W, y } = box,
    r = dice(seed),
    gold = ink("#dfae4a"),
    into = l.solid,
    H = Math.min(0.09, W * 0.32),
    high = (x: number, z: number) =>
      y + H * Math.max(0, 1 - ((2 * x) / L) ** 2) * Math.max(0, 1 - ((2 * z) / W) ** 2) - 0.012,
    nx = detail === 2 ? 4 : 8,
    nz = detail === 2 ? 3 : 5,
    ids: number[][] = [];
  for (let a = 0; a <= nx; a++)
    ids.push(
      Array.from({ length: nz + 1 }, (_, b) => {
        const [x, z] = [(a / nx - 0.5) * L, (b / nz - 0.5) * W],
          n = vec((8 * H * x) / L ** 2, 1, (8 * H * z) / W ** 2).normalize();
        return into.put(
          {
            p: [x, high(x, z), z],
            n: [n.x, n.y, n.z],
            ink: blend(gold, ink("#a96f35"), 0.25 + 0.4 * r()),
            skin: [x, z],
          },
          "plaster",
          6,
        );
      }),
    );
  for (let a = 0; a < nx; a++)
    for (let b = 0; b < nz; b++) into.quad(ids[a][b], ids[a][b + 1], ids[a + 1][b + 1], ids[a + 1][b]);
  const many = [34, 20, 6][detail];
  for (let k = 0; k < many; k++) {
    const x = (((k * 0.618 + 0.13) % 1) - 0.5) * L * 0.92,
      z = (((k * 0.414 + 0.37) % 1) - 0.5) * W * 0.88;
    coin(
      into,
      place(
        [x, high(x, z) + 0.004, z],
        r() * 6,
        1,
        r.of(-0.5, 0.5) + (z / W) * 1.1,
        r.of(-0.5, 0.5) - (x / L) * 1.1,
      ),
      r.of(0.02, 0.026),
      detail === 0 ? 1 : detail,
      r() * 0.7,
    );
  }
  if (gems && detail < 2)
    for (let k = 0; k < 8; k++) {
      const x = (((k * 0.618 + 0.3) % 1) - 0.5) * L * 0.8,
        z = (((k * 0.73 + 0.2) % 1) - 0.5) * W * 0.7;
      gem(
        into,
        place([x, high(x, z) + 0.016, z], r() * 6, 1, r.of(-0.6, 0.6), r.of(-0.6, 0.6)),
        r.of(0.02, 0.03),
        JEWELS[(k + seed) % 5],
      );
    }
};

/** 宝箱：圆拱的盖子，铁箍包着，锁扣在正面。关着、掀开一条缝、大敞着，装的也不一样 */
const treasure: Asset = {
  id: "treasure-chest",
  name: "宝箱",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 3,
  sways: true,
  habit: { give: 0.4, hz: 5.4, hush: 0.3, rustle: 0.2, stiff: true },
  staging: { as: ["hero", "near"], mood: ["coast", "wild", "camp", "ruin", "festival"], wide: 0.32 },
  knobs: [
    metres("long", "箱子多长", [0.24, 0.7], 0.42, [0.36, 0.5]),
    metres("deep", "箱子多深", [0.18, 0.44], 0.27, [0.24, 0.3]),
    metres("tall", "箱子多高", [0.1, 0.34], 0.17, [0.15, 0.21]),
    dial("dome", "盖子多拱", [0.2, 1.4], 0.9, [0.45, 1.1]),
    pick("lid", "盖子", { open: "敞开着", ajar: "掀开一条缝", shut: "关着" }, [
      "open",
      "open",
      "ajar",
      "shut",
    ]),
    pick("load", "装着", {
      gold: "金币",
      gems: "金币和宝石",
      books: "书和卷轴",
      flowers: "长满了花",
      bottles: "几只瓶子",
    }),
    ...woodKnobs({ base: "#a8755a", light: "#c99a76", shade: "#75504a" }, ["blue", "sage"]),
    hue("metal", "铁箍和锁", ["#d9ad5c", "#d9ad5c", METAL.base, "#b98f6a"]),
    when("load", ["flowers"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"])),
  ],
  pieces: (v) =>
    looks("treasure-chest", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        L = num(v, "long"),
        D = num(v, "deep"),
        H = num(v, "tall"),
        wood = woodOf(v),
        metal = paintOf(str(v, "metal")),
        lid = str(v, "lid"),
        load = str(v, "load"),
        t = 0.02,
        look = (luck: number) => wooden(wood, luck, 0.25),
        iron = {
          stuff: "plaster" as const,
          face: ink(metal.base),
          edge: blend(ink(metal.light), ink("#fff6dc"), 0.35),
          side: ink(metal.shade),
        };
      let n = i * 30;
      /* 箱身：前后各两块长板，两头各一块，底下两道垫木 */
      const board = (
        w: number,
        d: number,
        a: [number, number, number],
        b: [number, number, number],
        f: [number, number, number],
      ) =>
        timber(
          {
            size: [w, vec(...a).distanceTo(vec(...b)), d],
            seed: ++n,
            bevel: 0.0045,
            wonky: 0.6,
            colours: wood,
            detail,
          },
          along(a, b, f),
          into,
        );
      for (const s of [1, -1]) {
        for (const k of [0, 1])
          board(
            H / 2 - 0.003,
            t,
            [-L / 2, (k + 0.5) * (H / 2) + 0.012, s * (D / 2 - t / 2)],
            [L / 2, (k + 0.5) * (H / 2) + 0.012, s * (D / 2 - t / 2)],
            [0, 0, s],
          );
        board(
          H - 0.004,
          t,
          [s * (L / 2 - t / 2), H / 2 + 0.012, -D / 2 + t],
          [s * (L / 2 - t / 2), H / 2 + 0.012, D / 2 - t],
          [s, 0, 0],
        );
        board(0.045, 0.03, [s * L * 0.34, 0, -D / 2 - 0.006], [s * L * 0.34, 0, D / 2 + 0.006], [0, 1, 0]);
      }
      /* 铁箍：前后竖着两道，四角包一片 */
      const top = H + 0.012,
        strap = (into2: Solid, x: number, y0: number, y1: number, z: number, yaw: number, w = 0.032) =>
          slab(into2, flat([yaw ? -x : x, 0, z], yaw), {
            ...iron,
            rim: [
              [-w / 2, y0],
              [w / 2, y0],
              [w / 2, y1],
              [-w / 2, y1],
            ],
            thick: 0.007,
            bevel: plain ? 0 : 0.0022,
          });
      for (const x of [-0.31, 0.31]) {
        strap(into, x * L, 0.01, top, D / 2, 0);
        strap(into, x * L, 0.01, top, -D / 2, Math.PI);
      }
      if (!plain)
        for (const e of [1, -1]) {
          strap(into, e * (L / 2 - 0.013), 0.01, 0.055, D / 2 + 0.0005, 0, 0.03);
          strap(into, e * (L / 2 - 0.013), top - 0.045, top, D / 2 + 0.0005, 0, 0.03);
        }
      /* 盖子：一圈弧形的木板，先平着做好，铰链在后沿（z=0,y=0），再掀起来 */
      const cap = new Solid(),
        rise = (D / 2) * num(v, "dome"),
        m = plain ? 4 : 6,
        arc = (k: number, far = 0): XY => {
          const a = Math.PI * (1 - k / m);
          return [-Math.cos(a) * (D / 2 + 0.008 + far) + D / 2, Math.sin(a) * (rise + far) + 0.018];
        };
      /* 坐标：z 从后沿往前是 0 到 D；y 是离箱口多高。第 0 段在前沿 */
      const plankOn = (k: number) => {
        const [z0, y0] = arc(k),
          [z1, y1] = arc(k + 1),
          dir = vec(0, y1 - y0, z1 - z0),
          out = vec(0, z0 - z1, y1 - y0).normalize(),
          mid = vec(0, (y0 + y1) / 2, (z0 + z1) / 2).addScaledVector(out, -0.009);
        timber(
          {
            size: [dir.length() + 0.003, L + 0.012, 0.018],
            seed: ++n,
            bevel: 0.0045,
            wonky: 0.5,
            colours: wood,
            detail,
          },
          along([-L / 2 - 0.006, mid.y, mid.z], [L / 2 + 0.006, mid.y, mid.z], [out.x, out.y, out.z]),
          cap,
        );
      };
      for (let k = 0; k < m; k++) plankOn(k);
      /* 盖子底下一圈直的边，两头各封一块弧形的板 */
      timber(
        { size: [0.022, L + 0.014, 0.02], seed: ++n, bevel: 0.003, colours: wood, detail },
        along([-L / 2 - 0.007, 0.01, D + 0.002], [L / 2 + 0.007, 0.01, D + 0.002], [0, 0, 1]),
        cap,
      );
      for (const s of [1, -1]) {
        const rim: XY[] = Array.from({ length: m + 1 }, (_, k): XY => {
          const [z, y] = arc(k, -0.008);
          return [(z - D / 2) * -s, y - 0.002];
        });
        rim.push([(D / 2) * -s, 0.001], [(D / 2) * s, 0.001]);
        if (s > 0) rim.reverse();
        slab(cap, flat([s * (L / 2 - 0.012), 0, D / 2], (s * Math.PI) / 2), {
          ...look(0.4),
          rim: orient(rim),
          from: -0.006,
          thick: 0.016,
          bevel: plain ? 0 : 0.003,
          back: true,
        });
      }
      for (const x of [-0.31, 0.31])
        /* 箍顺着弧走过去 */
        band(
          cap,
          (_q, w) => {
            const k = Math.max(0, Math.min(m, _q)),
              i0 = Math.min(m - 1, Math.floor(k)),
              [z0, y0] = arc(i0, 0.001),
              [z1, y1] = arc(i0 + 1, 0.001),
              f = k - i0,
              Y = vec(0, y1 - y0, z1 - z0).normalize();
            return {
              o: vec(x * L - w, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f),
              X: Y,
              Y: vec(-1, 0, 0),
              N: vec(0, -Y.z, Y.y),
            };
          },
          Array.from({ length: m + 1 }, (_, k): XY => [k, 0]),
          { ...iron, wide: 0.032, thick: 0.007, bevel: 0 },
        );
      /* 锁扣：盖子上一片搭下来，箱子上一只锁 */
      const hasp: XY[] = [
        [-0.022, -0.052],
        [0.022, -0.052],
        [0.028, -0.02],
        [0.026, 0.03],
        [-0.026, 0.03],
        [-0.028, -0.02],
      ];
      slab(cap, flat([0, 0.008, D + 0.012], 0), {
        ...iron,
        rim: hasp,
        thick: 0.009,
        bevel: plain ? 0 : 0.003,
        back: true,
      });
      if (!plain) {
        slab(into, flat([0, top - 0.062, D / 2], 0), {
          ...iron,
          face: ink(metal.shade),
          rim: [
            [-0.03, -0.034],
            [0.03, -0.034],
            [0.034, 0.02],
            [0, 0.034],
            [-0.034, 0.02],
          ],
          thick: 0.008,
          bevel: 0.0025,
        });
        slab(into, flat([0, top - 0.068, D / 2 + 0.008], 0), {
          stuff: "plaster",
          face: ink("#4d3b3e"),
          rim: Array.from({ length: 7 }, (_, k): XY => [
            Math.cos(k * 0.898) * 0.0085,
            Math.sin(k * 0.898) * 0.0085,
          ]),
          thick: 0.001,
          bevel: 0,
          thin: true,
        });
      }
      const open = lid === "open" ? 1.72 : lid === "ajar" ? 0.42 : 0;
      into.add(cap, place([0, top, -D / 2], 0, 1, -open));
      /* 箱里 */
      const box = { L: L - t * 2, W: D - t * 2, y: top - (lid === "open" ? 0.008 : 0.024) },
        dark = ink(wood.shade).lerp(ink("#4a3a3e"), 0.45),
        floor = [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, -1],
        ].map(([a, b]) =>
          into.put(
            {
              p: [(a * box.L) / 2, top - 0.055, (b * box.W) / 2],
              n: [0, 1, 0],
              ink: dark,
              skin: [a, b],
              open: 0.5,
            },
            "wood",
            5,
          ),
        );
      into.quad(floor[0], floor[1], floor[2], floor[3]);
      if (lid !== "shut") {
        if (load === "gold" || load === "gems") hoard(l, box, load === "gems", i + 3, detail);
        else if (load === "flowers")
          bouquet(
            {
              at: vec(0, top - 0.03, D * 0.04),
              size: [box.L * 0.47, lid === "open" ? 0.12 : 0.05, box.W * 0.46],
              leaf: 0.1,
              count: plain ? 10 : 20,
              blooms: 9,
              bloom: str(v, "bloom"),
              seed: i * 3 + 2,
              detail,
            },
            l,
          );
        else if (load === "bottles")
          for (let k = 0; k < 4; k++)
            bottle(
              into,
              place(
                [(k / 3 - 0.5) * box.L * 0.72, top - 0.075, (k % 2 ? -0.18 : 0.12) * box.W],
                k * 1.3,
                1,
                k % 2 ? -0.1 : 0.12,
                (k - 1.5) * -0.08,
              ),
              {
                tall: lid === "open" ? 0.17 : 0.09,
                r: 0.032,
                colour: JEWELS[(k + i) % 5],
                seed: k,
                detail: detail === 0 ? 1 : detail,
              },
            );
        else
          for (let k = 0; k < 5; k++) {
            /* 立着的几本书，边上斜插两根卷轴 */
            const x = (k / 4 - 0.5) * box.L * 0.62 - 0.03,
              w = 0.024 + 0.008 * (k % 3),
              c = paintOf(["#c4695b", "#6b9a86", "#d9ad5c", "#7d93b4", "#8c6a7c"][(k + i) % 5]);
            if (lid !== "open" && k > 3) continue;
            timber(
              {
                size: [box.W * 0.62, lid === "open" ? 0.12 : 0.06, w],
                seed: ++n,
                bevel: 0.003,
                wonky: 0.4,
                colours: c,
                detail: detail === 0 ? 1 : detail,
              },
              place([x, top - 0.02 + 0.006 * (k % 2), 0], 0, 1, 0, 0.1 - 0.05 * k).multiply(
                new T.Matrix4().makeRotationY(Math.PI / 2),
              ),
              into,
            );
          }
        if (load === "books" && lid === "open")
          for (const s of [0, 1]) {
            const m2 = place(
              [box.L * (0.33 + 0.07 * s), top - 0.05, (s ? -0.18 : 0.14) * box.W],
              0,
              1,
              s ? -0.16 : 0.2,
              -0.28 + 0.1 * s,
            );
            timber(
              {
                size: [0.03, 0.18, 0.03],
                seed: ++n,
                bevel: 0.008,
                colours: { base: "#f0dfb8", light: "#fbf1d6", shade: "#c7a77c" },
                detail: 1,
              },
              m2.clone().multiply(place([0, 0.07, 0])),
              into,
            );
            timber(
              {
                size: [0.034, 0.018, 0.034],
                seed: ++n,
                bevel: 0.004,
                colours: paintOf("#c4695b"),
                detail: 1,
              },
              m2.clone().multiply(place([0, 0.075, 0])),
              into,
            );
          }
        if ((load === "gold" || load === "gems") && !plain)
          /* 洒出来的几枚 */
          for (let k = 0; k < 4; k++)
            coin(
              into,
              place(
                [(k - 1.4) * 0.075 + 0.02 * (i % 3), 0.004, D / 2 + 0.05 + 0.028 * (k % 2)],
                k,
                1,
                0.06 * k,
                0.05,
              ),
              0.024,
              1,
              0.2 * k,
            );
      }
      const extra = str(v, "extra");
      if (extra === "moss") {
        if (lid === "open")
          mossy(into, {
            at: [L * 0.24, 0.012 + H * 0.5, D / 2 - 0.001],
            front: D / 2,
            size: [0.07, 0.05],
            seed: i + 5,
            detail,
          });
        else {
          const [z, y] = arc(m * 0.34, 0.002);
          const one = new Solid();
          mossy(one, { at: [L * 0.18, y, z], front: z + 0.05, size: [0.085, 0.055], seed: i + 5, detail });
          into.add(one, place([0, top, -D / 2], 0, 1, -open));
        }
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 67 + 3),
      L = num(v, "long"),
      D = num(v, "deep"),
      H = num(v, "tall");
    return stand(site, 0.4, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], r.of(-0.15, 0.15)),
          lie: true,
          tint: r.of(0.96, 1.04),
        },
      ],
      feet: [{ x: 0, z: 0, rx: L * 0.52, rz: D * 0.56, bare: 0.08, dark: 0.55 }],
      blocks: [
        { t: "slab", x: 0, z: 0, rx: L / 2, rz: D / 2, yaw: 0, top: H + D * 0.2 },
        { t: "post", x: -L * 0.2, z: 0, r: D * 0.55, top: H + 0.02 },
        { t: "post", x: L * 0.2, z: 0, r: D * 0.55, top: H + 0.02 },
      ],
    });
  },
};
/** 轮廓一定要逆时针 */
const orient = (p: XY[]): XY[] => {
  let a = 0;
  p.forEach(([x, y], k) => {
    const [u, w] = p[(k + 1) % p.length];
    a += x * w - u * y;
  });
  return a < 0 ? [...p].reverse() : p;
};

export default rooted(treasure, { box: (v) => [num(v, "long") / 2, num(v, "deep") / 2 + 0.01] });
