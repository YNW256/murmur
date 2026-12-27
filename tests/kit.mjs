/** 测试共用的：打开作品、把会自己动的东西停下、按真人的速度动手、比两张画面 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold, eyes } from "../tools/eyes.mjs";
import { shut } from "../tools/slot.mjs";

/* 可以用环境变量 PLAYWRIGHT 指到别处装好的那一份；PAGE 指到要测的网页 */
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const page = process.env.PAGE ?? fileURLToPath(new URL("../dist/index.html", import.meta.url));
if (!existsSync(page)) throw Error("先打包：npm run build");
export const URL_ = pathToFileURL(page).href;

/* 几个人同时用一台电脑时排队：SLOT_DIR 指到大家共用的文件夹，见 tools/slot.mjs。量快慢的要等别人都停下 */
const free = process.env.SLOT_DIR
  ? await (
      await import("../tools/slot.mjs")
    ).takeSlot({
      alone: /speed\.mjs$/.test(process.argv[1]),
      quick: /film\.mjs$/.test(process.argv[1]),
    })
  : undefined;
export const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu"],
});
/* 测试认的是中文字。自动化的浏览器默认说自己是英文的，网页会换成英文版；要看英文版的自己写 locale，见 lang.mjs */
const fresh = browser.newContext.bind(browser);
browser.newContext = (o) => fresh({ locale: "zh-CN", ...o });

/** 现在这一段开了哪些页面 */
const mine = new AsyncLocalStorage();
let passed = 0;
const failed = [];
export const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
/** 同时跑 together 段，跑完报总数。看手感的不能开太多，抢显卡时动画会变慢，结果就不准 */
export const suite = async ({ title, together }, ...parts) => {
  const left = [...parts],
    work = async () => {
      for (let f = left.shift(); f; f = left.shift()) {
        /* 一段测完就关掉它开的页面：十几个一起开着，要占好几个 G */
        const pages = [];
        await mine.run(pages, () =>
          f().catch((e) => {
            check(String(e).split("\n")[0], false);
            /* 点不到的，说清楚是在等谁、停在哪一行 */
            console.log(
              String(e.stack ?? e)
                .split("\n")
                .filter((l) => /waiting for|intercepts|tests\//.test(l))
                .slice(0, 4)
                .join("\n"),
            );
          }),
        );
        for (const p of pages) await p.close().catch(() => {});
      }
    };
  await Promise.all(Array.from({ length: together }, work));
  await shut(browser);
  free?.();
  console.log(`${title}：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
  if (failed.length) process.exitCode = 1;
};

/**
 * 打开作品，等开场走完。
 * calm：风、球、雾都停下，草倒了会慢慢站起来（而不是马上弹回）；
 * plain：再去掉外沿、树影和偏色，只剩最基本的一片草；
 * bare：收起界面；
 * fresh：当作头一回来，简介会自己打开；
 * varied：每件各有各的样子。平时不用：量尺寸、量手感的，都拿平常那副来量；
 * url：开别处的网页，平时是离线版那一个文件；
 * forgive：控制台里这样的报错是故意弄出来的，不算；
 * seeing：每一帧都真的画出来。平时不用：等的时候只动不画，比图、截图的那一刻才画，见 tools/eyes.mjs
 */
export const open = async ({
  width = 1100,
  height = 700,
  calm,
  plain,
  bare,
  camera,
  seeing,
  fresh,
  varied,
  url = URL_,
  forgive,
  ...context
} = {}) => {
  const room = await browser.newContext({ viewport: { width, height }, ...context }),
    p = await room.newPage(),
    reload = p.reload.bind(p);
  p.close = () => room.close();
  /*
   * 这里开的都是无痕窗口，存的东西只在内存里。刷新的那一瞬间旧网页走了、新网页还没来，没人占着，
   * 浏览器偶尔就把它清了（平常的窗口存在硬盘上，不会）。所以刷新时另开一页占着
   */
  p.reload = async (...a) => {
    const kept = await p.evaluate(() => ({ ...localStorage })),
      hold = await room.newPage();
    await hold.goto(new URL("./empty.html", import.meta.url).href);
    await hold.evaluate(() => localStorage.length);
    try {
      const r = await reload(...a);
      /* 占着也还是偶尔被清（电脑很忙的时候）。原来存着、现在没了，就是浏览器清的：放回去再刷新一次 */
      if (!kept.murmur || (await p.evaluate(() => localStorage.murmur !== undefined))) return r;
      console.log("  （无痕窗口把存的东西清了，放回去重来）");
      await p.evaluate((kept) => Object.assign(localStorage, kept), kept);
      return await reload(...a);
    } finally {
      await hold.close();
    }
  };
  mine.getStore()?.push(p);
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => check("网页报错：" + String(e).slice(0, 200), false));
  p.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !forgive?.test(m.text()) &&
      check("控制台报错：" + m.text().slice(0, 300), false),
  );
  await blindfold(p, { fresh });
  await p.goto(url);
  if (seeing) await eyes(p, true);
  await p.waitForTimeout(2600);
  if (!varied) await steady(p);
  if (bare) {
    await p.evaluate(() => demo.bare(true));
    /* 左上角放一小块挡板，光标移到那里就算离开了草地 */
    await p.addStyleTag({
      content:
        "#tools{display:none!important} body::after{content:'';position:fixed;z-index:99;width:12px;height:12px;left:0;top:0}",
    });
    await p.waitForTimeout(900);
  }
  await quieten(p, { calm: calm || plain, plain });
  if (camera) await p.evaluate(([a, b]) => demo.lens.look(a, b, true), camera);
  await p.waitForTimeout(400);
  return p;
};
/** 摆什么都是平常那副样子；球放出来，好拿它去撞。改的是“原来的值”，界面上不算调过。刷新以后要再来一遍 */
export const steady = (p) =>
  p.evaluate(() => {
    demo.origin.kit["all:vary"] = 0;
    demo.doc.kit["all:vary"] = 0;
    demo.origin.scene.ball = demo.doc.scene.ball = true;
    demo.toy.show(true);
  });
export const quieten = async (p, { calm, plain }) => {
  if (!calm) return;
  await p.evaluate((plain) => {
    const o = demo.origin;
    Object.assign(o.scene, { wind: false, ball: false });
    /* 比画面都在默认光底下比：不分时辰，一直不变 */
    Object.assign(o.day, { mist: 0, puffs: 0, plain: true, time: 12 });
    o.touch.mode = "trace";
    if (plain) {
      Object.assign(o.land, { bevel: 0, depth: 0, corner: 0 });
      o.rules.rows = o.day.cool = 0;
      o.lights.canopy = o.lights.clouds = false;
    }
    demo.load(o);
  }, plain);
  await settle(p);
  await p.waitForTimeout(900);
  await p.evaluate(() => demo.toy.smooth());
  await p.waitForTimeout(300);
};
/** 等所有过渡走完 */
export const settle = (p) => p.waitForFunction(() => demo.settled(), null, { timeout: 9000 });

/** 地上的一点在屏幕哪里 */
export const spot = (p, x, y, z) =>
  p.evaluate(
    ([x, y, z]) => {
      const { camera, canvas } = demo.stage,
        v = camera.position.clone().set(x, y, z).project(camera),
        r = canvas.getBoundingClientRect();
      return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
    },
    [x, y, z],
  );
/** 光标沿着地上的一串点走，speed 是米每秒，y 是离地多高 */
export const stroke = async (p, points, speed = 1.1, y = 0.09) => {
  let [x, z] = points[0];
  await p.mouse.move(...(await spot(p, x, y, z)));
  for (const [x1, z1] of points.slice(1)) {
    const n = Math.max(2, Math.round((Math.hypot(x1 - x, z1 - z) / speed) * 60)),
      start = Date.now();
    for (let i = 1; i <= n; i++) {
      await p.mouse.move(...(await spot(p, x + ((x1 - x) * i) / n, y, z + ((z1 - z) * i) / n)));
      const wait = start + i * 16.7 - Date.now();
      if (wait > 1) await p.waitForTimeout(wait);
    }
    [x, z] = [x1, z1];
  }
};
/** 手机上的手指：点、拖、两指。真的发触摸，不是拿鼠标装的 */
export const fingers = async (p) => {
  const c = await p.context().newCDPSession(p),
    send = (type, points) =>
      c.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }),
    between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return {
    async tap(x, y) {
      await send("touchStart", [[x, y]]);
      await p.waitForTimeout(40);
      await send("touchEnd", []);
    },
    async drag(a, b, steps = 12) {
      await send("touchStart", [a]);
      for (let i = 1; i <= steps; i++) {
        await send("touchMove", [between(a, b, i / steps)]);
        await p.waitForTimeout(16);
      }
      await send("touchEnd", []);
    },
    /** 两根手指各从哪到哪，前后脚落下 */
    async two([a0, a1], [b0, b1], steps = 12) {
      await send("touchStart", [a0]);
      await p.waitForTimeout(25);
      await send("touchStart", [a0, b0]);
      for (let i = 1; i <= steps; i++) {
        await send("touchMove", [between(a0, a1, i / steps), between(b0, b1, i / steps)]);
        await p.waitForTimeout(16);
      }
      await send("touchEnd", []);
    },
  };
};
/** 光标离开画面 */
export const leave = (p) => p.mouse.move(5, 5);

/** 现在的画面，缩小成一串像素 */
export const pixels = async (p, w = 450, h = 300) => {
  const text = await p.evaluate(
    ([w, h]) => {
      demo.stage.render();
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(demo.stage.canvas, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data;
      let s = "";
      for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768));
      return btoa(s); // 直接传数组要一秒多，网页会被卡住
    },
    [w, h],
  );
  return Buffer.from(text, "base64");
};
/** 有多少个像素不一样，差别超过 more 级才算 */
export const differ = (a, b, more = 3) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 4)
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > more)
      n++;
  return n;
};
/** 是不是停下来了，一帧都没再走 */
export const resting = async (p) => {
  const frame = () => p.evaluate(() => __eyes.frames),
    a = await frame();
  await p.waitForTimeout(500);
  return (await frame()) === a;
};
/**
 * 等后台把着色器一样样备完：备一样画一帧，中间会停一停再接着画，所以连着两秒一帧都不画才算完。
 * 一直静不下来，等够了也会回来，后面的检查自然过不了
 */
export const hushed = async (p) => {
  /* 备完一回就完了，后面不用再等那么久 */
  const long = calmed.has(p) ? 1 : 4;
  for (let i = 0, still = 0; i < 80 && still < long; i++) still = (await resting(p)) ? still + 1 : 0;
  calmed.add(p);
};
const calmed = new WeakSet();
/** 把球放到 (x, z)，给它一个速度 */
export const roll = (p, x, z, vx, vz) =>
  p.evaluate(
    ([x, z, vx, vz]) => {
      const t = demo.toy;
      t.lost = 0;
      t.held = false;
      t.free = true;
      t.p.set(x, t.restAt(x, z), z);
      t.last.set(x, z);
      t.v.set(vx, 0, vz);
      t.wake();
    },
    [x, z, vx, vz],
  );
export const ballAt = (p) => p.evaluate(() => demo.toy.ball.position.toArray());
/** 触摸的场在 (x, z) 这里：草、花、麦子倒了多少，1 约等于压平 */
export const fieldAt = (p, x, z) =>
  p.evaluate(
    ([x, z]) => {
      const { touch, stage } = demo;
      if (!touch.on) return 0;
      const { a, at, size } = touch,
        out = new Float32Array(4),
        px = (v, mid, wide, many) => Math.floor(((v - mid) / wide + 0.5) * many);
      stage.renderer.readRenderTargetPixels(
        a,
        px(x, at.x, size.x, a.width),
        px(z, at.y, size.y, a.height),
        1,
        1,
        out,
        undefined,
        0,
      );
      return Math.hypot(out[0], out[1]);
    },
    [x, z],
  );
/** 编辑里翻到“摆件”，摊开 group 那一类；group 是 hand 就回到“选择” */
export const drawer = async (p, group) => {
  await p.evaluate((group) => {
    const bench = document.querySelector("#bench"),
      open = () => !!bench.querySelector("#bench > .bubble.on");
    if (group === "hand") return bench.querySelector("[data-part=hand]").click();
    if (demo.shelf.slot === "hand" || !document.querySelector("#shelf .slots").offsetParent)
      bench.querySelector("[data-part=things]").click();
    if (demo.shelf.slot !== group || !open()) document.querySelector(`#shelf [data-slot="${group}"]`).click();
  }, group);
};
