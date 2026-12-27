import type { Knob, Quality } from "./quality";
import type { Stage } from "./stage";

/** 半秒一份的读数 */
export type Reading = {
  /** 一秒几帧，半秒里平均的 */ fps: number;
  /** 一帧隔多少毫秒 */ ms: number;
  /** 最近这些帧平均多少毫秒一帧，攒够才有 */ usual?: number;
  /** 最慢的那百分之一平均多少毫秒一帧，攒够才有 */ worst?: number;
  /** 脚本一帧花多少毫秒 */ script: number;
  /** 显卡一帧花多少毫秒。浏览器不给看的就是空的 */ card?: number;
  /** 一帧画几次、多少三角形，影子、倒影那几遍都算 */ calls: number;
  tris: number;
  /** 画着多少片草、台上多少件东西 */ blades: number;
  things: number;
  /** 清晰度：按屏幕的几倍画，画布实际多少像素 */ sharp: number;
  px: [w: number, h: number];
  /** 图和网格各占多少显存，MB，约数 */ images: number;
  meshes: number;
  /** 编了几份着色器 */ programs: number;
  /** 自动档这一刻比平常省了哪几样 */ trimmed: Knob[];
  /** 撞到的是哪一边：脚本，还是显卡。都还有富余就是空的 */ limit?: "script" | "card";
};
type Ear = { /** 半秒一次 */ read?(r: Reading): void; /** 每画完一帧 */ frame?(): void };
const /** 半秒算一次 */ EVERY = 0.5,
  /** 曲线留最近几秒 */ SPAN = 3,
  /** 最慢的百分之一从多少帧里挑 */ MANY = 600,
  mean = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length;

/**
 * 量快慢。有人看的时候才工作：那时候画面不动也照常每帧画，这样量的才是真的；
 * 没人看，不数、不多画一帧，什么都不动的时候照旧一帧不画。
 */
export class Gauge {
  /** 最近几秒每一帧隔了多少毫秒，旧的在前，画曲线用 */
  readonly trace: number[] = [];
  now?: Reading;
  private ears = new Set<Ear>();
  private deaf?: () => void;
  private kept = 0;
  private gaps: number[] = [];
  private script: number[] = [];
  private card: number[] = [];
  private sum = 0;
  private long: number[] = [];
  constructor(
    private stage: Stage,
    private quality: Quality,
    /** 台上现在有多少 */ private census: () => { blades: number; things: number },
  ) {
    stage.movers.push(() => this.beat());
    stage.framing.push(() => this.ears.size && this.count());
  }
  /** 有人看着呢。返回“不看了” */
  watch(ear: Ear) {
    const { stage } = this;
    if (!this.ears.size) {
      this.clear();
      this.trace.length = this.long.length = this.kept = 0;
      this.now = undefined;
      stage.renderer.info.autoReset = false;
      this.deaf = stage.gpu.listen(3, (ms) => this.card.push(ms));
      stage.requestRender();
    }
    this.ears.add(ear);
    if (this.now) ear.read?.(this.now);
    return () => {
      if (!this.ears.delete(ear) || this.ears.size) return;
      stage.renderer.info.autoReset = true;
      this.deaf?.();
    };
  }
  private clear() {
    this.gaps = [];
    this.script = [];
    this.card = [];
    this.sum = 0;
  }
  private drawn = { calls: 0, tris: 0 };
  /** 一帧要画好几遍（影子、倒影、主画面），加在一起才是真的。上一帧的总数，到这一帧开画前才齐 */
  private count() {
    const { info } = this.stage.renderer;
    this.drawn = { calls: info.render.calls, tris: info.render.triangles };
    info.reset();
  }
  private beat() {
    if (!this.ears.size) return false;
    const { stage } = this,
      gap = stage.gap * 1000;
    /* 切走又回来的那一下不算 */
    if (stage.flowing && gap > 0 && gap < 1000) {
      this.gaps.push(gap);
      this.sum += gap;
      this.script.push(stage.spent);
      this.trace.push(gap);
      this.kept += gap;
      while (this.kept - this.trace[0] > SPAN * 1000) this.kept -= this.trace.shift()!;
      this.long.push(gap);
      if (this.long.length > MANY) this.long.shift();
      if (this.sum >= EVERY * 1000) this.tell();
    }
    for (const e of this.ears) e.frame?.();
    return true;
  }
  private tell() {
    const { stage, quality, long } = this,
      { renderer: r, ledger, canvas } = stage,
      ms = mean(this.gaps),
      script = mean(this.script),
      /* 显卡排不过来时会多报：最多当它占满了 */
      card = this.card.length ? Math.min(ms, mean(this.card)) : this.now?.card,
      fps = 1000 / ms,
      was = this.now?.fps ?? 0,
      most = Math.max(script, card ?? 0);
    this.now = {
      /* 差不到一帧的不改，免得数字在 59 和 60 之间跳 */
      fps: Math.abs(fps - was) < 0.8 ? was : fps,
      ms,
      usual: long.length < 10 ? undefined : mean(long),
      worst:
        long.length < 100
          ? undefined
          : mean([...long].sort((a, b) => b - a).slice(0, Math.ceil(long.length / 100))),
      script,
      card,
      calls: this.drawn.calls,
      tris: this.drawn.tris,
      ...this.census(),
      sharp: r.getPixelRatio(),
      px: [canvas.width, canvas.height],
      /* 画布自己也占：四倍抗锯齿的颜色和深浅，再加上摆上屏幕的那几张 */
      images: (ledger.images + canvas.width * canvas.height * 44) / 1048576,
      meshes: ledger.meshes / 1048576,
      programs: r.info.programs?.length ?? 0,
      trimmed: quality.trimmed,
      limit: most > ms * 0.85 ? (script > (card ?? 0) ? "script" : "card") : undefined,
    };
    this.clear();
    for (const e of this.ears) e.read?.(this.now);
  }
}
