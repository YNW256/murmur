/** 造景：放下、撤销、选中、挪、转、随机、复制、粘贴、样式、删除、橡皮、球撞上去、草坡、手机 */
import {
  ballAt,
  check,
  differ,
  drawer,
  fingers,
  hushed,
  open,
  pixels,
  resting,
  roll,
  settle,
  spot,
  suite,
} from "./kit.mjs";

const camera = [
    [1.6, 2.6, 4.2],
    [0, 0.3, 0],
  ],
  text = (p) => p.evaluate(() => demo.doc.paint.strokes),
  /** 场上有哪些，不算自己长的灌木 */
  things = (p) => p.evaluate(() => demo.things.standing.filter((id) => !/^wild-(nook|bush)/.test(id))),
  take = async (p, group) => {
    await p.evaluate(() => {
      demo.enterMode("build");
      demo.things.force = 0;
    });
    await p.waitForTimeout(900);
    await p.evaluate(([a, b]) => {
      demo.lens.look(a, b, true);
      demo.uniforms.uWindWent.value = 0;
    }, camera);
    if (group) await slot(p, group);
    await p.waitForTimeout(250);
  },
  slot = async (p, group) => {
    await drawer(p, group);
    await p.waitForTimeout(150);
  },
  put = async (p, x, z) => {
    const [a, b] = await spot(p, x, 0, z);
    /*
     * 先移到空的草地上：挑样子的那一片盖着地，光标离开它就自己收起来，和真人一样。
     * 机器忙的时候浏览器会把挨着的两次移动并成一次，那一片就没收，所以等它收了再往回移
     */
    await p.mouse.move(560, 130);
    await p
      .waitForFunction(() => !document.querySelector("#bench .bubble.on"), null, { timeout: 3000 })
      .catch(() => {});
    await p.waitForTimeout(80);
    await p.mouse.move(a, b);
    await p.waitForTimeout(80);
    await p.mouse.down();
    await p.mouse.up();
  },
  /** 选中东西时镜头会让一让，比画面之前先回到原来的机位 */
  back = (p, view = camera) => p.evaluate(([a, b]) => demo.lens.look(a, b, true), view),
  done = async (p) => {
    await p.mouse.move(640, 4);
    await p.waitForTimeout(250);
    await settle(p);
    await p.waitForTimeout(500);
    await hushed(p);
  };

await suite(
  { title: "摆件", together: 2 },
  async () => {
    const p = await open({ calm: true });
    await take(p, "stone");
    const before = await pixels(p);
    await put(p, -0.6, 0.4);
    await done(p);
    const one = await text(p),
      placed = await pixels(p);
    check("点一下放下一块石头", /^@/.test(one) && (await things(p)).length === 1, one);
    check("画面变了，脚下露出土", differ(before, placed) > 1500, differ(before, placed));
    check("放完就停下，不空转", await resting(p));
    await p.keyboard.press("Meta+z");
    await done(p);
    check(
      "撤销，草也长回来",
      (await text(p)) === "" && differ(before, await pixels(p)) < 200,
      differ(before, await pixels(p)),
    );
    await p.keyboard.press("Meta+Shift+z");
    await done(p);
    check("重做，又在原处", differ(placed, await pixels(p)) < 200, differ(placed, await pixels(p)));

    /* 拿起来挪 */
    await slot(p, "hand");
    const [a, b] = await spot(p, -0.6, 0.15, 0.4);
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.move(a + 160, b - 30, { steps: 14 });
    await p.mouse.up();
    await done(p);
    const moved = await text(p);
    check("拖着挪走", moved !== one && moved.split(";").length === 1, moved);
    /* 挪完它还选着，脚边亮着一圈，先放开再比 */
    await p.keyboard.press("Escape");
    await done(p);
    const live = await pixels(p);
    await p.evaluate(() => {
      const s = demo.doc.paint.strokes;
      demo.set("paint.strokes", "");
      window.S = s;
    });
    await done(p);
    await p.evaluate(() => demo.set("paint.strokes", S));
    await done(p);
    check("和整片重摆出来的一样", differ(live, await pixels(p)) < 250, differ(live, await pixels(p)));

    /* 选中、转、随机、删除 */
    await p.mouse.move(a + 160, b - 30);
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForTimeout(400);
    check(
      "点一下，旁边冒出按钮，参数卡翻开",
      await p.evaluate(
        () =>
          document.querySelector("#handle").classList.contains("on") &&
          document.body.dataset.book === "card" &&
          !document.body.classList.contains("folded"),
      ),
    );
    const yaw = (s) => +s.split("~")[1],
      seed = (s) => +s.split("~")[2];
    await p.keyboard.press("r");
    await p.waitForTimeout(900);
    check("按 R 转一点", yaw(await text(p)) !== yaw(moved));
    await p.click("#handle button:nth-child(2)");
    await p.waitForTimeout(300);
    check("随机换一个样子", seed(await text(p)) !== seed(moved));
    await p.keyboard.press("Delete");
    await back(p);
    await done(p);
    check("按 Delete 删除", (await text(p)) === "" && (await things(p)).length === 0);
    check("删除以后和原来一样", differ(before, await pixels(p)) < 200, differ(before, await pixels(p)));
  },
  async () => {
    const p = await open({ calm: true });
    await take(p, "stone");
    await put(p, 0.5, 0.3);
    await slot(p, "tree");
    await put(p, -0.9, -0.3);
    await done(p);
    check("能放两样", (await things(p)).length === 2, (await things(p)).join(" "));
    const all = await text(p),
      drawn = await pixels(p);
    await p.reload();
    await p.waitForTimeout(3000);
    await take(p, "hand");
    await done(p);
    check(
      "关掉再打开，都还在",
      (await text(p)) === all && differ(drawn, await pixels(p)) < 400,
      differ(drawn, await pixels(p)),
    );
    await slot(p, "hand");
    await put(p, 0.5, 0.2);
    await p.keyboard.press("Backspace");
    await done(p);
    check("选中，按退格删除", (await things(p)).length === 1);
    /* 橡皮擦得断路，擦不掉房子和树 */
    await p.evaluate(() =>
      demo.set("paint.strokes", demo.doc.paint.strokes + ";@flagstones~0~5~24 -160,60 80,0 80,0 80,0"),
    );
    await done(p);
    const stones = () => p.evaluate(() => demo.things.placed("flagstones~5")?.laid.puts.length ?? 0),
      whole = await stones();
    await p.evaluate(() => demo.enterMode("brush"));
    await p.waitForTimeout(900);
    await p.evaluate(([a, b]) => demo.lens.look(a, b, true), camera);
    await p.keyboard.press("9");
    for (const [ax, az] of [
      [-1.1, -0.25],
      [-0.4, 0.6],
    ]) {
      const [x, y] = await spot(p, ax, 0, az);
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + 60, y, { steps: 10 });
      await p.mouse.up();
      await done(p);
    }
    check("橡皮擦不掉树", (await things(p)).length === 2, `${await things(p)}`);
    const rest = await stones();
    check("橡皮能把路擦断", rest > 0 && rest < whole, [whole, rest].join());
    await p.keyboard.press("Escape");
    await p.waitForTimeout(500);
    /* 选中以后调大小 */
    await p.evaluate(() => {
      demo.enterMode("build");
      demo.set("paint.strokes", "@boulder~20~7~50 0,20");
    });
    await done(p);
    await slot(p, "hand");
    await put(p, 0, 0.2);
    await p.waitForTimeout(400);
    await p.click("#tabs [data-id=whole]");
    await p.waitForTimeout(300);
    const big = p.locator('#list .p:has(b:text-is("大小")) input[type=range]');
    await big.fill("1.7");
    await big.dispatchEvent("change");
    await done(p);
    const r = await p.evaluate(() => +demo.doc.paint.strokes.split(" ")[0].split("~")[3]);
    check("参数卡上能调大小", r > 60, r);
    await p.keyboard.press("Meta+z");
    await done(p);
    check("调大小能撤销", (await text(p)).includes("~50 "), await text(p));
    /* 转一转是转过去的，不是跳过去 */
    await p.evaluate(() => {
      const owner = demo.things.standing[0];
      window.turns = new Set();
      const look = () => {
        const e = demo.things.placed(owner)?.laid.puts[0].m.elements;
        if (e) turns.add(Math.atan2(e[8], e[10]).toFixed(2));
        if (turns.size < 60) requestAnimationFrame(look);
      };
      look();
    });
    await p.click("#handle .bar3 button:nth-of-type(1)");
    await p.waitForTimeout(900);
    const steps = await p.evaluate(() => turns.size);
    check("转一转有个转的过程", steps > 4, steps);
    check("转完记进撤销", (await text(p)).startsWith("@boulder~65~"), await text(p));
    /* 只调这一件 */
    await p.evaluate(() => demo.set("paint.strokes", "@boulder~0~7~50 -60,20;@boulder~0~8~50 90,20"));
    await done(p);
    await put(p, 0.9, 0.2);
    await p.waitForTimeout(400);
    await p.evaluate(() => demo.set("own.boulder~8|tall", 1.7));
    await done(p);
    const tops = await p.evaluate(() => ["boulder~7", "boulder~8"].map((id) => demo.things.topOf(id)));
    check("只调一件，同样的不动", tops[1] > tops[0] * 1.35, tops.map((v) => v.toFixed(2)).join());
    check("别的石头还是原样", (await p.evaluate(() => demo.doc.kit["boulder:tall"])) === 1);
    await p.evaluate(() => demo.set("own.boulder~8|tall", 1));
    check("调回原样就不单独记", !(await text(p)).includes("="), await text(p));
  },
  /* 球 */
  async () => {
    const p = await open({ bare: true, camera });
    await p.evaluate(() => {
      const d = structuredClone(demo.doc);
      d.paint.strokes = "@boulder~0~5~42 0,30";
      d.touch.glide = 0.8;
      demo.load(d);
    });
    await settle(p);
    await p.waitForTimeout(700);
    await roll(p, -1.3, 0.3, 2.2, 0);
    await p.waitForTimeout(120);
    let deep = 9;
    for (let i = 0; i < 30; i++) {
      const [x, , z] = await ballAt(p);
      deep = Math.min(deep, Math.hypot(x, z - 0.3));
      await p.waitForTimeout(50);
    }
    check("球撞上石头会被挡住", deep > 0.3, deep.toFixed(3));
  },
  /* 草坡 */
  async () => {
    const p = await open({ calm: true });
    await p.evaluate(() => {
      const d = structuredClone(demo.doc);
      d.area.size = "meadow";
      d.area.woods = 0.6;
      d.area.rocks = 0.5;
      demo.load(d);
    });
    await p.waitForTimeout(5200);
    const n = (await things(p)).length;
    check("草坡上长出树林和石头", n > 60, n);
    await p.evaluate(() => demo.set("area.woods", 0));
    await p.waitForTimeout(900);
    const m = (await things(p)).length;
    check("树林拉到 0，树就收走", m < n && m > 0, m);
    await p.evaluate(() => demo.set("area.size", "plot"));
    await p.waitForTimeout(2600);
    check("收回小块，外面的都没了", (await things(p)).length === 0);
  },
  /* 画成一圈，里面铺满：画、撤销、重做、转、放大、拿走 */
  async () => {
    const p = await open({ calm: true });
    await take(p, "path");
    await p.evaluate(() => {
      localStorage.removeItem("told");
      document.querySelector('#bench .bubble.on [data-id="brick-path"]')?.click();
    });
    await p.waitForTimeout(400);
    await p.evaluate(([a, b]) => demo.lens.look(a, b, true), camera);
    const before = await pixels(p),
      at = (i) => {
        const a = 0.4 + (i / 48) * 6.05;
        return spot(p, Math.cos(a) * 0.75 - 0.2, 0, Math.sin(a) * 0.62 + 0.1);
      },
      lot = () => p.evaluate(() => !!demo.things.list[0]?.laid.lot);
    await p.mouse.move(...(await at(0)));
    await p.waitForTimeout(60);
    await p.mouse.down();
    for (let i = 1; i <= 48; i++) {
      await p.mouse.move(...(await at(i)));
      await p.waitForTimeout(12);
    }
    await p.waitForTimeout(60);
    check("画着的时候还是一条带子", !(await lot()));
    await p.mouse.up();
    await p.waitForTimeout(80);
    check("松手就铺满", await lot());
    await done(p);
    check("铺完就停下，不空转", await resting(p));
    const drawn = await text(p),
      paved = await pixels(p);
    check("还是一笔", drawn.split(";").length === 1 && differ(before, paved) > 6000, differ(before, paved));
    await p.evaluate(() => {
      window.S = demo.doc.paint.strokes;
      demo.set("paint.strokes", "");
    });
    await done(p);
    await p.evaluate(() => demo.set("paint.strokes", S));
    await done(p);
    check("和整片重摆出来的一样", differ(paved, await pixels(p)) < 250, differ(paved, await pixels(p)));
    for (let i = 0; i < 3; i++) await p.keyboard.press("Meta+z");
    await done(p);
    check(
      "撤销，草都长回来",
      (await text(p)) === "" && differ(before, await pixels(p)) < 250,
      differ(before, await pixels(p)),
    );
    await p.keyboard.press("Meta+Shift+z");
    await done(p);
    check(
      "重做，又铺回来",
      (await lot()) && differ(paved, await pixels(p)) < 250,
      differ(paved, await pixels(p)),
    );
    await slot(p, "hand");
    await put(p, -0.2, 0.1);
    await p.waitForTimeout(500);
    const turn = p.locator("#handle .bar3 button").first(),
      kinds = () =>
        p.evaluate(() => {
          const q = demo.things.list[0];
          return q.laid.puts.map((u) => q.pieces[u.piece].key).join();
        }),
      was = await kinds();
    check("铺成一整片的也能转", await turn.isVisible());
    await turn.click();
    await done(p);
    check(
      "转了四十五度，里面还是那些砖",
      (await text(p)).includes("turn=45") && (await kinds()) === was,
      await text(p),
    );
    const wide = () => p.evaluate(() => demo.things.list[0].laid.lot.long),
      long = await wide();
    await p.click("#tabs [data-id=whole]");
    await p.waitForTimeout(300);
    const big = p.locator('#list .p:has(b:text-is("大小")) input[type=range]'),
      now = +(await big.inputValue());
    await big.fill(String(+Math.min(2.6, now * 1.3).toFixed(2)));
    await big.dispatchEvent("change");
    await done(p);
    check(
      "放大是整块放大",
      (await wide()) > long * 1.15,
      [long, await wide()].map((v) => v.toFixed(2)).join(),
    );
    await p.keyboard.press("Delete");
    await back(p);
    await done(p);
    check("删除以后和原来一样", differ(before, await pixels(p)) < 250, differ(before, await pixels(p)));
  },
  /* 水、边上、旁边的灌木 */
  /* 湖中间再画一圈石板：铺不下，说一声，不留下一笔看不见的 */
  async () => {
    const p = await open({ calm: true });
    await take(p, "path");
    await p.evaluate(() => {
      const at = Array.from({ length: 25 }, (_, i) =>
          [Math.cos(i * 0.262) * 110, Math.sin(i * 0.262) * 85].map(Math.round),
        ),
        rest = at.slice(1).map(([x, z], i) => [x - at[i][0], z - at[i][1]].join());
      demo.set("paint.strokes", "@stream~0~5~26 " + [at[0].join(), ...rest].join(" "));
    });
    await done(p);
    const before = await text(p);
    for (let i = 0; i <= 20; i++) {
      const a = i * 0.314,
        [x, y] = await spot(p, Math.cos(a) * 0.32, 0, Math.sin(a) * 0.26);
      await p.mouse.move(x, y);
      if (!i) await p.mouse.down();
      await p.waitForTimeout(16);
    }
    await p.mouse.up();
    await p.waitForTimeout(400);
    check("湖里铺不下，不留下看不见的一笔", (await text(p)) === before, (await text(p)).slice(-60));
    check("并且说一声", (await p.locator("#toast").innerText()).includes("不能铺在水里"));
  },
  /* 水塘上漂着睡莲：挪、转、拿走都一起；选中以后，托盘上那两个按钮也管它 */
  async () => {
    const p = await open({ calm: true }),
      where = async () => (await text(p)).split(";").map((t) => t.split(" ")[1].split(",").map(Number)),
      apart = async () => {
        const [a, b] = await where();
        return [b[0] - a[0], b[1] - a[1]].join();
      };
    await take(p, "hand");
    await p.evaluate(() => demo.set("paint.strokes", "@pond~0~5~60 -60,0;@lily~0~3~24 -48,6"));
    await done(p);
    const [a, b] = await spot(p, -0.95, 0, 0.1);
    await p.mouse.move(a, b);
    await p.waitForTimeout(80);
    await p.mouse.down();
    await p.mouse.move(a + 150, b, { steps: 12 });
    await p.mouse.up();
    await done(p);
    check("挪水塘，睡莲跟着", (await where())[0][0] > -30 && (await apart()) === "12,6", await text(p));
    const seed = async () => (await text(p)).split("~")[2];
    await p.locator("#handle button", { hasText: "旋转" }).click();
    await done(p);
    check("转水塘，睡莲跟着转", (await apart()) !== "12,6", await text(p));
    const was = await seed();
    await p.locator("#handle button", { hasText: "随机" }).click();
    await done(p);
    check("随机换一个样子", (await seed()) !== was, await text(p));
    await p.keyboard.press("Delete");
    await done(p);
    check("删除水塘，睡莲一起走", (await text(p)) === "", await text(p));
    await p.keyboard.press("Meta+z");
    await done(p);
    check("撤销一次，两样都回来", (await text(p)).split(";").length === 2, await text(p));
  },
  async () => {
    const p = await open({ calm: true });
    await take(p, "water");
    await p.evaluate(() => demo.set("paint.strokes", "@pond~0~5~60 -20,30"));
    await done(p);
    await slot(p, "hand");
    await put(p, -0.2, 0.3);
    await p.keyboard.press("Delete");
    await done(p);
    check("点水面就选中水塘", (await text(p)) === "", await text(p));
    await slot(p, "stone");
    await p.evaluate(() => demo.lens.look([0, 5, 7.5], [0, 0, 0], true));
    await p.waitForTimeout(300);
    await put(p, -2.95, 0.2);
    await done(p);
    const x = await p.evaluate(() => demo.doc.paint.strokes.split(" ")[1].split(",").map(Number));
    check("放到地块外面，会收回到地上", x[0] > -262 && x[0] < -150, x.join());
    await p.keyboard.press("Meta+z");
    await done(p);
    const bush = () => p.evaluate(() => demo.things.holds("wild-nook"));
    check("自带的灌木还在", await bush());
    await p.evaluate(() => demo.set("paint.strokes", "@cottage~0~5~86 40,-50"));
    await done(p);
    check("旁边放了房子，灌木让开", !(await bush()));
    await p.keyboard.press("Meta+z");
    await done(p);
    check("房子拿走，灌木长回来", await bush());
    await p.keyboard.press("Meta+Shift+z");
    await done(p);
    /* 选中以后撤销 */
    await slot(p, "hand");
    await put(p, 0.4, -0.2);
    await p.waitForTimeout(400);
    const bar = () => p.evaluate(() => document.querySelector("#handle").classList.contains("on"));
    check("点房子，旁边冒出按钮", await bar());
    const [low, over] = await p.evaluate(() => {
      const a = document.querySelector("#handle .bar3").getBoundingClientRect(),
        b = document.querySelector("#tools").getBoundingClientRect();
      return [a.top > 0, a.left < b.right && a.top < b.bottom];
    });
    check("按钮在画面里，不压在工具下面", low && !over);
    await p.keyboard.press("Meta+z");
    await p.waitForTimeout(500);
    check("撤销以后按钮跟着收", !(await bar()));
  },
  /* 草坡上自己长的 */
  async () => {
    const p = await open({ calm: true });
    await p.evaluate(() => {
      const d = structuredClone(demo.doc);
      d.area.size = "meadow";
      d.area.woods = 0;
      d.area.rocks = 1;
      demo.load(d);
    });
    await p.waitForTimeout(4600);
    await p.evaluate(() => {
      demo.enterMode("build");
      demo.things.force = 0;
    });
    await p.waitForTimeout(900);
    const at = await p.evaluate(() => {
      const one = demo.things.standing
        .filter((id) => id.startsWith("wild-rock"))
        .map((id) => ({ id, m: demo.things.placed(id).laid.puts[0].m.elements }))
        .sort((a, b) => Math.hypot(a.m[12], a.m[14]) - Math.hypot(b.m[12], b.m[14]))[0];
      const [x, z] = [one.m[12], one.m[14]],
        view = [
          [x + 1.2, 2.2, z + 2.6],
          [x, 0.3, z],
        ];
      demo.lens.look(...view, true);
      return { id: one.id, x, z, y: demo.land.height(x, z) + 0.12, view };
    });
    await p.waitForTimeout(500);
    await slot(p, "hand");
    const near = await things(p),
      before = await pixels(p),
      [a, b] = await spot(p, at.x, at.y, at.z);
    await p.mouse.move(a, b);
    await p.waitForTimeout(200);
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForTimeout(500);
    const mine = await p.evaluate(() => demo.chosen.main);
    check("点自己长的石头，换成了能调的摆件", !!mine && !(await things(p)).includes(at.id), mine);
    check(
      "旁边的一样都没走",
      (await things(p)).length === near.length,
      (await things(p)).length - near.length,
    );
    await p.keyboard.press("Escape");
    await back(p, at.view);
    await done(p);
    /* 位置落到一厘米的格子上，边上会差一两个像素 */
    check("样子没变", differ(before, await pixels(p)) < 2600, differ(before, await pixels(p)));
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForTimeout(200);
    await p.keyboard.press("Delete");
    await p.waitForTimeout(1200);
    check("能删除", (await things(p)).length === near.length - 1);
  },
  /* 参数卡上的“米”是真有多大：照大小总表和自己的倍数乘过 */
  async () => {
    const p = await open({ calm: true });
    await p.evaluate(() => {
      const d = structuredClone(demo.doc);
      d.paint.strokes = "@bench~0~5~41 0,0";
      demo.load(d);
    });
    await p.waitForTimeout(700);
    const mine = await p.evaluate(() => {
        const one = demo.things.standing.find((id) => id.startsWith("bench"));
        demo.enterMode("build");
        demo.select(one);
        demo.openCard();
        return one;
      }),
      card = () =>
        p.evaluate(() => {
          const row = [...document.querySelectorAll(".p")].find(
            (e) => e.offsetParent && e.querySelector("b")?.textContent === "长度",
          );
          return row && +row.querySelector("input[type=number]").value;
        });
    await p.waitForTimeout(500);
    const one = await card();
    check("参数卡上有长椅的长度", !!mine && one > 0, one);
    await p.evaluate(() => demo.set("item.size", 2));
    await p.waitForTimeout(700);
    check(
      "放大一倍，写的长度也大一倍",
      Math.abs((await card()) - one * 2) < 0.03,
      `${one} → ${await card()}`,
    );
  },
  /* 手机 */
  async () => {
    const p = await open({ width: 390, height: 800, hasTouch: true, calm: true });
    await take(p, "stone");
    await p.touchscreen.tap(190, 300);
    await done(p);
    check("手机上点一下也能放", (await things(p)).length === 1);
  },
  /* 手机：地和东西都在露出来的那块画面里 */
  async () => {
    const p = await open({ width: 390, height: 844, hasTouch: true, isMobile: true, calm: true }),
      hand = await fingers(p),
      /** 这几个点（或者一件东西的八个角）落在露出来的那块里，最多差几像素 */
      out = (what) =>
        p.evaluate((what) => {
          const { camera } = demo.stage,
            top = (q) => document.querySelector(q).getBoundingClientRect(),
            folded = document.body.classList.contains("folded"),
            low = top(folded ? "#bench" : "#book").top,
            b = typeof what === "string" ? demo.things.boxOf(what) : undefined,
            at = b
              ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
                  i & 1 ? b.max.x : b.min.x,
                  i & 2 ? b.max.y : b.min.y,
                  i & 4 ? b.max.z : b.min.z,
                ])
              : what;
          let worst = -999;
          for (const q of at) {
            const v = camera.position
                .clone()
                .set(...q)
                .project(camera),
              x = ((v.x + 1) / 2) * innerWidth,
              y = ((1 - v.y) / 2) * innerHeight;
            worst = Math.max(worst, -x, x - innerWidth, top("#tools").bottom - y, y - low);
          }
          return Math.round(worst);
        }, what);
    await p.locator(".start").tap();
    await p.waitForTimeout(1500);
    const ground = await out([
      [-2.5, 0, -1.6],
      [2.5, 0, -1.6],
      [-2.5, 0, 1.6],
      [2.5, 0, 1.6],
    ]);
    check("手机：进造景，整块地都露着", ground <= 0, ground);
    await drawer(p, "build");
    await p.waitForTimeout(700);
    await p.locator('.bubble.on [data-id="cottage"]').tap();
    await p.waitForTimeout(700);
    await hand.tap(...(await spot(p, -1.2, 0, -0.9)));
    await done(p);
    const [house] = await things(p);
    check("手机：点一下，放好一座房子", !!house, house);
    check("手机：整座房子都在画面里", (await out(house)) <= 0, await out(house));
    /* 手里还拿着东西，两指缩放、转，不会多放出来 */
    const eye = () => p.evaluate(() => demo.lens.view.flat().join()),
      from = await eye();
    await hand.two(
      [
        [150, 300],
        [90, 260],
      ],
      [
        [240, 380],
        [310, 420],
      ],
    );
    await done(p);
    check("手机：两指是挪镜头，不是放东西", (await things(p)).length === 1 && (await eye()) !== from);
    /* 细调：面板拉起来，正在调的这座还看得见；收起来镜头回到原处 */
    await drawer(p, "hand");
    await p.waitForTimeout(300);
    const [x, , z] = await p.evaluate(
      (id) => demo.things.boxOf(id).getCenter(demo.stage.camera.position.clone()).toArray(),
      house,
    );
    await hand.tap(...(await spot(p, x, 0.35, z)));
    await p.waitForTimeout(600);
    const wide = await eye();
    await p.locator("#handle button", { hasText: "调整" }).tap();
    await p.waitForTimeout(1400);
    check("手机：调整时，这座房子还整个露着", (await out(house)) <= 0, await out(house));
    await p.locator("#fold").tap();
    await p.waitForTimeout(1200);
    check("手机：调完收起来，镜头回到原处", (await eye()) === wide);
    /* 路：按住拖着画 */
    await drawer(p, "path");
    await p.waitForTimeout(600);
    await p.locator('.bubble.on [data-id="flagstones"]').tap();
    await p.waitForTimeout(700);
    await hand.drag(await spot(p, 0.2, 0, 1), await spot(p, 1.6, 0, 0.6), 18);
    await done(p);
    check("手机：按住拖着画一条路", /@flagstones\S* \S+ \S+ \S+/.test(await text(p)), await text(p));
  },
  /* 选中：拖了谁就选中谁；一长条的也有标记；点空地不选，拖着空地走还选着 */
  async () => {
    const p = await open({ calm: true });
    await take(p, "hand");
    await p.evaluate(() =>
      demo.set(
        "paint.strokes",
        "@boulder~0~5~50 -120,20;@boulder~0~6~50 60,20;@stream~0~31~26 -240,-80 200,0 280,10",
      ),
    );
    await done(p);
    await put(p, -1.2, 0.2);
    await p.waitForTimeout(300);
    const [a, b] = await spot(p, 0.6, 0.15, 0.2);
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.move(a + 60, b + 30, { steps: 8 });
    await p.mouse.up();
    await p.waitForTimeout(400);
    await p.keyboard.press("Delete");
    await done(p);
    const left = await text(p);
    check("拖了谁，就选中谁", left.includes("boulder~0~5~") && !left.includes("boulder~0~6~"), left);
    const marks = () =>
        p.evaluate(() => demo.stage.scene.children.filter((m) => m.renderOrder === 119 && m.visible).length),
      shown = () => p.evaluate(() => document.querySelector("#handle").classList.contains("on"));
    await put(p, 0.2, -0.75);
    await done(p);
    check("点溪水，沿着它亮一圈", (await shown()) && (await marks()) === 1, await marks());
    const [c, d] = await spot(p, -0.5, 0, 1.2);
    await p.mouse.move(c, d);
    await p.mouse.down();
    await p.mouse.move(c + 50, d - 20, { steps: 6 });
    await p.mouse.up();
    check("拖着空地走，还选着", await shown());
    await put(p, -0.5, 1.2);
    await done(p);
    check("点空地，不选了", !(await shown()) && (await marks()) === 0);
  },
);
