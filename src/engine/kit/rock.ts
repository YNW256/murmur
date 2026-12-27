import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "./clay";
import { clip, middle, shift, type P2, type Ring } from "./rubble";
import { carve, chisel, STONE, type Block, type Cut } from "./stone";

/**
 * 把墙面上切出来的一块（rubble.ts 里的多边形）变成一块立体的墙石，前后两面都能看。
 *   正面是平的，朝向、深浅每块差一点；
 *   四条棱各削各的：有的只碰一下，有的削成一道斜坡，角上有的崩掉一块。四边一样，就成了水泥袋；
 *   缝是两边的斜面夹出来的一道浅沟，沟底贴着一层暖灰的土，所以缝里不黑，也不透光。
 */
export type RockInk = {
  base: string;
  light: string;
  shade: string;
  edge: string;
  /** 缝底的土 */ seam: string;
};
export const ROCK: RockInk = { ...STONE, seam: "#b5a693" };
/** 墙石平常的颜色 */
export const WALL = "#c0b3a5";
const LIT = "#d0c4b4";
/** 只给一个主色，朝上的面、背光、棱、缝底的土都跟着它走 */
export const rockInk = (base: string, light = LIT): RockInk => {
  const c = ink(base),
    was = ink(WALL),
    like = (hex: string) => {
      const q = ink(hex);
      return "#" + q.setRGB((q.r * c.r) / was.r, (q.g * c.g) / was.g, (q.b * c.b) / was.b).getHexString();
    };
  return {
    base,
    /* 自己挑过朝上那面的颜色，就用挑的 */
    light: light === LIT ? like(LIT) : light,
    shade: like(ROCK.shade),
    edge: like(ROCK.edge),
    seam: like(ROCK.seam),
  };
};
export type Rock = {
  /** 正面的样子，离自己的中心（ring 的重心放在原点）多远，米 */ ring: Ring;
  /** 正面、背面离中间多远，米。只看得见一面的（房子的外墙），背面给小一点就不削 */ front: number;
  back: number;
  /** 墙往里收：每高一米，墙面退多少米 */ lean?: number;
  /** 磨掉多少：1 是平常 */ worn: number;
  /** 每块的朝向、深浅差多少：0 是磨平的，1 是野石头 */ loose: number;
  /** 棱上的浅边多宽，米 */ bevel: number;
  /** 再切几刀：斜口的角石 */ cuts?: Cut[];
  /** 塞在旁边的小石头，和 ring 同一个原点 */ pins?: Ring[];
  /** 还有哪几处缝底要垫土：切剩的边角，太小了不成石头，空着又会透光 */ fill?: Ring[];
  /** 背面贴着墙，不用画：石头只做到往里 back 米 */ blind?: boolean;
  /** 朝这个方向的边紧挨着别的石头：那一面埋在缝里，只平平地补一张，不当石面去磨 */
  snug?(n: P2): boolean;
  /** 朝这个方向的边露在外面，旁边没有石头：墙头、断头 */ bare?(n: P2): boolean;
  seed: number;
};
/** 缝底的土离墙面多深，米 */
const DEEP = 0.026;

/** 朝着 n 的那条边，中点离“中心对过去的那一点”多远 */
const middleOf = (ring: Ring, n: P2, d: number) => {
  const on = ring
    .filter((p) => Math.abs(p[0] * n[0] + p[1] * n[1] - d) < 0.006)
    .map((p) => p[1] * n[0] - p[0] * n[1]);
  return on.length ? (Math.min(...on) + Math.max(...on)) / 2 : 0;
};
/** 一圈多边形、前后两面，按各自的运气削好。buried 是埋在缝里、单独画的那几面，cuts 是切过的每一刀 */
const shape = (s: Rock, detail: 0 | 1 | 2): Block & { buried: Block["faces"]; cuts: Cut[] } => {
  const r = dice(s.seed * 17 + 9),
    { ring } = s,
    long = Math.max(...ring.map((p) => Math.hypot(...p))),
    small = smooth(0.02, 0.09, long),
    half = Math.max(...ring.flat().map(Math.abs)) + 0.02,
    cuts: Cut[] = [...(s.cuts ?? [])];
  /* 四周 */
  const sides = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      n: P2 = [(b[1] - a[1]) / l, (a[0] - b[0]) / l],
      d = n[0] * a[0] + n[1] * a[1] - 0.0006 - r() ** 3 * 0.003;
    cuts.push({ n: new T.Vector3(n[0], n[1], 0), d });
    return { n, d, l };
  });
  for (const q of s.blind ? [1] : [1, -1]) {
    /* 棱、折、角各用各的骰子：远处少切几刀，剩下的还是那几刀，换级时样子不变 */
    const [r, fold, nip] = [1, 2, 3].map((k) => dice(s.seed * 17 + k * 7 + q * 3)),
      F = (q > 0 ? s.front : s.back) + (r() - 0.5) * 0.013 * s.loose * small,
      face = new T.Vector3(
        (r() - 0.5) * 0.13 * s.loose,
        (r() - 0.42) * 0.12 * s.loose + (s.lean ?? 0),
        q,
      ).normalize(),
      top = F * Math.abs(face.z),
      /** 离中心 (u, v) 处，这一面有多深 */
      at = (p: P2) => (top - face.x * p[0] - face.y * p[1]) / face.z;
    cuts.push({ n: face, d: top });
    sides.forEach(({ n, d, l }) => {
      const [luck, fat, tip, turn] = [r(), r(), r(), r()],
        /* 上沿磨得多；两三成的棱几乎还是利的 */
        kind = luck < 0.26 ? 0 : luck < 0.78 ? 1 : 2,
        wide = ([0.005, 0.013, 0.03][kind] * (0.7 + fat * 0.6) + (n[1] > 0.5 ? 0.003 : 0)) * small * s.worn,
        steep = ([45, 44, 24][kind] + tip * 16 - 8) * (Math.PI / 180);
      if (wide < 0.0022 || (kind === 0 && detail === 2)) return;
      const e: P2 = [n[0] * (d - wide), n[1] * (d - wide)],
        /* 一头宽一头窄：一样宽的斜边像抽屉面板 */
        skew = ((turn - 0.5) * 1.5 * wide * Math.sin(steep)) / l,
        m = new T.Vector3(n[0] * Math.sin(steep) - n[1] * skew, n[1] * Math.sin(steep) + n[0] * skew, 0)
          .addScaledVector(face, Math.cos(steep))
          .normalize(),
        /* 这条边的正中不一定对着中心 */
        t = middleOf(ring, n, d);
      cuts.push({
        n: m,
        d: m.x * (e[0] - n[1] * t) + m.y * (e[1] + n[0] * t) + m.z * at([e[0] - n[1] * t, e[1] + n[0] * t]),
      });
    });
    /* 大一点的面上有一道浅浅的折 */
    if (detail < 2 && small > 0.7 && fold() < 0.45 * Math.min(1, s.worn)) {
      const a = fold() * Math.PI * 2,
        off = long * fold.of(0, 0.32),
        e: P2 = [Math.cos(a) * off, Math.sin(a) * off],
        k = Math.min(0.09, fold.of(0.005, 0.009) / (long - off)),
        m = new T.Vector3(Math.cos(a) * k, Math.sin(a) * k, 0).add(face).normalize();
      cuts.push({ n: m, d: m.x * e[0] + m.y * e[1] + m.z * at(e) });
    }
    /* 斜口和墙面碰出来的那条棱：拐角的石头就靠它。也磨掉一点，不然像切好的豆腐 */
    s.cuts?.forEach((k) => {
      const m = k.n.clone().add(face).normalize(),
        x = (k.d - (k.n.z * top) / face.z) / (k.n.x - (k.n.z * face.x) / face.z || 1e-6),
        deep = r.of(0.004, 0.011) * s.worn;
      if (detail < 2 || deep > 0.004) cuts.push({ n: m, d: m.x * x + m.z * at([x, 0]) - deep });
    });
    /* 有的石头崩掉一大角：正面的轮廓被一道圆弧咬掉一口，墙一下子就旧了 */
    const bite = dice(s.seed * 23 + q * 5),
      where = Math.floor(bite() * ring.length);
    if (small > 0.5 && bite() < 0.42 * s.worn) {
      const p = ring[where],
        [m, n] = [sides[(where + ring.length - 1) % ring.length], sides[where]],
        far = Math.min(m.l, n.l, 0.15) * bite.of(0.26, 0.42),
        steep = bite.of(0.42, 0.62),
        mid = Math.atan2(m.n[1] + n.n[1], m.n[0] + n.n[0]);
      for (const turn of detail === 2 ? [0] : [-0.36, 0.36]) {
        const [x, y] = [Math.cos(mid + turn), Math.sin(mid + turn)],
          /* 弧顶离角最远，两边的两刀各退一点 */
          back = far * (turn ? 0.86 : 0.78),
          e: P2 = [p[0] - x * back, p[1] - y * back],
          k = new T.Vector3(x * Math.sin(steep), y * Math.sin(steep), 0)
            .addScaledVector(face, Math.cos(steep))
            .normalize();
        cuts.push({ n: k, d: k.x * e[0] + k.y * e[1] + k.z * at(e) });
      }
    }
    if (detail === 2) continue;
    ring.forEach((p, i) => {
      const a = sides[(i + ring.length - 1) % ring.length].n,
        b = sides[i].n,
        sharp = 1 - (a[0] * b[0] + a[1] * b[1]),
        /* 露在外面的角磨得最圆 */
        out = s.bare?.(a) || s.bare?.(b),
        luck = [nip(), nip(), nip(), nip()],
        /* 多半顺着墙面磨圆，少数斜着崩掉一块 */
        chip = luck[1] < 0.25,
        t = chip ? 0.6 + 0.35 * luck[2] : 0.25 + 0.25 * luck[2],
        deep = (chip ? 0.012 + 0.01 * luck[3] : 0.009 + 0.011 * luck[3]) * (out ? 1.5 : 1) * small * s.worn;
      /* 越尖的角越容易崩。几米外小的看不出来 */
      if (luck[0] > (0.25 + 0.5 * sharp + (out ? 0.5 : 0)) * s.worn || (detail && deep < 0.013)) return;
      const n = new T.Vector3(a[0] + b[0], a[1] + b[1], 0)
        .normalize()
        .multiplyScalar(Math.cos(t))
        .addScaledVector(face, Math.sin(t))
        .normalize();
      cuts.push({ n, d: n.x * p[0] + n.y * p[1] + n.z * at(p) - deep });
    });
  }
  if (s.blind) cuts.push({ n: new T.Vector3(0, 0, -1), d: s.back });
  const b = carve([half, half, Math.max(s.front, s.back) * 1.25 + 0.03], cuts);
  const flat = s.snug ? b.faces.filter((f) => Math.abs(f.n.z) < 1e-6) : [],
    span = ({ ring }: Block["faces"][number]) =>
      Math.max(
        ...ring.map((k, i) => {
          const [p, q] = [b.points[k], b.points[ring[(i + 1) % ring.length]]];
          return Math.hypot(p.x - q.x, p.y - q.y);
        }),
      ),
    hidden = flat.filter((f) => s.snug!([f.n.x, f.n.y])),
    /* 四周全埋住的，留最窄的那面：前后两层皮连在一起，才还是一块石头 */
    spare =
      hidden.length === flat.length && flat.length
        ? hidden.reduce((m, f) => (span(f) < span(m) ? f : m))
        : undefined,
    buried = hidden.filter((f) => f !== spare);
  return {
    points: b.points,
    faces: b.faces.filter((f) => !(s.blind && f.n.z < -0.9) && !buried.includes(f)),
    buried,
    cuts,
  };
};
/** 每条边朝外的方向、离原点多远 */
const sidesOf = (ring: Ring) =>
  ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) return [];
    const n: P2 = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    return [{ n, d: n[0] * a[0] + n[1] * a[1] }];
  });
/** 削浅边。两个面几乎平行时会飞出一根刺：换个种子再来，实在不行就不要浅边 */
const cut = (b: Block, o: Parameters<typeof chisel>[1], into: Solid) => {
  let far = 0;
  for (const f of b.faces)
    for (const i of f.ring) far = Math.max(far, ...b.points[i].toArray().map(Math.abs));
  for (let k = 0; k < 5 && o.bevel > 0; k++) {
    const made = chisel(b, { ...o, seed: o.seed + k * 101 });
    if (made.pos.every((v) => Math.abs(v) < far + o.bevel * 0.4)) return into.add(made);
  }
  return into.add(chisel(b, { ...o, bevel: 0 }));
};
/** 造一块墙石。原点在 ring 的原点，x 顺着墙，y 朝上，z 朝外 */
export const rock = (s: Rock, c: RockInk, detail: 0 | 1 | 2, into = new Solid()): Solid => {
  const base = ink(c.base),
    light = ink(c.light),
    shade = ink(c.shade),
    edge = ink(c.edge),
    soil = ink(c.seam),
    F = Math.min(s.front, s.blind ? s.front : s.back),
    /** 露在外面的那几条边离原点多远：那里不是缝，不压暗 */
    bare = sidesOf(s.ring).filter((e) => s.bare?.(e.n)),
    one = (q: Rock, d: 0 | 1 | 2, tone: number, out: Solid, open: (p: T.Vector3) => number) => {
      const body = shape(q, d);
      if (body.buried.length)
        chisel(
          { points: body.points, faces: body.buried },
          { stuff: "plaster", bevel: 0, seed: 1, face: () => soil, open: () => 0.72 },
          out,
        );
      cut(
        body,
        {
          stuff: "stone",
          /* 面是平的，只留一点点圆：太圆就鼓成袋子 */
          round: 0.2,
          bevel: d === 2 ? 0 : q.bevel,
          seed: q.seed * 7 + 3,
          face: (n, _, luck) =>
            blend(
              blend(base, light, smooth(0.05, 0.95, n.y) * 0.9),
              shade,
              smooth(0.05, -0.8, n.y) * 0.5,
            ).multiplyScalar((0.96 + luck * 0.08) * tone),
          edge: (n, _, luck) => blend(edge, base, 0.3 + luck * 0.35 + smooth(0.2, -0.6, n.y) * 0.35),
          open,
        },
        out,
      );
      return body.cuts;
    };
  const cuts = one(s, detail, 1, into, (p) =>
    bare.some((e) => e.n[0] * p.x + e.n[1] * p.y > e.d - 0.022)
      ? 1
      : 1 - 0.3 * smooth(0.002, 0.02, F - Math.abs(p.z)),
  );
  if (detail < 2)
    s.pins?.forEach((ring, i) => {
      const [u, v] = middle(ring),
        l = new Solid();
      one(
        {
          ...s,
          ring: shift(ring, -u, -v),
          front: s.front - 0.004,
          back: s.back - 0.004,
          pins: undefined,
          cuts: undefined,
          seed: s.seed * 3 + i + 1,
        },
        2,
        dice(s.seed * 5 + i).of(0.88, 1),
        l,
        () => 0.94,
      );
      into.add(l, place([u, v, 0]));
    });
  /* 缝底的土：和石头一样大，整片往下挪一点。上面那条缝归上面那块管，墙头上就不会冒出一道土边 */
  for (const q of s.blind ? [1] : [1, -1]) {
    const z = q * ((q > 0 ? s.front : s.back) - DEEP);
    for (const bed of [s.ring, ...(s.snug ? (s.pins ?? []) : []), ...(s.fill ?? [])]) {
      /* 露在外面的那几边（没有邻居的，四边都算），土照着石头在这个深度的截面收进去，不从削过的棱后面冒出来。
         磨损还会把棱再吃掉几毫米，朝上的、露着的多收一点 */
      const ring = (bed === s.ring ? cuts : (s.cuts ?? []))
          .map(({ n, d }) => {
            const flat = Math.hypot(n.x, n.y),
              open = bare.some((e) => e.n[0] * n.x + e.n[1] * n.y > 0.35 * flat);
            return { n, d, less: open || n.y > 0.35 * flat ? 0.009 : 0.007, open };
          })
          .filter((k) => !s.snug || k.open)
          .reduce(
            (g, { n, d, less }) => (g.length ? clip(g, n.x, n.y, d - n.z * z - less) : g),
            shift(bed, 0, -0.003),
          ),
        ids = ring.map(([x, y]) =>
          into.put({ p: [x, y, z], n: [0, 0.3, q * 0.95], ink: soil, skin: [x, y], open: 0.9 }, "plaster", 1),
        );
      for (let i = 1; i + 1 < ids.length; i++)
        if (q > 0) into.tri(ids[0], ids[i], ids[i + 1]);
        else into.tri(ids[0], ids[i + 1], ids[i]);
    }
  }
  return into;
};
