import { Spring, calm, play } from "../engine/motion/tween";
import { airAt, blueAt } from "../engine/sky/day";
import * as T from "three";

/** 一整天的天色从左铺到右，白天太阳走一道弧，夜里月亮走一道弧，中间圆圆地接上。拖到哪就是几点 */
export const spots: [string, number][] = [
  ["清晨", 6.3],
  ["正午", 12],
  ["黄昏", 17.6],
  ["入夜", 19.3],
  ["夜晚", 22],
];
const VW = 336,
  VH = 92,
  FLOOR = 74;
const X = (h: number) => (h / 24) * VW,
  Y = (h: number) => {
    /* 太阳、月亮各升多高。两道弧在日出日落碰头，开个方把那里的尖角磨圆 */
    const day = h > 5.4 && h < 18.6,
      up = day
        ? 47 * Math.sin(((h - 5.4) / 13.2) * Math.PI)
        : 38 * Math.sin((((h + 24 - 18.6) % 24) / 10.8) * Math.PI);
    return FLOOR - Math.hypot(up, 11);
  };
const css = (c: T.Color) => "#" + c.getHexString();
/** 这一刻的天，从上到下三种颜色，取自画面里那一套 */
const skyAt = (h: number) => {
  const a = airAt(h, 50),
    /* 上午、下午小块背后是一张米色的纸，抬头看到的天是蓝的；中午本来就蓝，照原样 */
    day = blueAt(h) * (1 - a.noon),
    blue = new T.Color("#a9d9ee");
  return {
    top: a.top.clone().lerp(blue, day * 0.85),
    mid: a.mid.clone().lerp(blue, day * 0.4),
    low: a.low.clone(),
    night: a.night,
  };
};
const path = (a: number, b: number) => {
  let d = "";
  for (let h = a; h <= b + 1e-6; h += 0.15) d += `${d ? "L" : "M"}${X(h).toFixed(1)} ${Y(h).toFixed(1)}`;
  return d;
};
let strip = "";
/** 北斗七星：勺柄朝左，勺口朝上 */
const DIPPER: [h: number, y: number][] = [
  [20.35, 0.13],
  [20.95, 0.115],
  [21.5, 0.165],
  [22.05, 0.205],
  [22.2, 0.315],
  [23.05, 0.325],
  [23.2, 0.2],
];
/**
 * 会动的几样，全是浏览器自己挪的，不占主线程。只有“现在”这一段在动：白天云慢慢飘，夜里星星眨眼、偶尔一颗流星；
 * 时间条不在眼前的时候全停下，见 clock.css
 */
const CLOUD = `<svg viewBox="0 0 40 20"><path d="M8 19.500A6.500 6.500 0 0 1 7.400 6.600A9 9 0 0 1 24.300 4.900A7.200 7.200 0 0 1 32.700 9.300A5.200 5.200 0 0 1 33 19.500Z"/></svg>`,
  /** 几点的位置、多高、多宽（像素）、飘得多慢（秒） */
  clouds = [
    [8.6, 58, 32, 17],
    [12.5, 50, 40, 23],
    [15.7, 69, 27, 19],
  ]
    .map(
      ([h, y, w, t], i) =>
        `<i class="cloud" style="left:${((h / 24) * 100).toFixed(1)}%;top:${y}%;width:${w}px;--t:${t}s;--d:${-i * 6}s">${CLOUD}</i>`,
    )
    .join(""),
  blinks = [
    [0.7, 0.12, 0],
    [2.9, 0.25, 1.7],
    [3.9, 0.09, 3.1],
    [21.3, 0.62, 0.9],
    [22.9, 0.78, 2.4],
    [23.5, 0.52, 3.8],
  ]
    .map(
      ([h, y, d]) =>
        `<i class="blink" style="left:${((h / 24) * 100).toFixed(1)}%;top:${y * 100}%;--d:${-d}s"></i>`,
    )
    .join(""),
  extras = `<div class="extras" aria-hidden="true">${blinks}<i class="meteor"></i><i class="meteor late"></i>${clouds}</div>`;
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  /* 画完马上要读出来：不说一声就画在显卡里，读的时候要排队等它 */
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
};
/** 一整天的天色。相邻的钟点匀一匀，日出日落才不会是一道硬边；夜里那两头撒几颗星星 */
const dayStrip = () => {
  if (strip) return strip;
  const N = 96,
    [W, H] = [672, 184],
    [thin, t] = canvas(N + 1, H),
    [wide, x] = canvas(W, H),
    hours = Array.from({ length: N }, (_, i) => skyAt((i / N) * 24)),
    /** 前后各一个多小时的平均，越近算得越多 */
    soft = (i: number, k: "top" | "mid" | "low") => {
      const out = new T.Color(0, 0, 0);
      let all = 0;
      for (let d = -5; d <= 5; d++) {
        const w = 6 - Math.abs(d);
        out.add(hours[(i + d + N) % N][k].clone().multiplyScalar(w));
        all += w;
      }
      return css(out.multiplyScalar(1 / all));
    };
  for (let i = 0; i <= N; i++) {
    const g = t.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, soft(i, "top"));
    g.addColorStop(0.55, soft(i, "mid"));
    g.addColorStop(1, soft(i, "low"));
    t.fillStyle = g;
    t.fillRect(i, 0, 1, H);
  }
  /* 一刻钟一条，拉宽了就连成一片 */
  x.imageSmoothingQuality = "high";
  x.drawImage(thin, 0.5, 0, N, H, 0, 0, W, H);
  x.fillStyle = "#fff8dc";
  const star = (h: number, y: number, r: number, a: number) => {
    x.globalAlpha = a;
    x.beginPath();
    x.arc((h / 24) * W, y * H, r, 0, 7);
    x.fill();
  };
  for (let i = 0; i < 30; i++) {
    const h = (((i * 0.754877 + 0.3) % 1) * 9.6 + 19.6) % 24,
      y = 0.07 + ((i * 0.56984 + 0.1) % 1) * 0.8;
    /* 左下角写着钟点，右上角是北斗，那两处不撒 */
    if ((h < 5 && y > 0.62) || (h > 20 && y < 0.36)) continue;
    star(h, y, 1.1 + ((i * 0.27) % 1) * 1.3, Math.min(0.75, (h > 12 ? h - 19 : 5.4 - h) * 0.45));
  }
  for (const [h, y] of DIPPER) star(h, y, 2.3, 0.95);
  return (strip = wide.toDataURL());
};
export const fmt = (h: number) => {
  const m = Math.round(h * 60) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};

export type ClockUI = {
  el: HTMLElement;
  now(h: number): void;
  to(h: number): void;
  playing(on: boolean, speed: number): void;
  /** 正开着默认光：时辰条淡下去，动一下就回来 */ plain(on: boolean): void;
};
/** pick：正在拖；done：松手；jump：点了某个时候；flow：让时间走或停；speed：换一档倍速 */
export const clockUI = (
  icons: { play: string; pause: string },
  on: { pick(h: number): void; done(): void; jump(h: number): void; flow(): void; speed(): void },
): ClockUI => {
  const el = document.createElement("div");
  el.className = "clock";
  el.innerHTML = `<div class="sky" role="slider" tabindex="0" aria-label="现在几点" aria-valuemin="0" aria-valuemax="24">${extras}<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="none" aria-hidden="true"><path d="${path(0, 24)}" fill="none" stroke="#fffdf2" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".55"/></svg><i class="orb"><svg viewBox="-24 -24 48 48"><g class="su"><circle r="20" fill="#fff3c2" opacity=".42"/><circle r="13" fill="#ffd95f"/><circle cx="-3" cy="-3.500" r="7.500" fill="#ffeaa3"/></g><g class="mo"><circle r="18" fill="#fff6d6" opacity=".22"/><circle r="12" fill="#fdf0c4"/><circle cx="4" cy="-3" r="2.800" fill="#ecdca8"/><circle cx="-4" cy="3.500" r="2.200" fill="#ecdca8"/></g></svg></i><b></b></div><div class="spots"></div>`;
  const box = el.querySelector<HTMLElement>(".sky")!,
    orb = el.querySelector<HTMLElement>(".orb")!,
    su = el.querySelector<SVGElement>(".su")!,
    mo = el.querySelector<SVGElement>(".mo")!,
    label = el.querySelector("b")!,
    row = el.querySelector<HTMLElement>(".spots")!;
  box.style.backgroundImage = `url(${dayStrip()})`;
  let hour = 12,
    plain = false;
  const flowB = document.createElement("button");
  flowB.className = "go-time";
  flowB.innerHTML = icons.play;
  flowB.title = "播放、暂停  T";
  flowB.setAttribute("aria-label", "让时间自己走");
  flowB.onclick = () => {
    on.flow();
    play(flowB.firstElementChild!, { scale: 0.6 });
  };
  const speedB = document.createElement("button");
  speedB.className = "pace";
  speedB.title = "倍速  , .";
  speedB.onclick = () => {
    on.speed();
    play(speedB.firstElementChild!, { translate: "0 9px", opacity: 0 });
  };
  const run = document.createElement("div");
  run.className = "run";
  run.append(flowB, speedB);
  row.append(run);
  const paint = (h: number) => {
    hour = h;
    const moon = h < 5.4 || h > 18.6;
    orb.style.left = (X(h) / VW) * 100 + "%";
    orb.style.top = (Y(h) / VH) * 100 + "%";
    box.classList.toggle("dark", moon);
    su.style.scale = moon ? "0" : "1";
    mo.style.scale = moon ? "1" : "0";
    label.textContent = plain ? "默认光" : fmt(h);
    box.setAttribute("aria-valuenow", h.toFixed(2));
    box.setAttribute("aria-valuetext", fmt(h));
    for (const b of row.querySelectorAll<HTMLElement>("[data-h]")) {
      const d = Math.abs(h - +b.dataset.h!);
      b.classList.toggle("on", !plain && d < 0.35);
    }
  };
  for (const [n, h] of spots) {
    const b = document.createElement("button"),
      a = skyAt(h);
    b.dataset.h = String(h);
    b.innerHTML = `<i style="background:linear-gradient(${css(a.top)},${css(a.low)})"></i>${n}`;
    b.onclick = () => {
      on.jump(h);
      play(b.firstElementChild!, { scale: 0.6 });
    };
    row.append(b);
  }
  const at = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      return Math.min(23.98, Math.max(0, ((e.clientX - r.left) / r.width) * 24));
    },
    snap = (h: number) => {
      for (const [, s] of spots) if (Math.abs(h - s) < 0.18) return s;
      return h;
    };
  let drag = false;
  const s = new Spring(
    1,
    (x) => {
      orb.style.scale = String(x);
    },
    420,
    20,
  );
  box.onpointerdown = (e) => {
    if (e.button) return;
    drag = true;
    box.setPointerCapture(e.pointerId);
    s.to(1.25);
    const h = snap(at(e));
    if (Math.abs(h - hour) > 1.2 && !calm) on.jump(h);
    else {
      paint(h);
      on.pick(h);
    }
    e.preventDefault();
    box.focus({ preventScroll: true });
  };
  box.onpointermove = (e) => {
    if (!drag) return;
    const h = snap(at(e));
    if (Math.abs(h - hour) < 0.01) return;
    paint(h);
    on.pick(h);
  };
  const up = () => {
    if (!drag) return;
    drag = false;
    s.to(1);
    on.done();
  };
  box.onpointerup = up;
  box.onpointercancel = up;
  box.onkeydown = (e) => {
    const d = (
      { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 } as Record<string, number>
    )[e.key];
    if (!d) return;
    e.preventDefault();
    const h = (hour + d + 24) % 24;
    paint(h);
    on.pick(h);
    on.done();
  };
  paint(12);
  return {
    el,
    now: (h) => {
      if (!drag) paint(h);
    },
    to: (h) => {
      if (!drag) paint(h);
    },
    playing: (v, speed) => {
      const say = speed + "×";
      if (speedB.textContent !== say) speedB.innerHTML = `<span>${say}</span>`;
      speedB.setAttribute("aria-label", "倍速 " + say);
      if (flowB.getAttribute("aria-pressed") === String(v)) return;
      flowB.classList.toggle("on", v);
      flowB.setAttribute("aria-pressed", String(v));
      flowB.innerHTML = v ? icons.pause : icons.play;
    },
    plain: (v) => {
      if (v === plain) return;
      plain = v;
      el.classList.toggle("plain", v);
      paint(hour);
    },
  };
};
