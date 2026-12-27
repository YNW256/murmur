import { ink, place, Solid } from "../../engine/kit/clay";
import { num, on, str, type Knob, type Lamp, type Values } from "../../engine/things/types";
import { chimney } from "./bits";
import { footing, plinthed, plinthKnob, PLASTERY, wallKnobs, wallOf, type WallSpec, coarser } from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  eased,
  count,
  fence,
  GLASS,
  house,
  lampAt,
  LOWER,
  metres,
  PLASTER,
  plot,
  rad,
  roams,
  steep,
  STONE,
  WOOD,
} from "./common";
import { coverKnobs, coverOf, coverPieces, type CoverSpec } from "./cover";
import { doorGlow, doorLamp, dormer } from "./extras";
import { fitKnobs, fitOf, type Pane } from "./fit";
import { hemBox } from "./hem";
import { gateGap, homestead, quarter, type Gate } from "./homestead";
import { leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { doorSize, share, SURROUND } from "./openings";
import { baguettes, easel, hangingSign, type Emblem } from "./signs";
import { flat, timber, vec } from "./slab";
import { awning, display, type Goods } from "./stall";
import { woodInk } from "./wall";

const SKIN: WallSpec = { at: "plaster", tint: { plaster: "wall", stone: "stone" } },
  COVER: CoverSpec = { at: "tile", size: 0.28 };
const roofOf = (v: Values) =>
  coverOf(v, COVER, { w: num(v, "deep") + 0.26, d: num(v, "wide") + 0.26, pitch: rad(v, "pitch") });
/** 面包店：门脸在长边。一扇大橱窗，窗下的台子上摆着刚出炉的，头顶一张条纹布篷，门边挑着招牌 */
const build = (v: Values, look: number): Build => {
  /* 先按山墙朝前盖：W 是进深，D 是门脸多宽，最后转过来 */
  const W = num(v, "deep"),
    D = num(v, "wide"),
    H = num(v, "tall"),
    skin = coarser(wallOf(v, SKIN), 1.14),
    cover = roofOf(v),
    fit = fitOf(v, skin, 0.011),
    { stone, wood } = skin,
    foot = plinthed(skin) ? footing(v, H * 0.34, 0.5) : 0,
    way = look % 2 ? -1 : 1,
    { wide: doorW, tall: doorH } = doorSize(fit.door, 0.35, Math.min(0.6, H - 0.12), D * 0.3),
    /* 门脸：门在一头，橱窗占剩下的 */
    edge = D / 2 - 0.09,
    doorX = way * (edge - doorW / 2 - SURROUND),
    from = doorX - way * (doorW / 2 + SURROUND + 0.05),
    room = Math.abs(from + way * edge),
    shopW = eased(num(v, "shop"), room - 0.04, 1.6),
    shopX = from - way * (room / 2),
    sill = Math.max(foot + 0.06, 0.3),
    glassH = Math.min(0.42, H - sill - 0.16),
    /* 一排几扇：每扇方方的 */
    lights = Math.max(1, Math.round(shopW / 0.34)),
    each = shopW / lights,
    size = Math.min(each / 1.16, glassH / 1.16),
    winY = sill + (size * 1.16) / 2 + 0.02,
    face = W / 2,
    hoodY = Math.min(H - 0.06, winY + size * 0.58 + 0.07),
    ends = share(-W / 2 + 0.14, W / 2 - 0.14, 1, 0.3),
    gate: Gate = { side: 1, x: doorX, wide: doorW, tall: doorH, kind: fit.door },
    panes: Pane[] = [],
    walls = [
      flat([0, 0, D / 2], 0),
      flat([W / 2, 0, 0], Math.PI / 2),
      flat([0, 0, -D / 2], Math.PI),
      flat([-W / 2, 0, 0], -Math.PI / 2),
    ];
  for (let i = 0; i < lights; i++)
    panes.push({
      on: walls[1],
      side: 1,
      x: shopX + (i - (lights - 1) / 2) * each,
      y: winY,
      kind: "square",
      size,
      seed: look + i,
    });
  /* 两头山墙、背面各一两扇 */
  for (const side of [0, 2])
    for (const x of ends)
      panes.push({
        on: walls[side],
        side,
        x,
        y: foot + (H - foot) * 0.55,
        kind: fit.pane ?? "arch",
        size: 0.18,
        seed: look + side + 7,
        roomy: true,
      });
  for (const x of share(-D / 2 + 0.2, D / 2 - 0.2, 2, 0.4))
    panes.push({
      on: walls[3],
      side: 3,
      x,
      y: foot + (H - foot) * 0.55,
      kind: fit.pane ?? "arch",
      size: 0.17,
      seed: look + 17,
      roomy: true,
    });
  const home = homestead({
      w: W,
      d: D,
      tall: H,
      pitch: rad(v, "pitch"),
      skin,
      cover,
      fit,
      wood,
      foot,
      seed: look,
      gate,
      panes,
    }),
    top = home.ridge + cover.rise,
    stackZ = way * D * 0.27,
    props: Lean[] = on(v, "clutter")
      ? [
          {
            kind: (["sacks", "barrel", "sacks", "wood", "sacks"] as const)[look],
            x: -W / 2 - 0.03,
            z: -way * D * 0.2,
            yaw: -Math.PI / 2,
            wide: 0.5,
          },
        ]
      : [],
    eyes = Math.round(num(v, "dormers")),
    lit = on(v, "porch-lamp"),
    lamp = { x: doorX - way * (doorW / 2 + SURROUND + 0.02), y: doorH * 0.98, z: face },
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(p.x, p.y);
        return { ...lampAt(q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06), face: Math.atan2(q.N.x, q.N.z) };
      }),
      ...(lit ? [{ ...doorGlow(lamp), x: face + 0.12, z: -lamp.x }] : []),
    ],
    sign = str(v, "sign") as Emblem | "none",
    goods: Goods[] = (
      [
        ["loaf", "bread", "loaf"],
        ["bread", "loaf", "jar"],
        ["loaf", "cheese", "bread"],
        ["bread", "bread", "loaf"],
        ["loaf", "jar", "bread"],
      ] as Goods[][]
    )[look];
  return quarter({
    parts: home.tiles,
    feet: [
      ...plot(W + 0.04, D + 0.04, BARE),
      {
        x: face + 0.2,
        z: -doorX,
        rx: 0.25,
        rz: 0.16,
        yaw: Math.PI / 2,
        bare: 0.09,
        lush: LOWER,
        dark: 0.1,
        door: true,
      },
      { x: face + 0.16, z: -shopX, rx: 0.16, rz: shopW * 0.46, bare: 0.08, lush: LOWER, dark: 0.3 },
      ...leanFeet(props),
    ],
    blocks: [
      ...fence(W, D, H),
      { t: "post", x: face + 0.13, z: -shopX, r: 0.14, top: sill },
      ...leanBlocks(props),
    ],
    hem: [
      hemBox(W + 0.06, D + 0.06, [
        gateGap(gate, W, D),
        { x: face, z: -shopX, r: shopW * 0.4 },
        ...leanGaps(props),
      ]),
    ],
    lamps,
    vents: on(v, "stack") ? [{ x: -W * 0.16, y: top + 0.3, z: stackZ, r: 0.055 }] : undefined,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined;
      yield* home.body(l, detail);
      yield;
      into.zone = "trim";
      /* 橱窗底下的台子：两只木托，一块厚板，摆着面包 */
      const deep = 0.2,
        shelf = sill - 0.045,
        z0 = -shopX - shopW / 2,
        z1 = -shopX + shopW / 2;
      timber(
        into,
        [vec(face + deep / 2 + 0.01, shelf, z0 - 0.02), vec(face + deep / 2 + 0.01, shelf, z1 + 0.02)],
        {
          wide: deep,
          tall: 0.034,
          colours: wood,
          seed: look + 3,
          bevel,
        },
      );
      for (const z of far ? [] : [z0 + 0.06, z1 - 0.06])
        timber(into, [vec(face, shelf - 0.17, z), vec(face + deep * 0.86, shelf - 0.02, z)], {
          wide: 0.04,
          tall: 0.045,
          colours: wood,
          seed: look + 4,
        });
      const heaps = Math.max(2, Math.min(3, Math.round(shopW / 0.26)));
      for (let i = 0; i < heaps; i++) {
        yield;
        display(
          l,
          goods[i % goods.length],
          [face + deep * 0.52 + 0.01, shelf + 0.018, z0 + ((z1 - z0) * (i + 0.5)) / heaps],
          shopW / heaps,
          look * 9 + i + 3,
          far ? 2 : 1,
        );
      }
      yield;
      /* 布篷：条纹顺着坡走，前沿一排圆边 */
      const stripes = Math.max(3, Math.round((shopW + 0.14) / 0.125)) | 1,
        span = shopW + 0.14,
        out = num(v, "awn"),
        cloth = ink(str(v, "cloth")),
        cream = ink("#fff0dc");
      if (out > 0.05) {
        const m = place([face, 0, -shopX], Math.PI / 2),
          tent = new Solid();
        for (let i = 0; i < stripes; i++)
          awning(tent, {
            line: [
              [0.006, hoodY + 0.13],
              [out * 0.5, hoodY + 0.078],
              [out, hoodY],
            ],
            x0: -span / 2 + (span * i) / stripes,
            x1: -span / 2 + (span * (i + 1)) / stripes,
            colour: i % 2 ? cream : cloth,
            flap: 0.06,
            first: !i,
            last: i === stripes - 1,
            seed: look + i,
            detail: far ? 2 : 1,
          });
        timber(
          tent,
          [vec(-span / 2 - 0.01, hoodY + 0.136, 0.01), vec(span / 2 + 0.01, hoodY + 0.136, 0.01)],
          {
            wide: 0.034,
            tall: 0.034,
            colours: wood,
            seed: 2,
            bevel,
          },
        );
        for (const s of far ? [] : [-1, 1])
          timber(
            tent,
            [
              vec(s * (span / 2 - 0.012), hoodY - 0.12, 0),
              vec(s * (span / 2 - 0.012), hoodY - 0.005, out * 0.92),
            ],
            {
              wide: 0.02,
              tall: 0.022,
              colours: wood,
              seed: 3,
            },
          );
        into.as("open", () => into.add(tent, m));
      }
      yield;
      if (sign !== "none")
        hangingSign(
          into,
          [face + 0.01, Math.min(H - 0.02, doorH + SURROUND + 0.14), -(doorX + way * (doorW / 2 + 0.02))],
          Math.PI / 2,
          {
            kind: sign,
            board: "#8c6a52",
            wood,
            seed: look,
            detail,
          },
        );
      if (lit) {
        const one = new Solid();
        doorLamp(one, { x: lamp.x, y: lamp.y, z: 0 }, wood, look + 80, detail);
        into.add(one, place([face, 0, 0], Math.PI / 2));
      }
      if (on(v, "easel") && !far) {
        easel(into, place([face + 0.36, 0, -(doorX + way * (doorW / 2 + 0.06))], Math.PI / 2 - way * 0.3), {
          kind: sign === "none" ? "loaf" : sign,
          wood: woodInk("#b98a63"),
          seed: look,
          detail,
        });
        baguettes(into, vec(face + 0.12, 0, -(from - way * 0.02)), look, detail);
      }
      yield;
      for (let i = 0; i < eyes; i++) {
        yield;
        dormer(l, {
          y: home.slope,
          at: W * 0.34,
          m: place([0, 0, (i - (eyes - 1) / 2) * Math.min(0.72, D * 0.42)], Math.PI / 2),
          wall: skin,
          cover,
          wood,
          glass: GLASS,
          look: fit.look,
          seed: look + i,
          detail,
        });
      }
      yield;
      leanOn(l, props, look, detail);
      if (on(v, "stack"))
        chimney(into, {
          x: -W * 0.16,
          z: stackZ,
          from: home.right.y(W * 0.16 + 0.12) - 0.08,
          to: top + 0.3,
          wide: 0.2,
          colours: stone,
          seed: look + 2,
          detail,
        });
    },
  });
};
export const bakery = house({
  id: "bakery",
  name: "面包店",
  staging: { as: ["hero", "far"], mood: ["town", "village", "festival", "winter"], wide: 1.2 },
  rock: BUILT,
  knobs: [
    roams(metres("wide", "多宽", 1.2, 2.6, 1.7), [1.5, 2.1]),
    roams(metres("deep", "多深", 0.8, 1.8, 1.16, 0.02), [1, 1.34]),
    roams(metres("tall", "墙多高", 0.7, 1.4, 0.86, 0.02), [0.8, 1.08]),
    ...wallKnobs(SKIN),
    plinthKnob(0.5, 0.16),
    ...coverKnobs(COVER),
    roams(steep(46), [37, 56]),
    { t: "tog", key: "stack", name: "烟囱", at: true, roam: 0.9 },
    { ...count("dormers", "屋顶几扇小窗", 0, 3, 1), zone: "roof", roam: [0, 2] } as Knob,
    { ...metres("shop", "橱窗多宽", 0.4, 1.6, 0.78, 0.02), zone: "open", roam: [0.62, 1.1] } as Knob,
    { ...metres("awn", "布篷伸多远", 0, 0.5, 0.3, 0.01), zone: "open", roam: [0.24, 0.4] } as Knob,
    ...fitKnobs({ door: "arch", pane: "arch", shutter: false }),
    {
      t: "sel",
      key: "sign",
      name: "招牌",
      zone: "trim",
      at: "pretzel",
      options: [
        ["pretzel", "扭结饼"],
        ["loaf", "面包"],
        ["wheat", "麦穗"],
        ["cup", "杯子"],
        ["none", "不挂"],
      ],
      roam: ["pretzel", "loaf", "wheat"],
    },
    { t: "tog", key: "porch-lamp", name: "门口的灯", zone: "lamp", at: true, roam: 0.7 },
    { t: "tog", key: "easel", name: "门口的小黑板", zone: "trim", at: true, roam: 0.6 },
    { t: "tog", key: "clutter", name: "靠墙的东西", at: true },
    roams(colour("cloth", "布篷", "#d98770"), ["#d98770", "#7f9f98", "#d9a95c", "#8fa7c0", "#b98a9c"]),
    { ...colour("wall", "墙", PLASTER), needs: PLASTERY },
    colour("stone", "石头", STONE),
    colour("wood", "木头", WOOD),
  ],
  styles: [
    { name: "木架店", values: { skin: "timber", cover: "shake", pane: "square" }, wild: 1 },
    { name: "红砖店", values: { skin: "brick", cover: "slate", pane: "square" }, wild: 1 },
    { name: "石头店", values: { skin: "rubble", cover: "tile" }, wild: 0.7 },
    { name: "白板店", values: { skin: "lap", cover: "tile", pane: "square", shutter: true }, wild: 1 },
    { name: "草顶店", values: { cover: "straw", pane: "round" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(roofOf(v), rad(v, "pitch")),
});

export default bakery;
