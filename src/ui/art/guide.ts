/** 操作卡上的手势动画：触控板、鼠标、手机各一套。96×64 格，动的部分在 style.css 里。
 *  一轮都是：手悬着 → 按下去（亮一圈）→ 拖 → 抬起来 → 回到开头。关了动画时停在按下、拖出一截的样子 */
import { C, G, O, P, R, S, blade, box, clip, headPath, many, tree } from "./kit";
import { handAt, tapHand } from "./hand";

const svg = (cls: string, d: string) =>
  `<svg class="gd ${cls}" viewBox="0 0 96 64" aria-hidden="true">${d}</svg>`;
const g = (cls: string, d: string) => `<g class="${cls}">${d}</g>`;
/** 按下去的颜色：圈、亮起来的键、拖出来的印子 */
const HOT = "#efa636";
/** 指尖底下亮起来的一圈 */
const ring = (x: number, y: number, r = 9.5, c = HOT) =>
  g("rg", O(x, y, r, c, r, 0.32) + O(x, y, r * 0.62, c, r * 0.62, 0.45));
/** 手机屏幕是绿的，圈用亮的才看得见 */
const spot = (x: number, y: number, r = 8.5) =>
  ring(x, y, r, "#fffbd8").replace(/opacity="0\.32"/, 'opacity="0.55"');
/** 一只手，指尖在 (x,y)。dn 那层管按下、抬起 */
const hand = (how: "one" | "two" | "open", x: number, y: number, k = 0.74) =>
  g("dn", G(tapHand(how), `translate(${x} ${y}) rotate(-24) scale(${k})`));
/** 拖出来的一道印子，跟着手长出来 */
const trail = (d: string) =>
  `<path class="tr" d="${d}" pathLength="1" fill="none" stroke="${HOT}" stroke-width="4.4" stroke-linecap="round" opacity=".55"/>`;
const pad =
  `<rect x="8" y="6" width="74" height="54" rx="10" fill="${C.creamD}"/>` +
  `<rect x="8" y="5" width="74" height="51" rx="10" fill="#fffdf3"/>`;
/** 手机，里面放一屏东西 */
const phone = (inner: string) =>
  `<rect x="26" y="2" width="36" height="60" rx="8" fill="#4a5f43"/>` +
  clip(box(29, 6, 30, 52, 5), `<rect x="29" y="6" width="30" height="52" fill="${C.grassL}"/>` + inner);
/** 鼠标，which 是会亮起来的那个键 */
const mouse = (which: "left" | "right" | "wheel") =>
  `<rect x="32" y="8" width="32" height="50" rx="16" fill="${C.creamD}"/><rect x="32" y="5" width="32" height="50" rx="16" fill="#fffdf3"/>` +
  (which === "wheel"
    ? ""
    : g(
        "key",
        P(
          which === "left"
            ? "M46.500 5.100A16 16 0 0 0 32 21V27H46.500Z"
            : "M49.500 5.100A16 16 0 0 1 64 21V27H49.500Z",
          HOT,
        ),
      )) +
  S("M33 27.500H63", C.creamD, 1.8) +
  (which === "wheel" ? g("key", S("M48 12.500V21.500", HOT, 6)) : S("M48 13V21", "#cfc4a0", 5));
/** 一排草。手从左往右匀速走，走到哪片，哪片就弯：指尖在 x 处是一轮里的第几成，见 gd-over */
const lawn = many(9, (i, k) => {
  const x = 7 + k * 82,
    at = ((x + 34) / 152) * 0.86;
  return `<g class="bl" style="animation-delay:${((at - 0.3) * 3.8).toFixed(2)}s">${blade(x, 67, 27 + R(i + 2) * 9, 12, [-4, 3, 5, -3, 4, -4, 5, -2, 4][i], [C.grass, C.grassD, C.grassL][i % 3])}</g>`;
});
/** 会拖动的一层：拖到 (dx,dy) */
const drag = (dx: number, dy: number, d: string) => `<g class="mv" style="--x:${dx}px;--y:${dy}px">${d}</g>`;
const petal = P("M0 0C-4.500-3-4.500-9.500 0-10C4.500-9.500 4.500-3 0 0Z", C.pink);
/** 屏幕里的一朵花，手怎么动它就怎么动 */
const bloom = (x: number, y: number) =>
  many(5, (i) => G(petal, `translate(${x} ${y}) rotate(${i * 72})`)) + O(x, y, 3, C.sun);
const small = (d: string) => G(d, "translate(48 32) scale(.88) translate(-48 -32)");

export type Way = "pad" | "mouse" | "finger";
const petting = lawn + g("mv", handAt("pet", 0, 39, 0.76, -8));
export const guide: Record<string, Partial<Record<Way, string>>> = {
  touch: {
    pad: svg("touch", petting),
    mouse: svg("touch", petting),
    /* 手机上是一根手指 */
    finger: svg(
      "touch",
      lawn + g("mv", ring(0, 37, 8.5) + G(tapHand("one"), "translate(0 37) rotate(-58) scale(.72)")),
    ),
  },
  pan: {
    pad: svg("pan", pad + trail("M22 38L50 20") + drag(28, -18, ring(22, 38) + hand("one", 22, 38))),
    mouse: svg("pan", drag(16, -5, G(small(mouse("left")), "translate(-8 3)"))),
    /* 拇指食指张开着拖：屏幕里的跟着走 */
    finger: svg(
      "pan grab",
      phone(drag(9, -8, bloom(37, 33))) +
        drag(9, -8, g("dn", G(tapHand("open", spot), "translate(46 25) rotate(-24) scale(.82)"))),
    ),
  },
  turn: {
    pad: svg(
      "turn",
      pad + trail("M20 32H50") + drag(30, 0, ring(20, 34, 8) + ring(27, 30.5, 8) + hand("two", 20, 34)),
    ),
    mouse: svg("turn", drag(18, 0, G(small(mouse("right")), "translate(-9 0)"))),
    /* 拇指食指捏着，手腕一扭，屏幕里的跟着转 */
    finger: svg(
      "turn twist",
      phone(g("tw", bloom(41, 28))) +
        g("tw far", G(tapHand("open", spot), "translate(48 22) rotate(-24) scale(.82)")),
    ),
  },
  zoom: {
    pad: svg("zoom", pad + G(tapHand("open", ring), "translate(44 19) rotate(-24) scale(.82)")),
    mouse: svg(
      "wheel",
      G(small(mouse("wheel")), "translate(-12 0)") +
        g("up", P(headPath(74, 12, -90, 5), HOT) + S("M74 24V27", HOT, 5)) +
        g("lo", P(headPath(74, 52, 90, 5), HOT) + S("M74 37V40", HOT, 5)),
    ),
    finger: svg(
      "zoom",
      phone(g("gr", bloom(41, 25))) + G(tapHand("open", spot), "translate(52 21) rotate(-24) scale(.82)"),
    ),
  },
  /* 一根手指斜着拖：左右、上下一起转，地平线跟着斜斜地挪 */
  tilt: {
    finger: svg(
      "pan",
      phone(
        P("M29 6H59V58H29Z", "#cfe8e6") +
          drag(8, -9, P("M12 43Q44 38 76 43V76H12Z", C.grass) + tree(35, 43, 10, 4.4) + bloom(49, 54)),
      ) + drag(-10, 13, spot(48, 18) + hand("one", 48, 18)),
    ),
  },
};
/** 左上角的问号 */
const MARK = `<path d="M10.200 11.600C10.200 8 12.800 5.600 16.200 5.600S22 7.900 22 11.200C22 15.400 16.300 15.600 16.300 20" fill="none" stroke="currentColor" stroke-width="3.800" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16.300" cy="26.200" r="2.400" fill="currentColor"/>`;
export const help = `<svg viewBox="0 0 32 32" aria-hidden="true">${MARK}</svg>`;
/** 底栏上的那一格，手机上用 */
export const ask = `<svg viewBox="0 0 64 64" aria-hidden="true">${O(32, 34, 25, C.creamD) + O(32, 32, 25, C.cream)}<g transform="translate(12.500 12) scale(1.200)" color="#3e5a37">${MARK}</g></svg>`;
