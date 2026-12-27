/**
 * 动手的时候哪一下会卡：每个动作里最长的一帧有多长，那一帧里脚本占多少，是谁。
 *   node tools/ops.mjs [网页.html] [--only 放石头,画路] [--deep] [--least 32]
 * 看得懂名字要用 build.mjs --dev 打的网页。--deep 把超过 least 毫秒的那几帧从上往下拆开看。
 * 鼠标、键盘都是真的发进去的。画面超时而脚本不多的，是显卡没画完，或者在等显卡答话。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { costs, list, tree } from "./profile.mjs";
import { shut, takeSlot } from "./slot.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  flag = (name) => args.includes(name) && !!args.splice(args.indexOf(name), 1),
  only = opt("--only", "").split(",").filter(Boolean),
  least = +opt("--least", 32),
  json = opt("--json"),
  /** 不独占：只看是谁、传多少，不看快慢时用 */ share = flag("--share"),
  deep = flag("--deep"),
  /** 整个动作从头到尾，每个函数自己花了多少 */ whole = flag("--whole"),
  page = path.resolve(args[0] ?? path.join(root, "dist/index.html"));

const free = await takeSlot({ alone: !share }),
  b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] }),
  rows = [];
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 }),
    cdp = await p.context().newCDPSession(p);
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  p.setDefaultTimeout(6000);
  /* 当作来过的人打开，不出简介 */
  await p.addInitScript(() => {
    try {
      localStorage.setItem("murmur.about", "true");
      localStorage.setItem("murmur.named", "true");
      localStorage.setItem("murmur.time", '{"on":false}');
      localStorage.setItem("murmur.device", '{"mode":"balanced"}');
    } catch {
      /* 空白页没有这个 */
    }
  });
  await p.addInitScript(() => {
    window.__t = [];
    const f = () => {
      __t.push(performance.now());
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await p.goto(pathToFileURL(page).href);
  /* 等着色器都备好：这里看的是平时动手卡不卡，刚打开那一会儿归 boot.mjs 管 */
  await p.waitForTimeout(13000);
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 200 });

  const run = (f, a) => p.evaluate(f, a),
    wait = (ms) => p.waitForTimeout(ms),
    settle = async () => {
      await p.waitForFunction(() => demo.settled(), null, { timeout: 15000, polling: 50 }).catch(() => {});
      await wait(400);
    },
    spot = (x, z) =>
      run(
        ([x, z]) => {
          const { camera, canvas } = demo.stage,
            v = camera.position.clone().set(x, demo.land.height(x, z), z).project(camera),
            r = canvas.getBoundingClientRect();
          return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
        },
        [x, z],
      ),
    build = async (slot, id) => {
      await run(
        ([slot, id]) => {
          demo.enterMode("build");
          demo.choose(slot, id);
        },
        [slot, id],
      );
      await wait(900);
      await run(() => demo.lens.look([1.6, 2.6, 4.2], [0, 0.3, 0], true));
      await wait(500);
    },
    click = async (x, z) => {
      const [u, v] = await spot(x, z);
      await p.mouse.move(u - 30, v + 10);
      await wait(120);
      await p.mouse.move(u, v);
      await wait(200);
      await p.mouse.down();
      await p.mouse.up();
    },
    drag = async (points, ms) => {
      await p.mouse.move(...(await spot(...points[0])));
      await wait(150);
      await p.mouse.down();
      const n = Math.round(ms / 16);
      for (let i = 1; i <= n; i++) {
        const s = (i / n) * (points.length - 1),
          k = Math.min(points.length - 2, Math.floor(s)),
          [a, c] = [points[k], points[k + 1]];
        await p.mouse.move(...(await spot(a[0] + (c[0] - a[0]) * (s - k), a[1] + (c[1] - a[1]) * (s - k))));
        await wait(9);
      }
      await p.mouse.up();
    },
    /** 拖滑块：在网页里一帧改一次，来回一趟 */
    slide = (path, from, to, ms = 1400) =>
      run(
        ([path, from, to, ms]) =>
          new Promise((done) => {
            const t0 = performance.now(),
              step = () => {
                const t = (performance.now() - t0) / ms;
                if (t >= 1) return done(demo.set(path, from, true));
                demo.set(path, from + (to - from) * Math.sin(Math.PI * t), false);
                requestAnimationFrame(step);
              };
            step();
          }),
        [path, from, to, ms],
      ),
    scene = (id) =>
      run((id) => {
        const s = demo.scenes.find((q) => q.id === id);
        demo.load(s.doc);
        demo.pose(...s.look);
      }, id),
    clean = async () => {
      await run(() => {
        demo.load(demo.origin);
        demo.lens.look([1.6, 2.6, 4.2], [0, 0.3, 0], true);
      });
      await settle();
    };
  /* 名字：[先准备什么, 量的动作, 做完再看多久] */
  const acts = {
    进造景: [clean, () => run(() => demo.enterMode("build")), 900],
    放石头: [() => build("stone", "boulder"), () => click(-0.6, 0.4), 1500],
    放房子: [() => build("build", "cottage"), () => click(0.5, -0.3), 1800],
    放树: [() => build("tree", "round-tree"), () => click(-0.9, -0.6), 1600],
    画路: [
      () => build("path", "flagstones"),
      () =>
        drag(
          [
            [-1.6, 0.9],
            [-0.6, 0.7],
            [0.3, 1.0],
            [1.4, 0.7],
          ],
          1800,
        ),
      1200,
    ],
    画溪水: [
      async () => {
        await clean();
        await build("water", "stream");
      },
      () =>
        drag(
          [
            [-1.7, -0.6],
            [-0.5, 0.1],
            [0.5, -0.2],
            [1.6, 0.5],
          ],
          1800,
        ),
      1800,
    ],
    画长屋: [
      async () => {
        await clean();
        await build("build", "long-house");
      },
      () =>
        drag(
          [
            [-1.4, 0],
            [0, 0.1],
            [1.3, 0],
          ],
          2200,
        ),
      1800,
    ],
    拖房子的宽: [
      async () => {
        await run(() => demo.set("paint.strokes", "@cottage~20~5~90 -10,-20"));
        await settle();
      },
      () => slide("kit.cottage:wide", 1.2, 1.9),
      1200,
    ],
    拖草高: [() => settle(), () => slide("settings.height", 0.2, 0.32), 900],
    拖时辰: [() => settle(), () => slide("day.time", 12, 18.5), 900],
    拖灌木大小: [() => settle(), () => slide("plants.shrubSize", 0.76, 1), 900],
    入秋: [() => settle(), () => run(() => demo.set("look.autumn", 1)), 1500],
    积雪: [() => settle(), () => run(() => demo.set("look.snow", 0.8)), 2500],
    刷草: [
      async () => {
        await clean();
        await run(() => {
          demo.enterMode("brush");
          demo.easel.on = true;
        });
        await wait(700);
        await run(() => document.querySelector('#palette [data-slot="soil"]')?.click());
        await wait(400);
      },
      () =>
        drag(
          [
            [-1.5, 0.6],
            [-0.3, 0.2],
            [0.8, 0.8],
            [1.5, 0.2],
          ],
          1600,
        ),
      1200,
    ],
    撤销: [() => settle(), () => p.keyboard.press("Meta+z"), 1500],
    换到小屋: [
      async () => {
        await run(() => demo.enterMode("play"));
        await clean();
      },
      () => scene("cottage"),
      3500,
    ],
    换到夜灯: [() => settle(), () => scene("lamplight"), 3500],
    换到磨坊: [() => settle(), () => scene("m-mill"), 4500],
    磨坊换到湖: [() => settle(), () => scene("m-lake"), 4500],
    湖换到城堡: [() => settle(), () => scene("m-castle"), 4500],
    撤销回湖: [() => settle(), () => p.keyboard.press("Meta+z"), 4000],
    铺草坡: [clean, () => run(() => demo.set("area.size", "meadow")), 4000],
    草坡上长树: [() => settle(), () => run(() => demo.set("area.woods", 0.8)), 4000],
    收回小块: [() => settle(), () => run(() => demo.set("area.size", "plot")), 3500],
  };
  /*
   * 打开以后头一回移动鼠标，要停三十到五十毫秒，只有这一回：Chrome 头一次要知道键盘上按着哪些键，得先和 macOS 的窗口系统
   * 接上头（GetCurrentKeyModifiers，用 sample 看到的），和作品没关系。先空放一块石头把它用掉，不然排在头一个的动作总显得最卡
   */
  await cdp.send("Profiler.start");
  await build("stone", "boulder");
  await click(0.4, 0.3);
  await wait(700);
  await cdp.send("Profiler.stop");
  await clean();
  for (const [name, [ready, act, tail]] of Object.entries(acts)) {
    if (only.length && !only.includes(name)) continue;
    await ready();
    await cdp.send("Profiler.start");
    /* 两边的钟对一下：在记录里找得到的一小段忙活 */
    const zero = await run(() => {
      const t = performance.now(),
        __mark = () => {
          while (performance.now() - t < 6);
        };
      __mark();
      return t;
    });
    await run(() => (window.__t.length = 0));
    await act();
    await wait(tail);
    const times = await run(() => [...window.__t]),
      { profile } = await cdp.send("Profiler.stop");
    let t = profile.startTime;
    const node = profile.nodes.find((n) => n.callFrame.functionName === "__mark"),
      quiet = new Set(
        profile.nodes
          .filter((n) => /^\((idle|program|root)\)$/.test(n.callFrame.functionName))
          .map((n) => n.id),
      );
    let mark = 0;
    const busy = profile.samples.map((id, i) => {
      t += profile.timeDeltas[i];
      if (!mark && id === node?.id) mark = t;
      return [t, quiet.has(id) ? 0 : (profile.timeDeltas[i + 1] ?? 0) / 1000];
    });
    /* 记录里的时刻 = 网页里的时刻 × 1000 + 差 */
    const off = (mark || profile.startTime) - zero * 1000,
      frames = times.slice(1).map((v, i) => {
        const [a, z] = [times[i] * 1000 + off, v * 1000 + off];
        let js = 0;
        for (const [at, d] of busy) if (at >= a && at < z) js += d;
        return {
          gap: v - times[i],
          js,
          a: (a - profile.startTime) / 1000,
          z: (z - profile.startTime) / 1000,
        };
      }),
      worst = [...frames].sort((p, q) => q.gap - p.gap),
      js = Math.max(...frames.map((f) => f.js));
    rows.push({
      name,
      gap: worst[0].gap,
      inside: worst[0].js,
      js,
      late: frames.filter((f) => f.gap > least).length,
      frames: frames.length,
    });
    if (whole)
      console.log(
        `\n${name}：从头到尾，自己花的毫秒\n${list(
          costs(profile).self.filter(([k]) => !/^\(idle|^\(program|__mark/.test(k)),
          40,
        )}`,
      );
    if (deep)
      for (const f of [
        ...new Set([...worst.slice(0, 2), ...[...frames].sort((p, q) => q.js - p.js).slice(0, 1)]),
      ])
        if (f.gap > least || f.js > least * 0.6)
          console.log(
            `\n${name}：一帧 ${f.gap.toFixed(0)} 毫秒，脚本 ${f.js.toFixed(0)}\n${tree(profile, { from: f.a, to: f.z, least: 2.5, deep: 22 })}`,
          );
  }
} finally {
  await shut(b);
  free();
}
console.log(
  "\n| 动作 | 最长的一帧 | 那一帧里的脚本 | 脚本最多的一帧 | 超过 " +
    least +
    " 毫秒的帧 |\n|---|---|---|---|---|",
);
for (const r of rows)
  console.log(
    `| ${r.name} | ${r.gap.toFixed(0)} | ${r.inside.toFixed(0)} | ${r.js.toFixed(0)} | ${r.late} / ${r.frames} |`,
  );
if (json) fs.writeFileSync(json, JSON.stringify(rows));
