import * as T from "three";

/**
 * 玻璃在网格里怎么记。每块玻璃是一张平平的片，画法全在着色器里（material/glass.ts），
 * 所以这里只记：这一点在这块玻璃上的哪里，这块玻璃多大、什么形状、里头有什么。
 * 玻璃和石头、木头捏在同一块泥里，出网格时三角形单独拆出来，用自己的材质画：别的料的着色器一个字都不用改。
 */
export const PANE = {
  /** 房子的窗：看进去是一间画出来的屋子，不透明 */ room: 7,
  /** 真的透：温室、灯罩、灯塔的灯室 */ clear: 8,
} as const;
/** 窗洞什么形状。后面的数是横着那道窗棂在从下往上的几成 */
export const FORMS = ["box", "arch", "round", "gothic", "lattice", "wide", "door"] as const;
export type Form = (typeof FORMS)[number];
export type PaneNote = {
  kind: keyof typeof PANE;
  form?: Form;
  /** 半宽、半高，米 */ half: [number, number];
  /** 通透，0 到 1 */ clear?: number;
  /** 反光多少，0 到 2 */ shine?: number;
  /** 里面的东西多少，0 到 1。透的那种：玻璃罩着的灯是哪一种，见 HEARTS */ inside?: number;
  /** 夜里有没有人点灯 */ lit?: boolean;
  /** 远处那一级：窗棂不造网格，画在玻璃上。这时颜色写的是木头的，不是灯的 */ bars?: boolean;
  seed?: number;
};
/** 玻璃里头的灯：没有、一朵小火、灯塔的大透镜、磨砂罩里的一团光、温室屋顶下吊着的一盏 */
export const HEARTS = { none: 0, flame: 1, lens: 2, milk: 3, room: 4 } as const;

const WIDE = 4096,
  FINE = 400;
export const isPane = (x: number) => x > 6.5;
/** 三个数里并着九样，着色器里照样拆开 */
export const noteOf = (o: PaneNote): [number, number, number] => {
  const part = (v: number, k: number, most: number) => Math.min(most, Math.max(0, Math.round((v || 0) * k)));
  return [
    PANE[o.kind] + FORMS.indexOf(o.form ?? "box") / 16,
    Math.min(WIDE - 1, Math.round(o.half[0] * FINE)) +
      Math.min(WIDE - 1, Math.round(o.half[1] * FINE)) * WIDE,
    part(o.clear ?? 0.6, 31, 31) +
      part(o.shine ?? 1, 31, 63) * 32 +
      part(o.inside ?? 1, 31, 31) * 2048 +
      (o.lit === false ? 0 : 65536) +
      (o.bars ? 131072 : 0),
  ];
};
/** 着色器里怎么拆 */
export const noteGlsl = /* glsl */ `
/* xy 半宽半高（米），z 形状，w 种子 */
flat varying vec4 vPane;
/* x 通透，y 反光，z 里面的东西多少，w 有没有点灯；加了 2 的窗棂也画在上面 */
flat varying vec4 vNote;
`;
export const readNoteGlsl = /* glsl */ `
void readNote() {
  vPane = vec4(mod(aLook.y, ${WIDE}.0) / ${FINE}.0, floor(aLook.y / ${WIDE}.0) / ${FINE}.0, floor(fract(aLook.x) * 16.0 + 0.5), aSkin.z);
  vNote = vec4(mod(aLook.z, 32.0) / 31.0, mod(floor(aLook.z / 32.0), 64.0) / 31.0, mod(floor(aLook.z / 2048.0), 32.0) / 31.0, floor(aLook.z / 65536.0));
}
`;

/** 玻璃罩着的灯，灯芯在哪：只有这几个点记着。别的料用不着，所以单独记一串 */
export class Hearts {
  readonly k: number[] = [];
  readonly at: number[] = [];
  note(k: number, p: readonly [number, number, number]) {
    this.k.push(k);
    this.at.push(...p);
  }
  /** 另一块搬进来 */
  add(o: Hearts, from: number, m?: T.Matrix4) {
    const p = new T.Vector3();
    o.k.forEach((k, i) => {
      p.fromArray(o.at, i * 3);
      if (m) p.applyMatrix4(m);
      this.note(k + from, [p.x, p.y, p.z]);
    });
  }
  /** 点重新排过号，见 Seams.follow */
  follow(o: Hearts, to: ArrayLike<number>) {
    o.k.forEach((k, i) => {
      if (to[k] >= 0) this.note(to[k], [o.at[i * 3], o.at[i * 3 + 1], o.at[i * 3 + 2]]);
    });
  }
  /** 写进网格。和磨过的石头合用一个属性：一个点不会既是石头又是玻璃 */
  dress(glow: number[], n: number) {
    if (!this.k.length) return glow;
    const all = glow.length ? glow.slice() : new Array<number>(n * 3).fill(-1);
    this.k.forEach((k, i) => {
      for (let c = 0; c < 3; c++) all[k * 3 + c] = this.at[i * 3 + c];
    });
    return all;
  }
}
/** 搬过去的时候放大了、镜像了，玻璃上的尺子跟着变 */
export const rescale = (skin: number[], look: number[], from: number, size: number, flip: boolean) => {
  if (Math.abs(size - 1) < 1e-4 && !flip) return;
  for (let i = from * 3; i < look.length; i += 3) {
    if (!isPane(look[i])) continue;
    skin[i] *= flip ? -size : size;
    skin[i + 1] *= size;
    const half = [look[i + 1] % WIDE, Math.floor(look[i + 1] / WIDE)].map((v) =>
      Math.min(WIDE - 1, Math.round(v * size)),
    );
    look[i + 1] = half[0] + half[1] * WIDE;
  }
};

/** 网格上单独拆出来的两种玻璃。点还是那一份点，只是三角形分开 */
export type Panes = { room?: T.BufferGeometry; clear?: T.BufferGeometry };
export const panesOf = (g: T.BufferGeometry | undefined) => (g?.userData.glass ?? {}) as Panes;
/** 把玻璃的三角形拆出来，记在 userData.glass 上；g 自己只剩别的料。没有玻璃就原样不动 */
export const split = (g: T.BufferGeometry, idx: ArrayLike<number>) => {
  const look = g.attributes.aLook?.array as ArrayLike<number> | undefined,
    rest: number[] = [],
    room: number[] = [],
    clear: number[] = [];
  let any = false;
  if (look) for (let i = 0; i < look.length && !any; i += 3) any = isPane(look[i]);
  if (!look || !any) return false;
  for (let i = 0; i < idx.length; i += 3) {
    const x = look[idx[i] * 3],
      to = !isPane(x) ? rest : x < PANE.clear ? room : clear;
    to.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(rest);
  const glass: Panes = {};
  for (const [k, l] of Object.entries({ room, clear })) {
    if (!l.length) continue;
    const q = new T.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a);
    q.setIndex(l);
    glass[k as keyof Panes] = q;
    g.addEventListener("dispose", () => q.dispose());
  }
  g.userData.glass = glass;
  return true;
};
/** 所有的三角形，连玻璃在内 */
export const allTris = (g: T.BufferGeometry): ArrayLike<number> => {
  const { room, clear } = panesOf(g);
  if (!room && !clear) return g.index!.array;
  return (g.userData.every ??= [g, room, clear].flatMap((q) => (q ? Array.from(q.index!.array) : [])));
};
