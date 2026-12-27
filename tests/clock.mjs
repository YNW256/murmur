/** 把网页的钟接过来，一帧一帧推着走：每帧正好六十分之一秒，和电脑忙不忙无关，两次结果一样。看“变的那一下”用 */

/** 接过来。接管以后画面不再自己动，要用下面几个推 */
export const freeze = (p) =>
  p.evaluate(() => {
    const real = performance.now.bind(performance),
      later = window.setTimeout.bind(window),
      queue = new Map(),
      W = 400,
      H = 256,
      x = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true });
    let now = real(),
      id = 1e6;
    performance.now = () => now;
    window.requestAnimationFrame = (f) => (queue.set(++id, f), id);
    window.cancelAnimationFrame = (i) => queue.delete(i);
    /* look 是刚画完就要看的：等一下再看，画布已经被清掉了 */
    const step = async (look) => {
        now += 1000 / 60;
        const due = [...queue];
        queue.clear();
        for (const [, f] of due) f(now);
        look?.();
        /* 后台在画地面，给它一点真的时间 */
        await new Promise((r) => later(r, demo.ground.waiting ? 4 : 0));
      },
      small = () => {
        x.drawImage(demo.stage.canvas, 0, 0, W, H);
        return x.getImageData(0, 0, W, H).data;
      },
      apart = (a, b) => {
        let s = 0;
        for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
        return s / (W * H * 3);
      };
    window.tick = {
      step,
      /** 过这么多毫秒 */
      async pass(ms) {
        for (let t = 0; t < ms; t += 1000 / 60) await step();
      },
      /** 一直推到全停稳。推了一千多帧还没停就算没停稳 */
      async settle() {
        for (let i = 0, quiet = 0; i < 1500; i++) {
          await step();
          quiet = demo.settled() ? quiet + 1 : 0;
          if (quiet > 12) return true;
        }
        return false;
      },
      /**
       * 把一个数在 a、b 之间拨来拨去，画面跟不跟着变：变、没变、自己在动（两遍 a 就不一样）。
       * 偶尔有一个像素正好卡在两级颜色中间，什么都没动，再画一遍也会差一级；所以有一轮没变就是没变，真变了的每一轮都变
       */
      async differs(path, a, b) {
        let said = "自己在动";
        for (let i = 0; i < 3; i++) {
          const shots = [];
          for (const v of [a, b, a]) {
            demo.set(path, v);
            await tick.settle();
            shots.push(demo.still());
          }
          if (shots[0] === shots[1] || shots[1] === shots[2]) return "没变";
          if (shots[0] === shots[2]) said = "变";
        }
        return said;
      },
      /** 省着画的那几份着色器在后台编，编好才换上：等全换上。量快慢、比画面之前叫一次 */
      async dressed() {
        const { stage, lean } = demo;
        stage.warmed = true;
        if (lean) lean.rush = true;
        for (let i = 0; i < 400 && (i < 4 || stage.brewing || lean?.busy); i++) {
          stage.requestRender();
          await step();
          await new Promise((r) => later(r, 30));
        }
      },
      /** 记住眼前这一刻，下次 film 从它比起：中间要用真的鼠标点一下时用 */
      mark() {
        demo.stage.render();
        this.from = small();
      },
      /** 每一帧和上一帧平均差几级。acts 是 [第几帧, 做什么] */
      async film(acts, frames) {
        __eyes.open = true;
        if (!this.from) this.mark();
        const out = [];
        let was = this.from;
        this.from = undefined;
        for (let i = 0; i < frames; i++) {
          for (const [n, f] of acts) if (n === i) (0, eval)(f);
          demo.stage.requestRender();
          await step(() => {
            const is = small();
            out.push(apart(is, was));
            was = is;
          });
        }
        __eyes.open = false;
        return out;
      },
      /** 停稳以后的样子，一个像素不缩 */
      async portrait() {
        const ok = await this.settle(),
          { things, waters, toy, lens, stage } = demo;
        toy.smooth();
        lens.look([3.35, 4.1, 6.45], [0, -0.05, 0.1], true);
        await this.pass(200);
        /* 远近换级的线来去错开一点，所以跟镜头怎么走过来的有关：都从同一级重新挑 */
        things.force = 1;
        things.flush();
        stage.render();
        things.force = undefined;
        things.flush();
        /* 水纹走到哪了也停在同一刻 */
        waters.maps.uPoolGo.value.x = waters.past.maps.uPoolGo.value.x = 7;
        demo.still();
        const c = stage.canvas,
          o = new OffscreenCanvas(c.width, c.height).getContext("2d", { willReadFrequently: true });
        o.drawImage(c, 0, 0);
        return { ok, px: o.getImageData(0, 0, c.width, c.height).data };
      },
      /** 有几个像素差两级以上 */
      unlike(a, b) {
        let n = 0;
        for (let i = 0; i < a.length; i += 4)
          if (Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))) > 2) n++;
        return n;
      },
    };
  });
/** 哪一帧突然变得比前后都多：返回多出来最多的那一帧，多出几级 */
export const jump = (d) => {
  let most = { frame: -1, over: 0, of: 0 };
  d.forEach((v, i) => {
    const near = d.slice(Math.max(0, i - 4), i + 5).sort((a, b) => a - b),
      over = v - near[near.length >> 1];
    if (over > most.over) most = { frame: i, over, of: v };
  });
  return most;
};
