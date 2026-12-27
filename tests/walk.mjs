/**
 * 进度条的走法（ui/first/walk.ts）：不开浏览器。
 * 照最难走的样子演：脚本一停就是一两秒，中间只露几帧面；看得见的那个头只能往前，不能退，也不能停一下冲一下。
 */
import { bundle } from "./node.mjs";

/* 假的网页：钟由这里拨，动画照自己写明的时间走，和浏览器一样不管脚本停没停 */
let now = 0,
  asks = [];
globalThis.requestAnimationFrame = (f) => (asks.push(f), asks.length);
globalThis.cancelAnimationFrame = () => (asks = []);
globalThis.document = { createElement: () => fillOf() };
const bezier = ([a, b, c, d], x) => {
  let lo = 0,
    hi = 1,
    t = 0;
  const at = (p, q) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3;
  for (let k = 0; k < 40; k++) {
    t = (lo + hi) / 2;
    if (at(a, c) < x) lo = t;
    else hi = t;
  }
  return at(b, d);
};
const fillOf = () => {
  const e = {
    parentNode: undefined,
    remove() {
      const l = e.parentNode.kids;
      l.splice(l.indexOf(e), 1);
      e.parentNode = undefined;
    },
    animate(keys, { duration, easing }) {
      const [a, b] = keys.map((q) => +/\((-?[\d.]+)px/.exec(q.transform)[1]),
        curve = /\((.+)\)/.exec(easing)[1].split(",").map(Number);
      e.where = () =>
        a + (b - a) * bezier(curve, Math.min(1, Math.max(0, (now - e.run.startTime) / duration)));
      e.ends = () => e.run.startTime + duration;
      return (e.run = {});
    },
  };
  return e;
};
const LONG = 200,
  track = () => {
    const t = {
      kids: [],
      append(e) {
        t.kids.push(e);
        e.parentNode = t;
      },
      get firstChild() {
        return t.kids[0];
      },
      replaceChildren: () => (t.kids.length = 0),
    };
    return t;
  };
/** 看得见的头在哪：最靠前的那一条，0 到 1 */
const head = (t) => t.kids.reduce((m, e) => Math.max(m, e.where() / LONG + 1), 0);
const frame = (t) => {
  const l = asks;
  asks = [];
  for (const f of l) f(now);
  for (const e of [...t.kids]) if (now >= e.ends() && !e.done) ((e.done = true), e.run.onfinish?.());
};

const { walker } = await bundle(`export { walker } from "ROOT/src/ui/first/walk";`);
let passed = 0;
const failed = [],
  check = (name, ok, more = "") => {
    if (ok) return void passed++;
    failed.push(name);
    console.log("没过  ", name, more);
  };
let luck = 7;
const dice = () => ((luck = (luck * 16807) % 2147483647) % 1000) / 1000;

for (const [name, ease, apart] of [
  ["难走的", [0, 0, 1, 1], 400],
  ["开场", [0.25, 0.6, 0.35, 1], 120],
]) {
  const t = track(),
    w = walker(t, () => LONG, ease, apart),
    line = [];
  let ms = 4000,
    was = now;
  for (let i = 0; i < 20; i++) {
    /* 新的一步开始；这一步实际要多久忽长忽短 */
    ms = i ? ms * 0.4 + (now - was) * 0.6 : ms;
    was = now;
    w.to((i + 0.92) / 20, ms * 1.05);
    const end = now + 2500 + dice() * 3500;
    /* 先露几十帧面，再一口气画，脚本一停三百毫秒到一秒半，动画自己照走 */
    for (let k = 0; k < 40; k++) {
      now += 16.7;
      frame(t);
      line.push([now, head(t)]);
    }
    while (now < end) {
      const till = now + 300 + dice() * 1200;
      for (; now < till; now += 16.7) line.push([now, head(t)]);
      frame(t);
    }
  }
  const back = line.reduce((m, [, k], i) => (i ? Math.min(m, k - line[i - 1][1]) : m), 0),
    jump = line.reduce((m, [, k], i) => (i ? Math.max(m, k - line[i - 1][1]) : m), 0);
  check(`${name}：从头到尾没有往回退`, back > -0.0006, back);
  check(`${name}：没有一下蹿出去`, jump < 0.012, jump);
  check(`${name}：走到了头`, line.at(-1)[1] > 0.93, line.at(-1)[1]);
  check(`${name}：走完的条子收掉了，不越攒越多`, t.kids.length < 4, t.kids.length);
  if (name === "难走的") {
    let still = 0,
      most = 0;
    for (let i = 1; i < line.length; i++) {
      still = line[i][1] - line[i - 1][1] < 1e-5 ? still + line[i][0] - line[i - 1][0] : 0;
      most = Math.max(most, still);
    }
    check("难走的：一直在往前挪，停不过三秒", most < 3000, Math.round(most));
  }
  check(`${name}：靠后的目标不理`, w.to(0.1, 100) === false);
  w.reset();
  check(`${name}：回到起点，重新能走`, head(t) === 0 && w.to(0.1, 100));
}
console.log(`进度条：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
