/**
 * 边画边变的那些（路、篱笆、墙、溪水）：不开浏览器，假装一笔从 1 米慢慢画到 3 米，每次多 5 厘米。
 * 画面靠零件和位置判断“没变”（things.ts 的 sig），变了的会缩掉重长，所以前面铺好的必须一动不动。
 * 数两样：每一步有几成零件变了；中段以前变了几件，应当一件都没有。
 * （笔迹太短、笔尖那一截已经盖过中段时，只看那一截以前的。）
 */
import { bundle } from "./node.mjs";
const { ASSETS } = await bundle(`export { ASSETS } from "ROOT/src/assets";`);

const only = process.argv.slice(2),
  world = { height: (x, z) => 0.05 * Math.sin(x) + 0.03 * z, inside: () => true },
  /** 直直架在两头之间的，尽头一挪整座都要跟着转，不算 */ RIGID = /bridge|^dock$/,
  /** 笔尖后面多长一截可以变，米。一档、一段当一件的，得等那一档走完才定得下来 */
  TAIL = {
    /* 弯道上最大的那种石板有三十多厘米，正中离笔尖再远一点 */ flagstones: 0.95,
    /* 路面的颜料半米一张，按正中算，比最后那几块板再往后一截；木板隔三十厘米一块 */ "brick-path": 0.9,
    "rail-track": 0.9,
    "board-path": 1.05,
    "log-path": 0.9,
    "lawn-slabs": 0.9,
    /* 半个花样一段，走完才知道这一段里放几颗 */ "mosaic-path": 1,
    "picket-fence": 1,
    "rail-fence": 1.3,
    /* 石头只动最后半米多；藤斜着爬上墙头，墙头没定下来，它也定不下来 */ "stone-wall": 0.85,
    "brick-wall": 1.25,
    "string-lights": 1.8,
    /* 一档一档的，走完一档才定得下来 */ "iron-fence": 1.4,
    "bamboo-fence": 1.35,
    "rope-fence": 1.3,
    "wattle-fence": 1,
    "lattice-screen": 1.4,
    balustrade: 1.45,
    "city-wall": 2.7,
    /* 屋子要看清前面两间往哪弯才定得下来，山墙又在最前头 */ "long-house": 1.9,
    arcade: 2.3,
    pergola: 2.3,
  },
  cm = (v) => Math.round(v * 100) / 100,
  /* 手画的线：走一步记一点，落在一厘米的格子上 */
  drawn = (at) => (long) =>
    Array.from({ length: Math.round(long / 0.05) + 1 }, (_, i) => at(i * 0.05).map(cm)),
  lines = {
    直: drawn((s) => [s - 1.5, 0.006 * Math.sin(s * 23)]),
    弯: drawn((s) => [s * 0.9 - 1.4, 0.3 * Math.sin(s * 2.1)]),
  };
let bad = 0;
for (const a of ASSETS) {
  if (a.place !== "line" || a.rigid || RIGID.test(a.id) || (only.length && !only.includes(a.id))) continue;
  const v = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    tail = TAIL[a.id] ?? 0.7,
    said = [];
  for (const [name, line] of Object.entries(lines)) {
    const whole = line(3),
      /** 走到笔迹的哪里 */
      along = (x, z) => {
        let best = 0,
          d = Infinity;
        whole.forEach((p, i) => {
          const q = Math.hypot(p[0] - x, p[1] - z);
          if (q < d) [d, best] = [q, i * 0.05];
        });
        return best;
      },
      shot = (long) => {
        const laid = a.lay({ points: line(long), r: a.span, yaw: 0.7, seed: 5 }, { ...v }, world),
          pieces = [...a.pieces(v), ...(laid.own ?? [])],
          puts = new Map(
            laid.puts.map((p) => [
              pieces[p.piece].key +
                "|" +
                Array.from(p.m.elements, (e) => Math.round(e * 500)).join() +
                "|" +
                [p.tint ?? 1].flat().map((t) => t.toFixed(3)),
              along(p.m.elements[12], p.m.elements[14]),
            ]),
          ),
          feet = new Map(
            laid.feet.map((f) => [
              JSON.stringify(Object.values(f).map((n) => (typeof n === "number" ? Math.round(n * 1000) : n))),
              along(f.x, f.z),
            ]),
          );
        return { puts, feet };
      };
    let was = shot(1),
      share = 0,
      steps = 0,
      early = 0,
      treads = 0,
      back = 0;
    for (let long = 1.05; long < 3.001; long += 0.05) {
      const now = shot(long),
        gone = (k) => [...was[k]].filter(([sig]) => !now[k].has(sig)).map(([, s]) => s),
        moved = gone("puts"),
        half = Math.min((long - 0.05) / 2, long - 0.05 - tail);
      steps++;
      share += moved.length / Math.max(1, was.puts.size);
      early += moved.filter((s) => s < half).length;
      treads += gone("feet").filter((s) => s < half).length;
      back = Math.max(back, ...moved.map((s) => long - 0.05 - s), 0);
      was = now;
    }
    if (early || treads) bad++;
    said.push(
      `${name}：每步变 ${((share / steps) * 100).toFixed(1)}%，最远变到笔尖后面 ${back.toFixed(2)} 米，中段以前变了 ${early} 件、脚印 ${treads} 个`,
    );
  }
  console.log(`${a.name.padEnd(6)} ${said.join("；")}`);
}
/*
 * 一间一间的房子（长屋、长廊、花架长廊、廊桥）从刚画出 20 厘米起（界面里再短就先不盖），照界面里的走法：正画着的带 draft，
 * 起笔的朝向一够长就定下来。每一块都有名字（Put.as），名字还在、离得不远，画面上就是从原处挪过去；
 * 名字没了、或者隔着一座房子，才是拆了重长。
 *   画够一米多以后，最近三间以前的一动不动；
 *   每多画五厘米，拆掉的最多几块（从前是整座拆了重铺）。廊桥是直直架在两头之间的，尽头一挪整座跟着挪，
 *   一间长到放得下两片瓦时还要换一次瓦，另算；
 *   松手的那一下，什么都不变。
 */
const HOUSES = { "long-house": 2, arcade: 2, pergola: 2, "covered-bridge": Infinity },
  bend = (turn) => (long) => {
    let [x, z, way] = [0, 0, 0.2];
    return Array.from({ length: Math.round(long / 0.05) + 1 }, (_, i) => {
      const p = [cm(x + 0.005 * Math.sin(i * 7.1)), cm(z + 0.005 * Math.sin(i * 5.3))];
      way = 0.2 + turn(i * 0.05);
      x += Math.cos(way) * 0.05;
      z += Math.sin(way) * 0.05;
      return p;
    });
  },
  WAYS = {
    直: bend(() => 0),
    起手歪: bend((s) => (s < 0.2 ? 0.8 : 0)),
    弯: bend((s) => 0.8 * Math.sin(s * 1.4)),
    拐角: bend((s) => (s < 1.7 ? 0 : 1.4)),
  };
for (const a of ASSETS) {
  if (!(a.id in HOUSES) || (only.length && !only.includes(a.id))) continue;
  const v = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    said = [];
  for (const [name, line] of Object.entries(WAYS)) {
    let way, was;
    const shot = (long, draft) => {
        const site = { points: line(long), r: a.span, yaw: 0.7, seed: 5, open: true },
          got = way === undefined && a.aim?.(site, { ...v }, world);
        if (got && (got.sure || !draft)) way = got.way;
        const laid = a.lay({ ...site, draft: draft || undefined, way }, { ...v }, world),
          pieces = [...a.pieces(v), ...(laid.own ?? [])];
        return new Map(
          laid.puts.map((p) => [
            p.as,
            { key: pieces[p.piece].key, at: p.m.elements, bay: +p.as.split("|")[0], tint: String(p.tint) },
          ]),
        );
      },
      same = (p, q) =>
        !!q && p.key === q.key && p.tint === q.tint && p.at.every((e, i) => Math.abs(e - q.at[i]) < 2e-3),
      apart = (p, q) => Math.hypot(p.at[12] - q.at[12], p.at[13] - q.at[13], p.at[14] - q.at[14]);
    let most = 0,
      torn = 0,
      early = 0,
      long = 0.2;
    for (; long < 3.501; long += 0.05) {
      const now = shot(long, true);
      if (was?.size) {
        const bays = Math.max(...[...was.values()].map((p) => p.bay || 0)) + 1,
          gone = [...was].filter(([k, p]) => !now.has(k) || apart(p, now.get(k)) > 0.9).length;
        torn += gone;
        most = Math.max(most, gone);
        if (long > 1.15)
          early += [...was].filter(([k, p]) => p.bay < bays - HOUSES[a.id] && !same(p, now.get(k))).length;
      }
      was = now;
    }
    const free = shot(long - 0.05, false),
      jump = a.aim ? [...was].filter(([k, p]) => !same(p, free.get(k))).length : 0;
    if (most > (a.aim ? 12 : 50) || early || jump) bad++;
    said.push(`${name}：一步最多拆 ${most} 块，一共 ${torn} 块；前面的动了 ${early} 块；松手变了 ${jump} 块`);
  }
  console.log(`${a.name.padEnd(6)} ${said.join("；")}`);
}
console.log(bad ? `边画边变：${bad} 种情况前面的动了` : "边画边变：前面铺好的都没动");
if (bad) process.exitCode = 1;
