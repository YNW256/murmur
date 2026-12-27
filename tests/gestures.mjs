/** 触控板、鼠标、手机各一套操作：滚轮认得出设备，一指摸草，两指看，鼠标双击走过去，手指双击再拖转镜头 */
import { check, open, suite } from "./kit.mjs";

const at = (p, f, a) => p.evaluate(f, a),
  pose = (p) => at(p, () => demo.lens.view.flat()),
  dist = ([x, y, z, a, b, c]) => Math.hypot(x - a, y - b, z - c),
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  yaw = ([x, , z, a, , c]) => Math.atan2(x - a, z - c),
  /** 往下看多少度（弧度） */ tilt = ([x, y, z, a, b, c]) => Math.atan2(y - b, Math.hypot(x - a, z - c)),
  aim = (p) => at(p, () => demo.lens.look([0.6, 2.4, 3.2], [0, 0, 0], true)),
  /* 真滚轮带着 wheelDeltaY，自动化工具发不出来，照样子造一个 */
  wheel = (p, list) =>
    at(
      p,
      async (list) => {
        await new Promise((r) => setTimeout(r, 220));
        for (const q of list) {
          const e = new WheelEvent("wheel", {
            clientX: 500,
            clientY: 350,
            bubbles: true,
            cancelable: true,
            ...q,
          });
          if (q.w !== undefined) Object.defineProperty(e, "wheelDeltaY", { value: q.w });
          demo.stage.canvas.dispatchEvent(e);
          await new Promise((r) => setTimeout(r, 16));
        }
      },
      list,
    ),
  six = (q) => Array.from({ length: 6 }, () => q);

await suite(
  { title: "各种设备的操作", together: 2 },
  async () => {
    const p = await open({ calm: true });
    await aim(p);
    let a = await pose(p);
    await wheel(p, six({ deltaY: 14, deltaX: 3, w: -42 }));
    let b = await pose(p);
    check("触控板双指滑：旋转，不缩放", Math.abs(dist(b) - dist(a)) < 0.01 && far(a, b) > 0.05);
    await aim(p);
    for (const [name, q] of [
      ["Windows 鼠标", { deltaY: 100, w: -120 }],
      ["苹果电脑上的鼠标", { deltaY: 4.000244140625, w: -120 }],
      ["火狐一行一行的", { deltaY: 3, deltaMode: 1 }],
    ]) {
      await aim(p);
      a = await pose(p);
      await wheel(p, six(q).slice(0, 3));
      b = await pose(p);
      check(
        `${name}：往回滚是推远`,
        dist(b) > dist(a) * 1.25 && Math.abs(yaw(b) - yaw(a)) < 0.02,
        dist(b) / dist(a),
      );
    }
    await wheel(p, six({ deltaY: 40, deltaX: 0, w: -120 }));
    check("触控板凑巧滚出 120 不会当成鼠标", await at(p, () => demo.lens.device === "pad"));
    await aim(p);
    a = await pose(p);
    await p.mouse.move(500, 350);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(600, 380, { steps: 6 });
    await p.mouse.up({ button: "middle" });
    b = await pose(p);
    check("中键拖：平移", Math.abs(dist(b) - dist(a)) < 0.01 && Math.hypot(b[3] - a[3], b[5] - a[5]) > 0.1);
    /* 触控板：一指按住、另一指拖，苹果报成右键 */
    const slid = (a, b) => Math.hypot(b[3] - a[3], b[5] - a[5]),
      drag = async (button, during) => {
        await p.mouse.move(500, 350);
        await p.mouse.down({ button });
        await p.mouse.move(600, 380, { steps: 6 });
        await during?.();
        await p.mouse.up({ button });
        await p.waitForTimeout(60);
      };
    await aim(p);
    await wheel(p, six({ deltaY: 0.01, deltaX: 0, w: -0.03 }));
    a = await pose(p);
    await drag("right");
    b = await pose(p);
    check("触控板上两指按着拖：平移，不转", slid(a, b) > 0.1 && Math.abs(yaw(b) - yaw(a)) < 0.01, slid(a, b));
    await aim(p);
    a = await pose(p);
    await drag("left", () => wheel(p, six({ deltaY: 9, deltaX: 30, w: -27 })));
    b = await pose(p);
    check("平移的时候，上一下的惯性不会带着转", Math.abs(yaw(b) - yaw(a)) < 0.01 && slid(a, b) > 0.1);
    await aim(p);
    a = await pose(p);
    await wheel(p, [...six({ deltaY: -6, ctrlKey: true, w: 18 }), ...six({ deltaY: 3, deltaX: 26, w: -9 })]);
    b = await pose(p);
    check("捏合夹带的横滑不算转", Math.abs(yaw(b) - yaw(a)) < 0.01 && dist(b) < dist(a) * 0.9);
    await aim(p);
    a = await pose(p);
    await wheel(p, six({ deltaY: 3, deltaX: 26, w: -9 }));
    b = await pose(p);
    check(
      "横着转，高低几乎不动",
      Math.abs(yaw(b) - yaw(a)) > 0.3 && Math.abs(b[1] - a[1]) < 0.06,
      Math.abs(b[1] - a[1]),
    );
    await aim(p);
    a = await pose(p);
    await wheel(p, six({ deltaY: 0, deltaX: 26, w: 0, shiftKey: true }));
    b = await pose(p);
    check("按住 Shift 双指滑：平移", slid(a, b) > 0.1 && Math.abs(yaw(b) - yaw(a)) < 0.01);
    await wheel(p, six({ deltaY: 100, w: -120 }).slice(0, 2));
    await aim(p);
    a = await pose(p);
    await drag("right");
    b = await pose(p);
    check("鼠标右键拖：照旧是转", Math.abs(yaw(b) - yaw(a)) > 0.3 && slid(a, b) < 0.01);
    await wheel(p, six({ deltaY: 14, deltaX: 3, w: -42 }));
    await aim(p);
    a = await pose(p);
    await p.mouse.dblclick(760, 420);
    await p.waitForTimeout(300);
    b = await pose(p);
    check("双击地面走过去", Math.hypot(b[3], b[5]) > 0.3 && dist(b) < dist(a) * 0.8);
    await at(p, () => demo.enterMode("brush"));
    await p.waitForTimeout(500);
    const strokes = await at(p, () => demo.doc.paint.strokes);
    await aim(p);
    a = await pose(p);
    await p.mouse.move(500, 350);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(580, 370, { steps: 6 });
    await p.mouse.up({ button: "middle" });
    check(
      "拿着画笔也能用中键平移，不会画上去",
      far(a, await pose(p)) > 0.1 && (await at(p, () => demo.doc.paint.strokes)) === strokes,
    );
  },
  async () => {
    const p = await open({ width: 390, height: 800, hasTouch: true, isMobile: true, calm: true });
    await at(p, () => demo.lens.look([0, 3.2, 3.4], [0, 0, 0], true));
    const cdp = await p.context().newCDPSession(p),
      send = (type, ...pts) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }),
      /* 几根手指一起走：from、to 是每根的起点和终点 */
      drag = async (from, to, n = 12) => {
        const mix = (k) => from.map(([x, y], i) => [x + (to[i][0] - x) * k, y + (to[i][1] - y) * k, i + 1]);
        await send("touchStart", ...mix(0));
        for (let i = 1; i <= n; i++) {
          await send("touchMove", ...mix(i / n));
          await p.waitForTimeout(16);
        }
      },
      up = () => send("touchEnd"),
      ground = (x, y) => at(p, ([x, y]) => demo.lens.under(x, y).toArray(), [x, y]);
    let a = await pose(p);
    await drag([[110, 330]], [[290, 350]]);
    check(
      "一指划过：是摸，镜头不动",
      (await at(p, () => demo.toy.hand.seen)) && far(a, await pose(p)) < 1e-6,
    );
    await up();
    await p.waitForTimeout(80);
    check("手指抬起来，手就离开", !(await at(p, () => demo.toy.hand.seen)));
    await drag(
      [
        [120, 400],
        [220, 400],
      ],
      [
        [200, 400],
        [300, 400],
      ],
    );
    await up();
    let b = await pose(p);
    check(
      "两指并着拖：平移，不转，远近不变",
      Math.hypot(b[3] - a[3], b[5] - a[5]) > 0.15 &&
        Math.abs(yaw(b) - yaw(a)) < 0.01 &&
        Math.abs(dist(b) - dist(a)) < 0.02,
      `${Math.hypot(b[3] - a[3], b[5] - a[5]).toFixed(2)} 米 转 ${(yaw(b) - yaw(a)).toFixed(3)}`,
    );
    /* 拖着走的时候手指难免歪一点：歪几度不算扭 */
    a = await pose(p);
    await drag(
      [
        [120, 380],
        [280, 380],
      ],
      [
        [120, 470],
        [280, 482],
      ],
    );
    await up();
    b = await pose(p);
    check("拖的时候手指歪几度，不跟着转", Math.abs(yaw(b) - yaw(a)) < 0.01, (yaw(b) - yaw(a)).toFixed(3));
    a = await pose(p);
    await drag(
      [
        [130, 420],
        [270, 420],
      ],
      [
        [150, 360],
        [250, 480],
      ],
    );
    await up();
    await p.waitForTimeout(500);
    b = await pose(p);
    check("两指扭：旋转", Math.abs(yaw(b) - yaw(a)) > 0.6, (yaw(b) - yaw(a)).toFixed(2));
    await at(p, () => demo.lens.look([0, 3.2, 3.4], [0, 0, 0], true));
    const l = await ground(150, 380),
      r = await ground(240, 420);
    await drag(
      [
        [150, 380],
        [240, 420],
      ],
      [
        [110, 330],
        [260, 480],
      ],
      20,
    );
    const l2 = await ground(110, 330),
      r2 = await ground(260, 480),
      off = Math.max(Math.hypot(l2[0] - l[0], l2[2] - l[2]), Math.hypot(r2[0] - r[0], r2[2] - r[2]));
    await up();
    b = await pose(p);
    check("两指捏、拧：地面跟着手指走", dist(b) < dist(a) * 0.85 && off < 0.16, off.toFixed(3) + " 米");
    await at(p, () => demo.lens.look([0, 3.2, 3.4], [0, 0, 0], true));
    a = await pose(p);
    await send("touchStart", [150, 380, 1]);
    await send("touchMove", [170, 384, 1]);
    await send("touchStart", [170, 384, 1], [270, 384, 2]);
    for (let i = 1; i < 12; i++) {
      await send("touchMove", [170 + i * 6, 384, 1], [270 + i * 6, 384, 2]);
      await p.waitForTimeout(16);
    }
    check(
      "摸着的时候放上第二根手指，变成看",
      !(await at(p, () => demo.toy.hand.seen)) && far(a, await pose(p)) > 0.1,
    );
    await up();
    /* 只连点两下：地上不走过去，东西上不进编辑。都留给转镜头 */
    await at(p, () => demo.set("paint.strokes", "@boulder~3~40~0 0,0"));
    await p.waitForTimeout(1200);
    await at(p, () => demo.lens.look([0, 3.2, 3.4], [0, 0, 0], true));
    await p.waitForTimeout(200);
    a = await pose(p);
    for (let i = 0; i < 2; i++) {
      await send("touchStart", [195, 392, 1]);
      await send("touchEnd");
      await p.waitForTimeout(60);
    }
    await p.waitForTimeout(400);
    check(
      "连点两下东西：不进编辑，镜头不动",
      (await at(p, () => demo.mode.now)) === "play" && far(a, await pose(p)) < 0.02,
    );
    await at(p, () => demo.set("paint.strokes", ""));
    await p.waitForTimeout(600);
    for (let i = 0; i < 2; i++) {
      await send("touchStart", [280, 430, 1]);
      await send("touchEnd");
      await p.waitForTimeout(60);
    }
    await p.waitForTimeout(300);
    b = await pose(p);
    check("连点两下地面：镜头不动", far(a, b) < 0.02, far(a, b));
    /* 一根手指转镜头：按着天拖，或者连点两下、第二下按住了拖 */
    await at(p, () => demo.lens.look([0, 1.6, 4], [0, 0.2, 0], true));
    await p.waitForTimeout(200);
    a = await pose(p);
    await drag([[195, 90]], [[195, 230]]);
    await up();
    await p.waitForTimeout(400);
    b = await pose(p);
    check("一指拖天空：镜头抬高往下看", tilt(b) - tilt(a) > 0.2, (tilt(b) - tilt(a)).toFixed(2));
    await at(p, () => demo.lens.look([0, 3.2, 3.4], [0, 0, 0], true));
    await p.waitForTimeout(400);
    a = await pose(p);
    await send("touchStart", [200, 420, 1]);
    await send("touchEnd");
    await p.waitForTimeout(90);
    await drag([[204, 422]], [[290, 320]]);
    check("连点两下按住拖的时候，手不出来", !(await at(p, () => demo.toy.hand.seen)));
    await up();
    await p.waitForTimeout(500);
    b = await pose(p);
    check(
      "连点两下、第二下按住拖：左右、上下一起转，远近不变",
      tilt(b) - tilt(a) < -0.15 && Math.abs(yaw(b) - yaw(a)) > 0.15 && Math.abs(dist(b) - dist(a)) < 0.05,
      [tilt(b) - tilt(a), yaw(b) - yaw(a), dist(b) - dist(a)].map((v) => v.toFixed(2)).join(" "),
    );
    check(
      "长按、连点两下，浏览器不来选中画面",
      await at(p, () => {
        const e = new Event("touchstart", { bubbles: true, cancelable: true });
        demo.stage.canvas.dispatchEvent(e);
        return e.defaultPrevented && getComputedStyle(document.body).webkitUserSelect === "none";
      }),
    );
    await at(p, () => demo.lens.look([0, 3.2, 3.4], [0, 0, 0], true));
    await at(p, () => demo.enterMode("build", true));
    await p.waitForTimeout(500);
    a = await pose(p);
    await drag([[110, 330]], [[250, 350]]);
    await up();
    check(
      "造景时一指拖空地还是平移",
      Math.hypot(...(await pose(p)).slice(3).map((v, i) => v - a[i + 3])) > 0.2,
    );
  },
);
