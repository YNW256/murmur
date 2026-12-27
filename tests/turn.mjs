/** 变的那一下：昼夜交界、灯（和灯照出来的颜色）、换景、铺开收回，中间都不许有一帧突然跳；半路上又来一次改动，停稳以后也不许走样 */
import { check, drawer, open, spot, suite } from "./kit.mjs";
import { freeze, jump } from "./clock.mjs";

const scene = (name) => `demo.load(demo.scenes.find((s) => s.name === "${name}").doc)`,
  hour = (h, done = true) => `demo.set("day.time", ${h}, ${done})`,
  small = { width: 720, height: 460, bare: true },
  /** 站到一处小景里，镜头摆好，停稳 */
  stand = (p, name, then = "0") =>
    p.evaluate(
      async ([load, name, then]) => {
        (0, eval)(load);
        demo.pose(...demo.scenes.find((s) => s.name === name).look, true);
        await tick.settle();
        (0, eval)(then);
        await tick.settle();
      },
      [scene(name), name, then],
    ),
  film = async (p, acts, frames) => {
    const d = await p.evaluate(([acts, frames]) => tick.film(acts, frames), [acts, frames]);
    await p.evaluate(() => tick.settle());
    return jump(d);
  },
  say = ({ frame, over, of }) => `第 ${frame} 帧变了 ${of.toFixed(1)} 级，比前后多 ${over.toFixed(1)}`;

const dayAndNight = async () => {
  const p = await open(small);
  await freeze(p);
  for (const name of ["花藤拱门", "山坡上的风车"]) {
    await stand(p, name, hour(12));
    for (const [what, acts, frames] of [
      ["正午点到夜里", [[2, hour(22)]], 150],
      ["夜里点到清晨", [[2, hour(6.3)]], 150],
    ]) {
      const j = await film(p, acts, frames);
      check(`${name}：${what}，没有一帧突然跳`, j.over < 5, say(j));
    }
    await p.evaluate((f) => ((0, eval)(f), tick.settle()), hour(18.3));
    const drag = Array.from({ length: 70 }, (_, i) => [2 + i, hour(18.3 + (i / 69) * 1.3, false)]),
      j = await film(p, drag, 120);
    check(`${name}：把太阳拖过天黑，没有一帧突然跳`, j.over < 2.5, say(j));
  }
  /* 只有换班前后那一段才动过光，停下来以后照着的那一个总是全亮的。日落以后月光要一个钟头才亮足 */
  for (const h of [6.3, 12, 17.6, 20.2, 22]) {
    const up = await p.evaluate(async (f) => {
      (0, eval)(f);
      await tick.settle();
      return demo.uniforms.uSunUp.value;
    }, hour(h));
    check(`停在 ${h} 点，太阳或月亮是全亮的`, up === 1, up);
  }
  /* 默认光是调好的那一张，不管几点：后来加的几样光都得是 0；按时辰走才有 */
  for (const [h, on] of [
    [12, false],
    [18.2, false],
    [17.6, true],
    [21, true],
  ]) {
    const [ink, root, lamps] = await p.evaluate(
      async (f) => {
        (0, eval)(f);
        await tick.settle();
        const u = demo.uniforms;
        return [
          u.uShadeInk.value.w,
          u.uRoots.value,
          u.uLampOut.value.filter((v) => Math.abs(v.length() - 1) < 1e-3).length,
        ];
      },
      scene("林边小屋").replace(").doc)", ").doc);") + `demo.set("day.plain", ${!on});` + hour(h),
    );
    check(
      h > 20
        ? "夜里：暗部染色在，草根一点不压暗"
        : `${h} 点${on ? "" : "开着默认光"}，暗部染色和草根阴影${on ? "都在" : "都是 0"}`,
      on ? ink > 0.2 && (h > 20 ? !root : root > 0.2) : !ink && !root,
      [ink, root].map((v) => v.toFixed(2)).join(" "),
    );
    if (h === 21) check("窗户的灯知道自己朝哪，只往外照", lamps > 0, lamps + " 扇");
  }
  await p.close();
};

const lamps = async () => {
  const p = await open(small);
  await freeze(p);
  for (const [a, b] of [
    ["夜里的灯", "林间营地"],
    ["林间营地", "夜里的灯"],
  ]) {
    await stand(p, a);
    const j = await film(p, [[2, scene(b)]], 130);
    check(`夜里从${a}换到${b}，光跟着灯一起走`, j.over < 3, say(j));
  }
  await p.close();

  /* 真的点下去：光跟着灯落地再亮，不先闪一下；拿走也是慢慢灭 */
  const q = await open({ width: 1200, height: 760 });
  await q.evaluate(() => demo.set("day.time", 21));
  await q.waitForTimeout(2600);
  await q.keyboard.press("v");
  await q.waitForTimeout(1300);
  await drawer(q, "lamp");
  await q.waitForTimeout(500);
  await q.click('#bench .bubble.on button[data-id="stone-lantern"]');
  await q.waitForTimeout(500);
  const [x, y] = await spot(q, -0.4, 0, 0);
  await q.mouse.move(x - 30, y);
  await q.mouse.move(x, y, { steps: 5 });
  await q.waitForTimeout(700);
  await freeze(q);
  await q.evaluate(async () => (await tick.pass(300), tick.mark()));
  await q.mouse.down();
  await q.mouse.up();
  const lit = await film(q, [], 60);
  check("夜里放一盏灯，光不先闪一下", lit.over < 0.6, say(lit));
  await q.evaluate(() => tick.mark());
  await q.keyboard.press("Meta+z");
  const out = await film(q, [], 60);
  check("撤销，光跟着灯一起灭", out.over < 0.6, say(out));
  await q.close();
};

/* 夜里从灯往外走：暖黄、带金的绿、青绿，中间不许经过灰。灰就是红绿蓝一样多，鲜艳是零 */
const glow = async () => {
  const p = await open(small);
  await freeze(p);
  for (const [name, strokes] of [
    ["篝火", "@campfire~0~3~60 0,0"],
    ["花环路灯", "@street-lamp~0~3~60 0,0"],
    ["石灯笼", "@stone-lantern~0~3~40 0,0"],
    ["一排灯串", "@string-lights~0~3~40 -150,30 150,30"],
  ]) {
    const seen = await p.evaluate(async (strokes) => {
      const d = structuredClone(demo.origin);
      d.paint.strokes = strokes;
      Object.assign(d.scene, { ball: false, wind: false });
      d.plants.flowers = false;
      d.area.shrubs = 0;
      Object.assign(d.day, { time: 22, flies: 0 });
      demo.load(d);
      demo.pose([2.2, 2.6, 4.6], [0, 0, 0], true);
      await tick.settle();
      const { stage } = demo,
        { camera, canvas } = stage,
        c = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d", { willReadFrequently: true });
      await tick.step(() => {
        stage.render();
        c.drawImage(canvas, 0, 0);
      });
      return Array.from({ length: 14 }, (_, i) => {
        const v = camera.position.clone().set(-0.1 * i, 0.14, 0.75 + 0.07 * i),
          R = 8;
        v.project(camera);
        const px = c.getImageData(
            ((v.x + 1) / 2) * canvas.width - R,
            ((1 - v.y) / 2) * canvas.height - R,
            R * 2,
            R * 2,
          ).data,
          sum = [0, 1, 2].map((k) => px.reduce((s, x, n) => (n % 4 === k ? s + x : s), 0));
        return (Math.max(...sum) - Math.min(...sum)) / Math.max(...sum);
      });
    }, strokes);
    check(
      `夜里的${name}，从灯往外的草没有一处发灰`,
      Math.min(...seen) > 0.28,
      seen.map((s) => s.toFixed(2)).join(" "),
    );
  }
  await p.close();
};

/* 换墙、换屋顶、换门：旧的一块块收，新的一块块砌，中间没有一帧整面闪一下 */
const coats = async () => {
  const p = await open(small);
  await freeze(p);
  await p.evaluate(async () => {
    const d = structuredClone(demo.origin);
    Object.assign(d.scene, { ball: false, wind: false, cloud: false });
    Object.assign(d.life, { smoke: 0, bugs: 0, fish: 0, fall: 0 });
    d.paint.strokes = demo.scenes
      .find((s) => s.name === "林边小屋")
      .doc.paint.strokes.split(";")
      .filter((t) => t.startsWith("@"))
      .slice(0, 1)
      .join(";")
      .replace(/^@[^~]+/, "@cottage");
    demo.load(d);
    await tick.settle();
    /* 站到房子跟前，一块砖的动静也看得出来 */
    const { x, z, rx } = demo.things.list[0].laid.feet[0],
      k = rx / 0.77;
    demo.lens.look([x - 1.3 * k, 1.3 * k, z + 2.6 * k], [x, 0.55 * k, z], true);
    await tick.settle();
  });
  for (const [what, act] of [
    ["灰泥换成砖", `demo.set("kit.cottage:skin", "brick", true)`],
    ["砖换成圆木", `demo.set("kit.cottage:skin", "log", true)`],
    ["陶瓦换成石片", `demo.set("kit.cottage:cover", "slate", true)`],
    ["石片换成草皮", `demo.set("kit.cottage:cover", "turf", true)`],
    ["拱门换成圆门", `demo.set("kit.cottage:door-kind", "round", true)`],
  ]) {
    const j = await film(p, [[2, act]], 110);
    check(`${what}，没有一帧突然跳`, j.over < 2, say(j));
  }
  await p.close();
};

/* 每一条：从哪开始，然后一件接一件地做，中间隔 gap 毫秒 */
const wide = (on) => `P((d) => (d.area.size = "${on ? "meadow" : "plot"}"))`,
  put = (path, v) => `P((d) => (d.${path} = ${JSON.stringify(v)}))`,
  less = `P((d) => (d.paint.strokes = d.paint.strokes.split(";").slice(0, -1).join(";")))`,
  MIDWAY = {
    "收草坡，再吹风": ["demo.load(WIDE)", wide(false), put("scene.wind", true)],
    "收草坡，再铺开": ["demo.load(WIDE)", wide(false), wide(true)],
    "铺草坡，再收回": ["demo.load(BASE)", wide(true), wide(false)],
    "收草坡，连着撤销三样": ["demo.load(WIDE)", wide(false), less, less, less],
    "换小景，再收草坡": [scene("黄昏的院子"), scene("山坡上的风车"), wide(false)],
    "换小景，再换小景": [scene("林边小屋"), scene("湖边的小船"), scene("林间营地")],
    "入秋，再下雪": [scene("林边小屋"), put("look.autumn", 0.8), put("look.snow", 0.8)],
  };
const midway = async (cases) => {
  const p = await open({ ...small, width: 800, height: 540 });
  await freeze(p);
  await p.evaluate(() => {
    /* 只留不会自己动的 */
    const load = demo.load,
      quiet = (d) => {
        const q = structuredClone(d);
        Object.assign(q.life, { smoke: 0, bugs: 0, fish: 0, fall: 0 });
        Object.assign(q.scene, { ball: false });
        q.day.flies = 0;
        return q;
      };
    demo.load = (d) => load(quiet(d));
    window.P = (f) => {
      const d = structuredClone(demo.doc);
      f(d);
      demo.load(d);
    };
    const base = structuredClone(demo.origin);
    Object.assign(base.scene, { wind: false, shade: false, cloud: false });
    base.paint.strokes = demo.scenes
      .find((s) => s.name === "林边小屋")
      .doc.paint.strokes.split(";")
      .filter((t) => t[0] === "@")
      .slice(0, 6)
      .join(";");
    window.BASE = base;
    window.WIDE = structuredClone(base);
    WIDE.area.size = "meadow";
  });
  for (const [name, acts] of cases) {
    const bad = await p.evaluate(
      async ([[first, ...rest], gaps]) => {
        const go = (f) => (0, eval)(f),
          fresh = async () => (demo.load(demo.origin), await tick.settle());
        /* 先知道最后该是什么样：从原来的样子一步换过去 */
        await fresh();
        go(first);
        for (const f of rest) go(f);
        const end = structuredClone(demo.doc);
        await fresh();
        demo.load(end);
        const right = await tick.portrait(),
          bad = [];
        for (const gap of gaps) {
          go(first);
          await tick.settle();
          for (const [i, f] of rest.entries()) {
            if (i) await tick.pass(gap);
            go(f);
          }
          const is = await tick.portrait(),
            n = is.ok ? tick.unlike(right.px, is.px) : Infinity;
          /* 叠在同一个面上的两块，先画谁跟来路有关，会差一百来个零星的点；边裂开、少一层是几万个 */
          if (n > 200) bad.push(`隔 ${gap} 毫秒差 ${n} 个像素`);
        }
        return bad;
      },
      [acts, [60, 250, 480, 900]],
    );
    check(`${name}，停稳后和直接换过去一样`, !bad.length, bad.join("，"));
  }
  await p.close();
};

const rest = async () => {
  const p = await open(small);
  await freeze(p);
  /* 整个换景：雪一两秒里收干净；自己拉滑块关掉，还是让它慢慢落完 */
  const lasts = (f) =>
    p.evaluate(async (f) => {
      (0, eval)(f);
      /* 从开场算起：备多久看东西多不多，备着的时候雪照旧下 */
      while (demo.pending.on) await tick.step();
      const seen = () => demo.stage.scene.children.some((o) => o.name === "weather-snow" && o.visible);
      let last = 0;
      for (let i = 0; i < 900; i++) {
        await tick.step();
        if (seen()) last = (i + 1) / 60;
      }
      return last;
    }, f);
  const snowing = () =>
    p.evaluate(async (f) => {
      (0, eval)(f);
      await tick.settle();
      await tick.pass(4000);
    }, scene("平安夜"));
  await snowing();
  const away = await lasts(scene("林边小屋"));
  check("从雪景换走，雪跟着换景一起收，三秒里就不下了", away < 3.2, away.toFixed(1) + " 秒");
  await snowing();
  const slow = await lasts(`demo.set("weather.snow", 0)`);
  check("自己把雪关掉，半空里的慢慢落完", slow > 6, slow.toFixed(1) + " 秒");

  /* 换到湖边：水漫过来以前，原来那一小块的四边已经沉下去了 */
  await stand(p, "林边小屋");
  const rim = await p.evaluate(async (f) => {
    (0, eval)(f);
    /* 从开场算起，备着的时候本来就该露着 */
    while (demo.pending.on) await tick.step();
    const soil = () => {
      let high = -9;
      demo.stage.scene.traverseVisible((o) => {
        if (o.material?.name === "soil")
          high = Math.max(high, o.getWorldPosition(demo.stage.sun.position.clone()).y);
      });
      return high;
    };
    let last = 0;
    for (let i = 0; i < 150; i++) {
      await tick.step();
      if (soil() > -0.3) last = (i + 1) / 60;
    }
    return last;
  }, scene("湖边的小船"));
  check("换到湖边，湖里不露出小块的泥边", rim < 0.7, rim.toFixed(2) + " 秒以后就没有了");
  await p.close();
};

/* 换景是一出戏：备好之前台上一样都不动；开场以后光、钟点、天气、镜头、旧东西一起起，新东西长齐的时候它们也正好到 */
const together = async () => {
  const p = await open({ ...small, varied: true });
  await freeze(p);
  for (const [a, b] of [
    ["林边小屋", "秋夜听雨"],
    ["夜里的灯", "湖边的小船"],
    ["平安夜", "山丘上的城堡"],
  ]) {
    await stand(p, a, `demo.set("scene.ball", false)`);
    const { waited, still, from, to } = await p.evaluate(async (b) => {
      const { now, stage, weather, uniforms: u, things, pending } = demo,
        s = demo.scenes.find((q) => q.name === b),
        old = new Set(things.standing),
        /** 旧的还剩几成、新的长了几成：每一块照它自己什么时候起、什么时候收来算 */
        size = (fresh) => {
          const t = performance.now();
          let sum = 0;
          for (const { id, bits } of things.bodies.values())
            for (const q of bits)
              if (old.has(id) !== fresh) sum += t > q.gone ? 0 : Math.min(1, Math.max(0, (t - q.born) / 620));
          return [sum];
        },
        look = () => ({
          钟点: [Math.cos((now.hour / 12) * Math.PI), Math.sin((now.hour / 12) * Math.PI)],
          天色: [u.uSkyTop, u.uSkyMid, u.uSkyLow].flatMap((v) => v.value.toArray()),
          天气: [weather.level.rain, weather.level.snow, u.uSeason.value.x, u.uSeason.value.y],
          镜头: stage.camera.position.toArray(),
          旧东西: size(false),
          新东西: size(true),
        }),
        rows = [look()];
      demo.load(s.doc);
      demo.pose(...s.look);
      let waited = 0;
      for (let i = 0; i < 700 && (pending.on || i < 1); i++) {
        await tick.step();
        if (pending.on) waited++;
        if (pending.on) rows.push(look());
      }
      const far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])),
        still = Object.keys(rows[0]).filter((k) => rows.some((r) => far(r[k], rows[0][k]) > 1e-3)),
        play = [rows.at(-1)];
      for (let i = 0; i < 240; i++) {
        await tick.step();
        play.push(look());
      }
      const from = {},
        to = {};
      for (const k of Object.keys(play[0])) {
        const [p, q] = [play[0][k], play.at(-1)[k]],
          all = Math.max(...play.map((r) => far(r[k], p)));
        if (all < 0.02) continue;
        from[k] = Math.round((play.findIndex((r) => far(r[k], p) > all * 0.03) * 1000) / 60);
        to[k] = Math.round((play.findLastIndex((r) => far(r[k], q) > all * 0.03) * 1000) / 60);
      }
      await tick.settle();
      return { waited, still, from, to };
    }, b);
    const say = (o) =>
        Object.entries(o)
          .map(([k, v]) => k + v)
          .join(" "),
      { 新东西: rise, ...rest } = from,
      { 旧东西: sunk, ...ends } = to;
    check(`${a}换到${b}：备着的时候台上一样都没动`, waited > 0 && !still.length, `${waited} 帧 ${still}`);
    check(
      `${a}换到${b}：光、天气、镜头和旧东西一起动身，新东西随后`,
      Math.max(...Object.values(rest)) < 620 && rise > sunk - 420 && rise < 1200,
      say(from),
    );
    check(
      `${a}换到${b}：都在同一会儿到`,
      Math.max(...Object.values(ends)) - Math.min(...Object.values(ends)) < 750 && sunk < 1000,
      say(to),
    );
  }
  /* 备到一半又点别处、开场到一半又点别处、正换着又去拖太阳：最后都停在最后点的那处 */
  for (const gap of [2, 12, 50, 110]) {
    const bad = await p.evaluate(async (gap) => {
      const go = (n) => {
        const s = demo.scenes.find((q) => q.name === n);
        demo.load(s.doc);
        demo.pose(...s.look);
        return s;
      };
      for (const n of ["午后咖啡", "星空下的石圈", "平安夜"]) {
        go(n);
        await tick.pass((gap * 1000) / 60);
      }
      const last = go("果园丰收");
      await tick.pass((gap * 1000) / 60);
      for (let h = 0; h < 6; h++) {
        demo.set("day.time", 9 + h * 0.1, false);
        await tick.step();
      }
      demo.set("day.time", 9.5);
      await tick.settle();
      await tick.pass(500);
      const ids = new Set(demo.things.standing),
        { x, y, z } = demo.stage.camera.position,
        [ex, ey, ez] = last.look[0];
      return [
        demo.pending.on && "还在备",
        demo.now.held && "没放手",
        Math.abs(demo.now.hour - 9.5) > 0.01 && `钟点 ${demo.now.hour}`,
        Math.hypot(x - ex, y - ey, z - ez) > 0.4 && `镜头 ${[x, y, z]}`,
        demo.weather.level.snow > 0 && "还在下雪",
        demo.uniforms.uSeason.value.y > 0 && "还积着雪",
        demo.things.bodies.size !== ids.size && `东西 ${demo.things.bodies.size} ${ids.size}`,
        !demo.now.spread && "草坡没铺开",
      ].filter(Boolean);
    }, gap);
    check(`隔 ${gap} 帧连着点四处，再去拖太阳：停在最后那处、最后那个钟点`, !bad.length, bad.join("，"));
  }
  await p.close();
};

const all = Object.entries(MIDWAY);
await suite(
  { title: "变的那一下", together: 2 },
  dayAndNight,
  lamps,
  glow,
  coats,
  () => midway(all.slice(0, 4)),
  () => midway(all.slice(4)),
  rest,
  together,
);
