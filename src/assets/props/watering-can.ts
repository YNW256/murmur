import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { num, str, when, type Asset } from "../../engine/things/types";
import { LOOKS, looks, potted, stand, vec } from "../scenes/common";
import { bouquet } from "./greens";
import { dial, hue, metres, pick } from "./dials";
import { paintOf } from "./parts";
import { rooted } from "./rooted";
import { turn, type Step } from "./turn";

/** 铁皮的明暗：漆面亮一点，朝上的地方泛白 */
const tin = (base: string) => {
  const c = ink(base),
    light = blend(c, ink("#fffaf0"), 0.42),
    deep = blend(c, ink("#4c4a62"), 0.34);
  return {
    c,
    light,
    deep,
    face: (n: T.Vector3) =>
      blend(
        blend(c, light, smooth(0.15, 1, n.y * 0.8 + n.x * 0.35) * 0.8),
        deep,
        smooth(0.15, -0.9, n.y + n.x * 0.3) * 0.5,
      ),
  };
};

/** 浇水壶：铁皮肚子、长长的嘴、一个莲蓬头。有圆的、高的、扁的；也有种了花的旧壶 */
const wateringCan: Asset = {
  id: "watering-can",
  name: "浇水壶",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 17,
  sways: true,
  habit: { give: 0.9, hz: 5, hush: 0.2, rustle: 0.6, stiff: true },
  staging: { as: ["near"], mood: ["garden", "farm", "village"], wide: 0.24, most: 2 },
  knobs: [
    metres("fat", "壶身多粗", [0.07, 0.2], 0.115, [0.095, 0.135]),
    metres("tall", "壶身多高", [0.1, 0.4], 0.205, [0.15, 0.27]),
    dial("spout", "壶嘴多长", [0.6, 1.7], 1, [0.85, 1.3]),
    pick("make", "壶的样子", { classic: "上面一道提梁", ear: "后面一只把手", both: "提梁带把手" }),
    pick("rose", "壶嘴头上", { rose: "莲蓬头", plain: "光嘴子" }, ["rose", "rose", "plain"]),
    pick("load", "壶里", { none: "空的", flowers: "种着花" }, ["none", "none", "flowers"]),
    hue(
      "paint",
      "壶身",
      ["#8fae9b", "#a9a7a2", "#d0705f", "#8aa6bf", "#e4b563", "#ecdcc0", "#c88a66"],
      "can",
    ),
    hue(
      "trim",
      "提梁和箍",
      ["#e3c07a", "#8a8584", "#f3e3c4", "#f3e3c4", "#a4704f", "#8fae9b", "#8f6a55"],
      "can",
    ),
    when("load", ["flowers"], hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0", "#ec8a72"])),
  ],
  pieces: (v) =>
    looks("watering-can", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        R = num(v, "fat"),
        H = num(v, "tall"),
        K = num(v, "spout"),
        body = tin(str(v, "paint")),
        trim = tin(str(v, "trim")),
        rail: WoodInk = paintOf(str(v, "trim")),
        skin: WoodInk = paintOf(str(v, "paint")),
        open = str(v, "load") === "flowers",
        hoop = (y: number): Step[] => [
          { r: R * 1.0, y: y - 0.009, edge: 0, tag: "hoop" },
          { r: R * 1.045, y: y - 0.006, edge: 0, tag: "hoop" },
          { r: R * 1.045, y: y + 0.006, edge: 0, tag: "hoop" },
          { r: R * 0.99, y: y + 0.009, edge: 0 },
        ],
        rod = (path: T.Vector3[], r: number | ((t: number) => number), colours: WoodInk, rows = 12) =>
          limb(
            {
              path,
              radius: typeof r === "number" ? () => r : r,
              around: plain ? 4 : 7,
              rows: plain ? 4 : detail ? Math.ceil(rows / 2) : rows,
              colours,
              stuff: "plaster",
              cap: true,
            },
            into,
          );
      turn(
        {
          steps: [
            { r: R * 0.98, y: -0.01 },
            { r: R * 1.05, y: 0.004, tag: "hoop" },
            { r: R * 1.05, y: 0.02, tag: "hoop" },
            { r: R * 1.0, y: 0.024, edge: 0 },
            ...(plain ? [] : hoop(H * 0.62)),
            { r: R * 0.97, y: H, edge: 0.004 },
            ...(open
              ? [
                  { r: R * 0.89, y: H, edge: 0.003, tag: "in" },
                  { r: R * 0.86, y: H * 0.86, edge: 0, rib: 0, tag: "in" },
                  { r: 0, y: H * 0.86 },
                ]
              : [
                  /* 肩膀收上去，留一个加水的口 */
                  { r: R * 0.6, y: H + R * 0.2, edge: 0.003 },
                  { r: R * 0.6, y: H + R * 0.3, edge: 0.003 },
                  { r: R * 0.5, y: H + R * 0.3, edge: 0.002, tag: "in" },
                  { r: R * 0.48, y: H + R * 0.08, edge: 0, rib: 0, tag: "in" },
                  { r: 0, y: H + R * 0.06 },
                ]),
          ],
          sides: plain ? 8 : 15,
          rib: 0,
          wobble: 0.006,
          face: (n, _p, luck, tag) =>
            tag === "in"
              ? blend(body.deep, ink("#4b4450"), 0.45)
              : (tag === "hoop" ? trim : body).face(n).multiplyScalar(0.98 + luck * 0.04),
          edge: (_n, _p, _l, tag) => (tag === "hoop" ? trim : body).light,
          open: (p, tag) => (tag === "in" ? 0.6 : 0.7 + 0.3 * smooth(0, 0.08, p.y)),
          stuff: "plaster",
          round: 0.9,
          seed: i + 1,
          detail,
        },
        into,
      );
      /* 壶嘴：从肚子底下斜着往上伸，朝 +x */
      const from = vec(R * 0.86, H * 0.22, 0),
        tip = vec(R + 0.17 * K, H * 1.06 + 0.02 * K, 0),
        go = tip.clone().sub(from).normalize();
      rod(
        [
          from,
          from
            .clone()
            .lerp(tip, 0.4)
            .add(vec(0.012, -0.022, 0)),
          tip,
        ],
        (t) => 0.026 - 0.012 * t,
        skin,
        8,
      );
      if (!plain)
        rod(
          [
            vec(R * 0.96, H * 0.86, 0),
            from
              .clone()
              .lerp(tip, 0.72)
              .add(vec(0, 0.002, 0)),
          ],
          0.0065,
          rail,
          2,
        );
      if (str(v, "rose") === "rose") {
        const one = new Solid();
        turn(
          {
            steps: [
              { r: 0.013, y: -0.012 },
              { r: 0.02, y: 0.004, edge: 0 },
              { r: 0.047, y: 0.032 },
              { r: 0.047, y: 0.04 },
              { r: 0.04, y: 0.048, edge: 0, rib: 0, tag: "face" },
              { r: 0, y: 0.053 },
            ],
            sides: plain ? 6 : 12,
            rib: 0.0015,
            wobble: 0.004,
            face: (n) => trim.face(n),
            edge: () => trim.light,
            stuff: "plaster",
            round: 0.6,
            seed: i + 4,
            detail,
          },
          one,
        );
        if (!detail)
          /* 莲蓬头上的一圈小孔 */
          for (let k = 0; k < 7; k++) {
            const a = k * 1.047,
              far = k < 6 ? 0.024 : 0,
              ids = Array.from({ length: 5 }, (_, j) => {
                const q = j * 1.2566;
                return one.put(
                  {
                    p: [
                      Math.cos(a) * far + Math.sin(q) * 0.0042,
                      0.0524,
                      Math.sin(a) * far + Math.cos(q) * 0.0042,
                    ],
                    n: [0, 1, 0],
                    ink: ink("#5b4a4e"),
                    skin: [0, 0],
                  },
                  "plaster",
                );
              });
            for (let j = 1; j < 4; j++) one.tri(ids[0], ids[j], ids[j + 1]);
          }
        /* 头微微仰着 */
        into.add(
          one,
          new T.Matrix4().compose(
            tip.clone().addScaledVector(go, -0.004),
            new T.Quaternion().setFromUnitVectors(
              vec(0, 1, 0),
              go
                .clone()
                .add(vec(0.25, 0.15, 0))
                .normalize(),
            ),
            vec(1, 1, 1),
          ),
        );
      }
      const make = str(v, "make"),
        rim = open ? H : H + R * 0.2;
      if (make !== "ear")
        rod(
          [
            vec(R * (open ? 0.9 : 0.66), rim - 0.012, 0),
            vec(R * 0.78, rim + R * 0.72, 0),
            vec(0, rim + R * 1.18, 0),
            vec(-R * 0.78, rim + R * 0.72, 0),
            vec(-R * (open ? 0.9 : 0.66), rim - 0.012, 0),
          ],
          0.0115,
          rail,
          16,
        );
      if (make !== "classic")
        rod(
          [
            vec(-R * 0.92, H * 0.92, 0),
            vec(-R * 1.62, H * 0.98, 0),
            vec(-R * 1.74, H * 0.5, 0),
            vec(-R * 0.94, H * 0.24, 0),
          ],
          0.0115,
          rail,
          14,
        );
      if (open)
        bouquet(
          {
            at: vec(0, H * 0.98, 0),
            size: [R * 1.05, R * 0.92, R * 1.05],
            leaf: R * 0.68,
            count: plain ? 10 : 16,
            blooms: 7,
            bloom: str(v, "bloom"),
            seed: i * 3 + 2,
            detail,
          },
          l,
        );
      const extra = str(v, "extra");
      if (extra === "pot")
        potted(l, vec(-R * 0.5, -0.003, R + 0.12), 1.2, str(v, "bloom"), i * 5 + 1, detail);
    }),
  lay(site, v) {
    const r = dice(site.seed * 47 + 5),
      R = num(v, "fat"),
      H = num(v, "tall");
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], -0.25 + r.of(-0.3, 0.3)),
          lie: true,
          tint: r.of(0.97, 1.04),
        },
      ],
      feet: [
        { x: 0, z: 0, rx: R * 0.96, rz: R * 0.96, bare: 0.08, dark: 0.5 },
        ...(str(v, "extra") === "pot"
          ? [{ x: -R * 0.5, z: R + 0.12, rx: 0.045, rz: 0.045, bare: 0.06, dark: 0.45 }]
          : []),
      ],
      blocks: [{ t: "post", x: 0, z: 0, r: R * 1.05, top: H * 1.1 }],
    });
  },
};

export default rooted(wateringCan);
