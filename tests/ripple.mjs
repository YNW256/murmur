/** 波纹：手划出 V 字，越快越窄；碰到石头绕过去；球上下浮、船一晃都送波；蒲棒单独摸得着；平了以后一个像素都不差 */
import { check, open, pixels, suite } from "./kit.mjs";
import { freeze } from "./clock.mjs";

const camera = [
    [0.2, 1.5, 2.2],
    [0, 0.05, 0.1],
  ],
  /** 换成这些摆件，等全停稳。change 是另外要改的数 */
  put = (p, strokes, change = {}) =>
    p.evaluate(
      async ([strokes, change, camera]) => {
        const d = structuredClone(demo.origin);
        d.paint.strokes = strokes;
        d.area.shrubs = 0;
        /* 树影、云影自己会走，停下 */
        Object.assign(d.scene, { ball: false, wind: false, water: false, shade: false, cloud: false });
        Object.assign(d.life, { smoke: 0, bugs: 0, fish: 0, fall: 0 });
        for (const [k, v] of Object.entries(change)) {
          const [a, b] = k.split(".");
          d[a][b] = v;
        }
        demo.load(d);
        demo.pose(...camera, true);
        /* 刮着风就一直停不下来，等东西长好就行 */
        if (d.scene.wind) await tick.pass(3000);
        else await tick.settle();
        /* 叶子晃得不多时影子不跟着重画，停下来差那么一两级色。先照现在的样子画一遍，后面才好比 */
        demo.cast.renew();
        /* 远近换级要真画过一张才定下来，后面才好逐像素比 */
        for (let i = 0; i < 3; i++) await tick.step(() => demo.stage.render());
        await tick.pass(300);
      },
      [strokes, change, camera],
    ),
  /** 光标从 a 滑到 b，用 n 帧。每一点是 [x, 离地, z] */
  slide = (p, a, b, n) =>
    p.evaluate(
      async ([a, b, n]) => {
        const { camera, canvas } = demo.stage,
          r = canvas.getBoundingClientRect(),
          send = (q, type) => {
            const v = camera.position
                .clone()
                .set(...q)
                .project(camera),
              e = new PointerEvent(type, {
                clientX: r.left + ((v.x + 1) / 2) * r.width,
                clientY: r.top + ((1 - v.y) / 2) * r.height,
                pointerId: 1,
                pointerType: "mouse",
                bubbles: true,
              });
            Object.defineProperty(e, "timeStamp", { value: performance.now() });
            canvas.dispatchEvent(e);
          };
        for (let i = 0; i <= n; i++) {
          send(
            a.map((v, k) => v + ((b[k] - v) * i) / n),
            "pointermove",
          );
          await tick.step();
        }
      },
      [a, b, n],
    ),
  away = (p) =>
    p.evaluate(async () => {
      demo.stage.canvas.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
      await tick.step();
    }),
  pass = (p, ms) => p.evaluate((ms) => tick.pass(ms), ms),
  /** 等到什么都不动了：波、草、晃着的东西 */
  calm = (p) =>
    p.evaluate(async () => {
      const { waters, life, touch, toy } = demo;
      for (let i = 0; i < 1500; i++) {
        await tick.step();
        if (!waters.swell.awake && !life.live && !touch.on && !toy.free) return tick.settle();
      }
      return false;
    }),
  /** 波的图在这几处有多大劲。每一处是 [x, z, 半径]，取最大的 */
  waves = (p, spots) =>
    p.evaluate((spots) => {
      const s = demo.waters.swell;
      if (!s.c) return spots.map(() => 0);
      const n = s.c.width,
        raw = new Uint16Array(n * n * 4),
        at = demo.uniforms.uSwellAt.value,
        half = (h) => {
          const e = (h >> 10) & 31,
            m = h & 1023;
          return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : (m / 1024) * 2 ** -14);
        };
      demo.stage.renderer.readRenderTargetPixels(s.c, 0, 0, n, n, raw);
      return spots.map(([x, z, r]) => {
        let most = 0;
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const dx = ((i + 0.5) / n - 0.5) / at.z + at.x - x,
              dz = ((j + 0.5) / n - 0.5) / at.z + at.y - z;
            if (dx * dx + dz * dz > r * r) continue;
            const o = (j * n + i) * 4;
            most = Math.max(most, Math.hypot(half(raw[o]), half(raw[o + 1])));
          }
        return most;
      });
    }, spots),
  /** 和 before 差几个像素，差在哪一片。一样就是空的 */
  apart = async (p, before) => {
    const now = await pixels(p);
    let n = 0,
      box = [999, 999, 0, 0];
    for (let i = 0; i < now.length; i += 4) {
      if ([0, 1, 2].every((k) => now[i + k] === before[i + k])) continue;
      n++;
      const [x, y] = [(i / 4) % 450, Math.floor(i / 1800)];
      box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
    }
    return n ? `${n} 个像素，在 ${box}` : "";
  },
  units = (p, kind) =>
    p.evaluate(
      (kind) =>
        [...demo.life.sway.units.values()]
          .filter((u) => u.kind === kind)
          .map((u) => ({ dx: u.dx, dz: u.dz, mid: u.mid.toArray(), wet: u.wet })),
      kind,
    ),
  start = async () => {
    const p = await open({ bare: true, camera });
    await freeze(p);
    return p;
  };

await suite(
  { title: "波纹", together: 2 },
  /* 水线：照着东西在水面高度上真正的轮廓；风纹 */
  async () => {
    const p = await start();
    await put(p, "@pond~0~5~150 0,10;@boulder~0~3~22 0,10;@rowboat~0~2~40 45,45");
    const rim = await p.evaluate(async () => {
      const { brim } = demo.waters,
        rock = brim.list.filter((l) => Math.hypot(l.b.m.elements[12], l.b.m.elements[14] - 0.1) < 0.02),
        cut = rock.flatMap((l) => l.cut),
        /* 每一段的走向。圆圈一点点地转，带棱角的好几处猛地一拐 */
        ways = [];
      for (let i = 0; i < cut.length; i += 4)
        if (Math.hypot(cut[i + 2] - cut[i], cut[i + 3] - cut[i + 1]) > 0.01)
          ways.push(Math.round((Math.atan2(cut[i + 3] - cut[i + 1], cut[i + 2] - cut[i]) * 9) / Math.PI));
      /* 从正上方看下去，轮廓往里一点是石头，往外一点是水 */
      let [inside, outside] = [0, 0],
        n = 0;
      const b = demo.waters.at(0.3, 0.1).level;
      for (let i = 0; i < cut.length; i += 4) {
        const [x, z] = [(cut[i] + cut[i + 2]) / 2, (cut[i + 1] + cut[i + 3]) / 2],
          high = (k) => demo.life.o.top(x * k, 0.1 + (z - 0.1) * k, 3);
        n++;
        if (high(0.9) > b) inside++;
        if (!(high(1.1) > b)) outside++;
      }
      return {
        n,
        ways: new Set(ways).size,
        inside: inside / n,
        outside: outside / n,
        on: brim.maps.uBrimAt.value.z > 0,
      };
    });
    check("石头脚边的圈照着它真正的水线", rim.on && rim.n > 8, rim.n);
    check("带着棱角，不是一个椭圆", rim.ways >= 5, rim.ways);
    check(
      "轮廓里头是石头，外头是水",
      rim.inside > 0.95 && rim.outside > 0.95,
      `${rim.inside.toFixed(2)} ${rim.outside.toFixed(2)}`,
    );
    const rock = await p.evaluate(async () => {
      const { brim } = demo.waters,
        boat = [...demo.life.sway.units.values()].find((u) => u.asset === "rowboat"),
        was = brim.version;
      demo.life.sway.kick(boat, 0.5, 0.5);
      demo.stage.requestRender();
      await tick.pass(200);
      const on = brim.maps.uBrimOn.value,
        live = !!brim.live.map;
      for (let i = 0; i < 1500 && (demo.life.live || demo.waters.swell.awake); i++) await tick.step();
      await tick.settle();
      return { on, live, off: brim.maps.uBrimOn.value, gone: !brim.live.map, moved: brim.version - was };
    });
    check("船一晃，它那道水线跟着重画", rock.on === 1 && rock.live);
    check("停稳了就并回去，不再重画", rock.off === 0 && rock.gone && rock.moved <= 4, rock.moved);
    /* 同一刻，只把风调大：水上起纹，岸上一个像素都不变 */
    const puff = await p.evaluate(() => {
      const b = demo.waters.top.material.uniforms.uBreeze.value,
        gl = demo.stage.renderer.getContext(),
        [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight],
        shot = (wind) => {
          b.w = wind;
          demo.stage.render();
          const l = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, l);
          return l;
        },
        calm = shot(0),
        [windy, again] = [shot(1), shot(0)],
        off = (l) => l.reduce((n, v, i) => n + (v !== calm[i]), 0);
      return { windy: off(windy), again: off(again) };
    });
    check("风一吹起纹，风停了一道也没有", puff.windy > 500 && !puff.again, `${puff.windy} ${puff.again}`);
    await p.close();
  },
  /* 手 */
  async () => {
    const p = await start();
    await put(p, "@pond~0~5~150 0,10");
    const before = await pixels(p);
    check("没人碰，没有波的图", await p.evaluate(() => !demo.waters.swell.a && !demo.waters.swell.awake));

    /* 手走到右边，看它身后半米那里，波往两边推开了多远 */
    const spread = async (frames) => {
      await slide(p, [-0.6, 0, 0.1], [0.5, 0, 0.1], frames);
      const far = [0.08, 0.14, 0.2, 0.26, 0.32, 0.38, 0.44],
        l = await waves(
          p,
          far.map((d) => [0, 0.1 + d, 0.03]),
        ),
        open_ = far.filter((_, i) => l[i] > 0.03).at(-1) ?? 0;
      await away(p);
      return { open: open_, most: Math.max(...l) };
    };
    const slow = await spread(100);
    await calm(p);
    const quick = await spread(26);
    check("慢慢划也有波", slow.most > 0.03, slow.most.toFixed(3));
    check("划得越快，V 字越窄", quick.open < slow.open, `${quick.open} ${slow.open}`);
    check("划得越快，波越大", quick.most > slow.most, `${quick.most.toFixed(3)} ${slow.most.toFixed(3)}`);
    check("后面留下几个小漩", await p.evaluate(() => demo.waters.swell.curls.length > 2));
    check("波自己平掉，图收走", (await calm(p)) && (await p.evaluate(() => !demo.waters.swell.a)));
    const off = await apart(p, before);
    check("平了以后和没碰过一样", !off, off);

    await p.evaluate(() => demo.set("weather.ripple", 0));
    await slide(p, [-0.6, 0, 0.1], [0.5, 0, 0.1], 26);
    check("波纹拉到 0，就没有波", await p.evaluate(() => !demo.waters.swell.a));
    await away(p);

    /* 往左边砸一下。正中一块石头：背面的波小得多，可是绕得过去 */
    const behind = async (strokes) => {
      await put(p, strokes);
      await p.evaluate(() => demo.waters.swell.drop(-0.4, 0.1, 0.08, 0.9));
      let [near, back] = [0, 0];
      for (let i = 0; i < 12; i++) {
        await pass(p, 180);
        const [a, b] = await waves(p, [
          [-0.15, 0.1, 0.03],
          [0.22, 0.1, 0.05],
        ]);
        [near, back] = [Math.max(near, a), Math.max(back, b)];
      }
      return { near, back };
    };
    const free = await behind("@pond~0~5~150 0,10"),
      rock = await behind("@pond~0~5~150 0,10;@boulder~0~3~14 0,10");
    check(
      "石头挡着，背面的波小",
      rock.back < free.back * 0.7,
      `${rock.back.toFixed(3)} ${free.back.toFixed(3)}`,
    );
    check("可是绕得过去", rock.back > 0.0015, rock.back.toFixed(4));
    check("迎面的弹回来，更高", rock.near > free.near, `${rock.near.toFixed(3)} ${free.near.toFixed(3)}`);
    await p.close();
  },
  /* 球、船、浮叶 */
  async () => {
    const p = await start();
    await put(p, "@pond~0~5~150 0,10");
    const bob = await p.evaluate(async () => {
      demo.set("scene.ball", true);
      for (let i = 0; i < 3; i++) await tick.step();
      demo.toy.drop(0, 0.1);
      const l = [];
      for (let i = 0; i < 420; i++) {
        await tick.step();
        l.push(demo.toy.p.y - demo.toy.rest);
      }
      const wet = l.findIndex((v) => v < 0),
        turns = l
          .slice(wet)
          .filter(
            (v, i, a) => i && Math.sign(v) !== Math.sign(a[i - 1]) && Math.abs(v) + Math.abs(a[i - 1]) > 1e-4,
          );
      return { low: Math.min(...l), turns: turns.length, end: l.at(-1), free: demo.toy.free };
    });
    check("球砸进水里，沉下去再浮上来", bob.low < -0.015, bob.low.toFixed(3));
    check("上下晃几回", bob.turns >= 3 && bob.turns < 14, bob.turns);
    check("最后稳稳浮着", bob.end === 0 && !bob.free, bob.end);

    await put(p, "@pond~0~5~170 0,10;@rowboat~0~2~70 0,10;@lily~0~2~24 62,55");
    const before = await pixels(p),
      away_ = await p.evaluate(async () => {
        const boat = [...demo.life.sway.units.values()].find((u) => u.asset === "rowboat"),
          at = [boat.x, boat.y, boat.z].join();
        demo.life.sway.kick(boat, 0.5, 0.5);
        demo.stage.requestRender();
        await tick.pass(450);
        return [at, [boat.x, boat.y, boat.z].join()];
      }),
      round = await waves(p, [[0, 0.1, 0.75]]);
    check("船一晃，船边荡开波", round[0] > 0.04, round[0].toFixed(3));
    /* 只推水，不碰船：看它自己画出来的样子有没有跟着动 */
    check("船还在原来的地方", away_[0] === away_[1]);
    const still = await calm(p),
      off = await apart(p, before);
    check("晃完停稳，和没碰过一样", still && !off && (await p.evaluate(() => !demo.waters.swell.a)), off);
    const afloat = () =>
      p.evaluate(() => {
        const u = [...demo.life.sway.units.values()].find((u) => u.asset === "lily");
        return demo.life.sway.data[((u.i >> 6) * 128 + (u.i & 63)) * 4 + 2];
      });
    await p.evaluate(async () => {
      demo.waters.swell.drop(0.62, 0.3, 0.08, 0.8);
      await tick.pass(300);
    });
    check("有波的时候，浮叶跟着水面走", (await afloat()) === -5, await afloat());
    await calm(p);
    check("波平了，放回去", (await afloat()) === 0, await afloat());
    await p.close();
  },
  /* 站在水里的：蒲棒、叶子、荷花；风 */
  async () => {
    const p = await start();
    await put(p, "@pond~0~5~150 0,10;@reeds~0~2~40 0,10");
    const before = await pixels(p),
      rods = await units(p, "rod");
    check("蒲棒一根一根各自会动", rods.length === 3 && rods.every((u) => u.wet), rods.length);
    /* 从最高的那根蒲棒上划过去 */
    const [x, y, z] = rods.reduce((a, b) => (b.mid[1] > a.mid[1] ? b : a)).mid;
    await slide(p, [x - 0.1, y, z], [x + 0.1, y, z], 12);
    await away(p);
    const swing = await p.evaluate(async (y) => {
      const l = [...demo.life.sway.units.values()].filter((u) => u.kind === "rod"),
        me = l.reduce((a, b) => (Math.abs(b.mid.y - y) < Math.abs(a.mid.y - y) ? b : a)),
        path = [],
        others = [];
      for (let i = 0; i < 300; i++) {
        await tick.step();
        path.push(me.dx);
        others.push(Math.max(...l.filter((u) => u !== me).map((u) => Math.hypot(u.dx, u.dz))));
      }
      const turns = [];
      for (let i = 1; i < path.length; i++)
        if (Math.sign(path[i]) !== Math.sign(path[i - 1]) && path[i - 1]) turns.push(i);
      return { most: Math.max(...path.map(Math.abs)), others: Math.max(...others), turns };
    }, y);
    check("碰到的那根荡得开", swing.most > 0.12, swing.most.toFixed(3));
    check("碰到哪根是哪根", swing.others < swing.most * 0.6, swing.others.toFixed(3));
    check("过了头再回来两三下", swing.turns.length >= 3, swing.turns.join());
    const beat = ((swing.turns[2] - swing.turns[0]) / 60).toFixed(2);
    check("摆得慢，一个来回将近一秒", beat > 0.7 && beat < 1.6, beat + " 秒");
    const still = await calm(p),
      off = await apart(p, before);
    check("停下来和没碰过一样", still && !off, off);

    /* 手从叶子脚边、荷花脚边过：站着的秆子一晃，脚边起波。手自己不在水里划 */
    for (const [name, strokes, at] of [
      ["香蒲的叶子", "@pond~0~5~150 0,10;@reeds~0~2~40 0,10", [0, 0.1]],
      ["荷花", "@pond~0~5~150 0,10;@lotus~0~2~46 0,10", [0, 0.1]],
    ]) {
      await put(p, strokes);
      await slide(p, [at[0] - 0.35, 0.12, at[1]], [at[0] + 0.35, 0.12, at[1]], 14);
      await away(p);
      const alone = await p.evaluate(async () => {
        /* 把手划出来的那一份抹掉，只剩秆子自己的 */
        const s = demo.waters.swell;
        s.calm();
        await tick.pass(500);
        return !!s.a;
      });
      const [k] = await waves(p, [[at[0], at[1], 0.45]]);
      check(`${name}一晃，脚边起波`, alone && k > 0.01, k.toFixed(3));
    }

    const flats = await units(p, "boat");
    check("荷花贴着水的叶子也浮着晃", flats.length >= 3 && flats.every((u) => u.wet), flats.length);

    const windy = async (wind) => {
      await put(p, "@pond~0~5~150 0,10;@reeds~0~2~40 0,10;@lotus~0~2~46 40,40", {
        "scene.wind": true,
        "settings.wind": wind,
      });
      return p.evaluate(async () => {
        /* 刚摆下时一颤，也推得起一点波：先等它平 */
        for (let i = 0; i < 900 && demo.waters.swell.awake && !demo.life.gale; i++) await tick.step();
        let n = 0;
        for (let i = 0; i < 300; i++) {
          await tick.step();
          if (demo.waters.swell.awake) n++;
        }
        return n / 300;
      });
    };
    const [breeze, gale] = [await windy(0.12), await windy(0.4)];
    check("微风里水面不冒圈", breeze === 0, breeze.toFixed(2));
    check("大风里冒", gale > 0.3, gale.toFixed(2));
    await p.close();
  },
);
