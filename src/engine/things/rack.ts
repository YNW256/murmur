import * as T from "three";
import { panesOf } from "../kit/glazing";
import { DRAWN } from "../material/shared";
import { Depot, Roster, type Entry } from "./crowd";
import { Quilt } from "./quilt";
import type { Shape } from "./shapes";
import type { Skin } from "./types";

const BARE: Skin = [0, 0];
/**
 * 用哪种材质画：硬的、软的、会转的，有布的那几块（硬的 cloth，软的 sail），长在草里的（lawn）。没给就不画。
 * shadow 是长在草里的那几丛投影用的：它们和花投在同一张图里
 */
export type Dress = {
  solid?: () => T.Material;
  leafy?: () => T.Material;
  wheel?: () => T.Material;
  cloth?: () => T.Material;
  sail?: () => T.Material;
  /** 画在路面上的颜料 */ paint?: () => T.Material;
  lawn?: () => T.Material;
  shadow?: () => T.Material;
  /** 两种玻璃：窗、透的。投影、灯影那几套不给，光就穿得过去 */ room?: () => T.Material;
  clear?: () => T.Material;
};
/** 透的玻璃最后画，排在水和雪柱后面、光晕前面 */
const CLEAR = 4,
  /** 路面上的颜料：地画好了才轮到它，在水面和别的透明东西前头 */ PAINT = 0.5;
/** 一个编号里并着两个：除以它余下的是 life/sway 那张图里的，商是 life/cloth 那张图里的 */
export const TAGS = 2048;
/** 一种网格，和用它的所有实例。硬的和软的摆在同样的地方，矩阵和颜色共用一份 */
type Mold = Entry & {
  meshes: T.InstancedMesh[];
  at: T.InstancedBufferAttribute;
  tint: T.InstancedBufferAttribute;
  room: number;
  /** 把放进来的每一块揉成一个数，用来看和上次一不一样 */ sum: number;
  was: number;
  /** 上次有几个 */ had: number;
  /** 不再等网格被扔掉的消息。不摘掉的话，网格还留着，这一整套就跟着放不掉 */ forget(): void;
};

/**
 * 画一遍要用的一套实例：哪种网格、各画几个、摆在哪。
 * 镜头一套，近处的影子一套，远处的影子一套，各挑各的东西，互不打扰。
 * 用法：begin，一块块 add，end。和上次一样的那几种不会重传给显卡。
 */
export class Rack {
  readonly group = new T.Group();
  /**
   * 合在一起画的（crowd.ts）那些零件，一种一个，记着用哪份网格、摆了几份、各在哪。不照它画，所以不在台上，
   * 不然挨个编着色器的人会替它们多编一份；要一种种看的（透视、量大小、测试）来这里找
   */
  readonly parts = new T.Group();
  private depot?: Depot;
  private roster?: Roster;
  private molds = new Map<Shape, Mold>();
  /** 现在画着多少个面 */ triangles = 0;
  /** 长在草里的要不要投影，和花的“投影”是同一个开关 */ casts = true;
  /** 只此一块的路面零件拼成的几张：石板按滑块分，一种滑块一张；颜料一张。投影子的那几套不画它们，就没有 */
  private laid = new Map<string, Quilt>();
  private paint?: Quilt;
  constructor(
    private dress: Dress,
    /** 是投影子、算灯影用的，不是给人看的 */ readonly dark = false,
    /** 哪块画布。不给就一种种分开画 */ canvas?: T.WebGLRenderer,
  ) {
    if (canvas) this.roster = new Roster((this.depot = Depot.of(canvas)), this.group);
    /* 每一块在哪都写在实例里，网格自己全在原点，不用每帧算几百遍位置 */
    this.group.updateMatrixWorld = () => {};
    if (dark || !dress.solid || !dress.paint) return;
    this.paint = new Quilt(this.group, dress.paint, PAINT);
  }
  begin() {
    for (const q of this.laid.values()) q.begin();
    this.paint?.begin();
    for (const m of this.molds.values()) {
      m.n = 0;
      m.sum = 7;
    }
  }
  /**
   * m 是十六个数的矩阵，grow 是长到几成，mark 是认得出这一块、这一刻样子的一个数。
   * pivot 是收走时往哪一点缩。后面三样藏在矩阵最下面那一行：画的时候只取乘出来的 xyz，那一行没人用。
   *   第一格  tag，会动的东西的编号，见 life/glsl-sway.ts
   *   二三格  skin，石面的两个数，见 kit/wear.ts
   *   第四格  high，原点离地多高（Put.split），负的是秆子多长；加了 1，不用的时候还是个正常的矩阵
   */
  add(
    s: Shape,
    m: ArrayLike<number>,
    tint: T.Color,
    grow: number,
    mark: number,
    tag = 0,
    pivot?: T.Vector3,
    skin: Skin = BARE,
    high = 0,
  ) {
    /* 太小的零件，远处那一级是空的 */
    if (!s.solid && !s.leafy) return;
    if (s.alone && this.paint)
      return (s.paint ? this.paint : this.laidOf(skin)).add(s, m, tint, grow, mark, pivot, skin[0]);
    let q = this.molds.get(s);
    if (!q || q.n >= q.room) q = this.widen(s, q);
    const a = q.at.array as Float32Array,
      c = q.tint.array as Float32Array,
      i = q.n++,
      o = i * 16;
    a.set(m, o);
    if (grow !== 1) {
      for (let k = 0; k < 12; k++) if (k % 4 < 3) a[o + k] *= grow;
      if (pivot) {
        a[o + 12] = pivot.x + (a[o + 12] - pivot.x) * grow;
        a[o + 13] = pivot.y + (a[o + 13] - pivot.y) * grow;
        a[o + 14] = pivot.z + (a[o + 14] - pivot.z) * grow;
      }
    }
    a[o + 3] = tag;
    [a[o + 11], a[o + 7]] = skin;
    a[o + 15] = 1 + high;
    c[i * 3] = tint.r;
    c[i * 3 + 1] = tint.g;
    c[i * 3 + 2] = tint.b;
    q.sum = (Math.imul(q.sum, 31) + mark) | 0;
  }
  /** 先把网格传给显卡，还不画。alone 传单独画的那几份 */
  send(s: Shape, alone: (g: T.BufferGeometry) => void) {
    for (const g of [s.solid, s.leafy])
      if (this.joins(s, g)) this.depot!.lodge(s, 0);
      else if (g) alone(g);
  }
  /** 能不能和别的零件合在一起画。画在路面上的颜料有自己的画法，单独画 */
  private joins(s: Shape, g?: T.BufferGeometry) {
    return !!g && !!this.depot && !s.paint && this.depot.fits(g);
  }
  private laidOf(skin: Skin) {
    const key = `${Math.floor(skin[0])}|${skin[1]}`;
    let q = this.laid.get(key);
    if (!q) {
      this.laid.set(key, (q = new Quilt(this.group, this.dress.solid!, DRAWN.solid, skin)));
      q.begin();
    }
    return q;
  }
  /** 收尾。返回和上次比有没有变 */
  end() {
    let changed = false;
    this.triangles = 0;
    for (const [s, q] of this.molds) {
      if (q.n !== q.had || q.sum !== q.was) {
        changed = true;
        q.had = q.n;
        q.was = q.sum;
        for (const m of q.meshes) {
          m.count = q.n;
          m.visible = q.n > 0;
        }
        for (const [b, k] of [
          [q.at, 16],
          [q.tint, 3],
        ] as const) {
          if (!q.n) continue;
          b.clearUpdateRanges();
          b.addUpdateRange(0, q.n * k);
          b.needsUpdate = true;
        }
        if (q.wears.length) this.roster!.put(s, q);
      } else if (q.wears.length) this.roster!.refresh(s, q);
      for (const m of q.meshes) {
        this.triangles += (m.geometry.index!.count / 3) * q.n;
        m.castShadow = this.casts && !!m.customDepthMaterial;
      }
    }
    for (const q of [...this.laid.values(), this.paint]) {
      if (!q) continue;
      if (q.end()) changed = true;
      this.triangles += q.triangles;
    }
    if (this.roster) {
      this.roster.settle();
      this.roster.casts = this.casts;
    }
    /* 滑块拖过去，一路留下好些没人用的 */
    if (this.laid.size > 6)
      for (const [key, q] of this.laid) {
        if (!q.idle) continue;
        q.clear();
        this.laid.delete(key);
      }
    return changed;
  }
  /** 全部收掉 */
  clear() {
    for (const q of this.laid.values()) q.clear();
    this.laid.clear();
    this.paint?.clear();
    for (const q of this.molds.values()) {
      q.forget();
      this.free(q);
    }
    this.molds.clear();
    this.roster?.clear();
  }
  private free(q: Mold) {
    for (const m of q.meshes) {
      m.removeFromParent();
      m.dispose();
    }
  }
  /** 装不下了，换个大的 */
  private widen(s: Shape, old?: Mold): Mold {
    const room = old ? old.room * 2 : 8,
      at = new T.InstancedBufferAttribute(new Float32Array(room * 16), 16),
      tint = new T.InstancedBufferAttribute(new Float32Array(room * 3), 3),
      { dress } = this,
      wears: Mold["wears"] = [],
      make = (
        g: T.BufferGeometry | undefined,
        material: (() => T.Material) | undefined,
        order = 0,
        /** 用的是谁的点 */ of = g,
      ) => {
        if (!g || !material) return [];
        const m = new T.InstancedMesh(g, material(), 0);
        m.instanceMatrix = at;
        m.instanceColor = tint;
        /* 转着的帆又薄又斜，影子落在自己身上全是锯齿，干脆不接 */
        m.receiveShadow = !s.spins;
        if (s.lawn && dress.shadow) m.customDepthMaterial = dress.shadow();
        m.frustumCulled = false;
        m.renderOrder = order;
        m.userData.level = s.level;
        if (this.joins(s, of)) {
          wears.push({
            g,
            wear: { material: m.material, order, shadow: m.customDepthMaterial, bare: s.spins },
          });
          this.parts.add(m);
        } else this.group.add(m);
        return [m];
      };
    let forget = old?.forget;
    if (old) {
      (at.array as Float32Array).set(old.at.array);
      (tint.array as Float32Array).set(old.tint.array);
      this.free(old);
    } else {
      /* 网格没人用、被扔掉时，这边也跟着收拾 */
      const g = (s.solid ?? s.leafy)!,
        gone = () => {
          const m = this.molds.get(s);
          if (m) this.free(m);
          this.molds.delete(s);
          this.roster?.drop(s);
          forget!();
        };
      forget = () => g.removeEventListener("dispose", gone);
      g.addEventListener("dispose", gone);
    }
    const glass = panesOf(s.solid),
      q: Mold = {
        meshes: [
          ...make(
            s.solid,
            s.paint
              ? dress.paint
              : s.spins
                ? dress.wheel
                : s.solid?.userData.panes
                  ? dress.cloth
                  : dress.solid,
            s.paint ? PAINT : s.spins || s.solid?.userData.panes ? 0 : DRAWN.solid,
          ),
          ...make(glass.room, dress.room, 0, s.solid),
          ...make(glass.clear, dress.clear, CLEAR, s.solid),
          ...make(s.leafy, s.lawn ? dress.lawn : s.leafy?.userData.panes ? dress.sail : dress.leafy),
        ],
        at,
        tint,
        wears,
        room,
        n: old?.n ?? 0,
        sum: old?.sum ?? 7,
        was: 0,
        had: -1,
        forget: forget!,
      };
    this.molds.set(s, q);
    return q;
  }
}
