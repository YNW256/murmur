/** 每个参数从最小拖到最大，画面都要有变化。跑的是全部参数，约半分钟 */
import { browser, check, open, suite } from "./kit.mjs";

/* 动的东西要过一会儿才看得出，或者本来就很淡的，单独说明 */
const FAINT = new Set(["lights.bounceColor"]);
/* 真的在动的时候才看得出的。这里减少了动态效果：雨雪不下，归 tests/weather.mjs 管；水本来就停着 */
const ALOFT = /^weather\.(streak|flake|bow)|^scene\.water/;

const measure = async ([page, skip]) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    still = async () => {
      await wait(50);
      for (let i = 0; i < 80 && !demo.settled(); i++) await wait(30);
    },
    c = document.createElement("canvas"),
    x = c.getContext("2d", { willReadFrequently: true });
  c.width = 300;
  c.height = 174;
  const shot = () => {
      demo.stage.render();
      x.drawImage(demo.stage.canvas, 0, 0, 300, 174);
      return x.getImageData(0, 0, 300, 174).data;
    },
    differ = (a, b) => {
      let s = 0;
      for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
      return s / (a.length / 4);
    },
    ends = (i) =>
      i.t === "num"
        ? [i.min, i.path === "settings.windDirection" ? 0 : i.max]
        : ({ tog: [false, true], col: ["#ff2040", "#2040ff"], clock: [7, 21], dice: [7, 4321] }[i.t] ??
          i.options.map((o) => o[0]));
  demo.fold(true);
  const aloft = new RegExp(skip),
    out = [],
    items = demo.pages
      .flatMap((p) => p.parts)
      .find((q) => q.name === page)
      .groups.flatMap((g) => g.items);
  /* 头一回摆东西要等着色器备齐，忙的时候好几秒。先备好，不然量的是空地 */
  if (items.some((i) => /^(lights|day|paint|weather|herbs)\./.test(i.path))) {
    const d = structuredClone(demo.origin);
    d.paint.strokes = "@round-tree~20~1~80 -40,-40;@pond~20~1~60 60,40";
    demo.load(d);
    for (let k = 0; k < 700 && (k < 5 || demo.things.busy || !demo.settled()); k++) await wait(30);
  }
  for (const i of items) {
    const { path } = i,
      is = (r) => r.test(path);
    if (
      i.t === "act" ||
      aloft.test(path) ||
      /^kit\./.test(path) ||
      path === "paint.cap" ||
      is(/^(time|quality|page)\./) ||
      is(/^(touch|life)\.|^weather\.(ripple|settle)$/)
    )
      continue;

    /* 先把它依赖的开关都打开，再摆到看得清的位置 */
    const d = structuredClone(demo.origin),
      bare = is(/^ground\.|edgeWidth|spread|strays|soil/),
      wide = is(/^area\.(?!size)|canopyWide|day\.(haze|mist|puff|rim|air|flush|gather)/);
    Object.assign(d.scene, { wind: false, ball: false });
    d.paint.base = bare ? "patch" : "full";
    Object.assign(d.rules, { whole: 0.6, crisp: 0.5 });
    d.plant.amount = 0.6;
    if (wide) d.area.size = "meadow";
    /* 画笔的参数要先画几笔 */
    if (is(/^paint\.(?!base)/))
      d.paint.strokes =
        "t30 -80,40;c30 0,40;l30 80,40;d30 80,-40;s20 -120,0 40,0;m40 -40,-60;g40:35 -120,70 240,0";
    if (is(/day\.(moon|stars|flies|glow|lamp)/)) d.day.time = 21;
    /* 管摆的东西的那几个：先摆一棵树、一块石头，再摆一盏灯（正式的灯有了才测得出） */
    const placed = is(
      /^lights\.(fill|foot|gap|ground|depth|relief|mass|grainy|rubbed)|day\.(edge|beams|lamp|firm|taper)/,
    );
    if (placed) {
      const lamp = ["stone-lantern", "path-lamp"].find((id) => demo.origin.kit[id + ":power"] !== undefined);
      if (is(/lamp/) && !lamp) continue;
      d.paint.strokes =
        "@round-tree~20~1~80 -40,-40;@boulder~20~2~40 80,30" + (lamp ? `;@${lamp}~20~3~40 20,30` : "");
      /* 木头上的那两样，得有木头才看得出 */
      if (is(/grainy|rubbed/)) d.paint.strokes = "@bench~20~2~60 -30,20;@barrel~0~2~50 70,30";
      d.lights.canopy = false;
      if (is(/edge|beams/)) d.day.time = 17.6;
    }
    /* 小草要有东西的脚边、有刷过的地方才长：空草地上这几个数本来就不该有反应 */
    if (is(/^herbs\./)) d.paint.strokes = "@boulder~20~2~40 -40,0;h40/60/100 40,30 110,30";
    if (is(/look\.blur./)) d.look.blur = 0.7;
    /* 路穿过篱笆，才看得出让不让 */
    if (path === "paint.meet")
      d.paint.strokes = "@stake-fence~0~1~12 -150,0 150,0 150,0;@gravel~0~2~30 0,-120 0,120 0,120";
    if (is(/day\.mist/)) Object.assign(d.day, { time: 6.4, mist: 0.9 });
    if (path === "day.rim" || path === "day.puffRim") d.day.time = 17.8;
    if (is(/day\.(shade|root|air)$/)) d.day.time = 17.6;
    if (path === "day.gather") d.day.time = 18.4;
    if (is(/day\.(dawn|flush|low)$/)) d.day.time = 6.3;
    if (is(/day\.(peak|firm|taper|punch)$/)) d.day.time = 12;
    if (path === "day.dew") d.day.time = 6.6;
    if (path === "weather.wet") d.weather.rain = 0.8;
    /* 水的那几个：先放一汪水，后面有棵树 */
    if (is(/^weather\.(ice|mirror|thick|crack|bubble)/))
      d.paint.strokes = "@pond~20~1~95 0,30;@round-tree~20~2~80 -20,-90";
    if (is(/^weather\.(thick|crack|bubble)/)) d.weather.ice = 1;
    /* 除了管时辰的，都在默认光底下看 */
    if (path === "day.plain") d.day.time = 17.6;
    d.day.plain = d.day.time === 12 && !is(/^day\./);
    if (path === "look.amount") d.look.style = "film";
    if (path === "settings.softLight") d.settings.leafLightVariation = 0.6;
    demo.load(d);
    await still();
    const look = (from, to) => demo.lens.look(from, to, true);
    if (is(/puff/)) look([2.2, 0.6, 1.8], [0, 1, 0]);
    else if (is(/grainy|rubbed/)) look([0.3, 0.7, 1.5], [0.1, 0.15, 0.2]);
    else if (wide) demo.look("远望", true);
    else if (is(/^paint/)) demo.look("整块", true);
    else if (is(/^herbs/)) look([0.5, 1, 1.7], [0.2, 0.05, 0.1]);
    else if (is(/^weather\.(thick|crack|bubble)/)) look([0.2, 1.1, 1.5], [0, 0, 0.3]);
    else if (is(/day\.stars/)) look([-1.5, 0.4, 2.3], [-0.2, 0.42, 0]);
    else if (is(/day\.dew/)) look([0.5, 0.5, 1.5], [0.2, 0.1, 0.3]);
    else if (is(/shadowFilter|baseShadow/)) look([0.5, 0.5, 0.9], [0.45, 0.05, 0.1]);
    else if (bare) demo.look("俯视", true);
    else if (is(/^rules|^land/)) demo.look("外沿", true);
    else if (is(/^plants\.|leaf|tip|soft|bend|rootWidth|colorJitter/i)) demo.look("近看", true);
    else demo.look("整块", true);

    const shots = [];
    for (const v of ends(i)) {
      demo.set(path, v);
      await still();
      /* 快慢和方向：得让它动一会儿才看得出 */
      const mover = { wind: "wind", canopy: "shade", cloud: "cloud" }[
        path.match(/(wind|canopy|cloud)(Speed|Direction)/)?.[1]
      ];
      if (mover) {
        if (path === "lights.cloudDirection") demo.set("lights.cloudSpeed", 3);
        demo.set("scene." + mover, true);
        await wait(500);
        demo.set("scene." + mover, false);
        await wait(60);
      } else if (path === "scene.wind") {
        /* 开关管的是走不走，钉在同一刻就看不出了 */
        await wait(500);
      } else if (is(/canopyS|canopyF|wind/)) {
        demo.uniforms.uWindWent.value = 0.8;
        demo.drift.tree = 2.3;
      }
      if (path === "day.mistGo") await wait(1500);
      shots.push(shot());
    }
    out.push([path, i.name, Math.max(...shots.slice(1).map((s) => differ(shots[0], s)))]);
  }
  return out;
};

/* 减少动态效果时，过渡都会直接到位，测得快 */
const p0 = await open({ width: 900, height: 520, reducedMotion: "reduce" }),
  ids = await p0.evaluate(() =>
    demo.pages.flatMap((p) => p.parts.map((q) => q.name)),
  ); /* 画质不在场景的数值里，见 quality.mjs */
await p0.close();
void browser;
await suite(
  { title: "参数", together: 4 },
  ...ids.map((id) => async () => {
    const p = await open({ width: 900, height: 520, reducedMotion: "reduce" });
    for (const [path, name, change] of await p.evaluate(measure, [id, ALOFT.source])) {
      if (FAINT.has(path)) console.log("  淡  ", name, change.toFixed(3));
      else check(name, change > 0.04, change.toFixed(2));
    }
    await p.close();
  }),
);
