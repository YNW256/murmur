import * as T from "three";
import type { LightSet } from "../params";
import { shared } from "../material/shared";
import { TREE_PX, TREE_TILE, drawPuffs, drawTrees } from "./tree-map";

/** 树影和云影。图画一次；太阳走到哪，影子就跟着移、跟着拉长 */
export class Shade {
  private arts = new Map<boolean, ReturnType<typeof drawTrees>>();
  private canvas = document.createElement("canvas");
  private texture = new T.CanvasTexture(this.canvas);
  private made = "";
  constructor() {
    this.canvas.width = this.canvas.height = TREE_PX;
    const t = this.texture;
    t.flipY = false;
    t.colorSpace = T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    shared.uTreeMap.value = t;
  }
  private puffed = false;
  /** 云影的花纹。开场时不急着画，先把着色器交代出去，见 ui/overture.ts */
  puff() {
    if (this.puffed) return;
    this.puffed = true;
    shared.uPuffMap.value = drawPuffs();
  }
  /** 树种或柔和度变了才重画 */
  set(style: string, softness: number) {
    const fine = style === "fine",
      key = fine + ":" + softness;
    if (key === this.made) return;
    this.made = key;
    let art = this.arts.get(fine);
    if (!art) this.arts.set(fine, (art = drawTrees(fine)));
    const c = this.canvas.getContext("2d")!;
    c.globalCompositeOperation = "copy";
    c.filter = `blur(${Math.max(0.6, (softness * TREE_PX * 0.9) / TREE_TILE).toFixed(2)}px)`;
    c.drawImage(art.near, 0, 0);
    c.globalCompositeOperation = "lighter";
    c.filter = "none";
    c.drawImage(art.far, 0, 0);
    c.globalCompositeOperation = "source-over";
    this.texture.needsUpdate = true;
  }
  /** 每帧画之前。tree、cloud 是浓淡，time、drift 是晃到哪、飘到哪，wide 是大草地铺开了多少，melt 是影子的边软几倍，taper 是近实远虚：画面外的树离得远，边化得更开 */
  frame(
    L: LightSet,
    sun: T.Vector3,
    tree: number,
    cloud: number,
    time: number,
    drift: T.Vector2,
    wide: number,
    melt: number,
    taper: number,
  ) {
    const flat = Math.hypot(sun.x, sun.z) || 1,
      slope = flat / Math.max(0.05, sun.y),
      x = sun.x / flat,
      z = sun.z / flat,
      push = 1.15 * (slope / (1 + slope * 0.22) - 0.83),
      long = Math.min(2.4, Math.max(1, Math.sqrt(1 + slope * slope) / 1.42)),
      a = (L.cloudDirection * Math.PI) / 180;
    shared.uSunSlope.value.set(sun.x / sun.y, sun.z / sun.y);
    shared.uTreeWide.value = wide;
    shared.uTreeSun.value.set(x, z, long, 2.2 * Math.log2(melt) + 1.8 * Math.min(1.5, taper));
    shared.uTreeAt.value.set(-x * push, -z * push, L.canopy ? tree : 0, time);
    shared.uTreeSway.value.set(L.canopySway, L.canopyFlutter);
    shared.uCloudAt.value.set(
      drift.x + Math.cos(a) * L.cloudPosition,
      drift.y + Math.sin(a) * L.cloudPosition,
      L.clouds ? L.cloudOpacity * cloud : 0,
      1 / (L.cloudScale * 3 * (1 + wide * 2.6)),
    );
    shared.uCloudEdge.value.set(L.cloudCoverage, L.cloudSoftness);
  }
}
