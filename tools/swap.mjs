/**
 * 换一处景的时候，光、钟点、天气、季节、草、地面、水、摆件、镜头、界面配色各自什么时候动、动多久，哪一帧长。
 *   node tools/swap.mjs [网页.html] [--ways cottage-rain,rain-m-lake] [--secs 6] [--share] [--json 出.json]
 * 网页要用 build.mjs --dev 打。--ways 是“从哪处-到哪处”，编号里自己带横线的照写。
 * 每一样都量它离“换之前”和“换好以后”各多远：离开三分算动了，只差三分算到了。单位毫秒，从点下去算起。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { shut, takeSlot } from "./slot.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  flag = (name) => args.includes(name) && !!args.splice(args.indexOf(name), 1),
  ways = opt("--ways", "cottage-rain,rain-m-lake,m-lake-snow").split(","),
  secs = +opt("--secs", 6),
  json = opt("--json"),
  share = flag("--share"),
  page = path.resolve(args[0] ?? path.join(root, "dist/index.html"));

/** 在网页里每一帧抄一遍各样东西的数 */
const watch = () => {
  const { stage, now, weather, uniforms: u, morph, things, waters, meadow } = demo,
    root = document.documentElement.style,
    rgb = (c) => [c.r, c.g, c.b],
    hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255),
    from = new Set(things.standing),
    /** 摆件长到几成：旧的一共还剩多少，新的一共长了多少 */
    grown = (t, fresh) => {
      let sum = 0;
      for (const b of things.bodies.values())
        if (from.has(b.id) !== fresh)
          for (const q of b.bits) {
            const up = Math.min(1, Math.max(0, (t - q.born) / 620)),
              down = q.gone === Infinity ? 0 : Math.min(1, Math.max(0, (t - q.gone) / 240));
            sum += up * (1 - down);
          }
      return sum;
    },
    W = (window.__swap = { rows: [], gaps: [], on: true, began: performance.now() });
  let last = 0;
  const f = (at) => {
    const t = performance.now();
    /* 第几毫秒、离上一帧多久、上一帧里脚本一共花了多少 */
    if (last) W.gaps.push([at - W.began, at - last, window.__js.last]);
    last = at;
    let grass = 1;
    for (const x of morph.actors.values()) grass = Math.min(grass, x.t);
    let wet = 0;
    if (waters.shown) for (let i = 0; i < waters.now.length; i += 7) wet += Math.max(0, waters.now[i] + 0.02);
    const h = (now.hour / 24) * Math.PI * 2;
    W.rows.push({
      t: t - W.began,
      钟点: [Math.cos(h), Math.sin(h)],
      太阳: [now.lamp.sun, now.lamp.ambient, now.lamp.exposure, ...hex(now.lamp.sunColor)],
      天色: [...u.uSkyTop.value.toArray(), ...u.uSkyMid.value.toArray(), ...u.uSkyLow.value.toArray()],
      雨雪: [weather.level.rain, weather.level.snow],
      阴天: [weather.cloudy.rain, weather.cloudy.snow],
      季节: [u.uSeason.value.x, u.uSeason.value.y],
      草: morph.actors.size ? grass : -1,
      地面: u.uGroundGo.value.x ? -1 : u.uGroundGo.value.z,
      水: [wet],
      旧摆件: [grown(t, false)],
      新摆件: [grown(t, true)],
      草坡: [meadow.wide],
      镜头: stage.camera.position.toArray(),
      界面: rgb(new stage.scene.background.constructor(root.getPropertyValue("--paper"))),
      备着: demo.pending?.on ? 1 : 0,
    });
    if (W.on) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
/** 抄回来的数，每一样从什么时候动到什么时候 */
const spans = (rows) => {
  const out = {};
  for (const k of Object.keys(rows[0])) {
    if (k === "t" || k === "备着") continue;
    if (!Array.isArray(rows[0][k])) {
      const live = rows.filter((r) => r[k] >= 0);
      if (live.length > 2) out[k] = [live[0].t, live.at(-1).t];
      continue;
    }
    const a = rows[0][k],
      b = rows.at(-1)[k],
      far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])),
      all = Math.max(far(a, b), ...rows.map((r) => far(r[k], a)));
    if (all < 0.004) continue;
    const go = rows.find((r) => far(r[k], a) > all * 0.03),
      still = rows.findLast((r) => far(r[k], b) > all * 0.03);
    out[k] = [go?.t ?? 0, still?.t ?? 0];
  }
  return out;
};

const free = await takeSlot({ alone: !share }),
  b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] }),
  all = [];
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  await p.addInitScript(() => {
    try {
      localStorage.setItem("murmur.about", "true");
      localStorage.setItem("murmur.named", "true");
      localStorage.setItem("murmur.time", '{"on":false}');
    } catch {
      /* 空白页没有这个 */
    }
  });
  /* 一帧里脚本花了多少：几个回调加在一起 */
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame,
      J = (window.__js = { last: 0 });
    let stamp = 0,
      spent = 0;
    window.requestAnimationFrame = (f) =>
      raf((t) => {
        if (t !== stamp) {
          J.last = spent;
          spent = 0;
          stamp = t;
        }
        const a = performance.now();
        f(t);
        spent += performance.now() - a;
      });
  });
  await p.goto(pathToFileURL(page).href);
  await p.waitForTimeout(12000);
  const go = (id) =>
      p.evaluate((id) => {
        const s = demo.scenes.find((q) => q.id === id);
        demo.load(s.doc);
        demo.pose(...s.look);
      }, id),
    ids = await p.evaluate(() => demo.scenes.map((s) => s.id));
  for (const way of ways) {
    const a = ids.find((id) => way.startsWith(id + "-") && ids.includes(way.slice(id.length + 1))),
      c = way.slice(a.length + 1);
    await go(a);
    await p.waitForFunction(() => demo.settled(), null, { timeout: 25000, polling: 100 }).catch(() => {});
    /* 雨雪、阴晴也等它停稳 */
    await p.waitForTimeout(5000);
    /* 配方先摆好：平时光标指到那张卡就摆了 */
    await p.evaluate((id) => void demo.scenes.find((q) => q.id === id).doc, c);
    await p.waitForTimeout(400);
    await p.evaluate(watch);
    await go(c);
    await p.waitForTimeout(secs * 1000);
    const { rows, gaps } = await p.evaluate(() => {
        __swap.on = false;
        return __swap;
      }),
      s = spans(rows),
      long = gaps.filter(([, g]) => g > 25);
    all.push({ way, spans: s, gaps, rows });
    console.log(`\n${a} → ${c}`);
    const ready = rows.findLast((r) => r.备着);
    if (ready) console.log(`  备好 ${Math.round(ready.t)}`);
    for (const [k, [from, to]] of Object.entries(s)) {
      const cell = (secs * 1000) / 60,
        bar =
          " ".repeat(Math.min(60, Math.round(from / cell))) +
          "█".repeat(Math.max(1, Math.round((Math.min(to, secs * 1000) - from) / cell)));
      console.log(
        `  ${k.padEnd(4, "　")} ${String(Math.round(from)).padStart(5)} → ${String(Math.round(to)).padStart(5)}  ${bar}`,
      );
    }
    const busy = gaps.filter(([t]) => t < Math.max(...Object.values(s).map(([, to]) => to)));
    console.log(
      `  帧：${busy.length} 帧，平均 ${(busy.reduce((n, [, g]) => n + g, 0) / busy.length).toFixed(1)}，超过 25 毫秒的 ${long.length} 帧，最长 ${Math.max(...gaps.map(([, g]) => g)).toFixed(0)}：` +
        long.map(([t, g, js]) => `${Math.round(t)}(${g.toFixed(0)}，脚本 ${js.toFixed(0)})`).join(" "),
    );
    const js = busy.map(([t, , v]) => [t, v]).sort((a, b) => b[1] - a[1]);
    console.log(
      `  脚本：平均 ${(js.reduce((n, [, v]) => n + v, 0) / js.length).toFixed(1)}，最长的几帧 ` +
        js
          .slice(0, 8)
          .map(([t, v]) => `${Math.round(t)}(${v.toFixed(0)})`)
          .join(" "),
    );
  }
} finally {
  await shut(b);
  free();
}
if (json) fs.writeFileSync(json, JSON.stringify(all));
