import type { GroundSet } from "../params";
import { hash } from "../random";
import type { Field } from "./field";

type RGB = [number, number, number];
/** 色场坐标里的一块 */
export type Rect = { x: number; y: number; width: number; height: number };
type Canvas = HTMLCanvasElement | OffscreenCanvas;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB,
  mix = (a: RGB, b: RGB, t: number) =>
    a.map((n, i) => Math.round(n + (b[i] - n) * Math.min(1, Math.max(0, t)))) as RGB;

/** 每一格画多少像素：打底的稀，笔触的密 */
export const FINE = 48;
const ROUGH = 16;

/** 画地面的颜料：先铺一层模糊的底色，再盖两层不规则的短笔触。不画影子，也不画光 */
export const paintGround = (canvas: Canvas, g: GroundSet, field: Field, window: Rect) => {
  const green = rgb(g.grass),
    dark = rgb(g.grassDark),
    light = rgb(g.grassLight),
    soil = rgb(g.soil),
    soilDark = mix(soil, [155, 103, 83], 0.32),
    soilLight = mix(soil, [255, 236, 187], 0.65);
  const colour = (x: number, y: number, grass: boolean, grain = 0) => {
    const tone = field.tone(x, y) + grain;
    return mix(
      grass ? green : soil,
      grass ? (tone < 0 ? dark : light) : tone < 0 ? soilDark : soilLight,
      Math.abs(tone),
    );
  };
  const W = Math.round(window.width * FINE),
    H = Math.round(window.height * FINE),
    w = Math.round(window.width * ROUGH),
    h = Math.round(window.height * ROUGH);
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;

  /* 底色 */
  const base = new OffscreenCanvas(w, h),
    b = base.getContext("2d")!,
    data = b.createImageData(w, h),
    /* 每一格是草色还是土色。草和土交界的地方，笔触另有画法 */
    lawn = new Uint8Array(w * h),
    lawnAt = (u: number, v: number) =>
      lawn[
        Math.min(h - 1, Math.max(0, Math.floor((v - window.y) * ROUGH))) * w +
          Math.min(w - 1, Math.max(0, Math.floor((u - window.x) * ROUGH)))
      ];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        [u, v] = [window.x + ((x + 0.5) / w) * window.width, window.y + ((y + 0.5) / h) * window.height],
        grass = field.green(u, v),
        ink = colour(u, v, grass);
      lawn[y * w + x] = +grass;
      data.data.set(ink, i);
      data.data[i + 3] = 255;
    }
  b.putImageData(data, 0, 0);
  c.drawImage(base, 0, 0, W, H);

  /* 笔触：一笔一个颜色，七个点围成的小色块，方向和胖瘦都不同 */
  const step = 0.205 * g.grainSize,
    late: (() => void)[] = [];
  for (let layer = 0; layer < 2; layer++)
    for (
      let row = Math.floor(window.y / step) - 1;
      row < Math.ceil((window.y + window.height) / step) + 1;
      row++
    )
      for (
        let col = Math.floor(window.x / step) - 1;
        col < Math.ceil((window.x + window.width) / step) + 1;
        col++
      ) {
        let salt = 0;
        const rand = () => hash(col, row, g.seed + 153 + layer * 991 + salt++ * 71),
          u = col * step + rand() * step,
          v = row * step + rand() * step,
          rx = step * (0.55 + rand() * 0.6),
          ry = rx * (0.55 + rand() * 0.35),
          angle = rand() * Math.PI,
          wobble = Array.from({ length: 7 }, () => 0.75 + rand() * 0.4),
          grain = (field.grain(u, v) * 0.42 + (rand() - 0.5) * 0.32) * g.grainContrast;
        const own = field.green(u, v),
          meets = [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => !!lawnAt(u + a * rx, v + b * rx) !== own)),
          style = `rgb(${colour(u, v, own, grain).join(" ")})`,
          /* 透明度也占一次运气，老样子不变 */
          thick = 0.7 + rand() * 0.25,
          at = (i: number) => {
            const a = (i / 7) * Math.PI * 2,
              dx = Math.cos(a) * rx * wobble[i % 7],
              dy = Math.sin(a) * ry * wobble[i % 7];
            return [
              (u - window.x + dx * Math.cos(angle) - dy * Math.sin(angle)) * FINE,
              (v - window.y + dx * Math.sin(angle) + dy * Math.cos(angle)) * FINE,
            ];
          };
        /*
         * 草和土交界的地方：笔触是圆头的，像一片片小圆叶；草的等土的都画完再画，压在土上。
         * 不然土的那一笔咬进草里，边上就剩一圈尖刺
         */
        if (meets) {
          const draw = () => {
            c.fillStyle = style;
            c.globalAlpha = own ? 1 : thick;
            c.beginPath();
            for (let i = 0; i <= 7; i++) {
              const [p, q] = [at(i), at(i + 1)],
                mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
              if (i) c.quadraticCurveTo(p[0], p[1], mid[0], mid[1]);
              else c.moveTo(mid[0], mid[1]);
            }
            c.fill();
          };
          if (own) late.push(draw);
          else draw();
          continue;
        }
        c.fillStyle = style;
        c.globalAlpha = thick;
        c.beginPath();
        for (let i = 0; i < 7; i++) {
          const [x, y] = at(i);
          c.lineTo(x, y);
        }
        c.closePath();
        c.fill();
      }
  for (const draw of late) draw();
  c.globalAlpha = 1;
};

const scrap = typeof OffscreenCanvas === "undefined" ? undefined : new OffscreenCanvas(1, 1);
/** 只画其中一小块。多画一圈再裁掉，和整张重画的结果一模一样。rect 要是整数 */
export const patchGround = (g: GroundSet, field: Field, { x, y, width, height }: Rect) => {
  const c = scrap!,
    x2d = c.getContext("2d", { willReadFrequently: true })!;
  paintGround(c, g, field, { x: x - 1, y: y - 1, width: width + 2, height: height + 2 });
  return x2d.getImageData(FINE, FINE, width * FINE, height * FINE);
};
