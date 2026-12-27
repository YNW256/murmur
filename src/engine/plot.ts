/** 中间那一小块地：宽 5.4 米、深 3.6 米 */
export const PLOT = { width: 5.4, depth: 3.6 };
/** 调参时用的那一块，色场和噪声都按它的坐标算：3.6×2.4 米对应 24×16 格 */
export const STUDY = { width: 3.6, depth: 2.4 };
export const FRAME = { width: 24, height: 16 };

/** 米 → 色场坐标 */
export const toU = (x: number) => (x / STUDY.width + 0.5) * FRAME.width;
export const toV = (z: number) => (z / STUDY.depth + 0.5) * FRAME.height;

/** 整块地在色场坐标里的范围，画地面颜料时用 */
export const PLOT_WINDOW = {
  width: (PLOT.width / STUDY.width) * FRAME.width,
  height: (PLOT.depth / STUDY.depth) * FRAME.height,
  x: ((1 - PLOT.width / STUDY.width) * FRAME.width) / 2,
  y: ((1 - PLOT.depth / STUDY.depth) * FRAME.height) / 2,
};
/** 投影相机要罩住整块地 */
export const SHADOW_EXTENT = Math.hypot(PLOT.width, PLOT.depth) / 2 + 0.8;
