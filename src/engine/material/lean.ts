import * as T from "three";
import type { Stage } from "../stage";
import { alive, slim, SLIM, type Slim } from "./surface";
import { shared } from "./shared";

/** 镜头停着、场面也没换，过了这么多毫秒才备下一份：编好的头一次画，显卡要停下来再备一道，头一回开网页时每份两三百毫秒 */
const REST = 2500,
  /** 只备这几种。每一种单独量过：省下来的全在它们身上，别的备了只是多顿几下 */ WORTH =
    /^(leaf-once|things-solid|things-crown|pool|pool-bed)$/;
type Spare = {
  /** 照着什么样的场面编的。场面变了就作废 */ key: string;
  program: { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
  done: boolean;
};
/**
 * 没有雨雪、没有灯的时候，着色器里那几段虽然走不到，显卡照样要为它们留地方，哪儿都跟着慢。
 * 所以每种材质另备一份去掉这几段的，用得上的时候换过去，画出来一模一样。
 *
 * 开场编的只有什么都有的那一份。这里等闲下来才在后台一份一份地编，编好一份换一份；
 * 天一下雨、灯一亮，当场换回原来那份，它早就编好了，不会顿。
 */
export class Lean {
  private spares = new WeakMap<T.Material, Map<Slim, Spare>>();
  private brewing?: { m: T.ShaderMaterial; spare: Spare };
  private seen = "";
  private since = 0;
  private eye = new T.Vector3();
  /** 上一帧是什么时候。页面停着不画的时候没什么可省，也就不备 */ private ran = 0;
  private timer = 0;
  /** 关掉就一直用什么都有的那一份 */ on = true;
  constructor(private stage: Stage) {}
  /** 换不换。头一回来的那一次不换：换一份要停两三百毫秒，省的还不如顿的显眼。藏着没人看的时候照换 */
  private get able() {
    return this.on && this.stage.warmed && (!this.stage.cold || document.hidden || this.rush);
  }
  /** 这一刻哪几段用不着 */
  private get idle(): Slim {
    const { uSeason: s, uWet: w, uLampK: l, uGlowInk: g, uMistGo: m } = shared,
      dry = s.value.x + s.value.y + w.value.x + w.value.y <= 0,
      dark = l.value.x <= 0 && g.value.w <= 0.001 && m.value.w <= 0;
    return SLIM[(dry ? 1 : 0) + (dark ? 2 : 0)];
  }
  /** 材质别的地方有没有变：摆没摆东西、有没有水、投不投影子 */
  private keyOf = (m: T.ShaderMaterial) =>
    `${m.defines.PLACED ?? 0}${m.defines.POOLS ?? 0}${this.stage.sun.castShadow}`;
  /** 还有没换上的；不等闲下来，马上就编。都是测试用的 */
  busy = false;
  rush = false;
  /** 每帧画之前叫一次，排在光、天气都定好以后 */
  frame() {
    this.ran = performance.now();
    const want = this.able ? this.idle : "";
    let left = false;
    for (const m of alive) {
      if (!WORTH.test(m.name)) continue;
      const s = want && this.spares.get(m)?.get(want),
        ready = s && s.done && s.key === this.keyOf(m);
      slim(m, ready ? want : "");
      left ||= !ready;
    }
    this.busy = !!want && left;
    if (!this.busy) return;
    /* 场面还在变就等它定下来 */
    const now = performance.now(),
      seen = want + this.stage.sun.castShadow;
    if (seen !== this.seen || this.stage.brewing || !this.eye.equals(this.stage.camera.position)) {
      this.seen = seen;
      this.since = now;
      this.eye.copy(this.stage.camera.position);
    }
    this.timer ||= window.setTimeout(this.brew, 60);
  }
  /** 编下一份。画面里看得见的才编 */
  private brew = () => {
    this.timer = 0;
    const { stage } = this,
      { renderer: r } = stage,
      want = this.able ? this.idle : "",
      again = (ms: number) => (this.timer = window.setTimeout(this.brew, ms));
    if (performance.now() - this.ran > 400) return;
    if (performance.now() - this.since < REST && !this.rush) return void again(200);
    if (this.brewing) {
      const { spare } = this.brewing;
      if (!spare.program.isReady()) return void again(60);
      /* 编好的第一次用之前，还要和显卡对一遍有哪些数，先对好，换上去的那一帧才不顿 */
      spare.program.getUniforms();
      spare.program.getAttributes();
      spare.done = true;
      this.brewing = undefined;
      this.since = performance.now();
      return void again(60);
    }
    if (!want || document.hidden) return;
    let next: T.Mesh | undefined;
    for (const scene of [stage.scene, ...stage.wings])
      scene.traverseVisible((o) => {
        const m = (o as T.Mesh).material as T.ShaderMaterial;
        if (next || !alive.has(m) || !WORTH.test(m.name)) return;
        const s = this.spares.get(m)?.get(want);
        if (s?.key !== this.keyOf(m)) next = o as T.Mesh;
      });
    if (!next) return void (this.busy = false);
    const m = next.material as T.ShaderMaterial;
    slim(m, want);
    stage.upon(stage.offstage(next), () => r.compile(next!, stage.camera, stage.scene));
    const { currentProgram: program } = r.properties.get(m) as { currentProgram: Spare["program"] };
    slim(m, "");
    const spare = { key: this.keyOf(m), program, done: false };
    if (!this.spares.has(m)) this.spares.set(m, new Map());
    this.spares.get(m)!.set(want, spare);
    this.brewing = { m, spare };
    again(30);
  };
}
