/**
 * 透视：在画好的画面上再盖一层，看得见东西是怎么搭的。只有简介的“技术”那一页用。
 *   线框  一条竖线往右，画面淡成一张纸，上面只剩网格的线
 *   分级  每样摆件按这一刻用的是哪一级网格涂上颜色；坡上的草和地面自己会涂，见 meadow.ts 的 tint
 * 点在哪照搬原来的着色器，风、触摸、正在长都在里面，只换掉上色的那一半，所以线和面严丝合缝。
 * 不开的时候 stage.over 是空的，一帧里一件事都不多做；关掉以后自己造的全扔掉，别人的网格、材质都没动过。
 */
import * as T from "three";
import type { Meadow } from "./meadow/meadow";
import type { Stage } from "./stage";
import { Crowd, Seated } from "./things/crowd";

export type XrayKind = "wire" | "level";
/** 四级的颜色，和坡上的草一样（material/leaf.ts 的 vLevel） */
const LEVELS = [
  [0.45, 0.8, 0.35],
  [1, 0.82, 0.25],
  [1, 0.52, 0.2],
  [0.95, 0.4, 0.62],
];
/** 地面、台子侧面自己没有墨色的，线用这个 */
const EARTH = [0.32, 0.43, 0.24];
/** 天、星星、云、雨雪、水、玻璃这些不画线 */
const SKIP = /^(sky|stars|clouds|weather-|life-|pool|things-glass|road-paint)|^$/;
/** 线从多远开始淡、到哪儿没有：看着的那一点有多远的几倍，至少这么多米。再远一个像素里挤着好几条，糊成一片 */
const FADE = [
  [1.25, 9],
  [2.4, 20],
];
/** 一帧里最多花多少毫秒备着 */
const EACH = 3;

const fragmentShader = /* glsl */ `
#ifdef XRAY_INK
varying vec3 vInk;
#endif
varying vec3 vWorld;
#ifdef XRAY_FACE
varying vec3 vNormal;
#endif
uniform vec4 uClay; // 什么颜色，盖住几成
uniform vec2 uFade;
void main() {
#ifdef XRAY_WIRE
  vec3 c = uClay.rgb;
  #ifdef XRAY_INK
  /* 太浅的线在纸上看不见，压到一样深 */
  c = vInk * min(1.0, 0.2 / max(0.02, dot(vInk, vec3(0.3, 0.59, 0.11))));
  #endif
  float k = uClay.a * (1.0 - smoothstep(uFade.x, uFade.y, distance(vWorld, cameraPosition)));
#else
  vec3 c = uClay.rgb;
  #ifdef XRAY_FACE
  /* 亮面暗面分得开就行，不抢颜色 */
  c *= 0.5 + 0.5 * smoothstep(-0.7, 0.9, dot(normalize(vNormal), vec3(-0.25, 0.86, 0.45)));
  #endif
  float k = uClay.a;
#endif
  gl_FragColor = vec4(c, k);
  #include <colorspace_fragment>
}
`;

type Copy = {
  of: T.Mesh;
  me: T.Mesh;
  clay: T.ShaderMaterial;
  level?: number;
  /** 主人自己不画（摆件平常合在一起画），点是这边传上去的，也由这边还 */ own: boolean;
};

export class Xray {
  /** 线框：画面从左数起第几个像素往右是线。right 是画到哪为止 */
  readonly cut = { left: 0, right: 1e5 };
  /** 盖上去几成，0 到 1 */
  shown = 0;
  /** 纸是什么颜色 */
  readonly paper = new T.Color("#fbfdff");
  private fade = { value: new T.Vector2() };
  private kind?: XrayKind;
  private scene?: T.Scene;
  private eye = new T.Camera();
  private copies = new Map<T.Mesh, Copy>();
  private clays = new Map<string, T.ShaderMaterial>();
  private lines = new Map<T.BufferAttribute, { at: number; index: T.BufferAttribute }>();
  /** 自己造的那些线表：别人的不能替人扔 */ private ours = new WeakSet<T.BufferAttribute>();
  private wash?: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  /** 着色器还在后台编的那几份。用着它们的先不画 */ private raw = new Set<T.ShaderMaterial>();
  /** 画过的那几份 */ private drawn = new WeakSet<T.ShaderMaterial>();
  /** 头一批编好了 */ private brewed = false;
  /** 还没传给显卡的，先不画 */ private fresh = new Set<Copy>();
  constructor(
    private stage: Stage,
    private meadow: Meadow,
    /** group 是真的在画的那些，parts 是合在一起画的，一种零件一个，不在台上，见 things/rack.ts */
    private things: { group: T.Group; parts: T.Group },
  ) {}
  /** 备好了没有：没备好先别露出来 */
  get ready() {
    return this.brewed && !this.fresh.size;
  }
  open(kind: XrayKind) {
    if (this.kind === kind) return;
    this.close();
    this.kind = kind;
    this.scene = new T.Scene();
    this.scene.matrixWorldAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
    if (kind === "wire") {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      this.wash = new T.Mesh(
        g,
        new T.MeshBasicMaterial({
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      this.wash.frustumCulled = false;
      this.wash.renderOrder = -1;
      /* 不管镜头，铺满整个画面 */
      this.wash.material.onBeforeCompile = (s) => {
        s.vertexShader = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
      };
      this.scene.add(this.wash);
    }
    this.gather(Infinity);
    this.brew();
    this.stage.over = () => this.draw();
    this.stage.requestRender();
  }
  private asking = 0;
  /** 交给显卡在后台编。编的时候就关掉了的，不再问 */
  private brew() {
    const { scene, eye, stage, raw } = this,
      { renderer: r } = stage,
      ask = () => {
        this.asking = 0;
        if (this.scene !== scene) return;
        for (const m of raw) {
          const { currentProgram: p } = r.properties.get(m) as {
            currentProgram?: { isReady(): boolean; getUniforms(): void; getAttributes(): void };
          };
          if (p && !p.isReady()) continue;
          /* 第一次用之前要和显卡对一遍有哪些数，先对好 */
          p?.getUniforms();
          p?.getAttributes();
          raw.delete(m);
        }
        if (raw.size) this.asking = window.setTimeout(ask, 30);
        else this.brewed = true;
        stage.requestRender();
      };
    r.compile(scene!, eye);
    this.asking ||= window.setTimeout(ask);
  }
  close() {
    if (!this.kind) return;
    this.kind = undefined;
    this.stage.over = undefined;
    for (const c of [...this.copies.values()]) this.drop(c);
    for (const c of this.clays.values()) c.dispose();
    this.wash?.geometry.dispose();
    this.wash?.material.dispose();
    clearTimeout(this.asking);
    this.asking = 0;
    this.raw.clear();
    this.clays.clear();
    this.lines.clear();
    this.fresh.clear();
    this.wash = this.scene = undefined;
    this.brewed = false;
    this.shown = 0;
    this.stage.requestRender();
  }
  /** 台上看得见的每一样。摆件平常合在一起画，这里还是一种零件一个 */
  private *seen(o?: T.Object3D): Generator<T.Mesh> {
    if (!o) {
      yield* this.seen(this.stage.scene);
      return yield* this.seen(this.things.parts);
    }
    if (!o.visible) return;
    const m = o as T.Mesh;
    if (m.isMesh && !(m instanceof Crowd) && m.layers.test(this.stage.camera.layers)) yield m;
    for (const c of o.children) yield* this.seen(c);
  }
  /** 这一刻近、中、远、最远各画着多少个面。不开也能问 */
  tally() {
    const out = [0, 0, 0, 0];
    for (const o of this.seen()) {
      const m = o as T.InstancedMesh,
        level = this.levelOf(m);
      if (level === undefined) continue;
      const { index, drawRange } = m.geometry,
        many = m.isInstancedMesh ? m.count : ((m.geometry as T.InstancedBufferGeometry).instanceCount ?? 1);
      out[level] += (Math.min(index!.count, drawRange.count) / 3) * many;
    }
    return out;
  }
  /** 用的是第几级：草有四级，摆件三级，最粗的那级当成最远。中间那块地上的花只有最细的一级 */
  private levelOf(m: T.Mesh) {
    const { name } = m.material as T.Material;
    /* 有几种不在藏着的那一组里，就在它外面，自己画自己的 */
    if (m.parent && (m.parent === this.things.parts || m.parent === this.things.group))
      return [0, 1, 3][(m.userData.level as number | undefined) ?? 0];
    if (name.startsWith("leaf-tile")) return +m.name.split("-")[1];
    return name.startsWith("leaf-") ? ((m.userData.level as number | undefined) ?? 0) : undefined;
  }
  private wants(m: T.Mesh) {
    const s = m.material as T.ShaderMaterial;
    if (Array.isArray(s) || !s.isShaderMaterial) return false;
    if (this.kind === "wire") return !SKIP.test(s.name);
    return this.levelOf(m) !== undefined && !s.name.startsWith("leaf-tile");
  }
  /** 照这一刻台上看得见的，添新的、收走不在了的。最多做到 until */
  private gather(until: number) {
    const known = this.clays.size,
      seen = new Set<T.Mesh>();
    for (const m of this.seen()) {
      if (!this.wants(m) || (m as T.InstancedMesh).count === 0) continue;
      seen.add(m);
      /* 拼成一张的石板路会整张换级：颜色跟着换 */
      const had = this.copies.get(m);
      if (had && this.kind === "level" && had.level !== this.levelOf(m)) this.drop(had);
      if (!this.copies.has(m) && performance.now() < until) this.fresh.add(this.copy(m));
    }
    if (this.brewed && this.clays.size > known) this.brew();
    for (const c of this.copies.values()) {
      const m = c.of as T.InstancedMesh,
        me = c.me as T.InstancedMesh;
      me.visible = seen.has(m) && !this.fresh.has(c);
      if (!seen.has(m)) {
        if (m.parent !== this.things.parts && !rootOf(m, this.stage.scene)) this.drop(c);
        continue;
      }
      if (m.isInstancedMesh) {
        me.count = m.count;
        me.instanceMatrix = m.instanceMatrix;
        me.instanceColor = m.instanceColor;
      }
      this.follow(c);
    }
  }
  /** 网格换过、改过的，跟着改 */
  private follow(copy: Copy) {
    const { of, me } = copy;
    const from = of.geometry,
      to = me.geometry,
      { start, count } = from.drawRange,
      k = this.kind === "wire" ? 2 : 1;
    if (to.userData.of !== from) {
      to.userData.of = from;
      to.attributes = { ...from.attributes };
    }
    const index = this.kind === "wire" ? this.linesOf(from.index!) : from.index!;
    if (to.index !== index) {
      /* 网格改过，长短变了，线的表就是新造的一张：旧的那张没人用了就还掉 */
      if (to.index && this.ours.has(to.index)) this.free(copy);
      to.index = index;
    }
    to.setDrawRange(start * k, count * k);
    if ((from as T.InstancedBufferGeometry).isInstancedBufferGeometry)
      (to as T.InstancedBufferGeometry).instanceCount = (from as T.InstancedBufferGeometry).instanceCount;
  }
  /** 三角形的表换成线的表：一个面三条边。相邻两面共用的那条留着也不碍事，画在同一个地方 */
  private linesOf(index: T.BufferAttribute) {
    const had = this.lines.get(index);
    if (had?.at === index.version) return had.index;
    const a = index.array,
      to =
        had?.index.array.length === a.length * 2
          ? (had.index.array as Uint32Array)
          : new Uint32Array(a.length * 2);
    for (let i = 0, k = 0; i < a.length; i += 3) {
      to[k++] = a[i];
      to[k++] = a[i + 1];
      to[k++] = a[i + 1];
      to[k++] = a[i + 2];
      to[k++] = a[i + 2];
      to[k++] = a[i];
    }
    const made = had?.index.array === to ? had.index : new T.BufferAttribute(to, 1);
    this.ours.add(made);
    made.needsUpdate = true;
    this.lines.set(index, { at: index.version, index: made });
    return made;
  }
  /** 照着一样材质做一份只换了上色的 */
  private clayOf(m: T.Mesh) {
    let from = m.material as T.ShaderMaterial;
    /* 远处的草在顶点上打光，那一份着色器里混着受光的一大段：位置照跟前那一份算，一模一样 */
    const far = from.name === "leaf-tile-far";
    if (far) from = this.meadow.nearLeaf ?? from;
    const level = this.levelOf(m),
      key = from.uuid + (this.kind === "level" ? level : ""),
      old = this.clays.get(key);
    if (old) return old;
    const wire = this.kind === "wire",
      gives = (name: string) => new RegExp(`varying vec3 [^;]*\\b${name}\\b`).test(from.vertexShader),
      clay = new T.ShaderMaterial({
        name: "xray-" + from.name,
        vertexShader: from.vertexShader,
        fragmentShader,
        uniforms: {
          ...from.uniforms,
          /* 跟前的、远处的都用这一份画，谁也别让 */
          uMeadowClose: { value: new T.Vector4(1e9, 1e9, 1e9, 1e9) },
          uClay: { value: new T.Vector4(...(wire ? EARTH : LEVELS[level!]), 0) },
          uFade: this.fade,
        },
        defines: {
          ...from.defines,
          ...(gives("vInk") && { XRAY_INK: 1 }),
          /* 草和坡上的一样平涂，不分亮面暗面：不然中间那块看着比四周暗一截 */
          ...(gives("vNormal") && !/^leaf-(blade|edge)/.test(from.name) && { XRAY_FACE: 1 }),
          ...(wire && { XRAY_WIRE: 1 }),
        },
        side: from.side,
        vertexColors: from.vertexColors,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
    /* 草叶几万片叠在一起，线画实了就是黑压压一片 */
    clay.userData.pale = wire && /^leaf-(tile|blade|edge)/.test(from.name) ? 0.62 : 1;
    this.clays.set(key, clay);
    this.raw.add(clay);
    return clay;
  }
  private copy(m: T.Mesh) {
    const src = m.geometry,
      g = (src as T.InstancedBufferGeometry).isInstancedBufferGeometry
        ? new T.InstancedBufferGeometry()
        : new T.BufferGeometry(),
      clay = this.clayOf(m),
      inst = m as T.InstancedMesh,
      me = inst.isInstancedMesh
        ? new T.InstancedMesh(g, clay, 0)
        : m instanceof Seated
          ? new Seated(g, clay, 0)
          : new T.Mesh(g, clay),
      c: Copy = { of: m, me, clay, level: this.levelOf(m), own: m.parent === this.things.parts };
    if (m instanceof Seated) (me as Seated).roster = m.roster;
    if (inst.isInstancedMesh) {
      (me as T.InstancedMesh).instanceMatrix = inst.instanceMatrix;
      (me as T.InstancedMesh).instanceColor = inst.instanceColor;
      (me as T.InstancedMesh).count = inst.count;
    }
    /* 让 three 当成一段段的线来画 */
    if (this.kind === "wire") Object.assign(me, { isMesh: false, isLine: true, isLineSegments: true });
    me.matrixWorld = m.matrixWorld;
    me.frustumCulled = false;
    me.renderOrder = m.renderOrder;
    this.copies.set(m, c);
    this.follow(c);
    this.scene!.add(me);
    return c;
  }
  /**
   * 把显存还回去。借来的先摘下来再扔，不然 three 会把别人的也扔掉。
   * 自己造的线、自己传上去的点，好几份共用：还有别人在用就只摘下来，自己是最后一个才扔
   */
  private free(c: Copy) {
    const g = c.me.geometry,
      { attributes, index } = g,
      made = [...this.lines].find(([, v]) => v.index === index),
      others = [...this.copies.values()].flatMap((q) => (q === c ? [] : [q.me.geometry])),
      /* 同一份点，墙和窗玻璃各照着画了一份，或者主人刚换了新的：还有别人在用的不还 */
      taken = new Set(others.flatMap((q) => [q.index, ...Object.values(q.attributes)])),
      from = g.userData.of as { _listeners?: { dispose?: unknown[] } } | undefined,
      /* 主人在镜头外头、自己从没画过的，点也是借的人替它传上去的，它走的时候不会还 */
      mine = c.own || !from?._listeners?.dispose?.length;
    g.attributes = mine
      ? Object.fromEntries(Object.entries(attributes).filter(([, a]) => !taken.has(a)))
      : {};
    if (!index || taken.has(index) || !(mine || this.ours.has(index))) g.index = null;
    else if (made) this.lines.delete(made[0]);
    g.dispose();
    g.attributes = attributes;
  }
  private drop(c: Copy) {
    this.free(c);
    /* 摆在哪、什么颜色那两串，也是这边传上去的 */
    if (c.own) (c.me as T.InstancedMesh).dispose();
    c.me.removeFromParent();
    this.copies.delete(c.of);
    this.fresh.delete(c);
  }
  private draw() {
    const { stage, eye, scene, fresh } = this,
      { renderer: r, camera } = stage;
    if (!scene || !this.brewed) return;
    this.gather(performance.now() + EACH);
    /* 新来的先在角上一个像素里画一下，点和表就传上去了，真露面的那一帧才不会顿 */
    const warm: Copy[] = [];
    let first = false;
    for (const c of fresh) {
      if (warm.length > 5) break;
      if (this.raw.has(c.clay)) continue;
      /* 编好的着色器头一回画，显卡还要当场再备一道：一帧只头一回画一种 */
      if (!this.drawn.has(c.clay)) {
        if (first) continue;
        first = true;
        this.drawn.add(c.clay);
      }
      warm.push(c);
      fresh.delete(c);
    }
    if (!warm.length && this.shown < 0.004) return;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    /* 往镜头挪近一丝，线才不会和自己的面抢 */
    eye.projectionMatrix.elements[10] += 2e-5;
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.matrixWorld.copy(camera.matrixWorld);
    eye.matrixWorldInverse.copy(camera.matrixWorldInverse);
    for (const c of this.clays.values())
      (c.uniforms.uClay.value as T.Vector4).w = this.shown * (c.userData.pale as number);
    const far = stage.after.focus;
    this.fade.value.set(...(FADE.map(([k, least]) => Math.max(least, far * k)) as [number, number]));
    if (this.wash) {
      this.wash.material.color.copy(this.paper);
      this.wash.material.opacity = 0.93 * this.shown;
    }
    const { info, autoClear } = r,
      { calls, triangles, points, lines } = info.render,
      auto = info.autoReset,
      { width, height, left } = stage.box,
      from = Math.max(0, this.cut.left - left),
      wide = Math.min(width, this.cut.right - left) - from,
      paint = (x: number, w: number, h: number) => {
        r.setScissor(x, 0, w, h);
        r.render(scene, eye);
      };
    info.autoReset = r.autoClear = false;
    r.setScissorTest(true);
    if (warm.length) {
      const on = [...this.copies.values()].filter((c) => c.me.visible);
      for (const c of on) c.me.visible = false;
      for (const c of warm) c.me.visible = true;
      paint(0, 1, 1);
      for (const c of on) c.me.visible = true;
    }
    if (this.shown >= 0.004) {
      if (this.kind === "level") paint(0, width, height);
      else if (wide > 0) paint(from, wide, height);
    }
    r.setScissorTest(false);
    r.setScissor(0, 0, width, height);
    r.autoClear = autoClear;
    /* 读数里不算这一层：给人看的是作品自己画了多少 */
    Object.assign(info.render, { calls, triangles, points, lines });
    info.autoReset = auto;
    if (fresh.size) stage.requestRender();
  }
}
const rootOf = (o: T.Object3D | null, root: T.Object3D) => {
  for (; o; o = o.parent) if (o === root) return true;
  return false;
};
