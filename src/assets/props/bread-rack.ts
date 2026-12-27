import * as T from "three";
import { blend, dice, ink, place, Solid } from "../../engine/kit/clay";
import { num, str, type Asset, type Block, type Detail } from "../../engine/things/types";
import { cord, LOOKS, looks, stand, vec } from "../scenes/common";
import { hue, metres, pick, count } from "./dials";
import { baguette, cheese, loaf } from "./goods";
import { along, paintOf, PAINTS, timber, woodKnobs, woodOf } from "./parts";
import { rooted } from "./rooted";
import { round } from "./round";
import { limb } from "../../engine/kit/limb";
import { woven } from "./woven";

/** 牛角包：弯弯的一只，中间胖、两头尖，一节一节 */
const croissant = (into: Solid, m: T.Matrix4, r: number, seed: number, detail: Detail) => {
  const q = dice(seed),
    c = ink("#d9994f").multiplyScalar(q.of(0.95, 1.06)),
    light = blend(c, ink("#f8d596"), 0.55),
    deep = blend(c, ink("#8f5434"), 0.4),
    one = new Solid();
  limb(
    {
      path: Array.from({ length: 7 }, (_, k) => {
        const a = -1.25 + (2.5 * k) / 6;
        return vec(Math.sin(a) * r, 0, Math.cos(a) * r * 0.86 - r * 0.6);
      }),
      radius: (t) =>
        r *
        (0.1 + 0.3 * Math.sin(Math.PI * t) ** 0.8) *
        (1 + (detail === 2 ? 0 : 0.09 * Math.cos(t * Math.PI * 2 * 5))),
      around: [9, 7, 5][detail],
      rows: [20, 11, 5][detail],
      colours: {
        base: "#" + c.getHexString(),
        light: "#" + light.getHexString(),
        shade: "#" + deep.getHexString(),
      },
      stuff: "plaster",
      cap: true,
    },
    one,
  );
  into.add(one, m.clone().multiply(place([0, r * 0.3, 0], 0, [1, 0.86, 1])));
};
/** 小圆餐包：一颗鼓鼓的，顶上撒着芝麻 */
const bun = (into: Solid, m: T.Matrix4, r: number, seed: number, detail: Detail) => {
  const q = dice(seed),
    c = ink("#d99a56").multiplyScalar(q.of(0.95, 1.06)),
    light = blend(c, ink("#fbdca4"), 0.5),
    one = new Solid();
  round(
    {
      line: (t) => {
        const a = (1 - t) * 1.9;
        return [t >= 1 ? 0 : r * Math.sin(Math.min(1.9, a)) ** 0.85, r * 0.82 * Math.cos(a) + r * 0.27];
      },
      around: [11, 8, 6][detail],
      rows: [6, 4, 3][detail],
      ink: (n) => blend(light, blend(c, ink("#a5603a"), 0.25), Math.max(0, n.y)),
      seed: seed % 97,
    },
    one,
  );
  if (!detail)
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4,
        e = 0.55 * Math.sqrt((k + 0.4) / 7),
        n = vec(Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)),
        p = vec(n.x * r * 1.0, r * 0.82 * n.y + r * 0.285, n.z * r * 1.0),
        ids = [
          [r * 0.07, 0],
          [0, r * 0.045],
          [-r * 0.07, 0],
          [0, -r * 0.045],
        ].map(([x, z]) =>
          one.put(
            {
              p: [p.x + x * Math.cos(a) - z * Math.sin(a), p.y, p.z + x * Math.sin(a) + z * Math.cos(a)],
              n: [n.x, n.y, n.z],
              ink: ink("#fdf0cf"),
              skin: [0, 0],
            },
            "plaster",
          ),
        );
      one.quad(ids[0], ids[3], ids[2], ids[1]);
    }
  into.add(one, m);
};
type Bread = "loaf" | "baguette" | "croissant" | "bun";
const ORDER: Bread[][] = [
  ["loaf", "baguette", "croissant"],
  ["croissant", "bun", "loaf"],
  ["bun", "croissant", "baguette"],
  ["baguette", "loaf", "bun"],
];

/** 面包架：斜斜的几层木托盘，刚出炉的摆得满满的。也有带条纹雨棚的 */
const breadRack: Asset = {
  id: "bread-rack",
  name: "面包架",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 1,
  sways: true,
  habit: { give: 0.34, hz: 4.6, hush: 0.22, rustle: 0, stiff: true },
  staging: { as: ["near", "hero"], mood: ["town", "village", "festival"], wide: 0.36 },
  knobs: [
    count("tiers", "几层", [2, 4], 3, [1.7, 4.2]),
    metres("wide", "架子多宽", [0.34, 0.9], 0.56, [0.46, 0.68]),
    pick("roof", "上头", { none: "没有棚", awning: "条纹雨棚", board: "挂块小木牌" }),
    pick("set", "先摆什么", { a: "圆面包", b: "牛角包", c: "小餐包", d: "法棍" }),
    ...woodKnobs(undefined, ["cream", "sage", "blue"]),
    hue("cloth", "雨棚和垫布", ["#d98b76", "#8fb0a6", "#e2b766", "#92a9c0"]),
  ],
  pieces: (v) =>
    looks("bread-rack", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        tiers = num(v, "tiers"),
        W = num(v, "wide"),
        wood = woodOf(v),
        D = 0.17,
        rise = 0.17,
        base = 0.2,
        side = i % 2 ? 1 : -1,
        cloth = ink(str(v, "cloth")),
        cream = ink("#fff3de"),
        order = ORDER[["a", "b", "c", "d"].indexOf(str(v, "set"))],
        /* 一层比一层高、一层比一层靠后，盘子朝前倾 */
        lean = 0.34,
        at = (k: number) => vec(0, base + k * rise, 0.12 - k * 0.105),
        high = base + (tiers - 1) * rise;
      let n = i * 17;
      const bar = (
        w: number,
        d: number,
        a: [number, number, number],
        b: [number, number, number],
        f: [number, number, number],
        c = wood,
        wonky = 0.9,
      ) =>
        timber(
          {
            size: [w, vec(...a).distanceTo(vec(...b)), d],
            seed: ++n,
            bevel: 0.0045,
            wonky,
            colours: c,
            detail,
          },
          along(a, b, f),
          into,
        );
      /* 两边的梯子一样的架子 */
      for (const s of [1, -1]) {
        const x = s * (W / 2 + 0.012),
          back = at(tiers - 1).z - 0.1;
        bar(0.044, 0.034, [x, -0.06, 0.24], [x, high + 0.06, back + 0.045], [s, 0, 0]);
        bar(
          0.044,
          0.034,
          [x, -0.06, back - 0.04],
          [x, high + (str(v, "roof") === "none" ? 0.1 : 0.3), back],
          [s, 0, 0],
        );
        bar(0.034, 0.026, [x, 0.12, back - 0.03], [x, 0.12, 0.2], [s, 0, 0]);
      }
      for (let k = 0; k < tiers; k++) {
        const c = at(k),
          tray = place([0, c.y, c.z], 0, 1, lean),
          put = (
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
                bevel: 0.004,
                wonky: 0.7,
                colours: wood,
                detail,
              },
              tray.clone().multiply(along(a, b, f)),
              into,
            );
        for (let e = 0; e < (plain ? 1 : 3); e++)
          put(
            plain ? D : D / 3 - 0.004,
            0.014,
            [-W / 2, 0, plain ? 0 : (e - 1) * (D / 3)],
            [W / 2, 0, plain ? 0 : (e - 1) * (D / 3)],
            [0, 1, 0],
          );
        put(0.04, 0.014, [-W / 2, 0.014, D / 2], [W / 2, 0.014, D / 2], [0, 0, 1]);
        if (!plain) {
          /* 垫着一块布，前沿搭下来一排尖角 */
          const m2 = 7,
            q = (x: number, y: number, z: number, N: [number, number, number], col: T.Color) => {
              const p = vec(x, y, z).applyMatrix4(tray),
                nn = vec(...N).transformDirection(tray);
              return into.put(
                { p: [p.x, p.y, p.z], n: [nn.x, nn.y, nn.z], ink: col, skin: [x, z] },
                "plaster",
                6,
              );
            };
          for (let e = 0; e < m2; e++) {
            const [a, b] = [(e / m2 - 0.5) * W * 0.96, ((e + 1) / m2 - 0.5) * W * 0.96],
              col = (e + k) % 2 ? cloth : cream,
              z1 = D / 2 + 0.008,
              ids = [
                q(a, 0.0085, -D / 2 + 0.01, [0, 1, 0], col),
                q(a, 0.0085, D / 2 - 0.008, [0, 1, 0], col),
                q(b, 0.0085, D / 2 - 0.008, [0, 1, 0], col),
                q(b, 0.0085, -D / 2 + 0.01, [0, 1, 0], col),
              ],
              f = [
                q(a, 0.036, z1, [0, 0.2, 1], col),
                q((a + b) / 2, -0.014, z1 + 0.002, [0, 0.2, 1], col),
                q(b, 0.036, z1, [0, 0.2, 1], col),
              ];
            into.quad(ids[0], ids[1], ids[2], ids[3]);
            into.tri(f[0], f[1], f[2]);
          }
        }
        /* 摆满：每层一种 */
        const what = order[k % order.length],
          r = dice(i * 19 + k * 7),
          row = (m: number, f: (x: number, e: number) => void) => {
            for (let e = 0; e < m; e++) f(((e + 0.5) / m - 0.5) * (W - 0.05), e);
          },
          seat = (x: number, y: number, z: number, yaw: number) =>
            tray.clone().multiply(place([x, y, z], yaw)),
          fine = detail === 0 ? 1 : detail;
        if (what === "loaf")
          row(Math.max(3, Math.round(W / 0.135)), (x, e) =>
            loaf(
              into,
              seat(x, 0.022, r.of(-0.012, 0.012), r() * 3),
              Math.min(0.066, W / 8.4) * r.of(0.94, 1.06),
              e + k,
              detail,
            ),
          );
        else if (what === "baguette")
          row(3, (_x, e) =>
            baguette(
              into,
              tray
                .clone()
                .multiply(
                  place([-W * 0.42, 0.036 + (e === 2 ? 0.045 : 0), e === 2 ? 0 : (e - 0.5) * 0.078], 0),
                )
                .multiply(new T.Matrix4().makeRotationZ(-Math.PI / 2))
                .multiply(new T.Matrix4().makeRotationY(-1.2)),
              { long: W * 0.84 * r.of(0.94, 1.02), r: 0.035, seed: e + k, detail },
            ),
          );
        else if (what === "croissant")
          row(Math.max(3, Math.round(W / 0.12)), (x, e) =>
            croissant(into, seat(x, 0.008, 0.016, r.of(-0.3, 0.3)), Math.min(0.068, W / 8.2), e + k, fine),
          );
        else
          for (const z of [-0.036, 0.04])
            row(Math.max(4, Math.round(W / 0.092)), (x, e) =>
              bun(
                into,
                seat(x + (z > 0 ? 0.01 : -0.01), 0.018, z, e),
                Math.min(0.04, W / 13) * r.of(0.94, 1.06),
                e + k,
                fine,
              ),
            );
      }
      const roof = str(v, "roof"),
        back = at(tiers - 1).z - 0.1,
        eaves = high + 0.3;
      if (roof === "awning") {
        /* 小雨棚：条纹布从后头斜着搭到前头，前沿一排圆角 */
        const m2 = plain ? 6 : 9,
          wide = W + 0.14,
          deep = 0.34,
          fall = 0.13,
          seg = plain ? 1 : 3,
          put = (x: number, y: number, z: number, N: [number, number, number], col: T.Color) =>
            into.put(
              {
                p: [x, y, z],
                n: vec(...N)
                  .normalize()
                  .toArray() as [number, number, number],
                ink: col,
                skin: [x, z],
              },
              "plaster",
              6,
            ),
          Y = (t: number) => eaves + 0.03 - fall * t - 0.018 * Math.sin(Math.PI * t);
        for (let e = 0; e < m2; e++) {
          const [a, b] = [(e / m2 - 0.5) * wide, ((e + 1) / m2 - 0.5) * wide],
            col = e % 2 ? cream : cloth,
            dim = blend(col, ink("#7a5260"), 0.32);
          for (let k = 0; k < seg; k++) {
            const [t0, t1] = [k / seg, (k + 1) / seg],
              [z0, z1] = [back + deep * t0, back + deep * t1];
            for (const s of [1, -1]) {
              const q = [
                put(a, Y(t0) - (s < 0 ? 0.005 : 0), z0, [0, s, s * 0.36], s > 0 ? col : dim),
                put(a, Y(t1) - (s < 0 ? 0.005 : 0), z1, [0, s, s * 0.36], s > 0 ? col : dim),
                put(b, Y(t1) - (s < 0 ? 0.005 : 0), z1, [0, s, s * 0.36], s > 0 ? col : dim),
                put(b, Y(t0) - (s < 0 ? 0.005 : 0), z0, [0, s, s * 0.36], s > 0 ? col : dim),
              ];
              if (s < 0) q.reverse();
              into.quad(q[0], q[1], q[2], q[3]);
            }
          }
          /* 垂下来的圆角，前后两面 */
          const z = back + deep,
            m3 = plain ? 2 : 6;
          for (const s of [1, -1]) {
            const hub = put((a + b) / 2, Y(1), z + 0.001 * s, [0, 0.1, s], s > 0 ? col : dim),
              rim = Array.from({ length: m3 + 1 }, (_, k) => {
                const g = Math.PI + (Math.PI * k) / m3;
                return put(
                  (a + b) / 2 + (Math.cos(g) * (b - a)) / 2,
                  Y(1) + Math.sin(g) * 0.052 - 0.004,
                  z + 0.001 * s,
                  [0, 0.1, s],
                  s > 0 ? blend(col, ink("#fffaf0"), 0.12) : dim,
                );
              });
            for (let k = 0; k < m3; k++)
              if (s > 0) into.tri(hub, rim[k], rim[k + 1]);
              else into.tri(hub, rim[k + 1], rim[k]);
          }
        }
        bar(0.026, 0.026, [-wide / 2, eaves + 0.018, back], [wide / 2, eaves + 0.018, back], [0, 0, 1]);
        bar(
          0.02,
          0.02,
          [-wide / 2, Y(1) - 0.012, back + deep - 0.012],
          [wide / 2, Y(1) - 0.012, back + deep - 0.012],
          [0, 0, 1],
        );
        for (const s of [1, -1])
          bar(
            0.02,
            0.02,
            [s * (W / 2 + 0.012), high + 0.12, back + 0.01],
            [s * (W / 2 + 0.012), Y(1) - 0.014, back + deep - 0.014],
            [s, 0, 0],
          );
      } else if (roof === "board") {
        /* 小木牌：两条绳吊在横杆上，画着一只牛角包 */
        const c = paintOf(PAINTS.cream[0]),
          y = eaves - 0.07;
        bar(0.034, 0.03, [-W / 2 - 0.05, eaves, back], [W / 2 + 0.05, eaves, back], [0, 0, 1]);
        bar(
          0.11,
          0.02,
          [-W * 0.27, y - 0.03, back + 0.004],
          [W * 0.27, y - 0.03, back + 0.004],
          [0, 0, 1],
          c,
        );
        if (!plain) {
          for (const s of [1, -1])
            cord(into, [vec(s * W * 0.2, eaves, back), vec(s * W * 0.2, y + 0.026, back + 0.004)], {
              r: 0.0045,
              detail,
            });
          const one = new Solid();
          croissant(one, place([0, 0, 0]), 0.042, 2, 1);
          into.add(
            one,
            place([0, y - 0.04, back + 0.012], 0, [1, 1, 0.45]).multiply(
              new T.Matrix4().makeRotationX(Math.PI / 2 + 0.0),
            ),
          );
        }
      }
      const extra = str(v, "side");
      if (extra === "basket") {
        const x = side * (W / 2 + 0.17),
          one = new Solid(),
          H = 0.24;
        woven(one, {
          line: [
            [0.075, 0],
            [0.1, H * 0.6],
            [0.105, H],
          ],
          rows: 5,
          sides: 16,
          base: "#d8ab78",
          rim: paintOf("#a87a52"),
          seed: i,
          detail,
          inside: true,
        });
        for (let k = 0; k < (plain ? 3 : 5); k++)
          baguette(
            one,
            place(
              [Math.cos(k * 1.3) * 0.042, 0.05, Math.sin(k * 1.3) * 0.042],
              k * 1.7,
              1,
              Math.sin(k * 1.3) * 0.13,
              -Math.cos(k * 1.3) * 0.13,
            ),
            { long: 0.4 + 0.03 * (k % 3), r: 0.032, seed: k + i, detail: detail === 0 ? 1 : detail },
          );
        into.add(one, place([x, -0.004, 0.12]));
      } else if (extra === "cheese") {
        bar(
          0.17,
          0.018,
          [side * (W / 2 + 0.05), 0.055, 0.17],
          [side * (W / 2 + 0.25), 0.055, 0.17],
          [0, 1, 0],
          paintOf("#c99e72"),
        );
        for (const e of [0.075, 0.225])
          bar(
            0.14,
            0.05,
            [side * (W / 2 + e), 0.024, 0.1],
            [side * (W / 2 + e), 0.024, 0.24],
            [0, 1, 0],
            paintOf("#a87a52"),
          );
        cheese(into, place([side * (W / 2 + 0.15), 0.064, 0.09], 0.4), 0.125, detail);
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 107 + 3),
      W = num(v, "wide"),
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      high = 0.2 + (num(v, "tiers") - 1) * 0.17,
      extra = str(v, "side"),
      z = 0.06 - (num(v, "tiers") - 1) * 0.05,
      blocks: Block[] = [-0.35, 0, 0.35].map((t) => ({ t: "post", x: t * W, z, r: 0.17, top: high }));
    if (extra === "basket") blocks.push({ t: "post", x: side * (W / 2 + 0.17), z: 0.12, r: 0.11, top: 0.25 });
    return stand(site, 0.45, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0], r.of(-0.1, 0.1)), lie: true, tint: r.of(0.97, 1.03) },
      ],
      feet: [
        { x: 0, z, rx: W * 0.52, rz: 0.2, bare: 0.06, dark: 0.45 },
        ...(extra === "basket"
          ? [{ x: side * (W / 2 + 0.17), z: 0.12, rx: 0.075, rz: 0.075, bare: 0.07, dark: 0.45 }]
          : []),
        ...(extra === "cheese"
          ? [{ x: side * (W / 2 + 0.15), z: 0.17, rx: 0.1, rz: 0.075, bare: 0.05, dark: 0.4 }]
          : []),
      ],
      blocks,
    });
  },
};

export default rooted(breadRack);
