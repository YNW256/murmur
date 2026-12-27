import { open, suite, check } from "./kit.mjs";
import fs from "node:fs";
const O = process.env.OUT;
const film = async (p, name, act, ms = 800) => {
  const c = await p.context().newCDPSession(p);
  let shots = [];
  c.on("Page.screencastFrame", async (f) => {
    shots.push([f.metadata.timestamp, f.data]);
    await c.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await c.send("Page.startScreencast", { format: "jpeg", quality: 82, everyNthFrame: 1 });
  await p.waitForTimeout(100);
  const t0 = Date.now() / 1000;
  await act();
  await p.waitForTimeout(ms);
  await c.send("Page.stopScreencast");
  await c.detach();
  fs.mkdirSync(`${O}/tr/${name}`, { recursive: true });
  for (const f of fs.readdirSync(`${O}/tr/${name}`)) fs.unlinkSync(`${O}/tr/${name}/${f}`);
  shots.forEach(([t, d]) =>
    fs.writeFileSync(
      `${O}/tr/${name}/${String(Math.round((t - t0) * 1000) + 1000).padStart(5, "0")}.jpg`,
      Buffer.from(d, "base64"),
    ),
  );
};
await suite(
  { title: "过渡", together: 1 },
  async () => {
    const p = await open({ width: 1280, height: 800, varied: true, seeing: true }),
      k = (q) => p.evaluate((q) => document.querySelector(q).click(), q);
    await film(p, "a编辑", () => k(".start"));
    await film(p, "b摆件", () => k("[data-part=things]"));
    await film(p, "c换类", () => k("[data-slot=build]"));
    await film(p, "d挑好", () => k("#bench .bubble.on .kind:nth-child(4)"));
    await film(p, "e画笔", () => k("[data-part=paint]"));
    await film(p, "f选择", () => k("[data-part=hand]"));
    await film(p, "g完成", () => k(".done"));
    check("pc", true);
  },
  async () => {
    const p = await open({
        width: 402,
        height: 714,
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        varied: true,
        seeing: true,
      }),
      k = (q) => p.evaluate((q) => document.querySelector(q).click(), q);
    await film(p, "m编辑", () => k(".start"));
    await film(p, "n摆件", () => k("[data-part=things]"));
    await film(p, "o挑好", () => k("#bench .bubble.on .kind:nth-child(4)"));
    await film(p, "p返回", () => k(".leave"));
    await film(p, "q再返回", () => k(".leave"));
    await film(p, "r画笔", () => k("[data-part=paint]"));
    await film(p, "s笔触", () => k(".nib"));
    await film(p, "t完成", () => k(".done"));
    check("ph", true);
  },
);
