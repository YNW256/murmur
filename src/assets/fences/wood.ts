import * as T from "three";
import { blend, dice, ink, smooth, Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import { sawn } from "../../engine/kit/rings";
import { rope as twine } from "../../engine/kit/rope";
import { carve, chisel } from "../../engine/kit/stone";
import type { Detail } from "../../engine/things/types";

/** 围栏的木头：比树皮暖，比锯好的木板深一点 */
export const FENCE: WoodInk = { base: "#b08a67", light: "#d0ab81", shade: "#80624f" };
export const ROPE: WoodInk = { base: "#ebcf9f", light: "#f6e2bb", shade: "#b89468" };

export type LogShape = {
  /** 多粗（半径）、多高，米 */ r: number;
  h: number;
  /** 往土里再扎多深 */ sunk?: number;
  /** 上头比下头细几成 */ taper?: number;
  seed: number;
  detail: Detail;
  colours?: WoodInk;
  /** 桩头：锯平、斜着锯、削尖、磨圆。不写就是锯平 */ head?: Head;
};
export type Head = "flat" | "slant" | "point" | "round";
/** 一截圆木：立着，顶上锯平了，看得见年轮；锯口一圈是浅的 */
export const log = (s: LogShape, into = new Solid()): Solid => {
  const r = dice(s.seed),
    c = s.colours ?? FENCE,
    base = blend(ink(c.base), ink(c.light), r() * 0.2),
    light = ink(c.light),
    shade = ink(c.shade),
    pale = blend(light, ink("#fff0d2"), 0.42),
    line = blend(ink(c.base), light, 0.35),
    around = s.head === "point" ? [12, 12, 6][s.detail] : [13, 9, 6][s.detail],
    sunk = s.sunk ?? 0.06,
    taper = s.taper ?? 0.06,
    chip = s.r * 0.13,
    a0 = r() * 6.28,
    a1 = r() * 6.28,
    /* 不是正圆：几个大面，粗看像用斧子修过 */
    lobe = (a: number) => 1 + 0.045 * Math.cos(2 * a + a0) + 0.035 * Math.cos(5 * a + a1),
    /* 锯口有一点斜 */
    head = s.head ?? "flat",
    steep = head === "slant" ? 0.62 : 0.09,
    /* 削尖的：绕一圈几刀，每刀一个斜面 */
    chops = 6,
    dip = (x: number, z: number) => {
      let m = 0;
      for (let k = 0; k < chops; k++) {
        const a = ((k + 0.5) / chops) * Math.PI * 2;
        m = Math.max(m, x * Math.cos(a) + z * Math.sin(a));
      }
      return m;
    },
    tip = (x: number, z: number) =>
      head === "point"
        ? s.h - dip(x, z) * 1.5
        : head === "round"
          ? s.h -
            s.r *
              0.62 *
              (1 - Math.sqrt(Math.max(0, 1 - Math.min(0.97, Math.hypot(x, z) / (s.r * 1.02)) ** 2)))
          : s.h + (x * Math.cos(a0) + z * Math.sin(a0)) * steep,
    ys = s.detail === 2 ? [-sunk, s.h] : [-sunk, s.h * 0.3, s.h * 0.66, s.h],
    bow = s.r * 0.12,
    rows = ys.map((y, i) => {
      const t = Math.max(0, y) / s.h,
        R = s.r * (1.05 - taper * 2 * t + 0.1 * Math.exp(-t * 9)),
        end = i === ys.length - 1;
      return Array.from({ length: around + 1 }, (_, j) => {
        const a = ((j % around) / around) * Math.PI * 2,
          k = R * lobe(a),
          x = Math.cos(a) * k + Math.sin(t * 3) * bow,
          z = Math.sin(a) * k,
          up = end ? tip(x, z) - chip : y,
          /* 竖着一条深一条浅 */
          stripe = r.at(300 + (j % around)) * 0.5,
          col = blend(
            blend(base, light, stripe * 0.5),
            shade,
            (1 - stripe) * 0.22 + (1 - smooth(0, 0.6, t)) * 0.12,
          );
        return into.put(
          {
            p: [x, up, z],
            n: [Math.cos(a), 0.05, Math.sin(a)],
            ink: col,
            skin: [(j / around) * Math.PI * 2 * s.r, y],
            open: 0.62 + 0.38 * smooth(0, 0.14, y),
          },
          "wood",
          (s.seed % 91) + 1,
        );
      });
    });
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < around; j++)
      into.quad(rows[i][j + 1], rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
  if (head === "point" || head === "round") {
    crown(into, rows[rows.length - 1], {
      ...{ head, tip, chops, around, dx: Math.sin(3) * bow, seed: (s.seed % 91) + 2 },
      inks: head === "point" ? [blend(light, pale, 0.45), pale] : [blend(base, light, 0.55), light],
    });
    return into;
  }
  /* 锯口：先一圈削出来的浅边，再是锯平的面 */
  const R = s.r * (1.05 - taper * 2),
    dx = Math.sin(3) * bow,
    spot = (k: number, down: number, j: number): V3 => {
      const a = (j / around) * Math.PI * 2,
        m = R * k * lobe(a),
        [x, z] = [Math.cos(a) * m + dx, Math.sin(a) * m];
      return [x, tip(x, z) - down, z];
    },
    ring = (k: number, down: number) =>
      Array.from({ length: around }, (_, j) => {
        const a = (j / around) * Math.PI * 2,
          p = spot(k, down, j);
        return into.put(
          { p, n: [Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7], ink: pale, skin: [p[0], p[2]], edge: 1 },
          "wood",
          (s.seed % 91) + 2,
        );
      }),
    join = (a: number[], b: number[]) => {
      for (let j = 0; j < around; j++) into.quad(a[(j + 1) % around], a[j], b[j], b[(j + 1) % around]);
    },
    in_ = 0.87;
  join(ring(1, chip), ring(in_, 0));
  const rim = Array.from({ length: around }, (_, j) => new T.Vector3(...spot(in_, 0, j)));
  sawn({ rim: rim.reverse(), n: new T.Vector3(0, 1, 0), pale: light, line, years: 2, seed: s.seed }, into);
  return into;
};

/** 削尖的、磨圆的桩头：接在桩身最上面那一圈点上 */
const crown = (
  into: Solid,
  rim: number[],
  o: {
    head: Head;
    tip(x: number, z: number): number;
    chops: number;
    around: number;
    dx: number;
    seed: number;
    inks: [T.Color, T.Color];
  },
) => {
  const P = (k: number): V3 => [into.pos[k * 3], into.pos[k * 3 + 1], into.pos[k * 3 + 2]],
    put = (p: V3, n: V3, c: T.Color, edge = 0) =>
      into.put({ p, n, ink: c, skin: [p[0], p[2]], edge }, "wood", o.seed);
  if (o.head === "point") {
    /* 每一刀一个平面，几个点归它；棱上一道浅边 */
    const each = o.around / o.chops,
      top = o.tip(0, 0);
    for (let k = 0; k < o.chops; k++) {
      const a = ((k + 0.5) / o.chops) * Math.PI * 2,
        n: V3 = [Math.cos(a) * 0.83, 0.555, Math.sin(a) * 0.83],
        c = o.inks[0].clone().multiplyScalar(0.95 + 0.07 * Math.sin(k * 2.4 + o.seed)),
        hub = put([o.dx, top, 0], n, c),
        ids = Array.from({ length: each + 1 }, (_, i) => put(P(rim[k * each + i]), n, c));
      for (let i = 0; i < each; i++) into.tri(hub, ids[i + 1], ids[i]);
    }
    return;
  }
  let last = rim.slice(0, o.around).map((k) => {
    const p = P(k),
      d = Math.hypot(p[0] - o.dx, p[2]) || 1;
    return put(p, [((p[0] - o.dx) / d) * 0.93, 0.36, (p[2] / d) * 0.93], o.inks[0]);
  });
  const outer = rim.slice(0, o.around).map(P);
  for (const f of [0.84, 0.5]) {
    const ring = outer.map(([x, , z]) => {
      const [u, w] = [(x - o.dx) * f, z * f],
        d = Math.hypot(u, w) || 1,
        e = f > 0.7 ? 0.66 : 0.32;
      return put(
        [u + o.dx, o.tip(u, w), w],
        [(u / d) * e, Math.sqrt(1 - e * e), (w / d) * e],
        blend(o.inks[0], o.inks[1], f > 0.7 ? 0.45 : 0.9),
      );
    });
    for (let j = 0; j < o.around; j++)
      into.quad(last[(j + 1) % o.around], last[j], ring[j], ring[(j + 1) % o.around]);
    last = ring;
  }
  const hub = put([o.dx, o.tip(0, 0), 0], [0, 1, 0], o.inks[1]);
  for (let j = 0; j < o.around; j++) into.tri(hub, last[(j + 1) % o.around], last[j]);
};

/** 麻绳。path 是中心线，closed 是绕成一圈 */
export const rope = (
  o: {
    path: (t: number) => T.Vector3;
    fat: number;
    rows: number;
    closed?: boolean;
    detail: Detail;
  },
  into = new Solid(),
): Solid =>
  twine(
    { path: o.path, r: o.fat, colour: ROPE.base, rows: o.rows, closed: o.closed, detail: o.detail },
    into,
  );

/**
 * 弯的方木：截面是削了棱的长方形，沿着 path 走，宽的一面朝 flat。
 * 花架的拱梁、门上的拱框用它。
 */
export const bow = (
  o: {
    path: T.Vector3[];
    /** 截面：宽（沿 flat 的垂直方向）、厚（沿 flat），米 */ wide: number;
    thick: number;
    flat: T.Vector3;
    bevel: number;
    seed: number;
    colours?: WoodInk;
  },
  into = new Solid(),
): Solid => {
  const r = dice(o.seed),
    c = o.colours ?? FENCE,
    base = blend(ink(c.base), ink(c.light), r() * 0.3),
    light = ink(c.light),
    shade = ink(c.shade),
    pale = blend(light, ink("#fff4dc"), 0.22),
    n = o.path.length,
    F = o.flat.clone().normalize(),
    W = o.wide / 2,
    D = o.thick / 2,
    b = Math.min(o.bevel, W * 0.6, D * 0.6),
    /* 截面八个角：每条大面两个点，大面之间是浅边 */
    pts: [number, number][] = [
      [W - b, D],
      [-W + b, D],
      [-W, D - b],
      [-W, -D + b],
      [-W + b, -D],
      [W - b, -D],
      [W, -D + b],
      [W, D - b],
    ],
    frame = o.path.map((p, i) => {
      const go = o.path[Math.min(n - 1, i + 1)]
          .clone()
          .sub(o.path[Math.max(0, i - 1)])
          .normalize(),
        out = new T.Vector3().crossVectors(F, go).normalize();
      return { p, go, out };
    }),
    arc = [0];
  for (let i = 1; i < n; i++) arc.push(arc[i - 1] + o.path[i].distanceTo(o.path[i - 1]));
  const at = (i: number, k: number) =>
    frame[i].p.clone().addScaledVector(frame[i].out, pts[k][0]).addScaledVector(F, pts[k][1]);
  for (let k = 0; k < 8; k++) {
    const k2 = (k + 1) % 8,
      edge = k % 2,
      [x, y] = [pts[k][0] + pts[k2][0], pts[k][1] + pts[k2][1]],
      ids = frame.map((f, i) => {
        const nn = edge
            ? f.out.clone().multiplyScalar(Math.sign(x)).addScaledVector(F, Math.sign(y)).normalize()
            : Math.abs(x) > 1e-9
              ? f.out.clone().multiplyScalar(Math.sign(x))
              : F.clone().multiplyScalar(Math.sign(y)),
          col = edge
            ? blend(pale, base, nn.y < -0.2 ? 0.7 : 0.25)
            : blend(blend(base, light, smooth(0.2, 1, nn.y) * 0.6), shade, smooth(0, -0.9, nn.y) * 0.8);
        return [k, k2].map((q) => {
          const p = at(i, q);
          return into.put(
            {
              p: [p.x, p.y, p.z],
              n: [nn.x, nn.y, nn.z],
              ink: col,
              skin: [q === k ? 0 : o.wide, arc[i]],
              edge,
            },
            "wood",
            (o.seed % 83) + k,
          );
        });
      });
    for (let i = 0; i + 1 < n; i++) into.quad(ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]);
  }
  for (const end of [0, n - 1]) {
    const f = frame[end],
      nn = f.go.clone().multiplyScalar(end ? 1 : -1),
      ids = pts.map((_, k) => {
        const p = at(end, k);
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [nn.x, nn.y, nn.z],
            ink: blend(base, shade, 0.4),
            skin: [pts[k][0], pts[k][1]],
          },
          "wood",
          3,
        );
      });
    for (let k = 1; k < 7; k++)
      if (end) into.tri(ids[0], ids[k], ids[k + 1]);
      else into.tri(ids[0], ids[k + 1], ids[k]);
  }
  return into;
};

/** 车出来的圆东西：门把手、铆钉、小帽子。profile 是从底到顶的 [半径, 高度] */
export const turned = (
  o: {
    profile: [number, number][];
    around: number;
    stuff: Stuff;
    base: string;
    light: string;
    m?: T.Matrix4;
  },
  into = new Solid(),
): Solid => {
  const made = new Solid(),
    base = ink(o.base),
    light = ink(o.light),
    n = o.profile.length,
    ids = o.profile.map(([r, y], i) => {
      const [r0, y0] = o.profile[Math.max(0, i - 1)],
        [r1, y1] = o.profile[Math.min(n - 1, i + 1)],
        l = Math.hypot(r1 - r0, y1 - y0) || 1,
        out = (y1 - y0) / l,
        up = -(r1 - r0) / l;
      return Array.from({ length: o.around + 1 }, (_, j) => {
        const a = ((j % o.around) / o.around) * Math.PI * 2;
        return made.put(
          {
            p: [Math.cos(a) * r, y, Math.sin(a) * r],
            n: [Math.cos(a) * out, up, Math.sin(a) * out],
            ink: blend(base, light, smooth(-0.2, 1, up)),
            skin: [a * r, y],
          },
          o.stuff,
        );
      });
    });
  for (let i = 0; i + 1 < n; i++)
    for (let j = 0; j < o.around; j++) made.quad(ids[i][j + 1], ids[i][j], ids[i + 1][j], ids[i + 1][j + 1]);
  return into.add(made, o.m);
};

/**
 * 一块照着轮廓锯出来的板：门板、圆顶都用它。outline 是正面的轮廓，逆时针，要凸的；厚度沿 z。
 * 每条边的浅棱一样宽，所以圆弧拼得再细也不会起刺。
 */
export const plate = (
  o: {
    outline: [number, number][];
    thick: number;
    bevel: number;
    seed: number;
    colours?: WoodInk;
    foot?: number;
  },
  into = new Solid(),
): Solid => {
  const r = dice(o.seed),
    c = o.colours ?? FENCE,
    tone = 0.94 + r() * 0.12,
    base = blend(ink(c.base), ink(c.light), r() * 0.3).multiplyScalar(tone),
    light = ink(c.light).multiplyScalar(tone),
    shade = ink(c.shade).multiplyScalar(tone),
    pale = blend(light, ink("#fff4dc"), 0.2),
    n = o.outline.length,
    low = Math.min(...o.outline.map((p) => p[1])),
    b = o.bevel,
    D = o.thick / 2,
    P = o.outline.map(([x, y]) => new T.Vector2(x, y)),
    /* 每条边朝外的方向 */
    out = P.map((p, i) => {
      const q = P[(i + 1) % n];
      return new T.Vector2(q.y - p.y, p.x - q.x).normalize();
    }),
    inner = P.map((p, i) => {
      const [u, v] = [out[(i + n - 1) % n], out[i]],
        m = u.clone().add(v),
        k = b / Math.max(0.35, 1 + u.dot(v));
      return p.clone().addScaledVector(m, -k);
    }),
    seed = (o.seed % 89) + 1,
    put = (p: T.Vector2, z: number, nn: V3, col: T.Color, edge: number) =>
      into.put(
        {
          p: [p.x, p.y, z],
          n: nn,
          ink: col,
          skin: [p.x + z, p.y],
          edge,
          open: 1 - (o.foot ?? 0.3) * (1 - smooth(low, low + 0.16, p.y)),
        },
        "wood",
        seed,
      );
  for (const q of [1, -1]) {
    const ids = inner.map((p) => put(p, q * D, [0, 0, q], base, 0));
    for (let i = 1; i + 1 < n; i++)
      q > 0 ? into.tri(ids[0], ids[i], ids[i + 1]) : into.tri(ids[0], ids[i + 1], ids[i]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      v = out[i],
      top = smooth(0.2, 0.9, v.y),
      col = blend(blend(base, shade, 0.35), light, top * 0.9),
      side = [P[i], P[j]].flatMap((p) => [
        put(p, D - b, [v.x, v.y, 0], col, 0),
        put(p, -D + b, [v.x, v.y, 0], col, 0),
      ]);
    into.quad(side[0], side[1], side[3], side[2]);
    /* 竖着的棱淡一点，顶上的棱亮一点：板缝要显得是凹下去的 */
    const lip = blend(base, pale, 0.4 + 0.5 * top);
    for (const q of [1, -1]) {
      const nn: V3 = [v.x * 0.7, v.y * 0.7, q * 0.7],
        [a, d, e, f] = [
          put(inner[i], q * D, nn, lip, 1),
          put(inner[j], q * D, nn, lip, 1),
          put(P[j], q * (D - b), nn, lip, 1),
          put(P[i], q * (D - b), nn, lip, 1),
        ];
      if (q > 0) into.quad(a, f, e, d);
      else into.quad(a, d, e, f);
    }
  }
  return into;
};

/** 远处用的横木：六个面，颜色和 plank 做出来的一样 */
export const beam = (size: V3, seed: number, c: WoodInk = FENCE): Solid => {
  const r = dice(seed),
    tone = 0.92 + r() * 0.16,
    base = blend(ink(c.base), ink(c.light), r() * 0.35).multiplyScalar(tone),
    light = blend(base, ink(c.light).multiplyScalar(tone), 0.6),
    shade = ink(c.shade).multiplyScalar(tone);
  const made = chisel(carve([size[0] / 2, size[1] / 2, size[2] / 2], []), {
    stuff: "wood",
    bevel: 0,
    seed,
    face: (n) => (n.y > 0.5 ? light : n.y < -0.5 ? shade : base),
  });
  /* 木纹顺着长的方向，和 plank 一样 */
  for (let i = 0; i < made.skin.length; i += 3)
    [made.skin[i], made.skin[i + 1]] = [made.skin[i + 1], made.skin[i]];
  return made;
};
