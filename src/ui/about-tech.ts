/**
 * 简介的“技术”那一页：五样都在同一处场景上演，点哪样当场就换，不用等。
 * 线框和按级别上色见 engine/xray.ts，读数见 engine/gauge.ts，都是真的；离开就全收掉
 */
import { lang } from "./lang/lang";
import { clone, type Doc } from "../app/doc";
import { clock, flow, hush, restart, rouse } from "../app/light";
import * as T from "three";
import { gauge, land, lens, meadow, now, rehearsal, stage, xray } from "../app/world";
import type { Reading } from "../engine/gauge";
import { calm, inOut, play, tween } from "../engine/motion/tween";
import type { XrayKind } from "../engine/xray";
import { SCENES, sceneOf } from "../scenes";
import { marks } from "./art/about";
import { skies, type Sky } from "./art/signs";
import {
  about,
  each,
  fitted,
  his,
  later,
  offer,
  onStrike,
  pane,
  peer,
  put,
  still,
  type View,
} from "./about-window";
import { fmt } from "./clock";
import { button, clamp, el } from "./dom";
import { porthole } from "./panel";

/** 五样共用的那一处：有石头有木头，有近有远，城门口挂着灯，下雪、天黑都好看 */
/** 摆件里的“面数”说的是有几个侧面，这里是三角形，英文是两个词 */
const FACES = lang === "zh" ? "面数" : "Faces";
const scene = () => sceneOf("m-castle") ?? SCENES[0];
let doc: Doc | undefined;
export const techDoc = () => {
  if (doc) return doc;
  doc = clone(scene().doc);
  doc.scene.ball = false;
  return doc;
};
export const techView = () => fitted(scene().look);

/* ---------- 镜头 ---------- */
/** 从看着的那一点说：多远、绕到哪边、低头多少 */
type Orbit = { aim: number[]; far: number; yaw: number; pitch: number };
const orbitOf = ([from, to]: View): Orbit => {
  const [x, y, z] = from.map((v, i) => v - to[i]),
    far = Math.hypot(x, y, z);
  return { aim: to, far, yaw: Math.atan2(x, z), pitch: Math.asin(y / far) };
};
/** 眼前真正的镜头。lens.view 是它要去的地方，还没走到的时候不能拿来接着走。高低从脚下的地算起 */
const orbitNow = () => {
  const aim = new T.Vector3();
  lens.aim(aim);
  const low = land.height(aim.x, aim.z);
  return orbitOf([stage.camera.position, aim].map(({ x, y, z }) => [x, y - low, z]) as unknown as View);
};
const aimAt = ({ aim, far, yaw, pitch }: Orbit) =>
  lens.look(
    [
      aim[0] + Math.sin(yaw) * Math.cos(pitch) * far,
      aim[1] + Math.sin(pitch) * far,
      aim[2] + Math.cos(yaw) * Math.cos(pitch) * far,
    ],
    aim,
    true,
  );
const blend = (a: Orbit, b: Orbit, k: number): Orbit => {
  const m = (p: number, q: number) => p + (q - p) * k;
  return {
    aim: a.aim.map((v, i) => m(v, b.aim[i])),
    /* 远近按倍数走，拉远才匀 */
    far: a.far * (b.far / a.far) ** k,
    yaw: m(a.yaw, b.yaw),
    pitch: m(a.pitch, b.pitch),
  };
};
/** 镜头一直照着 way 走，先花 ms 毫秒从眼前过去。他自己拖了镜头就让给他 */
const roam = (way: (t: number) => Orbit, ms = 1600) => {
  if (calm) return aimAt(way(0));
  const from = orbitNow();
  each((t) => {
    if (his.view) return false;
    aimAt(blend(from, way(t), inOut(Math.min(1, (t * 1000) / ms))));
  });
};
/** 回到这处场景自己的镜头。刚换过来的，开场时自己会走到，不用管 */
const settle = (fresh: boolean) => {
  if (fresh) return peer(scene().look);
  const to = orbitOf(techView());
  roam(() => to, 1100);
};
/** 台上换成 d，换好了再开始演。fresh 是不是刚从别的页翻过来 */
const stageAs = (d: Doc, then: (fresh: boolean) => void) => {
  const fresh = !staged;
  staged = true;
  /* 时间自己走过的，要走回这一处的钟点 */
  if (strayed) restart();
  put(d, () => then(fresh), strayed);
  strayed = false;
  if (fresh) settle(true);
};
let staged = false,
  strayed = false;
/** 翻走了：下次再来要重新开场 */
export const leaveTech = () => {
  staged = false;
};

/* ---------- 透视 ---------- */
/** 盖上去、收回来都是慢慢的。到 1 才算全露出来 */
let veil = 0,
  stopVeil = () => {},
  closing = 0;
const lay = (k: number, kind: XrayKind) => {
  veil = xray.shown = k;
  if (kind === "level") meadow.tint = k;
  stage.requestRender();
};
const fade = (to: 0 | 1, kind: XrayKind, ms: number, done?: () => void) => {
  stopVeil();
  const from = veil;
  stopVeil = tween(ms, (t) => lay(from + (to - from) * t, kind), done);
};
/** 线框要的纸，就是界面这一刻的纸 */
const paperNow = () =>
  xray.paper.set(getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#fbfdff");
/** 透视备好了就叫 then。着色器在后台编，这时候台上照旧 */
const see = (kind: XrayKind, then: () => void) => {
  const on = still(),
    open = () => {
      if (!on()) return;
      xray.open(kind);
      /* 线框有自己的十来份着色器：头一回用要现备，台上先静下来 */
      if (rehearsal.cold) hush();
      each(() => {
        if (!xray.ready) return stage.requestRender();
        rouse(now.here.scene);
        then();
        return false;
      });
    };
  /* 上一样还没淡完，等它一下 */
  if (performance.now() < closing) later(closing - performance.now() + 30, open);
  else open();
  onStrike(() => {
    rouse(now.here.scene);
    if (veil < 0.01) {
      stopVeil();
      lay(0, kind);
      return xray.close();
    }
    closing = performance.now() + 240;
    fade(0, kind, 220, () => xray.close());
  });
};

/* ---------- 线框：一条线扫过去，能拖 ---------- */
const split = button("split", `<i>${marks.slide}</i>`, "");
split.setAttribute("role", "slider");
split.setAttribute("aria-label", "线框和成品的分界");
split.setAttribute("aria-valuemin", "0");
split.setAttribute("aria-valuemax", "100");
pane.append(split);
let line = 1,
  held = false;
const slideTo = (k: number) => {
  line = clamp(k, 0, 1);
  const { x, w } = porthole;
  split.style.translate = `${(line * w).toFixed(1)}px`;
  split.setAttribute("aria-valuenow", String(Math.round(line * 100)));
  xray.cut.left = x + line * w;
  xray.cut.right = x + w;
  stage.requestRender();
};
split.addEventListener("pointerdown", (e) => {
  held = true;
  split.setPointerCapture(e.pointerId);
  const from = e.clientX - line * porthole.w,
    move = (e: PointerEvent) => slideTo((e.clientX - from) / porthole.w),
    up = () => split.removeEventListener("pointermove", move);
  split.addEventListener("pointermove", move);
  split.addEventListener("pointerup", up, { once: true });
  split.addEventListener("pointercancel", up, { once: true });
});
split.addEventListener("keydown", (e) => {
  const by = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key];
  if (!by) return;
  e.stopPropagation();
  held = true;
  slideTo(line + by);
});
/* 窗变大变小了，线还在原来那个比例上 */
addEventListener("resize", () =>
  requestAnimationFrame(() => split.classList.contains("on") && slideTo(line)),
);
const wire = () =>
  stageAs(techDoc(), (fresh) => {
    if (!fresh) settle(false);
    offer();
    held = false;
    see("wire", () => {
      paperNow();
      lay(1, "wire");
      slideTo(1);
      split.classList.add("on");
      onStrike(() => split.classList.remove("on"));
      if (calm) return slideTo(0.5);
      /* 从右往左扫一遍，停在当中，再慢慢来回 */
      each((t) => {
        if (held) return false;
        const sweep = 1 - 0.68 * inOut(Math.min(1, t / 2.4)),
          sway = t < 2.4 ? 0 : 0.34 * (0.5 - 0.5 * Math.cos((t - 2.4) * 0.62));
        slideTo(sweep + sway);
      });
    });
  });

/* ---------- 远近分级：拉远又推近，看着面数变 ---------- */
/** 和画面上涂的一样：近、中、远、最远 */
const INKS = ["#9fe08c", "#f8d95e", "#f5a35c", "#f08ab4"],
  wan = (n: number) => (n < 1e4 ? String(Math.round(n)) : (n / 1e4).toFixed(n < 1e5 ? 1 : 0) + " 万"),
  /** 镜头里这一片要是全用最细的草，有多少个面。一平方米约 517 片，一片 19 个面 */
  whole = () => meadow.stats.seen * 517 * techDoc().settings.density * 19;
const level = () =>
  stageAs(techDoc(), () => {
    const n = el("b", "num"),
      all = el("b", "num"),
      row = el("div", "row"),
      bar = el("u", "stack"),
      parts = INKS.map((c) => {
        const i = el("i");
        i.style.background = c;
        bar.append(i);
        return i;
      }),
      tell = () => {
        const l = xray.tally(),
          sum = l.reduce((a, b) => a + b, 0) || 1;
        n.textContent = wan(sum);
        /* 零头不写，免得跟着镜头乱跳 */
        all.textContent = `${Math.max(1, Math.round(whole() / 1e6)) * 100} 万`;
        parts.forEach((p, i) => (p.style.flexGrow = String(l[i] / sum)));
      };
    row.append(el("span", "", FACES), n, el("span", "", "不分级"), all);
    offer("faces", row, bar);
    let told = 0;
    each((t) => {
      if (t - told < 0.1 && told) return;
      told = t;
      tell();
    });
    see("level", () => fade(1, "level", 700));
    /* 先一路退到看得见整片坡，再推到城门跟前，来回走 */
    const near: Orbit = { aim: [-0.05, 0.7, 0.4], far: 6, yaw: 0.1, pitch: 0.16 },
      out: Orbit = { aim: [-0.2, 0.2, -2.4], far: 31, yaw: 0.2, pitch: 0.46 };
    roam((t) => blend(near, out, 0.5 - 0.5 * Math.cos(1.5 + Math.max(0, t - 0.8) * 0.36)), 1600);
  });

/* ---------- 实时数据 ---------- */
const data = () =>
  stageAs(techDoc(), () => {
    const big = el("b", "big"),
      ink = el<HTMLCanvasElement>("canvas"),
      facts = (
        [
          ["每帧", (r: Reading) => `${r.ms.toFixed(1)} 毫秒`],
          [FACES, (r: Reading) => wan(r.tris)],
          ["绘制", (r: Reading) => `${r.calls} 次`],
        ] as const
      ).map(([name, of]) => {
        const e = el("p", "", `<span>${name}</span>`),
          v = el("b", "num", "—");
        e.append(v);
        return { e, tell: (r: Reading) => (v.textContent = of(r)) };
      }),
      head = el("div", "head"),
      row = el("div", "facts");
    head.append(big, el("span", "", "帧每秒"), ink);
    row.append(...facts.map((f) => f.e));
    offer("data", head, row);
    const x = ink.getContext("2d")!,
      k = Math.min(3, devicePixelRatio),
      { clientWidth: W, clientHeight: H } = ink;
    ink.width = W * k;
    ink.height = H * k;
    x.scale(k, k);
    let main = "";
    onStrike(
      gauge.watch({
        read(r) {
          main = getComputedStyle(acts()).getPropertyValue("--main").trim();
          big.textContent = String(Math.round(r.fps));
          for (const f of facts) f.tell(r);
        },
        frame() {
          curve(x, W, H, main || "#57bd86");
        },
      }),
    );
    const home = orbitOf(techView());
    roam((t) => ({ ...home, yaw: home.yaw + 0.42 * Math.sin(t * 0.24) }), 1400);
  });
const acts = () => pane.querySelector(".acts")!;
/** 最近两秒每一帧隔了多久，和性能面板里那条是同一份数 */
const curve = (x: CanvasRenderingContext2D, W: number, H: number, ink: string) => {
  const { trace } = gauge,
    top = 40,
    pts: [number, number][] = [];
  x.clearRect(0, 0, W, H);
  for (let i = trace.length - 1, t = 0; i >= 0 && t < 2000; t += trace[i--])
    pts.push([W - (t / 2000) * W, H - 3 - (Math.min(trace[i], top) / top) * (H - 6)]);
  if (pts.length < 2) return;
  x.beginPath();
  x.moveTo(...pts[0]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  x.lineWidth = 2.4;
  x.lineJoin = x.lineCap = "round";
  x.strokeStyle = ink;
  x.stroke();
  x.lineTo(pts.at(-1)![0], H);
  x.lineTo(W, H);
  const wash = x.createLinearGradient(0, H * 0.3, 0, H);
  wash.addColorStop(0, ink + "40");
  wash.addColorStop(1, ink + "00");
  x.fillStyle = wash;
  x.fill();
};

/* ---------- 昼夜 ---------- */
const skyAt = (h: number): Sky => (h < 5 || h > 19.2 ? "night" : h < 7 || h > 16.8 ? "low" : "day");
const light = () =>
  stageAs(techDoc(), (fresh) => {
    if (!fresh) settle(false);
    const face = el("i", "face"),
      n = el("b", "num"),
      track = el("u", "day"),
      dot = el("i");
    track.append(dot);
    offer("hours", face, n, track);
    const tell = (h: number) => {
      const s = skyAt(h);
      if (face.dataset.id !== s) {
        const first = !face.dataset.id;
        face.dataset.id = s;
        face.innerHTML = skies[s];
        if (!first) play(face.firstElementChild!, { scale: 0.4, rotate: "-40deg" });
      }
      n.textContent = fmt(Math.floor(h * 6) / 6);
      dot.style.left = (h / 24) * 100 + "%";
    };
    tell(clock.hour);
    clock.onHour.add(tell);
    /* 一天半分钟，走给他看 */
    const { speed, minutes, on } = flow;
    Object.assign(flow, { on: true, held: false, speed: 1, minutes: 0.6 });
    onStrike(() => {
      clock.onHour.delete(tell);
      /* 当场停住，不让它再滑一小段：滑稳了会把停在的钟点记进他自己的场景里，见 time.ts */
      Object.assign(flow, { on, held: about.on, speed, minutes, pace: 0 });
      strayed = true;
    });
  });

/* ---------- 天气 ---------- */
const AIRS: [Sky, string, (d: Doc) => void][] = [
  ["day", "晴", () => {}],
  ["rain", "雨", (d) => (d.weather.rain = 0.6)],
  [
    "snow",
    "雪",
    (d) => {
      d.weather.snow = 0.6;
      d.look.snow = 0.8;
    },
  ],
];
const air = () =>
  stageAs(techDoc(), (fresh) => {
    if (!fresh) settle(false);
    let auto = true;
    const pick = (i: number) => {
        const d = clone(techDoc());
        AIRS[i][2](d);
        list.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
        put(d);
        if (auto) later(i ? 7000 : 4200, () => auto && pick((i + 1) % AIRS.length));
      },
      list = AIRS.map(([sky, name], i) =>
        button("", `<i>${skies[sky]}</i><span>${name}</span>`, name, () => {
          auto = false;
          pick(i);
        }),
      );
    offer("weathers", ...list);
    pick(1);
  });

export type Show = { id: keyof typeof marks; name: string; how: string; run: () => void };
/** 左边一样一行：一个符号、名字、最多一短句 */
export const SHOWS: Show[] = [
  { id: "wire", name: "线框", how: "网格全部由代码生成", run: wire },
  { id: "level", name: "远近分级", how: "越远面越少，换级时慢慢变形", run: level },
  { id: "data", name: "实时数据", how: "自动调整画质，稳住帧率", run: data },
  { id: "light", name: "昼夜", how: "十几个时刻连成一条曲线", run: light },
  { id: "air", name: "天气", how: "雨、雪、云、雾、结冰", run: air },
];
