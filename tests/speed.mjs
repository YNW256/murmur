/**
 * 流畅度：几个场面里，画一帧实际要多久（毫秒），同样的场面跑五遍取中位数；
 * 再看换一处景、随便摆一处的时候，最长的一帧有多长。
 */
import { shut } from "../tools/slot.mjs";
import { browser, open } from "./kit.mjs";

const p = await open({ width: 1440, height: 860, deviceScaleFactor: 2, seeing: true });
/* 连着画二十帧，等显卡全部干完，再除以二十 */
const cost = () =>
  p.evaluate(async () => {
    const { stage } = demo,
      gl = stage.renderer.getContext(),
      px = new Uint8Array(4),
      flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
      out = [];
    for (let k = 0; k < 5; k++) {
      flush();
      const t = performance.now();
      for (let i = 0; i < 20; i++) stage.render();
      flush();
      out.push((performance.now() - t) / 20);
      await new Promise((r) => setTimeout(r, 30));
    }
    return out.sort((a, b) => a - b)[2];
  });
const place = (id) => [
  `(() => { const s = demo.scenes.find((q) => q.id === "${id}"); demo.load(s.doc); demo.pose(s.look[0], s.look[1], true); })()`,
  "0",
];
const scenes = [
  ["小块 近看", () => demo.look("近看", true)],
  ["小块 整块", () => demo.look("整块", true)],
  ["草坡 正午", () => demo.set("area.size", "meadow"), () => demo.look("远望", true)],
  ["草坡 近处", () => demo.lens.look([1.6, 0.75, 3.2], [0.4, 0.25, 0.2], true)],
  ["草坡 高空", () => demo.lens.look([7, 22, 31], [0, 0, -2], true)],
  ["清晨大雾", () => demo.load(demo.dawn()), () => demo.look("远望", true)],
  ["萤火虫夜晚", () => demo.load(demo.night()), () => demo.look("远望", true)],
  ["林边小屋", ...place("cottage")],
  ["夜里的灯", ...place("lamplight")],
  ["黄昏的院子", ...place("m-dusk")],
  [
    "满坡的树林",
    () => {
      const d = structuredClone(demo.origin);
      Object.assign(d.area, { size: "meadow", woods: 1, rocks: 1, far: 60 });
      demo.load(d);
    },
    () => demo.look("远望", true),
  ],
];
for (const [name, ...steps] of scenes) {
  for (const f of steps) {
    await p.evaluate(f);
    await p.waitForTimeout(steps.length > 1 ? 3200 : 700);
  }
  const { calls, triangles } = await p.evaluate(() => {
    const { info } = demo.stage.renderer;
    info.autoReset = false;
    info.reset();
    demo.stage.render();
    info.autoReset = true;
    return { ...info.render };
  });
  console.log(
    name.padEnd(8, "　"),
    (await cost()).toFixed(1),
    "毫秒",
    `${calls} 次绘制，${Math.round(triangles / 1e4)} 万个面`,
  );
}
/* 换景：要算的都分到各帧里了，哪一帧都不该停住 */
const longest = (act) =>
  p.evaluate(async (act) => {
    const gaps = [];
    let on = true,
      last = performance.now();
    const f = () => {
      const t = performance.now();
      gaps.push(t - last);
      last = t;
      if (on) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    (0, eval)(act);
    await new Promise((r) => setTimeout(r, 4500));
    on = false;
    return Math.max(...gaps.slice(1));
  }, act);
for (const [name, act] of [
  ["回到空地", "demo.load(demo.origin)"],
  ["过溪的小路", place("brook")[0]],
  ["随便摆一处", "demo.load(demo.compose(5).doc)"],
  ["草坡上摆一处", "demo.load(demo.compose(8, true).doc)"],
])
  console.log("换到", name.padEnd(8, "　"), "最长的一帧", (await longest(act)).toFixed(0), "毫秒");
await shut(browser);
