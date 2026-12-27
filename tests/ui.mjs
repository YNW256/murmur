/** 界面：滑块、撤销、搜索、相册、标签、收起、点选、窄窗口、手机、减少动态 */
import { ballAt, check, fingers, open, quieten, resting, settle, spot, steady, suite } from "./kit.mjs";

const evaluator = (p) => (f, a) => p.evaluate(f, a),
  text = (p, q) => p.locator(q).innerText(),
  height = () => demo.doc.settings.height,
  asBefore = () => demo.same(demo.doc, demo.origin),
  has = (p, q, c) => p.evaluate(([q, c]) => document.querySelector(q).classList.contains(c), [q, c]),
  box = (p, q) =>
    p.evaluate((q) => {
      const r = document.querySelector(q).getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height };
    }, q);
/** 重新打开以后，“原样”也要重新换成安静的那一份 */
const reopen = async (p) => {
  await p.reload();
  await p.waitForTimeout(2600);
  await steady(p);
  await p.evaluate(() => {
    demo.doc.scene.ball = false;
    demo.toy.show(false);
    Object.assign(demo.origin.scene, { wind: false, ball: false });
    Object.assign(demo.origin.land, { bevel: 0, depth: 0, corner: 0 });
    Object.assign(demo.origin.day, { mist: 0, puffs: 0, cool: 0, plain: true, time: 12 });
    demo.origin.touch.mode = "trace";
    demo.origin.rules.rows = 0;
    demo.origin.lights.canopy = demo.origin.lights.clouds = false;
  });
};

/** 等到 f 成立，最多三秒。界面在动，机器忙的时候走得慢，不能掐着表去看 */
const soon = async (f) => {
  for (let i = 0; i < 15; i++) {
    if (await f()) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return f();
};
await suite(
  { title: "界面", together: 7 },
  /* 滑块、数字、撤销、放回 */
  async () => {
    const p = await open({ width: 1400, height: 820, plain: true }),
      run = evaluator(p);
    await p.keyboard.press("e");
    await p.waitForTimeout(900);
    await p.waitForFunction(() => demo.cover.x === demo.cover.goal);
    check("按 E 打开设置", !(await has(p, "body", "folded")) && (await text(p, "h1")) === "环境");
    await p.locator("#tabs [data-id=plants]").click();
    await p.waitForTimeout(600);
    const lit = () => p.locator('#hops [aria-pressed="true"]').innerText();
    check("翻到植被，停在头一节", (await text(p, "h1")) === "植被" && (await lit()) === "草地");
    await p.locator("#hops button", { hasText: "野花" }).click();
    await p.waitForTimeout(500);
    check(
      "换一节，只看那一节",
      (await lit()) === "野花" && (await p.locator("#list .p").first().innerText()) === "开花",
    );
    await p.locator("#hops button", { hasText: "草地" }).click();
    await p.waitForTimeout(500);
    const r = await p.locator(".bar input").first().boundingBox();
    await p.mouse.move(r.x + 82, r.y + 14);
    await p.mouse.down();
    await p.mouse.move(r.x + 150, r.y + 14, { steps: 4 });
    check("拖滑块时只留这一条", await has(p, "body", "tuning"));
    await p.mouse.up();
    const h = await run(height);
    check("滑块有效", h !== (await run(() => demo.origin.settings.height)));
    check("改过的能单独放回", await has(p, ".p", "chg"));
    check("标题旁写着改了几项", (await text(p, "#chg")).trim() === "1");
    check("标签上有小点", await has(p, "[data-id=plants]", "has"));

    await p.keyboard.press("Meta+z");
    check("撤销", (await run(height)) === (await run(() => demo.origin.settings.height)));
    check("撤销有提示", (await text(p, "#toast")) === "已撤销：调整草高", await text(p, "#toast"));
    await p.keyboard.press("Meta+Shift+z");
    check("重做", (await run(height)) === h);
    await p.waitForTimeout(1100);
    check(
      "滑块跟着回来",
      await soon(async () => {
        const at = await run(() => +document.querySelector(".bar").style.getPropertyValue("--p"));
        return Math.abs(at - (h - 0.03) / 0.37) < 0.002;
      }),
    );
    await reopen(p);
    check("刷新以后还在", (await run(height)) === h);
    await p.keyboard.press("e");
    await p.waitForTimeout(900);
    await p.locator(".p .back").first().click();
    check("单项重置", (await run(height)) === 0.2);

    const n = p.locator(".val input").first();
    await n.fill("25");
    await n.press("Enter");
    check("直接打数字", Math.abs((await run(height)) - 0.25) < 1e-6);
    /* 数字是滚过去的，等它停稳 */
    for (let i = 0; i < 30 && (await n.inputValue()) !== "25.0"; i++) await p.waitForTimeout(100);
    check("数字显示对", (await n.inputValue()) === "25.0", await n.inputValue());
    await n.fill("9999");
    await n.press("Enter");
    check("超出范围会夹住", (await run(height)) === 0.4);
    await n.fill("");
    await n.press("Enter");
    await p.waitForTimeout(500);
    check("清空不算数", (await run(height)) === 0.4 && (await n.inputValue()) === "40.0");
    await p.locator("#chg").click();
    check("整页重置", await run(asBefore));
    await run(() => demo.set("settings.width", 1.5));
    await p.locator("#tools button").nth(3).click();
    check("全部重置", await run(asBefore));
    check("提示里不说“可以撤销”", (await text(p, "#toast")) === "已重置 1 项", await text(p, "#toast"));

    /* 取色：推荐色、色域、色值，撤销一步回去 */
    await p.locator("#hops button", { hasText: "草色" }).click();
    await p.waitForTimeout(500);
    const ink = () => run(() => demo.doc.ground.grass),
      was = await ink();
    await p.locator(".col").first().click();
    await p.waitForTimeout(600);
    await p.locator(".picker .dots button").nth(3).click();
    const chosen = await ink();
    check("点推荐色", chosen !== was, chosen);
    await p.keyboard.press("Meta+z");
    check(
      "取色能撤销，色值跟着回来",
      (await ink()) === was && (await p.locator(".hex").inputValue()).toLowerCase() === was,
    );
    const pad = await p.locator(".pad").boundingBox();
    await p.mouse.move(pad.x + 60, pad.y + 30);
    await p.mouse.down();
    await p.mouse.move(pad.x + 120, pad.y + 60, { steps: 4 });
    await p.mouse.up();
    const pulled = await ink();
    check("拖色域", pulled !== was && /^#[0-9a-f]{6}$/.test(pulled), pulled);
    await p.locator(".hex").fill("abc");
    await p.locator(".hex").press("Enter");
    check("填色值，三位的也认", (await ink()) === "#aabbcc", await ink());
    await p.locator(".picker .foot .dot").last().click();
    check("取色里能重置", (await ink()) === (await run(() => demo.origin.ground.grass)));
    await p.locator(".col").first().click();
    await p.waitForTimeout(500);
    check("再点一下收起", (await p.locator(".picker").count()) === 0);

    await p.locator("#find .dot").click();
    await p.waitForTimeout(400);
    await p.locator("#find input").fill("影子");
    await p.waitForTimeout(150);
    check("搜得到", (await p.locator("#list .p").count()) > 2);
    await p.locator("#find input").fill("西瓜");
    check("搜不到会说", (await p.locator(".none").count()) === 1);
    await p.locator("#find input").press("Escape");
    check(
      "退出搜索回到本页",
      (await p.locator("#list .grp").count()) === (await run(() => demo.pages[1].parts[1].groups.length)),
    );
  },
  /* 相册 */
  async () => {
    const p = await open({ width: 1400, height: 820, plain: true }),
      run = evaluator(p),
      card = (name) => p.locator(".card", { hasText: name }),
      mine = p.locator(".card .dot"),
      shipped = await run(() => demo.scenes.length + 9);
    const album = p.locator("#side button", { hasText: "预设" });
    await album.click();
    await run(() => demo.load(demo.idea()));
    await p.waitForTimeout(600);
    await p.locator(".shoot").click();
    await p.waitForTimeout(1100);
    check("拍一张", (await mine.count()) === 1);
    check("自带的都在", (await p.locator(".card").count()) === shipped + 1);
    await run(() => (document.querySelector("#list").scrollTop = 0));
    await p.locator("#hops button", { hasText: "林间" }).click();
    await p.waitForTimeout(700);
    check(
      "点组名滑到那一组，组名亮着",
      await run(() => {
        const head = [...document.querySelectorAll("#list h3")].find((h) => h.textContent === "林间"),
          list = document.querySelector("#list");
        return (
          Math.abs(head.offsetTop - list.scrollTop) < 40 &&
          document.querySelector('#hops [aria-pressed="true"]').textContent === "林间"
        );
      }),
    );
    await run(() => demo.set("kit.boulder:tall", 1.23));
    const kept = await run(() => localStorage.getItem("murmur").length);
    check("存的只有改过的，不是一千多个", kept < 6000, kept);
    await reopen(p);
    const tall = await run(() => [
      demo.doc.kit["boulder:tall"],
      Object.entries(localStorage)
        .map(([k, v]) => `${k} ${v.length}`)
        .join("，"),
      performance.getEntriesByType("navigation")[0].type,
    ]);
    check("摆件改过的数也记得", tall[0] === 1.23, tall.join(" | "));
    await album.click();
    await p.waitForTimeout(900);
    check("刷新以后照片还在", (await mine.count()) === 1);
    await card("默认").locator("button").first().click();
    check("点照片就换回去", await run(asBefore));
    /* 场景：点开是招牌，再点一下换一种样子，撤销回去还认得，去过别处再回来又是招牌 */
    const lake = card("湖边的小船"),
      placed = () => run(() => demo.doc.paint.strokes),
      lit = () => p.locator(".card.on b").allInnerTexts();
    await lake.locator("button").first().click();
    await p.waitForTimeout(500);
    const first = await placed();
    await lake.locator("button").first().click();
    await p.waitForTimeout(500);
    const second = await placed();
    await lake.locator(".redo").click();
    await p.waitForTimeout(500);
    check("场景再点一下，换一种样子", new Set([first, second, await placed()]).size === 3);
    check("换了样子，亮着的还是它", (await lit()).join() === "湖边的小船", (await lit()).join());
    await p.keyboard.press("Meta+z");
    await p.waitForTimeout(400);
    check("撤销回上一种样子", (await placed()) === second && (await lit()).join() === "湖边的小船");
    await card("默认").locator("button").first().click();
    await p.waitForTimeout(400);
    await lake.locator("button").first().click();
    await p.waitForTimeout(400);
    check("去过别处再回来，又是招牌", (await placed()) === first);
    await card("默认").locator("button").first().click();
    await p.waitForTimeout(400);
    await card("预设 1").hover();
    await p.waitForTimeout(300);
    await mine.click();
    check("删除一张", await soon(async () => (await mine.count()) === 0));
    await p.locator("#toast button").click();
    await p.waitForTimeout(300);
    check("删除能撤销", (await mine.count()) === 1);
    await album.click();
    await p.waitForTimeout(700);
    check("再点一下预设，收起来", await has(p, "body", "folded"));
    await p.keyboard.press("e");
    await p.waitForTimeout(700);
    await p.locator("#tabs [data-id=env]").focus();
    await p.keyboard.press("ArrowDown");
    const tab = await p.locator("#tabs [aria-selected=true]").getAttribute("data-id");
    check("方向键换标签", tab === "plants", tab);
  },
  /* 开合、只看草地 */
  async () => {
    const p = await open({ width: 1400, height: 820, plain: true }),
      run = evaluator(p),
      folded = () => has(p, "body", "folded"),
      gone = async () => (await box(p, "#book")).left >= 1399,
      env = p.locator("#side button", { hasText: "设置" });
    check("打开时没有面板", (await folded()) && (await gone()));
    await env.click();
    await p.waitForTimeout(700);
    await p.locator("#tabs [data-id=ground]").click();
    await p.waitForTimeout(500);
    check("点标签翻到那页", (await text(p, "h1")) === "地形");
    check("设置、预设跟着让到面板左边", (await box(p, "#side")).right < (await box(p, "#book")).left);
    await p.locator("#fold").click();
    for (let i = 0; i < 10 && !(await gone()); i++) await p.waitForTimeout(200);
    check("收起就整本不见", await gone());
    await env.click();
    await p.waitForTimeout(700);
    check("再打开，还停在那一页", (await text(p, "h1")) === "地形");
    const dock = () => run(() => getComputedStyle(document.querySelector("#dock")).visibility);
    await p.keyboard.press("h");
    await p.waitForTimeout(700);
    /* 机器忙的时候书本收得慢 */
    for (let i = 0; i < 10 && !((await dock()) === "hidden" && (await gone())); i++)
      await p.waitForTimeout(200);
    check("按 H 隐藏界面", (await dock()) === "hidden" && (await gone()));
    check(
      "左下角和右上角也收走",
      await run(() =>
        ["#quick", "#side"].every((q) => getComputedStyle(document.querySelector(q)).opacity === "0"),
      ),
    );
    await p.keyboard.press("Escape");
    check(
      "按 Esc 回来",
      await soon(async () => (await dock()) === "visible" && (await box(p, "#book")).right < 1400),
    );
    for (let i = 0; i < 3; i++)
      for (const id of ["env", "plants", "picture", "ground", "touch"])
        await p.locator(`#tabs [data-id=${id}]`).click({ noWaitAfter: true });
    await p.waitForTimeout(900);
    check("连着点标签，最后对得上", (await text(p, "h1")) === "手感" && !(await p.locator("#ghost").count()));
    for (let i = 0; i < 4; i++) {
      await p.keyboard.press("h");
      await p.waitForTimeout(130);
    }
    await p.waitForTimeout(1200);
    check("连着按 H，都回得来", (await dock()) === "visible" && (await box(p, "#dock")).bottom < 820);
    await p.locator("#fold").click();
    await p.waitForTimeout(80);
    await p.setViewportSize({ width: 700, height: 760 });
    await p.waitForTimeout(900);
    check("动画走到一半改窗口", 760 - (await box(p, "#book")).top < 1);
    await p.setViewportSize({ width: 1400, height: 820 });
    await p.waitForTimeout(600);
    await env.click();
    await p.waitForTimeout(800);
    check("变回宽窗口，展开正常", (await box(p, "#book")).height > 700);
    /* 从宽到窄，面板开着、关着，顶上左右两组不压在一起，左下角和“编辑”也不压在一起 */
    const clash = [];
    for (const width of [1400, 1100, 960, 760, 640, 570])
      for (const on of [false, true]) {
        await p.setViewportSize({ width, height: 820 });
        await run((on) => (on ? demo.openBook("env") : demo.closeBook()), on);
        await p.waitForTimeout(650);
        const [a, m, s, q, d] = await run(() =>
          ["#tools", "#tools .others", "#side", "#quick", "#dock"].map((q) => {
            const r = document.querySelector(q).getBoundingClientRect();
            return [r.left, r.right];
          }),
        );
        if ((on ? m[1] : a[1]) > s[0] || s[1] > width || q[1] > d[0]) clash.push(width + (on ? "开" : "关"));
      }
    check("宽窄都不打架：工具、设置、左下角、编辑", !clash.length, clash.join());
    await p.setViewportSize({ width: 1400, height: 820 });
    await run(() => demo.closeBook());
    await p.waitForTimeout(500);
    /* 三种状态来回换 */
    const front = () => run(() => document.querySelector("#bench").dataset.level);
    for (const [key, want] of [
      ["v", "hand"],
      ["b", "paint"],
      ["b", "hand"],
      ["Escape", "start"],
    ]) {
      await p.keyboard.press(key);
      await p.waitForTimeout(900);
      check(`按 ${key}，换上 ${want}`, (await front()) === want, await front());
    }
    for (const key of ["v", "b", "Escape", "Escape", "v", "Escape", "b"]) {
      await p.keyboard.press(key);
      await p.waitForTimeout(60);
    }
    await p.waitForTimeout(1000);
    check("切得飞快也不乱", (await front()) === "paint", await front());
  },
  /* 预览的时候点哪里都不翻面板；拖动、放球；天气和视角 */
  async () => {
    const p = await open({ width: 1400, height: 820, plain: true }),
      run = evaluator(p),
      folded = () => has(p, "body", "folded");
    await run(() => {
      demo.set("paint.base", "patch");
      demo.look("整块", true);
    });
    await settle(p);
    await p.waitForTimeout(400);
    for (const at of [
      [-0.3, 0.1, 0.1],
      [1.6, 0, 1.05],
      [1.1, 0.45, -0.55],
    ])
      await p.mouse.click(...(await spot(p, ...at)));
    await p.waitForTimeout(300);
    check("预览的时候点草、泥土、灌木，不弹面板", await folded());
    await p.mouse.move(400, 300);
    await p.mouse.wheel(60, 0);
    await p.waitForTimeout(300);
    await p.mouse.move(1200, 200);
    await run(() => demo.toy.smooth());
    await p.waitForTimeout(2600);
    /* 电脑忙的时候动画收得慢，多等几次 */
    let still = false;
    for (let i = 0; i < 16 && !still; i++) still = await resting(p);
    check("停下来就不再画", still);
    const moving = () =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running" && !a.effect.target.closest(".motifs"))
        .map(
          (a) =>
            (a.animationName ?? a.transitionProperty ?? "") + "@" + a.effect.target.outerHTML.slice(0, 60),
        );
    /* 纸上的底纹本来就一直慢慢走，不算 */
    const turning = await run(moving);
    check("停下来没有空转的动画", !turning.length, turning.slice(0, 3).join("  "));

    const cell = (n) => p.locator("#quick > button").nth(n);
    check("球平时收着", !(await run(() => demo.toy.ball.visible)));
    await run(() => demo.set("scene.ball", true));
    await p.waitForTimeout(2200);
    const eye = () => run(() => demo.stage.camera.position.toArray().join()),
      ball = await ballAt(p),
      before = await eye(),
      [bx, by] = await spot(p, ...ball);
    check("球落到地上", Math.abs(ball[1] - 0.17 * 0.82) < 1e-6, ball[1]);
    await p.mouse.move(bx, by);
    await p.mouse.down();
    await p.mouse.move(bx - 90, by - 10, { steps: 5 });
    await p.mouse.up();
    check("拖球只动球，不动镜头", (await ballAt(p)).join() !== ball.join() && (await eye()) === before);
    await cell(0).click();
    await p.waitForTimeout(400);
    await p.locator(".perch [data-sky=rain]").click();
    await p.locator(".perch [data-sky=white]").click();
    check("天气能选雨、能叠积雪", await run(() => demo.doc.weather.rain > 0 && demo.doc.look.snow > 0));
    await p.locator(".perch [data-sky=clear]").click();
    check("放晴，积雪还在", await run(() => demo.doc.weather.rain === 0 && demo.doc.look.snow > 0));
    await p.keyboard.press("Meta+z");
    check("选一次天气算一步", await run(() => demo.doc.weather.rain > 0));
    await cell(1).click();
    await p.waitForTimeout(400);
    check("一次只冒出一片", (await p.locator(".perch.on").count()) === 1);
    await p.locator(".perch [data-view=俯视]").click();
    await p.waitForTimeout(1600);
    check("换视角", (await eye()) !== before && (await run(() => demo.lens.pitch)) > 1.2);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(300);
    check("按 Esc 收起那一片", (await p.locator(".perch.on").count()) === 0);
    await p.locator(".sizes button").nth(1).click();
    await p.waitForTimeout(300);
    check("换成一大片", (await run(() => demo.doc.area.size)) === "meadow");
    await p.locator(".sizes button").nth(0).click();
    check("换回一小块", (await run(() => demo.doc.area.size)) === "plot");
    /* 编辑：点进去、点完成出来 */
    await p.click(".start");
    await p.waitForTimeout(900);
    check("点编辑进去", (await run(() => demo.mode.now)) === "build");
    await p.click("#bench .done");
    await p.waitForTimeout(900);
    check("点完成出来", (await run(() => demo.mode.now)) === "play");
  },
  /* 窄窗口：下面的抽屉 */
  async () => {
    const p = await open({ width: 643, height: 806, plain: true }),
      /* 抽屉停稳了再量：连着三次一样高 */
      tall = async () => {
        for (let last = NaN, same = 0, i = 0; i < 40; i++) {
          const h = 806 - (await box(p, "#book")).top;
          same = Math.abs(h - last) < 0.5 ? same + 1 : 0;
          if (same >= 2) return h;
          last = h;
          await p.waitForTimeout(80);
        }
      },
      pull = async (dy) => {
        const g = await box(p, "#grip"),
          x = (g.left + g.right) / 2;
        await p.mouse.move(x, g.top + 8);
        await p.mouse.down();
        await p.mouse.move(x, g.top + 8 + dy, { steps: 8 });
        await p.waitForTimeout(120);
        await p.mouse.up();
        await p.waitForTimeout(800);
        await p.waitForFunction(() => demo.cover.x === demo.cover.goal);
      };
    check("打开时没有抽屉", (await tall()) < 1);
    await p.keyboard.press("e");
    await p.waitForTimeout(800);
    await p.waitForFunction(() => demo.cover.x === demo.cover.goal);
    const half = await tall();
    check("打开设置，抽屉升起来", half > 280, half);
    await pull(-250);
    check("往上拖变高", (await tall()) > half + 200);
    await pull(280);
    check("往下拖回一半", Math.abs((await tall()) - half) < 3);
    /* 电脑忙的时候弹簧走得慢，等它停稳再量 */
    const rest = () => p.waitForFunction(() => demo.cover.x === demo.cover.goal);
    await p.locator("#tabs [data-id=plants]").click();
    await p.waitForTimeout(800);
    await rest();
    check("点标签换页", Math.abs((await tall()) - half) < 3 && (await text(p, "h1")) === "植被");
    await pull(330);
    check("拖到底就收走", (await tall()) < 1);
    await p.keyboard.press("e");
    await p.waitForTimeout(700);
    await rest();
    check("再打开，回到一半高", Math.abs((await tall()) - half) < 3);
    await p.locator("#fold").click();
    await p.waitForTimeout(700);
    await rest();
    const left = await tall();
    check("按钮收起", left < 1, left);
  },
  /* 天气两组；头一回来的按钮提示；窗口从宽到窄，托盘先收紧再分层 */
  async () => {
    const p = await open({ width: 1280, height: 800, plain: true, fresh: true }),
      on = () => has(p, "#labels", "on");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(3200);
    check("头一回：关掉简介，按钮旁边冒出名字", await on());
    const beyond = () =>
      p.evaluate(() =>
        [...document.querySelectorAll("#labels b")]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight;
          })
          .map((b) => b.textContent)
          .join(),
      );
    check("名字都在画面里", await soon(async () => !(await beyond())), await beyond());
    await p.click("#labels .ok");
    await p.waitForTimeout(400);
    check("按“知道啦”就收", !(await on()));
    await p.reload();
    await p.waitForTimeout(5200);
    check("再打开不再出来", !(await on()));
    await p.hover(".help");
    await p.waitForTimeout(700);
    check("光标停在问号上，又能看", await on());
    await p.mouse.move(640, 400);
    await p.waitForTimeout(400);
    check("挪开就收", !(await on()));

    await p.locator("#quick > button").first().click();
    await p.waitForTimeout(500);
    const sky = () =>
        p.evaluate(() => ({ ...demo.doc.weather, autumn: demo.doc.look.autumn, white: demo.doc.look.snow })),
      hit = (id) => p.locator(`.perch [data-sky=${id}]`).click();
    await hit("autumn");
    await hit("rain");
    let w = await sky();
    check("下着雨，秋意还在", w.rain > 0 && w.autumn > 0.5 && !w.white);
    await hit("white");
    w = await sky();
    check("开积雪，秋意就关，雨照下", w.rain > 0 && w.white > 0.5 && !w.autumn);
    await hit("white");
    await hit("snow");
    w = await sky();
    check("再点一下积雪就关；雨换成飘雪", !w.rain && w.snow > 0 && !w.white);
    await hit("clear");
    await p.keyboard.press("Escape");

    await p.click(".start");
    const shape = async (width) => {
      await p.setViewportSize({ width, height: 800 });
      await p.waitForTimeout(500);
      /* 机器忙的时候收得慢，等它站稳 */
      await soon(async () => !(await form()).includes("出界"));
      return form();
    };
    const form = () =>
      p.evaluate(() => {
        const b = document.querySelector("#bench"),
          r = b.getBoundingClientRect(),
          d = b.querySelector(".done").getBoundingClientRect();
        return (
          (b.classList.contains("layered") ? "分层" : b.classList.contains("snug") ? "收紧" : "一整条") +
          (r.left < 0 || r.right > innerWidth || d.right > r.right ? "，出界" : "")
        );
      });
    await p.click("[data-part=things]");
    const shapes = [];
    for (const w of [1440, 1280, 1120, 980, 720, 600]) shapes.push(await shape(w));
    check(
      "窗口从宽到窄：一整条、收紧、分层，都不出界",
      shapes.join() === "一整条,一整条,收紧,分层,分层,分层",
      shapes.join(),
    );
  },
  /* 手机，和“减少动态效果” */
  async () => {
    const p = await open({
      width: 390,
      height: 780,
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
      plain: true,
    });
    const hand = await fingers(p),
      lip = async () => 780 - (await box(p, "#book")).top;
    /* 打开时：地占满画面，面板只露一条边 */
    const dock = await box(p, "#dock");
    check("手机：打开时地占八成以上", dock.top / 780 > 0.8, (dock.top / 780).toFixed(2));
    check("手机：打开时没有面板", (await lip()) < 1, await lip());
    const apart = await p.evaluate(() => {
      const r = ["#tools", "#side", "#quick", "#dock"].map((q) =>
        document.querySelector(q).getBoundingClientRect(),
      );
      return (
        r[0].right < r[1].left &&
        r[1].right <= innerWidth &&
        r[2].right < r[3].left &&
        r[3].right <= innerWidth
      );
    });
    check("手机：上下几组不打架", apart);
    const least = await p.evaluate(() =>
      Math.min(
        ...[...document.querySelectorAll("#quick > button, .sizes button, .start")]
          .filter((b) => b.offsetWidth)
          .map((b) => Math.min(b.offsetWidth, b.offsetHeight)),
      ),
    );
    check("手机：每个按钮都够大", least >= 40, least);
    /* 时间那一片和面板轮着用 */
    await p.locator("#quick > button").first().tap();
    await p.waitForTimeout(700);
    const sky = () => has(p, ".skies", "on");
    check("手机：时间和天气冒出来", await sky());
    await p.locator("#side button").last().tap();
    await p.waitForTimeout(900);
    check("手机：打开设置", (await lip()) > 280, await lip());
    check("手机：面板出来，那一片自己收", !(await sky()));
    /* 一层一层地走：先是目录，进了一节就只有这一节，左上角返回 */
    check("手机：设置先是目录", (await text(p, "h1")) === "设置" && !(await p.locator(".climb").isVisible()));
    await p.locator(".hops button", { hasText: "野花" }).tap();
    await p.waitForTimeout(700);
    check(
      "手机：进到一节，上一层收成返回",
      (await text(p, "h1")) === "野花" && (await p.locator(".climb").isVisible()),
    );
    await p.locator("button.p").first().tap();
    await p.waitForTimeout(500);
    check("手机：开关", (await p.evaluate(() => demo.doc.plants.flowers)) === false);
    await p.locator(".climb").tap();
    await p.waitForTimeout(500);
    check(
      "手机：返回目录，改过的那一节有个小点",
      (await text(p, "h1")) === "设置" && (await p.locator(".hops .has").count()) > 0,
    );
    await p.locator("#fold").tap();
    await p.waitForTimeout(700);
    check("手机：收起", await has(p, "body", "folded"));
    await p.locator(".start").tap();
    await p.waitForTimeout(900);
    await p.locator("[data-part=things]").tap();
    await p.waitForTimeout(700);
    const slots = () => p.evaluate(() => document.querySelector("#shelf .slots").scrollLeft),
      tray = await box(p, "#shelf");
    await hand.drag([280, tray.top + 30], [60, tray.top + 32]);
    await p.waitForTimeout(700);
    check("手机：编辑的一排能滑", (await slots()) > 100, await slots());
    /* 挑好了：类别那一排收起来，换成手里这一件；返回又是类别 */
    await p.locator("#bench .bubble.on .kind").nth(2).tap();
    await p.waitForTimeout(900);
    const seen = () =>
        p.evaluate(() =>
          [".seg", "#shelf .slots", ".chip", ".holding", ".leave"]
            .filter((q) => document.querySelector(q).offsetParent)
            .join(" "),
        ),
      tall = async () => {
        const b = await box(p, "#bench");
        return b.bottom - b.top;
      };
    check("手机：挑好以后只剩手里这一件", (await seen()) === ".chip .holding .leave", await seen());
    check("手机：每一层都只占一行", (await tall()) < 76, await tall());
    await p.locator(".leave").tap();
    await p.waitForTimeout(700);
    check("手机：返回到类别", (await seen()) === "#shelf .slots .leave", await seen());
    await p.locator(".leave").tap();
    await p.waitForTimeout(700);
    check("手机：再返回到三格", (await seen()) === ".seg", await seen());
    /* 预设只有一页，没有标签，顶上不留空；换到设置再换回来也一样 */
    await p.evaluate(() => demo.enterMode("play"));
    const gap = async (kind) => {
      await p.evaluate((kind) => demo.openBook(kind), kind);
      await p.waitForTimeout(900);
      const [a, b] = [await box(p, "#sheet"), await box(p, "#book")];
      return [a.top - b.top, a.left - b.left, b.right - a.right, b.bottom - a.bottom].map(Math.round).join();
    };
    const gaps = [await gap("album"), await gap("env"), await gap("album")];
    check(
      "手机：白纸四边留得一样宽，圆角才同心",
      gaps.every((g) => g === "7,7,7,7"),
      gaps.join("；"),
    );
    await p.setViewportSize({ width: 780, height: 340 });
    await p.waitForTimeout(700);
    const wide = await box(p, "#list");
    check("手机横过来：面板里看得见东西", wide.height > 90, wide.height);
    await p.setViewportSize({ width: 390, height: 780 });
    await p.waitForTimeout(500);
    check("手机：没有横向溢出", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  },
  async () => {
    const p = await open({ width: 1200, height: 760, reducedMotion: "reduce" });
    await quieten(p, { calm: true });
    await p.keyboard.press("e");
    await p.waitForTimeout(100);
    check("减少动态：直接到位", (await box(p, "#book")).right < 1200);
    await p.locator("#fold").click();
    await p.waitForTimeout(100);
    check("减少动态：收起不用等", (await box(p, "#book")).left >= 1199);
    await p.keyboard.press("h");
    await p.waitForTimeout(100);
    await p.keyboard.press("h");
    await p.waitForTimeout(100);
    const dock = await p.evaluate(() => getComputedStyle(document.querySelector("#dock")).visibility);
    check("减少动态：来回正常", dock === "visible");
  },
  /* 显卡把画布收走了：自己重开，手上的东西还在 */
  async () => {
    const p = await open({ width: 800, height: 520, plain: true });
    await p.evaluate(() => {
      demo.set("settings.height", 0.31);
      window.old = true;
      demo.stage.canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext();
    });
    await p.waitForFunction(() => window.demo && !window.old, null, { timeout: 12000 });
    await p.waitForTimeout(2600);
    check(
      "画布丢了会自己接回来",
      !(await p.evaluate(() => demo.stage.canvas.getContext("webgl2").isContextLost())),
    );
    check("接回来以后数值还在", (await p.evaluate(height)) === 0.31);
    await p.evaluate(() => {
      window.old = true;
      demo.stage.canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext();
    });
    await p.waitForTimeout(1500);
    check("马上又断，就不再自己重开", await p.evaluate(() => window.old === true));
    check("给一个重试的按钮", (await text(p, "#toast")).includes("重试"));
  },
  /* 默认光：打开就不分时辰，动一下时辰就关 */
  async () => {
    const p = await open({ width: 1200, height: 760, calm: true }),
      run = evaluator(p),
      day = () => run(() => [demo.doc.day.plain, demo.doc.day.time].join());
    await run(() => {
      demo.set("day.plain", false);
      demo.set("day.time", 21);
    });
    await settle(p);
    await run(() => demo.openBook("env", "env/时间"));
    await p.waitForTimeout(700);
    await run(() => demo.set("day.plain", true));
    await settle(p);
    check(
      "打开默认光，画面回到白天",
      (await run(() => demo.stage.sun.intensity)) > 2 && (await day()) === "true,21",
    );
    check("时辰条淡下去，不写钟点", (await text(p, "#list .clock.plain .sky b")) === "默认光");
    await p.locator("#list .clock [data-h='17.6']").click();
    await settle(p);
    check(
      "点一下黄昏，默认光就关了",
      (await day()) === "false,17.6" && !(await p.locator("#list .clock.plain").count()),
    );
    await p.keyboard.press("Meta+z");
    await settle(p);
    check("撤销一步，回到默认光", (await day()) === "true,21", await day());
  },
);
