/** 摆东西：放下、拖着挪、转向、拿走。每动一下，草和地面当场跟着变；松手才记进撤销 */
import * as T from "three";
import { COPY, decode, encode, lookOf, snap, type Own, type Stroke } from "../engine/paint/strokes";
import { assetOf, valuesOf } from "../assets";
import { plotEdge } from "../engine/water/course";
import { centreOf } from "../engine/things/lot";
import { placeOne } from "../engine/things/placing";
import type { Drop, Placed } from "../engine/things/things";
import type { Zone } from "../engine/things/types";
import { groundAt } from "./aim";
import type { Flood } from "../engine/water/waters";
import { copy, type Doc } from "./doc";
import { catchUp, refoot } from "./brush";
import { herbHolder } from "./herbs";
import { worldOf } from "./order";
import { locate } from "./own";
import { now, stage, things } from "./world";
import { lackingFor } from "./supply";

/** 摆着的一件 */
export type Item = {
  id: string;
  yaw: number;
  seed: number;
  r: number;
  points: [number, number][];
  /** 只这一件不一样的数 */ own?: Own;
};
const write = (i: Item) =>
    encode([
      {
        tool: "thing",
        r: snap(i.r),
        a: 1,
        thing: { id: i.id, yaw: i.yaw, seed: i.seed, own: i.own },
        points: i.points.map(([x, z]): [number, number] => [snap(x), snap(z)]),
      } satisfies Stroke,
    ]),
  split = (text: string) => (text ? text.split(";") : []),
  withText = (d: Doc, strokes: string): Doc => ({ ...d, paint: { ...d.paint, strokes } });

/** 画成一圈的，整块转了多少度 */
export const turnOf = (i: Item) => (typeof i.own?.turn === "number" ? i.own.turn : 0);
/** 整块放大到笔的半径是 r：形状跟着一起放大，绕着正中 */
export const grown = (i: Item, r: number): Partial<Item> => {
  const [cx, cz] = centreOf(i.points),
    k = r / i.r;
  return { r, points: i.points.map(([x, z]): [number, number] => [cx + (x - cx) * k, cz + (z - cz) * k]) };
};
/** 整块转到 deg 度。形状不动，只记转了多少，所以转多少次都不走样 */
export const turned = (i: Item, deg: number): Partial<Item> => {
  const { turn: _, ...own } = i.own ?? {},
    turn = Math.round(((((deg % 360) + 540) % 360) - 180) * 10) / 10;
  return { own: turn ? { ...own, turn } : own };
};

/** 场上那件东西是第几笔 */
export const findItem = (owner: string, text = now.want.paint.strokes) => {
  const list = split(text),
    index = locate(list, owner),
    [s] = index < 0 ? [] : decode(list[index]);
  return s?.thing ? { index, item: { ...s.thing, r: s.r, points: s.points } as Item } : undefined;
};

/** 漂在它水面上的睡莲、荷花是第几笔。水塘挪到哪，它们跟到哪 */
const riders = (owner: string, list: string[], self: number) => {
  const beads = things.placed(owner)?.laid.pools?.flatMap((p) => p.beads);
  if (!beads) return [];
  return list.flatMap((text, index) => {
    if (index === self || text[0] !== "@") return [];
    const [stroke] = decode(text),
      [x, z] = stroke?.points[0] ?? [];
    return stroke?.thing &&
      assetOf(stroke.thing.id)?.wet &&
      beads.some((b) => Math.hypot(x - b.x, z - b.z) < b.r)
      ? [{ index, stroke }]
      : [];
  });
};
/** 一起选中的那几件，加上漂在它们水面上的：主要的那件怎么动，它们就怎么动 */
type Mate = {
  index: number;
  stroke: Stroke;
  /** 一起选中的，转的时候自己也跟着转；睡莲不用 */ turns?: boolean;
};
const matesOf = (owners: string[], list: string[], self: number): Mate[] => {
  const seen = new Set([self]);
  return owners.flatMap((o) => {
    const index = locate(list, o),
      out: Mate[] = [];
    if (index >= 0 && !seen.has(index)) {
      seen.add(index);
      out.push({ index, stroke: decode(list[index])[0], turns: true });
    }
    for (const r of index < 0 ? [] : riders(o, list, index))
      if (!seen.has(r.index)) {
        seen.add(r.index);
        out.push(r);
      }
    return out;
  });
};
/** 正在摆弄的那一件：前面的笔画、它自己、后面的笔画；was 是拿起来时的样子，along 是跟着它走的 */
let live:
  | {
      from: Doc;
      shown: Doc;
      before: string[];
      after: string[];
      item: Item;
      /** 正一笔一笔画着的，首尾碰上了也等松手再铺满 */ drawing?: boolean;
      was?: Item;
      along?: Mate[];
    }
  | undefined;
export const isBuilding = () => !!live;
const text = (l: NonNullable<typeof live>) => {
  const all = [...l.before, write(l.item), ...l.after];
  if (l.was && l.along?.length) {
    /* 一笔画成的湖绕着正中转、放大，点着放的水塘绕着自己那一点 */
    const [x0, z0] = centreOf(l.was.points),
      [x1, z1] = centreOf(l.item.points),
      k = l.item.r / l.was.r,
      round =
        l.item.points.length > 1
          ? ((turnOf(l.item) - turnOf(l.was)) * Math.PI) / 180
          : l.item.yaw - l.was.yaw,
      c = Math.cos(round) * k,
      s = Math.sin(round) * k;
    for (const { index, stroke, turns } of l.along)
      all[index] = encode([
        {
          ...stroke,
          ...(turns && {
            r: snap(stroke.r * k),
            thing: { ...stroke.thing!, yaw: stroke.thing!.yaw + round },
          }),
          points: stroke.points.map(([x, z]): [number, number] => {
            const u = x - x0,
              v = z - z0;
            return [snap(x1 + u * c + v * s), snap(z1 - u * s + v * c)];
          }),
        },
      ]);
  }
  return all.join(";");
};
/** 草坡上，拖着溪水、拖着会挡住溪水的大件时，溪水先不往地块外面接，不然每一步都要重找一遍路 */
const holds = (l: NonNullable<typeof live>) =>
  l.from.area.size === "meadow" &&
  (l.item.id === "stream" ||
    (l.item.points.length === 1 && l.item.r > 0.3 && plotEdge(...l.item.points[0]).d < 0.3));
const withHeld = (d: Doc, held?: number, open?: number): Doc => ({
  ...d,
  paint: { ...d.paint, held, open },
});
const render = (how: Flood, drop?: Drop) => {
  const l = live!,
    next = withHeld(
      withText(l.shown, text(l)),
      holds(l) ? l.before.length : undefined,
      l.drawing ? l.before.length : undefined,
    );
  if (next.paint.strokes === l.shown.paint.strokes) return;
  refoot(l.shown, next, how, false, drop);
  l.shown = next;
};
/**
 * 拖着画的，画出多长才开始摆，米。从前一按下去就先冒出“只点了一下”的那种样子（一小截墙、一洼水、一座最短的房子），
 * 一拖开又整个拆掉重来；现在先只亮着光标圈，看得出往哪去了再长。原地松手的，松手才摆
 */
const started = ({ id, points }: Item) => {
  const a = assetOf(id),
    long = points.reduce(
      (s, p, i) => s + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0),
      0,
    );
  return long >= (a?.aim || a?.rigid ? 0.16 : 0.08);
};
/** 新放一件。拖着画的给 follow：按下的那一下只摆东西，脚边的草分到后面几帧里让；点着放的给 drop：从手里那么高落下来 */
export const beginItem = (item: Item, how: Flood = false, drop?: Drop) => {
  const from = copy(now.want);
  live = {
    from,
    shown: from,
    before: split(from.paint.strokes),
    after: [],
    item,
    drawing: how === "follow",
  };
  if (!live.drawing) render(how, drop);
};
/** 拿起场上已经有的一件。mates 是一起选中的，跟着它动 */
export const holdItem = (owner: string, mates: string[] = []) => {
  const at = findItem(owner);
  if (!at) return undefined;
  const from = copy(now.want),
    list = split(from.paint.strokes);
  live = {
    from,
    shown: from,
    before: list.slice(0, at.index),
    after: list.slice(at.index + 1),
    item: at.item,
    was: at.item,
    along: matesOf([owner, ...mates], list, at.index),
  };
  return at.item;
};
/**
 * 画房子：起笔那头朝哪，画到够长就定下来，记在这一笔自己的数里；done 是松手了，不够长也定。
 * 后面怎么画，头几间都不再跟着转
 */
const settle = (l: NonNullable<typeof live>, done = false) => {
  const a = assetOf(l.item.id);
  if (!a?.aim || !l.drawing || l.item.own?.way !== undefined) return;
  const [{ points, r }] = decode(write(l.item)),
    { yaw, seed, own } = l.item,
    d = now.want,
    got = a.aim({ points, r, yaw, seed }, valuesOf(a, d.kit, own, lookOf(seed)), worldOf(d));
  if (got && (done || got.sure)) l.item = { ...l.item, own: { ...own, way: got.way } };
};
/** 改它。how 是 true 就不要重新长一遍：挪动、转向时用；follow 是正拖着往下画，水要紧跟着光标 */
export const changeItem = (change: Partial<Item>, how: Flood = true) => {
  if (!live) return;
  if (change.points && live.item.own?.kin) {
    const { kin: _, ...own } = live.item.own;
    change = { ...change, own };
  }
  live.item = { ...live.item, ...change };
  if (live.drawing && !started(live.item)) return;
  settle(live);
  render(how);
};
/** 松手。返回新的一串笔画 */
export const endItem = () => {
  const l = live;
  live = undefined;
  /* 点着放下的，脚边的草正一点点让着，松手以后接着让；从前在这一下里全做完，要顿二三十毫秒 */
  if (l && (l.drawing || l.shown.paint.held !== undefined)) {
    catchUp();
    settle(l, true);
    const free = withHeld(withText(l.shown, text(l)));
    refoot(l.shown, free);
    l.shown = free;
  }
  return l && l.shown.paint.strokes !== l.from.paint.strokes ? l.shown.paint.strokes : undefined;
};
/** 反悔，回到动它之前 */
export const cancelItem = () => {
  const l = live;
  live = undefined;
  if (l) refoot(l.shown, l.from);
};
/** 场上还没用过的编号，样子不变 */
export const fresh = (strokes: Stroke[], list: string[]) => {
  const used = new Set(
    list.flatMap((s) =>
      (s[0] === "@" ? [s.slice(1).split(" ")[0].split("~")] : []).map(([id, , n]) => `${id}~${n}`),
    ),
  );
  return strokes.map((s) => {
    const { id, seed } = s.thing!;
    let n = lookOf(seed);
    while (used.has(`${id}~${n}`)) n += COPY;
    used.add(`${id}~${n}`);
    return { ...s, thing: { ...s.thing!, seed: n } };
  });
};
const nameOf = (s: Stroke) => `${s.thing!.id}~${s.thing!.seed}`;
/** 按着 ⌥ 拖：原来的留在原地，手里拿着的是复制出来的那几件。返回它们的编号，第一个是主要的 */
export const beginCopies = (owners: string[]) => {
  const from = copy(now.want),
    list = split(from.paint.strokes),
    made = fresh(
      owners.flatMap((o) => {
        const i = locate(list, o);
        return i < 0 ? [] : decode(list[i]);
      }),
      list,
    );
  if (!made.length) return undefined;
  const [first, ...rest] = made,
    item: Item = { ...first.thing!, r: first.r, points: first.points },
    before = [...list, ...rest.map((s) => encode([s]))];
  live = {
    from,
    shown: from,
    before,
    after: [],
    item,
    was: item,
    along: rest.map((stroke, i) => ({ index: list.length + i, stroke, turns: true })),
  };
  return { item, names: made.map(nameOf) };
};
/** 这几件写成一串笔画，自己没单独调过的数也照现在的样子写进去：贴到别的地方还是这个样子 */
export const textOf = (owners: string[]) => {
  const { paint, kit } = now.want,
    list = split(paint.strokes);
  return owners
    .flatMap((o) => {
      const i = locate(list, o),
        [s] = i < 0 ? [] : decode(list[i]);
      if (!s?.thing) return [];
      const { id, own } = s.thing,
        said = Object.fromEntries(assetOf(id)?.knobs.map((k) => [k.key, kit[`${id}:${k.key}`]]) ?? []);
      return [encode([{ ...s, thing: { ...s.thing, own: { ...said, ...own } } }])];
    })
    .join(";");
};
/** 贴下来，整组的正中对着 (x, z)。返回新的一串笔画和它们的编号 */
export const pasteText = (text: string, x: number, z: number) => {
  const { paint, kit } = now.want,
    list = split(paint.strokes),
    got = decode(text).filter((s) => s.tool === "thing" && assetOf(s.thing?.id ?? ""));
  if (!got.length) return undefined;
  const all = got.flatMap((s) => s.points),
    [x0, x1, z0, z1] = [0, 1].flatMap((k) => [
      Math.min(...all.map((p) => p[k])),
      Math.max(...all.map((p) => p[k])),
    ]),
    dx = x - (x0 + x1) / 2,
    dz = z - (z0 + z1) / 2,
    made = fresh(got, list).map((s) => {
      const { id } = s.thing!,
        usual = valuesOf(assetOf(id)!, kit, undefined, lookOf(s.thing!.seed)),
        own = Object.fromEntries(Object.entries(s.thing!.own ?? {}).filter(([k, v]) => v !== usual[k]));
      return {
        ...s,
        thing: { ...s.thing!, own: Object.keys(own).length ? own : undefined },
        points: s.points.map(([u, v]): [number, number] => [snap(u + dx), snap(v + dz)]),
      };
    });
  return { strokes: [...list, ...made.map((s) => encode([s]))].join(";"), names: made.map(nameOf) };
};
/** 拿走几件，漂在它们上面的一起走。返回新的一串笔画 */
export const removeItem = (...owners: string[]) => {
  const all = split(now.want.paint.strokes),
    away = new Set(matesOf(owners, all, -1).map((q) => q.index));
  if (!away.size) return undefined;
  const list = all.filter((_, i) => !away.has(i));
  const from = copy(now.want),
    next = withText(from, list.join(";"));
  refoot(from, next);
  return next.paint.strokes;
};

/** 自己长在那儿的树、石头、灌木（wild.ts）：不是摆上去的，要先换成摆件才能动 */
export const isWild = (owner: string) => owner.startsWith("wild-");
const wildStroke = (owner: string): Stroke | undefined => {
  const p = things.placed(owner),
    w = p?.wild;
  if (!w || !p.asset) return undefined;
  return {
    tool: "thing",
    r: snap(w.r),
    a: 1,
    /* kin：还在原来长的地方，不赶走身边的。一挪就去掉 */
    thing: { id: p.asset, yaw: w.yaw, seed: w.seed, own: { kin: true } },
    points: [[w.x, w.z]],
  };
};
/** 换成一模一样的摆件，从此能单独挪、单独调。返回新的一串笔画和它的编号 */
export const adopt = (owner: string) => {
  const raw = wildStroke(owner),
    d = now.want;
  if (!raw) return undefined;
  const list = split(d.paint.strokes),
    [x, z] = raw.points[0],
    [stroke] = fresh([{ ...raw, points: [[snap(x), snap(z)]] }], list),
    dot = encode([{ tool: "eraser", r: 0.05, a: 1, points: [[x, z]] }]),
    from = copy(d),
    next = withText(from, [...list, dot, encode([stroke])].join(";"));
  refoot(from, next, true);
  return { strokes: next.paint.strokes, name: nameOf(stroke) };
};

const ray = new T.Raycaster();
/** 屏幕这一点指着哪一件 */
export const itemAt = (x: number, y: number) => hitAt(x, y)?.owner;
/** 指着哪一件的哪一块 */
export const hitAt = (
  x: number,
  y: number,
): { owner: string; at: T.Vector3; zone?: Zone; stuff?: number } | undefined => {
  const r = stage.box;
  ray.setFromCamera(
    new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2),
    stage.camera,
  );
  const hit = things.any ? things.under(ray.ray) : undefined,
    at = groundAt(x, y);
  /* 水面不是零件：看光标压着的地上是不是谁的水，再比谁更靠前 */
  if (at) {
    const pool = things.poolAt(at.x, at.z),
      /* 浮在水面上的睡莲也贴着水：点到叶子就是要它，不是要水 */
      afloat = hit && assetOf(things.placed(hit.owner)?.asset ?? "")?.wet;
    if (
      pool &&
      !afloat &&
      (!hit ||
        hit.at.y < 0.05 ||
        ray.ray.origin.distanceTo(hit.at) >
          Math.hypot(stage.camera.position.x - at.x, stage.camera.position.y, stage.camera.position.z - at.z))
    )
      return { owner: pool, at: new T.Vector3(at.x, 0, at.z), zone: "water" };
    /* 点到脚边的小草，也是点到它 */
    const holder = hit ? undefined : herbHolder(at);
    if (holder) return { owner: holder, at: new T.Vector3(at.x, 0, at.z), zone: "base" };
  }
  return hit;
};
/** 还没放下的样子，给跟着光标走的那个影子用 */
export const previewOf = (item: Item): Placed | undefined => {
  if (lackingFor(item.id)) return undefined;
  const d = now.want;
  return placeOne(decode(write(item))[0], d.kit, worldOf(d));
};
