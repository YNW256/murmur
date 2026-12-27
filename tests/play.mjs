/** 摸得动、玩得动：吊床兜住球，蘑菇把球弹起来，布凹下去再回来，火让着手，轮子转几圈；碰完以后一个像素都不差 */
import { freeze } from "./clock.mjs";
import { ballAt, check, differ, fieldAt, leave, open, pixels, resting, settle, spot, suite } from "./kit.mjs";

const camera = [
    [0.5, 1.0, 2.2],
    [0, 0.35, 0],
  ],
  put = async (p, strokes, change = {}) => {
    await p.evaluate(
      ([strokes, change]) => {
        const d = structuredClone(demo.origin);
        d.paint.strokes = strokes;
        d.area.shrubs = 0;
        d.touch.mode = "live";
        d.scene.water = false;
        Object.assign(d.life, { smoke: 0, bugs: 0, fish: 0 });
        for (const [k, v] of Object.entries(change)) {
          const [a, b] = k.split(".");
          d[a][b] = v;
        }
        demo.load(d);
      },
      [strokes, change],
    );
    await settle(p);
    await p.waitForTimeout(1300);
  },
  /** 光标从世界里的一点划到另一点，走 ms 毫秒 */
  swipe = async (p, a, b, ms) => {
    const [x0, y0] = await spot(p, ...a),
      [x1, y1] = await spot(p, ...b),
      start = Date.now();
    await p.mouse.move(x0, y0);
    /* 机器忙的时候也至少走十二步，不然一步就跨过去了，什么都没碰到 */
    for (let i = 1; ; i++) {
      const t = Math.min(1, (Date.now() - start) / ms, i / 12);
      await p.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      if (t === 1) return;
      await p.waitForTimeout(8);
    }
  },
  /** 球从 (x, y, z) 松手 */
  let_ = (p, x, y, z, v = [0, 0, 0]) =>
    p.evaluate(
      ([x, y, z, v]) => {
        const t = demo.toy;
        t.lost = 0;
        t.held = t.cradled = false;
        t.free = true;
        t.p.set(x, y, z);
        t.last.set(x, z);
        t.v.set(...v);
        t.wake();
      },
      [x, y, z, v],
    ),
  /** 某一种零件的正中在哪，往左右各让开 far 米：光标从它身上横着划过去 */
  across = (p, kind, far, high = 0, front = 0) =>
    p.evaluate(
      ([kind, far, high, front]) => {
        const { mid } = [...demo.life.sway.units.values()]
            .filter((u) => u.kind === kind)
            .sort((a, b) => b.half.length() - a.half.length())[0],
          e = demo.stage.camera.matrixWorld.elements;
        /* front 是往镜头这边挪一点：正正地从转轴上划过去是拨不动的 */
        return [-far, far].map((k) => [
          mid.x + e[0] * k + e[8] * front,
          mid.y + high,
          mid.z + e[2] * k + e[10] * front,
        ]);
      },
      [kind, far, high, front],
    ),
  /** 从现在起记下最大的几个数：布凹多深，各种零件歪多少、转多少、压扁多少 */
  watch = (p) =>
    p.evaluate(() => {
      const m = (window.most = { cloth: 0, lean: 0, turn: 0, squash: 0, ball: -9, spark: 0, apart: 0 }),
        since = {},
        look = () => {
          if (window.most !== m) return;
          for (const s of demo.life.cloths.all)
            if (s.d) for (const v of s.d) m.cloth = Math.max(m.cloth, Math.abs(v) * s.size);
          for (const u of demo.life.sway.units.values()) {
            m.lean = Math.max(m.lean, Math.hypot(u.dx, u.dz));
            m.turn = Math.max(m.turn, Math.abs(u.turn));
            m.squash = Math.max(m.squash, u.q);
            if (!u.ridden) continue;
            /* 床荡到哪，和球荡到哪差多少弧度。刚接住的那一下不算 */
            const { p } = demo.toy,
              [sn, cs] = [Math.sin(u.yaw), Math.cos(u.yaw)],
              ball = Math.atan2((p.x - u.x) * sn + (p.z - u.z) * cs, u.y - p.y);
            since[u.i] ??= performance.now();
            if (performance.now() - since[u.i] > 300)
              m.apart = Math.max(m.apart, Math.abs(ball - u.dx * sn - u.dz * cs));
          }
          m.ball = Math.max(m.ball, demo.toy.p.y);
          requestAnimationFrame(look);
        };
      look();
    }),
  most = (p) => p.evaluate(() => window.most),
  /** 全静下来，最多等 s 秒 */
  quiet = async (p, s) => {
    for (const end = Date.now() + s * 1000; Date.now() < end;) if (await resting(p)) return true;
    return false;
  };

await suite(
  { title: "摸得动", together: 2 },
  /* 球 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@hammock~0~1~75 0,0", { "scene.ball": true });
    await p.evaluate(() => demo.set("scene.ball", false));
    await quiet(p, 8);
    const before = await pixels(p);
    await p.evaluate(() => demo.set("scene.ball", true));
    await p.waitForTimeout(1500);
    await watch(p);
    await let_(p, 0.05, 0.85, 0.02, [0.2, 0, 0.5]);
    const still = await quiet(p, 12),
      [x, y, z] = await ballAt(p),
      m = await most(p);
    check(
      "球落进吊床，停在里面，页面也停下来",
      still && Math.hypot(x, z) < 0.25 && y > 0.22 && (await p.evaluate(() => demo.toy.cradled)),
      `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`,
    );
    check("床往下坠，也荡起来", m.cloth > 0.05 && m.lean > 0.12, JSON.stringify(m));
    check("床一直垂在球底下，球不从床边冒出来", m.apart < 0.12, m.apart.toFixed(3));
    /* 推一下床，里头的球跟着荡 */
    const was = await ballAt(p);
    await swipe(p, [-0.5, 0.35, 0.1], [0.5, 0.35, 0.1], 180);
    await leave(p);
    await p.waitForTimeout(250);
    const now = await ballAt(p);
    check("推一下，球跟着床动", Math.hypot(...now.map((v, i) => v - was[i])) > 0.004);
    await p.evaluate(() => demo.set("scene.ball", false));
    await p.waitForTimeout(800);
    await quiet(p, 14);
    const off = differ(before, await pixels(p), 0);
    check("拿走球，吊床和原来一样", off === 0, off);

    await put(p, "@mushrooms~0~1~35 0,0", { "scene.ball": true });
    await p.waitForTimeout(1500);
    await watch(p);
    await let_(p, 0.02, 0.95, 0.02);
    let low = 9,
      high = 0;
    for (const end = Date.now() + 1100; Date.now() < end; await p.waitForTimeout(12)) {
      const h = (await ballAt(p))[1];
      if (low === 9 || (h < low && high === 0)) low = h;
      else if (h > low + 0.02) high = Math.max(high, h);
    }
    check(
      "球砸在蘑菇上弹起来一多半，伞盖压扁",
      high - low > (0.95 - low) * 0.45 && (await most(p)).squash > 0.12,
      `从 0.95 落到 ${low.toFixed(2)}，弹到 ${high.toFixed(2)}`,
    );

    await put(p, "@seesaw~0~1~60 0,0", { "scene.ball": true });
    await p.waitForTimeout(1500);
    await watch(p);
    await let_(p, -0.42, 0.9, 0);
    await p.waitForTimeout(1500);
    const tip = (await most(p)).turn;
    await quiet(p, 12);
    const back = await p.evaluate(
      () => [...demo.life.sway.units.values()].find((u) => u.kind === "tip").turn,
    );
    check("球压着跷跷板高的那头，那头沉下去；球走了再翘回来", tip > 0.5 && back === 0, tip.toFixed(2));

    await put(p, "@campfire~0~1~55 0,0", { "scene.ball": true });
    await p.waitForTimeout(1500);
    await watch(p);
    await let_(p, -0.8, 0.139, 0.55, [2.9, 0, -2]);
    let sparks = false;
    for (let i = 0; i < 20; i++) {
      await p.waitForTimeout(60);
      sparks ||= await p.evaluate(() => demo.stage.scene.getObjectByName("life-sparks").visible);
    }
    await quiet(p, 8);
    const far = Math.hypot(...(await ballAt(p)).filter((_, i) => i !== 1));
    check(
      "球从火上滚过：火一矮，溅起火星，球不留在火里",
      sparks && far > 0.4 && (await most(p)).squash > 0.2,
    );

    /* 停不在火上：从上面放下、慢慢滚上来、搁在石圈边上，都让火送下来 */
    for (const [how, at, v] of [
      ["正正放在火上", [0, 0.36, 0], [0, 0, 0]],
      ["放在石圈边上", [0.2, 0.36, 0.1], [0, 0, 0]],
      ["慢慢滚上来", [0, 0.139, 0.75], [0, 0, -1.5]],
      ["快一点滚上来", [0, 0.139, 0.95], [0, 0, -2.2]],
    ]) {
      const go = await p.evaluate(
        ([at, v]) =>
          new Promise((done) => {
            const t = demo.toy,
              start = performance.now();
            Object.assign(t, { lost: 0, held: false, cradled: false, free: true });
            t.p.set(...at);
            t.last.set(at[0], at[2]);
            t.v.set(...v);
            t.wake();
            let [fast, high, turns, was, sparks] = [0, 0, 0, undefined, false];
            const look = () => {
              const { x, z } = t.v,
                now = Math.hypot(x, z),
                ms = performance.now() - start;
              /* 开头那一下是它自己带来的快，不算 */
              if (ms > 700) fast = Math.max(fast, now);
              if (ms > 250) high = Math.max(high, t.p.y);
              if (was && now > 0.04 && was[0] * x + was[1] * z < 0) turns++;
              if (now > 0.04) was = [x, z];
              sparks ||= demo.stage.scene.getObjectByName("life-sparks").visible;
              if ((!t.free && ms > 300) || ms > 7000)
                return done({ far: Math.hypot(t.p.x, t.p.z), fast, high, turns, sparks, still: !t.free });
              requestAnimationFrame(look);
            };
            look();
          }),
        [at, v],
      );
      check(
        `球${how}：滚到石圈外面停下，不飞、不抖，溅几点火星`,
        go.still && go.far > 0.42 && go.fast < 1.3 && go.high < 0.4 && go.turns < 2 && go.sparks,
        JSON.stringify(go),
      );
    }
  },
  /* 手 */
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@tent~-60~1~75 0,0", { "scene.ball": false });
    await quiet(p, 8);
    const before = await pixels(p),
      path = [
        [-0.25, 0.35, 0.3],
        [0.35, 0.4, 0.3],
      ];
    check("没人碰，不空转", await resting(p));
    await watch(p);
    await swipe(p, ...path, 1600);
    await leave(p);
    const soft = (await most(p)).cloth;
    check("轻轻划过帐篷，轻轻地凹一点", soft > 0.004 && soft < 0.05, soft.toFixed(3));
    const calm1 = await quiet(p, 6);
    check("手走了，弹回来，一个像素都不差", calm1 && differ(before, await pixels(p), 0) === 0);
    await watch(p);
    await swipe(p, ...path, 160);
    const hard = (await most(p)).cloth;
    for (let i = 0; i < 8; i++) await swipe(p, ...(i % 2 ? path : [path[1], path[0]]), 130);
    const wild = (await most(p)).cloth;
    await leave(p);
    check(
      "快划凹得深；来回划也不会越来越疯",
      hard > soft * 1.5 && wild < 0.2,
      `${soft.toFixed(3)} ${hard.toFixed(3)} ${wild.toFixed(3)}`,
    );
    /* 手停在布上：一直压着浅浅一点，页面照样停 */
    await swipe(p, path[0], [0.05, 0.38, 0.3], 400);
    check("手停在布上不空转", await quiet(p, 5));
    await leave(p);
    await quiet(p, 6);

    /* 点一下也算碰它 */
    await watch(p);
    await p.mouse.click(...(await spot(p, 0.05, 0.38, 0.3)));
    await p.waitForTimeout(300);
    check("点一下帐篷，布一凹一弹", (await most(p)).cloth > 0.012, (await most(p)).cloth.toFixed(3));
    await leave(p);
    await quiet(p, 6);

    /* 两个开关：正在摆东西；界面自己关 */
    const none = async (name, on, off) => {
      await p.evaluate(on);
      await p.waitForTimeout(300);
      await watch(p);
      await swipe(p, ...path, 200);
      const m = await most(p);
      check(name, m.cloth === 0, m.cloth.toFixed(3));
      await leave(p);
      await p.evaluate(off);
      await p.waitForTimeout(300);
    };
    await none("正在摆东西，手不碰布", "demo.toy.sleep(true)", "demo.toy.sleep(false)");
    await none("界面能单独关掉", "demo.life.handsOff = true", "demo.life.handsOff = false");

    for (const [name, strokes, a, b, key, least] of [
      ["蘑菇一碰就颤", "@mushrooms~0~1~60 0,0", "cap", [0.4], "lean", 0.06],
      ["火苗让着手", "@campfire~0~1~75 0,0", "flame", [0.4], "lean", 0.2],
      ["车轮一划就转", "@bicycle~0~1~75 0,0", "wheel", [0.2, 0.17], "turn", 1],
      ["风向标一拨就转", "@weathervane~0~1~35 0,0", "vane", [0.25, 0, 0.06], "turn", 0.4],
      ["唱片一拨就转", "@gramophone~0~1~60 0,0", "disc", [0.16, 0, 0.07], "turn", 0.3],
      ["气球飘开一点", "@balloon~0~1~60 0,0", "float", [0.5, 0.2], "lean", 0.02],
      ["晾着的衣服荡起来", "@clothesline~0~1~75 0,0", [-0.5, 0.65, 0], [0.5, 0.65, 0], "cloth", 0.03],
      ["伞面起波", "@parasol~0~1~75 0,0", [-0.6, 0.72, 0.2], [0.4, 0.75, 0.2], "cloth", 0.01],
      ["棚布起波", "@market-stall~0~1~60 0,0", [-0.5, 0.75, 0.3], [0.5, 0.75, 0.3], "cloth", 0.01],
      ["幕布起波", "@little-stage~0~1~60 0,0", [-0.4, 0.45, -0.1], [0.4, 0.5, -0.1], "cloth", 0.01],
      ["野餐布拱起一道褶", "@picnic~0~1~65 0,0", [-0.4, 0.03, 0.15], [0.4, 0.03, 0.15], "cloth", 0.004],
    ]) {
      await put(p, strokes, { "scene.ball": false });
      await quiet(p, 6);
      const was = await pixels(p);
      await watch(p);
      await swipe(p, ...(typeof a === "string" ? await across(p, a, ...b) : [a, b]), 220);
      await p.waitForTimeout(250);
      const m = (await most(p))[key];
      await leave(p);
      const rest = await quiet(p, 16),
        off = differ(was, await pixels(p), 0);
      check(`${name}；停下来和原来一样`, m > least && rest && off === 0, `${m.toFixed(3)} ${rest} ${off}`);
    }
  },
  /* 风、雪、很多样一起 */
  async () => {
    const p = await open({
        bare: true,
        camera: [
          [0, 5, 9],
          [0, 0.3, 0],
        ],
      }),
      many = Array.from({ length: 24 }, (_, i) => {
        const [x, z] = [((i % 6) - 2.5) * 78, (Math.floor(i / 6) - 1.5) * 78];
        return `@${["tent", "clothesline", "parasol", "campfire"][i % 4]}~${i * 40}~${i + 1}~45 ${x},${z}`;
      }).join(";"),
      belly = () => p.evaluate(() => Math.max(...demo.life.cloths.all.map((s) => Math.abs(s.belly))));
    await put(p, many, { "scene.wind": true, "scene.ball": false });
    await p.waitForTimeout(2500);
    check("有风，布鼓起来", (await belly()) > 0.003, (await belly()).toFixed(3));
    const ms = await p.evaluate(async () => {
      const L = demo.life,
        tick = L.tick.bind(L);
      let sum = 0,
        n = 0;
      L.tick = (dt) => {
        const t = performance.now(),
          r = tick(dt);
        sum += performance.now() - t;
        n++;
        return r;
      };
      /* 挂在 movers 里的是箭头函数，会来问 this.tick，换得上 */
      await new Promise((r) => setTimeout(r, 1500));
      delete L.tick;
      return n ? sum / n : -1;
    });
    check("二十四样一起让风吹，主线程一帧不到一毫秒半", ms > 0 && ms < 1.5, ms.toFixed(2));
    await p.evaluate(() => demo.set("look.snow", 0.9));
    await p.waitForTimeout(4500);
    check("压着雪的布不鼓", (await belly()) < 0.001, (await belly()).toFixed(4));
  },
  /* 树干有树干的样子，叶子有叶子的样子；麦子硬，可是摸得动 */
  async () => {
    const p = await open({
        calm: true,
        bare: true,
        camera: [
          [0.5, 1.5, 3.4],
          [0, 0.7, 0],
        ],
      }),
      tree = () =>
        p.evaluate(() => {
          const u = [...demo.life.sway.units.values()].find((u) => u.habit.wood);
          return { trunk: Math.hypot(u.tx, u.tz), crown: Math.hypot(u.dx, u.dz), shiver: u.shiver };
        });
    await put(p, "@round-tree~0~1~80 0,0", { "scene.ball": false, "life.fall": 0 });
    await quiet(p, 12);
    const was = await pixels(p);
    await swipe(p, [-0.8, 1.1, 0.3], [0.8, 1.1, 0.3], 260);
    let [trunk, crown, last] = [0, 0, ""];
    const end = Date.now() + 6000,
      stop = { trunk: 0, crown: 0, leaf: 0 };
    for (let now = Date.now(); now < end; now = Date.now()) {
      const t = await tree();
      trunk = Math.max(trunk, t.trunk);
      crown = Math.max(crown, t.crown);
      if (t.trunk > 0.002) stop.trunk = now;
      if (t.crown > 0.004) stop.crown = now;
      if (t.shiver > 0) stop.leaf = now;
      last = JSON.stringify(t);
      await p.waitForTimeout(20);
    }
    check(
      "树干只微微一弹（三度以内），树冠歪得多得多",
      trunk > 0.001 && trunk < 0.055 && crown > trunk * 2,
      `${trunk.toFixed(4)} ${crown.toFixed(4)} ${last}`,
    );
    await leave(p);
    const rest = await quiet(p, 14),
      off = differ(was, await pixels(p), 0);
    check("停稳以后和没碰过一样", rest && off === 0, `${rest} ${off}`);

    await put(p, "@wheat-field~0~2~70~vary=0 -80,0 60,0 60,0 40,0", { "scene.ball": false });
    await quiet(p, 6);
    check("麦田不一丛丛地记，不占主线程", await p.evaluate(() => !demo.life.sway.units.size));
    const grain = await pixels(p);
    await p.evaluate(() => {
      const f = demo.toy.tall;
      window.ears = [];
      demo.toy.tall = (r) => {
        const q = f(r);
        if (q) window.ears.push([q.x, q.z]);
        return q;
      };
    });
    await swipe(p, [-0.7, 0.45, 0.1], [0.7, 0.45, 0.1], 400);
    const ears = await p.evaluate(() => window.ears),
      [ex, ez] = ears.at(-1) ?? [9, 9];
    check("光标点在穗上，手就在穗那里，麦子倒下去", ears.length > 4 && (await fieldAt(p, ex, ez)) > 0.3);
    await leave(p);
    await quiet(p, 8);
    check("麦子立直以后和没碰过一样", differ(grain, await pixels(p), 0) === 0);
    check("草是平常高时，手感和从前一样", await p.evaluate(() => demo.uniforms.uTouchTall.value === 1));
  },
  /* 梢头是荡过去、荡回来的，不会一帧跳回去。钟接过来一帧一帧推，和电脑忙不忙无关 */
  async () => {
    const p = await open({
      calm: true,
      bare: true,
      camera: [
        [0.5, 1.5, 3.4],
        [0, 0.5, 0],
      ],
    });
    await put(p, "@wheat-field~0~2~70~vary=0 -80,0 60,0 60,0 40,0", { "scene.ball": false });
    await quiet(p, 6);
    const [from, to] = [await spot(p, -0.7, 0.45, 0.1), await spot(p, 0.7, 0.45, 0.1)];
    await freeze(p);
    const tips = await p.evaluate(
      async ([from, to]) => {
        const { touch, stage } = demo,
          buf = new Float32Array(4),
          tip = (x, z) => {
            const { a } = touch.stalks,
              at = (v, mid, wide, many) => Math.floor(((v - mid) / wide + 0.5) * many);
            if (!touch.on) return 0;
            stage.renderer.readRenderTargetPixels(
              a,
              at(x, touch.at.x, touch.size.x, a.width),
              at(z, touch.at.y, touch.size.y, a.height),
              1,
              1,
              buf,
            );
            /* 麦穗最沉，整个照着梢头那两格走，见 touch/stalks.ts */
            return buf[2];
          },
          move = (type, x, y) => {
            const e = new PointerEvent(type, { clientX: x, clientY: y, pointerType: "mouse", bubbles: true });
            Object.defineProperty(e, "timeStamp", { value: performance.now() });
            stage.canvas.dispatchEvent(e);
          },
          /* 光标点在穗上，手落在那一株的根上，说不准多远：前后几排都量，挑动得最多的那一排 */
          DEEP = [0, 0.15, 0.3, 0.45],
          out = [];
        for (let i = 0; i < 260; i++) {
          const t = i / 30;
          if (t <= 1) move("pointermove", ...from.map((v, k) => v + (to[k] - v) * t));
          else if (i === 31) move("pointerleave", 0, 0);
          await tick.step();
          out.push([-0.35, 0, 0.35].map((x) => DEEP.map((z) => tip(x, z))));
        }
        const best = [0, 1, 2].map((k) => {
          const far = DEEP.map((_, j) => Math.max(...out.map((q) => Math.abs(q[k][j]))));
          return far.indexOf(Math.max(...far));
        });
        return out.map((q) => q.map((l, k) => l[best[k]]));
      },
      [from, to],
    );
    const mid = tips.map((q) => q[1]),
      top = Math.max(...mid.map(Math.abs)),
      leap = Math.max(...mid.map((v, i) => (i ? Math.abs(v - mid[i - 1]) : 0))),
      peak = (k) => tips.reduce((m, q, i) => (Math.abs(q[k]) > Math.abs(tips[m][k]) ? i : m), 0),
      /* 每次过零以后荡得多远 */
      swings = [];
    for (const v of mid) {
      if (!swings.length || v * swings.at(-1) < 0) swings.push(v);
      else if (Math.abs(v) > Math.abs(swings.at(-1))) swings[swings.length - 1] = v;
    }
    const far = swings.map(Math.abs).filter((v) => v > top * 0.03),
      big = far.indexOf(Math.max(...far)),
      end = mid.findLastIndex((v) => Math.abs(v) > top * 0.03);
    check(
      "麦穗荡得连着：一帧最多走全程的四分之一",
      top > 0.15 && leap < top * 0.25,
      `${top.toFixed(2)} ${leap.toFixed(3)}`,
    );
    check(
      "松手以后来回荡两三下，一次比一次小",
      far.length - big >= 3 && far.length - big <= 6 && far.slice(big).every((v, i, l) => !i || v < l[i - 1]),
      far.map((v) => v.toFixed(2)).join(" "),
    );
    check("一两秒停稳", end > 80 && end < 150, `${(end / 60).toFixed(2)} 秒`);
    check(
      "手先到的先倒：一道波往前传",
      peak(0) + 4 < peak(1) && peak(1) + 4 < peak(2),
      [0, 1, 2].map(peak).join(" "),
    );
  },
);
