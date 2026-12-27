import * as T from "three";
import type { AreaSet, GrassSet, GroundSet, PlantSet } from "../params";
import { hash } from "../random";
import { createLeaf, type Leaf } from "../material/leaf";
import { DRAWN, shared } from "../material/shared";
import { asPlaced } from "../material/surface";
import type { Foot } from "../things/types";
import { softOf, windOf } from "../grass/grass";
import type { Hills } from "../land";
import { drain } from "../motion/slices";
import type { Plants } from "../plants/plants";
import type { Stage } from "../stage";
import { Blooms } from "./blooms";
import { buildFloor } from "./floor";
import { Once, dotsOf } from "./once";
import { Glance, copySight, lightJumped, lightNow, sightUniforms } from "./sight";
import { bakeMap, hillAt, type MapJob } from "./terrain";
import { RANGE, TILE, bladeLevels, ends, tileGeometry } from "./tile";

/** 每级备三种格子，换着用、转着用，就看不出重复 */
const KINDS = 3,
  /** 每一级留下几成的草 */ KEEP = [1, 1, 0.5, 0.24],
  /** 每一级的格子切成几乘几个角、每个角分几档，见 tile.ts。近的格子又大又密，多半伸到镜头外面，要切；远的一格才几十个像素，不用 */ CUT =
    [
      [2, 1],
      [2, 1],
      [1, 2],
      [1, 2],
    ];
/** 同一角的几档共用一份位置：近的排在前面，越早收光的档画得越少，只画前几个 */
type Half = {
  meshes: T.InstancedMesh[];
  /** 一片草一两个点，替 meshes 先把光打好（once.ts），一一对着。跟前的没有 */ dots: T.InstancedMesh[];
  at: T.InstancedBufferAttribute;
  n: number;
  need: number[];
};
/** 跟前的逐像素打光，远处的一片只打一次 */
type Side = { near: Half; afar: Half };
/** 一级、一种格子的一个角 */
type Sod = {
  x: number;
  z: number;
  r: number;
  least: number[];
  /** 从整格里的第几片到第几片 */ from: number;
  end: number;
  /** 站在哪备两套：这一帧画着一套，另一套正替下一帧挑着 */ sides: Side[];
};
/** 一整套草坡的草：第几级 → 第几种 → 哪一角 */
type Lot = { key: string; sods: Sod[][][]; leaves: Leaf[] };
const halves = (l: Lot, i: number) => l.sods.flat(2).flatMap((q) => [q.sides[i].near, q.sides[i].afar]),
  meshes = (l: Lot) => [0, 1].flatMap((i) => halves(l, i).flatMap((h) => h.meshes)),
  dots = (l: Lot) => [0, 1].map((i) => halves(l, i).flatMap((h) => h.dots));
/** 同一份网格再要一个：点还是那些点，只是另记一本账，两套位置轮着画时显卡不用每次重新接线 */
const again = (g: T.BufferGeometry) => {
  const q = new T.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a);
  q.setIndex(g.index);
  q.setDrawRange(g.drawRange.start, g.drawRange.count);
  q.boundingSphere = g.boundingSphere;
  q.userData = g.userData;
  return q;
};
/** 积了雪，从多远到多远才换成一片只打一次光：雪在草叶上的边是利落的，跟前要逐像素 */
const SNOWY = [8, 12];
/** 一套位置是照着什么挑的 */
type View = {
  glance: Glance;
  /** 照着它挑、也照着它画 */ sight: ReturnType<typeof sightUniforms>;
  /** 那一刻的光 */ light: number[];
  /** 上一次挑格子时的样子：什么都没变就不用再挑、再传一遍 */ was: Float64Array;
  lot?: Lot;
  map?: T.Texture;
  grown: number;
  seen: number;
};
const viewed = (): View => ({
  glance: new Glance(),
  sight: sightUniforms(),
  light: [],
  was: new Float64Array(56),
  grown: 0,
  seen: 0,
});
/** 离镜头这么远，草还留几成。和 material/leaf.ts 里的 keep 是同一条线 */
const keptAt = (far: number, L: { y: number; z: number }) => {
  const { smoothstep, lerp } = T.MathUtils;
  if (far < L.y) return lerp(1, 0.5, smoothstep(far, L.y * 0.5, L.y * 0.98));
  if (far < L.z) return lerp(0.5, 0.24, smoothstep(far, L.y, L.z * 0.97));
  return lerp(0.24, 0, smoothstep(far, L.z, L.z * 1.9));
};

export type MeadowIn = { settings: GrassSet; leaves: GroundSet; bright: number };
export type MeadowJob = MapJob & { key: string };

/** 高矮、色差、起伏都在着色器里现算，只有这些变了才要重造格子 */
const tileKeyOf = (g: GrassSet) =>
  JSON.stringify([
    g.seed,
    g.density,
    g.width,
    g.bend,
    g.rootWidth,
    g.tipLight,
    g.heightRandom,
    softOf(g),
    windOf(g),
  ]);
/** 草叶的几样颜色交给着色器：草坡的草照着上色，低头看时草和地融成一片，也照它（material/glsl-meld.ts） */
export const inkGrass = ({ settings: g, leaves, bright }: MeadowIn) => {
  const ink = shared.uMeadowInk.value;
  ink[0].set(leaves.grass);
  ink[1].set(leaves.grassDark);
  ink[2].set(leaves.grassLight);
  shared.uMeadowSize.value.set(g.height, bright, g.colorVariation, g.colorJitter);
};
/** 小块外面的大片草地。高矮、颜色、地势从一张地图里读，所以整片接得上，也不重样 */
export class Meadow implements Hills {
  readonly group = new T.Group();
  readonly blooms = new Blooms();
  /** 地面的材质。有水时要让开，见 water/waters */ readonly floor: T.ShaderMaterial;
  /** 现在画了多少片草、多少个面 */
  readonly stats = {
    /** 镜头里有多大一片草坡，平方米 */ seen: 0,
    blades: [0, 0, 0, 0],
    /** 每一级各多少个面 */ faces: [0, 0, 0, 0],
    tris: 0,
  };
  /** 给每一级涂上颜色，涂几成 */ tint = 0;
  /** 跟前那种草的材质，见 xray.ts */
  get nearLeaf() {
    return this.lot?.leaves[0].material;
  }
  /** 球在哪：它周围的草用最细的一级，才贴得住球。球收着的时候在天边 */
  readonly ball = new T.Vector2(1e9, 1e9);
  on = false;
  private s!: AreaSet;
  private map?: T.DataTexture;
  private mapKey = "";
  private lot?: Lot;
  /** 造好了、还没换上去的格子 */
  private early?: Lot;
  /** 手在哪：手边的草也逐像素打光 */ readonly hand = new T.Vector2(1e9, 1e9);
  /**
   * 从多远到多远，草从逐像素打光换成一片只打一次光，米。这是画面高 1290 像素时的数：
   * 画面越大，草在上面越大，换得越远。写成 Infinity 就全部逐像素。
   * 积了雪，跟前逐像素的要多几米（SNOWY）：雪在草叶上的边是利落的，近处一片算一次会化开，看得出来
   */
  close = [3, 4.6];
  /** 每一级草的距离再乘几倍。随时能改，草叶自己慢慢变过去 */ fine = 1;
  /** 远处的草再留几成。少了的那些由留下的变宽补上；跟前两米不变 */ thick = 1;
  private bloomKey = "";
  private planted?: Plants;
  /** 每一格在哪、铺开以后有多高、离正中多远、挑中哪种格子 */
  private spots: { x: number; z: number; y: number; out: number; pick: number }[] = [];
  /** 上面的高矮是照多陡的坡算的 */
  private steep = NaN;
  private once: Once;
  private views = [viewed(), viewed()];
  /** 跟前那种草读的，跟着画着的那一套 */ private near = sightUniforms();
  /** 打光那一遍读的，跟着正挑着的那一套 */ private next = sightUniforms();
  /** 最近备好的是哪一套 */ private last = 0;
  /** 远处的草这会儿是不是一片只打一次光 */ private two = false;
  /** 这一帧用的是上一帧备好的。只管这一帧，frame 里用完就清 */ private led = false;
  /** 上回备好的没用上（光跳了），歇几帧再提前备 */ private shy = 0;
  private lightHere: number[] = [];
  /** 挑中的，按远近排。每帧用同一批，不新占内存 */
  private seen: { far: number; at: Meadow["spots"][number] }[] = [];
  private pool: Meadow["seen"] = [];
  private grown = 0;
  private far = 36;
  private m = new T.Matrix4();
  private frustum = new T.Frustum();
  private sphere = new T.Sphere(new T.Vector3(), 1.75);

  constructor(private stage: Stage) {
    this.once = new Once(stage);
    stage.ahead.push(() => this.ahead());
    const floor = buildFloor();
    this.floor = floor.material;
    this.group.visible = false;
    this.group.add(floor, this.blooms.group);
    stage.scene.add(this.group);
    /* 还没铺开过草坡：草叶的着色器先编好，第一次铺开才不会停一下。各是近处、远处、打光那一遍的，场上没摆、摆了东西的 */
    for (const [which, to] of [
      [0, undefined],
      [0, ""],
      [1, undefined],
      [2, undefined],
      [2, ""],
      /* 没有雨雪、没有灯时用的那一份，见 material/lean.ts */
      [2, "FAIR UNLIT"],
    ] as const)
      stage.staples.push(() => {
        if (this.lot) return;
        const { list, done } = this.samples(),
          o = list[which],
          brew = () => stage.upon(which === 2, () => void stage.programFor(o.material, o));
        if (to === undefined) brew();
        else asPlaced(o.material, to, brew);
        stage.keepPrograms();
        done();
      });
    stage.movers.push(() => this.blooms.tick(performance.now()));
  }
  /** 近处的、远处的草，和打光用的点，各来一棵，看不见的：备着色器用。用完叫 done */
  samples() {
    const leaves = ([undefined, "take", "make"] as const).map((once) =>
        createLeaf({
          kind: "tile",
          once,
          sight: { ...sightUniforms(), ...(once && (once === "take" ? this.once.shown : this.once.made)) },
          wind: { top: 1, amplitude: 0, direction: 0, length: 1, width: 1, gust: 0, turbulence: 0 },
          soft: 1,
        }),
      ),
      /* 有哪几列、每列用什么格式存，要和 tile.ts 造的一模一样：差一点，显卡就得给真的那份再备一遍 */
      g = new T.BufferGeometry(),
      dots = new T.BufferGeometry(),
      floats = (n: number) => new T.BufferAttribute(new Float32Array(n * 3), n),
      color = new T.BufferAttribute(new Uint8Array(12), 4, true),
      all = {
        position: floats(3),
        aTo: floats(3),
        normal: new T.BufferAttribute(new Int8Array(12), 4, true),
        color,
        aBlade: floats(4),
        aMore: floats(4),
      };
    for (const [name, a] of Object.entries(all)) g.setAttribute(name, a);
    for (const name of ["aBlade", "aMore", "color"] as const) dots.setAttribute(name, all[name]);
    /* 没有位置那一列，不说画几个 three 就一个也不画 */
    dots.setDrawRange(0, 1);
    const list = leaves.map(({ material }, i) => {
      const m = i === 2 ? dotsOf(dots, material, spots(1)) : new T.InstancedMesh(g, material, 1);
      m.count = 1;
      m.visible = m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    });
    return {
      list,
      /** 打光用的点画在图里，不画在屏幕上 */ to: (o: T.Object3D) =>
        o === list[2] ? this.once.trial : undefined,
      done() {
        g.dispose();
        dots.dispose();
        for (const m of list) m.dispose();
        for (const l of leaves) {
          l.material.dispose();
          l.depth.dispose();
        }
      },
    };
  }
  /** 这一点的地有多高 */
  height(x: number, z: number) {
    return this.on ? hillAt(x, z, this.s.hills, this.far) * this.grown : 0;
  }
  /** 全铺开以后这一点有多高。摆东西要按它算：刚切过来时坡还没起来 */
  rest(x: number, z: number) {
    return hillAt(x, z, this.s.hills, this.far);
  }
  slope(x: number, z: number): [number, number] {
    const e = 0.05;
    return [
      (this.height(x - e, z) - this.height(x + e, z)) / (2 * e),
      (this.height(x, z - e) - this.height(x, z + e)) / (2 * e),
    ];
  }
  /** 草坡半径，米 */
  get reach() {
    return this.far;
  }
  /** 铺开了多少，0 到 1 */
  get wide() {
    return this.grown;
  }
  /** 铺到这么开：0 只有中间一小块，1 全铺开 */
  grow(k: number) {
    this.grown = k;
    shared.uMeadowAt.value.y = k;
    this.group.visible = k > 0.001;
    this.blooms.sprout(k, this.far);
  }
  /** 要重新算地图吗；要的话返回任务 */
  job(s: AreaSet, i: MeadowIn): MeadowJob | undefined {
    const { seed, heightPatchScale, heightPatchStrength } = i.settings,
      { seed: tint, patchScale, patchContrast } = i.leaves,
      key = JSON.stringify([
        s.far,
        s.hills,
        [seed, heightPatchScale, heightPatchStrength],
        [tint, patchScale, patchContrast],
      ]);
    return key === this.mapKey
      ? undefined
      : { key, size: 768, far: s.far, high: s.hills, settings: { ...i.settings }, leaves: { ...i.leaves } };
  }
  /** 眼前用的就是这一张 */
  owns(job: MeadowJob) {
    return this.mapKey === job.key;
  }
  /** 换上算好的地图；没给就当场算 */
  put(job: MeadowJob, data: Uint16Array = bakeMap(job)) {
    const t = new T.DataTexture(
      data as Uint16Array<ArrayBuffer>,
      job.size,
      job.size,
      T.RGBAFormat,
      T.HalfFloatType,
    );
    t.minFilter = t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    this.map?.dispose();
    this.map = t;
    this.mapKey = job.key;
    this.far = job.far;
    shared.uMeadow.value = t;
    shared.uMeadowAt.value.x = 1 / (job.far * 2);
    shared.uMeadowAt.value.z = job.far;
    this.spots = [];
    const R = Math.ceil(job.far / TILE);
    for (let j = -R - 1; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const x = i * TILE,
          z = (j + 0.5) * TILE;
        if (Math.hypot(x, z) < job.far - 0.4)
          this.spots.push({
            x,
            z,
            y: 0,
            out: Math.hypot(x, z),
            pick: Math.floor(hash(i + 500, j + 500, 91) * KINDS * 4),
          });
      }
    this.spots.sort((a, b) => a.out - b.out);
    this.steep = NaN;
  }
  /** 先把格子造好，一种一种来，set 的时候再换上去 */
  *prepare(g: GrassSet): Generator<void, unknown> {
    const key = tileKeyOf(g);
    if (key === this.lot?.key || key === this.early?.key) return undefined;
    for (const l of this.early?.leaves ?? []) {
      l.material.dispose();
      l.depth.dispose();
    }
    this.early = undefined;
    const look = { kind: "tile", wind: windOf(g), soft: softOf(g) } as const,
      leaves = [
        createLeaf({ ...look, sight: this.near }),
        createLeaf({ ...look, once: "take", sight: { ...this.near, ...this.once.shown } }),
        createLeaf({ ...look, once: "make", sight: { ...this.next, ...this.once.made } }),
      ],
      lot: Lot = { key, sods: [], leaves };
    for (const [level, shape] of bladeLevels(g).entries()) {
      yield;
      const [cells, tiers] = CUT[level],
        kinds: Sod[][] = [];
      for (let kind = 0; kind < KINDS; kind++) {
        const patches = tileGeometry(g, kind, shape, KEEP[level], cells, tiers, level > 1),
          l: Sod[] = [];
        for (let k = 0; k < patches.length; k += tiers) {
          const mine = patches.slice(k, k + tiers),
            { x, z, r, from } = mine[0],
            half = (i: number, far: boolean): Half => {
              const at = spots(16),
                own = (g: T.BufferGeometry) => (i ? again(g) : g);
              return {
                meshes: mine.map(({ geometry }, t) => {
                  const m = new T.InstancedMesh(own(geometry), leaves[+far].material, 0);
                  m.instanceMatrix = at;
                  m.name = `meadow-${level}-${kind}-${t}`;
                  m.visible = m.frustumCulled = m.matrixAutoUpdate = false;
                  m.receiveShadow = true;
                  m.renderOrder = DRAWN.meadow + level * 0.1;
                  return m;
                }),
                dots: far ? mine.map((q) => dotsOf(own(q.dots), leaves[2].material, at)) : [],
                at,
                n: 0,
                need: mine.map(() => 0),
              };
            };
          l.push({
            x,
            z,
            r,
            from,
            end: mine[mine.length - 1].end,
            least: mine.map((q) => q.least * 0.93),
            sides: [0, 1].map((i) => ({ near: half(i, false), afar: half(i, true) })),
          });
        }
        kinds.push(l);
        this.stage.upload(l[0].sides[0].near.meshes[0]);
        yield;
      }
      lot.sods.push(kinds);
    }
    this.early = lot;
    return undefined;
  }
  set(s: AreaSet, i: MeadowIn) {
    this.s = { ...s };
    const g = i.settings;
    inkGrass(i);
    shared.uMeadowMass.value.set(s.mass, s.spots);
    const key = tileKeyOf(g);
    if (key === this.lot?.key) return;
    if (this.early?.key !== key) drain(this.prepare(g));
    const old = this.lot,
      lot = (this.lot = this.early!);
    this.early = undefined;
    this.group.add(...meshes(lot));
    this.once.wear(dots(lot));
    this.once.aim(ends(g));
    if (old) this.group.remove(...meshes(old));
    /* 等新的画过再释放，着色器程序就不会被扔掉重编 */
    if (old)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          for (const l of old.leaves) {
            l.material.dispose();
            l.depth.dispose();
          }
          for (const m of [...meshes(old), ...dots(old).flat()]) {
            m.geometry.dispose();
            m.dispose();
          }
        }),
      );
  }
  /** 远处的花丛由什么决定 */
  private keyOf({ flowers, foliage }: PlantSet, strokes: string) {
    const { blooms, hills } = this.s;
    return JSON.stringify([blooms, hills, this.mapKey, strokes, flowers, foliage]);
  }
  /** 种下远处的花丛。没变就不动 */
  plant(plants: Plants, set: PlantSet, strokes: string, feet: Foot[] = [], turn?: (r: number) => number) {
    const key = this.keyOf(set, strokes),
      { blooms: amount, hills } = this.s;
    if (plants === this.planted && key === this.bloomKey) return;
    this.planted = plants;
    this.bloomKey = key;
    const still = this.grown < 1 ? undefined : turn;
    this.blooms.plant({ plants, set, strokes, amount, far: this.far, hills, feet, turn: still });
    if (!still) this.blooms.sprout(this.grown, this.far);
  }
  /** 笔刷已经一棵棵改好了，下次不用重种 */
  adopt(set: PlantSet, strokes: string) {
    this.bloomKey = this.keyOf(set, strokes);
  }
  /** 第 i 套，从上一次挑完到现在，有没有哪样变了 */
  private changed(i: number, cam: T.PerspectiveCamera) {
    const v = this.views[i],
      { was, sight: s, glance } = v,
      a = cam.projectionMatrix.elements,
      b = cam.matrixWorldInverse.elements;
    let same = v.lot === this.lot && this.steep === this.s.hills,
      k = 0;
    const put = (v: number) => {
      if (was[k] !== v) same = false;
      was[k++] = v;
    };
    for (let i = 0; i < 16; i++) {
      put(a[i]);
      put(b[i]);
    }
    for (const w of [s.uMeadowBall, s.uMeadowLod, s.uMeadowClose]) w.value.toArray().forEach(put);
    for (const w of [this.grown, +this.on, this.thick, glance.turn, glance.move]) put(w);
    v.lot = this.lot;
    return !same;
  }
  /** 每帧一开头，别的都还没动。上一帧替这一帧备好的还合用，就换上它，再替下一帧备一套 */
  private ahead() {
    const cam = this.stage.camera,
      v = this.views[this.last];
    if (this.shy > 0) return void this.shy--;
    if (
      !this.two ||
      !this.group.visible ||
      v.lot !== this.lot ||
      v.map !== this.map ||
      v.grown !== this.grown
    )
      return;
    if (this.grown < 1 || !v.glance.fits(cam)) return;
    const i = 1 - this.last;
    this.show(this.last);
    this.aim(i, cam, v.glance);
    /* 这会儿光还是上一帧的 */
    this.views[i].light.splice(0, 1e3, ...this.lightHere);
    this.once.draw(i, true);
    this.last = i;
    this.led = true;
  }
  /** 换上第 i 套 */
  private show(i: number) {
    copySight(this.near, this.views[i].sight);
    this.once.show(i);
    for (const k of [0, 1])
      for (const h of halves(this.lot!, k)) h.meshes.forEach((m) => (m.visible = k === i && m.count > 0));
    this.stats.seen = this.views[i].seen;
  }
  /** 远近按多远分，这一刻的 */
  private grade() {
    /* 中间那块地上的草也照这几条线分级，见 grass/sward.ts：没有草坡也要定 */
    const k = (this.s?.sharp ?? 1) * this.fine;
    /* 画面矮的只有头一条线提早：那一步只是叶子少几个面。后两条管着留多少片，提早了就看得出变稀 */
    shared.uMeadowLod.value.set(RANGE[0] * k * this.stage.tall, RANGE[1] * k, RANGE[2] * k, this.tint);
  }
  /** 每帧画之前：挑出看得见的格子，按远近分到四级里 */
  frame() {
    const { led } = this;
    this.led = false;
    this.grade();
    if (!this.group.visible) return void (this.two = false);
    const cam = this.stage.camera,
      had = this.two;
    this.blooms.frame(cam);
    /* 一片只打一次光的那两份在后台编，编好之前全部逐像素 */
    this.two =
      this.once.able &&
      this.close[0] < Infinity &&
      this.stage.brewed(this.lot!.sods[0][0][0].sides[0].afar.meshes[0]) &&
      this.stage.brewed(this.lot!.sods[0][0][0].sides[0].afar.dots[0]);
    lightNow(this.stage, this.lightHere);
    const shown = this.views[1 - this.last];
    if (led && had === this.two && !lightJumped(shown.light, this.lightHere)) return;
    /* 没有现成的，或者光一下子变了：当场挑、当场打光。还要接着画的话，下一帧就又能提前 */
    if (led) this.shy = 3;
    const i = led ? this.last : 1 - this.last;
    this.aim(i, cam, this.stage.rolling ? this.views[1 - i].glance : undefined);
    if (this.two) this.once.draw(i, false);
    this.views[i].light.splice(0, 1e3, ...this.lightHere);
    this.show((this.last = i));
  }
  /** 照着 cam 挑第 i 套。from 是上一帧的镜头，还连着动就多挑一圈 */
  private aim(i: number, cam: T.PerspectiveCamera, from?: Glance) {
    const v = this.views[i],
      { uMeadowClose, uMeadowLod, uMeadowEye, uMeadowBall, uMeadowThick } = v.sight,
      [near, far] =
        shared.uSeason.value.y < 0.01 ? this.close : this.close.map((v, i) => Math.max(v, SNOWY[i])),
      big = T.MathUtils.clamp(this.stage.dots / 1290, 0.6, 2);
    uMeadowThick.value = this.thick;
    uMeadowLod.value.copy(shared.uMeadowLod.value);
    uMeadowEye.value.copy(cam.position);
    uMeadowBall.value.set(this.ball.x, this.ball.y, shared.uTouchBall.value.w > 0 ? 1 : 0);
    uMeadowClose.value.set(this.two ? near * big : 1e9, this.two ? far * big : 1e9, this.hand.x, this.hand.y);
    copySight(this.next, v.sight);
    v.glance.take(cam, from);
    this.once.made.uOnceRim.value.set(v.glance.turn, v.glance.move);
    v.map = this.map;
    v.grown = this.grown;
    if (this.changed(i, cam)) this.pick(i, cam);
  }
  private pick(i: number, cam: T.PerspectiveCamera) {
    /* 坡有多高只跟坡有关，算一遍存着 */
    if (this.steep !== this.s.hills) {
      this.steep = this.s.hills;
      for (const q of this.spots) q.y = this.rest(q.x, q.z);
    }
    const v = this.views[i],
      close = v.sight.uMeadowClose.value,
      { turn: rim, move } = v.glance,
      eye = cam.position,
      L = v.sight.uMeadowLod.value,
      out = this.grown * (this.far + 9) + 1.3,
      up = this.on ? this.grown : 0,
      { seen, pool, ball, sphere } = this,
      /** 球这么大、离这么远，镜头再动一点会不会露出来 */ wary = (r: number, d: number) => r + move + rim * d;
    this.frustum.setFromProjectionMatrix(
      this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    let many = 0;
    for (const q of this.spots) {
      if (q.out > out) break;
      const { x, z } = q,
        y = q.y * up;
      const away = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
      sphere.center.set(x, y + 0.1, z);
      sphere.radius = wary(1.75, away);
      if (!this.frustum.intersectsSphere(sphere)) continue;
      const one = (pool[many] ??= { far: 0, at: q });
      one.far = away - 1.32;
      one.at = q;
      seen[many++] = one;
    }
    seen.length = many;
    v.seen = many * TILE ** 2;
    /* 近的先画，后面的就被挡掉了 */
    seen.sort((p, q) => p.far - q.far);
    const { sods } = this.lot!,
      m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      { hand, thick } = this,
      left = (far: number) => keptAt(far, L) * T.MathUtils.lerp(1, thick, T.MathUtils.smoothstep(far, 2, 8));
    this.once.empty(i);
    for (const h of halves(this.lot!, i)) {
      h.n = 0;
      h.need.fill(0);
    }
    /** 这一角离镜头最近 far 米、最远 back 米，要画哪几档。held 是挨着球、挨着手 */
    const put = (q: Sod, far: number, back: number, held: boolean) => {
      const kept = held ? 1 : left(Math.max(0, far));
      const { near, afar } = q.sides[i];
      for (const h of [held || far < close.y ? near : undefined, back > close.x ? afar : undefined]) {
        if (!h) continue;
        if (h.n * 16 === h.at.array.length) widen(h);
        /* 第四行还空着一个：这一角的草在图上从第几格排起，见 material/at-vertex.ts */
        m[11] = h === afar ? this.once.room(i, q.end - q.from) - q.from : 0;
        (h.at.array as Float32Array).set(m, h.n++ * 16);
        for (let t = 0; t < h.need.length && kept > q.least[t]; t++) h.need[t] = h.n;
      }
    };
    for (const {
      far,
      at: { x, z, pick },
    } of seen) {
      /* 这一格（一角）里有没有草离它不到一米。一米是着色器里的那个数。half 是半边多宽 */
      const by = (at: T.Vector2, px = x, pz = z, half = TILE / 2) =>
          Math.hypot(Math.max(0, Math.abs(px - at.x) - half), Math.max(0, Math.abs(pz - at.y) - half)) < 1.02,
        hug = by(ball),
        held = hug || by(hand),
        /* 中间那块地离近了用自己的草，格子只在离远以后接班 */
        inner = Math.abs(x) < 2 && Math.abs(z) < 1.5;
      if (far > L.z * 1.9 && !hug) continue;
      if (inner && far + 2.64 < L.y * 1.05) continue;
      const levelAt = (d: number) => (d < L.x ? 0 : d < L.y ? 1 : d < L.z ? 2 : 3),
        level = hug ? 0 : levelAt(far),
        turn = Math.floor(pick / KINDS),
        c = [1, 0, -1, 0][turn],
        s = [0, 1, 0, -1][turn],
        [cells] = CUT[level];
      /* 第四行用不上，借来带几个数：第几级，是不是中间那块 */
      m[0] = m[10] = c;
      m[2] = s;
      m[3] = level;
      m[7] = inner ? 1 : 0;
      m[8] = -s;
      m[12] = x;
      m[14] = z;
      if (cells === 1) {
        put(sods[level][pick % KINDS][0], far, far + 2.8, held);
        continue;
      }
      /* 切成几个角的，一角一角地看：在不在镜头里、够不够远换粗一级。只有切法一样的两级才能混在一格里 */
      for (const [n, q] of sods[level][pick % KINDS].entries()) {
        const px = x + c * q.x - s * q.z,
          pz = z + s * q.x + c * q.z,
          y = this.height(px, pz),
          wide = q.r * 1.05 + 0.02;
        sphere.center.set(px, y + 0.1, pz);
        const d = Math.hypot(eye.x - px, eye.y - y, eye.z - pz);
        sphere.radius = wary(q.r + 0.48, d);
        if (!this.frustum.intersectsSphere(sphere)) continue;
        /* 只有挨着球的这一角才非用最细的不可 */
        const half = TILE / cells / 2,
          tight = hug && by(ball, px, pz, half);
        let own = level;
        while (!tight && own < levelAt(d - wide) && CUT[own + 1][0] === cells) own++;
        m[3] = own;
        put(sods[own][pick % KINDS][n], d - wide, d + wide, tight || by(hand, px, pz, half));
      }
    }
    this.stats.blades = [0, 0, 0, 0];
    this.stats.faces = [0, 0, 0, 0];
    this.stats.tris = 0;
    for (const [level, kinds] of sods.entries())
      for (const h of kinds.flat().flatMap((q) => [q.sides[i].near, q.sides[i].afar])) {
        if (h.n) {
          h.at.clearUpdateRanges();
          h.at.addUpdateRange(0, h.n * 16);
          h.at.needsUpdate = true;
        }
        h.dots.forEach((m, t) => (m.visible = (m.count = h.need[t]) > 0));
        h.meshes.forEach((m, t) => {
          m.count = h.need[t];
          this.stats.blades[level] += m.geometry.userData.blades * m.count;
          this.stats.faces[level] += m.geometry.userData.tris * m.count;
          this.stats.tris += m.geometry.userData.tris * m.count;
        });
      }
  }
}
const spots = (n: number) => {
  const at = new T.InstancedBufferAttribute(new Float32Array(n * 16), 16);
  at.setUsage(T.DynamicDrawUsage);
  return at;
};
/** 装不下了，换个大一倍的 */
const widen = (h: Half) => {
  const at = spots(h.at.count * 2);
  (at.array as Float32Array).set(h.at.array);
  h.at = at;
  for (const m of [...h.meshes, ...h.dots]) {
    m.dispose();
    m.instanceMatrix = at;
  }
};
