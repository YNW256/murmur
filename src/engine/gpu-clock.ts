import type { WebGLRenderer } from "three";

type Ext = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
/** 同时在路上的最多几份：显卡忙不过来时答得慢，别越积越多 */
const MOST = 6;
/**
 * 显卡画一整帧花了多少毫秒。浏览器给看就量得准；不给看的（Safari）插一面小旗估一个，差三四毫秒，够看出还有没有富余。
 * 只量整帧、按平常的节奏一帧一帧画的时候准（和“连着画、等显卡干完”差不到一成五）。显卡已经排不过来时，
 * 前后两帧叠在一起，会多报一半以上：只能当“满了”看
 */
export class GpuClock {
  private gl: WebGL2RenderingContext;
  private ext: Ext | null;
  private due: WebGLQuery[] = [];
  private idle: WebGLQuery[] = [];
  private going = false;
  private ears = new Set<{ every: number; hear: (ms: number) => void }>();
  private rest = 0;
  /** 估的时候插着的那面旗 */ private flag?: WebGLSync;
  constructor(r: WebGLRenderer) {
    this.gl = r.getContext() as WebGL2RenderingContext;
    this.ext = this.gl.getExtension("EXT_disjoint_timer_query_webgl2") as Ext | null;
  }
  /** 这个浏览器给不给看准的 */
  get works() {
    return !!this.ext;
  }
  /** 想知道的来报个名：隔几帧量一次，量到了告诉谁。没人报名就什么都不做。返回“不用再告诉我了” */
  listen(every: number, hear: (ms: number) => void) {
    const ear = { every, hear };
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  }
  /** 一帧开始画 */
  start() {
    const { gl, ext, due } = this;
    if (!ext) return;
    if (due.length) this.read();
    if (!this.ears.size || this.going || due.length >= MOST) return;
    if (++this.rest < Math.min(...Array.from(this.ears, (e) => e.every))) return;
    this.rest = 0;
    const q = this.idle.pop() ?? gl.createQuery();
    if (!q) return;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    due.push(q);
    this.going = true;
  }
  /** 这一帧都交代完了 */
  stop() {
    if (!this.ext) return this.guess();
    if (!this.going) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.going = false;
  }
  /** 估一个：这一帧都交出去了，插一面旗，看多久以后立起来 */
  private guess() {
    const { gl } = this;
    if (this.flag || !this.ears.size) return;
    if (++this.rest < Math.min(...Array.from(this.ears, (e) => e.every))) return;
    this.rest = 0;
    const flag = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!flag) return;
    gl.flush();
    this.flag = flag;
    const from = performance.now(),
      look = () => {
        const up = gl.isContextLost() || gl.getSyncParameter(flag, gl.SYNC_STATUS) === gl.SIGNALED,
          ms = performance.now() - from;
        if (!up && ms < 1000) return void setTimeout(look, 1);
        gl.deleteSync(flag);
        this.flag = undefined;
        /* 切走过的不算 */
        if (up && !document.hidden) for (const { hear } of this.ears) hear(Math.max(0.5, ms - 1));
      };
    setTimeout(look, 1);
  }
  /** 显卡答了话的那几份。不停下来等，没答的下一帧再问 */
  private read() {
    const { gl, due } = this,
      /* 中途换过频率、切走过，这一批都不算 */
      torn = gl.getParameter(this.ext!.GPU_DISJOINT_EXT) as boolean;
    while (due.length && gl.getQueryParameter(due[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = due.shift()!,
        ms = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
      this.idle.push(q);
      if (!torn && ms > 0 && ms < 1000) for (const { hear } of this.ears) hear(ms);
    }
  }
}
