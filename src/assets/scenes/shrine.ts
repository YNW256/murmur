import { rooted } from "../props/rooted";
import type * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { carve, chisel, STONE, stoneLook, type Cut } from "../../engine/kit/stone";
import { num, on, str, type Asset } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { band, flat, vec, type XY } from "../houses/slab";
import { block, stoneInk } from "../houses/wall";
import { GLOWS, lampKnobs, lampOf, paper, paperPane } from "../props/lanterns";
import { turn } from "../props/turn";
import { berry } from "./crops";
import { limb, plank } from "../../engine/kit/limb";
import { may, tones } from "../fences/dress";
import { torii } from "../fences/torii";
import { looks as every, pole as beamOf, potted, stand, wraps } from "./common";
import { climb, onBox, onRock, onRoof } from "./mossing";

/* 小神龛、石碑 */

const LOOKS = 3,
  looks = (id: string, v: Parameters<typeof every>[1], build: Parameters<typeof every>[2]) =>
    every(id, v, build, LOOKS);

/* ---------- 小神龛 ---------- */
export const shrine: Asset = {
  id: "shrine",
  name: "小神龛",
  group: "lamp",
  place: "point",
  span: 0.4,
  knobs: [
    may(metres("tall", "多高", 0.36, 1.3, 0.66, 0.02), [0.56, 0.84]),
    may(metres("wide", "多宽", 0.24, 0.8, 0.4, 0.01), [0.34, 0.48]),
    {
      t: "sel",
      key: "lid",
      name: "屋顶样式",
      at: "stone",
      options: [
        ["stone", "石头四面坡"],
        ["gable", "木头人字顶"],
        ["straw", "茅草顶"],
      ],
      roam: ["stone", "straw", "gable", "stone", "gable"],
    },
    {
      t: "num",
      key: "roof",
      name: "屋顶多宽",
      min: 0.9,
      max: 1.7,
      step: 0.02,
      at: 1.3,
      u: "倍",
      d: 2,
      roam: [1.16, 1.44],
    },
    {
      t: "num",
      key: "steep",
      name: "屋顶多高",
      min: 0.15,
      max: 0.6,
      step: 0.01,
      at: 0.34,
      d: 2,
      roam: [0.26, 0.46],
    },
    {
      t: "sel",
      key: "front",
      name: "门前",
      at: "none",
      options: [
        ["none", "空着"],
        ["rope", "挂着草绳"],
        ["gate", "立着小鸟居"],
      ],
      roam: ["none", "rope", "gate"],
    },
    may(count("steps", "几级台阶", 0, 4, 2), [0.6, 3.4]),
    { t: "num", key: "moss", name: "苔藓", min: 0, max: 2, step: 0.05, at: 1, u: "倍", d: 2, roam: [0, 1.8] },
    { t: "tog", key: "gift", name: "摆着供品", at: true, roam: 0.72 },
    ...lampKnobs(0.45, 1.2, GLOWS),
    may(colour("stone", "石头", STONE.base), [STONE.base, STONE.base, "#cbb999", "#a9aeb0", "#a0978f"]),
  ],
  staging: { as: ["hero", "near", "mid"], mood: ["east", "valley", "wild", "garden"], wide: 0.45 },
  pieces: (v) =>
    looks("shrine", { ...v, power: 0, reach: 0 }, (l, i, detail) => {
      const top = str(v, "lid"),
        bloom = ["#f3a9a0", "#f6d489", "#f7efe0", "#c2a8dc"][(i + Math.round(num(v, "tall") * 50)) % 4];
      const into = l.solid,
        r = dice(i * 71 + 43),
        plain = detail === 2,
        H = num(v, "tall"),
        W = num(v, "wide"),
        stone = stoneInk(str(v, "stone")),
        bevel = 0,
        o = { detail, bevel },
        R = (W / 2) * num(v, "roof") * 1.4142,
        /* 从下往上：石座、台面、四根柱子围着的小屋、屋顶、顶上一颗石头 */
        base = H * 0.3,
        lid = Math.min(H * 0.34, R * num(v, "steep") + 0.03),
        eave = H - lid - H * 0.09,
        room = eave - base;
      block(into, place([0, base * 0.46 - 0.03, 0]), [W, base * 0.92 + 0.06, W * 0.94], stone, i * 5 + 1, o);
      block(
        into,
        place([0, base * 0.95, 0.004], r.of(-0.02, 0.02)),
        [W * 1.1, base * 0.17, W * 1.04],
        stone,
        i * 5 + 2,
        o,
      );
      const q = W * 0.38,
        t = W * 0.2;
      for (const x of [1, -1])
        for (const z of [1, -1])
          block(
            into,
            place([x * q, base + room / 2, z * q * 0.94], r.of(-0.05, 0.05)),
            [t, room + 0.012, t],
            stone,
            i * 9 + x + z * 2 + 8,
            o,
          );
      /* 三面石墙，正面敞着 */
      block(into, place([0, base + room / 2, -q * 0.94]), [q * 2, room, t * 0.5], stone, i + 30, o);
      for (const x of [1, -1])
        block(into, place([x * q, base + room / 2, 0]), [t * 0.5, room, q * 1.8], stone, i + 32 + x, o);
      block(into, place([0, eave - room * 0.07, q * 0.94]), [q * 2, room * 0.18, t * 0.8], stone, i + 36, o);
      /* 屋顶：四面坡的厚石帽，四角微微翘 */
      const look = stoneLook(stone, H * 1.1, plain ? 0 : bevel, i + 5);
      let roof: ReturnType<typeof turn> = [];
      if (top === "gable") {
        /* 人字顶：前坡长、后坡短，一排排厚木板搭下来，脊上压一根圆木 */
        const wood = tones("#a4745c", "#c99b7c"),
          ridge = eave + lid * 0.96,
          wide = W * num(v, "roof") * 0.98;
        for (const [q, reach, n] of [
          [1, W * 0.5 * num(v, "roof") * 1.22, 4],
          [-1, W * 0.5 * num(v, "roof") * 0.98, 3],
        ] as const) {
          const drop = ridge - eave + 0.012,
            a = Math.atan2(drop, reach),
            long = Math.hypot(drop, reach);
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n;
            into.add(
              plank({
                size: [wide * r.of(0.985, 1.015), 0.022, (long / n) * 1.24],
                bevel: 0.005,
                wonky: 0.05,
                seed: i * 11 + k + q * 5 + 40,
                colours: wood,
                plain,
              }),
              place([r.of(-0.005, 0.005), ridge - drop * t + 0.012, q * reach * t], 0, 1, q * (a - 0.07)),
            );
          }
        }
        /* 两头山墙上补一块三角的板，不透光 */
        for (const s of [-1, 1]) {
          const z0 = W * 0.44,
            face = blend(ink(wood.base), ink(wood.shade), 0.35),
            put = (y: number, z: number) =>
              into.put({ p: [s * W * 0.43, y, z], n: [s, 0, 0], ink: face, skin: [z, y] }, "wood", 7),
            q = [put(eave - 0.005, z0), put(eave - 0.005, -z0), put(ridge - 0.02, 0)];
          if (s > 0) into.tri(q[0], q[1], q[2]);
          else into.tri(q[0], q[2], q[1]);
        }
        const pole = (a: T.Vector3, b: T.Vector3, fat: number, seed: number) =>
          beamOf(into, a, b, { from: fat, colours: wood, seed, detail, sides: 7, ends: "both" });
        pole(vec(-wide * 0.54, ridge + 0.02, 0), vec(wide * 0.54, ridge + 0.02, 0), 0.02, i + 60);
        /* 脊上三段短木：千木、坚鱼木那样 */
        if (!plain)
          for (const x of [-0.3, 0, 0.3])
            pole(
              vec(x * wide, ridge + 0.05, -0.05),
              vec(x * wide, ridge + 0.05, 0.05),
              0.0135,
              i + 64 + x * 10,
            );
      } else if (top === "straw") {
        /* 茅草顶：厚厚一顶，檐口齐齐剪平，圆圆地收上去 */
        const straw = ink("#d9b97c"),
          pale = ink("#f0d9a2"),
          deep = ink("#a98a62"),
          k = lid * 1.28;
        roof = turn(
          {
            steps: [
              { r: W * 0.46, y: eave + 0.004 },
              { r: R * 0.9, y: eave - k * 0.07 },
              { r: R * 0.98, y: eave + k * 0.12 },
              { r: R * 0.78, y: eave + k * 0.48, edge: 0 },
              { r: R * 0.44, y: eave + k * 0.84, edge: 0 },
              { r: R * 0.15, y: eave + k, edge: 0 },
              { r: 0.001, y: eave + k * 1.02, edge: 0 },
            ],
            sides: plain ? 8 : 16,
            rib: 0,
            spin: Math.PI / 4,
            wobble: 0.014,
            bend: (p, _k, j) => {
              /* 方里带圆 */
              const f = plain ? (j % 2 ? 0.82 : 0.95) : [0.96, 0.89, 0.81, 0.89][j % 4];
              p.x *= f;
              p.z *= f;
            },
            face: (n, p, luck) =>
              blend(
                blend(straw, pale, smooth(0.1, 0.9, n.y) * 0.6 + luck * 0.25),
                deep,
                n.y < -0.2 ? 0.75 : smooth(eave + k * 0.2, eave - k * 0.05, p.y) * 0.3,
              ),
            edge: (n) => blend(pale, straw, n.y < 0.1 ? 0.2 : 0.6),
            open: (p) => (p.y < eave + 0.006 ? 0.65 : 1),
            stuff: "wood",
            round: 0.55,
            seed: i * 3 + 1,
            detail,
          },
          into,
        );
        if (!plain)
          wraps(into, {
            m: place([0, eave + k * 0.9, 0]),
            r: R * 0.25,
            thick: 0.02,
            count: 1,
            seed: i + 3,
            detail,
          });
      } else
        roof = turn(
          {
            steps: [
              { r: W * 0.5, y: eave - 0.004 },
              { r: R * 0.95, y: eave + lid * 0.02 },
              { r: R, y: eave + lid * 0.24 },
              { r: R * 0.55, y: eave + lid * 0.58, edge: 0, rib: plain ? 0 : 0.006 },
              { r: R * 0.24, y: eave + lid },
              { r: 0.001, y: eave + lid * 1.01, edge: 0, rib: 0 },
            ],
            sides: 8,
            rib: 0.006,
            spin: Math.PI / 4,
            wobble: 0.012,
            bend: (p, k, j) => {
              /* 八个角里，单数的是每边正中：收到边上，角才是方的；角上再往上提一点 */
              if (j % 2) {
                p.x *= 0.71;
                p.z *= 0.71;
              } else if (k === 1 || k === 2) p.y += lid * 0.1;
            },
            face: (n, p, luck) => look.face(n, p, luck).multiplyScalar(n.y < -0.4 ? 0.8 : 1),
            edge: look.edge!,
            ribInk: (j, c) => (j % 2 ? blend(c, ink(stone.base), 0.75) : c),
            open: (p) => (p.y < eave + 0.004 ? 0.6 : 1),
            stuff: "stone",
            round: 0.1,
            seed: i * 3 + 1,
            detail,
          },
          into,
        );
      /* 顶上一颗石头 */
      const k = H * 0.085;
      if (top === "stone")
        turn(
          {
            steps: [
              { r: k * 0.72, y: H - k * 1.5 },
              { r: k * 0.75, y: H - k * 1.2 },
              { r: k * 1.05, y: H - k * 0.75 },
              { r: k * 0.95, y: H - k * 0.2 },
              { r: k * 0.45, y: H + k * 0.1 },
              { r: 0.001, y: H + k * 0.14, rib: 0, edge: 0 },
            ],
            sides: 7,
            rib: 0.004,
            wobble: 0.03,
            face: look.face,
            edge: look.edge!,
            stuff: "stone",
            round: 0.2,
            seed: i + 9,
            detail,
          },
          into,
        );
      /* 里面的光：一扇木框纸窗 */
      const c = paper(v),
        h0 = base + base * 0.085,
        h1 = eave - room * 0.13,
        w = q - t * 0.42,
        z = q * 0.94 - t * 0.55;
      paperPane(
        into,
        [vec(-w, h0, z), vec(w, h0, z), vec(w, h1, z), vec(-w, h1, z)],
        { heart: vec(0, (h0 + h1) / 2, z - w * 0.5), size: Math.min(w, (h1 - h0) / 2), seed: i + 1 },
        c,
      );
      const wood = {
        stuff: "wood" as const,
        face: ink("#b98462"),
        edge: ink("#e6bd8f"),
        side: ink("#8a604c"),
      };
      if (!plain) {
        for (const x of [-w, 0, w])
          band(
            into,
            flat([0, 0, z], 0),
            [
              [x, h0],
              [x, h1],
            ],
            { ...wood, wide: x ? 0.02 : 0.013, thick: 0.013, bevel: 0.003, seed: i + 3 },
          );
        band(
          into,
          flat([0, 0, z], 0),
          [
            [-w, h0 + 0.008],
            [w, h0 + 0.008],
          ],
          { ...wood, wide: 0.02, thick: 0.016, bevel: 0.003, seed: i + 6 },
        );
      }
      const front = str(v, "front");
      if (front === "rope" && !plain) {
        /* 草绳：中间粗两头细，垂着三片白纸 */
        const y = eave - room * 0.1,
          zz = q * 0.94 + t * 0.62,
          line = Array.from({ length: 7 }, (_, e) => {
            const u = e / 6 - 0.5;
            return vec(u * W * 0.98, y - 0.05 * (1 - (2 * u) ** 2), zz);
          });
        limb(
          {
            path: line,
            radius: (e) => 0.008 + 0.011 * Math.sin(Math.PI * e),
            around: 7,
            rows: 14,
            lobe: (a, e) => 1 + 0.16 * Math.cos(2 * a + e * 34),
            colours: { base: "#dfc08a", light: "#f3deae", shade: "#a98a5c" },
            stuff: "plaster",
          },
          into,
        );
        for (const u of [-0.27, 0, 0.27]) {
          /* 折成闪电样的白纸条 */
          const x = u * W * 0.98,
            y1 = y - 0.05 * (1 - (2 * u) ** 2) - 0.012,
            w = 0.017;
          for (const [e, dx] of [0, 0.012, 0].entries())
            for (const s of [1, -1]) {
              const put = (a: number, b: number) =>
                  into.put(
                    {
                      p: [x + dx + a * w * 0.5, y1 - (e + b) * 0.021, zz + 0.012 + s * 0.0006 + e * 0.003],
                      n: [0, 0.1, s],
                      ink: ink("#fbf6ea"),
                      skin: [a, b],
                    },
                    "plaster",
                    3,
                  ),
                f = [put(-1, 1), put(1, 1), put(1, 0), put(-1, 0)];
              if (s > 0) into.quad(f[0], f[1], f[2], f[3]);
              else into.quad(f[3], f[2], f[1], f[0]);
            }
        }
      }
      if (front === "gate") {
        /* 小鸟居：两根红柱子，上头两道横木，立在台阶前头 */
        const red = tones("#cf6f58", "#e79a80"),
          far = W * 0.52 + 0.1 * num(v, "steps") + 0.07,
          high = H * 0.86,
          half = W * 0.5,
          fat = 0.019 + H * 0.008;
        torii(into, place([0, 0, far]), { half, high, fat, colours: red, seed: i * 7 + 3, detail });
      }
      /* 台阶 */
      const n = num(v, "steps");
      for (let s = 0; s < n; s++) {
        const tall = (base * 0.82 * (n - s)) / (n + 0.35);
        block(
          into,
          place([r.of(-0.006, 0.006), tall / 2 - 0.025, W * 0.47 + 0.075 * (s + 0.5)], r.of(-0.02, 0.02)),
          [W * 0.62, tall + 0.05, 0.095],
          stone,
          i * 7 + s + 50,
          o,
        );
      }
      /* 供品：一小盆花、两颗果子 */
      if (on(v, "gift") && !plain) {
        const x = (i % 2 ? 1 : -1) * W * 0.62,
          z2 = W * 0.6;
        potted(l, vec(x, 0, z2), 0.95, bloom, i * 5 + 1, detail);
        for (const s of [0, 1])
          berry(into, {
            /* 供在窗前的台面上，两根柱子中间 */
            at: [
              Math.sign(-x) * W * 0.12 + s * 0.041,
              base + base * 0.09 + 0.018,
              W * 0.45 + (s ? 0.006 : -0.008),
            ],
            r: 0.022,
            colour: s ? "#f0a850" : "#e8804f",
            seed: i + s,
            detail,
          });
      }
      /* 苔：屋顶上一大片，石座边上一小片 */
      const green = num(v, "moss");
      if (green > 0.05) {
        /* 屋顶：长在坡上，下沿刚好收在檐口里面 */
        const s = i % 2 ? 1 : -1;
        const tall = Math.min(R * 0.34, 0.075 * green);
        if (top === "stone")
          climb(into, {
            on: onRoof(roof.slice(1, 5), 0, 0),
            at: [s * W * r.of(0.16, 0.3), lid * 0.24 + tall * 0.72],
            wide: Math.min(W * 0.27, 0.085 * green),
            high: tall,
            seed: i + 2,
            detail,
          });
        climb(into, {
          on: onBox(W / 2 + 0.002, W * 0.47 + 0.002),
          at: [s * W * 0.52, 0],
          wide: Math.min(W * 0.3, 0.09 * green),
          high: Math.min(base * 0.4, 0.07 * green),
          seed: i + 12,
          detail,
        });
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 47 + 41),
      W = num(v, "wide"),
      H = num(v, "tall"),
      n = num(v, "steps");
    return stand(site, 0.4, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, r.of(-0.015, 0.015), r.of(-0.02, 0.02)),
          lie: true,
          tint: r.of(0.96, 1.04),
        },
      ],
      feet: [
        { x: 0, z: 0, rx: W * 0.56, rz: W * 0.53, bare: 0.1, dark: 0.55 },
        { x: 0, z: W * 0.47 + 0.04 * n, rx: W * 0.36, rz: 0.05 + 0.04 * n, bare: 0.1, dark: 0.4 },
        ...(on(v, "gift")
          ? [-1, 1].map((s) => ({
              x: s * W * 0.62,
              z: W * 0.6,
              rx: 0.045,
              rz: 0.045,
              bare: 0.08,
              dark: 0.35,
            }))
          : []),
        ...(str(v, "front") === "gate"
          ? [-1, 1].map((s) => ({
              x: s * W * 0.5,
              z: W * 0.52 + 0.1 * n + 0.07,
              rx: 0.03,
              rz: 0.03,
              bare: 0.08,
              dark: 0.4,
            }))
          : []),
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: W * 0.6, top: H }],
      lamps: [lampOf(v, 0, H * 0.46, W * 0.5, 1)],
    });
  },
};

/* ---------- 石碑 ---------- */
/** 刻在石头上的纹：一圈圈、螺旋、太阳。都是线，坐标是占半宽的几成 */
const CARVED: Record<string, () => { line: XY[]; closed?: boolean }[]> = {
  rings: () => [
    ...[0.52, 0.24].map((k) => ({ line: circle(0, 0.36, k), closed: true })),
    { line: circle(0, -0.5, 0.13), closed: true },
    { line: circle(0, -0.94, 0.13), closed: true },
  ],
  spiral: () => [
    {
      line: Array.from({ length: 40 }, (_, i): XY => {
        const t = i / 39,
          a = t * 2.6 * Math.PI * 2,
          k = 0.06 + 0.56 * t;
        return [Math.cos(a) * k, 0.24 + Math.sin(a) * k];
      }),
    },
    {
      line: [
        [-0.4, -0.72],
        [-0.14, -0.6],
        [0.14, -0.78],
        [0.42, -0.66],
      ],
    },
    {
      line: [
        [-0.4, -0.98],
        [-0.14, -0.86],
        [0.14, -1.04],
        [0.42, -0.92],
      ],
    },
  ],
  sun: () => [
    { line: circle(0, 0.28, 0.27), closed: true },
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + 0.39,
        at = (k: number): XY => [Math.cos(a) * k, 0.28 + Math.sin(a) * k];
      return { line: [at(0.42), at(0.64)] };
    }),
    {
      line: [
        [-0.36, -0.74],
        [0.36, -0.74],
      ],
    },
    {
      line: [
        [-0.22, -0.98],
        [0.22, -0.98],
      ],
    },
  ],
  moon: () => [
    {
      /* 一弯月牙：外面一道大弧，里面一道小弧收回来 */
      line: [
        ...Array.from({ length: 15 }, (_, i): XY => {
          const a = 0.9 + (i / 14) * 4.5;
          return [-0.06 + Math.cos(a) * 0.5, 0.3 + Math.sin(a) * 0.5];
        }),
        ...Array.from({ length: 9 }, (_, i): XY => {
          const a = 5.0 - (i / 8) * 3.7;
          return [0.16 + Math.cos(a) * 0.36, 0.3 + Math.sin(a) * 0.36];
        }),
      ],
      closed: true,
    },
    ...[
      [0.34, 0.36, 0.1],
      [-0.34, -0.62, 0.11],
      [0.24, -0.82, 0.13],
    ].map(([x, y, k]) => ({
      line: Array.from({ length: 8 }, (_, i): XY => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 2,
          q = i % 2 ? k * 0.42 : k * 1.25;
        return [x + Math.cos(a) * q, y + Math.sin(a) * q];
      }),
      closed: true,
    })),
  ],
  wave: () =>
    [0.62, 0.3, -0.02, -0.5, -0.82].map((y, k) => ({
      line: Array.from({ length: 13 }, (_, i): XY => {
        const x = (i / 12 - 0.5) * (k > 2 ? 1 : 1.24);
        return [x, y + Math.sin(i * 1.05 + k * 1.6) * 0.09];
      }),
    })),
  none: () => [],
};
const circle = (x: number, y: number, k: number): XY[] =>
  Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  });
export const stele: Asset = {
  id: "stele",
  name: "石碑",
  group: "yard",
  place: "point",
  span: 0.35,
  knobs: [
    may(metres("tall", "多高", 0.3, 1.5, 0.68, 0.02), [0.5, 0.94]),
    may(metres("wide", "多宽", 0.2, 0.9, 0.44, 0.01), [0.32, 0.56]),
    may(metres("thick", "多厚", 0.08, 0.4, 0.17, 0.01), [0.13, 0.23]),
    { t: "num", key: "round", name: "顶多圆", min: 0, max: 1, step: 0.05, at: 0.75, d: 2, roam: [0.05, 1] },
    may(count("cuts", "几个大面", 4, 30, 14), [8, 22]),
    {
      t: "sel",
      key: "mark",
      name: "刻着什么",
      at: "rings",
      options: [
        ["rings", "圆圈"],
        ["spiral", "螺旋"],
        ["sun", "太阳"],
        ["moon", "月亮和星"],
        ["wave", "水波"],
        ["none", "没有"],
      ],
      roam: ["rings", "spiral", "sun", "moon", "wave"],
    },
    { t: "tog", key: "lit", name: "刻纹夜里发光", at: true },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.1, 1] },
    {
      t: "num",
      key: "moss",
      name: "苔藓",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.1, 1.9],
    },
    may(colour("stone", "石头", STONE.base), [STONE.base, STONE.base, "#cbb999", "#a9aeb0", "#a0978f"]),
    may(colour("glow", "刻纹的光", "#8fd8c8"), ["#8fd8c8", "#8fd8c8", "#9fc0ee", "#f3d08a"]),
  ],
  staging: { as: ["hero", "near", "far"], mood: ["ruin", "wild", "valley"], wide: 0.3, most: 2 },
  pieces: (v) =>
    looks("stele", { ...v, lean: 0 }, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 91 + 57),
        plain = detail === 2,
        H = num(v, "tall"),
        W = num(v, "wide") / 2,
        D = num(v, "thick") / 2,
        stone = stoneInk(str(v, "stone")),
        sink = 0.07,
        mid = (H - sink) / 2,
        half = (H + sink) / 2,
        curve = num(v, "round"),
        cuts: Cut[] = [],
        /* 顶：一刀一刀削成圆头 */
        bits = plain ? 4 : 7,
        rise = W * (0.2 + 0.8 * curve),
        cy = half - rise;
      for (let k = 0; k < bits; k++) {
        const a = ((k + 0.5) / bits) * Math.PI,
          n = vec(Math.cos(a) * (0.9 + 0.1 * r()), Math.sin(a), (r() - 0.5) * 0.12).normalize(),
          /* 椭圆在这个方向上的支撑线 */
          d = cy * n.y + Math.hypot(W * n.x, rise * n.y) * r.of(0.955, 1);
        cuts.push({ n, d });
      }
      /* 前后左右再随手削几刀，敲掉棱角 */
      const n = plain ? 4 : num(v, "cuts");
      for (let k = 0; k < n; k++) {
        const a = k * 2.399963 + r() * 0.6,
          y = r.of(-0.5, 0.75),
          nn = vec(Math.cos(a), y * 0.5, Math.sin(a) * 0.9).normalize();
        /* 正面留一块平的给刻纹 */
        if (nn.z > 0.86) continue;
        const far = Math.abs(nn.x) * W + Math.abs(nn.z) * D + Math.abs(nn.y) * half * 0.55;
        cuts.push({ n: nn, d: far * r.of(0.84, 0.94) });
      }
      /* 正面的四条边各敲掉一长条，宽窄不一：石头才有厚度，不像一块板 */
      if (!plain)
        for (let k = 0; k < 5; k++) {
          const s = k % 2 ? 1 : -1,
            nn = vec(s * r.of(0.55, 0.9), k > 2 ? r.of(0.35, 0.7) : r.of(-0.12, 0.12), 0.72).normalize();
          cuts.push({
            n: nn,
            d:
              (Math.abs(nn.x) * W + nn.z * D + Math.abs(nn.y) * half * (k > 2 ? 0.86 : 0.2)) * r.of(0.8, 0.9),
          });
        }
      for (const s of [1, -1])
        cuts.push({ n: vec(s, 0.06, r.of(-0.05, 0.05)).normalize(), d: W * r.of(0.95, 1) });
      const look = stoneLook(stone, H, 0, i + 3),
        rock = carve([W, half, D], cuts);
      into.add(
        chisel(rock, {
          ...look,
          hideBelow: undefined,
          open: (p) => 0.6 + 0.4 * smooth(-half + sink, -half + sink + 0.14, p.y),
        }),
        place([0, mid, 0]),
      );
      /* 刻纹：一道深槽，下沿一线亮 */
      const lit = on(v, "lit"),
        deep = lit
          ? blend(ink(str(v, "glow")), ink(stone.shade), 0.55)
          : blend(ink(stone.shade), ink("#5a525e"), 0.5),
        pale = ink(stone.edge),
        centre = mid + H * 0.12,
        k = Math.min(W * 0.92, H * 0.3),
        wrap = flat([0, centre, D], 0);
      for (const [m, g] of CARVED[str(v, "mark")]().entries()) {
        const line = g.line.map(([x, y]): XY => [x * k, y * k]),
          wide = k * 0.105;
        if (!plain)
          band(
            into,
            wrap,
            line.map(([x, y]): XY => [x + wide * 0.16, y - wide * 0.2]),
            {
              stuff: "stone",
              face: pale,
              wide: wide * 1.25,
              thick: 0.0016,
              from: -0.0005,
              bevel: 0,
              closed: g.closed,
            },
          );
        const mark = new Solid();
        band(mark, wrap, line, {
          stuff: lit ? "glow" : "stone",
          face: deep,
          wide,
          thick: 0.003,
          from: -0.0005,
          bevel: 0,
          closed: g.closed,
          seed: m,
        });
        /* 发光的刻纹亮自己的颜色，不是灯火那种黄 */
        if (lit) for (let q = 1; q < mark.look.length; q += 3) mark.look[q] = 1.02;
        into.add(mark);
      }
      const green = num(v, "moss");
      if (green > 0.05) {
        const s = i % 2 ? 1 : -1,
          on = onRock(rock, W, D, mid);
        climb(into, {
          on,
          at: [s * W * 0.62, 0],
          wide: 0.15 * green,
          high: 0.125 * green,
          seed: i + 5,
          detail,
        });
        if (!plain)
          climb(into, {
            on,
            at: [-s * W * 0.8, 0],
            wide: 0.075 * green,
            high: 0.075 * green,
            seed: i + 8,
            detail,
          });
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 83 + 45),
      W = num(v, "wide") / 2,
      D = num(v, "thick") / 2,
      tilt = num(v, "lean") * 0.13,
      side = site.seed % 2 ? 1 : -1,
      H = num(v, "tall"),
      lit = on(v, "lit") && str(v, "mark") !== "none";
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], 0, 1, -r.of(0.2, 1) * tilt, side * r.of(0.3, 1) * tilt),
          tint: r.of(0.96, 1.05),
        },
      ],
      feet: [{ x: 0, z: 0, rx: W * 0.98, rz: Math.max(0.06, D), bare: 0.09, dark: 0.55 }],
      blocks: [-0.55, 0, 0.55].map((t) => ({
        t: "post" as const,
        x: t * W,
        z: 0,
        r: D * 1.05 + 0.02,
        top: H * 0.95,
      })),
      lamps: lit ? [{ x: 0, y: H * 0.55, z: D + 0.12, r: 0.5, colour: str(v, "glow"), power: 0.3 }] : [],
    });
  },
};

export default [rooted(shrine), rooted(stele)];
