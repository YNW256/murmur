/**
 * 开场抢跑：摆景之前先把头一帧要的着色器交给显卡，照上次离开时台上有的来（things/rehearsal.ts 的 ahead）。
 * 用替身去要，和真的差一个开关就白编一份，慢的手机上一份要一两秒。所以逐份看：先交的都真的画到了，头一帧要的也都先交了
 */
import { check, open, settle, suite } from "./kit.mjs";

/** 从 WebGL 那头数：哪份着色器是在哪一步交的、在哪一步头一回画 */
const count = () => {
  const P = WebGL2RenderingContext.prototype,
    { linkProgram, useProgram } = P,
    mark = performance.mark.bind(performance),
    at = new Map();
  let phase = "",
    now;
  window.links = [];
  performance.mark = (n, ...a) => {
    phase = n;
    return mark(n, ...a);
  };
  P.linkProgram = function (g) {
    at.set(g, { g, asked: phase, drawn: "" });
    links.push(at.get(g));
    return linkProgram.call(this, g);
  };
  P.useProgram = function (g) {
    now = at.get(g);
    return useProgram.call(this, g);
  };
  for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
    const f = P[k];
    P[k] = function (...a) {
      if (now) now.drawn ||= phase;
      return f.apply(this, a);
    };
  }
};
const look = (p) =>
  p.evaluate(() => {
    const names = new Map(demo.stage.renderer.info.programs.map((q) => [q.program, q.name])),
      of = (l) => l.map((x) => names.get(x.g)).filter(Boolean),
      early = links.filter((l) => l.asked === "set-world");
    return {
      early: early.length,
      wasted: of(early.filter((l) => !l.drawn)),
      late: of(
        links.filter((l) => /^(set-(asked|laid)|lay-|curtain-)/.test(l.asked) && /curtain/.test(l.drawn)),
      ),
    };
  });
/** 只在后头露面的小东西、这个机位看不见的侧面不算 */
const SMALL = /^(backing|side|life-|crown-gaps|clouds|stars|things-roof|leaf-(flower|foliage)-depth)/;

await suite({ title: "开场抢跑", together: 2 }, async () => {
  const p = await open({ width: 700, height: 460, varied: true });
  await p.addInitScript(count);
  await p.reload();
  await p.waitForFunction(() => document.body.classList.contains("born"));
  const { early, wasted, late } = await look(p);
  check(
    "默认那一小块：先交了十来份，一份不白编",
    early >= 10 && !wasted.length,
    `${early} 份，白编 ${wasted}`,
  );
  check("头一帧要的都先交了", !late.filter((n) => !SMALL.test(n)).length, late.join());
  for (const id of ["orchard", "m-lake", "longhouse"]) {
    await p.evaluate((id) => demo.load(structuredClone(demo.scenes.find((s) => s.id === id).doc)), id);
    await p.waitForTimeout(1200);
    await settle(p);
    await p.waitForTimeout(800);
    await p.reload();
    await p.waitForFunction(() => document.body.classList.contains("born"), null, { timeout: 20000 });
    const r = await look(p),
      lost = r.wasted.filter((n) => !SMALL.test(n)),
      missed = r.late.filter((n) => !SMALL.test(n));
    check(`${id}：先交的都用上了`, r.early >= 14 && !lost.length, `${r.early} 份，白编 ${lost}`);
    check(`${id}：大的都先交了`, missed.length <= 1, missed.join());
  }
});
