/** 时间自己走：播放、暂停、倍速；走着的时候改别的不会把钟点拉回去；造景时停住；界面的颜色跟着变 */
import { check, open, settle, suite } from "./kit.mjs";

const at = (p, f, a) => p.evaluate(f, a),
  wait = (p, ms) => p.waitForTimeout(ms),
  hour = (p) => at(p, () => demo.clock.hour),
  paper = (p) => at(p, () => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim()),
  /** ms 毫秒里走了几小时 */
  went = async (p, ms) => {
    const a = await hour(p);
    await wait(p, ms);
    return ((await hour(p)) - a + 24) % 24;
  },
  go = async (p, h) => {
    await at(p, (h) => demo.set("day.time", h), h);
    await wait(p, 300);
    await settle(p);
    await wait(p, 1400);
  };

await suite(
  { title: "时间流动", together: 2 },
  async () => {
    const p = await open({ width: 1280, height: 820 });
    await go(p, 12);
    check("停着就一点不走", (await went(p, 500)) === 0);
    const before = await at(p, () => [demo.depth(), JSON.stringify(demo.doc)]);
    await p.keyboard.press("t");
    await wait(p, 800);
    const one = await went(p, 1500);
    check("按 T 开始走，一倍速一分钟走一个多小时", one > 0.02 && one < 0.06, one.toFixed(3));
    for (let i = 0; i < 6; i++) await p.keyboard.press(".");
    check("加速到头是 64 倍", (await at(p, () => demo.flow.speed)) === 64);
    await p.keyboard.press(",");
    const fast = await went(p, 1500);
    check("16 倍真的快了十几倍", fast / one > 11 && fast / one < 21, (fast / one).toFixed(1));
    check(
      "走着的时候不占撤销，也不算改过",
      (await at(p, () => [demo.depth(), JSON.stringify(demo.doc)])).join() === before.join(),
    );
    const now = await hour(p);
    await at(p, () => demo.set("settings.height", 0.24));
    await wait(p, 700);
    const after = await hour(p);
    check("走着的时候改草高，钟点不会被拉回去", after >= now && after - now < 1.2, `${now} → ${after}`);
    await p.keyboard.press("t");
    await wait(p, 900);
    const [h, d] = await at(p, () => [demo.clock.hour, demo.doc.day.time]);
    check("停在哪一刻，就记下哪一刻", Math.abs(h - d) < 0.12, `${h} ${d}`);
    check("停稳了", (await went(p, 400)) === 0);
    for (let i = 0; i < 6; i++) await p.keyboard.press(",");
    check("减速到头是 1 倍", (await at(p, () => demo.flow.speed)) === 1);

    await p.click("#quick > button");
    await wait(p, 500);
    await p.click(".skies .pace");
    check("点一下倍速：4 倍", (await p.locator(".skies .pace").textContent()) === "4×");
    await p.click(".skies .go-time");
    await wait(p, 700);
    check("点播放就走", (await went(p, 700)) > 0.02);
    /* 拖着太阳：先听手的，松手接着走 */
    const sky = await p.locator(".skies .sky").boundingBox();
    await p.mouse.move(sky.x + sky.width * 0.5, sky.y + 40);
    await p.mouse.down();
    await p.mouse.move(sky.x + sky.width * 0.7, sky.y + 40, { steps: 8 });
    await wait(p, 900);
    const held = await went(p, 400);
    await p.mouse.up();
    await wait(p, 800);
    check("拖着的时候不走，松手接着走", held === 0 && (await went(p, 700)) > 0.02, held);
    await p.keyboard.press("Escape");

    await at(p, () => demo.enterMode("build"));
    await wait(p, 900);
    check("去编辑，时间停住", !(await at(p, () => demo.flow.on)) && (await went(p, 400)) === 0);
    await at(p, () => demo.enterMode("play"));
    await wait(p, 900);
    check("回来接着走", (await at(p, () => demo.flow.on)) && (await went(p, 700)) > 0.02);
    /* 停下来那一小段还在滑，就改了时间 */
    await at(p, () => (demo.enterMode("build"), demo.set("day.time", 21)));
    await wait(p, 500);
    await settle(p);
    await wait(p, 900);
    const meant = await at(p, () => [demo.clock.hour, demo.doc.day.time].map((h) => +h.toFixed(2)).join());
    check("刚停下就改时间，走得到要去的那一刻", meant === "21,21", meant);
    await at(p, () => demo.enterMode("play"));
    await at(p, () => demo.load(demo.scenes.find((s) => s.id === "m-dusk").doc));
    await wait(p, 2600);
    const start = await hour(p);
    /* 换过来以后时间就接着走，电脑忙的时候等得久，会多走一点 */
    check("打开一处场景，从它自己的钟点开始", start > 17.8 && start < 19.2, start);
    await at(p, () => demo.set("day.plain", true));
    /* 先等太阳走到这处场景的钟点、自己走的那份也滑停，别按秒数等 */
    await p.waitForFunction(() => !demo.flow.pace && !demo.clock.walking, null, { timeout: 8000 });
    check("开着默认光就不走", (await went(p, 400)) === 0);
    await p.keyboard.press("t");
    await p.keyboard.press("t");
    await wait(p, 900);
    check(
      "再按播放，默认光自己关掉",
      !(await at(p, () => demo.doc.day.plain)) && (await at(p, () => demo.flow.on)),
    );
  },
  async () => {
    const p = await open({ width: 1280, height: 820 });
    await go(p, 12);
    const noon = await paper(p),
      label = () => p.locator("#quick > button").first().getAttribute("data-tip");
    check("提示里写着现在几点", /12:00/.test(await label()), await label());
    await go(p, 22);
    const night = await paper(p);
    check(
      "夜里整个翻成深色，字翻成亮的",
      noon !== night &&
        (await at(p, () => {
          const s = getComputedStyle(document.documentElement);
          return (
            s.getPropertyValue("--ink").trim() > "#e" &&
            s.getPropertyValue("--paper").trim() < "#5" &&
            s.colorScheme === "dark"
          );
        })),
      night,
    );
    await at(p, () => demo.set("day.plain", true));
    await wait(p, 900);
    check(
      "默认光底下用上午的颜色",
      (await at(p, () => getComputedStyle(document.documentElement).colorScheme)) === "light",
    );
    await at(p, () => demo.set("day.plain", false));
    await wait(p, 900);
    check("关掉又回到夜里", (await paper(p)) === night, await paper(p));
    /* 收起来的面板不跟着算，打开时要是新的 */
    await at(p, () => demo.openBook("env", "env/光影"));
    await wait(p, 900);
    await at(p, () => (document.querySelector("#list").scrollTop = 100));
    await at(p, () => demo.closeBook());
    await wait(p, 1000);
    await go(p, 12);
    await at(p, () => demo.openBook("env", "env/光影"));
    await wait(p, 900);
    check(
      "收起来再打开，颜色是新的，还停在原来那一行",
      await at(p, () => {
        const l = document.querySelector("#list");
        return (
          Math.abs(l.scrollTop - 100) < 3 &&
          getComputedStyle(l.querySelector(".p b")).color !== "rgb(255, 255, 255)"
        );
      }),
      await at(p, () => document.querySelector("#list").scrollTop),
    );
  },
);
