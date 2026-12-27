/** 地块的侧面：一圈泥土，从沿口接着顶面往下弯，鼓出来一点，再慢慢收进去，底下是圆的。像手里团出来的一块，不是切出来的 */
import * as T from "three";
import type { GroundSet, RuleSet } from "../params";
import { PLOT, STUDY } from "../plot";
import { valueNoise } from "../random";
import type { Land } from "../land";
import { bareField } from "./field";
import { paintGround } from "./paint";

/** 沿口上均匀的一串点：on 是这里垂着多少草，cross 是有没有路、水从这里铺出去 */
export type Rim = { x: number; z: number; on: number; cross: number }[];
const /** 沿口鼓出来多少，米 */ BELLY = 0.042,
  /** 底下收进去多少 */ TUCK = 0.15,
  /** 有草盖着的地方往里退多少，躲在衬底后面 */ HIDE = 0.024,
  /** 沿口那一弯、下面那一弯，各分几段 */ LIP = 9,
  FLANK = 13;

/** 三次贝塞尔的一点和走向：p 是四个控制点，平的（朝外、朝上） */
const curve = (p: number[], t: number) => {
  const u = 1 - t,
    at = (k: number) =>
      u * u * u * p[k] + 3 * u * u * t * p[k + 2] + 3 * u * t * t * p[k + 4] + t * t * t * p[k + 6],
    way = (k: number) =>
      u * u * (p[k + 2] - p[k]) + 2 * u * t * (p[k + 4] - p[k + 2]) + t * t * (p[k + 6] - p[k + 4]);
  return [at(0), at(1), way(0), way(1)];
};
/** 沿口一圈的数，在 t 处取前后各 wide 那么长的平均：草到没草、路到没路，侧面都是慢慢变过去的 */
const eased = (rim: Rim, key: "on" | "cross", t: number, wide: number) => {
  const n = rim.length;
  let sum = 0,
    all = 0;
  for (let k = Math.ceil((t - wide) * n); k <= (t + wide) * n; k++) {
    const w = 1 - Math.abs(k / n - t) / wide;
    sum += rim[((k % n) + n) % n][key] * w;
    all += w;
  }
  return all ? sum / all : rim[Math.round(t * n) % n][key];
};

/**
 * 侧面的网格。每一圈从上往下：先藏一排在地面底下（接缝就不会漏光），沿口一弯，下面一弯，底。
 *   aRim  xy 是查顶面颜料的位置：从沿口往里对折回去，所以颜料在沿口上是连着的；z 是从沿口往下走了多远，米
 *   uv    x 绕一圈走到哪，正好接得上；y 走到几成，0 是沿口，1 是底
 */
export const sideGeometry = (land: Land, r: RuleSet, rim: Rim, seed: number) => {
  const steps = land.steps(),
    foot = land.flat ? 0 : land.s.depth,
    brow = land.brow,
    tall = 0.245 + (Math.round(r.rows) * r.drop * 0.87) / 100,
    round = land.around,
    /* 泥土的颜料是镜像着一块块接下去的，绕一圈要正好是双数块 */
    lap = Math.max(1, Math.round(round / STUDY.width / 2)) * 2,
    pos: number[] = [],
    nor: number[] = [],
    way: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    K = LIP + FLANK + 3;
  steps.push({ ...steps[0], t: 1 });
  steps.forEach((p, i) => {
    const on = r.rows ? eased(rim, "on", p.t, 0.11 / round) : 0,
      cross = Math.min(1, eased(rim, "cross", p.t, 0.2 / round) * 1.6),
      /* 一圈下来有胖有瘦，不是机器压出来的 */
      wave = valueNoise(p.x * 1.7 + 9, p.z * 1.7 + 4, seed) * 2 - 1,
      slow = valueNoise(p.x * 0.8 + 3, p.z * 0.8 + 8, seed + 1) * 2 - 1,
      belly = BELLY * (1 + 0.45 * wave) * Math.cos(brow) ** 0.6 * (1 - cross) + 0.003,
      out = belly + (-HIDE - belly) * Math.min(1, on * 1.1),
      high = tall * (1 + 0.1 * slow + 0.05 * wave),
      hip = high * 0.34,
      tuck = belly - TUCK * (1 + 0.2 * wave),
      /* 沿口那一弯先顺着坡的方向走出去，再转成竖直 */
      reach = Math.max(0.012, Math.min(0.06, belly * 1.2)),
      lip = [0, 0, Math.cos(brow) * reach, -Math.sin(brow) * reach, out, -hip * 0.45, out, -hip],
      /* 草帘底下露出来的那一截，和没草的地方一样鼓 */
      flank = [out, -hip, out, -hip - (high - hip) * 0.5, tuck + 0.09, -high, tuck, -high];
    let gone = 0,
      was = [0, 0];
    /* 往里收得比圆角还多时，两条边在拐角上会互相穿过去，所以谁也不许越过对面那条边收到的地方 */
    const within = (v: number, most: number) => Math.min(most, Math.max(-most, v)),
      put = (o: number, y: number, no: number, ny: number, far = gone, v = Math.min(1, -y / high)) => {
        pos.push(
          within(p.x + p.nx * o, PLOT.width / 2 + o),
          y - foot,
          within(p.z + p.nz * o, PLOT.depth / 2 + o),
        );
        const l = Math.hypot(no, ny) || 1;
        nor.push((p.nx * no) / l, ny / l, (p.nz * no) / l);
        const back = Math.min(1.2, far) + land.pull;
        way.push(p.x - p.nx * back, p.z - p.nz * back, far);
        uv.push(p.t * lap, v);
      };
    put(-0.016, 0.016 * Math.tan(brow) - 0.003, Math.sin(brow), Math.cos(brow));
    for (const [q, n] of [
      [lip, LIP],
      [flank, FLANK],
    ] as const)
      for (let k = q === lip ? 0 : 1; k <= n; k++) {
        /* 起头密一点，弯得最急的就在那儿 */
        const [o, y, dx, dy] = curve(q, q === lip ? (k / n) ** 1.3 : k / n);
        gone += Math.hypot(o - was[0], y - was[1]);
        was = [o, y];
        put(o, y, -dy, dx);
      }
    put(-PLOT.depth / 2, -high - 0.004, 0, -1);
    if (i + 1 < steps.length)
      for (let k = 0; k + 1 < K; k++) {
        const a = i * K + k,
          b = a + K;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("aRim", new T.Float32BufferAttribute(way, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
};

/** 泥土的颜料：和地面同一种画法，只取泥土那一路颜色。颜色没变就接着用。凑近看草时一面也看不见，所以先不画 */
let soil: { key: string; map: T.CanvasTexture; paint(): void } | undefined;
export const soilOf = (g: GroundSet) => {
  const key = JSON.stringify(g);
  if (soil?.key === key) return soil;
  const old = soil?.map,
    canvas = document.createElement("canvas"),
    map = new T.CanvasTexture(canvas);
  let painted = false;
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  /* 旧的外沿可能还在退场，过一会儿再释放 */
  if (old) setTimeout(() => old.dispose(), 5000);
  return (soil = {
    key,
    map,
    paint() {
      if (painted) return;
      painted = true;
      paintGround(canvas, g, bareField(g), { x: 0, y: 0, width: 24, height: 4 });
      map.needsUpdate = true;
    },
  });
};
