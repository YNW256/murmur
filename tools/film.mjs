/**
 * 看动作：只画要看的那几个时刻，中间的只算不画，也不用真的等那几秒。同一份任务跑几次，画面都一样。
 *   node tools/film.mjs 任务.json 输出.jpg
 *   node tools/film.mjs                        打印一份能直接改的任务
 * 任务里只有 at 是一定要写的：
 *   scene    先摆哪一处小景：编号或者名字。不写就是默认那片草地
 *   strokes  或者自己摆："@wheat-field~0~5~60 0,0"，写法和相册里存的一样
 *   set      再改几个参数：{ "day.time": 21, "scene.wind": true }
 *   look     镜头在哪、看哪：[[1.6, 0.9, 2.2], [0, 0.2, 0]]
 *   hand     手划过：[[第几秒, x, 离地, z], …]，地上的坐标，单位米。走完最后一点，手就离开
 *   ball     放一个球：[第几秒, x, z, 往 x 的速度, 往 z 的速度]
 *   acts     第几秒做什么：[[0.5, "demo.set('look.snow', 1)"], …]
 *   at       要看哪几个时刻，秒。先挑六张看，不够再加
 *   size, cols, title, scale   每格多大、一排几格、标题、放大几倍
 * PAGE 指到别的网页，默认是 dist/index.html。
 */
import fs from "node:fs";
import { shut } from "./slot.mjs";
const [, , file, out] = process.argv;
if (!file || !out) {
  console.log(
    JSON.stringify(
      {
        title: "手划过小屋门口的草",
        scene: "林边小屋",
        set: { "scene.wind": false },
        look: [
          [1.6, 0.9, 2.2],
          [0, 0.2, 0.6],
        ],
        hand: [
          [0.1, -0.6, 0.15, 1],
          [0.8, 0.8, 0.15, 1],
        ],
        at: [0, 0.3, 0.5, 0.8, 1.1, 1.8],
      },
      null,
      2,
    ),
  );
  console.error("用法：node tools/film.mjs 任务.json 输出.jpg。上面是一份例子，存成文件就能跑");
  process.exit(file ? 2 : 0);
}
const stop = (why) => {
    console.error("任务写得不对：" + why);
    process.exit(2);
  },
  KEYS = "scene strokes set look hand ball acts at size cols title scale".split(" ");
let job;
try {
  job = JSON.parse(fs.readFileSync(file, "utf8"));
} catch (e) {
  stop(`读不了 ${file}：${e.message}`);
}
const odd = Object.keys(job).filter((k) => !KEYS.includes(k));
if (odd.length) stop(`不认识 ${odd.join("、")}。能写的有 ${KEYS.join("、")}`);
if (!Array.isArray(job.at) || !job.at.length || !job.at.every((s) => s >= 0)) stop("at 要写成一串秒数");
if (job.look && !(job.look.length === 2 && job.look.every((q) => q.length === 3)))
  stop("look 要写两个点：镜头在哪、看哪");
if (job.hand && !job.hand.every((q) => q.length === 4)) stop("hand 的每一点要写四个数：第几秒、x、离地、z");
if (job.at.length > 24) console.error(`要看 ${job.at.length} 张，有点多：先挑六张够不够？`);
/* 查完了才去排队开浏览器 */
const { browser, open, spot } = await import("../tests/kit.mjs"),
  { freeze } = await import("../tests/clock.mjs"),
  [W, H] = job.size ?? [440, 300],
  frame = (s) => Math.round(s * 60);
let code = 0;
try {
  const p = await open({ width: W * 2, height: H * 2, bare: true });
  await freeze(p);
  const wrong = await p.evaluate(async ({ scene, strokes, set, look }) => {
    if (scene) {
      const s = demo.scenes.find((s) => s.id === scene || s.name === scene);
      if (!s) return `没有“${scene}”这处小景。有：${demo.scenes.map((s) => s.name).join("、")}`;
      demo.load(s.doc);
      demo.pose(s.look[0], s.look[1], true);
    }
    if (strokes) demo.set("paint.strokes", strokes);
    for (const [k, v] of Object.entries(set ?? {})) demo.set(k, v);
    if (look) demo.pose(look[0], look[1], true);
    demo.set("scene.ball", false);
    await tick.settle();
    if (look) demo.pose(look[0], look[1], true);
    /* 倒影是照着上一帧画的：先画两张，第一格才有 */
    for (let k = 0; k < 2; k++) await tick.step(() => demo.stage.render());
  }, job);
  if (wrong) stop(wrong);
  const way = [];
  for (const [s, x, y, z] of job.hand ?? []) way.push([frame(s), ...(await spot(p, x, y, z))]);
  const shots = await p.evaluate(
    async ({ way, acts, at, ball, W, H }) => {
      const { stage } = demo,
        got = new Map(),
        move = (x, y, type) => {
          const e = new PointerEvent(type, {
            clientX: x,
            clientY: y,
            pointerId: 1,
            pointerType: "mouse",
            bubbles: true,
          });
          Object.defineProperty(e, "timeStamp", { value: performance.now() });
          stage.canvas.dispatchEvent(e);
        },
        shoot = (dot) => {
          stage.render();
          const c = new OffscreenCanvas(W * 2, H * 2),
            g = c.getContext("2d");
          g.drawImage(stage.canvas, 0, 0, W * 2, H * 2);
          if (dot) {
            g.arc(dot[0], dot[1], 9, 0, 7);
            g.fillStyle = "#fff";
            g.strokeStyle = "#d33";
            g.lineWidth = 3;
            g.fill();
            g.stroke();
          }
          return c;
        };
      let dot;
      for (let i = 0; i <= at.at(-1); i++) {
        for (const [n, f] of acts) if (n === i) (0, eval)(f);
        if (ball && ball[0] === i) {
          const t = demo.toy,
            [, x, z, vx, vz] = ball;
          /* 刚放出来的球会自己从天上落下来，等它起步了再挪到要它在的地方 */
          demo.set("scene.ball", true);
          for (let k = 0; k < 3; k++) await tick.step();
          Object.assign(t, { lost: 0, held: false, free: true });
          t.p.set(x, t.restAt(x, z), z);
          t.last.set(x, z);
          t.v.set(vx, 0, vz);
          t.wake();
        }
        const k = way.findIndex((q) => q[0] >= i);
        if (k >= 0 && i >= way[0][0]) {
          const [b, a] = [way[k], way[Math.max(0, k - 1)]],
            t = b[0] === a[0] ? 1 : (i - a[0]) / (b[0] - a[0]);
          dot = [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
          move(...dot, "pointermove");
        } else if (dot && k < 0) {
          dot = undefined;
          move(0, 0, "pointerleave");
        }
        await tick.step(() => {
          if (at.includes(i)) got.set(i, shoot(dot));
        });
      }
      const urls = [];
      for (const [i, c] of got) {
        const f = new FileReader();
        f.readAsDataURL(await c.convertToBlob({ type: "image/jpeg", quality: 0.88 }));
        await new Promise((r) => (f.onload = r));
        urls.push([i, f.result]);
      }
      return urls;
    },
    {
      way,
      acts: (job.acts ?? []).map(([s, f]) => [frame(s), f]),
      at: job.at.map(frame).sort((a, b) => a - b),
      ball: job.ball && [frame(job.ball[0]), ...job.ball.slice(1)],
      W,
      H,
    },
  );
  const cols = job.cols ?? Math.min(4, shots.length),
    top = job.title ? 40 : 0,
    sheet = await browser.newPage({
      viewport: { width: cols * W, height: Math.ceil(shots.length / cols) * H + top },
      deviceScaleFactor: job.scale ?? 1,
    });
  await sheet.setContent(
    `<style>body{margin:0;font:600 15px sans-serif}h1{margin:0;font-size:18px;line-height:40px;padding:0 14px;background:#f6f1e3;color:#33502f}
    div{position:relative;float:left;width:${W}px;height:${H}px}img{width:100%;height:100%}b{position:absolute;left:8px;top:6px;background:#fffc;padding:1px 7px;border-radius:9px}</style>` +
      (job.title ? `<h1>${job.title}</h1>` : "") +
      shots.map(([i, u]) => `<div><img src="${u}"><b>${(i / 60).toFixed(2)} 秒</b></div>`).join(""),
  );
  await sheet.waitForFunction(() => [...document.images].every((i) => i.complete));
  await sheet.screenshot({ path: out, ...(/jpe?g$/.test(out) ? { type: "jpeg", quality: 88 } : {}) });
  const { frames, drawn } = await p.evaluate(() => __eyes);
  console.log(`${out}：走了 ${frames} 帧，真画了 ${drawn} 张`);
} catch (e) {
  code = 1;
  console.error(
    "没拍成：" +
      String(e.message ?? e)
        .split("\n")
        .slice(0, 3)
        .join(" "),
  );
} finally {
  await shut(browser);
  process.exit(code);
}
