import * as T from "three";
import { blend, dice, ink, place, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { sew } from "../../engine/kit/pane";
import { num, str, type Detail, type Values } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { timber, vec } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { drape, flutter } from "./cloth";
import { cord, pole, wraps } from "./common";
import { besideFoot, heavy, prop } from "./prop";
import { bird, body, choice, coil, FISH, fish, hamper, lifebuoy, pail, roam, suit, woods } from "./trinkets";

/* 海边、河边干活用的三样：晾鱼架、渔网架、救生员高椅 */

/** 一颗漂子：木头的、玻璃的，拴在网边上 */
const buoy = (into: Solid, at: T.Vector3, r: number, colour_: string, detail: Detail, band = "#fff3e2") => {
  const c = ink(colour_),
    b = ink(band);
  body(into, place([at.x, at.y, at.z], 0, 1, 0, Math.PI / 2), {
    long: r * 2.5,
    rows: detail === 2 ? 3 : 7,
    around: detail === 2 ? 5 : 8,
    line: (t) => [r * Math.sin(Math.PI * t) ** 0.55, r * Math.sin(Math.PI * t) ** 0.55, 0],
    ink: (n, t) => blend(t > 0.38 && t < 0.62 ? b : c, ink("#fffaf0"), smooth(0.2, 1, n.y) * 0.3),
  });
};

/* ---------- 晾鱼架 ---------- */
const gull = { coat: "#c9ced6", chest: "#fffaf0", beak: "#efb04e" };
/** 第几道横杆在哪：离地多高、前后多少 */
const barAt = (v: Values, k: number) => {
  const n = num(v, "tiers"),
    H = num(v, "tall");
  return str(v, "frame") === "tent"
    ? vec(
        0,
        H * (0.94 - (k * 0.62) / Math.max(1, n)),
        (k ? (k % 2 ? 1 : -1) : 0) * (0.1 + 0.11 * Math.ceil(k / 2)),
      )
    : vec(0, H * (0.93 - k * 0.36), (k - (n - 1) / 2) * 0.0 + k * 0.1);
};
const rack = prop({
  id: "fish-rack",
  name: "晾鱼架",
  span: 0.65,
  habit: heavy(0.4, 3.6, 0.2),
  staging: { as: ["near"], mood: ["coast", "valley", "village"], wide: 0.7 },
  knobs: [
    choice(
      "frame",
      "架子",
      "tent",
      [
        ["tent", "两头交叉的木杆"],
        ["gate", "两根立柱"],
      ],
      ["tent", "gate"],
    ),
    choice(
      "what",
      "晾着",
      "fish",
      [
        ["fish", "一排鱼"],
        ["mix", "鱼和鱿鱼"],
        ["weed", "鱼和海带"],
      ],
      ["fish", "mix", "weed", "mix", "weed", "fish"],
    ),
    roam(metres("wide", "多宽", 0.6, 2, 1.1, 0.05), [0.95, 1.35]),
    roam(metres("tall", "多高", 0.5, 1.4, 0.82, 0.02), [0.74, 0.96]),
    roam(count("tiers", "几道横杆", 1, 3, 1), [1, 2.6]),
    roam(count("many", "一道挂几条", 2, 10, 5), [4, 7]),
    roam(
      { t: "num", key: "size", name: "鱼多大", min: 0.6, max: 1.6, step: 0.05, at: 1, u: "倍", d: 2 },
      [0.85, 1.25],
    ),
    choice(
      "beside",
      "旁边",
      "none",
      [
        ["none", "没有"],
        ["basket", "一筐鱼"],
        ["gull", "停着海鸥"],
      ],
      ["basket", "gull", "none"],
    ),
    roam(colour("fishInk", "鱼", FISH[0]), [FISH[0], FISH[1], FISH[2], FISH[3]]),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 3, 0)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      W = num(v, "wide") / 2,
      H = num(v, "tall"),
      wood = woodInk(str(v, "wood")),
      n = num(v, "tiers");
    if (str(v, "frame") === "tent") {
      for (const s of [1, -1]) {
        for (const z of [1, -1])
          pole(into, vec(s * (W + 0.03), -0.09, z * H * 0.36), vec(s * (W - 0.02), H * 1.12, -z * H * 0.07), {
            from: 0.031,
            to: 0.024,
            colours: wood,
            seed: i * 5 + s + z * 2,
            detail,
            sides: 7,
          });
        wraps(into, {
          m: place([s * W, H * 0.945, 0], 0, 1, 0, 0),
          r: 0.034,
          thick: 0.02,
          count: 3,
          seed: i + s,
          detail,
        });
        if (n > 1)
          pole(into, vec(s * (W - 0.03), H * 0.4, -H * 0.24), vec(s * (W - 0.03), H * 0.41, H * 0.24), {
            from: 0.018,
            colours: wood,
            seed: i + s + 9,
            detail,
            sides: 6,
            ends: "both",
          });
      }
    } else
      for (const s of [1, -1]) {
        pole(into, vec(s * W, -0.1, 0), vec(s * (W - 0.01), H * 1.08, 0), {
          from: 0.036,
          to: 0.03,
          colours: wood,
          seed: i * 5 + s,
          detail,
          sides: 8,
        });
        for (const z of [1, -1])
          pole(into, vec(s * W, -0.08, z * 0.21), vec(s * W, H * 0.4, z * 0.02), {
            from: 0.022,
            colours: wood,
            seed: i * 5 + s + z + 7,
            detail,
            sides: 6,
          });
        if (n > 1)
          pole(into, vec(s * (W - 0.005), H * 0.56, -0.05), vec(s * (W - 0.005), H * 0.57, 0.16), {
            from: 0.018,
            colours: wood,
            seed: i + s + 9,
            detail,
            sides: 6,
            ends: "both",
          });
      }
    for (let k = 0; k < n; k++) {
      const p = barAt(v, k);
      pole(into, vec(-W - 0.1, p.y, p.z), vec(W + 0.1, p.y + 0.008, p.z), {
        from: 0.021,
        to: 0.018,
        colours: wood,
        seed: i * 3 + k + 20,
        detail,
        sides: 7,
        ends: "both",
      });
    }
    const beside = str(v, "beside"),
      side = i % 2 ? 1 : -1;
    if (beside === "basket")
      hamper(l, [side * (W * 0.55), 0, 0.34], 0.135, { load: "fish", seed: i + 1, detail });
    else if (beside === "gull") {
      const p = barAt(v, 0);
      bird(into, place([side * W * 0.55, p.y + 0.02, p.z], side > 0 ? 0.6 : 2.4), 0.24, { ...gull, detail });
    }
  },
  moving: [0, 1, 2].map((k) => ({
    id: `row${k}`,
    keys: ["what", "wide", "many", "size", "fishInk", "tiers", "tall", "frame"],
    joint: "swing" as const,
    when: (v: Values) => k < num(v, "tiers"),
    at: (v: Values) => {
      const p = barAt(v, k);
      return place([p.x, p.y, p.z]);
    },
    build(l: Lump, i: number, detail: Detail, v: Values) {
      const into = l.solid,
        r = dice(i * 29 + k * 7 + 3),
        n = num(v, "many"),
        W = num(v, "wide") / 2,
        what = str(v, "what"),
        other = FISH[(FISH.indexOf(str(v, "fishInk")) + 1 + FISH.length) % FISH.length],
        size = num(v, "size") * Math.min(1, ((barAt(v, k).y - 0.1) / 0.36) as number);
      for (let q = 0; q < n; q++) {
        const x = -W * 0.84 + (W * 1.68 * (q + 0.5)) / n + r.of(-0.012, 0.012),
          long = 0.235 * size * r.of(0.86, 1.12),
          kind = what === "fish" ? "fish" : q % 3 === 1 ? what : "fish",
          drop = 0.05;
        cord(into, [vec(x, 0.018, 0), vec(x, -drop, 0)], { r: 0.0045, detail: 2 });
        if (kind === "fish")
          fish(
            into,
            place([x, -drop - long * 0.52, 0], r.of(-0.5, 0.5), 1, 0, -Math.PI / 2 + r.of(-0.05, 0.05)),
            long,
            q % 2 ? other : str(v, "fishInk"),
            detail,
          );
        else if (kind === "mix") {
          /* 鱿鱼：三角的鳍、长筒身子、底下几条须 */
          const s = ink("#eec3b2"),
            top = vec(x, -drop, 0);
          body(into, place([x, -drop - long * 0.4, 0], 0, 1, 0, Math.PI / 2), {
            long: long * 0.8,
            rows: detail === 2 ? 3 : 6,
            around: 6,
            line: (t) => [
              long * 0.13 * Math.sin(Math.PI * Math.min(0.92, 0.1 + (1 - t) * 0.86)) ** 0.6,
              long * 0.09 * Math.sin(Math.PI * Math.min(0.92, 0.1 + (1 - t) * 0.86)) ** 0.6,
              0,
            ],
            ink: (m) => blend(s, ink("#fff6ea"), smooth(0, 1, m.y) * 0.5),
          });
          for (const e of [1, -1]) {
            const tri = [
              top.clone().add(vec(0, -0.005, 0)),
              top.clone().add(vec(e * long * 0.27, -long * 0.2, 0.004)),
              top.clone().add(vec(0, -long * 0.32, 0)),
            ];
            drape(
              into,
              (u, t) =>
                tri[0]
                  .clone()
                  .lerp(tri[2], 1 - t)
                  .lerp(tri[1], (e > 0 ? u : 1 - u) * (1 - Math.abs(t * 2 - 1))),
              { nu: 1, nv: 1, split: 2, colour: () => blend(s, ink("#c98f86"), 0.3), lining: "same" },
            );
          }
          for (let e = 0; e < 4; e++)
            cord(
              into,
              [
                vec(x + (e - 1.5) * 0.014, -drop - long * 0.74, 0),
                vec(x + (e - 1.5) * 0.024, -drop - long * 1.02, 0.006 * (e - 1.5)),
                vec(x + (e - 1.5) * 0.02, -drop - long * 1.2, 0.012 * (e % 2)),
              ],
              { r: 0.0055, colour: "#e2ab9c", detail: 2, plain: true },
            );
        } else {
          /* 海带：一长条，边上打着褶 */
          const s = ink("#6f8f62");
          drape(
            into,
            (u, t) =>
              vec(
                x + (u - 0.5) * 0.062 * (1 - 0.5 * (1 - t) ** 3) + 0.008 * Math.sin(t * 8 + q),
                -drop + 0.03 - (1 - t) * long * 1.35,
                0.014 * Math.sin(t * 15 + u * 5) * (u - 0.5) * 2,
              ),
            {
              nu: 2,
              nv: 1,
              split: detail === 2 ? 2 : 5,
              colour: (e) => (e ? s : blend(s, ink("#a9bf7a"), 0.35)),
              lining: "same",
            },
          );
        }
      }
    },
  })),
  feet: (v, i) => {
    const W = num(v, "wide") / 2,
      z = str(v, "frame") === "tent" ? num(v, "tall") * 0.34 : 0.2;
    return [
      ...[1, -1].flatMap((s) =>
        [1, -1].map((e) => ({ x: s * W, z: e * z, rx: 0.045, rz: 0.045, bare: 0.08, dark: 0.45 })),
      ),
      ...(str(v, "beside") === "basket" ? [besideFoot((i % 2 ? 1 : -1) * W * 0.55, 0.34, 0.12)] : []),
      { x: 0, z: 0, rx: W * 0.8, rz: 0.24, clear: 0, trim: 0.55, dark: 0.15 },
    ];
  },
  blocks: (v) =>
    [1, -1].map((s) => ({
      t: "post" as const,
      x: (s * num(v, "wide")) / 2,
      z: 0,
      r: 0.07,
      top: num(v, "tall"),
    })),
});

/* ---------- 渔网架 ---------- */
/** 一张网：一道道细绳斜着交叉，缝在一起，会晃会凹。at(u, v)：v 从 0（挂着的）到 1（垂下来的） */
const net = (
  l: Lump,
  at: (u: number, t: number) => T.Vector3,
  nu: number,
  nt: number,
  colour_: string,
  detail: Detail,
  out: T.Vector3,
) => {
  const into = l.solid,
    from = into.pos.length / 3,
    where: [number, number][] = [],
    c = ink(colour_),
    lit = blend(c, ink("#fff8e6"), 0.4),
    w = detail === 2 ? 0.0085 : 0.0048,
    m = detail === 2 ? 3 : 7,
    strand = (path: [number, number][]) => {
      let last: number[] = [];
      path.forEach(([u, t], k) => {
        const p = at(u, t),
          q = at(...path[Math.min(path.length - 1, k + 1)]).sub(at(...path[Math.max(0, k - 1)])),
          side = q.cross(out).normalize().multiplyScalar(w),
          ids = [side, side.clone().negate()].map((d) => {
            where.push([u, t]);
            const e = p.clone().add(d);
            return into.put(
              {
                p: [e.x, e.y, e.z],
                n: [out.x, out.y + 0.4, out.z],
                ink: k % 2 ? c : lit,
                skin: [u, t],
                edge: 1,
              },
              "plaster",
              3,
            );
          });
        if (k) {
          into.quad(last[0], last[1], ids[1], ids[0]);
          into.quad(last[1], last[0], ids[0], ids[1]);
        }
        last = ids;
      });
    };
  /* 斜着两个方向各走一遍，碰到边就停 */
  for (const s of [1, -1])
    for (let k = -nt; k < nu; k++) {
      const path: [number, number][] = [];
      for (let q = 0; q <= m; q++) {
        const t = q / m,
          u = (k + 0.5 + t * nt) / nu;
        if (u < -0.001 || u > 1.001) continue;
        path.push([s > 0 ? u : 1 - u, t]);
      }
      if (path.length > 1) strand(path);
    }
  for (const t of [0, 1]) strand(Array.from({ length: m * 2 + 1 }, (_, q) => [q / (m * 2), t]));
  for (const u of [0, 1]) strand(Array.from({ length: m + 1 }, (_, q) => [u, q / m]));
  return sew(into, from, {
    at,
    free: (_u, t) => smooth(0, 0.35, t),
    where: (k) => where[k - from],
    out,
    give: 1.6,
    hz: 1.2,
    hush: 0.11,
    belly: 0.03,
    firm: 0.1,
    light: true,
  });
};
const netRack = prop({
  id: "net-rack",
  name: "渔网架",
  span: 0.7,
  habit: heavy(0.35, 3.4, 0.18),
  staging: { as: ["near", "far"], mood: ["coast", "village"], wide: 0.8 },
  knobs: [
    choice(
      "form",
      "怎么晾着",
      "line",
      [
        ["line", "搭在横杆上"],
        ["fan", "从一根高桩上拉开"],
        ["oars", "搭在两支桨上"],
      ],
      ["line", "fan", "oars", "line", "fan", "oars"],
    ),
    roam(metres("wide", "多宽", 0.7, 2.2, 1.24, 0.05), [1.05, 1.5]),
    roam(metres("tall", "多高", 0.5, 1.4, 0.84, 0.02), [0.76, 1.0]),
    roam(count("mesh", "网眼多密", 5, 16, 9), [7, 12]),
    roam(count("floats", "几颗漂子", 0, 10, 5), [3, 8]),
    choice(
      "beside",
      "旁边放着",
      "coil",
      [
        ["none", "没有"],
        ["coil", "缆绳和漂子"],
        ["pail", "一桶鱼"],
        ["ring", "救生圈"],
      ],
      ["coil", "pail", "ring", "none"],
    ),
    roam(colour("net", "网", "#d9c39a"), ["#9fb9b0", "#d9c39a", "#d9c39a", "#c99873"]),
    ...suit(
      "buoy:3:3",
      [
        ["#e0745e", "#f0bd62"],
        ["#e0745e", "#f0bd62"],
        ["#6f9fae", "#e98f66"],
        ["#7fae8f", "#f3e0b8"],
      ],
      colour("buoy", "漂子", "#e0745e"),
      colour("buoy2", "另一种漂子", "#f0bd62"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 0, 2)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 37 + 5),
      W = num(v, "wide") / 2,
      H = num(v, "tall"),
      wood = woodInk(str(v, "wood")),
      form = str(v, "form"),
      mesh = Math.round(num(v, "mesh") * (detail === 2 ? 0.6 : 1)),
      floats = num(v, "floats"),
      side = i % 2 ? 1 : -1,
      hang = (
        at: (u: number, t: number) => T.Vector3,
        us: number[],
        t: number,
        ride?: ReturnType<typeof net>,
      ) =>
        us.forEach((u, k) => {
          const from = into.pos.length / 3;
          buoy(into, at(u, t).add(vec(0, -0.012, 0.012)), 0.036, str(v, k % 2 ? "buoy2" : "buoy"), detail);
          ride?.(from, () => [u, t]);
        }),
      spread = Array.from({ length: floats }, (_, k) => (k + 0.5) / floats);
    if (form === "fan") {
      /* 一根高桩，网从桩顶往两边斜拉到地上的小桩 */
      pole(into, vec(0, -0.12, 0), vec(0.01, H * 1.22, 0), {
        from: 0.044,
        to: 0.034,
        colours: wood,
        seed: i,
        detail,
        sides: 9,
      });
      wraps(into, { m: place([0.008, H * 1.1, 0]), r: 0.038, thick: 0.022, count: 3, seed: i, detail });
      for (const s of [1, -1]) {
        const foot = vec(s * W, 0.05, 0.16),
          back = vec(s * W * 0.42, 0.04, 0.5),
          top = vec(0.01, H * 1.08, 0.03),
          at = (u: number, t: number) => {
            /* u 从桩边走到外边，t 从上到下 */
            const a = top.clone().lerp(vec(s * 0.05, 0.1, 0.12), t),
              b = foot
                .clone()
                .lerp(top, 1 - t)
                .lerp(back, t * 0.0);
            return a
              .lerp(b, u)
              .add(vec(0, -0.1 * Math.sin(Math.PI * u) * (1 - t * 0.6), 0.1 * Math.sin(Math.PI * u) * t));
          },
          ride = net(
            l,
            at,
            Math.max(4, Math.round(mesh * 0.7)),
            mesh,
            str(v, "net"),
            detail,
            vec(s * 0.2, 0.3, 1).normalize(),
          );
        hang(
          at,
          spread.filter((_, k) => k % 2 === (s > 0 ? 0 : 1)),
          0.98,
          ride,
        );
        pole(into, vec(foot.x + s * 0.02, -0.08, foot.z), vec(foot.x - s * 0.01, 0.14, foot.z), {
          from: 0.024,
          colours: wood,
          seed: i + s,
          detail,
          sides: 6,
        });
      }
    } else {
      const y = H * 0.93;
      if (form === "line")
        for (const s of [1, -1])
          for (const z of [1, -1]) {
            pole(into, vec(s * W, -0.09, z * H * 0.3), vec(s * (W - 0.02), H * 1.1, -z * H * 0.05), {
              from: 0.031,
              to: 0.024,
              colours: wood,
              seed: i * 5 + s + z * 2,
              detail,
              sides: 7,
            });
            if (z > 0)
              wraps(into, {
                m: place([s * (W - 0.01), y + 0.01, 0]),
                r: 0.032,
                thick: 0.02,
                count: 3,
                seed: i + s,
                detail,
              });
          }
      else
        for (const s of [1, -1]) {
          /* 两支船桨插在地里，桨叶朝上 */
          const p = vec(s * W * 0.96, 0, 0);
          pole(into, p.clone().setY(-0.12), p.clone().add(vec(s * 0.03, H * 1.02, 0)), {
            from: 0.024,
            to: 0.021,
            colours: wood,
            seed: i + s,
            detail,
            sides: 7,
          });
          timber(
            into,
            [
              p.clone().add(vec(s * 0.029, H * 0.98, 0)),
              p.clone().add(vec(s * 0.034, H * 1.12, 0)),
              p.clone().add(vec(s * 0.04, H * 1.38, 0)),
            ],
            {
              wide: 0.022,
              tall: 0.1,
              up: vec(1, 0, 0),
              colours: woodInk(str(v, "buoy")),
              seed: i + s + 4,
              slim: 0.35,
              bevel: detail === 2 ? 0.002 : 0.007,
            },
          );
        }
      pole(into, vec(-W - 0.1, y, 0), vec(W + 0.1, y + 0.01, 0), {
        from: 0.022,
        to: 0.019,
        colours: wood,
        seed: i + 20,
        detail,
        sides: 7,
        ends: "both",
      });
      /* 前面垂下长长一片，后面搭过去一小截 */
      const low = H * r.of(0.12, 0.2),
        front = (u: number, t: number) => {
          const x = (u - 0.5) * 2 * W * 0.88,
            swag = 0.09 * Math.abs(Math.sin(u * Math.PI * 2 + i)) * t;
          return vec(
            x * (1 - 0.06 * t),
            y + 0.024 - t * (y - low) + swag,
            0.03 + 0.1 * t + 0.028 * Math.sin(u * 13 + i) * t,
          );
        },
        rear = (u: number, t: number) => {
          const x = (u - 0.5) * 2 * W * 0.88;
          return vec(x, y + 0.024 - t * (y * 0.2 + 0.03 * Math.sin(u * 9)), -0.028 - 0.07 * t);
        },
        ride = net(
          l,
          front,
          mesh,
          Math.max(3, Math.round((mesh * (y - low)) / (W * 1.76))),
          str(v, "net"),
          detail,
          vec(0, 0, 1),
        );
      net(
        l,
        rear,
        mesh,
        Math.max(2, Math.round((mesh * y * 0.2) / (W * 1.76))),
        str(v, "net"),
        detail,
        vec(0, 0, -1),
      );
      hang(front, spread, 0.985, ride);
    }
    const beside = str(v, "beside"),
      x = side * W * 0.62,
      z = 0.38;
    if (beside === "coil") {
      coil(into, [x, 0, z], 0.12, detail, i + 1);
      buoy(into, vec(x - side * 0.2, 0.05, z + 0.03), 0.052, str(v, "buoy2"), detail);
    } else if (beside === "pail")
      pail(l, [x, 0, z], 0.085, { load: "fish", metal: true, seed: i + 1, detail });
    else if (beside === "ring")
      lifebuoy(
        into,
        place([side * (W + 0.05), 0.15, 0.13], side * 0.5, 1, 1.32),
        0.155,
        str(v, "buoy"),
        detail,
      );
  },
  feet: (v, i) => {
    const W = num(v, "wide") / 2,
      z = num(v, "tall") * 0.28,
      beside = str(v, "beside"),
      near =
        beside === "coil" || beside === "pail" ? [besideFoot((i % 2 ? 1 : -1) * W * 0.62, 0.38, 0.13)] : [];
    return str(v, "form") === "fan"
      ? [
          ...near,
          { x: 0, z: 0, rx: 0.06, rz: 0.06, bare: 0.09, dark: 0.5 },
          ...[1, -1].map((s) => ({ x: s * W, z: 0.16, rx: 0.04, rz: 0.04, bare: 0.07, dark: 0.4 })),
          { x: 0, z: 0.12, rx: W * 0.7, rz: 0.2, clear: 0, trim: 0.6, dark: 0.15 },
        ]
      : [
          ...near,
          ...(str(v, "form") === "line"
            ? [1, -1].flatMap((s) =>
                [1, -1].map((e) => ({ x: s * W, z: e * z, rx: 0.045, rz: 0.045, bare: 0.08, dark: 0.45 })),
              )
            : [1, -1].map((s) => ({ x: s * W * 0.96, z: 0, rx: 0.045, rz: 0.045, bare: 0.08, dark: 0.45 }))),
          { x: 0, z: 0.05, rx: W * 0.86, rz: 0.24, clear: 0, trim: 0.6, dark: 0.15 },
        ];
  },
  blocks: (v) =>
    str(v, "form") === "fan"
      ? [{ t: "post", x: 0, z: 0, r: 0.05, top: num(v, "tall") * 1.2 }]
      : [1, -1].map((s) => ({
          t: "post" as const,
          x: (s * num(v, "wide")) / 2,
          z: 0,
          r: 0.07,
          top: num(v, "tall"),
        })),
});

/* ---------- 救生员高椅 ---------- */
const guard = prop({
  id: "lifeguard-chair",
  name: "救生员高椅",
  span: 0.6,
  habit: heavy(0.35, 3.4, 0.2),
  staging: { as: ["hero", "near"], mood: ["coast"], wide: 0.6 },
  knobs: [
    choice(
      "roof",
      "上头",
      "umbrella",
      [
        ["umbrella", "撑一把伞"],
        ["canopy", "搭个布棚"],
        ["none", "敞着"],
      ],
      ["canopy", "umbrella", "none", "umbrella"],
    ),
    roam(metres("high", "座位多高", 0.4, 1.3, 0.8, 0.02), [0.66, 0.96]),
    roam(metres("wide", "多宽", 0.3, 0.8, 0.46, 0.02), [0.42, 0.56]),
    roam(count("rungs", "几级", 2, 7, 4), [3, 5]),
    choice(
      "hung",
      "旁边挂着",
      "ring",
      [
        ["ring", "救生圈"],
        ["towel", "一条毛巾"],
        ["flag", "一面旗"],
        ["none", "没有"],
      ],
      ["towel", "ring", "flag", "ring"],
    ),
    ...suit(
      "paint:2:0",
      [
        ["#e0705c", "#fff3e0"],
        ["#e0705c", "#fff3e0"],
        ["#6f9fb8", "#fff5e4"],
        ["#efb552", "#fff5e0"],
        ["#7fae9c", "#fbf2de"],
      ],
      colour("paint", "伞和救生圈", "#e0705c"),
      colour("pale", "伞的底色", "#fff3e0"),
    ),
    roam(colour("wood", "木头", "#f0e4cf"), ["#f0e4cf", "#c9a077", "#a8c3c4", "#f0e4cf", "#b98462"]),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      plain = detail === 2,
      H = num(v, "high"),
      W = num(v, "wide") / 2,
      wood = woodInk(str(v, "wood")),
      paint = ink(str(v, "paint")),
      pale = ink(str(v, "pale")),
      bevel = plain ? 0.002 : 0.008,
      K = 0.052,
      D = 0.2,
      /* 四条腿往下张开 */
      leg = (x: number, z: number, y: number) =>
        vec(x * (W + 0.1 * (1 - y / H)), y, z * D + (z > 0 ? 0.17 : -0.1) * (1 - y / H)),
      back = H + 0.4;
    for (const x of [1, -1]) {
      timber(into, [leg(x, 1, -0.08), leg(x, 1, H + 0.17)], {
        wide: K,
        tall: K,
        colours: wood,
        seed: i + x + 3,
        bevel,
      });
      timber(into, [leg(x, -1, -0.08), leg(x, -1, H), vec(x * W, back, -D - 0.05)], {
        wide: K,
        tall: K,
        colours: wood,
        seed: i + x + 5,
        bevel,
      });
      timber(into, [leg(x, 1, H * 0.45), leg(x, -1, H * 0.5)], {
        wide: K * 0.72,
        tall: K * 0.8,
        colours: wood,
        seed: i + x + 7,
        bevel,
      });
      timber(into, [vec(x * W, H + 0.16, D + 0.05), vec(x * W, H + 0.17, -D - 0.03)], {
        wide: 0.07,
        tall: 0.03,
        colours: wood,
        seed: i + x + 9,
        bevel,
      });
      if (!plain)
        timber(into, [leg(x, -1, H * 0.12), leg(x, 1, H * 0.42)], {
          wide: K * 0.5,
          tall: K * 0.7,
          colours: wood,
          seed: i + x + 11,
          bevel,
        });
    }
    timber(into, [leg(1, -1, H * 0.3), leg(-1, -1, H * 0.3)], {
      wide: K * 0.72,
      tall: K * 0.8,
      colours: wood,
      seed: i + 13,
      bevel,
    });
    /* 前面当梯子 */
    const rungs = num(v, "rungs");
    for (let k = 0; k < rungs; k++) {
      const y = H * ((k + 0.7) / (rungs + 0.4));
      timber(into, [leg(1.06, 1, y).add(vec(0, 0, 0.018)), leg(-1.06, 1, y).add(vec(0, 0, 0.018))], {
        wide: 0.056,
        tall: 0.032,
        colours: wood,
        seed: i + k + 15,
        bevel,
      });
    }
    /* 座板、脚踏板、靠背 */
    for (let k = 0; k < (plain ? 1 : 3); k++) {
      const w = (D * 2 + 0.05) / (plain ? 1 : 3);
      timber(
        into,
        [
          vec(-W - 0.02, H + 0.012, -D - 0.02 + w * (k + 0.5)),
          vec(W + 0.02, H + 0.012, -D - 0.02 + w * (k + 0.5)),
        ],
        { wide: w * 0.95, tall: 0.032, colours: wood, seed: i + k + 25, bevel: plain ? 0.002 : 0.007 },
      );
    }
    for (let k = 0; k < (plain ? 1 : 3); k++) {
      const h = plain ? 0.24 : 0.085,
        y = H + 0.16 + (plain ? 0.1 : k * 0.097);
      timber(into, [vec(-W, y, -D - 0.03 - (y - H) * 0.11), vec(W, y, -D - 0.03 - (y - H) * 0.11)], {
        wide: 0.026,
        tall: h,
        colours: k === 2 ? woodInk(str(v, "paint")) : wood,
        seed: i + k + 30,
        bevel: plain ? 0.002 : 0.007,
      });
    }
    const roof = str(v, "roof"),
      top = H + 0.98;
    if (roof === "umbrella") {
      const tiltBy = (i % 2 ? 1 : -1) * 0.12,
        m = 8,
        R = 0.52,
        one = into,
        foot = vec(-W * 0.9 * (i % 2 ? 1 : -1), H + 0.05, -D - 0.06),
        peak = foot.clone().add(vec(-tiltBy * 0.5, top - H, 0.13));
      pole(one, foot, peak.clone().add(vec(0, 0.05, 0)), {
        from: 0.0155,
        colours: woodInk("#c79a63"),
        seed: i,
        detail,
        sides: 6,
      });
      const m4 = place([peak.x, peak.y, peak.z], 0, 1, 0.13, tiltBy * 0.8);
      drape(
        one,
        (u, t) => {
          const a = u * 6.283,
            k = u * m,
            rib = Math.cos((k - Math.floor(k) - 0.5) * Math.PI),
            q = R * (1 - t) * (1 - 0.055 * rib * (1 - t));
          return vec(
            Math.sin(a) * q,
            -0.19 * (1 - t) ** 1.7 - 0.014 * rib * (1 - t),
            Math.cos(a) * q,
          ).applyMatrix4(m4);
        },
        {
          nu: m,
          nv: 1,
          split: plain ? 2 : 4,
          colour: (k) => (k % 2 ? pale : paint),
          lining: "same",
          seed: 4,
        },
      );
      body(one, place([peak.x, peak.y + 0.05, peak.z], 0, 1, 0, Math.PI / 2), {
        long: 0.07,
        rows: 3,
        around: 5,
        line: (t) => [0.017 * Math.sin(Math.PI * t) ** 0.5, 0.017 * Math.sin(Math.PI * t) ** 0.5, 0],
        ink: () => paint,
      });
    } else if (roof === "canopy") {
      const y = H + 0.78,
        X = W + 0.08,
        [z0, z1] = [-D - 0.13, D + 0.12],
        n = 5;
      for (const x of [1, -1])
        for (const z of [z0 + 0.06, z1 - 0.06])
          timber(
            into,
            [
              vec(x * W, H + 0.14, z > 0 ? D + 0.03 : -D - 0.03),
              vec(x * W, y - 0.012 - (z > 0 ? 0.04 : 0), z),
            ],
            { wide: 0.03, tall: 0.03, colours: wood, seed: i + x + 40, bevel },
          );
      drape(
        into,
        (u, t) =>
          vec(
            -X + X * 2 * u,
            y + 0.05 * Math.sin(Math.PI * u) - 0.045 * (1 - t) - 0.015 * Math.sin(Math.PI * t),
            z1 + (z0 - z1) * t,
          ),
        {
          nu: n,
          nv: 1,
          split: plain ? 1 : 3,
          colour: (k) => (k % 2 ? pale : paint),
          lining: "same",
          seed: 4,
          loose: {
            free: (u, t) => smooth(0, 0.2, u) * smooth(1, 0.8, u) * smooth(0, 0.15, t) * smooth(1, 0.85, t),
            give: 0.9,
            hz: 2,
            hush: 0.14,
            belly: 0.03,
            firm: 0.8,
            perch: true,
          },
        },
      );
      drape(
        into,
        (u, t) => {
          const q = u * n * 2,
            k = q - Math.floor(Math.min(q, n * 2 - 1e-6));
          return vec(
            -X + X * 2 * u,
            y -
              0.045 +
              0.05 * Math.sin(Math.PI * u) -
              (1 - t) * (0.02 + 0.05 * Math.sin(Math.PI * Math.min(1, k)) ** 0.7),
            z1 + 0.003,
          );
        },
        {
          nu: n * 2,
          nv: 1,
          split: plain ? 2 : 3,
          colour: (k) => (Math.floor(k / 2) % 2 ? pale : paint),
          lining: "same",
          seed: 5,
        },
      );
    }
    const hung = str(v, "hung"),
      side = i % 2 ? 1 : -1;
    if (hung === "ring") {
      /* 挂在前腿外侧，正对着前面，一眼看得见一整个圈 */
      const p = leg(side, 1, H * 0.62).add(vec(side * 0.1, 0, 0.055));
      lifebuoy(
        into,
        place([p.x, p.y, p.z], side * 0.35, 1, Math.PI / 2 - 0.12),
        0.155,
        str(v, "paint"),
        detail,
      );
      cord(into, [p.clone().add(vec(0, 0.12, -0.02)), vec(side * W, H + 0.13, D + 0.06)], {
        r: 0.006,
        detail: 2,
      });
    } else if (hung === "towel")
      drape(
        into,
        (u, t) =>
          vec(
            side * (W + 0.043 + 0.012 * Math.sin(u * 8) * (1 - t)),
            H + 0.19 - (1 - t) * 0.42,
            -0.11 + 0.22 * (side > 0 ? 1 - u : u),
          ),
        {
          nu: 1,
          nv: 7,
          split: plain ? 1 : 3,
          colour: (_a, b) => (b % 2 ? pale : paint),
          lining: "same",
          seed: 6,
          loose: {
            free: (_u, t) => smooth(1, 0.6, t),
            give: 1.3,
            hz: 1.3,
            hush: 0.12,
            belly: 0.02,
            firm: 0.1,
            light: true,
          },
        },
      );
    else if (hung === "flag") {
      const f = vec(side * (W + 0.01), H + 0.1, -D - 0.03);
      pole(into, f, f.clone().add(vec(side * 0.05, 0.95, -0.02)), {
        from: 0.0125,
        colours: woodInk("#c79a63"),
        seed: 2,
        detail: 2,
      });
      /* 上红下黄的一面方旗 */
      for (const k of [0, 1])
        flutter(
          l.leafy,
          (u, q) =>
            f
              .clone()
              .add(vec(side * (0.055 + u * 0.26), 0.93 - (k + q) * 0.09 - u * 0.02, 0.018 * Math.sin(u * 7))),
          {
            nu: plain ? 1 : 5,
            nv: 1,
            colour: (u) => blend(k ? ink("#f3c564") : paint, ink("#fff6e4"), 0.12 + 0.1 * Math.sin(u * 7)),
            sway: 2.4,
            luck: 0.4,
            face: vec(0, 0.2, 1),
          },
        );
    }
  },
  feet: (v) => {
    const W = num(v, "wide") / 2 + 0.1;
    return [
      ...[1, -1].flatMap((s) =>
        [0.37, -0.3].map((z) => ({ x: s * W, z, rx: 0.05, rz: 0.05, bare: 0.08, dark: 0.45 })),
      ),
      { x: 0, z: 0.03, rx: W, rz: 0.3, clear: 0, trim: 0.5, dark: 0.3 },
    ];
  },
  blocks: (v) => {
    const W = num(v, "wide") / 2,
      H = num(v, "high");
    return [
      { t: "slab", x: 0, z: 0, rx: W, rz: 0.2, yaw: 0, top: H + 0.03 },
      ...[1, -1].flatMap((s) =>
        [0.3, -0.26].map((z) => ({ t: "post" as const, x: s * (W + 0.05), z, r: 0.05, top: H })),
      ),
    ];
  },
});
export default [rooted(rack, { at: 1.1 }), rooted(netRack, { at: 1.1 }), rooted(guard, { at: 1.1 })];
