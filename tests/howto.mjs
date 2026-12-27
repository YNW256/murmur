/** 操作卡：问号开关、跟着设备换四格、照着试会亮、点一下就收，手机上从底栏打开 */
import { check, open, suite } from "./kit.mjs";

const at = (p, f, a) => p.evaluate(f, a),
  shown = (p) => at(p, () => document.querySelector("#howto").classList.contains("on")),
  how = (p) =>
    at(p, () => [...document.querySelectorAll("#howto .cell span")].map((e) => e.textContent).join()),
  lit = (p) =>
    at(p, () => [...document.querySelectorAll("#howto .cell.did")].map((e) => e.dataset.id).join()),
  wait = (p, ms) => p.waitForTimeout(ms);

await suite(
  { title: "操作卡", together: 2 },
  async () => {
    const p = await open({ width: 1280, height: 820 });
    check("不会自己弹出来", !(await shown(p)));
    await p.click("#tools .help");
    await wait(p, 700);
    check("点问号打开", await shown(p));
    check(
      "默认画触控板的四格（苹果电脑）",
      (await how(p)) === "光标划过,按住拖动,双指滑动,双指捏合",
      await how(p),
    );
    const inside = await at(p, () => {
      const r = document.querySelector("#howto").getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.bottom < innerHeight - 100;
    });
    check("整张都在画面里，不压底栏", inside);
    check("刚打开一格都没亮", (await lit(p)) === "");
    for (let i = 0; i < 40; i++) await p.mouse.move(700 + (i % 20) * 22, 400 + i * 3);
    check("划过草地：摸草亮了，卡还开着", (await lit(p)) === "touch" && (await shown(p)), await lit(p));
    await p.mouse.down();
    await p.mouse.move(700, 480, { steps: 16 });
    await p.mouse.up();
    await wait(p, 200);
    check("拖动：平移亮了，卡还开着", (await lit(p)) === "touch,pan" && (await shown(p)), await lit(p));
    /* 鼠标滚一下，四格当场换成鼠标的 */
    await at(p, async () => {
      await new Promise((r) => setTimeout(r, 220));
      const e = new WheelEvent("wheel", {
        clientX: 800,
        clientY: 500,
        deltaY: 100,
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(e, "wheelDeltaY", { value: -120 });
      demo.stage.canvas.dispatchEvent(e);
    });
    check("用上鼠标，四格跟着换", /滚动滚轮/.test(await how(p)), await how(p));
    await p.mouse.click(900, 600);
    await wait(p, 400);
    check("在草地上点一下就收", !(await shown(p)));
    await p.keyboard.press("?");
    await wait(p, 500);
    check("按问号键也能开", await shown(p));
    await p.click("#howto .ways button:nth-of-type(2)");
    check("定死成触控板", (await at(p, () => demo.lens.fixed === "pad")) && /双指滑动/.test(await how(p)));
    await p.keyboard.press("Escape");
    await wait(p, 400);
    check("按 Esc 收起，还在预览", !(await shown(p)) && (await at(p, () => demo.mode.now === "play")));
    await p.click("#tools .help");
    await wait(p, 500);
    await p.click("#howto .cell");
    await wait(p, 400);
    check("点卡片也收", !(await shown(p)));
    await p.click("#tools .help");
    await wait(p, 400);
    await p.click("#side button");
    await wait(p, 400);
    check("去看别的，卡片让开", !(await shown(p)));
  },
  async () => {
    const p = await open({ width: 390, height: 800, hasTouch: true, isMobile: true });
    await p.locator("#tools .help").tap();
    await wait(p, 700);
    check("手机的六格", (await how(p)) === "一指划过,两指拖动,两指扭转,两指捏合,双击再拖", await how(p));
    check(
      "第六格是简介",
      await at(p, () => !!document.querySelector("#howto .cells > .intro.cell:last-child")),
    );
    check("手机上没有设备切换", !(await p.locator("#howto .ways").isVisible()));
    const fits = await at(p, () => {
      const r = document.querySelector("#howto").getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight * 0.72;
    });
    check("手机上装得下，底下留着地方试", fits);
    const cdp = await p.context().newCDPSession(p),
      send = (type, ...pts) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    await send("touchStart", [60, 620, 1]);
    for (let i = 1; i < 30; i++) await send("touchMove", [60 + i * 9, 620 + (i % 6) * 8, 1]);
    await send("touchEnd");
    check("一指划过：摸草亮了", (await lit(p)) === "touch", await lit(p));
    await send("touchStart", [240, 640, 1]);
    await send("touchEnd");
    await wait(p, 50);
    await send("touchStart", [240, 640, 1]);
    for (let i = 1; i < 20; i++) await send("touchMove", [240 - i * 6, 640 + i * 3, 1]);
    await send("touchEnd");
    check("双击再拖：转镜头亮了，卡没收", /tilt/.test(await lit(p)) && (await shown(p)), await lit(p));
    await send("touchStart", [240, 640, 1]);
    await send("touchEnd");
    await wait(p, 900);
    check("单点一下就收", !(await shown(p)));
  },
);
