/**
 * 放到网上的那一版（dist/site）：代码分成几十份，用到了才取。
 * 平常打开、某一包来得很慢、取不到，都不能报错、不能卡住；还没取完就换场景，等它到了再换。
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { check, open, settle, suite } from "./kit.mjs";

const dir = process.env.SITE ?? fileURLToPath(new URL("../dist/site/", import.meta.url));
if (!existsSync(path.join(dir, "index.html"))) throw Error("先打包：npm run build");
const KIND = { html: "text/html", js: "text/javascript", json: "application/json", woff2: "font/woff2" };
/** 起一个小服务。late(名字) 说这一份晚多少毫秒给，负的是给不出来 */
const serve = (late = () => 0) =>
  new Promise((done) => {
    const asked = [],
      s = createServer(async (q, r) => {
        const name = path.basename(new URL(q.url, "http://x").pathname) || "index.html",
          file = path.join(dir, name),
          wait = late(name, asked.filter((n) => n === name).length);
        if (name === "favicon.ico") return r.writeHead(204).end();
        asked.push(name);
        if (wait > 0) await new Promise((f) => setTimeout(f, wait));
        if (wait < 0 || !existsSync(file)) return r.writeHead(wait < 0 ? 503 : 404).end();
        r.writeHead(200, {
          "content-type": `${KIND[path.extname(name).slice(1)]}; charset=utf-8`,
          "content-length": statSync(file).size,
          "cache-control": name === "index.html" ? "no-cache" : "max-age=31536000, immutable",
        });
        createReadStream(file).pipe(r);
      }).listen(0, "127.0.0.1", () =>
        done({ url: `http://127.0.0.1:${s.address().port}/`, asked, stop: () => s.close() }),
      );
  });
/** 还差几样没有做法 */
const lack = (p) =>
  p.evaluate(
    () =>
      demo.assets.filter((a) => /还没取来/.test(String(a.lay)) || /还没取来/.test(String(a.pieces))).length,
  );

await suite(
  { title: "放网上的那一版", together: 2 },
  async () => {
    const s = await serve(),
      p = await open({ url: s.url });
    check("打得开", await p.evaluate(() => document.body.classList.contains("born")));
    await p.waitForFunction(() => demo.assets.every((a) => !/还没取来/.test(String(a.lay))), null, {
      timeout: 6000,
    });
    check("画面出来以后，剩下的做法自己补齐", (await lack(p)) === 0, `${s.asked.length} 份`);
    check("每一份只取一次", new Set(s.asked).size === s.asked.length, s.asked.length);
    await p.evaluate(() => demo.load(demo.scenes.find((q) => q.id === "longhouse").doc));
    await settle(p);
    check("换到长屋", await p.evaluate(() => demo.things.busy === false || demo.settled()));
    /* 再打开：存着长屋，一开场就要房子 */
    await p.reload();
    await p.waitForFunction(() => document.body.classList.contains("born"), null, { timeout: 9000 });
    check("存着房子的，再打开照样摆得出来", (await p.evaluate(() => demo.doc.paint.strokes.length)) > 10);
    await p.close();
    s.stop();
  },
  async () => {
    /* 房子那一包晚两秒半：台上照旧，到了再换 */
    const s = await serve((n) => (n.startsWith("houses") ? 2500 : 0)),
      p = await open({ url: s.url, fresh: false });
    await p.evaluate(() => demo.load(demo.scenes.find((q) => q.id === "longhouse").doc));
    await settle(p);
    await p.waitForFunction(() => demo.now.here.paint.strokes === demo.doc.paint.strokes, null, {
      timeout: 9000,
    });
    check("房子来得慢，等到了再换过去", (await lack(p)) >= 0);
    await p.close();
    s.stop();
  },
  async () => {
    /* 树那一包、小图那一包头一回取不到，过一会儿好了 */
    const s = await serve((n, k) => (/^(trees|thumbs)/.test(n) && k < 1 ? -1 : 0)),
      p = await open({ url: s.url, forgive: /503/ });
    check("有两包取不到，也打得开", await p.evaluate(() => document.body.classList.contains("born")));
    await p.evaluate(() => demo.load(demo.scenes.find((q) => q.id === "cherry").doc));
    await p.waitForFunction(
      () => demo.settled() && demo.now.here.paint.strokes === demo.doc.paint.strokes,
      null,
      {
        timeout: 9000,
      },
    );
    check("用到树的时候会再去取，樱花照样开出来", (await lack(p)) === 0, await lack(p));
    await p.close();
    s.stop();
  },
);
