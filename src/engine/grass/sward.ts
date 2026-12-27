import * as T from "three";
import type { GrassSet } from "../params";
import { bladeLevels } from "../meadow/tile";
import { shared } from "../material/shared";
import { PLOT } from "../plot";
import type { Batch } from "../motion/flock";

/** 一格多大，米。和草坡上切出来的一角一样大 */
const CELL = 0.9,
  COLS = Math.ceil(PLOT.width / CELL),
  ROWS = Math.ceil(PLOT.depth / CELL),
  MANY = COLS * ROWS,
  /** 罩住一格的半径，和草叶伸出去的余量 */ ROUND = CELL * Math.SQRT1_2,
  LOOSE = 0.42,
  /** 原来那份自己不上台：放在谁也不看的这一层 */ BACKSTAGE = 31;
const at = (v: number, wide: number, many: number) =>
  Math.min(many - 1, Math.max(0, Math.floor((v + wide / 2) / CELL)));
/** 第几格。一排往右、下一排往左，挨着的号也挨着站，好并成一次画 */
const cellOf = (x: number, z: number) => {
  const i = at(x, PLOT.width, COLS),
    j = at(z, PLOT.depth, ROWS);
  return j * COLS + (j % 2 ? COLS - 1 - i : i);
};
const middle = (k: number): [x: number, z: number] => {
  const j = Math.floor(k / COLS),
    i = k % COLS;
  return [((j % 2 ? COLS - 1 - i : i) + 0.5) * CELL - PLOT.width / 2, (j + 0.5) * CELL - PLOT.depth / 2];
};
type Grade = Record<"position" | "normal" | "color" | "aTo", T.BufferAttribute> & {
  index: T.BufferAttribute;
};
const grades = new Map<string, Grade[]>();
/**
 * 同一片草的四级，第一级就是原来的样子。aTo 是退到下一级时该站在哪；第四个数是第几级，零头是到了那里该有多亮，乘过 0.4。
 * 拖着调疏密、颜色的时候草叶还是那个形状，留着最近的几套，不用每一步都重算
 */
export const gradesOf = (s: GrassSet, slim: boolean) => {
  const key = [s.width, s.bend, s.rootWidth, s.tipLight, slim].join();
  let l = grades.get(key);
  if (!l) {
    const levels = bladeLevels(s, slim),
      { pos, shade } = levels[3],
      /* 叶子越往上越亮，是一条直线 */
      [low, dim, top, lit] = [pos[1], shade[0], pos[pos.length - 2], shade[shade.length - 1]],
      toneAt = (y: number) => Math.min(0.99, (dim + ((lit - dim) * (y - low)) / (top - low)) * 0.4);
    l = levels.map(({ pos, to, nor, shade, idx, n }, level) => ({
      position: new T.Float32BufferAttribute(pos, 3),
      normal: new T.Float32BufferAttribute(nor, 3),
      color: new T.Float32BufferAttribute(
        shade.flatMap((v) => [v, v, v]),
        3,
      ),
      aTo: new T.Float32BufferAttribute(
        Array.from({ length: n }, (_, i) => [
          ...to.slice(i * 3, i * 3 + 3),
          level + toneAt(to[i * 3 + 1]),
        ]).flat(),
        4,
      ),
      index: new T.Uint16BufferAttribute(idx, 1),
    }));
    if (grades.size > 7) grades.delete(grades.keys().next().value!);
  }
  grades.delete(key);
  grades.set(key, l);
  return l;
};

/** 借着看的一份：数组还是原来那份的，只是能从半中间读起 */
type Loan = { of: T.InstancedBufferAttribute; data: T.InstancedInterleavedBuffer; seen: number };
const loan = (of: T.InstancedBufferAttribute): Loan => {
  const data = new T.InstancedInterleavedBuffer(of.array as Float32Array, of.itemSize);
  return { of, data, seen: of.version };
};
/** 原来那份改过哪一段，就把哪一段交给显卡 */
const pass = (l: Loan) => {
  if (l.seen === l.of.version) return;
  l.seen = l.of.version;
  if (l.of.updateRanges.length)
    for (const { start, count } of l.of.updateRanges) l.data.addUpdateRange(start, count);
  else l.data.clearUpdateRanges();
  l.of.clearUpdateRanges();
  l.data.needsUpdate = true;
};

/** 场上有哪几份，正在退场的也算 */
const swards = new Set<Sward>(),
  VP = new T.Matrix4(),
  FRUSTUM = new T.Frustum();
/** 画笔画过、东西挪过，都长好了：次序乱了的重新排好 */
export const tidySwards = () => {
  for (const s of swards) s.tidy();
};
/** 每帧画之前叫一次，排在草坡的后面：几级各到多远是它定的 */
export const frameSwards = (cam: T.PerspectiveCamera) => {
  FRUSTUM.setFromProjectionMatrix(VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  for (const s of swards) s.frame(cam.position, FRUSTUM);
};
/**
 * 中间那块地上的草，和草坡上的按同一套距离分四级，一格一格地各挑各的。
 *
 * 原来那一份（batch.mesh）管“长着哪些、各在哪、长到几成”，画笔和换景都改它，它自己不上台。
 * 上台的是挂在它底下的几份：用着同一批数，只是从第几棵画到第几棵、用哪一级网格不一样；挨着的几格级别相同就并成一次画。
 * 画笔正加着、减着的时候次序是乱的，整块先按最近的一棵算一级；都长好了再排一遍（tidySwards）。
 */
export class Sward {
  /** 每一格从第几棵开始。最后多一个，是一共几棵 */ private from: number[] = [];
  private loans: [matrix: Loan, colour: Loan, flat: Loan];
  private grades: Grade[];
  /** 第几级、从第几格起：用到才造 */ private parts = new Map<number, T.InstancedMesh>();
  private ball = new T.Sphere(new T.Vector3(), ROUND + LOOSE);
  /** 一格离镜头最近的那一点有多远，看不见的是 -1 */ private far = new Float32Array(MANY);
  constructor(
    private batch: Batch,
    s: GrassSet,
    slim: boolean,
  ) {
    const { mesh } = batch;
    this.sort();
    this.grades = gradesOf(s, slim);
    this.loans = [
      loan(mesh.instanceMatrix),
      loan(mesh.instanceColor!),
      loan(mesh.geometry.getAttribute("aFlatInk") as T.InstancedBufferAttribute),
    ];
    /* 换叶形的时候会原地改，所以自己留一份 */
    mesh.geometry.setAttribute("aTo", this.grades[0].aTo.clone());
    mesh.layers.set(BACKSTAGE);
    swards.add(this);
  }
  /** 同一格的排在一起，格子里照编号排：画出来的和整片重种的一模一样 */
  private sort() {
    const { mesh, ids } = this.batch,
      n = mesh.count,
      m = mesh.instanceMatrix.array,
      cell = Uint8Array.from({ length: n }, (_, k) => cellOf(m[k * 16 + 12], m[k * 16 + 14])),
      order = Array.from({ length: n }, (_, k) => k).sort((a, b) => cell[a] - cell[b] || ids[a] - ids[b]);
    this.from = Array.from({ length: MANY + 1 }, () => 0);
    for (const c of cell) this.from[c + 1]++;
    for (let k = 0; k < MANY; k++) this.from[k + 1] += this.from[k];
    const put = (a: { [k: number]: number; slice(): ArrayLike<number> }, size: number) => {
      const was = a.slice();
      order.forEach((from, to) => {
        for (let j = 0; j < size; j++) a[to * size + j] = was[from * size + j];
      });
    };
    put(ids, 1);
    for (const a of [mesh.instanceMatrix, mesh.instanceColor!, mesh.geometry.getAttribute("aFlatInk")]) {
      put(a.array, a.itemSize);
      (a as T.InstancedBufferAttribute).clearUpdateRanges();
      a.needsUpdate = true;
    }
  }
  tidy() {
    const { userData } = this.batch.mesh;
    if (!userData.loose || userData.shaping) return;
    userData.loose = false;
    this.sort();
    /* 从第几棵画起变了 */
    this.clear();
  }
  frame(eye: T.Vector3, frustum: T.Frustum) {
    const { mesh } = this.batch,
      { from, far, ball } = this,
      L = shared.uMeadowLod.value,
      /* 外面铺着草坡，离得够远就由它接班，这里一棵都不用画。这条线和 leaf.ts 里的 stay 是同一条 */
      gone = shared.uMeadowAt.value.y >= 0.25 ? L.y * 1.35 : Infinity,
      levelAt = (d: number) => (mesh.userData.shaping || d < L.x ? 0 : d < L.y ? 1 : d < L.z ? 2 : 3);
    for (const p of this.parts.values()) p.visible = false;
    for (const l of this.loans) pass(l);
    if (!mesh.parent || !mesh.visible || !mesh.count) return;
    if (mesh.userData.loose || mesh.count !== from[MANY]) {
      const dx = Math.max(0, Math.abs(eye.x) - PLOT.width / 2),
        dz = Math.max(0, Math.abs(eye.z) - PLOT.depth / 2),
        d = Math.hypot(dx, Math.max(0, eye.y - this.high(0) - LOOSE), dz);
      if (d < gone) this.show(levelAt(d), 0, mesh.count);
      return;
    }
    for (let k = 0; k < MANY; k++) {
      far[k] = -1;
      if (from[k] === from[k + 1]) continue;
      const [x, z] = middle(k),
        y = this.high((from[k] + from[k + 1]) >> 1);
      ball.center.set(x, y + 0.1, z);
      const d = Math.max(0, Math.hypot(eye.x - x, eye.y - y, eye.z - z) - ROUND - 0.05);
      /* 投影子的时候，画面外的也要：影子会落进来 */
      if (d < gone && (mesh.castShadow || frustum.intersectsSphere(ball))) far[k] = d;
    }
    for (let k = 0; k < MANY;) {
      if (far[k] < 0) {
        k++;
        continue;
      }
      const start = k,
        level = levelAt(far[k]);
      /* 中间夹着空的一格不碍事 */
      while (k < MANY && (from[k] === from[k + 1] || (far[k] >= 0 && levelAt(far[k]) === level))) k++;
      this.show(level, start, from[k] - from[start]);
    }
  }
  private high(k: number) {
    return this.batch.mesh.instanceMatrix.array[k * 16 + 13];
  }
  private show(level: number, cell: number, count: number) {
    const key = level * MANY + cell,
      { mesh } = this.batch;
    let m = this.parts.get(key);
    if (!m) {
      const g = new T.BufferGeometry(),
        { index, ...rest } = this.grades[level],
        [matrix, colour, flat] = this.loans.map(
          ({ of, data }) =>
            new T.InterleavedBufferAttribute(data, of.itemSize, this.from[cell] * of.itemSize),
        );
      for (const [name, a] of Object.entries(rest)) g.setAttribute(name, a);
      /* 最细的那级就是原来那一份：换叶形的时候它一点点变，这里跟着变 */
      if (!level) for (const name in rest) g.setAttribute(name, mesh.geometry.getAttribute(name));
      g.setAttribute("aFlatInk", flat);
      g.setIndex(index);
      m = new T.InstancedMesh(g, mesh.material, 0);
      m.instanceMatrix = matrix as unknown as T.InstancedBufferAttribute;
      m.instanceColor = colour as unknown as T.InstancedBufferAttribute;
      m.customDepthMaterial = mesh.customDepthMaterial;
      m.name = mesh.name;
      m.receiveShadow = true;
      m.frustumCulled = m.matrixAutoUpdate = false;
      m.renderOrder = mesh.renderOrder;
      m.userData.level = level;
      this.parts.set(key, m);
      mesh.add(m);
    }
    m.count = count;
    m.castShadow = mesh.castShadow;
    m.visible = true;
  }
  dispose() {
    swards.delete(this);
    this.clear();
  }
  private clear() {
    for (const m of this.parts.values()) {
      const { geometry: g } = m;
      /* 粗的几级是大家共用的，刚换上来的那一套正用着：摘下来，别让 three 连它的显存一起还了 */
      if (m.userData.level) g.attributes = { aFlatInk: g.attributes.aFlatInk };
      g.index = null;
      g.dispose();
      m.dispose();
      m.removeFromParent();
    }
    this.parts.clear();
  }
}
