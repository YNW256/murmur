import * as T from "three";
import { dice, Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { Detail } from "../../engine/things/types";

/** 轮廓上的一个拐点：离轴多远、多高 */
export type Step = {
  r: number;
  y: number;
  /** 这一圈棱上的浅边多宽，米。不写就和竖棱一样 */ edge?: number;
  /** 从这里到下一个拐点这一段，竖棱的浅边多宽。平的顶面写 0 */ rib?: number;
  /** 这一段叫什么，上色时用 */ tag?: string;
};
type Paint = (n: T.Vector3, at: T.Vector3, luck: number, tag: string) => T.Color;
export type TurnShape = {
  /** 轮廓：从外面底下往上走，到顶再往里、往下。这样每一段的外侧都朝外 */ steps: Step[];
  /** 一圈分成几瓣 */ sides: number;
  /** 竖棱上的浅边多宽，米 */ rib: number;
  /** 瓣和瓣之间的缝多深，米。木桶的木条、草编的绳圈用 */ groove?: number;
  /** 缝里的颜色 */ seam?: T.Color;
  /** 每个角歪多少，占半径的几成 */ wobble?: number;
  /** 再把每个角推一推：弯、撑开、压扁 */ bend?(p: T.Vector3, step: number, side: number): void;
  face: Paint;
  /** 横棱 */ edge: Paint;
  /** 第几道竖棱另用什么颜色，不写就和横棱一样 */ ribInk?(side: number, base: T.Color, tag: string): T.Color;
  /** 有多敞亮 */ open?(p: T.Vector3, tag: string): number;
  stuff: Stuff;
  /** 明暗有多圆：0 每一瓣平平的，1 完全圆 */ round?: number;
  /** 同一瓣从下到上用一个颜色、一套木纹 */ stave?: boolean;
  /** 拉坯、旋出来的圆东西（陶罐、铁皮罐）：一瓣瓣之间没有棱，整个是圆的；口沿、底边这些写了 edge 的才有浅边 */ thrown?: boolean;
  seed: number;
  spin?: number;
  /** 哪一级：1 缝只画一道深色，2 不要浅边和缝 */ detail?: Detail;
};
const V = (p: T.Vector3): V3 => [p.x, p.y, p.z];

/**
 * 车削：一条轮廓绕竖轴转一圈，分成几瓣大块面，竖棱和横棱上都削出一道浅边。
 * 圆桶、花盆、灯笼顶、铁箍、车轮都是它。返回每个拐点一圈的角，封口、贴年轮时接着用。
 */
export const turn = (s: TurnShape, into = new Solid()): T.Vector3[][] => {
  const { steps, sides, seed } = s,
    r = dice(seed),
    wobble = s.wobble ?? 0.03,
    round = s.round ?? 0.4,
    /* 四五个面的是方料，七八个面往上才当圆的看 */
    tube = Math.min(1, Math.max(0, (sides - 5) / 3)),
    last = steps.length - 1,
    plain = s.detail === 2,
    groove = s.detail ? 0 : (s.groove ?? 0),
    drawn = s.groove && s.detail === 1 ? s.seam : undefined,
    /* 石头的棱归 kit/wear.ts 管 */
    bare = plain || s.stuff === "stone",
    ribOf = (i: number) => (bare || s.thrown ? 0 : (steps[i].rib ?? s.rib)),
    edgeOf = (i: number) => (bare || i === 0 || i === last ? 0 : (steps[i].edge ?? s.rib)),
    tagOf = (i: number) => steps[i].tag ?? "",
    corners = steps.map((q, i) =>
      Array.from({ length: sides }, (_, j) => {
        const a = (s.spin ?? 0) + ((j + (r.at(j + 900) - 0.5) * wobble * 5) / sides) * Math.PI * 2,
          far = q.r * (1 + (r.at(j * 13 + i * 71) - 0.5) * wobble * 2),
          p = new T.Vector3(
            Math.cos(a) * far,
            q.y + (r.at(j * 17 + i * 53 + 400) - 0.5) * wobble * q.r,
            Math.sin(a) * far,
          );
        s.bend?.(p, i, j);
        return p;
      }),
    );
  let run = 0;
  const cells = Array.from({ length: last }, (_, i) => {
    const row = Array.from({ length: sides }, (_, j) => {
        const k = (j + 1) % sides,
          A = corners[i][j],
          B = corners[i][k],
          C = corners[i + 1][k],
          D = corners[i + 1][j],
          tall = (A.distanceTo(D) + B.distanceTo(C)) / 2,
          low = A.distanceTo(B),
          high = D.distanceTo(C),
          shy = Math.min(1, (0.7 * tall) / Math.max(1e-9, edgeOf(i) + edgeOf(i + 1))),
          v = [(edgeOf(i) * shy) / tall, 1 - (edgeOf(i + 1) * shy) / tall],
          at = (right: boolean, t: number) => {
            const u = Math.min(0.4, ribOf(i) / Math.max(1e-6, low + (high - low) * t));
            return A.clone()
              .lerp(D, t)
              .lerp(B.clone().lerp(C, t), right ? 1 - u : u);
          };
        return {
          n: new T.Vector3().crossVectors(C.clone().sub(A), B.clone().sub(D)).normalize(),
          mid: A.clone().add(B).add(C).add(D).multiplyScalar(0.25),
          tall,
          /* 底下、上头各多宽 */ wide: [low, high],
          v,
          /* 左下、左上、右上、右下 */
          p: [at(false, v[0]), at(false, v[1]), at(true, v[1]), at(true, v[0])],
        };
      }),
      from = run;
    run += row[0].tall;
    return { row, from };
  });
  /** 面自己的朝向，往“绕着轴是圆的”那边掰一点 */
  const soft = (n: T.Vector3, p: T.Vector3, k: number) => {
      const flat = Math.hypot(n.x, n.z),
        far = Math.hypot(p.x, p.z);
      if (flat < 0.05 || far < 1e-5) return n.clone();
      const q = ((n.x * p.x + n.z * p.z < 0 ? -1 : 1) * flat) / far;
      return n
        .clone()
        .lerp(new T.Vector3(p.x * q, n.y, p.z * q), k)
        .normalize();
    },
    open = s.open ?? (() => 1),
    strip = (q: T.Vector3[], n: T.Vector3, c: T.Color, tag: string, shut = 1) => {
      if (q[0].distanceToSquared(q[3]) + q[1].distanceToSquared(q[2]) < 1e-10) return;
      if (q[0].distanceToSquared(q[1]) + q[2].distanceToSquared(q[3]) < 1e-10) return;
      const ids = q.map((p) =>
        into.put({ p: V(p), n: V(n), ink: c, skin: [0, 0], open: open(p, tag) * shut, edge: 1 }, s.stuff),
      );
      into.quad(ids[0], ids[1], ids[2], ids[3]);
    };
  /** 平躺着的一圈（车轮的轮圈、桶口）：木纹顺着圈走，不是一道道朝着轴心 */
  const grainOf = (c: (typeof cells)[number]["row"][number], [x, y]: [number, number]): [number, number] =>
    Math.abs(c.n.y) > 0.8 && c.wide[0] + c.wide[1] > 2.4 * c.tall ? [y, x] : [x, y];
  const luckOf = (i: number, j: number) => r.at(5000 + j + (s.stave ? 0 : i * 97)),
    colours = cells.map(({ row }, i) => row.map((c, j) => s.face(c.n, c.mid, luckOf(i, j), tagOf(i)))),
    /**
     * 同一瓣上下两截之间没有削棱，就是同一块料弯过去：接头那里的朝向、颜色取两边的正中，不然横着一道硬边，像断成两截。
     * i 是第几个拐点；拐得急的（桩头削的斜边、桶口往里翻）还是两个面，不然雪会积到桩身上
     */
    bends = (i: number, j: number) =>
      !!s.stave &&
      i > 0 &&
      i < last &&
      !edgeOf(i) &&
      tagOf(i) === tagOf(i - 1) &&
      cells[i - 1].row[j].n.dot(cells[i].row[j].n) > 0.86;
  /* 整个圆的：每个点的朝向、颜色都按它在圆面上的位置算，左右上下全接得上 */
  if (s.thrown)
    cells.forEach(({ row, from }, i) =>
      row.forEach((c, j) => {
        const ids = c.p.map((p, k) => {
          const top = k === 1 || k === 2,
            level = top ? i + 1 : i,
            next =
              level > 0 && level < last && !edgeOf(level) ? cells[top ? i + 1 : i - 1].row[j].n : undefined,
            n = soft(next && next.dot(c.n) > 0.4 ? c.n.clone().add(next).normalize() : c.n, p, 1);
          return into.put(
            {
              p: V(p),
              n: V(n),
              ink: s.face(n, p, 0.5, tagOf(i)),
              skin: [(j + (k > 1 ? 1 : 0)) * c.wide[top ? 1 : 0], from + (top ? c.tall : 0)],
              open: open(p, tagOf(i)),
              round: 1,
            },
            s.stuff,
            1 + (seed % 991),
          );
        });
        into.quad(ids[0], ids[1], ids[2], ids[3]);
      }),
    );
  else
    cells.forEach(({ row, from }, i) =>
      row.forEach((c, j) => {
        const x = j * 0.31,
          ends = [i, i + 1].map((k) => {
            if (!bends(k, j)) return { n: c.n, colour: colours[i][j] };
            const o = k > i ? i + 1 : i - 1;
            return {
              n: c.n.clone().add(cells[o].row[j].n).normalize(),
              colour: colours[i][j].clone().lerp(colours[o][j], 0.5),
            };
          }),
          ids = c.p.map((p, k) =>
            into.put(
              {
                p: V(p),
                n: V(soft(ends[k === 1 || k === 2 ? 1 : 0].n, p, round)),
                ink: ends[k === 1 || k === 2 ? 1 : 0].colour,
                /* 从正中往两边量：上下两截宽窄不一样，木纹也接得上 */
                skin: grainOf(c, [
                  x + (k > 1 ? 0.5 : -0.5) * c.wide[k === 1 || k === 2 ? 1 : 0],
                  from + (k === 1 || k === 2 ? c.tall : 0),
                ]),
                open: open(p, tagOf(i)),
                round: tube,
              },
              s.stuff,
              1 + ((seed * 7 + j * 5 + (s.stave ? 0 : i * 31)) % 991),
            ),
          );
        into.quad(ids[0], ids[1], ids[2], ids[3]);
      }),
    );
  if (plain) return corners;
  /* 横棱 */
  for (let i = 1; i < last; i++)
    for (let j = 0; j < sides; j++) {
      const a = cells[i - 1].row[j],
        b = cells[i].row[j],
        n = a.n.clone().add(b.n).normalize(),
        tag = tagOf(i);
      strip(
        [a.p[1], b.p[0], b.p[3], a.p[2]],
        soft(n, corners[i][j], 0.2),
        s.edge(n, b.p[0], r.at(j + i * 41), tag),
        tag,
      );
    }
  /* 竖棱：沿着轮廓一站一站往上接，拐角处自然就补上了 */
  for (let j = 0; j < sides; j++) {
    const before = (j + sides - 1) % sides,
      stops = cells.flatMap(({ row }, i) =>
        [0, 1].map((top) => {
          const a = row[before],
            b = row[j],
            n = a.n.clone().add(b.n).normalize(),
            L = a.p[top ? 2 : 3],
            R = b.p[top ? 1 : 0];
          if (!groove) return { i, n, line: [L, R] };
          const deep = ribOf(i) ? groove : 0,
            at = corners[i][j].clone().lerp(corners[i + 1][j], b.v[top]),
            lip = (p: T.Vector3) =>
              p
                .clone()
                .lerp(at, 0.5)
                .addScaledVector(n, -deep * 0.3);
          return { i, n, line: [L, lip(L), at.addScaledVector(n, -deep), lip(R), R] };
        }),
      );
    for (let k = 0; k + 1 < stops.length; k++) {
      const a = stops[k],
        b = stops[k + 1],
        tag = tagOf(b.i),
        n = a.n.clone().add(b.n).normalize(),
        base = s.edge(n, a.line[0], r.at(j * 7 + 77), tag),
        colour = drawn ?? s.ribInk?.(j, base, tag) ?? base;
      for (let q = 0; q + 1 < a.line.length; q++) {
        const dark = groove > 0 && (q === 1 || q === 2);
        strip(
          [a.line[q], b.line[q], b.line[q + 1], a.line[q + 1]],
          n,
          dark && s.seam ? s.seam : colour,
          tag,
          dark ? 0.85 : 1,
        );
      }
    }
  }
  return corners;
};

/**
 * 车出来的东西表面上的一点：给高度和角度，返回位置和朝外的方向。贴苔藓、挂东西用。
 * rows 是 turn 返回的角，只取外面那几圈，从下到上
 */
export const onTurned = (rows: T.Vector3[][]) => {
  const sides = rows[0].length,
    whole = Math.PI * 2,
    angle = (p: T.Vector3) => Math.atan2(p.z, p.x);
  return (y: number, a: number) => {
    let i = 0;
    while (i < rows.length - 2 && rows[i + 1][0].y < y) i++;
    const low = rows[i],
      high = rows[i + 1],
      t = Math.min(1, Math.max(0, (y - low[0].y) / (high[0].y - low[0].y)));
    let j = 0,
      k = 0;
    for (let q = 0; q < sides; q++) {
      const from = angle(low[q]),
        wide = (angle(low[(q + 1) % sides]) - from + whole * 2) % whole,
        d = (a - from + whole * 2) % whole;
      if (d <= wide) {
        j = q;
        k = d / wide;
        break;
      }
    }
    const n = (j + 1) % sides,
      p = low[j].clone().lerp(high[j], t).lerp(low[n].clone().lerp(high[n], t), k);
    return { p, n: new T.Vector3(Math.cos(a), 0, Math.sin(a)) };
  };
};

/** 把立着做好的一根沿着弯线弯过去：y 从 0 到 tall 对应弯线从头到尾。弯木杆、弯柄、提手用 */
export const warp = (o: Solid, path: T.Vector3[], tall: number): Solid => {
  const curve = new Curve(path),
    rows = 24,
    frames = curve.computeFrenetFrames(rows, false),
    p = new T.Vector3(),
    out = new T.Vector3();
  for (let i = 0; i < o.pos.length; i += 3) {
    const t = o.pos[i + 1] / tall,
      k = Math.min(rows, Math.max(0, Math.round(t * rows))),
      /* 弯线的法线、切线、副法线当作新的 x、y、z */
      [x, y, z] = [frames.normals[k], frames.tangents[k], frames.binormals[k]],
      put = (l: number[], mid?: T.Vector3) => {
        const up = mid ? 0 : l[i + 1];
        out
          .set(0, 0, 0)
          .addScaledVector(x, l[i])
          .addScaledVector(y, up)
          .addScaledVector(z, -l[i + 2]);
        if (mid) out.add(mid);
        [l[i], l[i + 1], l[i + 2]] = [out.x, out.y, out.z];
      },
      over = o.pos[i + 1] - Math.min(tall, Math.max(0, o.pos[i + 1]));
    curve.getPointAt(Math.min(1, Math.max(0, t)), p).addScaledVector(y, over);
    put(o.pos, p);
    put(o.nor);
  }
  return o;
};
