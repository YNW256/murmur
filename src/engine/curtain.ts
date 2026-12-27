/** 开幕：头一帧要的着色器先备齐，再让人看 */
import * as T from "three";
import type { Stage } from "./stage";

type Program = { id: number; program: WebGLProgram; isReady(): boolean };
type Draw = T.WebGLRenderer["renderBufferDirect"];

/** 同时编几份。全交出去反而慢：抢处理器，头一份要等到最后才出来，后面那道活也就开不了工 */
const MOST = 6,
  /** 隔多久看一眼编好了没有，毫秒 */ PEEK = 4,
  /** 等到这么久还没齐，就不等了：照平常那样边编边画 */ PATIENCE = 15000;

/**
 * 头一帧要用十几份着色器。照平常那样画，three 是编一份、等一份，第一次打开这个网页要干等将近四秒。
 * 这里先假装画一遍：画到哪样东西，只把它的着色器交给显卡，不等它，十几份就一起编。
 * 哪份编好了，就悄悄画一下那样东西：头一次画，显卡还要再备一道，几十到一百毫秒，不如趁别的还在编的时候做掉。
 * 一次只画一样，画完等显卡歇下来再画下一样：显卡忙着的时候去问它话，脚本就得停在那儿干等，后面的也交不出去。
 * 开场大半的时间就是显卡在一样接一样地备这第二道，它一次只做一样，催不快；不等它、一口气全塞过去，总共只省几十毫秒，
 * 进度条却会早早走到头，在那儿干等。
 * 这期间画布藏着，台上什么也不动（stage.hold）。都备齐了，正正经经画一帧，等显卡真画完，再叫 then。
 * 前台没事干的这一会儿，别的活（画地面、排界面）照样做；ready 说它们做完了没有。
 * tell 报进度：一共要备 all 道（每份编一道、头一回画一道），备好了 done 道
 */
export const raiseCurtain = (
  stage: Stage,
  ready: () => boolean,
  then: () => void,
  tell: (done: number, all: number) => void = () => {},
) => {
  const { renderer: r, scene } = stage,
    gl = r.getContext() as WebGL2RenderingContext,
    { properties } = r as unknown as { properties: { get(m: T.Material): { currentProgram: Program } } },
    draw = r.renderBufferDirect,
    waiting = new Set<Program>(),
    /** 已经画过一回的：哪份着色器、画在屏幕上还是图上 */ drawn = new Set<string>(),
    /** 头一帧用得到的材质，各备到第几道了 */ steps = new Map<T.Material, 0 | 1 | 2>(),
    asked = new WeakSet<T.Material>(),
    start = performance.now();
  /** 这一遍里，还有没交代的、没编好的、没画过的 */
  let left = false,
    /** 这一遍还能不能真画一样 */ may = false,
    /** 显卡做完上一样了没有 */ busy: WebGLSync | null = null;
  const fence = () => {
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return s;
  };
  const passed = (s: WebGLSync | null) => {
    if (s && gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.UNSIGNALED) return false;
    gl.deleteSync(s);
    return true;
  };
  /** 只交代，不等；编好了的，头一回才真画 */
  const ask: Draw = function (camera, of, geometry, material, object, group) {
    if (!steps.has(material)) steps.set(material, 0);
    if (!asked.has(material) && waiting.size >= MOST) {
      left = true;
      return;
    }
    asked.add(material);
    /* 投影用的材质不是东西自己那份，所以找个替身穿上它，去问 three 要着色器 */
    const stand = Object.create(object, { material: { value: material } }) as T.Object3D,
      only = { traverse: (f: (o: T.Object3D) => void) => f(stand), traverseVisible() {} };
    r.compile(only as unknown as T.Object3D, camera, (of as T.Scene | null) ?? scene);
    const p = properties.get(material).currentProgram,
      name = p.id + (r.getRenderTarget() ? "图" : "屏");
    if (!p.isReady()) {
      waiting.add(p);
      left = true;
      return;
    }
    steps.set(material, drawn.has(name) ? 2 : 1);
    if (drawn.has(name)) return;
    if (!may) {
      left = true;
      return;
    }
    may = false;
    drawn.add(name);
    steps.set(material, 2);
    draw.call(r, camera, of, geometry, material, object, group);
    busy = fence();
  };
  const pretend = (act: () => void) => {
    r.renderBufferDirect = ask;
    try {
      act();
    } finally {
      r.renderBufferDirect = draw;
    }
  };
  /* 给 tools/boot.mjs 看的记号 */
  performance.mark("curtain-asked");
  for (const f of stage.early) f();
  /* 影子图、灯影、倒影也只是交代一声；它们以为自己画过了，所以每次都要叫它们重来 */
  let behind = true,
    /** 上一遍是从哪儿看的 */ seen = "";
  const { camera: eye } = stage,
    /** 界面装好以后镜头会挪一下（简介开着的时候隔着一扇窗看），看得见的就不一样了：影子、远近都要重新交代一遍 */
    shifted = () => {
      const now = [
        ...eye.position.toArray(),
        ...eye.quaternion.toArray(),
        ...eye.projectionMatrix.elements,
      ].join();
      return now !== seen && ((seen = now), true);
    };
  const round = (real: boolean) => {
    may = real;
    if (behind) {
      left = false;
      for (const f of stage.redo) f();
      pretend(() => stage.prepare());
      behind = left;
    }
    left = false;
    pretend(() => {
      stage.sun.shadow.needsUpdate = true;
      stage.show();
    });
    let done = 0;
    for (const n of steps.values()) done += n;
    tell(done, steps.size * 2);
    if (!waiting.size && !left && !behind) performance.mark("curtain-programs");
  };
  shifted();
  round(false);

  const finish = () => {
    performance.mark("curtain-ready");
    for (const f of stage.redo) f();
    stage.sun.shadow.needsUpdate = true;
    stage.render();
    /* 等显卡把这一帧真的画完 */
    const done = fence();
    const wait = () => {
      const late = performance.now() - start > PATIENCE;
      if (!late && !passed(done)) return void setTimeout(wait, PEEK);
      stage.hold = false;
      stage.opened = performance.now();
      stage.requestRender();
      then();
    };
    wait();
  };
  const step = () => {
    const late = performance.now() - start > PATIENCE;
    let fresh = false;
    for (const p of waiting)
      if (p.isReady()) {
        waiting.delete(p);
        fresh = true;
      }
    if (busy && passed(busy)) busy = null;
    if (shifted()) behind = fresh = true;
    /* 有空位就先把下一份交出去；没有可交的了，再挑一样编好的画一下 */
    if (fresh) round(false);
    else if (!busy && (left || behind) && [...steps.values()].includes(1)) round(true);
    if (late || (!waiting.size && !left && !behind && !busy && ready())) finish();
    else setTimeout(step, PEEK);
  };
  setTimeout(step, 0);
};
