import * as T from "three";
import type { PlantSet } from "../params";
import { PLOT } from "../plot";
import { shared } from "../material/shared";
import { changedFeet } from "../things/feet";
import type { Foot } from "../things/types";
import { plantRadius, plantVisible, type Plant } from "./layout";

const W = 384,
  H = 258;
/** 花、灌木和摆的东西脚下那一小片暗，和太阳无关。画成一张图，地面、草和植物自己都来查。红：花和长在草里的灌木；绿：石头、树、墙 */
export class ContactShade {
  readonly pixels = new Uint8Array(W * H * 2);
  private texture = new T.DataTexture(this.pixels, W, H, T.RGFormat);
  constructor() {
    this.texture.minFilter = this.texture.magFilter = T.LinearFilter;
    this.texture.needsUpdate = true;
    shared.uContactMap.value = this.texture;
  }
  touch() {
    this.texture.needsUpdate = true;
  }
  /** 摆了哪些东西 */
  feet: Foot[] = [];
  private last?: [Plant[], PlantSet];
  /** 图上现在画着的是哪些脚 */ private drawn: Foot[] = [];
  /** 图上已经是这些脚了 */
  shows(feet: Foot[]) {
    return this.drawn === feet;
  }
  /** 东西变了：花和灌木还是上次那些，只重画动过的那几只脚碰得到的一块 */
  tread(feet: Foot[]) {
    this.feet = feet;
    const was = this.drawn;
    if (!this.last || feet === was) return;
    const moved = changedFeet(was, feet);
    this.drawn = feet;
    if (!moved.length) return;
    /* 灌木和花画在同一层，几棵叠着时取最深的，得一起重画 */
    if (moved.some((f) => f.leafy)) return this.update(...this.last);
    let box: Box | undefined;
    for (const q of moved.map(boxOf))
      if (q)
        box = box
          ? {
              i0: Math.min(box.i0, q.i0),
              i1: Math.max(box.i1, q.i1),
              j0: Math.min(box.j0, q.j0),
              j1: Math.max(box.j1, q.j1),
            }
          : q;
    if (!box) return;
    for (let j = box.j0; j <= box.j1; j++)
      for (let i = box.i0; i <= box.i1; i++) this.pixels[(j * W + i) * 2 + 1] = 0;
    for (const f of feet) this.foot(f, box);
    this.touch();
  }
  update(plants: Plant[], s: PlantSet) {
    this.last = [plants, s];
    this.drawn = this.feet;
    shared.uContactDark.value = s.baseShadow;
    this.pixels.fill(0);
    for (const f of this.feet) this.foot(f);
    for (const p of [
      ...plants
        .filter((p) => plantVisible(p.kind, s))
        .map((p) => ({ x: p.x, z: p.z, wide: plantRadius(p, s) })),
      ...this.feet.flatMap(({ x, z, leafy }) => (leafy ? [{ x, z, wide: leafy }] : [])),
    ]) {
      const r = Math.max(0.015, p.wide * 0.65 * s.baseShadowRadius),
        col = (x: number) => (x / PLOT.width + 0.5) * W,
        row = (z: number) => (z / PLOT.depth + 0.5) * H;
      for (let j = Math.max(0, Math.floor(row(p.z - r))); j <= Math.min(H - 1, Math.ceil(row(p.z + r))); j++)
        for (
          let i = Math.max(0, Math.floor(col(p.x - r)));
          i <= Math.min(W - 1, Math.ceil(col(p.x + r)));
          i++
        ) {
          const x = ((i + 0.5) / W - 0.5) * PLOT.width,
            z = ((j + 0.5) / H - 0.5) * PLOT.depth,
            u = (x - p.x) / r,
            v = (z - p.z) / (r * 0.88),
            d = Math.sqrt(u * u + v * v);
          /* 几棵叠在一起时取最深的，不累加 */
          if (d < 1)
            this.pixels[(j * W + i) * 2] = Math.max(
              this.pixels[(j * W + i) * 2],
              Math.round((1 - d * d) ** 3 * 255),
            );
        }
    }
    this.touch();
  }
  /** 椭圆里面全暗，往外一圈慢慢淡掉。within 是只画这一块 */
  private foot(f: Foot, within: Box = WHOLE) {
    const box = boxOf(f);
    if (!box) return;
    const w = fringe(f),
      { rx, rz } = f,
      least = Math.min(rx, rz),
      dark = f.dark! * 255,
      c = Math.cos(f.yaw ?? 0),
      s = Math.sin(f.yaw ?? 0),
      j1 = Math.min(box.j1, within.j1),
      i1 = Math.min(box.i1, within.i1);
    for (let j = Math.max(box.j0, within.j0); j <= j1; j++) {
      const dz = ((j + 0.5) / H - 0.5) * PLOT.depth - f.z;
      for (let i = Math.max(box.i0, within.i0); i <= i1; i++) {
        const dx = ((i + 0.5) / W - 0.5) * PLOT.width - f.x,
          p = (dx * c - dz * s) / rx,
          q = (dx * s + dz * c) / rz,
          gap = (Math.sqrt(p * p + q * q) - 1) * least;
        if (gap >= w) continue;
        const t = Math.min(1, 1 - gap / w),
          k = (j * W + i) * 2 + 1,
          v = Math.round(t * t * dark);
        if (v > this.pixels[k]) this.pixels[k] = v;
      }
    }
  }
}
/** 图上的一块，含两头 */
type Box = { i0: number; i1: number; j0: number; j1: number };
const WHOLE: Box = { i0: 0, i1: W - 1, j0: 0, j1: H - 1 };
/** 这只脚连同外面淡掉的一圈，碰得到图上哪一块。碰不到就没有 */
const boxOf = (f: Foot): Box | undefined => {
  if (!f.dark || f.leafy) return undefined;
  const R = Math.max(f.rx, f.rz) + fringe(f),
    col = (x: number) => (x / PLOT.width + 0.5) * W,
    row = (z: number) => (z / PLOT.depth + 0.5) * H,
    i0 = Math.max(0, Math.floor(col(f.x - R))),
    i1 = Math.min(W - 1, Math.ceil(col(f.x + R))),
    j0 = Math.max(0, Math.floor(row(f.z - R))),
    j1 = Math.min(H - 1, Math.ceil(row(f.z + R)));
  return i1 < i0 || j1 < j0 ? undefined : { i0, i1, j0, j1 };
};
/** 暗从脚边往外散多宽：东西越大越宽 */
export const fringe = (f: Foot) => 0.07 + 0.6 * Math.min(0.45, Math.min(f.rx, f.rz));
