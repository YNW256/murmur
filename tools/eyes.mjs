/**
 * 省显卡：东西照样动、时间照样过，只是不把画面画出来；真要看的那一刻才画一张。
 * 开着一个网页什么都不看，照常画要占三成显卡，闭着眼不到一成。
 *
 *   await blindfold(page);      // 打开网页之前叫一次，就这一句
 *   await page.goto(…);
 *   await page.screenshot();    // 截图、取画面都会自己先画好最新的一张，不用管
 *   await eyes(page, true);     // 只有每一帧都要真画时才用：量快慢、录像。用完 eyes(page, false)
 *
 * 疑心是它惹的毛病，就 EYES=open 再跑一遍：从头到尾照常画。
 */
const put = (always) => {
  const E = (window.__eyes = { open: always, frames: 0, drawn: 0 });
  let canvas,
    /** 屏幕上摆着的是不是最新那一帧 */ fresh = true,
    /** 是不是刚刚才画的。画布一显示完就会被清空，过了这一刻再取，取到的是空的 */ wet = false;
  /* 作品叫 demo，试验台叫 lab：一露面就给它蒙上 */
  const wrap = (it) => {
    const s = it?.stage ?? it?.world?.stage;
    if (!s || canvas) return;
    canvas = s.canvas;
    let due = false;
    const { onFrame, after, renderer: r } = s,
      draw = r.render,
      finish = after?.render;
    /* 每一帧先叫 onFrame，再动，最后才画：画到最后那张时要是闭着眼，就到此为止 */
    s.onFrame = function (gap) {
      due = true;
      fresh = false;
      E.frames++;
      onFrame?.call(this, gap);
    };
    const skip = () => {
      const mine = due;
      due = false;
      if (mine && !E.open) {
        /* 画的时候会顺带算好每样东西在哪，不画也得算 */
        s.scene.updateMatrixWorld();
        return true;
      }
      fresh = wet = true;
      queueMicrotask(() => (wet = false));
      E.drawn++;
      return false;
    };
    r.render = function (scene, cam) {
      if (scene === s.scene && !r.getRenderTarget() && skip()) return;
      draw.call(this, scene, cam);
    };
    if (finish)
      after.render = function () {
        if (!skip()) finish.call(this);
      };
    /** 睁眼看一下，已经画好了就不重画 */
    E.look = (inside) => {
      if (inside ? wet : fresh) return;
      due = false;
      s.render();
    };
  };
  for (const name of ["demo", "lab"]) {
    let it;
    Object.defineProperty(window, name, {
      configurable: true,
      enumerable: true,
      get: () => it,
      set(v) {
        it = v;
        wrap(v);
      },
    });
  }
  /* 网页里自己从画布取画面的，取之前先画好 */
  const before = (proto, name, of) => {
    const was = proto[name];
    proto[name] = function (...a) {
      if (canvas && of(this, a) === canvas) E.look(true);
      return was.apply(this, a);
    };
  };
  for (const c of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D])
    before(c.prototype, "drawImage", (_, a) => a[0]);
  for (const name of ["toDataURL", "toBlob"]) before(HTMLCanvasElement.prototype, name, (me) => me);
  before(window, "createImageBitmap", (_, a) => a[0]);
};
/** 截图前睁眼画一张，等浏览器真的摆上去；返回原来是不是睁着 */
const wake = (page) =>
  page
    .evaluate(async () => {
      const E = window.__eyes;
      if (!E?.look) return true;
      const was = E.open;
      E.open = true;
      E.look();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return was;
    })
    .catch(() => true);
const awake = (it, page) => {
  const shoot = it.screenshot;
  it.screenshot = async function (...a) {
    const p = page ?? this.page(),
      was = await wake(p);
    try {
      return await shoot.apply(this, a);
    } finally {
      if (!was) await eyes(p, false).catch(() => {});
    }
  };
};
const done = new WeakSet();
/** fresh：简介只给头一回来的人看，拍图和测试都算来过；要看它就给 true */
export const blindfold = async (page, { fresh } = {}) => {
  if (!fresh) {
    /*
     * 只在头一回打开时写，打开以后就把这一句拆掉。刷新时网页刚开就写，浏览器偶尔会给它一份临时的存储，
     * 原来存的就像丢了一样；在网页里认“是不是刷新”也靠不住，刷新有时会换一个进程，记号跟着没了
     */
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Page.enable");
    const { identifier } = await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `try {
          localStorage.setItem("murmur.about", "true");
          localStorage.setItem("murmur.named", "true");
          /* 时间停着，结果才每次一样；画质也钉住，不然自动档会看着电脑忙不忙自己升降 */
          localStorage.setItem("murmur.time", '{"on":false}');
          localStorage.setItem("murmur.device", '{"mode":"balanced"}');
        } catch {}`,
    });
    page.once("domcontentloaded", () =>
      cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier }).catch(() => {}),
    );
  }
  await page.addInitScript(put, process.env.EYES === "open");
  awake(page, page);
  /* 只截某一个元素的，走的是另一条路 */
  const proto = Object.getPrototypeOf(page.locator("body"));
  if (!done.has(proto)) awake(proto);
  done.add(proto);
};
export const eyes = (page, open) =>
  page.evaluate(
    (open) => {
      if (window.__eyes) __eyes.open = open;
    },
    open || process.env.EYES === "open",
  );
/** 过了几帧、真画了几张 */
export const tally = (page) => page.evaluate(() => ({ frames: __eyes.frames, drawn: __eyes.drawn }));
