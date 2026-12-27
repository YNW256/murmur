/**
 * 开场那张纸和往后的备料：代码还没下完，纸就画出来、进度条就在走；走的是真的，只进不退；接过去颜色不跳；
 * 很快就好的不出进度条；开场以后什么都不碰，一次也不停；着色器还没备好就要用，不停很久，最后样样都在。
 */
import fs from "node:fs";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { unseen } from "../tools/unseen.mjs";
import { browser, check, differ, settle, suite, URL_ } from "./kit.mjs";

/** 从网上打开：压过再传 */
const body = gzipSync(fs.readFileSync(fileURLToPath(URL_))),
  server = http.createServer((q, r) => {
    if (q.url.split("?")[0] !== "/") return r.writeHead(204).end();
    r.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Encoding": "gzip" }).end(body);
  });
await new Promise((done) => server.listen(0, "127.0.0.1", done));
server.unref();
const WEB = `http://127.0.0.1:${server.address().port}/`;

/** 每一帧记下：进度条走到哪、看不看得见，纸是什么颜色，代码跑起来没有；还有脚本停过多久 */
const watch = ({ fresh, hour }) => {
  try {
    if (!fresh) localStorage.setItem("murmur.about", "true");
    localStorage.setItem("murmur.named", "true");
    localStorage.setItem("murmur.time", '{"on":false}');
    localStorage.setItem("murmur.device", '{"mode":"balanced"}');
    if (hour !== undefined && !localStorage.getItem("murmur"))
      localStorage.setItem("murmur", JSON.stringify({ day: { time: hour, plain: false } }));
  } catch {
    /* 空白页没有这个 */
  }
  const B = (window.__boot = { rows: [], long: [], born: 0 }),
    tone = () => {
      const s = getComputedStyle(document.documentElement);
      return ["--paper", "--paper2", "--motif", "--track", "--main"].map((k) => s.getPropertyValue(k)).join();
    };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) B.long.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
  const look = () => {
    /* 一趟一条，看得见的是最靠前的那条 */
    const l = [...document.querySelectorAll("#first b")],
      b = l[0];
    if (b) {
      const at = Math.max(
        ...l.map((e) => new DOMMatrix(getComputedStyle(e).transform).m41 / e.offsetWidth + 1),
      );
      B.rows.push({
        t: performance.now(),
        at,
        seen: +getComputedStyle(b.parentElement).opacity,
        ran: !!window.demo,
        tone: tone(),
      });
    }
    if (!B.born && document.body?.classList.contains("born")) {
      B.born = performance.now();
      B.tone = tone();
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const visit = async (room, how = {}, { url = URL_, net, strange } = {}) => {
  const p = await room.newPage(),
    cdp = await room.newCDPSession(p);
  p.on("pageerror", (e) => check("网页报错：" + String(e).slice(0, 200), false));
  p.on("console", (m) => m.type() === "error" && check("控制台报错：" + m.text().slice(0, 300), false));
  await p.addInitScript(watch, how);
  if (strange) await unseen(p);
  if (net) {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 60,
      downloadThroughput: net * 1048576,
      uploadThroughput: 1048576,
    });
  }
  await p.goto(url, { waitUntil: "commit" });
  await p.waitForFunction(() => window.__boot?.born, null, { timeout: 30000, polling: 100 });
  return p;
};
const seen = (p) => p.evaluate(() => __boot),
  room = (o = {}) => browser.newContext({ viewport: { width: 1000, height: 640 }, ...o });
/** 两张不一样的时候，想看看就 KEEP=文件夹 */
const same = (name, a, b) => {
  const n = differ(a, b, 24);
  if (process.env.KEEP)
    [a, b].forEach((q, i) => fs.writeFileSync(`${process.env.KEEP}/${name.slice(0, 4)}${i}.rgba`, q));
  check(name, n < 2700, n);
};
/** 烟、萤火虫、云都停在同一刻，拍一张小的 */
const still = async (p) =>
  Buffer.from(
    await p.evaluate(async () => {
      const im = new Image();
      im.src = demo.still();
      await im.decode();
      const x = new OffscreenCanvas(450, 300).getContext("2d", { willReadFrequently: true });
      x.drawImage(im, 0, 0, 450, 300);
      const d = x.getImageData(0, 0, 450, 300).data;
      let s = "";
      for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768));
      return btoa(s);
    }),
    "base64",
  );
const HEAVY = "m-dusk";
/** 换一处摆满东西的场景，风停着，等样样落定，拍一张 */
const stage = async (p, wait) => {
  await p.waitForFunction(wait, null, { timeout: 40000, polling: 100 });
  const from = await p.evaluate((id) => {
    const s = demo.scenes.find((q) => q.id === id),
      d = structuredClone(s.doc);
    d.scene.wind = d.scene.ball = false;
    demo.load(d);
    demo.pose(...s.look, true);
    demo.bare(true);
    return performance.now();
  }, HEAVY);
  await p.waitForFunction(() => !demo.pending.on && demo.settled(), null, { timeout: 40000, polling: 100 });
  await p.waitForTimeout(2500);
  await settle(p);
  const { long } = await seen(p);
  return { shot: await still(p), most: Math.max(0, ...long.filter(([t]) => t > from).map(([, d]) => d)) };
};

await suite(
  { title: "开场那张纸", together: 1 },
  async () => {
    const r = await room(),
      p = await visit(r, { hour: 21 }, { url: WEB, net: 1.2 }),
      first = await p.evaluate(() => performance.getEntriesByName("first-paint")[0]?.startTime);
    await p.waitForFunction(() => !document.querySelector("#first"), null, { timeout: 3000 });
    check("化开以后就拿走了", true);
    const { rows, tone } = await seen(p),
      before = rows.filter((q) => !q.ran),
      ran = rows.find((q) => q.ran).t;
    check(
      "代码还没下完，纸已经画出来了",
      first < 600 && ran - first > 800,
      `${first | 0} 对 ${ran | 0} 毫秒`,
    );
    const steps = new Set(before.map((q) => Math.round(q.at * 100))).size,
      got = before.at(-1).at;
    check("下载的时候进度条就在走", steps > 8 && got > 0.12, `走了 ${steps} 小步，到 ${got.toFixed(2)}`);
    let back = 0,
      stuck = 0,
      from = rows[0];
    for (let i = 1; i < rows.length; i++) {
      back = Math.max(back, rows[i - 1].at - rows[i].at);
      if (rows[i].at > from.at + 0.002 || from.at > 0.995) from = rows[i];
      stuck = Math.max(stuck, rows[i].t - from.t);
    }
    check("进度条只进不退", back < 0.001, back);
    check("进度条没有停住不动的时候", stuck < 900, `最久 ${stuck | 0} 毫秒`);
    check("走到了头才化开", rows.at(-1).at > 0.98, rows.at(-1).at);
    check("晚上来，纸就是晚上的颜色，接过去一点不变", new Set([...rows.map((q) => q.tone), tone]).size === 1);
    check("看得见进度条", Math.max(...rows.map((q) => q.seen)) > 0.95);
    await r.close();
  },
  async () => {
    const r = await room();
    await (await visit(r)).waitForTimeout(500);
    const { rows, born } = await seen(await visit(r));
    check(
      "很快就开场的，不出进度条",
      born > 1500 || Math.max(...rows.map((q) => q.seen)) < 0.5,
      `${born | 0} 毫秒`,
    );
    await r.close();
  },
  async () => {
    const r = await room({ reducedMotion: "reduce" }),
      p = await visit(r, { fresh: true });
    check(
      "系统要少动，底纹就不动",
      await p.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a.effect.target.closest?.(".motifs"))
          .every((a) => a.playState === "paused"),
      ),
    );
    await r.close();
  },
  /* 开场以后什么都不碰。这台电脑没见过的着色器，开着、不开简介都算 */
  ...[false, true].map((fresh) => async () => {
    const r = await room(),
      p = await visit(r, { fresh }, { strange: true });
    await p.waitForFunction(() => demo.rehearsal.brewed, null, { timeout: 40000, polling: 200 });
    await p.waitForTimeout(1500);
    const { long, born } = await seen(p),
      after = long.filter(([t, d]) => t > born + 150 && d > 60);
    check(
      `${fresh ? "头一回来" : "来过的"}，开场以后脚本没有停过`,
      !after.length,
      after.map((q) => q.join("+")).join(" "),
    );
    await r.close();
  }),
  async () => {
    const r = await room(),
      hasty = await stage(await visit(r, {}, { strange: true }), () => true);
    check("刚开场就换一处摆满的，脚本没有停很久", hasty.most < 700, `最久 ${hasty.most} 毫秒`);
    const calm = await stage(await visit(r), () => demo.rehearsal.brewed);
    same("着色器没备好就换过去，最后和备好了再换一样，一样不缺", hasty.shot, calm.shot);
    await r.close();
  },
  /* 刚开场就进编辑，画一条小溪：石头、水、让开的地都要等着色器 */
  async () => {
    const r = await room(),
      p = await visit(r, {}, { strange: true }),
      from = await p.evaluate(() => {
        demo.set("scene.wind", false);
        demo.set("scene.ball", false);
        return performance.now();
      });
    await p.click("text=编辑");
    await p.waitForTimeout(300);
    await p.evaluate(() => demo.choose("water", "stream"));
    await p.waitForTimeout(500);
    await p.mouse.move(330, 330);
    await p.mouse.down();
    for (let i = 1; i <= 20; i++) {
      await p.mouse.move(330 + i * 12, 330 + i * 4);
      await p.waitForTimeout(20);
    }
    await p.mouse.up();
    const shoot = async (p) => {
      await p.waitForFunction(() => demo.waters.wet && demo.settled(), null, {
        timeout: 40000,
        polling: 100,
      });
      await p.waitForTimeout(3000);
      await p.evaluate(() => {
        demo.enterMode("play");
        demo.bare(true);
        demo.look("整块", true);
      });
      await p.waitForTimeout(1500);
      return still(p);
    };
    const a = await shoot(p),
      { long } = await seen(p),
      most = Math.max(0, ...long.filter(([t]) => t > from).map(([, d]) => d));
    check("刚开场就画一条小溪，脚本没有停很久", most < 500, `最久 ${most} 毫秒`);
    same("画出来的和重新打开的一样，石头、水一样不缺", a, await shoot(await visit(r)));
    await r.close();
  },
);
server.close();
