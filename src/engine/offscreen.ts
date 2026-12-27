import * as T from "three";

/**
 * 画在图上，不画到屏幕。影子、倒影、水波、触摸、灯光这些都要先画进一张图，全从这里进出，
 * 做完以后，原来画在哪、清成什么颜色，都还回去。以后要换一种渲染后端，这里是头一个要换的地方。
 */
type Wipe = "colour" | "depth" | "both";
/** 换到这张图上画；wipe 是先把它的颜色、深浅擦掉。图上只用一块的，先设好它自己的 viewport 和 scissor */
export type Onto = (map: T.WebGLRenderTarget, wipe?: Wipe) => void;
/** ink、veil 是擦成什么颜色、多实，平常擦成全空 */
export const offscreen = <V>(
  r: T.WebGLRenderer,
  act: (onto: Onto) => V,
  ink: T.ColorRepresentation = 0,
  veil = 0,
): V => {
  const was = r.getRenderTarget(),
    had = r.getClearColor(new T.Color()),
    thick = r.getClearAlpha(),
    { autoClear } = r;
  r.setClearColor(ink, veil);
  try {
    return act((map, wipe) => {
      r.setRenderTarget(map);
      if (wipe) r.clear(wipe !== "depth", wipe !== "colour", false);
    });
  } finally {
    r.autoClear = autoClear;
    r.setRenderTarget(was);
    r.setClearColor(had, thick);
  }
};

/** 铺满整张图的一个三角形，用来在显卡上算图 */
export const screenQuad = (material: T.Material) => {
  const m = new T.Mesh(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    ),
    material,
  );
  m.frustumCulled = false;
  return m;
};
