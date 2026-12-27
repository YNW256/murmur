import * as T from "three";
import type { Uniforms } from "../material/shared";
import type { Stage } from "../stage";
import { ENDS } from "./tile";
import { offscreen } from "../offscreen";

/** 图有多宽。一片草占一格 */
const WIDE = 1024,
  /** 图多高，按这么多行一档地加 */ STEP = 64,
  NAMES = ["uOnceLow", "uOnceTip", "uOnceWide", "uOnceTall"] as const;

/** 光打的那几点离开草丛底下几成：根是 0，尖是 1。和 material/leaf.ts 末尾草根的暗是同一条线 */
const DEEP = ENDS.map((h) => T.MathUtils.smoothstep(h, 0.02, 0.84));
/** 一片草一两个点。InstancedMesh 本来只画三角形，让 three 当成点来画 */
export const dotsOf = (g: T.BufferGeometry, material: T.ShaderMaterial, at: T.InstancedBufferAttribute) => {
  const m = new T.InstancedMesh(g, material, 0);
  m.instanceMatrix = at;
  m.name = "meadow-dots";
  m.visible = m.frustumCulled = m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  Object.assign(m, { isMesh: false, isPoints: true });
  return m;
};
const canvas = (tall: number, wide = WIDE) =>
  new T.WebGLRenderTarget(wide, tall, {
    count: NAMES.length,
    type: T.HalfFloatType,
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
type Seat = {
  map?: T.WebGLRenderTarget;
  used: number;
  scene: T.Scene;
  /** 灯点过名没有，点的时候太阳投不投影 */ lit?: boolean;
};
const NOBODY = { traverse() {}, traverseVisible() {} } as unknown as T.Object3D;
/**
 * 一片草只打一次光。
 *
 * 草坡上一片草五到二十一个点，受的光几乎一样，各算一遍是白算。所以画草之前先来一遍：一片草画成一两个点，
 * 在图上占一格，把颜色、大小、朝向、被风推到哪都算好存着；真画草的时候，每个点只去取一次。两遍的着色器见 material/at-vertex.ts。
 *
 * 图备两张。刚画好的图马上就要用，显卡得把手上的全做完才能接着算点，平白等上半毫秒到一毫秒，省的又吐回去一半。
 * 画面连着动的时候，这一帧一开头先替下一帧备好一张，这一帧用上一帧备的那张，就不用等了。光和风晚六十分之一秒，看不出来；
 * 站在哪、多大不能差，所以格子也备两套，见 meadow.ts。
 */
export class Once {
  /** 画草的那一份着色器读它：这一帧用哪张图 */
  readonly shown = {
    ...Object.fromEntries(NAMES.map((n) => [n, { value: null as T.Texture | null }])),
    uOnceSize: { value: new T.Vector2(WIDE, 1) },
    uOnceSpan: { value: new T.Vector2(0, 1) },
  } as Uniforms;
  /** 打光的那一遍读它 */
  readonly made = {
    uOnceSize: { value: new T.Vector2(WIDE, 1) },
    uOnceEnds: { value: [0, 1, 2].map(() => new T.Vector4()) },
    uOnceRise: { value: new T.Vector4() },
    uOnceRim: { value: new T.Vector2() },
  };
  private seats = [0, 1].map((): Seat => ({ used: 0, scene: new T.Scene() }));
  /** 预演用的一小张，和真的一样的格式，见 things/rehearsal.ts */ private scrap?: T.WebGLRenderTarget;
  get trial() {
    return (this.scrap ??= canvas(4, 4));
  }
  /** 显卡肯把半精度的数画进图里。不肯的就全部逐像素打光 */ readonly able: boolean;
  constructor(private stage: Stage) {
    const gl = stage.renderer.getContext();
    this.able = !!(
      gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float")
    );
    const [a, , b] = DEEP;
    (this.shown.uOnceSpan.value as T.Vector2).set(a, 1 / (b - a));
    for (const s of this.seats) {
      s.scene.matrixWorldAutoUpdate = false;
      stage.wings.push(s.scene);
    }
  }
  /** 叶子换了样子 */
  aim({ at, tones: [low, mid, tip] }: { at: T.Vector4[]; tones: number[] }) {
    this.made.uOnceEnds.value = at;
    this.made.uOnceRise.value.set(low / mid, tip / mid, DEEP[1] - DEEP[0], DEEP[1] - DEEP[2]);
  }
  /** 换上一批新的点，两套位置各一批 */
  wear(dots: T.InstancedMesh[][]) {
    const { sun, sky } = this.stage;
    /* 灯还是台上那两盏，只是借来照一下，不挪窝 */
    for (const [i, s] of this.seats.entries()) s.scene.children = [sun, sky, ...dots[i]];
  }
  /** 重新排：从第零格排起 */
  empty(i: number) {
    this.seats[i].used = 0;
  }
  /** 要 n 格，返回从第几格起 */
  room(i: number, n: number) {
    const s = this.seats[i],
      at = s.used;
    s.used += n;
    return at;
  }
  private size(s: Seat) {
    const tall = Math.ceil(Math.max(1, s.used) / WIDE / STEP) * STEP;
    if (!s.map || s.map.height < tall) {
      s.map?.dispose();
      s.map = canvas(tall);
    }
    return s.map;
  }
  /** 打光，画进第 i 张。ahead 是替下一帧画的：草花的影子图先不动，用着上一帧的；不是的话，该重画就在这里先画好 */
  draw(i: number, ahead: boolean) {
    const { renderer: r, camera, scene, sun, sky } = this.stage,
      s = this.seats[i],
      { shadowMap } = r,
      map = this.size(s),
      dark = shadowMap.render,
      { shadow } = sun,
      late = shadow.needsUpdate;
    /* 灯朝哪，平时等主画面画的时候才算；这一遍排在它前头，自己先算好，不然太阳一跳，草慢一帧 */
    for (const o of [sun, sun.target, sky]) o.updateMatrixWorld();
    this.made.uOnceSize.value.set(WIDE, map.height);
    /*
     * 草花的影子在这一遍里头画，用哪一份着色器，three 是照这一堆点自己的灯认的。头一回画的时候灯还没点过名，
     * 它会当成没有灯，替每样花草各编一份新的，停上半秒。所以先点一回名
     */
    if (!ahead && s.lit !== sun.castShadow) {
      s.lit = sun.castShadow;
      r.compile(NOBODY, camera, s.scene);
    }
    if (ahead) shadow.needsUpdate = false;
    /* 投影照台上的东西画，不是照这一堆点 */ else
      shadowMap.render = (lights: T.Light[]) => dark.call(shadowMap, lights, scene, camera);
    offscreen(r, (onto) => {
      onto(map);
      r.render(s.scene, camera);
    });
    shadowMap.render = dark;
    if (ahead) shadow.needsUpdate = late;
  }
  /** 画草的用第 i 张 */
  show(i: number) {
    const { map } = this.seats[i];
    if (!map) return;
    NAMES.forEach((n, k) => (this.shown[n].value = map.textures[k]));
    (this.shown.uOnceSize.value as T.Vector2).set(WIDE, map.height);
  }
}
