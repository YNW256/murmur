/** 试验台：不带界面，只摆一样东西看效果。给 tools/shot.mjs 用，不进成品 */
import "../assets/all";
import { ASSETS, assetOf } from "../assets";
import { clone, origin, type Doc } from "../app/doc";
import { settled, show, still } from "../app/show";
import * as world from "../app/world";
import { Solid } from "../engine/kit/clay";
import { paintPatina } from "../engine/material/patina";
import { shared } from "../engine/material/shared";
import { thingMaterials } from "../engine/material/things";
import { encode, type Stroke } from "../engine/paint/strokes";
import type { Values } from "../engine/things/types";
import * as T from "three";
import { Crowd, Seated } from "../engine/things/crowd";
import { roadPaint } from "../engine/material/road-paint";
import { PERSON } from "../assets/scale";

export type LabItem = { id: string; points?: [number, number][]; r?: number; yaw?: number; seed?: number };
export type LabScene = {
  items: LabItem[];
  /** 改过的数，键是“东西:数” */ kit?: Values;
  base?: "full" | "patch" | "bare";
  hour?: number;
  meadow?: boolean;
  wind?: boolean;
  /** 要不要炊烟、蝴蝶、鱼影。平时不要，拍出来的图才每次都一样 */ life?: boolean;
  /** 另外几笔草、泥土之类，直接写笔画 */ strokes?: string;
  /** 再改 doc 里别的数："组.键" */ doc?: Record<string, unknown>;
  /** 灰色的人形标尺站在哪，看大小合不合适用。只有试验台有 */ people?: [x: number, z: number][];
  /** 照大小总表（assets/scale.ts）乘之前的大小摆，拿来比 */ unscaled?: boolean;
  /** 看生长：先空着，再一样样长出来。拍的时候用 wait 决定看到第几毫秒 */ grow?: boolean;
};
const { stage, lens, things, land, waters, herbs } = world;
/* 拍照等不了：旧痕图一口气画完 */
paintPatina(() => stage.requestRender(), true);
/** 拍小图时垫在底下的。截图的时候还会再画一遍，所以留到下一次摆东西才收 */
let props: T.Mesh[] = [];
/** 小图里没有地，埋在土里的那半截会露出来：垫一张看不见、但挡得住的地 */
const ground = () => {
  const m = new T.Mesh(
    new T.PlaneGeometry(20, 20).rotateX(-Math.PI / 2).translate(0, -0.012, 0),
    new T.MeshBasicMaterial({ colorWrite: false }),
  );
  m.renderOrder = -1;
  return m;
};
/** 砂砾和车辙是画在土上的，没有土就看不见：照着这条路露土的地方垫一片土，比它宽 BRIM 米 */
const BRIM = 0.14;
const bed = () => {
  const l = new Solid(),
    colour = new T.Color(shared.uSoilInk.value[0]).lerp(new T.Color("#f3dfba"), 0.35),
    put = (x: number, z: number) =>
      l.put({ p: [x, -0.004, z], n: [0, 1, 0], ink: colour, skin: [0, 0] }, "laid");
  for (const p of things.list)
    for (const f of p.laid.feet) {
      if (f.clear === 0 || f.rx !== f.rz) continue;
      const ids = Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * 6.2832;
        return put(f.x + Math.cos(a) * (f.rx + BRIM), f.z - Math.sin(a) * (f.rz + BRIM));
      });
      for (let i = 1; i + 1 < ids.length; i++) l.tri(ids[0], ids[i], ids[i + 1]);
    }
  const m = new T.InstancedMesh(l.geometry(), thingMaterials().solid, 1);
  m.setMatrixAt(0, new T.Matrix4());
  m.setColorAt(0, new T.Color(1, 1, 1));
  m.frustumCulled = false;
  return m;
};
/** 一个人那么高的灰色人形：圆头，圆台身子 */
const folk = new T.Group(),
  dummy = () => {
    const P = PERSON,
      skin = new T.MeshLambertMaterial({ color: "#8d9096" }),
      add = (g: T.BufferGeometry, x: number, y: number) => {
        const m = new T.Mesh(g, skin);
        m.position.set(x, y, 0);
        m.castShadow = true;
        return m;
      };
    return new T.Group().add(
      add(new T.SphereGeometry(P * 0.105, 20, 14), 0, P * 0.895),
      add(new T.CapsuleGeometry(P * 0.105, P * 0.2, 6, 16), 0, P * 0.61),
      ...[-1, 1].flatMap((q) => [
        add(new T.CapsuleGeometry(P * 0.05, P * 0.34, 5, 12), q * P * 0.057, P * 0.22),
        add(new T.CapsuleGeometry(P * 0.036, P * 0.28, 5, 12), q * P * 0.155, P * 0.58),
      ]),
    );
  };
stage.scene.add(folk);
const lab = {
  assets: ASSETS.map((a) => ({
    id: a.id,
    name: a.name,
    group: a.group,
    place: a.place,
    span: a.span,
    knobs: a.knobs,
    styles: a.styles?.map((s) => s.name) ?? [],
  })),
  async scene(s: LabScene) {
    for (const m of props) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    props = [];
    herbs.patient = false;
    const d: Doc = clone(origin);
    Object.assign(d.scene, { ball: false, wind: !!s.wind, shade: false, cloud: false, water: !!s.wind });
    d.plants.flowers = d.plants.foliage = false;
    d.area.shrubs = 0;
    d.lights.canopy = false;
    d.paint.base = s.base ?? "full";
    /* 没说几点的，就是默认光 */
    d.day.plain = s.hour === undefined;
    if (s.hour !== undefined) d.day.time = s.hour;
    if (s.meadow) d.area.size = "meadow";
    if (!s.life) Object.assign(d.life, { fall: 0, smoke: 0, bugs: 0, fish: 0 });
    Object.assign(d.kit, s.kit);
    const things = s.items.map((i, n): Stroke => {
      const a = assetOf(i.id);
      if (!a) throw Error("没有这样东西：" + i.id);
      return {
        tool: "thing",
        r: i.r ?? (s.unscaled ? (a.full ?? a.span) : a.span),
        a: 1,
        thing: { id: i.id, yaw: i.yaw ?? 0.4, seed: i.seed ?? n + 1 },
        points: i.points ?? [[0, 0]],
      };
    });
    d.paint.strokes = [s.strokes, encode(things)].filter(Boolean).join(";");
    for (const [k, v] of Object.entries(s.doc ?? {})) {
      const [a, b] = k.split(".");
      (d as unknown as Record<string, Record<string, unknown>>)[a][b] = v;
    }
    if (s.grow) {
      const empty = clone(d);
      empty.paint.strokes = s.strokes ?? "";
      show(empty, "now");
      await new Promise((r) => setTimeout(r, 200));
      return show(d, "go");
    }
    folk.clear();
    show(d, "now");
    for (let i = 0; i < 1600 && !settled(); i++) await new Promise((r) => setTimeout(r, 6));
    for (const [x, z] of s.people ?? []) {
      const m = dummy();
      m.position.set(x, land.height(x, z), z);
      folk.add(m);
    }
    shared.uWindWent.value = 0;
    /* 拍图时水停在同一刻，不然每次都不一样 */
    shared.uPoolGo.value.x = 7.3;
  },
  /** 只改几个数，别的不动。返回这几个数原来是多少，改完好还回去 */
  tune(change: Record<string, unknown>) {
    const d = clone(world.now.want) as unknown as Record<string, Record<string, unknown>>,
      was: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(change)) {
      const [a, b] = k.split(".");
      was[k] = d[a][b];
      d[a][b] = v;
    }
    if (Object.keys(change).length) show(d as unknown as Doc, "now");
    return was;
  },
  /** 风往前走一步，量开销用：叶子一动，影子就要重画 */
  blow(far: number) {
    shared.uWindWent.value += far;
    stage.sun.shadow.needsUpdate = true;
  },
  look(from: number[], to: number[]) {
    lens.look(from, to, true);
    stage.render();
  },
  /** 固定用哪一级网格：0 近 1 中 2 远；空着就按远近自己挑 */
  detail(d?: 0 | 1 | 2) {
    things.force = d;
    things.group.userData.nudge = 1;
    (things as unknown as { eye: { x: number } }).eye.x = 1e9;
    things.flush();
    stage.render();
  },
  /** 只剩这件东西，底色涂成 bg：拍两次（黑底、白底）就能算出透明 */
  /**
   * who 是“东西”或者“东西@哪一套样式”。vary 是样式差异，小图都照平常那副拍，所以是 0。
   * room 是按多大取景（几件要一样的比例时用），不给就按它自己；返回它自己有多大
   */
  async portrait(
    who: string,
    seed: number,
    bg: string,
    { vary = 0, room }: { vary?: number; room?: number } = {},
  ) {
    const [id, style] = who.split("@"),
      a = assetOf(id)!,
      dressed = Object.fromEntries(
        Object.entries(a.styles?.find((s) => s.name === style)?.values ?? {}).map(([k, v]) => [
          `${id}:${k}`,
          v,
        ]),
      ),
      /* 铺在地上的要从高处看，立着的平一点看 */
      tilt =
        a.group === "path" && a.place === "line"
          ? 1.5
          : id === "stream" || id === "pond"
            ? 0.9
            : id === "dock"
              ? 0.7
              : 0.42,
      /* 一画就弯着长出来的房子，小图里也弯一点 */
      curvy = ["long-house", "arcade", "pergola"].includes(id),
      /* 溪水画成弯弯窄窄的一条，不然和水塘一样是个水洼 */
      winding = id === "stream",
      long = Math.max(0.5, a.span * (id === "stepping-stones" ? 6.4 : a.group === "path" ? 2.6 : 3.2));
    await lab.scene({
      items: [
        {
          id,
          seed,
          /* 望远镜正对着看只剩一块镜片，转到侧面 */
          yaw: (id === "spyglass" ? 1.5 : 0.5) + ((a.turn ?? 0) * Math.PI) / 180,
          r: winding ? 0.19 : undefined,
          points: winding
            ? Array.from({ length: 21 }, (_, i) => {
                const t = i / 10 - 1;
                return [t * 1.02, 0.4 * Math.sin(t * 3.5)] as [number, number];
              })
            : curvy
              ? Array.from({ length: 13 }, (_, i) => {
                  const t = i / 6 - 1;
                  return [t * 1.05, 0.42 - 0.42 * t * t] as [number, number];
                })
              : a.place === "line"
                ? [
                    [-long / 2, 0.1],
                    [-long / 6, -0.06],
                    [long / 6, 0.06],
                    [long / 2, -0.1],
                  ]
                : [[0, 0]],
        },
        /* 码头伸在水上才是码头，不然和小桥是同一张 */
        ...(id === "dock"
          ? [{ id: "pond", seed: 2, yaw: 0.1, r: 0.8, points: [[0.34, 0.2]] as [number, number][] }]
          : []),
      ],
      kit: {
        "all:vary": vary,
        "pond:sides": 0,
        "stream:rocks": 1,
        "stream:sides": 1,
        "gravel:big": 0.9,
        ...dressed,
      },
      base: "bare",
      doc: { "scene.grassShadows": false },
    });
    things.force = 0;
    lab.detail(0);
    const s = stage.scene;
    /* 水是另外画的，有水就留着 */
    const wet = !!waters.basin;
    for (const o of s.children)
      if (
        o !== things.group &&
        !(wet && o === waters.group) &&
        !(o as unknown as { isLight?: boolean }).isLight
      )
        o.visible = false;
    s.background = new T.Color(bg);
    /* 车辙、踩深踩浅是照着底下的土调深浅的（material/road-paint.ts），小图底下没有土，画出来是一块灰 */
    const earthen = id === "gravel" || id === "curb-stones";
    if (!earthen)
      for (const m of things.group.children as T.Mesh[]) if (m.material === roadPaint()) m.visible = false;
    props = [...(wet ? [] : [ground()]), ...(earthen ? [bed()] : [])];
    s.add(...props);
    /* 照着它实际多大取景 */
    const box = new T.Box3().makeEmpty();
    for (const m of [...things.parts.children, ...things.group.children] as T.InstancedMesh[]) {
      if (m instanceof Crowd || !m.count) continue;
      /* 石板拼成的那几张，点已经摆到位了 */
      const joined = m instanceof Seated;
      m.geometry.computeBoundingBox();
      for (let i = 0; i < m.count; i++) {
        const M = new T.Matrix4();
        if (!joined) m.getMatrixAt(i, M);
        M.elements[3] = M.elements[7] = M.elements[11] = 0; // 最下面那一行藏着别的数，见 things/rack.ts
        M.elements[15] = 1;
        box.union(m.geometry.boundingBox!.clone().applyMatrix4(M));
      }
    }
    for (const m of props)
      if ((m as T.InstancedMesh).isInstancedMesh) {
        m.geometry.computeBoundingBox();
        box.union(m.geometry.boundingBox!);
      }
    box.min.y = Math.max(box.min.y, -0.02);
    for (const p of things.list)
      for (const q of p.laid.pools ?? [])
        for (const b of q.beads) {
          const wide = b.r + 0.1;
          box.expandByPoint(new T.Vector3(b.x - wide, 0, b.z - wide));
          box.expandByPoint(new T.Vector3(b.x + wide, 0, b.z + wide));
        }
    const c = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3()),
      cam = stage.camera,
      dir = new T.Vector3(0.42, tilt, 0.9).normalize(),
      up = new T.Vector3(0, 1, 0),
      right = new T.Vector3().crossVectors(up, dir).normalize(),
      top = new T.Vector3().crossVectors(dir, right);
    /* 把八个角投到画面上，取最大的那个半宽 */
    let half = 0;
    for (let i = 0; i < 8; i++) {
      const p = new T.Vector3(
        i & 1 ? size.x : -size.x,
        i & 2 ? size.y : -size.y,
        i & 4 ? size.z : -size.z,
      ).multiplyScalar(0.5);
      half = Math.max(half, Math.abs(p.dot(right)), Math.abs(p.dot(top)));
    }
    const own = half;
    half = room ?? half;
    /* 比例一样的时候，脚底也要齐 */
    if (room) c.y = box.min.y + room * 0.78;
    const far = (half * 0.97) / Math.tan(((cam.fov / 2) * Math.PI) / 180) + size.length() * 0.12;
    lens.look(c.clone().addScaledVector(dir, far).toArray(), c.toArray(), true);
    stage.sun.shadow.needsUpdate = true;
    stage.render();
    stage.render();
    return own;
  },
  still,
  show,
  settled,
  height: (x: number, z: number) => land.height(x, z),
  get triangles() {
    return things.triangles + waters.triangles + herbs.stats.tris;
  },
  world,
};
/* 第一帧画出来之前就要把地面铺好，贴图的大小才定得对 */
const first = clone(origin);
first.scene.ball = false;
show(first, "now");
Object.assign(window, { lab });
