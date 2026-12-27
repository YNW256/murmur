/** 各在各的地方：返回时回到刚才看到的那里；加载图标只在两处；性能面板放不下就自己收，不压着别的 */
import { check, open, suite } from "./kit.mjs";

const PHONE = { width: 420, height: 786, hasTouch: true, isMobile: true },
  kit = async (more = {}) => {
    const p = await open({ ...PHONE, ...more });
    return {
      p,
      ev: (f, a) => p.evaluate(f, a),
      wait: (ms) => p.waitForTimeout(ms),
      /** 等到 f 成立，最多三秒 */
      until: (f, a) =>
        p
          .waitForFunction(f, a, { timeout: 3000 })
          .then(() => true)
          .catch(() => false),
    };
  };
const near = (y) => Math.abs(document.querySelector("#list").scrollTop - y) < 3,
  slide = (y) => (document.querySelector("#list").scrollTop = y);

await suite(
  { title: "各在各的地方", together: 2 },
  async () => {
    const { ev, wait, until } = await kit();
    await ev(() => demo.openBook("env"));
    await wait(900);
    await ev(slide, 190);
    await wait(200);
    /* 目录有多长，滑得到多远，照实际的算 */
    const at = await ev(() => document.querySelector("#list").scrollTop);
    check("设置：目录滑得动", at > 40, at);
    await ev(() => {
      [...document.querySelectorAll("#list .sect button")].find((b) => b.textContent === "画质").click();
    });
    check("设置：进一节，从头看", await until(near, 0));
    await wait(500);
    await ev(() => document.querySelector(".climb").click());
    check("设置：返回，还在刚才那里", await until(near, at));
    await ev(() => demo.closeBook());
    await wait(900);
    await ev(() => demo.openBook("env"));
    check("收起再打开，还在那里", await until(near, at));

    await ev(() => demo.openBook("album"));
    check(
      "预设：一打开，亮着的是头一组",
      await until(
        () =>
          document.querySelector('#hops [aria-pressed="true"]') === document.querySelector("#hops button"),
      ),
    );
    await wait(600);
    await ev(slide, 1500);
    await wait(400);
    const first = () => {
        const top = document.querySelector("#list").getBoundingClientRect().top,
          c = [...document.querySelectorAll("#list .card")].find(
            (c) => c.getBoundingClientRect().bottom > top + 1,
          );
        return c.textContent + Math.round((c.getBoundingClientRect().top - top) / 4);
      },
      was = await ev(first);
    await ev(() => demo.openBook("env"));
    await wait(800);
    await ev(() => demo.openBook("album"));
    await wait(900);
    check("预设：去了设置再回来，还是那几张", (await ev(first)) === was);

    await ev(() => {
      demo.enterMode("build", true);
      demo.cardOf("cottage");
    });
    await wait(900);
    await ev(slide, 260);
    await wait(200);
    await ev(() => [...document.querySelectorAll("#hops button")].at(-1).click());
    await wait(600);
    await ev(() => document.querySelector(".climb").click());
    check("参数卡：返回，还在刚才那里", await until(near, 260));
    check(
      "参数卡：刚才进的那个部位还露着",
      await ev(
        () =>
          [...document.querySelectorAll("#hops button")].at(-1).getBoundingClientRect().right <= innerWidth,
      ),
    );
    await ev(() => demo.cardOf("mossy-stone"));
    await wait(500);
    check("参数卡：换了一件，从头看", await until(near, 0));
  },
  async () => {
    const { ev, wait } = await kit(),
      tell = (on, ready) =>
        ev(
          ([on, ready]) => {
            for (const f of demo.pending.onChange) f({ on, ready });
          },
          [on, ready],
        ),
      where = () =>
        ev(() => {
          const e = document.querySelector("#loading");
          if (!e) return "";
          return e.closest(".card") ? "卡片" : e.closest("#side") ? "按钮" : "别处";
        });
    await wait(500);
    check(
      "加载图标：刚开始不闪出来",
      await ev(async () => {
        for (const f of demo.pending.onChange) f({ on: true, ready: 0.2 });
        const t = performance.now();
        await new Promise((r) => setTimeout(r, 100));
        /* 电脑忙，一百毫秒睡成了两百多，就不算数 */
        return performance.now() - t > 220 || !document.querySelector("#loading");
      }),
    );
    await wait(400);
    check("加载图标：没有卡片，就在“预设”按钮上", (await where()) === "按钮");
    check(
      "加载图标：单色",
      await ev(() => {
        const inks = [...document.querySelectorAll("#loading span i")].map(
          (e) => getComputedStyle(e).backgroundColor,
        );
        return inks.length === 5 && new Set(inks).size === 1;
      }),
    );
    await ev(() => demo.openAbout());
    await wait(200);
    await tell(true, 0.6);
    check("加载图标：简介里不出来", (await where()) === "");
    await tell(false, 1);
    await ev(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    await wait(1300);
    await ev(() => demo.openBook("album"));
    await wait(900);
    await ev(() => {
      document.querySelectorAll("#list .card:not(.roll) > button:first-child")[1].click();
      for (const f of demo.pending.onChange) f({ on: true, ready: 0.4 });
    });
    await wait(400);
    /* 真的那一次早就备好了的话，图标已经收了，也对 */
    check("加载图标：点了卡片，就在那张卡片上", ["卡片", ""].includes(await where()), await where());
    await tell(false, 1);
    check("加载图标：备好就收", (await where()) === "");
  },
  ...["zh-CN", "en-US"].map((locale) => async () => {
    const { ev, wait, until } = await kit({ locale }),
      tag = locale.slice(0, 2) + " ",
      free = () => {
        const g = document.querySelector("#gauge").getBoundingClientRect(),
          bad = [
            ...document.querySelectorAll(
              "#tools button, #side button, #quick, #bench .shell, #book, .bubble.on",
            ),
          ]
            .filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width && r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top;
            });
        return !bad.length && g.top >= 0 && g.right <= innerWidth && g.bottom <= innerHeight;
      };
    await ev(() => {
      demo.set("quality.gauge", true, true);
      demo.enterMode("build", true);
    });
    await wait(1500);
    check(
      tag + "性能胶囊和左下角那几颗在一条线上",
      await ev(() => {
        const [a, b] = ["#gauge", "#quick"].map(
          (q) => document.querySelector(q).getBoundingClientRect().bottom,
        );
        return Math.abs(a - b) < 1;
      }),
    );
    await ev(() => demo.enterMode("play", true));
    await wait(700);
    await ev(() => document.querySelector("#gauge .flip").click());
    await wait(700);
    await ev(() => document.querySelector("#gauge .grip").click());
    await wait(900);
    await ev(() => [...document.querySelectorAll("#gauge .peeks button")][1].click());
    await wait(900);
    check(
      tag + "性能面板拉开，里头的都在框里",
      await ev(() => {
        const g = document.querySelector("#gauge").getBoundingClientRect();
        return [...document.querySelectorAll("#gauge .more *")].every((e) => {
          const r = e.getBoundingClientRect();
          return !r.width || (r.right <= g.right - 8 && r.bottom <= g.bottom - 4);
        });
      }),
    );
    await ev(() => [...document.querySelectorAll("#gauge .peeks button")][1].click());
    await ev(() => demo.openBook("album"));
    check(tag + "打开预设：性能面板自己收小，谁也不压", await until(free));
    await wait(700);
    check(tag + "收小了，没有整个不见", await ev(() => document.querySelector("#gauge").offsetHeight > 100));
    await ev(() => demo.closeBook());
    check(
      tag + "关掉预设：长回原来那么大",
      await until(() => document.querySelector("#gauge").classList.contains("deep")),
    );
  }),
);
