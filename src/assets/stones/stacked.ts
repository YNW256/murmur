import * as T from "three";
import { dice, lump, place, smooth } from "../../engine/kit/clay";
import { stoneBlock } from "../../engine/kit/stone";
import { num, str, type Asset } from "../../engine/things/types";
import { topAt } from "./moss";
import { dome, hew, hull, moved, rockInkOf, rockInks, rockLook } from "./rock";
import { pals, RUGGED } from "./settle";
import { coverKnob, growKnob, growOn, mossOver } from "./traits";

/** 叠石：一块矮胖的大石头，顶上稳稳压着一块小一号的 */
export const stacked: Asset = {
  id: "stacked-stone",
  name: "叠石",
  group: "stone",
  place: "point",
  span: 0.42,
  knobs: [
    { t: "num", key: "count", name: "叠几块", min: 2, max: 5, step: 1, at: 2, d: 0, roam: [1.6, 4.4] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.5,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.15],
    },
    {
      t: "num",
      key: "top",
      name: "上面的多大",
      min: 0.4,
      max: 1,
      step: 0.02,
      at: 0.7,
      u: "倍",
      d: 2,
      roam: [0.56, 0.88],
    },
    { t: "num", key: "off", name: "叠得多歪", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.05, 0.8] },
    ...RUGGED({ cuts: 28, chips: 20 }).filter((k) => k.key !== "uneven"),
    { t: "num", key: "pals", name: "旁边几块小的", min: 0, max: 4, step: 1, at: 1, d: 0, roam: [-0.4, 3] },
    coverKnob(),
    growKnob(
      ["none", "tuft", "fern", "bloom", "sprout"],
      ["none", "none", "none", "sprout", "tuft", "bloom"],
    ),
    ...rockInks(),
  ],
  staging: { as: ["far", "near"], mood: ["valley", "wild", "ruin", "east", "coast"], wide: 0.4, most: 2 },
  sown: { many: 1.4, tall: 1.15 },
  pieces: (v) => [
    /* 前十个是一摞，后六个是脚边的小石头；再后面是叶子 */
    ...Array.from({ length: 16 }, (_, i) => ({
      key: `stacked|${i}|${JSON.stringify(v)}`,
      /* 摆在旁边的小块，省着崩 */ crowd: i >= 10,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 191 + 33),
          count = i < 10 ? num(v, "count") : 1,
          chips = detail === 2 ? 0 : num(v, "chips") * (i < 10 ? 1 : 0.4),
          paint = (h: number, seed: number) =>
            rockLook(rockInkOf(v), {
              height: h,
              seed,
            });
        let h = 0.29 * num(v, "tall") * r.of(0.92, 1.08),
          w = 0.32,
          x = 0,
          z = 0,
          under = hull({
            size: [w * r.of(0.95, 1.08), h, w * 0.88 * r.of(0.95, 1.08)],
            profile: dome(3.6, 0.5),
            cuts: Math.round(num(v, "cuts") * (i < 10 ? 1 : 0.65)),
            uneven: 0.5,
            chips,
            seed: i * 67 + 101,
          });
        const stack = [{ block: under, base: 0, x: 0, z: 0, w, h }];
        for (let k = 1; k < count; k++) {
          const a = r() * 6.283,
            off = w * 0.24 * num(v, "off");
          x += Math.cos(a) * off;
          z += Math.sin(a) * off;
          w *= num(v, "top") * r.of(0.94, 1.06);
          h *= r.of(0.72, 0.9) * (0.75 + 0.25 * num(v, "top"));
          /* 上面的石头底下是收进去的，压在下面那块的顶上，往下陷一点点才不悬空 */
          const rough = stoneBlock({
              size: [w * r.of(0.96, 1.1), h, w * 0.86 * r.of(0.96, 1.1)],
              cuts: Math.round(num(v, "cuts") * 0.9),
              uneven: 0.4,
              seed: i * 57 + k * 13 + 7,
              sunk: 0.17,
              flatTop: 0.16,
              taper: 0.2,
            }),
            rest = topAt(under, x, z),
            tilt = new T.Matrix4().makeTranslation(x, rest - h * 0.05, z);
          tilt.multiply(place([0, 0, 0], r() * 6.28, 1, r.of(-0.05, 0.05), r.of(-0.05, 0.05)));
          under = moved(rough, tilt);
          stack.push({ block: under, base: rest, x, z, w, h });
        }
        stack.forEach((q, k) => {
          const look = paint(q.h, i * 7 + k),
            on = stack[k + 1],
            low = new T.Vector3(),
            hue = look.face,
            shut = (p: T.Vector3) =>
              /* 压着的那一圈缝里暗 */
              (on
                ? 1 -
                  0.55 *
                    smooth(on.w * 1.25, on.w * 0.7, Math.hypot(p.x - on.x, p.z - on.z)) *
                    smooth(q.base + q.h * 0.6, q.base + q.h * 0.9, p.y)
                : 1) * (k ? 0.45 + 0.55 * smooth(q.base - 0.01, q.base + q.h * 0.42, p.y) : 1);
          hew(
            q.block,
            {
              ...look,
              face: (n, p, luck) => hue(n, low.set(p.x, p.y - q.base * 0.6, p.z), luck),
              open: (p) => (k ? 1 : look.open!(p)) * shut(p),
              hideBelow: k ? undefined : look.hideBelow,
            },
            l.solid,
          );
        });
        if (i < 10) {
          const [low, top] = [stack[0], stack[stack.length - 1]];
          mossOver(l.solid, low.block, num(v, "cover"), low.h, i, detail);
          growOn(l, str(v, "grow"), top.block, { seed: i, detail, k: 0.8, off: 0.05 });
        }
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 43 + 19),
      [x, z] = site.points[0],
      s = site.r / 0.32,
      out = pals(site, num(v, "pals"), 6, [0.33 * s, 0.29 * s], s, {
        from: 10,
        small: [0.3, 0.46],
      });
    out.puts.unshift({ piece: site.seed % 10, m: place([x, 0, z], site.yaw, s), tint: r.of(0.97, 1.04) });
    return {
      ...out,
      blocks: [
        { t: "post" as const, x, z, r: 0.29 * s, top: 0.3 * num(v, "tall") * num(v, "count") * s },
        ...out.blocks,
      ],
    };
  },
};

export default stacked;
