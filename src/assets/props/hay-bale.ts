import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { leaf } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import { carve, chisel } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Block, type Detail, type Foot } from "../../engine/things/types";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { pumpkin } from "../scenes/crops";
import { dial, hue, metres, pick } from "./dials";
import { hat } from "./picnic";
import { rooted } from "./rooted";
import { turn } from "./turn";

/** 支棱出来的几根草：从 at 往 dir 伸 */
const wisps = (
  l: Lump,
  spots: { at: T.Vector3; dir: T.Vector3; size: number }[],
  c: { deep: T.Color; main: T.Color; light: T.Color },
  seed: number,
  detail: Detail,
) => {
  const r = dice(seed);
  for (const { at, dir, size } of spots)
    for (let k = 0; k < (detail === 0 ? 3 : 2); k++) {
      const go = dir
          .clone()
          .add(vec(r.of(-0.6, 0.6), r.of(-0.35, 0.55), r.of(-0.6, 0.6)))
          .normalize(),
        q = new T.Quaternion().setFromUnitVectors(vec(1, 0, 0), go),
        body = blend(c.main, c.light, r());
      leaf(
        l.leafy,
        {
          outline: (t) => 1 - t * 0.6,
          length: 1,
          half: 0.07,
          rise: -0.16,
          curl: 0.05,
          sweep: r.of(-0.12, 0.12),
          rows: detail === 2 ? 2 : 3,
        },
        { root: blend(body, c.deep, 0.4), tip: body },
        new T.Matrix4().compose(at, q, vec(1, 1, 1).multiplyScalar(size * r.of(0.7, 1.15))),
        {
          hub: at,
          puff: dir
            .clone()
            .add(vec(0, 0.5, 0))
            .normalize(),
          own: 0.3,
          sway: 0.12,
          luck: r(),
        },
      );
    }
};
/** 贴在面上的一根根草秆：细长的一小片，有深有浅。at 给一个随机数，返回面上的点、朝外、草顺着哪边 */
const strands = (
  into: Solid,
  n: number,
  on: (r: ReturnType<typeof dice>) => { p: T.Vector3; n: T.Vector3; go: T.Vector3 },
  c: ReturnType<typeof strawOf>,
  m: T.Matrix4,
  seed: number,
  long: number,
) => {
  const r = dice(seed);
  for (let k = 0; k < n; k++) {
    const q = on(r),
      tone = r() < 0.55 ? blend(c.main, c.light, r.of(0.6, 1)) : blend(c.main, c.deep, r.of(0.35, 0.75)),
      side = new T.Vector3().crossVectors(q.n, q.go).normalize(),
      go = q.go.clone().addScaledVector(side, r.of(-0.28, 0.28)).normalize(),
      w = new T.Vector3()
        .crossVectors(q.n, go)
        .normalize()
        .multiplyScalar(long * r.of(0.035, 0.06)),
      e = go.multiplyScalar(long * r.of(0.35, 0.6)),
      N = q.n.clone().transformDirection(m),
      ids = [q.p.clone().sub(e), q.p.clone().add(w), q.p.clone().add(e), q.p.clone().sub(w)].map((p) => {
        const u = p.addScaledVector(q.n, 0.0022).applyMatrix4(m);
        return into.put({ p: [u.x, u.y, u.z], n: [N.x, N.y, N.z], ink: tone, skin: [0, 0] }, "plaster", 3);
      });
    into.quad(ids[0], ids[3], ids[2], ids[1]);
  }
};
const strawOf = (base: string) => {
  const main = ink(base);
  return { main, light: blend(main, ink("#fff1c4"), 0.5), deep: blend(main, ink("#9a6a3c"), 0.5) };
};
/** 大圆捆：一条草席卷起来，两头看得见一圈圈，腰上勒两道绳。躺着，轴朝 x */
const roll = (
  l: Lump,
  o: { R: number; W: number; straw: string; twine: string; seed: number; detail: Detail },
  m: T.Matrix4,
) => {
  const { R, W, detail, seed } = o,
    c = strawOf(o.straw),
    r = dice(seed),
    plain = detail === 2,
    one = new Solid(),
    sides = plain ? 10 : 18,
    rope = ink(o.twine),
    band = (y: number) => (Math.abs(Math.abs(y) - W * 0.24) < 0.012 ? 1 : 0),
    ys = plain
      ? [-W / 2, W / 2]
      : [-W / 2, -W * 0.24 - 0.009, -W * 0.24 + 0.009, W * 0.24 - 0.009, W * 0.24 + 0.009, W / 2],
    /* 两头：一圈深一圈浅，越往里越小 */
    rings = plain ? [0.62, 0.3] : [0.86, 0.72, 0.58, 0.44, 0.3, 0.16],
    end = (s: number) =>
      rings.map((k) => ({ r: R * k, y: s * (W / 2 + 0.004 + (1 - k) * 0.018), edge: 0, rib: 0, tag: "end" }));
  turn(
    {
      steps: [
        { r: 0, y: -W / 2 - 0.022, edge: 0, rib: 0, tag: "end" },
        ...end(-1).reverse(),
        ...ys.map((y, k) => ({
          r: R * (k === 0 || k === ys.length - 1 ? 0.965 : band(y) ? 0.975 : 1),
          y,
          edge: k === 0 || k === ys.length - 1 ? 0.008 : 0,
          rib: 0.003,
          tag: k < ys.length - 1 && k % 2 === 1 ? "rope" : "",
        })),
        ...end(1),
        { r: 0, y: W / 2 + 0.022, edge: 0, rib: 0 },
      ],
      sides,
      rib: 0.003,
      wobble: 0.02,
      face: (n, p, luck, tag) => {
        if (tag === "rope") return blend(rope, ink("#fff6e2"), smooth(0.2, 1, n.y) * 0.3);
        if (Math.abs(n.y) > 0.8 && plain) return blend(c.main, c.light, 0.2);
        if (Math.abs(n.y) > 0.8) {
          const k = Math.hypot(p.x, p.z) / R,
            i = Math.floor(k * 7);
          return (i % 2 ? blend(c.main, c.light, 0.5) : blend(c.main, c.deep, 0.16)).multiplyScalar(
            0.94 + luck * 0.1,
          );
        }
        return blend(c.main, luck > 0.5 ? c.light : c.deep, 0.1 + 0.3 * Math.abs(luck - 0.5)).multiplyScalar(
          0.94 + luck * 0.12,
        );
      },
      edge: () => blend(c.main, c.light, 0.6),
      stuff: "plaster",
      round: 0.45,
      seed,
      detail,
    },
    one,
  );
  l.solid.add(one, m.clone().multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)));
  const lie = m.clone().multiply(new T.Matrix4().makeRotationZ(Math.PI / 2));
  strands(
    l.solid,
    [90, 40, 0][detail],
    (q) => {
      const a = ((Math.floor(q() * sides) + q.of(0.2, 0.8)) / sides) * Math.PI * 2,
        n = vec(Math.cos(a), 0, Math.sin(a));
      return {
        p: n
          .clone()
          .multiplyScalar(R * 1.002)
          .setY(q.of(-0.46, 0.46) * W),
        n,
        go: vec(-Math.sin(a), 0, Math.cos(a)),
      };
    },
    c,
    lie,
    seed + 5,
    0.085,
  );
  /* 两头的草顺着圈走 */
  strands(
    l.solid,
    [44, 18, 0][detail],
    (q) => {
      const a = q() * 6.283,
        far = R * q.of(0.2, 0.9),
        s = q() < 0.5 ? 1 : -1;
      return {
        p: vec(Math.cos(a) * far, s * (W / 2 + 0.004 + (1 - far / R) * 0.018), Math.sin(a) * far),
        n: vec(0, s, 0),
        go: vec(-Math.sin(a), 0, Math.cos(a)),
      };
    },
    c,
    lie,
    seed + 6,
    0.065,
  );
  const spots = Array.from({ length: [26, 14, 5][detail] }, () => {
    const a = r.of(0.1, 3.0),
      x = r.of(-0.5, 0.5) * W * 0.96,
      dir = vec(x * 1.2, Math.sin(a), Math.cos(a)).normalize();
    return {
      at: vec(x, Math.sin(a) * R * 0.98, Math.cos(a) * R * 0.98).applyMatrix4(m),
      dir: dir.transformDirection(m),
      size: 0.085,
    };
  });
  wisps(l, spots, c, seed + 3, detail);
};
/** 方捆：一块歪歪的长方，两道绳勒进去。中心在 m 的原点，长沿 x */
const brick = (
  l: Lump,
  o: { size: [number, number, number]; straw: string; twine: string; seed: number; detail: Detail },
  m: T.Matrix4,
) => {
  const [L, H, D] = o.size.map((q) => q / 2),
    { detail, seed } = o,
    r = dice(seed),
    c = strawOf(o.straw),
    rope = ink(o.twine),
    lean = () => r.of(-0.05, 0.05);
  /* 被绳子勒成三段，中间那段鼓一点 */
  const cuts = [-L, -L * 0.42, L * 0.42, L];
  for (let k = 0; k < (detail === 2 ? 1 : 3); k++) {
    const [a, b] = detail === 2 ? [-L, L] : [cuts[k], cuts[k + 1]],
      w = (b - a) / 2,
      fat = detail === 2 || k !== 1 ? 1 : 1.03,
      block = carve(
        [w * 1.1, H * 1.2, D * 1.2],
        [
          { n: vec(1, lean(), lean()).normalize(), d: w - 0.002 },
          { n: vec(-1, lean(), lean()).normalize(), d: w - 0.002 },
          { n: vec(lean(), 1, lean()).normalize(), d: H * fat },
          { n: vec(lean(), -1, lean()).normalize(), d: H },
          { n: vec(lean(), lean(), 1).normalize(), d: D * fat },
          { n: vec(lean(), lean(), -1).normalize(), d: D * fat },
        ],
      );
    l.solid.add(
      chisel(block, {
        stuff: "plaster",
        bevel: detail === 2 ? 0 : 0.012,
        round: 0.2,
        seed: seed + k,
        face: (n, _p, luck) =>
          Math.abs(n.x) > 0.8
            ? blend(c.main, c.deep, 0.2 + luck * 0.2)
            : blend(
                blend(c.main, c.light, smooth(0.2, 1, n.y) * 0.65),
                c.deep,
                smooth(0.2, -0.8, n.y) * 0.5,
              ).multiplyScalar(0.95 + luck * 0.08),
        edge: (_n, _p, luck) => blend(c.main, c.light, 0.55 + luck * 0.3),
      }),
      m.clone().multiply(place([(a + b) / 2, 0, 0])),
    );
    if (detail === 2 || k === 2) continue;
    /* 绳：贴着四面绕一圈 */
    const x = b,
      e = 0.004;
    for (const [n, p, q] of [
      [vec(0, 1, 0), vec(x, H + e, -D), vec(x, H + e, D)],
      [vec(0, 0, 1), vec(x, H, D + e), vec(x, -H, D + e)],
      [vec(0, -1, 0), vec(x, -H - e, D), vec(x, -H - e, -D)],
      [vec(0, 0, -1), vec(x, -H, -D - e), vec(x, H, -D - e)],
    ] as T.Vector3[][]) {
      const w2 = 0.0085,
        N = n.clone().transformDirection(m),
        ids = [
          [p, 1],
          [q, 1],
          [q, -1],
          [p, -1],
        ].map(([v, s]) => {
          const u = (v as T.Vector3)
            .clone()
            .add(vec((s as number) * w2, 0, 0))
            .applyMatrix4(m);
          return l.solid.put(
            { p: [u.x, u.y, u.z], n: [N.x, N.y, N.z], ink: rope, skin: [0, 0] },
            "plaster",
            3,
          );
        });
      l.solid.quad(ids[3], ids[2], ids[1], ids[0]);
    }
  }
  strands(
    l.solid,
    [70, 30, 0][detail],
    (q) => {
      const k = q(),
        s = q() < 0.5 ? 1 : -1;
      /* 顶上、前后的草横着，两头的看得见一截截断口，竖着 */
      return k < 0.34
        ? { p: vec(q.of(-0.94, 0.94) * L, H * 1.012, q.of(-0.9, 0.9) * D), n: vec(0, 1, 0), go: vec(1, 0, 0) }
        : k < 0.78
          ? {
              p: vec(q.of(-0.94, 0.94) * L, q.of(-0.8, 0.9) * H, s * D * 1.012),
              n: vec(0, 0, s),
              go: vec(1, 0, 0),
            }
          : {
              p: vec(s * L * 1.002, q.of(-0.8, 0.9) * H, q.of(-0.9, 0.9) * D),
              n: vec(s, 0, 0),
              go: vec(0, 0, 1),
            };
    },
    c,
    m,
    seed + 5,
    0.075,
  );
  const spots = Array.from({ length: [18, 10, 4][detail] }, (_, k) => {
    const s = r() < 0.5 ? 1 : -1,
      top = k % 3 < 2,
      at = top
        ? vec(r.of(-L, L), H * 0.98, s * D * 0.96)
        : vec(s * L * 0.98, r.of(-0.2, 0.9) * H, r.of(-D, D));
    return {
      at: at.clone().applyMatrix4(m),
      dir: (top ? vec(0, 0.7, s) : vec(s, 0.35, 0)).normalize().transformDirection(m),
      size: 0.075,
    };
  });
  wisps(l, spots, c, seed + 3, detail);
};
/** 一把草叉：三根弯齿扎在草里，长柄斜着 */
export const fork = (into: Solid, m: T.Matrix4, long: number, detail: Detail) => {
  const iron = { base: "#7d7a7c", light: "#aaa6a2", shade: "#5d5a62" },
    wood = { base: "#c89a6c", light: "#e6c090", shade: "#96704f" },
    one = new Solid(),
    rod = (path: T.Vector3[], r: number, colours: typeof wood, stuff: "wood" | "plaster") =>
      limb(
        {
          path,
          radius: () => r,
          around: detail === 2 ? 4 : 6,
          rows: detail ? path.length : path.length * 3,
          colours,
          stuff,
          cap: true,
        },
        one,
      );
  rod([vec(0, 0.16, 0), vec(0, long * 0.6, 0.004), vec(0, long, 0)], 0.0125, wood, "wood");
  rod([vec(0, 0.125, 0), vec(0, 0.2, 0)], 0.016, iron, "plaster");
  for (const s of [-1, 0, 1])
    rod(
      [vec(0, 0.13, 0), vec(s * 0.045, 0.105, 0), vec(s * 0.05, 0.05, 0.006), vec(s * 0.046, -0.03, 0.022)],
      0.0072,
      iron,
      "plaster",
    );
  into.add(one, m);
};

/** 大圆捆斜着放，从正面看得见一头的圈 */
const TURN = -0.85;
/** 干草捆：大圆捆、方捆、摞起来的，草秆往外支棱着 */
const hayBale: Asset = {
  id: "hay-bale",
  name: "干草捆",
  group: "prop",
  place: "point",
  span: 0.5,
  deal: 5,
  sways: true,
  habit: { give: 0.16, hz: 5, hush: 0.4, rustle: 0.4, stiff: true },
  staging: {
    as: ["near", "far", "hero"],
    mood: ["farm", "village", "festival", "camp"],
    wide: 0.42,
    most: 3,
  },
  knobs: [
    pick("kind", "怎么捆", { roll: "大圆捆", brick: "一只方捆", pair: "两只方捆", stack: "摞三只方捆" }, [
      "roll",
      "roll",
      "brick",
      "pair",
      "stack",
    ]),
    metres("size", "草捆多大", [0.18, 0.5], 0.27, [0.23, 0.31]),
    dial("plump", "多胖", [0.6, 1.5], 1, [0.8, 1.25]),
    pick("extra", "上面有", {
      none: "什么都没有",
      fork: "扎着草叉",
      pumpkin: "一只南瓜",
      hat: "搁着草帽",
    }),
    hue("straw", "干草", ["#e2bd6c", "#e2bd6c", "#d2ab63", "#ecd08c", "#cdb878"]),
    hue("twine", "绳子", ["#c4704f", "#f3e6c4", "#7f9fae", "#8a6a4c"]),
    when("extra", ["pumpkin"], hue("gourd", "南瓜", ["#e58c42", "#dfc890", "#c4694c"])),
  ],
  pieces: (v) =>
    looks("hay-bale", v, (l, i, detail) => {
      const S = num(v, "size"),
        W = S * 1.5 * num(v, "plump"),
        o = { straw: str(v, "straw"), twine: str(v, "twine"), detail },
        kind = str(v, "kind"),
        /* 方捆的长、高、宽 */
        B: [number, number, number] = [S * 1.75, S * 0.8, S * 0.95 * num(v, "plump")],
        side = i % 2 ? 1 : -1;
      let top = vec(0, 0, 0);
      if (kind === "roll") {
        roll(l, { ...o, R: S, W, seed: i + 1 }, place([0, S * 0.96, 0], TURN));
        top = vec(0, S * 1.94, 0);
      } else if (kind === "brick") {
        brick(
          l,
          { ...o, size: [B[0] * 1.12, B[1] * 1.12, B[2] * 1.1], seed: i + 1 },
          place([0, B[1] * 0.55, 0]),
        );
        top = vec(B[0] * 0.1, B[1] * 1.11, 0);
      } else if (kind === "pair") {
        brick(l, { ...o, size: B, seed: i + 1 }, place([-0.02, B[1] * 0.49, -B[2] * 0.42], 0.06));
        /* 前面一只立着靠上去 */
        brick(
          l,
          { ...o, size: [B[1] * 1.5, B[1], B[2] * 0.92], seed: i + 2 },
          place([side * B[0] * 0.3, B[1] * 0.49, B[2] * 0.72], -0.45 * side),
        );
        top = vec(-side * B[0] * 0.24, B[1] * 0.99, -B[2] * 0.42);
      } else {
        brick(l, { ...o, size: B, seed: i + 1 }, place([0, B[1] * 0.49, -B[2] * 0.52], 0.05));
        brick(l, { ...o, size: B, seed: i + 2 }, place([B[0] * 0.05, B[1] * 0.49, B[2] * 0.53], -0.06));
        brick(
          l,
          { ...o, size: B, seed: i + 3 },
          place([-0.01, B[1] * 1.48, 0.02], 0.28 * side + Math.PI / 2),
        );
        top = vec(0, B[1] * 1.98, 0.02);
      }
      const extra = str(v, "extra");
      if (extra === "fork") {
        const [x, z] = kind === "roll" ? [0, 0] : [top.x, top.z];
        fork(
          l.solid,
          place([x, top.y - (kind === "roll" ? S * 0.05 : 0.01), z], 0.3, 1, 0.12, -0.32 * side),
          0.62,
          detail,
        );
      } else if (extra === "pumpkin")
        pumpkin(l.solid, {
          at: [top.x, top.y - 0.012, top.z],
          r: 0.1,
          squash: 0.8,
          ribs: 8,
          colour: str(v, "gourd"),
          seed: i + 2,
          detail,
          small: true,
        });
      else if (extra === "hat")
        hat(
          l.solid,
          place([top.x, top.y - 0.004, top.z], 0.5, 1, 0.06, 0.05 * side),
          0.13,
          ["#d98b76", "#8fb0a6", "#92a9c0", "#d2745f"][i],
          detail,
        );
    }),
  lay(site, v) {
    const r = dice(site.seed * 43 + 1),
      S = num(v, "size"),
      p = num(v, "plump"),
      kind = str(v, "kind"),
      W = (S * 1.5 * p) / 2,
      B = [S * 0.88, S * 0.8, S * 0.48 * p],
      feet: Foot[] = [],
      blocks: Block[] = [];
    if (kind === "roll") {
      feet.push({ x: 0, z: 0, rx: W * 0.98, rz: S * 0.62, yaw: TURN, bare: 0.08, dark: 0.55 });
      for (const t of [-0.6, 0, 0.6])
        blocks.push({ t: "ball", x: W * t * Math.cos(TURN), y: S, z: -W * t * Math.sin(TURN), r: S * 1.02 });
    } else {
      const deep = kind === "brick" ? B[2] * 1.1 : kind === "pair" ? B[2] * 1.9 : B[2] * 2.1;
      feet.push({
        x: 0,
        z: kind === "pair" ? B[2] * 0.2 : 0,
        rx: B[0] * 1.06,
        rz: deep,
        bare: 0.08,
        dark: 0.55,
      });
      blocks.push(
        { t: "slab", x: 0, z: 0, rx: B[0], rz: deep, yaw: 0, top: B[1] },
        { t: "post", x: 0, z: 0, r: Math.min(B[0], deep), top: kind === "stack" ? B[1] * 2 : B[1] },
      );
    }
    return stand(site, 0.5, {
      puts: [{ piece: site.seed % LOOKS, m: place([0, 0, 0]), lie: true, tint: r.of(0.96, 1.05) }],
      feet,
      blocks,
    });
  },
};

export default rooted(hayBale);
