/** 这台电脑上的设置：画质、滚轮算什么。不跟着场面走，所以不进存档、不进预设，也不能撤销 */
import { lens, quality, stage } from "../app/world";
import { KNOBS, PRESETS, START, type Dials, type Mode, type Target } from "../engine/quality";
import { gaugePanel, type Curve } from "./gauge";
import { choice, pick, type Choice } from "./lang/lang";
import { outer, sync } from "./session";
import { keep, read } from "./store";

type Kept = {
  /** 哪一档；自己调过的存成 own，数在 dials 里 */ mode?: Mode | "own";
  target?: Target;
  /** 自动档上次停在第几级 */ level?: number;
  dials?: Partial<Dials>;
  wheel?: "auto" | "pad" | "mouse";
};
const kept = read<Kept>(".device", {}),
  usual = PRESETS.find((p) => p.id === "balanced")!.dials;
/* 档位的数以后可能会改，所以存的是档名，自己调过的才存数 */
if (kept.target) quality.target = kept.target;
if (kept.mode === "own") quality.set({ ...usual, ...kept.dials });
else if (kept.mode && kept.mode !== "auto") quality.pick(kept.mode);
if (kept.level !== undefined) quality.resume(kept.level);
/* 手机头一回打开：先从中间起步，撑得住再往上，不从平常那一级卡着往下退 */ else if (
  matchMedia("(pointer: coarse)").matches
)
  quality.resume(START);
const wheel = { now: kept.wheel ?? "auto" };
/** 滚轮算触控板还是鼠标。auto 是自己认，见 camera.ts 的 guess */
const useWheel = () => {
  lens.fixed = wheel.now === "auto" ? undefined : wheel.now;
  if (lens.fixed) lens.device = lens.fixed;
};
useWheel();
const save = () =>
  keep(".device", {
    mode: quality.mode ?? "own",
    target: quality.target,
    level: quality.level,
    dials: quality.mode ? undefined : quality.dials,
    wheel: wheel.now,
  } satisfies Kept);
/* 自动档停在哪一级，走的时候记一下，下次从那里开始 */
addEventListener("pagehide", () => quality.mode === "auto" && save());

const keyOf = (path: string) => path.slice("quality.".length),
  knobOf = (k: string) => KNOBS.find((q) => q.key === k)!;
/** 选项在界面上都是字，数和开关要转回去 */
const back = (k: string, v: unknown) => {
  const { picks } = knobOf(k);
  return picks ? picks.find(([p]) => String(p) === String(v))![0] : v;
};
/* 语言换了要重新打开网页，所以松手才换 */
outer.page = {
  get: () => choice,
  set(_, v, done) {
    if (done && v !== choice) pick(v as Choice);
  },
  done() {},
  initial: () => "auto",
};
outer.quality = {
  get(path) {
    const k = keyOf(path);
    if (k === "mode") return quality.mode ?? "";
    if (k === "target") return String(quality.target);
    if (k === "wheel") return wheel.now;
    /* 性能面板自己记着开没开、拉开没有、停在哪个角 */
    if (k === "gauge") return gaugePanel.on;
    if (k === "curve") return gaugePanel.curve;
    const v = quality.dials[k as keyof Dials];
    return knobOf(k).picks ? String(v) : v;
  },
  set(path, v, done) {
    const k = keyOf(path);
    if (k === "mode") quality.pick(v as Mode);
    else if (k === "target") quality.target = +(v as string) as Target;
    else if (k === "gauge") gaugePanel.on = !!v;
    else if (k === "curve") gaugePanel.plot(v as Curve);
    else if (k === "wheel") {
      wheel.now = v as "auto";
      useWheel();
    } else quality.set({ [k]: back(k, v) });
    stage.requestRender();
    if (!done) return;
    save();
    sync();
  },
  done() {
    save();
    sync();
  },
  initial(path) {
    const k = keyOf(path);
    if (k === "mode") return "auto";
    if (k === "target") return "60";
    if (k === "wheel") return "auto";
    if (k === "gauge") return false;
    if (k === "curve") return "fps";
    /* 选了哪一档，每一样就该是那一档的数，不算改过；自己调的才和平常的比 */
    const v = (quality.mode ? quality.dials : usual)[k as keyof Dials];
    return knobOf(k).picks ? String(v) : v;
  },
};
/* 自动档自己升降的时候，开着的那一页跟着变 */
quality.onChange = () => sync();
