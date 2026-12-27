import * as T from "three";
import { blankDepth, shared } from "../material/shared";
import { setPlaced } from "../material/surface";
import { crownGap } from "../material/things";
import { SHADOW_EXTENT } from "../plot";
import type { Stage } from "../stage";
import type { Things } from "../things/things";
import { bakeGaps, brewGaps } from "./gaps";
import { offscreen } from "../offscreen";

/** 远处那块多少像素。和近处那块（px）上下放在同一张图里，着色器只占一个贴图位置 */
const FAR_PX = 1024,
  /** 草坡上，近处那块罩多宽（半边，米） */ NEAR = 7.5,
  /** 太阳低的时候，十几米外的树也会把影子投过来 */ BACK = 26,
  /** 只是网格换了一级，影子几乎没变：隔这么多毫秒再补画，不跟着镜头每帧画 */ REST = 120,
  /** 远处那块：太阳在走时隔多久画一次，一大片林子正在长时隔多久 */ FAR_REST = 120,
  FAR_GROW = 350,
  /** 近处那块一个像素有这么宽了（米），就用不着最细的网格：细网格多出来的弯，还没有一个像素宽 */ THICK = 0.012,
  UP = new T.Vector3(0, 1, 0);

/**
 * 摆上去的东西投下的影子。花、球、小块上长在草里的灌木另有一张图（three 自己的），不归这里；
 * 东西的影子单独画：边更清楚，树冠会漏光，也罩得更远。
 *   小块：一张图罩住整块地。
 *   草坡：近处一块跟着镜头走，贴着像素挪，影子不会抖；远处一块一次罩住所有东西，
 *         东西和太阳都没动就不重画，所以再多树也不费。两块的交界慢慢过渡。
 * 要画哪些，每块图自己挑（things.shade）：画面外的树也会把影子投进来，不能照着镜头里的来。
 */
export class Cast {
  /** 近处那块多少像素，不能比远处那块小。随时能改 */ px = 2048;
  /** 叶子随风晃的那一点点，影子隔几帧跟一次。按每秒六十帧算 */ pace = 2;
  /** 台上还空着，也先用“摆了东西”的那套着色器：眼看就要摆，省得两套都备 */ eager = false;
  private map?: T.WebGLRenderTarget;
  private at = new T.Vector3(1e9, 0, 0);
  private near = new T.OrthographicCamera();
  private far = new T.OrthographicCamera();
  /** 上次画的时候是什么样，什么时候画的 */
  private nearWas = { key: "", spot: "", changes: -1, looks: -1, held: -1, at: -1e9 };
  private farWas = { key: "", changes: -1, at: -1e9 };
  private blown = 0;
  /** 近处那块歇了几帧 */ private rests = 0;
  /** 远处那块已经让过一帧 */ private gave = false;
  private x = new T.Vector3();
  private y = new T.Vector3();
  private dir = new T.Vector3();
  constructor(
    private stage: Stage,
    private things: Things,
  ) {
    stage.redo.push(() => {
      this.renew();
      if (stage.hold) this.baked = false;
    });
    stage.staples.push(() => void brewGaps(stage));
  }
  /** 树冠漏光的那张图画过没有 */ private baked = false;
  /** 画那张图。开场以后，着色器没编好就先不画（树影先不漏光），不停下来等。返回画好了没有 */
  bake() {
    const { stage } = this;
    if (this.baked) return true;
    if (!stage.hold && !brewGaps(stage).isReady()) return false;
    this.baked = true;
    bakeGaps(stage.renderer);
    this.renew();
    return true;
  }
  private timer = 0;
  /** 还欠着一次补画 */
  get owing() {
    return this.timer !== 0;
  }
  /** 过一会儿补画一次。中间不空转：页面该停就停着 */
  private later(ms: number) {
    this.timer ||= window.setTimeout(() => {
      this.timer = 0;
      this.stage.requestRender();
    }, ms);
  }
  /** 下一帧两块都重画一遍 */
  renew() {
    this.nearWas.key = this.farWas.key = "";
  }
  /** 每帧画之前。wide 是不是草坡；spot 是镜头看着哪；height 是地有多高；blow 是叶子在不在晃 */
  frame(o: {
    wide: boolean;
    spot: { x: number; z: number };
    height: (x: number, z: number) => number;
    blow: number;
    soft: number;
    taper: number;
    /** 东西收完了，水还在退：“摆了东西”的那套着色器先别撤，不然要另编一套，会顿一秒 */ wet: boolean;
  }) {
    const { stage, things, x: X, y: Y, dir } = this,
      K = shared.uCastK.value,
      soft = Math.min(1.4, o.soft) * 0.024,
      /* 着色器还没备好：先当没有影子，备好了再一起换，见 things/rehearsal.ts */
      casting = things.casting && things.stocked();
    setPlaced(casting || o.wet || this.eager);
    if (!casting) {
      if (this.map) this.drop();
      return;
    }
    this.bake();
    dir.copy(stage.sun.position).normalize();
    X.crossVectors(UP, dir).normalize();
    Y.crossVectors(dir, X);
    shared.uSunX.value.copy(X);
    shared.uSunY.value.copy(Y);
    if (this.map && this.map.width !== this.px) this.unmap();
    const NEAR_PX = this.px,
      map = (this.map ??= this.target()),
      now = performance.now(),
      look = [...crownGap.value.toArray(), ...dir.toArray().map((v) => v.toFixed(5))].join();

    /* 近处：小块就是整块地；草坡上罩住镜头前面几米 */
    const half = o.wide ? NEAR : SHADOW_EXTENT;
    if (o.wide) {
      const e = stage.camera.position,
        k = Math.min(1, 7 / Math.hypot(e.x - o.spot.x, e.y, e.z - o.spot.z)),
        x = e.x + (o.spot.x - e.x) * k,
        z = e.z + (o.spot.z - e.z) * k;
      if (Math.hypot(x - this.at.x, z - this.at.z) > NEAR * 0.2) this.at.set(x, o.height(x, z), z);
    } else this.at.set(0, 0, 0);
    const cell = (half * 2) / NEAR_PX,
      snap = (axis: T.Vector3) => Math.round(this.at.dot(axis) / cell) * cell,
      spot = [half, this.at.x, this.at.z].join(),
      key = look + spot,
      near = this.nearWas,
      stale = things.looks !== near.looks,
      held = things.guest?.changes ?? 0,
      changed =
        things.changes !== near.changes || held !== near.held || (stale && Math.abs(now - near.at) > REST),
      /*
       * 叶子随风晃的、太阳自己走的那一点点，隔一两帧画一次就够，看不出来。风和太阳走多远是照时间算的，
       * 画得慢的时候每一帧都够数了，所以还要数着帧，免得越慢越要画
       */
      rested = ++this.rests >= Math.min(3, this.pace),
      moved = key !== near.key && (rested || changed || !near.key || spot !== near.spot);
    let paint = moved || (rested && Math.abs(o.blow - this.blown) > 0.006 * this.pace);
    if (moved) this.aim(this.near, [snap(X), snap(Y)], [half, half], this.at.dot(dir) + BACK, BACK * 2);
    if (moved || changed) {
      if (things.shade("near", this.near, cell > THICK ? 1 : 0).changed) paint = true;
      Object.assign(near, { key, spot, changes: things.changes, looks: things.looks, held, at: now });
    } else if (stale || key !== near.key) this.later(REST);
    if (paint) {
      this.blown = o.blow;
      this.rests = 0;
      stage.after.stale = true;
      this.draw(map, things.shadeOf("near"), this.near, 0, NEAR_PX, shared.uCastNear.value);
    }
    stage.after.room.set(this.at.x, this.at.y, this.at.z, o.wide ? NEAR * 0.86 : 3.4);
    K.set(o.wide ? 2 : 1, 0.012 / (BACK * 2), soft / half / 2, 0.7 / NEAR_PX);
    /* 挡着光的东西多远算远：一拃到半米 */
    shared.uCastTaper.value.set(
      o.taper,
      1 - 0.55 * Math.min(1.4, o.taper),
      1 + 1.3 * o.taper,
      1 / (BACK * 2),
    );
    if (!o.wide) return;

    /* 远处：从太阳那边看，所有东西占多大一块 */
    const far = this.farWas;
    if (look !== far.key || things.changes !== far.changes) {
      /* 正在一样样长、太阳正在走：不用每帧都画，歇一会儿再跟上 */
      if (far.key && Math.abs(now - far.at) < (things.busy ? FAR_GROW : FAR_REST)) {
        this.later(FAR_REST);
        return;
      }
      /* 近处那块这一帧刚画过：两块不挤在一帧里，这块晚一帧，每一帧花的时间匀一点 */
      if (paint && far.key && !this.gave) {
        this.gave = true;
        this.later(0);
        return;
      }
      this.gave = false;
      Object.assign(far, { key: look, changes: things.changes, at: now });
      const { lo, hi } = things.bounds([X, Y, dir]),
        size = [0, 1].map((i) => (hi[i] - lo[i]) / 2 + 0.2),
        deep = hi[2] - lo[2] + 40,
        px = Math.max(...size) / (FAR_PX / 2),
        blur = Math.max(soft * 1.5, px * 1.2);
      this.aim(this.far, [(hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2], size, hi[2] + 0.1, deep);
      /* 图粗，用远处那一级网格就够；一个半像素还不到的小东西一化开就没了，不画 */
      const { group } = things.shade("far", this.far, 2, px * 1.5);
      this.draw(map, group, this.far, NEAR_PX + 2, FAR_PX, shared.uCastFar.value);
      /* 图粗，就得多让一点，不然自己的影子落在自己身上会变成条纹 */
      shared.uCastFarK.value.set((0.04 + px * 2.2) / deep, blur / size[0] / 2, blur / size[1] / 2, 0);
    }
  }
  private aim(c: T.OrthographicCamera, [a, b]: number[], [w, h]: number[], back: number, far: number) {
    const { x, y, dir } = this;
    Object.assign(c, { left: -w, right: w, top: h, bottom: -h, near: 0, far });
    c.matrixAutoUpdate = false;
    c.matrix
      .makeBasis(x, y, dir)
      .setPosition(x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(dir, back));
    c.updateMatrixWorld(true);
    c.updateProjectionMatrix();
  }
  private draw(
    map: T.WebGLRenderTarget,
    what: T.Group,
    cam: T.OrthographicCamera,
    from: number,
    px: number,
    at: T.Matrix4,
  ) {
    const { renderer: r } = this.stage;
    map.viewport.set(0, from, px, px);
    map.scissor.set(0, from, px, px);
    map.scissorTest = true;
    offscreen(r, (onto) => {
      onto(map, "depth");
      r.render(what, cam);
    });
    at.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse);
  }
  private target() {
    const NEAR_PX = this.px,
      h = NEAR_PX + 2 + FAR_PX,
      /* 只用它的深浅，颜色那一层躲不掉，就用最省的一种：二十四兆减到六兆 */
      t = new T.WebGLRenderTarget(NEAR_PX, h, {
        format: T.RedFormat,
        depthTexture: new T.DepthTexture(NEAR_PX, h, T.UnsignedIntType),
      }),
      d = t.depthTexture!;
    d.compareFunction = T.LessEqualCompare;
    d.minFilter = d.magFilter = T.LinearFilter;
    shared.uCastMap.value = d;
    /* 图上近处那块、远处那块各从哪里开始、占多大 */
    shared.uCastTile.value.set(NEAR_PX / h, (NEAR_PX + 2) / h, FAR_PX / NEAR_PX, FAR_PX / h);
    return t;
  }
  private unmap() {
    this.map?.depthTexture?.dispose();
    this.map?.dispose();
    this.map = undefined;
    this.renew();
  }
  private drop() {
    shared.uCastK.value.x = 0;
    shared.uCastMap.value = blankDepth;
    this.unmap();
    this.things.bright();
    this.at.x = 1e9;
  }
}
