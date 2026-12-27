import { rooted } from "../props/rooted";
import { blend, dice, ink, place, smooth } from "../../engine/kit/clay";
import { num, on, str, type Asset, type Block } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { woodInk } from "../houses/wall";
import { sew } from "../../engine/kit/pane";
import { drape, flutter } from "./cloth";
import { cord, LOOKS, looks, pole, stand, vec, wraps } from "./common";
import { along, timber as board } from "../props/parts";
import { choice, coil, crateBox, hamper, keg, pail, roam, rod, suit, woods } from "./trinkets";

const SPAN = 0.7;

/** 小木筏：几根圆木用绳子捆在一起，立一根桅杆，挂一面三角帆 */
export const raft: Asset = {
  id: "raft",
  name: "小木筏",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    roam(count("logs", "几根圆木", 3, 9, 5), [4, 7]),
    roam(metres("long", "圆木多长", 0.4, 1.6, 0.86, 0.02), [0.72, 1.06]),
    roam(metres("fat", "圆木多粗", 0.03, 0.12, 0.066, 0.002), [0.05, 0.078]),
    { t: "num", key: "uneven", name: "长短差多少", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: 0.45 },
    roam(count("ties", "捆几道绳", 1, 4, 2), [2, 3]),
    roam(metres("mast", "桅杆多高", 0, 1.6, 0.92, 0.02), [0.72, 1.08]),
    choice(
      "rig",
      "什么帆",
      "tri",
      [
        ["tri", "三角帆"],
        ["square", "方帆"],
        ["hut", "不挂帆，搭个草棚"],
        ["bare", "只有杆子"],
      ],
      ["tri", "square", "tri", "square", "hut", "tri"],
    ),
    roam(metres("sail", "帆多大", 0, 1, 0.52, 0.02), [0.42, 0.62]),
    { t: "num", key: "blow", name: "帆鼓多少", min: 0, max: 1, step: 0.05, at: 0.6, d: 2, roam: 0.35 },
    { t: "tog", key: "flag", name: "杆头有小旗", at: true, roam: 0.6 },
    choice(
      "cargo",
      "筏上放着",
      "none",
      [
        ["none", "空着"],
        ["keg", "木桶"],
        ["crate", "一箱果子"],
        ["fish", "钓竿和一桶鱼"],
        ["coil", "一盘绳子"],
        ["basket", "一筐花"],
      ],
      ["keg", "crate", "fish", "coil", "basket", "none", "coil", "basket", "none", "keg", "crate", "fish"],
    ),
    ...suit(
      "cloth:0:0",
      [
        ["#fff1da", "#df7d69"],
        ["#fff1da", "#df7d69"],
        ["#f2d9a8", "#7fa9a2"],
        ["#e9a987", "#fff0dc"],
        ["#cfe0d6", "#6f9fae"],
        ["#f7e6c0", "#e3b458"],
      ],
      colour("cloth", "帆", "#fff1da"),
      colour("trim", "帆边和小旗", "#df7d69"),
    ),
    roam(colour("wood", "圆木", "#b98462"), woods("#b98462", 0, 3)),
  ],
  pieces: (v) =>
    looks("raft", v, function* (l, i, detail) {
      const into = l.solid,
        r = dice(i * 85 + 25),
        plain = detail === 2,
        n = num(v, "logs"),
        L = num(v, "long") / 2,
        R = num(v, "fat"),
        wood = woodInk(str(v, "wood")),
        wide = (n - 1) * R * 1.93,
        tops: number[] = [];
      for (let k = 0; k < n; k++) {
        const z = -wide / 2 + k * R * 1.93,
          fat = R * r.of(0.93, 1.06),
          slip = r.of(-0.5, 0.5) * num(v, "uneven") * 0.14,
          half = L * (1 - Math.abs(r() - 0.5) * num(v, "uneven") * 0.14);
        tops.push(R + fat);
        pole(
          into,
          vec(-half + slip, R, z),
          vec(half + slip, R + r.of(-0.004, 0.004), z + r.of(-0.006, 0.006)),
          {
            from: fat,
            to: fat * 0.95,
            colours: wood,
            seed: i * 9 + k,
            detail,
            sides: 8,
            ends: "both",
            snug: true,
          },
        );
      }
      /* 绳子：横着压过去，一上一下兜住每根木头 */
      const ties = num(v, "ties");
      for (let k = 0; k < ties; k++) {
        const x = ties === 1 ? 0 : -L * 0.66 + (L * 1.32 * k) / (ties - 1);
        for (const d of [-0.5, 0.5]) {
          const path = [vec(x + d * 0.036, R * 0.5, -wide / 2 - R * 1.06)];
          for (let q = 0; q < n; q++) {
            const z = -wide / 2 + q * R * 1.93;
            path.push(vec(x + d * 0.036 + r.of(-0.003, 0.003), tops[q] + 0.012, z));
            if (q < n - 1 && !plain) path.push(vec(x + d * 0.036, tops[q] - R * 0.04, z + R * 0.965));
          }
          path.push(vec(x + d * 0.036, R * 0.5, wide / 2 + R * 1.06));
          cord(into, path, {
            r: 0.018,
            detail,
            rows: plain ? undefined : path.length * (detail || ties > 2 ? 2 : 3),
          });
        }
      }
      yield;
      const rig = str(v, "rig"),
        M = rig === "hut" ? 0 : num(v, "mast"),
        S = rig === "bare" ? 0 : num(v, "sail"),
        x0 = -L * 0.16,
        deckY = R * 1.96,
        cargo = str(v, "cargo"),
        side = i % 2 ? 1 : -1,
        /* 草棚在后半截，东西都放前半截 */
        cx = rig === "hut" ? L * 0.62 : L * 0.55,
        cz = side * wide * 0.24;
      if (cargo === "keg") {
        keg(into, place([cx, deckY, cz]), 0.09, "#a9704f", i + 3, detail);
        if (wide > 0.4)
          keg(
            into,
            place([cx - 0.02, deckY + 0.075, -cz * 1.1], 0.4, 1, Math.PI / 2),
            0.075,
            "#c39264",
            i + 5,
            detail,
          );
      } else if (cargo === "crate")
        crateBox(l, place([cx, deckY, cz], side * 0.2), [0.22, 0.12, 0.18], {
          load: i % 2 ? "apples" : "pumpkins",
          seed: i + 2,
          detail,
        });
      else if (cargo === "fish") {
        pail(l, [cx, deckY, cz], 0.075, { load: "fish", seed: i + 2, detail, metal: true });
        rod(into, vec(L * 0.2, deckY + 0.02, -cz), vec(L * 1.32, deckY + 0.46, -cz * 2.1), 0.36, detail);
      } else if (cargo === "coil") coil(into, [cx, deckY, cz], 0.11, detail, i + 1);
      else if (cargo === "basket") hamper(l, [cx, deckY, cz], 0.1, { load: "flowers", seed: i + 1, detail });
      if (rig === "hut") {
        /* 小草棚：四根短柱，两片斜顶，顶上盖着草席 */
        const x1 = -L * 0.78,
          x2 = L * 0.18,
          w = Math.min(wide * 0.42, 0.2),
          h = Math.min(0.42, num(v, "mast") * 0.4),
          top = deckY + h + 0.13,
          straw = [ink("#e0b970"), ink("#d3a862"), ink("#ebcb8c")];
        for (const x of [x1 + 0.04, x2 - 0.04])
          for (const z of [w, -w])
            pole(into, vec(x, deckY - 0.02, z), vec(x, deckY + h, z), {
              from: 0.018,
              colours: wood,
              seed: i + 60,
              detail,
              sides: 6,
            });
        pole(into, vec(x1 - 0.05, top + 0.004, 0), vec(x2 + 0.05, top + 0.004, 0), {
          from: 0.016,
          colours: wood,
          seed: i + 61,
          detail,
          sides: 6,
          ends: "both",
        });
        for (const s of [1, -1] as const)
          drape(
            into,
            (u, q) => {
              const a = s > 0 ? u : 1 - u,
                y = q;
              return vec(
                x1 - 0.06 + (x2 - x1 + 0.12) * a,
                deckY + h - 0.03 + (top - deckY - h + 0.03) * y - 0.012 * Math.sin(Math.PI * y),
                s * (w + 0.075) * (1 - y),
              );
            },
            {
              nu: plain ? 1 : 16,
              nv: plain ? 1 : 3,
              colour: (a, b) => straw[plain ? 0 : (a * 2 + b) % 3],
              lining: ink("#b58c52"),
              seed: 4,
            },
          );
        /* 棚里铺一张席子 */
        board(
          {
            size: [w * 1.7, x2 - x1 - 0.08, 0.014],
            seed: i,
            colours: woodInk(str(v, "trim")),
            bevel: 0.003,
            detail,
          },
          along([x1 + 0.04, deckY + 0.012, 0], [x2 - 0.04, deckY + 0.012, 0], [0, 1, 0]),
          into,
        );
      }
      if (M < 0.05) return;
      const lean = 0.05 * M,
        head = vec(x0 - lean, R + M, 0);
      pole(into, vec(x0, R * 0.8, 0), head, {
        from: 0.031,
        to: 0.025,
        colours: wood,
        seed: i + 60,
        detail,
        sides: 8,
      });
      wraps(into, {
        m: place([x0 - 0.004, R * 2 + 0.03, 0]),
        r: 0.031,
        thick: 0.02,
        count: 3,
        seed: i + 2,
        detail,
      });
      if (rig === "square" && S > 0.05) {
        /* 方帆：挂在一根横杆上，肚子往前鼓，下面两个角拉着绳 */
        const w = Math.min(S * 0.86, wide * 0.5 + 0.2),
          tall = Math.min(S * 1.05, M * 0.68),
          yard = head.y - 0.12,
          bx = (y: number) => x0 - (lean * (y - R)) / M + 0.034,
          full = 0.05 + num(v, "blow") * S * 0.22,
          cloth = ink(str(v, "cloth")),
          trim = ink(str(v, "trim")),
          /* 帆斜着兜风，从正面、侧面看都是一整面 */
          way = side * (0.75 + 0.3 * r()),
          turned = (fore: number, y: number, across: number) =>
            vec(
              bx(yard) - 0.034 + fore * Math.cos(way) + across * Math.sin(way),
              y,
              across * Math.cos(way) - fore * Math.sin(way),
            ),
          sheet = (u: number, q: number) =>
            turned(
              0.034 +
                full *
                  Math.sin(Math.PI * Math.min(1, 0.12 + q * 0.8)) *
                  (0.55 + 0.45 * Math.sin(Math.PI * u)),
              yard - 0.012 - q * tall + 0.03 * Math.sin(Math.PI * u) * q,
              (u - 0.5) * 2 * w * (0.92 + 0.1 * q),
            ),
          from = l.leafy.pos.length / 3,
          luck = r(),
          face = vec(Math.cos(way), 0.2, -Math.sin(way)),
          /* 中间一道宽条，或者上下几道横条 */
          bars = i % 2 > 0,
          rows = [5, 5, 5][detail],
          cols = plain ? 5 : 10;
        pole(into, turned(0.022, yard, -w - 0.04), turned(0.022, yard, w + 0.04), {
          from: 0.017,
          to: 0.015,
          colours: wood,
          seed: i + 70,
          detail,
          sides: 6,
          ends: "both",
        });
        const spans: [number, number, number, number][] = bars
          ? Array.from({ length: 5 }, (_, k) => [0, 1, k / 5, (k + 1) / 5])
          : [
              [0, 0.36, 0, 1],
              [0.36, 0.64, 0, 1],
              [0.64, 1, 0, 1],
            ];
        const where: [number, number][] = [];
        spans.forEach(([u0, u1, q0, q1], k) => {
          const nu = Math.max(1, Math.round((u1 - u0) * cols)),
            nv = Math.max(1, Math.round((q1 - q0) * rows));
          for (let b = 0; b <= nv; b++)
            for (let a = 0; a <= nu; a++) where.push([u0 + ((u1 - u0) * a) / nu, q0 + ((q1 - q0) * b) / nv]);
          flutter(l.leafy, (u, q) => sheet(u0 + (u1 - u0) * u, q0 + (q1 - q0) * q), {
            nu,
            nv,
            colour: () => (k % 2 ? trim : cloth),
            sway: 0.5,
            luck,
            face,
          });
        });
        sew(l.leafy, from, {
          at: sheet,
          free: (u, q) => smooth(0, 0.3, q) * smooth(1.15, 0.7, q + Math.abs(u - 0.5) * 0.3),
          where: (k) => where[k - from],
          out: face,
          give: 1.2,
          hz: 1.8,
          hush: 0.14,
          belly: 0.03,
          firm: 0.5,
        });
        if (!plain)
          for (const z of [1, -1])
            cord(
              into,
              [
                sheet(z > 0 ? 1 : 0, 1),
                vec(sheet(z > 0 ? 1 : 0, 1).x * 0.7 + L * 0.1, deckY, sheet(z > 0 ? 1 : 0, 1).z * 0.9),
              ],
              {
                r: 0.0065,
                detail,
              },
            );
        wraps(into, {
          m: place([bx(yard) - 0.034, yard, 0]),
          r: 0.029,
          thick: 0.017,
          count: 2,
          seed: i + 4,
          detail,
        });
      } else if (S > 0.05) {
        /* 帆：一条直边贴着桅杆，底边挂在横杆上，斜边兜着风 */
        const low = R * 2 + 0.13,
          tall = Math.max(0.12, Math.min(M - low - 0.05, S * 1.35)),
          at = (y: number) => vec(x0 - (lean * y) / M, y + R, 0),
          foot = at(low),
          tip = at(low + tall),
          clew = foot.clone().add(vec(S * 0.98, 0.012, 0.05)),
          full = num(v, "blow") * S * 0.24,
          cloth = ink(str(v, "cloth")),
          trim = ink(str(v, "trim")),
          dim = blend(cloth, ink("#a58a98"), 0.22);
        pole(into, foot.clone().add(vec(-0.05, -0.012, -0.004)), clew.clone().add(vec(0.05, -0.008, 0.004)), {
          from: 0.017,
          to: 0.014,
          colours: wood,
          seed: i + 70,
          detail,
          sides: 6,
          ends: "both",
        });
        const sheet = (u: number, q: number) => {
          /* q 从桅杆尖往下到底边，u 从桅杆往外 */
          const a = tip.clone().lerp(foot, q),
            b = tip.clone().lerp(clew, q),
            p = a.lerp(b, u);
          p.z +=
            full *
              Math.sin(Math.PI * Math.min(1, u * 0.95)) *
              Math.sin(Math.PI * Math.min(0.96, q * 0.9)) *
              1.2 +
            0.02;
          p.x += 0.02 * Math.sin(Math.PI * q) * u;
          return p;
        };
        const luck = r(),
          face = vec(0, 0.2, 1),
          from = l.leafy.pos.length / 3,
          [nu, nv] = [[6, 4, 2][detail], [9, 6, 3][detail]];
        flutter(l.leafy, (u, q) => sheet(u * 0.88, q), {
          nu,
          nv,
          colour: (u, q) => blend(cloth, dim, 0.7 * Math.abs(u - 0.45) * q),
          sway: 1.6,
          luck,
          face,
        });
        /* 斜边上包一条色边：单独一条，边界才利落 */
        flutter(l.leafy, (u, q) => sheet(0.88 + u * 0.12, q), {
          nu: 1,
          nv,
          colour: () => trim,
          sway: 1.6,
          luck,
          face,
        });
        /* 帆和色边缝成一整块：桅杆那边、底下那根杆子上绑着，斜边最活 */
        const many = (nu + 1) * (nv + 1);
        sew(l.leafy, from, {
          at: sheet,
          free: (u, q) => smooth(0, 0.55, u) * smooth(1, 0.7, q) * smooth(0, 0.4, q),
          where: (k) => {
            const n = k - from,
              [m, wide] = n < many ? [n, nu + 1] : [n - many, 2],
              u = (m % wide) / (wide - 1);
            return [n < many ? u * 0.88 : 0.88 + u * 0.12, Math.floor(m / wide) / nv];
          },
          out: face,
          give: 1.3,
          hz: 1.8,
          hush: 0.14,
          firm: 0.5,
        });
        for (const y of [low + 0.02, low + tall - 0.012])
          wraps(into, {
            m: place([at(y).x, at(y).y, 0]),
            r: 0.029,
            thick: 0.017,
            count: 2,
            seed: i + 4,
            detail,
          });
      }
      if (on(v, "flag")) {
        const c = ink(str(v, "trim"));
        flutter(
          l.leafy,
          (u, q) =>
            vec(
              head.x + 0.02 + u * 0.15,
              head.y - 0.012 - q * 0.085 * (1 - u) - u * 0.043 + 0.008 * Math.sin(u * 7),
              0.012 * Math.sin(u * 6) + 0.004,
            ),
          {
            nu: plain ? 1 : 4,
            nv: 1,
            colour: (u) => blend(c, ink("#fff0da"), u * 0.25),
            sway: 3,
            luck: r(),
            face: vec(0, 0.2, 1),
          },
        );
      }
      if (rig === "tri" && S > 0.05 && !plain)
        cord(into, [vec(x0 + S * 0.94, R * 2 + 0.13 + R, 0.05), vec(L * 0.86, R * 2, wide * 0.3)], {
          r: 0.0065,
          detail,
        });
    }),
  lay(site, v) {
    const r = dice(site.seed * 19 + 77),
      L = num(v, "long") / 2,
      R = num(v, "fat"),
      half = ((num(v, "logs") - 1) * R * 1.93) / 2 + R,
      blocks: Block[] = [
        { t: "slab", x: 0, z: 0, rx: L, rz: half, yaw: 0, top: R * 2 },
        ...[-0.7, 0, 0.7].map((t) => ({
          t: "post" as const,
          x: t * L,
          z: 0,
          r: Math.min(half, L * 0.4),
          top: R * 1.9,
        })),
      ];
    return stand(site, SPAN, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, -R * 0.62, 0], 0, 1, r.of(-0.02, 0.02), r.of(-0.02, 0.02)),
          lie: true,
          tint: r.of(0.96, 1.04),
          wet: "float",
        },
      ],
      feet: [-0.55, 0, 0.55].map((t) => ({
        x: t * L,
        z: 0,
        rx: L * 0.48,
        rz: half * 0.94,
        bare: 0.08,
        dark: 0.5,
      })),
      blocks,
    });
  },
  staging: { as: ["water", "near"], mood: ["coast", "valley", "camp", "wild"], wide: 0.6 },
};

export default rooted(raft);
