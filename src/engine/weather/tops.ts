import * as T from "three";
import { thingMaterials } from "../material/things";
import { PLOT } from "../plot";
import type { Stage } from "../stage";
import type { Things } from "../things/things";
import { offscreen } from "../offscreen";

/** 图罩多宽（草坡上，米）、多少像素、从多高往下看、看多深 */
const WIDE = 26,
  PX = 1024,
  HIGH = 24,
  DEEP = 40,
  /** 东西正在长的时候，隔这么多毫秒跟上一次 */ REST = 160;

/**
 * 从天上往下看，每一处最先碰到什么、有多高：一张记硬的（屋顶、石头、桥），一张记树冠。
 * 雨和雪照着它落：落在屋顶上就在屋顶上溅开，屋檐底下自然是干的；树冠替底下挡掉大半。
 * 东西和镜头没动就不重画。
 */
export class Tops {
  private cam = new T.OrthographicCamera();
  private solid?: T.WebGLRenderTarget;
  private crown?: T.WebGLRenderTarget;
  private was = { changes: -1, wide: false, at: -1e9 };
  private at = new T.Vector2(1e9, 0);
  readonly u = {
    uTops: { value: null as T.Texture | null },
    uCrowns: { value: null as T.Texture | null },
    /** xy 图的中心，zw 每米几张。z 是 0 就是什么都没摆 */ uTopAt: { value: new T.Vector4() },
    uTopY: { value: new T.Vector2(HIGH, DEEP) },
  };
  constructor(
    private stage: Stage,
    private things: Things,
  ) {
    stage.redo.push(() => (this.was.changes = -1));
  }
  /** 每帧画之前。x、z 是雨主要落在哪一带 */
  frame(x: number, z: number, wide: boolean) {
    const { things, was, u } = this;
    if (!things.any) return this.drop();
    const now = performance.now(),
      moved = wide !== was.wide || (wide && Math.hypot(x - this.at.x, z - this.at.y) > WIDE * 0.12);
    if (!moved && things.changes === was.changes) return;
    if (!moved && things.busy && now - was.at < REST) return;
    if (moved) this.at.set(wide ? x : 0, wide ? z : 0);
    Object.assign(was, { changes: things.changes, wide, at: now });
    const W = wide ? WIDE : PLOT.width + 1.6,
      H = wide ? WIDE : PLOT.depth + 1.6,
      c = this.cam;
    Object.assign(c, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2, near: 0, far: DEEP });
    c.matrixAutoUpdate = false;
    c.matrix
      .makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0))
      .setPosition(this.at.x, HIGH, this.at.y);
    c.updateMatrixWorld(true);
    c.updateProjectionMatrix();
    u.uTopAt.value.set(this.at.x, this.at.y, 1 / W, -1 / H);
    this.solid ??= target();
    this.crown ??= target();
    u.uTops.value = this.solid.depthTexture;
    u.uCrowns.value = this.crown.depthTexture;
    const { group } = things.shade("rain", c),
      seen = group.children.filter((m) => m.visible) as T.Mesh[],
      leafy = thingMaterials().crownDepth,
      r = this.stage.renderer;
    offscreen(r, (onto) => {
      for (const [to, soft] of [
        [this.solid!, false],
        [this.crown!, true],
      ] as const) {
        for (const m of seen) m.visible = (m.material === leafy) === soft;
        onto(to, "depth");
        r.render(group, c);
      }
    });
    for (const m of seen) m.visible = true;
  }
  drop() {
    if (!this.solid) return;
    for (const t of [this.solid, this.crown]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
    this.solid = this.crown = undefined;
    this.u.uTops.value = this.u.uCrowns.value = null;
    this.u.uTopAt.value.set(0, 0, 0, 0);
    this.was.changes = -1;
    this.at.x = 1e9;
  }
}
const target = () => {
  const depthTexture = new T.DepthTexture(PX, PX, T.UnsignedIntType);
  depthTexture.minFilter = depthTexture.magFilter = T.NearestFilter;
  return new T.WebGLRenderTarget(PX, PX, { depthTexture });
};

/** 着色器里问一句：p 这里的顶有多高。没有东西就是很低很低 */
export const topsGlsl = /* glsl */ `
uniform sampler2D uTops, uCrowns;
uniform vec4 uTopAt;
uniform vec2 uTopY;
float topOf(sampler2D map, vec2 p) {
  if (uTopAt.z == 0.0) return -99.0;
  vec2 q = (p - uTopAt.xy) * uTopAt.zw + 0.5;
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) return -99.0;
  float d = textureLod(map, q, 0.0).r;
  return d >= 1.0 ? -99.0 : uTopY.x - d * uTopY.y;
}
`;
