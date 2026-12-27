/** 量快慢的尺子和性能面板：没人看一帧不画、有人看每帧都画；变大变小连着变；拖到四个角、避开别的按钮、记得住 */
import { check, open, resting, suite } from "./kit.mjs";

const at = (p, f, a) => p.evaluate(f, a),
  box = (p) =>
    at(p, () => {
      const r = document.querySelector("#gauge").getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    }),
  /** 盖着哪些不该盖的 */
  over = (p) =>
    at(p, () => {
      const g = document.querySelector("#gauge").getBoundingClientRect();
      return ["#tools", "#mode", "#side", "#quick", "#bench"].filter((q) => {
        const e = document.querySelector(q),
          r = e?.checkVisibility({ opacityProperty: true, visibilityProperty: true })
            ? e.getBoundingClientRect()
            : { width: 0 };
        return (
          r.width && r.left < g.right && r.right > g.left && r.top < g.bottom - 1 && r.bottom > g.top + 1
        );
      });
    }),
  /** 眼下是哪一种 */
  modeOf = (p) => at(p, () => JSON.parse(localStorage.getItem("murmur.gauge")).mode),
  show = async (p, mode) => {
    await at(p, (on) => demo.set("quality.gauge", on), mode !== "off");
    await p.waitForTimeout(500);
    if (mode !== "off" && (await modeOf(p)) !== mode)
      await at(p, () => document.querySelector("#gauge .flip").click());
    await p.waitForTimeout(900);
  },
  /** 第二段拉开没有 */
  deepOf = (p) => at(p, () => !!JSON.parse(localStorage.getItem("murmur.gauge")).deep),
  /** 第二段里的两个开关，点哪个 */
  peek = (p, i) => at(p, (i) => document.querySelectorAll("#gauge .peeks button")[i].click(), i),
  look = (p) =>
    at(p, () => ({
      wire: demo.xray.shown,
      on: [...document.querySelectorAll("#gauge .peeks button")].map((b) => b.ariaPressed).join(),
      legend: !document.querySelector("#gauge .legend").hidden,
      over: !!demo.stage.over,
    }));

await suite(
  { title: "性能面板", together: 2 },
  async () => {
    const p = await open({ width: 1280, height: 860, calm: true });
    check("没人看的时候：什么都不动就一帧不画", await resting(p));
    await show(p, "brief");
    const a = await at(p, () => __eyes.frames);
    await p.waitForTimeout(1000);
    const drawn = (await at(p, () => __eyes.frames)) - a,
      r = await at(p, () => demo.gauge.now);
    check("看着的时候：不动也照常每帧画", drawn > 45, `一秒 ${drawn} 帧`);
    check("量出来的帧率和真的一样", Math.abs(r.fps - drawn) < 8, `${r.fps.toFixed(1)} 和 ${drawn}`);
    check(
      "读数都有",
      r.ms > 0 &&
        r.script > 0 &&
        r.blades > 1000 &&
        r.sharp > 0 &&
        r.px[0] > 0 &&
        r.images > 5 &&
        r.meshes > 1,
      JSON.stringify({ ...r, trimmed: r.trimmed.length }),
    );
    const small = await box(p);
    check("简洁是一颗小胶囊", small.w < 170 && small.h <= 46, `${small.w}×${small.h}`);

    /* 点一下变大：一帧一帧看，要连着长，不许跳 */
    const sizes = await at(p, async () => {
      const g = document.querySelector("#gauge"),
        l = [];
      g.querySelector(".flip").click();
      const end = performance.now() + 700;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        const r = g.getBoundingClientRect();
        l.push([r.width, r.height, r.right, r.bottom]);
      }
      return l;
    });
    const steps = sizes
      .slice(1)
      .map((v, i) => Math.max(Math.abs(v[0] - sizes[i][0]), Math.abs(v[1] - sizes[i][1])));
    check(
      "点一下变成卡片，是一路长过去的",
      steps.filter((v) => v > 0.5).length > 8 && Math.max(...steps) < 110,
      `最大一步 ${Math.max(...steps).toFixed(0)}`,
    );
    check(
      "　停着的那个角没有动",
      sizes.every((v) => Math.abs(v[2] - sizes[0][2]) < 3 && Math.abs(v[3] - sizes[0][3]) < 3),
    );
    check("　记成了详细", (await modeOf(p)) === "full");

    /* 四个角 */
    for (const [name, x, y] of [
      ["左上", 60, 60],
      ["左下", 60, 800],
      ["右上", 1220, 60],
      ["右下", 1220, 800],
    ]) {
      const b = await box(p);
      await p.mouse.move(b.x + 100, b.y + 110);
      await p.mouse.down();
      await p.mouse.move(b.x + 120, b.y + 120, { steps: 3 });
      await p.mouse.move(x, y, { steps: 14 });
      await p.waitForTimeout(120);
      await p.mouse.up();
      await p.waitForTimeout(900);
      const c = await box(p),
        left = c.x + c.w / 2 < 640,
        up = c.y + c.h / 2 < 430;
      check(
        `拖到${name}：吸过去，不盖着别的按钮，也没当成点了一下`,
        left === name.startsWith("左") && up === name.endsWith("上") && c.w > 200 && !(await over(p)).length,
        `${c.x.toFixed(0)}, ${c.y.toFixed(0)} ${await over(p)}`,
      );
    }
    /* 右边的面板打开：让到面板左边 */
    const closed = await box(p);
    await at(p, () => demo.openBook("env"));
    await p.waitForTimeout(1600);
    const pushed = await box(p),
      edge = await at(p, () => document.querySelector("#book").getBoundingClientRect().left);
    check(
      "右边的面板打开，浮窗让开",
      pushed.x + pushed.w <= edge && pushed.x < closed.x,
      `${pushed.x + pushed.w} ≤ ${edge}`,
    );
    await at(p, () => demo.closeBook());
    await p.waitForTimeout(1500);

    /* 手里拖着东西，浮窗还在，也不挡手 */
    const drag = await at(p, () => {
      document.body.classList.add("drawing");
      const { opacity, pointerEvents } = getComputedStyle(document.querySelector("#gauge"));
      document.body.classList.remove("drawing");
      return opacity + pointerEvents;
    });
    check("拖东西的时候浮窗还看得见", drag === "1none", drag);
    const curve = () =>
      at(p, () => demo.outer?.quality.get("quality.curve") ?? JSON.parse(localStorage["murmur.gauge"]).curve);
    check("曲线默认画帧率", (await curve()) === "fps", await curve());
    await at(p, () => demo.set("quality.curve", "ms"));
    check("能换成延迟", (await curve()) === "ms", await curve());
    await at(p, () => demo.set("quality.curve", "fps"));

    /* 记得住 */
    const was = await box(p);
    await p.reload();
    await p.waitForTimeout(4200);
    const now = await box(p);
    check(
      "关掉再打开：还是那种、还在那个角",
      Math.abs(now.w - was.w) < 2 && Math.abs(now.x - was.x) < 3 && Math.abs(now.y - was.y) < 60,
      `${now.x.toFixed(0)}, ${now.y.toFixed(0)}，原来 ${was.x.toFixed(0)}, ${was.y.toFixed(0)}`,
    );
    /* 小条：拉开、收起第二段，跟着手；松手过了一半就过去 */
    const pull = async (dy) => {
      const q = await at(p, () => {
          const r = document.querySelector("#gauge .grip").getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }),
        way = (await box(p)).y > 300 ? -1 : 1;
      await p.mouse.move(...q);
      await p.mouse.down();
      await p.mouse.move(q[0], q[1] + (way * dy) / 2, { steps: 6 });
      const half = (await box(p)).h;
      await p.mouse.move(q[0], q[1] + way * dy, { steps: 6 });
      await p.waitForTimeout(120);
      await p.mouse.up();
      await p.waitForTimeout(900);
      return half;
    };
    const head = (await box(p)).h,
      mid = await pull(200);
    check("面板第一段只有帧率和曲线", head > 130 && head < 165, head);
    check(
      "拉箭头：高矮跟着手",
      mid > head + 60 && mid < head + 140,
      `${head.toFixed(0)} → ${mid.toFixed(0)}`,
    );
    check(
      "　松手，第二段就拉开了",
      (await deepOf(p)) && (await box(p)).h > head + 150,
      (await box(p)).h.toFixed(0),
    );
    const inside = await at(p, () => {
      const g = document.querySelector("#gauge").getBoundingClientRect();
      return [...document.querySelectorAll("#gauge .more :not(u > i)")].every((e) => {
        const r = e.getBoundingClientRect();
        return !r.width || (r.left >= g.left + 8 && r.right <= g.right - 8 && r.bottom <= g.bottom - 8);
      });
    });
    check("字都在卡片里头", inside);
    /* 第二段：线框、远近分级 */
    await peek(p, 1);
    await p.waitForTimeout(2600);
    const level = await look(p);
    check(
      "远近分级：盖上颜色，带图例",
      level.wire > 0.95 && level.legend && level.on === "false,true",
      JSON.stringify(level),
    );
    const faces = await at(p, () => demo.xray.tally().reduce((a, b) => a + b, 0));
    check("　图例上有面数", faces > 1000, faces | 0);
    await peek(p, 0);
    await p.waitForTimeout(3000);
    const wire = await look(p);
    check(
      "换成线框，图例收走",
      wire.wire > 0.95 && !wire.legend && wire.on === "true,false",
      JSON.stringify(wire),
    );
    await pull(-220);
    check("往回推箭头：收成一段", !(await deepOf(p)) && (await box(p)).h < 165);
    const lit = await look(p);
    check("　线框还开着，角上骑着一个小图标", lit.over && (await p.isVisible("#gauge .badge.on")));
    await p.click("#gauge .badge");
    await p.waitForTimeout(500);
    const shut = await look(p);
    check("　点它就关掉", !shut.over && shut.on === "false,false", JSON.stringify(shut));
    await show(p, "brief");
    check(
      "点一下缩成胶囊，胶囊上没有箭头",
      (await box(p)).h < 48 &&
        (await at(p, () => getComputedStyle(document.querySelector("#gauge .grip")).opacity)) === "0",
    );
    await show(p, "off");
    check("在设置里关掉就没了，也不再量", (await modeOf(p)) === "off" && (await resting(p)));
  },
  async () => {
    const p = await open({ width: 360, height: 700, calm: true, hasTouch: true, isMobile: true });
    await show(p, "brief");
    check("手机上：胶囊放得下、不盖着按钮", !(await over(p)).length && (await box(p)).x > 0);
    await show(p, "full");
    const b = await box(p);
    check(
      "手机上：卡片放得下",
      b.x >= 0 && b.x + b.w <= 360 && b.y >= 0 && b.y + b.h <= 700 && !(await over(p)).length,
      `${b.x.toFixed(0)}, ${b.y.toFixed(0)} ${b.w}×${b.h.toFixed(0)}`,
    );
  },
);
