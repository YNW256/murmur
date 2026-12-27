import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { flat, slab, wooden, type XY } from "../houses/slab";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { dial, hue, metres, pick } from "./dials";
import { cushion } from "./extras";
import { along, paintOf, timber } from "./parts";
import { rooted } from "./rooted";
import { round } from "./round";

/** 一团圆滚滚的木头：身子、头、耳朵都是它。沿自己的 y 拉长 */
const lump3 = (
  into: Solid,
  m: T.Matrix4,
  size: V3,
  colour: T.Color,
  o: { detail: Detail; fine?: boolean; seed?: number; stuff?: "wood" | "plaster"; taper?: number },
) => {
  const light = blend(colour, ink("#fff3dc"), 0.42),
    deep = blend(colour, ink("#5d4350"), 0.35),
    one = new Solid(),
    N = m.clone();
  round(
    {
      line: (t) => {
        const a = Math.PI * (1 - t);
        return [t <= 0 || t >= 1 ? 0 : Math.sin(a) ** 0.82 * (1 - (o.taper ?? 0) * t), Math.cos(a)];
      },
      around: (o.fine ? [16, 10, 6] : [10, 7, 5])[o.detail],
      rows: (o.fine ? [10, 7, 4] : [6, 4, 3])[o.detail],
      ink: () => colour,
      stuff: o.stuff ?? "wood",
      seed: o.seed ?? 3,
    },
    one,
  );
  /* 明暗照摆好以后的朝向算，横着的身子才是顶上亮 */
  const M = N.multiply(new T.Matrix4().makeScale(...size)),
    from = into.pos.length / 3;
  into.add(one, M);
  for (let k = from; k < into.pos.length / 3; k++) {
    const y = into.nor[k * 3 + 1],
      c = blend(blend(colour, light, smooth(0.1, 1, y) * 0.75), deep, smooth(0.05, -0.9, y) * 0.6);
    into.ink[k * 3] = c.r;
    into.ink[k * 3 + 1] = c.g;
    into.ink[k * 3 + 2] = c.b;
  }
};

/** 小木马：两道弯弯的摇板，胖胖的身子，毛线一样的鬃毛。碰一下就前后摇 */
const rockingHorse: Asset = {
  id: "rocking-horse",
  name: "小木马",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 4,
  sways: true,
  /* 轻，摇得慢，停得也慢 */
  habit: { give: 7, hz: 1.05, hush: 0.05, rustle: 0, stiff: true, rocks: true },
  staging: { as: ["hero", "near"], mood: ["garden", "village", "festival", "town"], wide: 0.36 },
  knobs: [
    metres("size", "木马多大", [0.2, 0.6], 0.34, [0.3, 0.4]),
    dial("plump", "身子多胖", [0.6, 1.5], 1, [0.85, 1.2]),
    pick("who", "是谁", { horse: "小马", donkey: "长耳朵的小驴", unicorn: "独角兽", sheep: "卷毛小羊" }, [
      "horse",
      "horse",
      "horse",
      "donkey",
      "unicorn",
      "sheep",
    ]),
    pick("seat", "背上", { saddle: "一副鞍", cushion: "一只软垫", plain: "光着的" }, [
      "saddle",
      "saddle",
      "cushion",
      "plain",
    ]),
    pick("base", "脚下", { rocker: "弯弯的摇板", wheels: "四只小轮" }, [
      "rocker",
      "rocker",
      "rocker",
      "wheels",
    ]),
    hue("coat", "身上", ["#d8a878", "#f0e2c8", "#b9856a", "#b8b2ab", "#e9c990", "#a9c2c4"], "coat"),
    hue("mane", "鬃毛", ["#8f6148", "#d99a7c", "#f3dfba", "#6f6a72", "#b07a52", "#f6ead2"], "coat"),
    hue("trim", "摇板和鞍", ["#d0705f", "#8fae9b", "#e4b563", "#7f9fbd", "#c98a86"]),
  ],
  pieces: (v) =>
    looks("rocking-horse", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        S = num(v, "size"),
        fat = num(v, "plump"),
        who = str(v, "who"),
        coat = ink(str(v, "coat")),
        mane = ink(str(v, "mane")),
        trim = paintOf(str(v, "trim")),
        coatWood = paintOf(str(v, "coat")),
        wheels = str(v, "base") === "wheels",
        sheep = who === "sheep",
        wool = blend(coat, ink("#fffaf0"), 0.72),
        /* 身子的中心多高；腿多长；朝 +x 走 */
        lift = wheels ? S * 0.2 : S * 0.16,
        Y = lift + S * 0.74,
        L = S * 0.5,
        B = S * 0.26 * fat,
        o = { detail };
      /* 身子：横着的一只木桶 */
      lump3(
        into,
        place([0, Y, 0]).multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)),
        [B, L, B * 0.92],
        sheep ? wool : coat,
        { ...o, fine: true, seed: i },
      );
      if (sheep && !plain)
        /* 一卷一卷的毛：身上鼓着一团团 */
        for (let k = 0; k < 40; k++) {
          const a = k * 2.399963,
            t = ((k + 0.5) / 40) * 2 - 1,
            q = Math.sqrt(1 - t * t * 0.86);
          if (Math.sin(a) < -0.6) continue;
          lump3(
            into,
            place([t * L * 0.94, Y + Math.sin(a) * B * 0.86 * q, Math.cos(a) * B * 0.82 * q]),
            [B * 0.46, B * 0.42, B * 0.46],
            wool,
            { detail: detail === 0 ? 1 : 2, stuff: "plaster", seed: k },
          );
        }
      /* 四条腿：上粗下细，往前后撇着 */
      const legs: [number, number][] = [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ],
        track = B * 0.66;
      for (const [x, z] of legs) {
        const a: V3 = [x * L * 0.62, Y - B * 0.35, z * track * 0.86],
          b: V3 = [x * L * 0.92, lift + S * 0.03, z * track * 1.12];
        limb(
          {
            path: [
              vec(...a),
              vec((a[0] + b[0]) / 2 + x * S * 0.012, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
              vec(...b),
            ],
            radius: (t) => S * (0.07 - 0.022 * t),
            around: plain ? 4 : 7,
            rows: plain ? 1 : 4,
            colours: coatWood,
            seed: i,
            cap: true,
          },
          into,
        );
        /* 小蹄子 */
        if (!plain)
          lump3(into, place([b[0], b[1] + S * 0.01, b[2]]), [S * 0.062, S * 0.05, S * 0.062], mane, {
            detail: detail === 0 ? 1 : 2,
          });
      }
      if (wheels) {
        for (const x of [1, -1])
          timber(
            { size: [S * 0.13, track * 2.7, S * 0.05], seed: i + x + 4, bevel: 0.006, colours: trim, detail },
            along([x * L * 0.92, lift, -track * 1.35], [x * L * 0.92, lift, track * 1.35], [0, 1, 0]),
            into,
          );
        for (const s of [1, -1])
          timber(
            { size: [S * 0.1, L * 2.3, S * 0.045], seed: i + s + 7, bevel: 0.006, colours: trim, detail },
            along(
              [-L * 1.15, lift - S * 0.012, s * track * 0.7],
              [L * 1.15, lift - S * 0.012, s * track * 0.7],
              [0, 1, 0],
            ),
            into,
          );
        for (const [x, z] of legs) {
          const R = S * 0.115,
            c = wooden(paintOf(["#e4b563", "#8fae9b", "#f3dfba", "#d0705f"][i]), 0.5),
            rim: XY[] = Array.from(
              { length: plain ? 7 : 13 },
              (_, k, a = (k / (plain ? 7 : 13)) * Math.PI * 2): XY => [Math.cos(a) * R, Math.sin(a) * R],
            );
          slab(into, flat([x * L * 0.92, R - 0.004, z * (track * 1.35 + 0.004)], z > 0 ? 0 : Math.PI), {
            ...c,
            rim,
            thick: S * 0.06,
            bevel: plain ? 0 : 0.004,
            back: true,
          });
          if (!plain)
            slab(
              into,
              flat([x * L * 0.92, R - 0.004, z * (track * 1.35 + 0.004 + S * 0.06)], z > 0 ? 0 : Math.PI),
              {
                ...wooden(trim, 0.4),
                rim: rim.map(([a, b]): XY => [a * 0.32, b * 0.32]),
                thick: 0.008,
                bevel: 0.002,
              },
            );
        }
      } else {
        /* 两道摇板：弯弯的，两头翘起来，中间几根横档 */
        const arc = (t: number) => {
          const a = (t - 0.5) * 1.16,
            R = S * 1.42;
          return vec(Math.sin(a) * R, R * (1 - Math.cos(a)) + S * 0.028, 0);
        };
        for (const s of [1, -1]) {
          const m = plain ? 4 : 10;
          for (let k = 0; k < m; k++) {
            const [p, q] = [arc(k / m), arc((k + 1) / m)],
              d = q.clone().sub(p),
              nrm = vec(-d.y, d.x, 0).normalize(),
              rim: XY[] = [
                [p.x + nrm.x * S * 0.052, p.y + nrm.y * S * 0.052],
                [p.x - nrm.x * S * 0.034, p.y - nrm.y * S * 0.034],
                [q.x - nrm.x * S * 0.034, q.y - nrm.y * S * 0.034],
                [q.x + nrm.x * S * 0.052, q.y + nrm.y * S * 0.052],
              ];
            slab(into, flat([0, 0, s * track * 1.12], 0), {
              ...wooden(trim, 0.45),
              rim,
              from: -S * 0.034,
              thick: S * 0.068,
              bevel: 0,
              soft: 0,
              back: true,
              level: true,
              seed: i + 3,
            });
          }
          /* 两头各一个圆圆的包头 */
          for (const t of [0, 1]) {
            const p = arc(t);
            lump3(
              into,
              place([p.x, p.y + S * 0.01, s * track * 1.12]),
              [S * 0.056, S * 0.056, S * 0.05],
              ink(trim.base),
              { detail: detail === 0 ? 1 : 2 },
            );
          }
        }
        for (const t of [0.24, 0.76]) {
          const p = arc(t);
          timber(
            { size: [S * 0.085, track * 2.3, S * 0.036], seed: i + 5, bevel: 0.004, colours: trim, detail },
            along([p.x, p.y + S * 0.062, -track * 1.15], [p.x, p.y + S * 0.062, track * 1.15], [0, 1, 0]),
            into,
          );
        }
      }
      /* 脖子往前上方伸，头往前探 */
      const chest = vec(L * 0.66, Y + B * 0.3, 0),
        /* 小羊脖子短，头就在胸前 */
        poll = sheep ? vec(L * 1.08, Y + S * 0.34, 0) : vec(L * 1.04, Y + S * 0.62, 0),
        nose = sheep ? vec(L * 1.6, Y + S * 0.14, 0) : vec(L * 1.62, Y + S * 0.46, 0),
        skin = coat;
      limb(
        {
          path: [
            chest.clone().add(vec(-L * 0.16, -B * 0.4, 0)),
            chest
              .clone()
              .lerp(poll, 0.5)
              .add(vec(L * 0.03, 0, 0)),
            poll,
          ],
          radius: (t) => S * (0.155 - 0.05 * t) * (0.7 + 0.3 * fat),
          around: plain ? 5 : 10,
          rows: plain ? 2 : 7,
          lobe: (a) => 1 - 0.12 * Math.abs(Math.sin(a)),
          colours: coatWood,
          seed: i + 1,
        },
        into,
      );
      const face = nose.clone().sub(poll),
        q = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), face.clone().normalize());
      lump3(
        into,
        new T.Matrix4().compose(poll.clone().lerp(nose, 0.42), q, vec(1, 1, 1)),
        [S * 0.108, face.length() * 0.62, S * 0.1],
        skin,
        { ...o, fine: true, taper: 0.22 },
      );
      /* 口鼻那一截浅一点 */
      lump3(
        into,
        new T.Matrix4().compose(poll.clone().lerp(nose, 0.92), q, vec(1, 1, 1)),
        [S * 0.088, S * 0.092, S * 0.088],
        blend(skin, ink("#fff4e0"), 0.55),
        { detail },
      );
      for (const s of [1, -1]) {
        /* 耳朵 */
        const long = who === "donkey" ? 0.17 : 0.085;
        if (!plain || who === "donkey")
          lump3(
            into,
            place(
              [poll.x - S * 0.02, poll.y + S * (0.07 + long * 0.7), s * S * 0.062],
              0,
              1,
              s * (sheep ? 1.3 : 0.24),
              who === "donkey" ? 0.24 : 0.05,
            ),
            [S * 0.032, S * long, S * 0.022],
            sheep ? mane : blend(skin, mane, 0.25),
            { detail: detail === 0 ? 1 : 2 },
          );
        if (!plain) {
          /* 眼睛：一颗黑豆，带一点亮 */
          const e = poll.clone().lerp(nose, 0.36);
          lump3(
            into,
            place([e.x, e.y + S * 0.03, s * S * 0.094]),
            [S * 0.018, S * 0.021, S * 0.012],
            ink("#3d3036"),
            { detail: 1, stuff: "plaster" },
          );
        }
      }
      if (who === "unicorn") {
        /* 独角：细长的一只角，绕着两道纹 */
        const horn = new Solid(),
          gold = ink("#efc96e");
        round(
          {
            line: (t) => [S * 0.032 * (1 - t), S * 0.26 * t],
            around: plain ? 5 : 8,
            rows: plain ? 1 : 6,
            fat: (a, t) => 1 + 0.12 * Math.sin(a + t * 16),
            ink: (n) => blend(gold, ink("#fff3cf"), smooth(-0.2, 1, n.x + n.y) * 0.7),
            seed: 4,
          },
          horn,
        );
        into.add(horn, place([poll.x + S * 0.09, poll.y + S * 0.07, 0], 0, 1, 0, -0.5));
      }
      /* 鬃毛：顺着脖子背一溜圆团，额前一撮，后头一把尾巴 */
      if (!sheep) {
        const m = plain ? 3 : 6;
        for (let k = 0; k < m; k++) {
          const t = k / (m - 1),
            p = chest
              .clone()
              .add(vec(-L * 0.2, B * 0.42, 0))
              .lerp(poll.clone().add(vec(-S * 0.06, S * 0.075, 0)), t),
            z = k % 2 ? 1 : -1;
          lump3(
            into,
            place([p.x, p.y, z * S * 0.022], 0, 1, 0, -0.4),
            [S * 0.058, S * 0.072, S * 0.058],
            mane,
            { detail: detail === 0 ? 1 : 2, stuff: "plaster", seed: k },
          );
        }
        lump3(
          into,
          place([poll.x + S * 0.075, poll.y + S * 0.075, 0], 0, 1, 0, -1.0),
          [S * 0.045, S * 0.085, S * 0.05],
          mane,
          { detail: detail === 0 ? 1 : 2, stuff: "plaster" },
        );
      } else
        for (const [x, y, z, k] of [
          [0.0, 0.1, 0, 1.15],
          [0.075, 0.085, 0.045, 0.8],
          [0.075, 0.085, -0.045, 0.8],
          [-0.07, 0.03, 0.06, 1],
          [-0.07, 0.03, -0.06, 1],
        ])
          lump3(
            into,
            place([poll.x + S * x, poll.y + S * y, S * z]),
            [S * 0.08 * k, S * 0.07 * k, S * 0.08 * k],
            wool,
            { detail: detail === 0 ? 1 : 2, stuff: "plaster" },
          );
      const back = vec(-L * 0.94, Y + B * 0.3, 0);
      if (sheep)
        lump3(into, place([back.x - S * 0.02, back.y, 0]), [S * 0.065, S * 0.065, S * 0.065], wool, {
          detail: 1,
          stuff: "plaster",
        });
      else
        limb(
          {
            path: [
              back,
              back.clone().add(vec(-S * 0.13, S * 0.07, 0)),
              back.clone().add(vec(-S * 0.2, -S * 0.08, 0)),
              back.clone().add(vec(-S * 0.17, -S * 0.26, 0)),
            ],
            radius: (t) => S * (0.03 + 0.032 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.6 + t)),
            around: plain ? 4 : 7,
            rows: plain ? 3 : 10,
            colours: paintOf(str(v, "mane")),
            stuff: "plaster",
            cap: true,
          },
          into,
        );
      /* 把手：一根圆棍从脖子里穿过去 */
      const grip = chest.clone().lerp(poll, 0.62);
      limb(
        {
          path: [grip.clone().setZ(-S * 0.25), grip.clone().setZ(S * 0.25)],
          radius: () => S * 0.026,
          around: plain ? 4 : 7,
          rows: 1,
          colours: { base: "#c89a6c", light: "#e8c598", shade: "#96704f" },
          cap: true,
        },
        into,
      );
      if (!plain) {
        for (const s of [1, -1])
          lump3(
            into,
            place([grip.x, grip.y, s * S * 0.25]),
            [S * 0.038, S * 0.038, S * 0.03],
            ink(trim.base),
            { detail: 1 },
          );
        /* 笼头：鼻梁上一道、绕到把手的缰绳 */
        const strap = paintOf(str(v, "trim")),
          b = poll.clone().lerp(nose, 0.72),
          ring = Array.from({ length: 13 }, (_, k) => {
            const a = (k / 12) * Math.PI * 2;
            return b
              .clone()
              .add(
                vec(0, Math.cos(a) * S * 0.102, Math.sin(a) * S * 0.098).applyQuaternion(
                  new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), Math.atan2(face.y, face.x)),
                ),
              );
          });
        limb(
          { path: ring, radius: () => S * 0.013, around: 4, rows: 12, colours: strap, stuff: "plaster" },
          into,
        );
        for (const s of [1, -1])
          limb(
            {
              path: [
                b.clone().setZ(s * S * 0.1),
                b
                  .clone()
                  .lerp(grip, 0.5)
                  .add(vec(0, -S * 0.09, 0))
                  .setZ(s * S * 0.17),
                grip.clone().setZ(s * S * 0.19),
              ],
              radius: () => S * 0.011,
              around: 4,
              rows: 5,
              colours: strap,
              stuff: "plaster",
            },
            into,
          );
      }
      /* 背上 */
      const seat = sheep && str(v, "seat") === "saddle" ? "cushion" : str(v, "seat"),
        top = Y + B * 0.92;
      if (seat === "saddle") {
        /* 鞍：顺着背弯下来的一片，前后各翘起一道 */
        const m = plain ? 5 : 12,
          c = ink(trim.base),
          light = ink(trim.light),
          rows = [-0.5, -0.4, 0, 0.4, 0.5].map((x) => {
            const up = Math.abs(x) > 0.45 ? 0.05 : Math.abs(x) > 0.35 ? 0.028 : 0.012;
            return Array.from({ length: m + 1 }, (_, k) => {
              const a = -1.18 + (2.36 * k) / m,
                R = B * 1.0 + S * up * Math.cos(a) ** 2,
                e = Math.sqrt(Math.max(0, 1 - ((x * L * 0.9) / L) ** 2)) ** 0.82,
                n = vec(x * 0.5, Math.cos(a), Math.sin(a)).normalize();
              return into.put(
                {
                  p: [
                    x * L * 0.94 - L * 0.06,
                    Y + Math.cos(a) * (R * e + S * 0.012),
                    Math.sin(a) * (R * 0.94 * e + S * 0.012),
                  ],
                  n: [n.x, n.y, n.z],
                  ink:
                    Math.abs(x) > 0.45 || k === 0 || k === m
                      ? ink("#f6e6c4")
                      : blend(c, light, smooth(0.3, 1, n.y) * 0.6),
                  skin: [x, a],
                },
                "plaster",
                5,
              );
            });
          });
        for (let a = 0; a + 1 < rows.length; a++)
          for (let k = 0; k < m; k++)
            into.quad(rows[a][k], rows[a][k + 1], rows[a + 1][k + 1], rows[a + 1][k]);
      } else if (seat === "cushion")
        cushion(into, place([-L * 0.08, top - S * (sheep ? -0.04 : 0.03), 0], 0.06), {
          w: L * 1.0,
          d: B * 1.75,
          h: S * 0.15,
          colour: trim.base,
          stripe: "#fbefda",
          detail,
          seed: i,
        });
    }),
  lay(site, v) {
    const r = dice(site.seed * 89 + 3),
      S = num(v, "size"),
      B = S * 0.2 * num(v, "plump");
    return stand(site, 0.4, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0], r.of(-0.2, 0.2)), lie: true, tint: r.of(0.97, 1.03) },
      ],
      feet: [{ x: 0, z: 0, rx: S * 0.62, rz: B * 1.3, bare: 0.07, dark: 0.45 }],
      blocks: [-0.3, 0.05, 0.4].map((t) => ({
        t: "post" as const,
        x: t * S,
        z: 0,
        r: B * 1.1,
        top: S * (t > 0.3 ? 1.35 : 1.05),
      })),
    });
  },
};

export default rooted(rockingHorse, { box: (v) => [num(v, "size") * 0.72, num(v, "size") * 0.24] });
