/** 水和冰：水纹绕石头、每片水各有各的颜色、冰从岸边往中间冻、球溅水、手推波、冰上滑得远、停稳以后不空转 */
import { bundle } from "./node.mjs";
const {
  placeAll,
  waterIn,
  decode,
  kitDefaults,
  frostOf,
  NET,
  WORDS,
  SLANT,
  TINT,
  INKS,
  tintsIn,
  absorb,
  origin,
  standing,
} = await bundle(`
export { standing } from "ROOT/src/engine/water/standing";
export { placeAll, waterIn } from "ROOT/src/engine/things/placing";
export { decode } from "ROOT/src/engine/paint/strokes";
export { kitDefaults } from "ROOT/src/assets";
export { frostOf, NET, WORDS, SLANT } from "ROOT/src/engine/water/frost";
export { TINT, INKS, tintsIn } from "ROOT/src/engine/water/basin";
export { absorb, origin } from "ROOT/src/app/doc";`);
const { ballAt, check, open, pixels, resting, roll, settle, stroke, leave, suite } =
  await import("./kit.mjs");

/* ---------- 不用看画面的 ---------- */
const world = { height: () => 0, inside: () => true },
  basin = (text, kit = kitDefaults()) => waterIn(placeAll(decode(text), kit, world, "w"), world, "w"),
  cellAt = (b, x, z) => Math.round((z - b.z0) / b.cell) * b.w + Math.round((x - b.x0) / b.cell),
  inkAt = (b, x, z) => {
    const o =
      (Math.round((z - b.z0) / b.cell / TINT) * tintsIn(b.w) + Math.round((x - b.x0) / b.cell / TINT)) * INKS;
    return [...b.ink.slice(o, o + INKS)];
  };
{
  const b = basin("@stream~0~5~30 -200,0 100,0 100,0 100,0 100,0"),
    run = (x) => b.way[cellAt(b, x, 0) * 3],
    off = (z) => b.way[cellAt(b, 0, z) * 3 + 1];
  check(
    "溪水：顺着水走一米，水纹的坐标也走一米",
    Math.abs(run(0.8) - run(-0.2) - 1) < 0.05,
    run(0.8) - run(-0.2),
  );
  check("溪水：横着的坐标左右相反", off(0.1) * off(-0.1) < 0, `${off(0.1)} ${off(-0.1)}`);
}
{
  const b = basin("@pond~0~5~70~clear=0.1 -150,0;@pond~0~6~70~clear=0.9 150,0");
  const l = inkAt(b, -1.5, 0)[3],
    r = inkAt(b, 1.5, 0)[3];
  check("两个水塘各有各的清澈", Math.abs(l - 0.1) < 0.01 && Math.abs(r - 0.9) < 0.01, `${l} ${r}`);
}
{
  const b = basin("@pond~0~5~120 0,0"),
    f = frostOf(b);
  let [rim, mid, n, m] = [0, 0, 0, 0];
  for (let k = 0; k < b.dist.length; k++) {
    if (b.dist[k] > 0.02 && b.dist[k] < 0.1) [rim, n] = [rim + f.floes[k * 3 + 1], n + 1];
    if (b.dist[k] > b.reach * 0.8) [mid, m] = [mid + f.floes[k * 3 + 1], m + 1];
  }
  check("岸边比中间先冻", rim / n + 0.25 < mid / m, `${(rim / n).toFixed(2)} ${(mid / m).toFixed(2)}`);
  check("冷到头，整片都冻实", f.last < 1, f.last.toFixed(2));
  check(
    "有裂纹",
    f.cells.some((l) => l),
  );
  const none = frostOf(basin("@pond~0~5~120~ice=0 0,0"));
  check(
    "单独不让它结冰的，一块也不冻",
    none.floes.every((v, i) => i % 3 !== 1 || v === 0 || v > 1),
  );
  const plain = frostOf(basin("@pond~0~5~120~crack=0 0,0"));
  check(
    "不要裂纹就没有",
    plain.cells.every((l) => !l),
  );
}
/* 找裂缝用的格子：着色器只问视线路过的格子，漏记一段，冰里就缺一块 */
{
  const b = basin("@pond~0~5~140 0,0"),
    { cuts, cells, cols, rows, leap, fine } = frostOf(b),
    [ox, oz] = [b.x0 - b.cell / 2, b.z0 - b.cell / 2];
  let [asked, lost, order] = [0, 0, 0];
  for (let id = 0; id < cuts.length / WORDS; id++) {
    const [ax, az, bx, bz] = cuts.subarray(id * WORDS);
    for (let t = 0.02; t < 1; t += 0.06) {
      const [u, v] = [(ax + (bx - ax) * t - ox) / NET, (az + (bz - az) * t - oz) / NET].map(Math.floor);
      if (u < 0 || v < 0 || u >= cols || v >= rows) continue;
      asked++;
      if (!cells[v * cols + u]?.includes(id)) lost++;
    }
  }
  for (const l of cells) if (l?.some((n, i) => i && n < fine && l[i - 1] >= fine)) order++;
  check("每段裂缝都记在它路过的格子里", asked > 300 && !lost, `${asked} ${lost}`);
  check("一格里大缝排在细缝前头", !order, order);
  let [empty, wrong] = [0, 0];
  for (let v = 0; v < rows; v++)
    for (let u = 0; u < cols; u++) {
      const n = leap[v * cols + u];
      if (!n) continue;
      empty++;
      for (let j = Math.max(0, v - n + 1); j < Math.min(rows, v + n); j++)
        for (let i = Math.max(0, u - n + 1); i < Math.min(cols, u + n); i++) if (cells[j * cols + i]) wrong++;
    }
  check("空格子说能跳几格，那几格真是空的", empty > 100 && !wrong, `${empty} ${wrong}`);
  const sunk = Array.from({ length: fine }, (_, i) => cuts[i * WORDS + 4] < -0.5).filter(Boolean).length;
  check(
    "大缝、细缝、埋在里头的都有",
    sunk > 0 && fine > sunk && cuts.length / WORDS > fine,
    `${fine - sunk} ${cuts.length / WORDS - fine} ${sunk}`,
  );
}
{
  const old = absorb({ kit: { "pond:foam": 0.2, "stream:line": "#ffffff" }, weather: { rain: 0.4 } });
  check(
    "没写的数用默认",
    old.kit["pond:foam"] === 0.2 &&
      old.kit["stream:line"] === "#ffffff" &&
      old.weather.rain === 0.4 &&
      old.weather.ice === origin.weather.ice &&
      old.weather.mirror === 1 &&
      old.weather.ripple === 1 &&
      old.weather.settle === 1 &&
      ["layer", "blur", "mirror", "ice", "crack"].every((k) => typeof old.kit["pond:" + k] === "number"),
  );
}

/* 普通石头摆进水里，脚下的土冲干净；挪回岸上又沾上。别的滑块不受影响 */
{
  const skins = (at) =>
      placeAll(decode(`@pond~0~5~110 0,10;@boulder~0~2~30 ${at}`), kitDefaults(), world, "w")
        .filter((p) => p.asset === "boulder")
        .flatMap((p) => p.laid.puts.filter((q) => q.skin).map((q) => q.skin)),
    [wet, dry] = [skins("0,10"), skins("170,10")],
    mud = ([, b]) => Math.floor(b / 65536) % 64;
  check(
    "石头在水里不沾土，在岸上沾",
    wet.length > 0 && wet.every((q) => !mud(q)) && dry.every((q) => mud(q) > 0),
  );
  check(
    "冲掉的只有土，磨损、排线都还在",
    wet.every((q, i) => q[0] === dry[i][0] && q[1] === dry[i][1] - mud(dry[i]) * 65536),
  );
}

/* 露出水面的才有水圈：沉在水底的小石头、石拱的洞底、让位以后空出来的踏脚石都没有 */
{
  const lake =
      "@stream~0~3~40 -120,0 60,-90 90,-10 70,60 0,70 -60,50 -90,10 -60,-40 -10,-50;@boulder~10~5~30~vary=0 -60,10;@boulder~10~7~24~vary=0 10,95;@rock-arch~20~3~60 60,-20;@standing-stone~0~3~30 0,-40;@stepping-stones~0~3~20 -40,60 10,-30 10,-30;@bench~0~3~40 40,40",
    list = placeAll(decode(lake), kitDefaults(), world, "w"),
    b = waterIn(list, world, "w"),
    seen = (id) => {
      const p = list.find((p) => p.asset === id),
        feet = p.laid.feet.filter((f) => !f.firm && b.at(f.x, f.z)?.d > 0),
        rings = standing(p, feet, b);
      return { feet, rings };
    };
  const arch = seen("rock-arch"),
    stone = seen("boulder"),
    steps = seen("stepping-stones");
  check(
    "石拱：两条腿有水圈，洞底没有",
    arch.rings.length >= 2 && !arch.rings.some((f) => f.clear === 0),
    arch.rings.length,
  );
  check(
    "圆石：大的有水圈，沉在水底的小块没有",
    stone.rings.length === 1 && stone.feet.length === 3 && stone.rings[0].rx > 0.2,
    `${stone.feet.length} → ${stone.rings.length}`,
  );
  check("踏脚石沉在水底，一个水圈也没有", steps.feet.length > 0 && !steps.rings.length, steps.rings.length);
}

/* ---------- 看得见的 ---------- */
const camera = [
    [0.4, 1.5, 3.4],
    [0, 0, 0.1],
  ],
  put = async (p, strokes, change = {}) => {
    await p.evaluate(
      ([strokes, change]) => {
        const d = structuredClone(demo.origin);
        d.paint.strokes = strokes;
        d.area.shrubs = 0;
        Object.assign(d.scene, { ball: false, wind: false, water: false });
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
    await p.waitForTimeout(900);
  },
  water = (p, f) => p.evaluate(f),
  calmed = async (p, ms = 9000) => {
    for (const end = Date.now() + ms; Date.now() < end;) if (await resting(p)) return true;
    return false;
  };

await suite(
  { title: "水和冰", together: 2 },
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@pond~0~5~110 0,10", { "scene.ball": true });
    check("有水才画倒影", await water(p, () => !!demo.waters.mirror.map));
    await water(p, () => demo.pose([1.2, 0.8, 1.9], [0, 0, 0.1], true));
    await p.waitForTimeout(120);
    const late = await water(p, () => {
      const [a, b] = [demo.waters.mirror.cam.matrixWorld.elements, demo.stage.camera];
      b.updateMatrixWorld();
      const e = b.matrixWorld.elements;
      return Math.hypot(a[12] - e[12], a[14] - e[14], a[8] - e[8], a[9] + e[9], a[10] - e[10]);
    });
    check("镜头转到哪，倒影就从哪看，不慢一帧", late < 1e-3, late.toFixed(4));
    await leave(p);
    await water(p, () => demo.toy.drop(0, 0.1));
    let up = false,
      drops = false;
    for (let i = 0; i < 40 && !(up && drops); i++) {
      await p.waitForTimeout(40);
      up ||= await water(p, () => demo.waters.swell.awake);
      drops ||= await water(p, () => demo.stage.scene.getObjectByName("pool-drops").visible);
    }
    check("球掉进水里：起波、溅水", up && drops, `${up} ${drops}`);
    /* 岸上的草也让球震了一下，慢慢站起来要十来秒 */
    check("波平了就停，不空转", await calmed(p, 22000));
    check("波不算了，图也收掉", await water(p, () => !demo.waters.swell.awake && !demo.waters.swell.a));
    await stroke(
      p,
      [
        [-0.5, 0.3],
        [0.3, 0.3],
      ],
      1.2,
      0,
    );
    check("手划过去推开一道波", await water(p, () => demo.waters.swell.awake));
    await leave(p);
    await put(p, "@round-tree~0~5~80 0,0");
    check("没有水，倒影和波都收掉", await water(p, () => !demo.waters.mirror.map && !demo.waters.swell.a));
    check("没有水，页面停得下来", await calmed(p));
  },
  async () => {
    /* 岸上摆一座灰石墙的小屋，正午。水中间那一片，不管映着什么都得是青的 */
    const p = await open({ calm: true, bare: true, camera }),
      grey = async (strokes) => {
        await put(p, strokes);
        await water(p, () => demo.pose([0.1, 0.75, 2.6], [0, 0, 0.1], true));
        await p.waitForTimeout(300);
        const px = await pixels(p),
          mid = await water(p, () => {
            const c = demo.stage.camera,
              r = [];
            c.updateMatrixWorld();
            for (let x = -0.4; x <= 0.41; x += 0.1)
              for (let z = -0.1; z <= 0.41; z += 0.1) {
                const v = c.position.clone().set(x, demo.waters.basin.at(x, z).level, z).project(c);
                r.push([((v.x + 1) / 2) * 450, ((1 - v.y) / 2) * 300]);
              }
            return r;
          });
        return mid.map(([x, y]) => [
          ...px.subarray((Math.round(y) * 450 + Math.round(x)) * 4).subarray(0, 3),
        ]);
      },
      /** 有多青：绿和蓝里小的那个，比红多几级 */ teal = ([r, g, b]) => Math.min(g, b) - r,
      open_ = await grey("@pond~0~5~130 0,10"),
      wall = await grey("@pond~0~5~130 0,10;@thatched-cottage~0~2~90 0,-115");
    /* 只看让墙影压暗了的那些点：门阶脚下的白边、浅色的笔触本来就浅，不算 */
    const shaded = wall.filter((c, i) => c[1] < open_[i][1] - 12).map(teal);
    check("正午是一汪青的水", Math.min(...open_.map(teal)) > 25, Math.min(...open_.map(teal)));
    check("墙的影子真的映在水里", shaded.length > 12, shaded.length);
    check("映着灰墙，水还是青的，不发灰", Math.min(...shaded) > 25, Math.min(...shaded));
  },
  async () => {
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@pond~0~5~110 0,10", { "scene.water": true });
    check("水在流，页面一直画", !(await resting(p)));
    const at = () => water(p, () => demo.waters.frozen);
    await water(p, () => demo.set("weather.ice", 1));
    await p.waitForTimeout(250);
    const first = await at();
    check("冻上有过程，不是一下子", first > 0 && first < 1, first);
    for (let i = 0; i < 60 && (await at()) < 1; i++) await p.waitForTimeout(100);
    check("冻到头", (await at()) === 1);
    check("整片冻实了，页面停得下来", await calmed(p));
    check("中间站得住球", await water(p, () => demo.waters.solid(0, 0.1)));
    /* 冻实了，水面上那些会动的（风纹、一圈圈的水线、推出来的波）都得停：钟往前拨一截，画面不该变 */
    const still = await water(p, () => {
      const { stage } = demo,
        u = stage.scene.getObjectByName("pool").material.uniforms,
        x = new OffscreenCanvas(550, 350).getContext("2d", { willReadFrequently: true }),
        shot = () => {
          stage.render();
          x.drawImage(stage.canvas, 0, 0, 550, 350);
          return x.getImageData(0, 0, 550, 350).data;
        },
        was = [u.uPoolGo.value.x, u.uWindWent.value],
        a = shot();
      u.uPoolGo.value.x += 3.7;
      const b = shot();
      [u.uPoolGo.value.x, u.uWindWent.value] = was;
      let most = 0;
      for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i] - b[i]));
      return most;
    });
    /* 冰底下水的深浅还透上来一丁点，差几级是它；一笔风纹、一圈水线要差几十级 */
    check("全冻以后，风纹和水圈都没有了", still <= 8, still);
    await stroke(
      p,
      [
        [-0.5, 0.3],
        [0.3, 0.3],
      ],
      1.2,
      0,
    );
    check("手划过冰面，推不出波", await water(p, () => !demo.waters.swell.awake));
    await leave(p);
    await water(p, () => demo.set("weather.ice", 0.45));
    for (let i = 0; i < 60 && (await at()) > 0.451; i++) await p.waitForTimeout(100);
    check(
      "停在一半：岸边是冰，中间还是水",
      await water(p, () => {
        const b = demo.waters.basin;
        let [rim, mid] = [0, 0];
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * 6.283;
          for (let r = 0; r < 3; r += 0.02) {
            const s = b.at(Math.cos(a) * r, 0.1 + Math.sin(a) * r);
            if (!s || s.d <= 0) break;
            if (s.d < 0.06 && demo.waters.solid(Math.cos(a) * r, 0.1 + Math.sin(a) * r)) rim++;
            if (s.d > b.reach * 0.8 && demo.waters.solid(Math.cos(a) * r, 0.1 + Math.sin(a) * r)) mid++;
          }
        }
        return rim > 10 && mid === 0;
      }),
    );
    await water(p, () => demo.set("weather.ice", 0));
    for (let i = 0; i < 60 && (await at()) > 0; i++) await p.waitForTimeout(100);
    check("化开了又是水", (await at()) === 0 && (await water(p, () => !demo.waters.solid(0, 0.1))));
    /* 积雪自己会带着水冻上 */
    await water(p, () => demo.set("look.snow", 0.9));
    await p.waitForTimeout(400);
    check("积了雪，水自己开始冻", (await at()) > 0);
  },
  async () => {
    /*
     * 裂缝在冰里头：转镜头时，每一层都要按折射公式错开。
     * 拍两张，一张有这一层、一张没有，相减就只剩这一层；再摊平到冰面上，看它离缝口多远、往哪边
     */
    const p = await open({ calm: true, bare: true, camera });
    await put(p, "@pond~0~5~150 0,0", {
      "weather.mirror": 0,
      "weather.ice": 1,
      "day.time": 12,
      /* 影子落在冰面上，本来就不动，会把量里头那几层带偏 */ "lights.canopy": false,
      "lights.clouds": false,
    });
    await water(p, () => demo.waters.chill(1, 0, true));
    /* 面上的薄霜本来就钉着，板块的分界就是缝口，也在面上：先收掉这两样，剩下的都该在里头 */
    await water(p, () => {
      const m = demo.stage.scene.getObjectByName("pool").material;
      for (const [head, none] of [
        ["float rimeAt(vec2 p, float shore) {", "-1.0"],
        ["vec2 slabAt(vec2 p) {", "vec2(0.0)"],
      ])
        m.fragmentShader = m.fragmentShader.replace(head, `${head} return ${none};`);
      m.needsUpdate = true;
    });
    /* 站在 at 看 to，冰是 a 的样子和 b 的样子各拍一张。spots 是冰面上的点，返回每一点两张差多少 */
    const layer = (at, to, a, b, spots) =>
        p.evaluate(
          async ([at, to, a, b, spots]) => {
            const { stage, waters } = demo,
              { camera: c, canvas } = stage;
            demo.pose(at, to, true);
            await new Promise((r) => setTimeout(r, 90));
            const shot = (ice) => {
                waters.glaze(...ice, true);
                stage.render();
                const g = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d", {
                  willReadFrequently: true,
                });
                g.drawImage(canvas, 0, 0);
                return g.getImageData(0, 0, canvas.width, canvas.height).data;
              },
              [p, q] = [shot(a), b && shot(b)];
            c.updateMatrixWorld();
            return spots.map(([x, z]) => {
              const v = c.position.clone().set(x, waters.basin.at(0, 0).level, z).project(c),
                [i, j] = [((v.x + 1) / 2) * canvas.width, ((1 - v.y) / 2) * canvas.height].map(Math.round);
              /* 画面外、岸上的都不算 */
              if (i < 0 || j < 0 || i >= canvas.width || j >= canvas.height) return NaN;
              if (!((waters.basin.at(x, z)?.d ?? 0) > 0.03)) return NaN;
              const k = (j * canvas.width + i) * 4;
              return p[k + 1] - (q ? q[k + 1] : 0);
            });
          },
          [at, to, a, b, spots],
        ),
      { cuts, level, deeps, fine } = await water(p, () => {
        const { frost, basin: b } = demo.waters,
          cuts = [...frost.cuts],
          deeps = [];
        for (let i = 0; i < cuts.length; i += 8)
          deeps.push(b.at((cuts[i] + cuts[i + 2]) / 2, (cuts[i + 1] + cuts[i + 3]) / 2)?.d ?? 0);
        return { cuts, deeps, fine: frost.fine, level: b.at(0, 0).level };
      }),
      THICK = 0.3,
      all = deeps.map((d, i) => {
        const [ax, az, bx, bz, a, e, m0, m1] = cuts.slice(i * WORDS, (i + 1) * WORDS),
          sunk = a < -0.5,
          kind = i >= fine ? 1 : sunk ? 2 : 0,
          [w0, w1] = sunk ? [-1 - a, -1 - e] : [a, e],
          l = Math.hypot(bx - ax, bz - az) || 1;
        return {
          kind,
          s: [(ax + bx) / 2, (az + bz) / 2],
          n: [(bz - az) / l, (ax - bx) / l],
          lean: SLANT,
          when: Math.max(w0, w1),
          deep: THICK * (1 - Math.exp(-d / 0.13)),
          tall: Math.min(m0 % 1, m1 % 1),
          l,
        };
      }),
      /* 挑旁边没有别的缝的地方量，不然分不清是谁的 */
      alone = (c) =>
        all.every(({ s, l, kind, when }) => {
          const [x, z] = [s[0] - c.s[0], s[1] - c.s[1]];
          return (
            l === 1 ||
            /* 裂缝拉高了才有的，现在看不见 */ when > 1.01 ||
            Math.hypot(x, z) > (c.kind === 2 ? 0.55 : 0.42) ||
            (kind === c.kind && Math.abs(x * c.n[0] + z * c.n[1]) < 0.045)
          );
        }),
      pick = (kind, tall) =>
        all.filter(
          (c) =>
            c.kind === kind &&
            c.l < 1 &&
            c.l > 0.03 &&
            c.deep > 0.2 &&
            c.tall > tall &&
            c.when < 0.75 &&
            alone(c),
        ),
      views = [0, 90, 180, 270].flatMap((a) =>
        [28, 48, 72].map((up) => [(a * Math.PI) / 180, (up * Math.PI) / 180]),
      ),
      /** 从 at 看冰面上 s 那一点，每往下一米，视线横着走几米：照折射率 1.31 算 */
      bent = (at, s) => {
        const [x, y, z] = [at[0] - s[0], at[1] - level, at[2] - s[1]],
          l = Math.hypot(x, y, z) * 1.31,
          k = -1 / Math.sqrt(1 - (x * x + z * z) / l / l) / l;
        return [x * k, z * k];
      },
      far = Array.from({ length: 121 }, (_, i) => (i - 60) * 0.006),
      /* 每个方位、每种俯仰、每一处缝：墙往哪边伸出去多远，和公式说的比。mid 量的是中心，不然量最远的那条边 */
      measure = async (list, mid) => {
        const out = [];
        for (const [a, up] of views)
          for (const c of list) {
            const [x, z] = c.s,
              at = [
                x + 1.3 * Math.cos(up) * Math.sin(a),
                level + 1.3 * Math.sin(up),
                z + 1.3 * Math.cos(up) * Math.cos(a),
              ],
              go = bent(at, c.s),
              w = (go[0] - c.lean[0]) * c.n[0] + (go[1] - c.lean[1]) * c.n[1],
              seen = await layer(
                at,
                [x, level, z],
                [0.5, 0.65, 0],
                [0.5, 0, 0],
                far.map((q) => [x + c.n[0] * q, z + c.n[1] * q]),
              ),
              most = Math.max(...seen),
              lit = far.filter((_, i) => seen[i] > most * 0.1 && seen[i] > 1.5);
            if (most < 4) continue;
            const got = mid
              ? far.reduce((n, q, i) => n + q * Math.max(0, seen[i]), 0) /
                seen.reduce((n, v) => n + Math.max(0, v), 0)
              : lit.reduce((m, q) => (Math.abs(q) > Math.abs(m) ? q : m), 0);
            out.push({ got, want: -w * c.deep * (mid ? 1 : c.tall) });
          }
        return out;
      },
      alike = (l) => {
        const [x, y, xy] = l.reduce(
          ([x, y, xy], { got, want }) => [x + got * got, y + want * want, xy + got * want],
          [0, 0, 0],
        );
        return xy / Math.sqrt(x * y);
      },
      open_ = pick(0, 0.7).slice(0, 5),
      sunk = pick(2, 0.5).slice(0, 4),
      sheets = await measure(open_),
      clear = sheets.filter((q) => Math.abs(q.want) > 0.04),
      ratio = clear.map((q) => q.got / q.want).sort((a, b) => a - b);
    check(
      "量得着的缝够多",
      open_.length > 2 && sunk.length > 0 && clear.length > 20,
      `${open_.length} ${sunk.length} ${clear.length}`,
    );
    check(
      "四个方位、三种俯仰：墙伸出去的方向和多少，跟折射公式对得上",
      alike(sheets) > 0.95 &&
        ratio[Math.floor(ratio.length * 0.1)] > 0.5 &&
        ratio[Math.floor(ratio.length * 0.9)] < 1.15,
      `像不像 ${alike(sheets).toFixed(3)}，量到的是算出来的 ${ratio[0].toFixed(2)} 到 ${ratio.at(-1).toFixed(2)}`,
    );
    const hidden = (await measure(sunk, true)).filter((q) => Math.abs(q.want) > 0.06),
      off = hidden.map((q) => q.got / q.want);
    check(
      "埋在冰里的缝：离它正上方总有一段，方向也对",
      hidden.length > 4 && off.every((v) => v > 0.2) && alike(hidden) > 0.95,
      `${hidden.length} 处，${Math.min(...off).toFixed(2)} 到 ${Math.max(...off).toFixed(2)}`,
    );
    /* 转半圈，每一层自己跟自己比：挪开多少才对得最齐。钉在面上的，挪零就最齐。*/
    const N = 65,
      gridOf = (STEP) =>
        Array.from({ length: N * N }, (_, k) => [((k % N) - 32) * STEP, (Math.floor(k / N) - 32) * STEP]);
    const drift = async (a, b, { step: STEP, soft = 0, ...right }) => {
        const maps = [];
        for (const s of [-1, 1]) {
          let map = await layer([0.01, 2.2, 2.4 * s], [0, 0, 0], a, b, gridOf(STEP));
          /* 气泡又小又稀，先抹开一点再对，不然差一格就对不上 */
          for (let n = 0; n < soft; n++)
            map = map.map(
              (v, k) =>
                (v + (map[k - 1] || 0) + (map[k + 1] || 0) + (map[k - N] || 0) + (map[k + N] || 0)) / 5,
            );
          maps.push(map);
        }
        let best = [-1, 0, 0];
        for (let v = -20; v <= 20; v++)
          for (let u = -4; u <= 4; u++) {
            let [n, x, y, xx, yy, xy] = [0, 0, 0, 0, 0, 0];
            for (let j = Math.max(0, -v); j < Math.min(N, N - v); j++)
              for (let i = Math.max(0, -u); i < Math.min(N, N - u); i++) {
                const [f, g] = [maps[0][j * N + i], maps[1][(j + v) * N + i + u]];
                if (Number.isNaN(f + g)) continue;
                [n, x, y, xx, yy, xy] = [n + 1, x + f, y + g, xx + f * f, yy + g * g, xy + f * g];
              }
            const alike = (n * xy - x * y) / Math.sqrt((n * xx - x * x) * (n * yy - y * y) || 1);
            if (n > N * N * 0.4 && alike > best[0]) best = [alike, u * STEP, v * STEP];
          }
        return { ...right, alike: best[0], x: best[1], z: best[2] };
      },
      span = Math.abs(bent([0, 2.2, 2.4], [0, 0])[1]) * 2 * THICK;
    for (const q of [
      await drift([0.5, 0, 0], undefined, { name: "冰底的深浅", step: 0.04, least: 0.25, most: 1.3 }),
      await drift([0.5, 0, 1], [0.5, 0, 0], { name: "气泡", step: 0.02, soft: 6, least: 0.1, most: 1 }),
    ])
      check(
        `转半圈，${q.name}也跟着错开，不钉在面上`,
        q.z > span * q.least && q.z < span * q.most && Math.abs(q.x) < 0.09,
        `挪 ${q.z.toFixed(2)} 米对得最齐，冰底该挪 ${span.toFixed(2)}；像 ${q.alike.toFixed(2)}`,
      );
    const flat = async (at, ice) => {
      await p.evaluate((ice) => {
        demo.set("weather.ice", ice);
        demo.waters.chill(ice, 0, true);
      }, ice);
      await p.waitForTimeout(200);
      return layer(at, [0, 0, 0], [0.5, 0.65, 0.5], undefined, gridOf(0.04));
    };
    /* 冻上再化开，和从来没冻过一模一样，着色器里也没有冰的那一段 */
    const never = await flat([0.9, 1.3, 1.5], 0);
    await flat([0.9, 1.3, 1.5], 1);
    const thawed = await flat([0.9, 1.3, 1.5], 0);
    const off_ = never.map((v, i) => Math.abs(v - thawed[i])).filter((v) => v > 0);
    check("化开以后，和没冻过一模一样", !off_.length, `差 ${off_.length} 处`);
    check(
      "没冻的水，不带冰的那一段着色器",
      await water(p, () => !demo.stage.scene.getObjectByName("pool").material.defines.ICE),
    );
  },
  async () => {
    const p = await open({ calm: true, bare: true, camera }),
      far = async (change) => {
        await put(p, "@pond~0~5~130 0,10", { "scene.ball": true, "touch.glide": 0.3, ...change });
        /* 冻透了再滚：慢慢冻要四五秒，没等到就滚，量的其实还是水 */
        await p.evaluate((ice) => demo.waters.chill(ice, 0, true), change["weather.ice"] ?? 0);
        await p.waitForTimeout(1800);
        await roll(p, -0.6, 0.1, 0.9, 0);
        const from = (await ballAt(p))[0];
        await p.waitForTimeout(1100);
        return { gone: (await ballAt(p))[0] - from, high: (await ballAt(p))[1] };
      },
      wet = await far({}),
      icy = await far({ "weather.ice": 1 });
    for (let i = 0; i < 40 && (await water(p, () => demo.waters.frozen)) < 1; i++)
      await p.waitForTimeout(100);
    check("球在冰上滑得比水里远", icy.gone > wet.gone * 1.5, `${icy.gone.toFixed(2)} ${wet.gone.toFixed(2)}`);
    check(
      "球站在冰面上，不陷下去",
      icy.high > wet.high + 0.03,
      `${icy.high.toFixed(3)} ${wet.high.toFixed(3)}`,
    );
    check("冰上留下细痕", await water(p, () => demo.stage.scene.getObjectByName("pool-marks").visible));
    await put(p, "@cascade~0~5~60 0,-30", { "weather.ice": 1 });
    for (let i = 0; i < 60 && (await water(p, () => demo.waters.frozen)) < 1; i++)
      await p.waitForTimeout(100);
    check("瀑布冻成冰柱", await water(p, () => demo.stage.scene.getObjectByName("pool-spikes").visible));
  },
);
